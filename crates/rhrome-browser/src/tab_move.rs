//! Moving tabs between windows, like Chrome: "Move tab to new window", "Move tab to another
//! window", and dragging a tab out of its window or onto another one's tab strip
//! (Chromium `TabDragController`). The page moves with the tab and keeps running: its engine
//! view changes window instead of being created again.

use crate::app::App;
use crate::hot::{self, Role};
use crate::tabs::OpenOptions;
use rhrome_core::ids::{TabId, WindowId};
use rhrome_core::internal::InternalPage;
use rhrome_settings::Density;
use rhrome_ui::protocol::Event;
use windows::Win32::Foundation::{HWND, LPARAM, POINT, RECT, WPARAM};
use windows::Win32::Graphics::Gdi::ClientToScreen;
use windows::Win32::UI::HiDpi::{GetDpiForWindow, GetSystemMetricsForDpi};
use windows::Win32::UI::Input::KeyboardAndMouse::ReleaseCapture;
use windows::Win32::UI::WindowsAndMessaging::*;

/// Chrome's `kVerticalDetachMagnetism`: how far (DIP) above or below a tab strip the pointer
/// may go and still be over it, both to tear a tab off and to drop it onto another window.
const DETACH_MAGNETISM: f64 = 15.0;

/// The window that follows the pointer while a tab is dragged outside the tab strips: a window
/// made for the dragged tab, or the tab's own window when it was its only tab.
#[derive(Debug, Clone, Copy)]
pub struct TabDrag {
    pub window: WindowId,
    pub tab: TabId,
}

fn cursor() -> POINT {
    let mut p = POINT::default();
    // SAFETY: GetCursorPos writes into a valid POINT.
    unsafe {
        let _ = GetCursorPos(&mut p);
    }
    p
}

/// The invisible resize border left and right of a window (the client area starts after it).
fn side_border(hwnd: HWND) -> i32 {
    // SAFETY: plain metrics queries for the window's DPI.
    unsafe {
        let dpi = GetDpiForWindow(hwnd);
        GetSystemMetricsForDpi(SM_CXFRAME, dpi) + GetSystemMetricsForDpi(SM_CXPADDEDBORDER, dpi)
    }
}

/// A window's client area in screen pixels.
fn client_screen_rect(hwnd: HWND) -> RECT {
    let mut r = RECT::default();
    // SAFETY: queries on a live window into valid out-parameters.
    unsafe {
        let _ = GetClientRect(hwnd, &mut r);
        let mut tl = POINT { x: r.left, y: r.top };
        let _ = ClientToScreen(hwnd, &mut tl);
        RECT { left: tl.x, top: tl.y, right: tl.x + r.right - r.left, bottom: tl.y + r.bottom - r.top }
    }
}

impl App {
    /// The tab strip's height in CSS pixels (`--tabstrip-h` for the density setting).
    fn tab_strip_height(&self) -> f64 {
        match self.settings.appearance.density {
            Density::Compact => 36.0,
            Density::Comfortable => 41.0,
            Density::Spacious => 46.0,
        }
    }

