//! Extension popups: the page an extension shows when its toolbar button is clicked
//! (`action.default_popup` in its manifest), like Chrome's. Each one is a rounded popup window
//! under the button with an ordinary (extension-profile) web view; it sizes itself to the page
//! (between 25×25 and 800×600 CSS pixels, Chrome's limits) and closes when it loses focus.

use crate::win::{dpi_scale, round_corners, wide};
use rhrome_core::ids::WindowId;
use rhrome_engine::{RECT, View, ViewKey};
use std::cell::RefCell;
use std::collections::HashMap;
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, WPARAM};
use windows::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromPoint,
};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::WindowsAndMessaging::*;

pub const CLASS: &str = "RhromeExtPopup";

/// Chrome's popup size limits, in CSS pixels.
const MIN: f64 = 25.0;
const MAX_W: f64 = 800.0;
const MAX_H: f64 = 600.0;

/// Injected at document start of the popup page: reports the page's preferred size and reports
/// again whenever it changes. Like Chrome, the width is what the content needs when laid out at
/// the smallest width (its own widths and min-widths), and the height is measured at that width.
pub const SIZE_SCRIPT: &str = r#"(() => {
  if (window.top !== window) return;
  const send = () => {
    const de = document.documentElement, b = document.body;
    if (!b || !window.chrome || !chrome.webview) return;
    // Measured on <body>: the root element never reports less than the viewport.
    const prev = de.style.width;
    const cs = getComputedStyle(b);
    de.style.width = '25px';
    const w = Math.ceil(Math.max(b.scrollWidth, b.getBoundingClientRect().right) + (parseFloat(cs.marginRight) || 0));
    de.style.width = `${w}px`;
    const r = b.getBoundingClientRect();
    const h = Math.ceil(Math.max(b.scrollHeight + r.top, r.bottom) + (parseFloat(cs.marginBottom) || 0));
    de.style.width = prev;
    chrome.webview.postMessage({ rhrome_popup_size: { width: w, height: h } });
  };
  addEventListener('load', () => {
    send();
    new ResizeObserver(send).observe(document.body);
    setTimeout(send, 250);
  });
})();"#;

pub struct ExtPopup {
    pub hwnd: HWND,
    pub view: Option<View>,
    pub key: ViewKey,
    pub ext_id: String,
    /// Screen-space rectangle of the button it hangs from (physical pixels).
    anchor: RECT,
    pub shown: bool,
}

impl ExtPopup {
    pub fn new(owner: HWND, window: WindowId, ext_id: String, anchor: RECT) -> Self {
        // SAFETY: creating an owned popup window of a registered class.
        let hwnd = unsafe {
            let instance = GetModuleHandleW(None).unwrap_or_default();
            let hwnd = CreateWindowExW(
                WS_EX_TOOLWINDOW | WS_EX_TOPMOST,
                &wide(CLASS),
                &wide("Rhrome"),
                WS_POPUP | WS_CLIPCHILDREN,
                anchor.right - 800,
                anchor.bottom,
                800,
                600,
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
        tracing::debug!(hwnd = hwnd.0 as usize, "extension popup window");
        Self {
            hwnd,
            view: None,
            key: rhrome_core::ids::TabId::next().0,
            ext_id,
            anchor,
            shown: false,
        }
    }

    /// The page reported its size: place the popup under the button, inside the monitor.
    pub fn resize(&mut self, owner: HWND, width: f64, height: f64) {
        let scale = dpi_scale(owner);
        let w = (width.clamp(MIN, MAX_W) * scale).ceil() as i32;
        let h = (height.clamp(MIN, MAX_H) * scale).ceil() as i32;
        tracing::debug!(
            width,
            height,
            w,
            h,
            first = !self.shown,
            "extension popup sized"
        );
        let a = self.anchor;
        // SAFETY: monitor queries and positioning of our own popup window.
        unsafe {
            let monitor = MonitorFromPoint(
                POINT {
                    x: a.left,
                    y: a.bottom,
                },
                MONITOR_DEFAULTTONEAREST,
            );
            let mut mi = MONITORINFO {
                cbSize: size_of::<MONITORINFO>() as u32,
                ..Default::default()
            };
            let _ = GetMonitorInfoW(monitor, &mut mi);
            let work = mi.rcWork;
            let gap = (2.0 * scale) as i32;
            // Right-aligned with the button, like Chrome's extension popups.
            let x = (a.right - w).clamp(work.left + gap, (work.right - w - gap).max(work.left));
            let mut y = a.bottom + gap;
            if y + h > work.bottom {
                y = (a.top - h - gap).max(work.top);
            }
            let _ = SetWindowPos(self.hwnd, Some(HWND_TOPMOST), x, y, w, h, SWP_SHOWWINDOW);
            if !self.shown {
                let _ = SetForegroundWindow(self.hwnd);
            }
        }
        if let Some(v) = &self.view {
            v.set_bounds(RECT {
                left: 0,
                top: 0,
                right: w,
                bottom: h,
            });
            v.set_visible(true);
            if !self.shown {
                v.focus();
            }
        }
        self.shown = true;
    }

    pub fn destroy(&mut self) {
        if let Some(v) = self.view.take() {
            v.close();
        }
        crate::window::destroy_native(self.hwnd);
    }
}

pub fn register_class() {
    // SAFETY: class registration with a static window procedure.
    unsafe {
        let instance = GetModuleHandleW(None).unwrap_or_default();
        let name = wide(CLASS);
        let class = WNDCLASSEXW {
            cbSize: size_of::<WNDCLASSEXW>() as u32,
            style: CS_DROPSHADOW,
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
        if msg == WM_ACTIVATE && (wparam.0 & 0xffff) == WA_INACTIVE as usize {
            // Clicking anywhere else closes the popup, as in Chrome.
            let raw = GetWindowLongPtrW(hwnd, GWLP_USERDATA);
            if raw != 0 {
                let id = WindowId(raw as u64);
                crate::queue::with_app(move |a| a.close_ext_popup(id));
            }
        }
        DefWindowProcW(hwnd, msg, wparam, lparam)
    }
}

type Later = Box<dyn FnOnce(&mut crate::app::App)>;

thread_local! {
    static LATER: RefCell<HashMap<usize, Later>> = RefCell::new(HashMap::new());
}

/// Runs `f` on the app after `ms` milliseconds (UI-thread timer).
pub fn later(ms: u32, f: impl FnOnce(&mut crate::app::App) + 'static) {
    unsafe extern "system" fn fire(_: HWND, _: u32, id: usize, _: u32) {
        // SAFETY: a thread timer created below; killed once it fires.
        unsafe {
            let _ = KillTimer(None, id);
        }
        if let Some(f) = LATER.with(|t| t.borrow_mut().remove(&id)) {
            crate::queue::with_app(f);
        }
    }
    // SAFETY: a thread timer on this (UI) thread, which pumps messages.
    let id = unsafe { SetTimer(None, 0, ms, Some(fire)) };
    if id != 0 {
        LATER.with(|t| t.borrow_mut().insert(id, Box::new(f)));
    }
}
