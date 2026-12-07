//! Flyouts: menus, panels, prompts and omnibox suggestions.
//!
//! Web content is a native child window, so HTML in the chrome view cannot overlap it. Flyouts
//! are therefore a separate rounded popup window (owned by the browser window) hosting one more
//! privileged view that renders `rhrome://flyout/`. The view is created once and reused, so
//! opening a menu is instant.

use crate::win::{dpi_scale, round_corners, wide};
use rhrome_core::ids::WindowId;
use rhrome_engine::{RECT, View, ViewKey};
use rhrome_ui::{Anchor, protocol::FlyoutKind};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, WPARAM};
use windows::Win32::Graphics::Gdi::{ClientToScreen, GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromPoint};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::WindowsAndMessaging::*;

pub const CLASS: &str = "RhromeFlyout";

pub struct Flyout {
    pub hwnd: HWND,
    pub view: Option<View>,
    pub key: ViewKey,
    pub ready: bool,
    pub creating: bool,
    pub kind: Option<FlyoutKind>,
    /// Screen-space anchor rectangle (physical pixels).
    anchor: RECT,
    activate: bool,
    pub tab_id: Option<u64>,
    /// Permission prompt currently shown, if any.
    pub prompt_id: Option<u64>,
    visible: bool,
    /// What was closed last and when: a click on the button that opened a panel first takes
    /// focus away from it (closing it), and must not open it again right after.
    pub last_closed: Option<(FlyoutKind, Option<u64>, std::time::Instant)>,
    /// Lists opened beside this one (bookmark folders): `subs[0]` from the main list, `subs[1]`
    /// from that one, and so on. Each is its own popup that never takes focus, so the main list
    /// stays the active window and closes everything when the user clicks away.
    pub subs: Vec<Flyout>,
    /// Which list this is: 0 for the main flyout, 1.. for the ones opened beside it.
    pub level: u32,
    /// Placed beside its anchor (a row of the list below it), not under it.
    side: bool,
    /// What to show once the page of a freshly created sub-list is ready.
    pub pending: Option<String>,
}

impl Flyout {
    pub fn new(owner: HWND, window: WindowId) -> Self {
        Self::create(owner, window, 0)
    }

    /// A list opened beside another one; it is never activated by clicks.
    pub fn new_sub(owner: HWND, window: WindowId, level: u32) -> Self {
        Self::create(owner, window, level)
    }

