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
use windows::Win32::Foundation::{HWND, POINT, RECT};
use windows::Win32::Graphics::Gdi::ClientToScreen;
use windows::Win32::UI::HiDpi::{GetDpiForWindow, GetSystemMetricsForDpi};
use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, ReleaseCapture, VK_LBUTTON};
use windows::Win32::UI::WindowsAndMessaging::*;

/// After a tab drops onto a strip, this long passes before it can tear off again: each tear-off
/// makes a window, and a pointer hovering on the edge must not bounce a tab between windows.
const REATTACH_PAUSE: std::time::Duration = std::time::Duration::from_millis(400);

/// The window that follows the pointer while a tab is dragged outside the tab strips: a window
/// made for the dragged tab, or the tab's own window when it was its only tab.
#[derive(Debug, Clone, Copy)]
pub struct TabDrag {
    pub window: WindowId,
    pub tab: TabId,
    /// Where the pointer holds the window, from its top-left corner (screen pixels).
    pub grab: POINT,
}

/// The left mouse button is down right now.
fn left_button_down() -> bool {
    // SAFETY: GetAsyncKeyState has no preconditions.
    unsafe { GetAsyncKeyState(i32::from(VK_LBUTTON.0)) < 0 }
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

    /// A tab was dragged out of its strip (the strip tears it off once the pointer is 15 DIP
    /// away, Chrome's `kVerticalDetachMagnetism`). It goes into a new window placed so the tab
    /// stays under the pointer, and that window follows the pointer until the button is
    /// released. A window's only tab drags the window itself, as in Chrome. `grab_x`/`grab_y`:
    /// where the pointer holds the tab, in CSS pixels of the new window's client area.
    ///
    /// The window follows a timer that reads the pointer, not the system's modal move loop:
    /// that loop, entered from a posted title-bar click, locked up with the engine's input.
    pub fn detach_tab(&mut self, window: WindowId, tab: TabId, grab_x: f64, grab_y: f64) {
        let Some(w) = self.window(window) else { return };
        if w.app || !w.tabs.contains_key(&tab) || w.side_tabs || self.tab_drag.is_some() {
            return;
        }
        // Released already: there is nothing left to follow.
        if !left_button_down() {
            return;
        }
        if self.tab_attached_at.is_some_and(|t| t.elapsed() < REATTACH_PAUSE) {
            return;
        }
        let alone = w.strip.len() == 1;
        let source = w.hwnd;
        tracing::info!(alone, "tab tear-off");
        // SAFETY: releasing our own capture on the UI thread. The strip's view held the mouse
        // for its drag; it lets go before any window is made or moved.
        unsafe {
            let _ = ReleaseCapture();
        }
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
            // Shown without activating it: activation moves focus into pages, and focus moves
            // between two windows while the mouse is held bounce activation back and forth
            // (the windows flicker and Rhrome stops responding). It activates on release.
            if let Some(nw) = self.window_mut(id) {
                nw.shown = true;
                // SAFETY: showing and stacking our own windows.
                unsafe {
                    let _ = ShowWindow(nw.hwnd, SW_SHOWNOACTIVATE);
                    // Not activated, it would stay under the window it came from: put it on top,
                    // and that window right under it, as in Chrome.
                    let _ = SetWindowPos(nw.hwnd, Some(HWND_TOP), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                    let _ = SetWindowPos(source, Some(nw.hwnd), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                }
                nw.layout();
            }
            id
        };
        let Some(hwnd) = self.window(target).map(|w| w.hwnd) else { return };
        let mut r = RECT::default();
        // SAFETY: window queries and a timer on our own window.
        unsafe {
            let _ = GetWindowRect(hwnd, &mut r);
            SetTimer(Some(hwnd), crate::window::TIMER_TAB_DRAG, 8, None);
        }
        self.tab_drag = Some(TabDrag { window: target, tab, grab: POINT { x: at.x - r.left, y: at.y - r.top } });
        crate::window::set_tab_drag_window(Some(hwnd));
    }

    /// Every few milliseconds while a torn-off tab's window follows the pointer: moves it, drops
    /// the tab onto another window's strip under the pointer (as in Chrome, where that strip
    /// carries on with the drag), and stops when the button is released, leaving the window
    /// where it was dropped.
    pub fn tab_drag_tick(&mut self, id: WindowId) {
        let Some(drag) = self.tab_drag.filter(|d| d.window == id) else {
            if let Some(w) = self.window(id) {
                // SAFETY: stopping our own window's timer.
                unsafe {
                    let _ = KillTimer(Some(w.hwnd), crate::window::TIMER_TAB_DRAG);
                }
            }
            return;
        };
        let Some(hwnd) = self.window(id).map(|w| w.hwnd) else {
            self.tab_drag = None;
            crate::window::set_tab_drag_window(None);
            return;
        };
        if !left_button_down() {
            self.tab_drag = None;
            crate::window::set_tab_drag_window(None);
            // SAFETY: stopping our own window's timer; the dropped window comes forward.
            unsafe {
                let _ = KillTimer(Some(hwnd), crate::window::TIMER_TAB_DRAG);
                let _ = SetForegroundWindow(hwnd);
            }
            return;
        }
        let at = cursor();
        let (x, y) = (at.x - drag.grab.x, at.y - drag.grab.y);
        // SAFETY: moving and stacking our own window. It goes back on top on every tick: when
        // the tab left, the window it came from activated the tab left behind, and activation
        // can raise that window over this one a moment later (Chrome keeps the dragged window
        // in front). It still does not activate: that waits for the release.
        unsafe {
            let _ = SetWindowPos(hwnd, Some(HWND_TOP), x, y, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
        }
        self.tab_drag_attach(id, drag, hwnd, at);
    }

    /// The pointer of a torn-off tab's window is over another window's tab strip: the tab drops
    /// into it and that strip carries on with the drag until the button is released.
    fn tab_drag_attach(&mut self, id: WindowId, drag: TabDrag, dragged: HWND, at: POINT) {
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
                // On the strip itself, not its magnetism band: a tab tears off only beyond the
                // band, so a pointer on the edge cannot bounce it between windows. The caption
                // buttons are not part of the strip.
                let over = at.x >= r.left
                    && at.x < r.right - (3.0 * 46.0 * scale) as i32
                    && at.y >= r.top
                    && at.y < r.top + (strip_h * scale) as i32;
                over.then_some((w.id, w.hwnd, r, scale))
            })
            .collect();
        if candidates.is_empty() {
            return;
        }
        // The topmost of them, the dragged window itself left out.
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
        tracing::info!("torn-off tab dropped onto another window");
        self.tab_drag = None;
        crate::window::set_tab_drag_window(None);
        self.tab_attached_at = Some(std::time::Instant::now());
        // SAFETY: our own window: stop following, and hide it at once (Chrome hides the dragged
        // window when its tab joins another, so it does not linger in view).
        unsafe {
            let _ = KillTimer(Some(dragged), crate::window::TIMER_TAB_DRAG);
            let _ = ShowWindow(dragged, SW_HIDE);
        }
        let x = f64::from(at.x - r.left) / scale;
        let tab = drag.tab;
        if self.move_tab_to_window(id, tab, target, None) {
            crate::win::bring_to_front(target_hwnd);
            if let Some(w) = self.window(target) {
                w.post_chrome(&Event::DragAttach { id: tab.0, x }.to_json());
            }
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