    /// A tab was dragged out of its strip (Chrome tears it off once the pointer is
    /// [`DETACH_MAGNETISM`] away). It goes into a new window placed so the tab stays under the
    /// pointer, and that window follows the pointer until the button is released, using the
    /// system's own window-move loop, as when a title bar is dragged. A window's only tab
    /// drags the window itself. `grab_x`/`grab_y`: where the pointer holds the tab, in CSS
    /// pixels of the new window's client area.
    pub fn detach_tab(&mut self, window: WindowId, tab: TabId, grab_x: f64, grab_y: f64) {
        let Some(w) = self.window(window) else { return };
        if w.app || !w.tabs.contains_key(&tab) || w.side_tabs {
            return;
        }
        let alone = w.strip.len() == 1;
        let source = w.hwnd;
        let scale = crate::win::dpi_scale(source);
        let at = cursor();
        let x = at.x - (grab_x * scale).round() as i32 - side_border(source);
        let y = at.y - (grab_y * scale).round() as i32;
        let target = if alone {
            // SAFETY: restoring and moving our own window.
            unsafe {
                if IsZoomed(source).as_bool() {
                    let _ = ShowWindow(source, SW_RESTORE);
                }
                let _ = SetWindowPos(source, None, x, y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
            }
            window
        } else {
            let Some(id) = self.move_tab_to_new_window(window, tab, Some((x, y))) else { return };
            if let Some(nw) = self.window_mut(id) {
                nw.reveal();
            }
            id
        };
        let Some(hwnd) = self.window(target).map(|w| w.hwnd) else { return };
        self.tab_drag = Some(TabDrag { window: target, tab });
        let pos = ((at.x as u16 as u32) | ((at.y as u16 as u32) << 16)) as isize;
        // SAFETY: input and message calls on our own windows, on the UI thread.
        unsafe {
            // The strip's view held the mouse for its own drag: let the move loop take it.
            let _ = ReleaseCapture();
            let _ = SetForegroundWindow(hwnd);
            // Posted, so the loop starts after this command returns (not inside it).
            let _ = PostMessageW(Some(hwnd), WM_NCLBUTTONDOWN, WPARAM(HTCAPTION as usize), LPARAM(pos));
        }
    }

    /// The window of a torn-off tab moved: over another window's tab strip, the tab drops into
    /// it, as in Chrome, and that strip carries on with the drag until the button is released.
    pub fn tab_drag_moved(&mut self, id: WindowId) {
        let Some(drag) = self.tab_drag.filter(|d| d.window == id) else { return };
        let at = cursor();
        let strip_h = self.tab_strip_height();
        // Windows whose tab strip is under the pointer, then the topmost of them.
        let candidates: Vec<(WindowId, HWND, RECT, f64)> = self
            .windows
            .iter()
            .filter(|w| self.can_move_tab(id, drag.tab, w.id) && w.shown && !w.side_tabs)
            // SAFETY: state queries on our own windows.
            .filter(|w| unsafe { IsWindowVisible(w.hwnd).as_bool() && !IsIconic(w.hwnd).as_bool() })
            .filter_map(|w| {
                let r = client_screen_rect(w.hwnd);
                let scale = crate::win::dpi_scale(w.hwnd);
                let m = (DETACH_MAGNETISM * scale) as i32;
                // The caption buttons are not part of the strip.
                let over = at.x >= r.left
                    && at.x < r.right - (3.0 * 46.0 * scale) as i32
                    && at.y >= r.top - m
                    && at.y < r.top + (strip_h * scale) as i32 + m;
                over.then_some((w.id, w.hwnd, r, scale))
            })
            .collect();
        if candidates.is_empty() {
            return;
        }
        // SAFETY: walking the z-order of top-level windows.
        let top = unsafe {
            let mut h = GetTopWindow(None).ok();
            let mut found = None;
            while let Some(cur) = h {
                if let Some(c) = candidates.iter().find(|c| c.1 == cur) {
                    found = Some(*c);
                    break;
                }
                h = GetWindow(cur, GW_HWNDNEXT).ok();
            }
            found
        };
        let Some((target, target_hwnd, r, scale)) = top else { return };
        self.tab_drag = None;
        let dragged = self.window(id).map(|w| w.hwnd);
        // SAFETY: ending the move loop of our own window.
        unsafe {
            if let Some(h) = dragged {
                let _ = SendMessageW(h, WM_CANCELMODE, None, None);
            }
        }
        let x = f64::from(at.x - r.left) / scale;
        let tab = drag.tab;
        // After the move loop has returned: the dragged window may close (it held only this tab).
        crate::queue::with_app(move |a| {
            if a.move_tab_to_window(id, tab, target, None) {
                if let Some(w) = a.window(target) {
                    crate::win::bring_to_front(target_hwnd);
                    w.post_chrome(&Event::DragAttach { id: tab.0, x }.to_json());
                }
            }
        });
    }

    /// The system's move loop ended (the button was released): the torn-off tab stays in its
    /// window where it was dropped.
    pub fn end_tab_drag(&mut self, id: WindowId) {
        if self.tab_drag.is_some_and(|d| d.window == id) {
            self.tab_drag = None;
        }
    }

    /// Whether `tab` of window `from` may move into window `to`. Private and normal windows
    /// never share tabs (they use different profiles), and app windows (the welcome tour) hold
    /// none, as in Chrome.
    pub fn can_move_tab(&self, from: WindowId, tab: TabId, to: WindowId) -> bool {
        let (Some(f), Some(t)) = (self.window(from), self.window(to)) else { return false };
        from != to
            && f.private == t.private
            && !f.app
            && !t.app
            && !t.closing
            // A view still being created would land in the old window when it is ready.
            && f.tabs.get(&tab).is_some_and(|s| !s.creating)
    }

    /// Moves `tab` of window `from` into window `to` at `index` (the end if `None`) and
    /// activates it there. The source window closes when its last tab leaves.
    pub fn move_tab_to_window(&mut self, from: WindowId, tab: TabId, to: WindowId, index: Option<usize>) -> bool {
        if !self.can_move_tab(from, tab, to) {
            return false;
        }
        let Some((to_hwnd, private)) = self.window(to).map(|t| (t.hwnd, t.private)) else { return false };
        let Some(w) = self.window_mut(from) else { return false };
        w.flyout.hide();
        // Moving either half of a split ends it; the other half stays as a normal tab.
        if w.split.is_some_and(|s| s.left == tab || s.right == tab) {
            w.split = None;
        }
        let Some((moved, next)) = w.strip.detach(tab) else { return false };
        let Some(mut state) = w.tabs.remove(&tab) else { return false };
        w.state_dirty = true;
        let source_empty = w.strip.is_empty();
        if let Some(v) = state.view.clone() {
            if let Err(e) = v.set_parent(to_hwnd) {
                // The page loads again in its new window rather than staying in the old one.
                tracing::warn!(error = %e, "moving a tab's view to another window failed");
                v.set_visible(false);
                self.retire_view(v);
                state.view = None;
                state.pending_url = Some(moved.url.clone());
            }
        }
        hot::register(tab.0, Role::Tab { window: to, tab }, private);
        let Some(t) = self.window_mut(to) else { return false };
        let at = index.unwrap_or(t.strip.len());
        t.strip.insert(at, moved);
        t.tabs.insert(tab, state);
        t.state_dirty = true;
        self.activate_tab(to, tab);
        if source_empty {
            self.close_window(from);
        } else if let Some(next) = next {
            self.activate_tab(from, next);
        } else if self.window(from).is_some_and(|w| w.strip.active().is_none()) {
            // The space's last tab left while other spaces still have tabs.
            self.open_tab(from, InternalPage::NewTab.url(), OpenOptions::foreground());
        }
        self.session_dirty = true;
        true
    }

    /// Opens a window holding only `tab`, moved out of window `from`: the size of `from` (never
    /// maximized) with its top-left corner at `at` in screen pixels, or cascaded from `from`.
    pub fn move_tab_to_new_window(&mut self, from: WindowId, tab: TabId, at: Option<(i32, i32)>) -> Option<WindowId> {
        let w = self.window(from)?;
        if w.app || !w.tabs.get(&tab).is_some_and(|s| !s.creating) {
            return None;
        }
        let private = w.private;
        let (x, y, width, height, _) = crate::window::placement(w.hwnd);
        let (x, y) = at.unwrap_or((x + 30, y + 30));
        self.next_window_empty = true;
        let id = self.new_window_with(private, None, Some((x, y, width, height, false)), None);
        if !self.move_tab_to_window(from, tab, id, Some(0)) {
            self.close_window(id);
            return None;
        }
        Some(id)
    }
}