    fn create(owner: HWND, window: WindowId, level: u32) -> Self {
        let no_activate = if level > 0 { WS_EX_NOACTIVATE } else { WINDOW_EX_STYLE(0) };
        // SAFETY: creating an owned popup window of a registered class.
        let hwnd = unsafe {
            let instance = GetModuleHandleW(None).unwrap_or_default();
            let hwnd = CreateWindowExW(
                WS_EX_TOOLWINDOW | WS_EX_TOPMOST | no_activate,
                &wide(CLASS),
                &wide("Rhrome"),
                WS_POPUP | WS_CLIPCHILDREN,
                0,
                0,
                320,
                200,
                Some(owner),
                None,
                Some(instance.into()),
                None,
            )
            .unwrap_or_default();
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, window.0 as isize);
            hwnd
        };
        round_corners(hwnd);
        Self {
            hwnd,
            view: None,
            key: rhrome_core::ids::TabId::next().0,
            ready: false,
            creating: false,
            kind: None,
            anchor: RECT::default(),
            activate: level == 0,
            tab_id: None,
            prompt_id: None,
            visible: false,
            last_closed: None,
            subs: Vec::new(),
            level,
            side: level > 0,
            pending: None,
        }
    }

    /// This flyout or one of its side lists, by the key of its view.
    pub fn find_mut(&mut self, key: ViewKey) -> Option<&mut Flyout> {
        if self.key == key {
            return Some(self);
        }
        self.subs.iter_mut().find(|s| s.key == key)
    }

    /// Every view of this flyout and its side lists.
    pub fn views(&self) -> impl Iterator<Item = &View> {
        std::iter::once(&self.view).chain(self.subs.iter().map(|s| &s.view)).flatten()
    }

    /// Hides the side lists from `level` on (`level` 0 hides all of them).
    pub fn hide_subs_from(&mut self, level: usize) {
        for s in self.subs.iter_mut().skip(level) {
            s.hide();
        }
    }

    /// Screen position of this popup (physical pixels).
    pub fn screen_origin(&self) -> POINT {
        let mut rc = windows::Win32::Foundation::RECT::default();
        // SAFETY: reading the rectangle of our own popup.
        unsafe {
            let _ = GetWindowRect(self.hwnd, &mut rc);
        }
        POINT { x: rc.left, y: rc.top }
    }

    /// Anchors a side list on a rectangle (CSS pixels) of the list it opens from.
    pub fn set_side_anchor(&mut self, owner: HWND, parent: POINT, r: (f64, f64, f64, f64)) {
        let scale = dpi_scale(owner);
        let px = |v: f64| (v * scale).round() as i32;
        self.anchor = RECT {
            left: parent.x + px(r.0),
            top: parent.y + px(r.1),
            right: parent.x + px(r.0 + r.2),
            bottom: parent.y + px(r.1 + r.3),
        };
        self.kind = Some(FlyoutKind::BookmarkFolder);
    }

    /// Prepares the flyout; it becomes visible once the content reports its size.
    pub fn open(&mut self, owner: HWND, chrome_origin_y: i32, kind: FlyoutKind, anchor: Anchor, json: &str) {
        self.anchor = anchor_rect(owner, chrome_origin_y, anchor);
        self.kind = Some(kind);
        self.activate = kind != FlyoutKind::Omnibox;
        if let Some(v) = &self.view {
            v.post_json(json);
        }
    }

    /// Content measured itself: size and place the popup next to the anchor, inside the monitor.
    pub fn resize(&mut self, owner: HWND, width: f64, height: f64) {
        if self.kind.is_none() {
            return;
        }
        let scale = dpi_scale(owner);
        let w = (width * scale).ceil() as i32;
        let h = (height * scale).ceil() as i32;
        let a = self.anchor;
        // SAFETY: monitor queries and window positioning of our own popup.
        unsafe {
            let monitor = MonitorFromPoint(POINT { x: a.left, y: a.bottom }, MONITOR_DEFAULTTONEAREST);
            let mut mi = MONITORINFO {
                cbSize: size_of::<MONITORINFO>() as u32,
                ..Default::default()
            };
            let _ = GetMonitorInfoW(monitor, &mut mi);
            let work = mi.rcWork;
            let gap = (4.0 * scale) as i32;
            if self.side {
                // Beside the list it opens from, overlapping its edge a little, like a menu's
                // submenu; on the other side when there is no room, and kept inside the screen
                // vertically by sliding up.
                let overlap = (2.0 * scale) as i32;
                let x = side_x(a.left, a.right, w, (work.left, work.right), gap, overlap);
                let y = a.top.min(work.bottom - h - gap).max(work.top);
                // SAFETY: positioning our own popup without taking focus.
                let _ = SetWindowPos(self.hwnd, Some(HWND_TOPMOST), x, y, w, h, SWP_SHOWWINDOW | SWP_NOACTIVATE);
                crate::win::test_cloak(self.hwnd);
                if let Some(v) = &self.view {
                    v.set_bounds(RECT { left: 0, top: 0, right: w, bottom: h });
                    v.set_visible(true);
                }
                self.visible = true;
                return;
            }
            // Toolbar buttons on the right open their panels right-aligned to the button; things
            // anchored on the left (address bar, site info, prompts, tab menu) open left-aligned.
            let x = match self.kind {
                // "All bookmarks" sits at the right end of the bar: its list ends at the button.
                Some(FlyoutKind::BookmarkFolder) if self.tab_id == Some(0) => a.right - w,
                Some(FlyoutKind::Omnibox | FlyoutKind::SiteInfo | FlyoutKind::Permission | FlyoutKind::TabMenu | FlyoutKind::BookmarkMenu | FlyoutKind::BookmarkFolder | FlyoutKind::GroupMenu | FlyoutKind::TabGroups | FlyoutKind::TabSearch | FlyoutKind::SpaceMenu | FlyoutKind::PageMenu) => a.left,
                // Anchored to the whole address bar: align with its right end.
                Some(FlyoutKind::Confirm) => a.left - w / 2,
                _ => a.right - w,
            };
            let x = x.clamp(work.left + gap, (work.right - w - gap).max(work.left));
            let mut y = a.bottom + gap;
            if y + h > work.bottom {
                y = (a.top - h - gap).max(work.top);
            }
            let flags = if self.activate { SWP_SHOWWINDOW } else { SWP_SHOWWINDOW | SWP_NOACTIVATE };
            let _ = SetWindowPos(self.hwnd, Some(HWND_TOPMOST), x, y, w, h, flags);
            crate::win::test_cloak(self.hwnd);
            if self.activate {
                let _ = SetForegroundWindow(self.hwnd);
            }
        }
        if let Some(v) = &self.view {
            v.set_bounds(RECT { left: 0, top: 0, right: w, bottom: h });
            v.set_visible(true);
            if self.activate {
                v.focus();
            }
        }
        self.visible = true;
    }

    pub fn hide(&mut self) {
        self.hide_subs_from(0);
        self.pending = None;
        if !self.visible && self.kind.is_none() {
            return;
        }
        if let Some(k) = self.kind {
            self.last_closed = Some((k, self.tab_id, std::time::Instant::now()));
        }
        self.kind = None;
        self.tab_id = None;
        self.visible = false;
        // SAFETY: hiding our own popup.
        unsafe {
            let _ = ShowWindow(self.hwnd, SW_HIDE);
        }
        if let Some(v) = &self.view {
            v.post_json(r#"{"type":"flyout","kind":"menu","data":null}"#);
        }
    }

    /// Screen rectangle of what the flyout was opened from (physical pixels).
    pub fn anchor(&self) -> RECT {
        self.anchor
    }

    pub fn is_open(&self, kind: FlyoutKind) -> bool {
        self.kind == Some(kind)
    }

    pub fn destroy(&mut self) {
        for mut s in self.subs.drain(..) {
            crate::hot::forget(s.key);
            s.destroy();
        }
        if let Some(v) = self.view.take() {
            v.close();
        }
        crate::window::destroy_native(self.hwnd);
    }
}

/// Left edge of a list opened beside the list whose edges are `left`..`right`: to the right when it
/// fits, otherwise to the left (like a menu's submenu), and inside the screen either way.
fn side_x(left: i32, right: i32, w: i32, work: (i32, i32), gap: i32, overlap: i32) -> i32 {
    let (work_left, work_right) = work;
    let on_right = right - overlap;
    if on_right + w <= work_right - gap || left + overlap - w < work_left + gap {
        on_right.min(work_right - w - gap).max(work_left)
    } else {
        left + overlap - w
    }
}

/// Converts an anchor in chrome-view CSS pixels to a screen rectangle in physical pixels.
pub fn anchor_rect(owner: HWND, chrome_origin_y: i32, anchor: Anchor) -> RECT {
    let scale = dpi_scale(owner);
    let mut origin = POINT { x: 0, y: chrome_origin_y };
    // SAFETY: converting a client point of our own window.
    unsafe {
        let _ = ClientToScreen(owner, &mut origin);
    }
    RECT {
        left: origin.x + (anchor.x * scale).round() as i32,
        top: origin.y + (anchor.y * scale).round() as i32,
        right: origin.x + ((anchor.x + anchor.width) * scale).round() as i32,
        bottom: origin.y + ((anchor.y + anchor.height) * scale).round() as i32,
    }
}

pub fn register_class() {
    // SAFETY: class registration with a static window procedure.
    unsafe {
        let instance = GetModuleHandleW(None).unwrap_or_default();
        let name = wide(CLASS);
        let class = WNDCLASSEXW {
            cbSize: size_of::<WNDCLASSEXW>() as u32,
            style: CS_DROPSHADOW | CS_DBLCLKS,
            lpfnWndProc: Some(wndproc),
            hInstance: instance.into(),
            hCursor: LoadCursorW(None, IDC_ARROW).unwrap_or_default(),
            lpszClassName: windows_core::PCWSTR(name.as_ptr()),
            ..Default::default()
        };
        RegisterClassExW(&class);
    }
}

extern "system" fn wndproc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if msg == WM_NCDESTROY {
        rhrome_engine::host::release_window(hwnd);
    } else if let Some(r) = rhrome_engine::host::handle_input(hwnd, msg, wparam, lparam) {
        return r;
    }
    // SAFETY: window procedure called by the system with valid arguments.
    unsafe {
        let side_list = (GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32 & WS_EX_NOACTIVATE.0) != 0;
        if msg == WM_ACTIVATE && (wparam.0 & 0xffff) == WA_INACTIVE as usize && !side_list {
            let raw = GetWindowLongPtrW(hwnd, GWLP_USERDATA);
            if raw != 0 {
                let id = WindowId(raw as u64);
                crate::queue::with_app(move |a| a.flyout_deactivated(id));
            }
        }
        if msg == WM_MOUSEACTIVATE && side_list {
            return LRESULT(MA_NOACTIVATE as isize);
        }
        if msg == WM_MOUSEACTIVATE {
            // Omnibox suggestions must not steal focus from the address bar.
            let raw = GetWindowLongPtrW(hwnd, GWLP_USERDATA);
            if raw != 0 {
                let id = WindowId(raw as u64);
                let no_activate = crate::app::with(|a| {
                    a.window(id).is_some_and(|w| w.flyout.is_open(FlyoutKind::Omnibox))
                })
                .unwrap_or(false);
                if no_activate {
                    return LRESULT(MA_NOACTIVATE as isize);
                }
            }
        }
        DefWindowProcW(hwnd, msg, wparam, lparam)
    }
}

#[cfg(test)]
mod tests {
    use super::side_x;

    #[test]
    fn a_side_list_opens_to_the_right_when_there_is_room() {
        assert_eq!(side_x(100, 400, 300, (0, 1920), 4, 2), 398);
    }

    #[test]
    fn a_side_list_flips_to_the_left_at_the_right_edge() {
        // Parent list at 1500..1900: no room for 300 more pixels on the right.
        assert_eq!(side_x(1500, 1900, 300, (0, 1920), 4, 2), 1202);
    }

    #[test]
    fn a_side_list_stays_on_screen_when_neither_side_has_room() {
        let x = side_x(100, 700, 900, (0, 1000), 4, 2);
        assert!((0..=1000 - 900).contains(&x));
    }
}
