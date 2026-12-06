//! Browser extensions through the engine's extension API (Chromium MV3 extensions such as
//! uBlock Origin Lite). Extensions are installed into the normal profile only; private windows
//! run without them.
//!
//! Installation accepts an unpacked folder, a `.zip` or a `.crx` (CRX3) file. The files are
//! copied into `<profile>/extensions/` first, so the extension keeps working if the original is
//! deleted.

use crate::app::App;
use crate::commands::{reply, reply_err};
use crate::ext_popup::ExtPopup;
use crate::hot::{self, Role};
use crate::queue;
use rhrome_core::ids::WindowId;
use rhrome_engine::{ProfileKind, RECT, View, ViewConfig, ViewKey};
use serde_json::{Value, json};
use std::io::Read;
use std::path::{Path, PathBuf};

type CmdResult = Result<Option<Value>, String>;

/// Any live view of the normal profile (the extension API is per profile).
fn profile_view(app: &App) -> Option<View> {
    app.windows
        .iter()
        .filter(|w| !w.private)
        .flat_map(|w| w.tabs.values())
        .find_map(|t| t.view.clone())
}

fn require_view(app: &App) -> Result<View, String> {
    if !app.settings.advanced.extensions {
        return Err("Extensions are disabled in Settings → Advanced.".into());
    }
    profile_view(app).ok_or_else(|| "Open a normal (non-private) window first.".into())
}

// ───────────────────────── Toolbar (puzzle menu, pinned buttons, popups) ─────────────────────────

/// An enabled extension as the toolbar shows it.
#[derive(Debug, Clone)]
pub struct ExtItem {
    pub id: String,
    pub name: String,
    /// The toolbar icon as a `data:` URL.
    pub icon: Option<String>,
    /// The popup page (`action.default_popup`), relative to the extension.
    pub popup: Option<String>,
}

/// Asks the engine for the installed extensions and refreshes the toolbar with the enabled
/// ones. Returns false when there is no live view of the profile yet (try again later).
pub fn refresh_toolbar(app: &mut App) -> bool {
    if !app.settings.advanced.extensions {
        app.ext_items.clear();
        return true;
    }
    let Some(view) = profile_view(app) else {
        return false;
    };
    let root = app.paths.extensions();
    // Test hook (docs/TESTING.md): RHROME_TEST_INSTALL_EXT=<.crx | .zip | manifest.json> installs
    // that extension once at start, so the toolbar can be checked without clicking.
    if let Some(path) = std::env::var_os("RHROME_TEST_INSTALL_EXT") {
        // SAFETY: read and cleared only on this (UI) thread.
        unsafe { std::env::remove_var("RHROME_TEST_INSTALL_EXT") };
        match prepare(Path::new(&path), &root) {
            Ok(folder) => view.add_extension(&folder.to_string_lossy(), |res| {
                if let Err(e) = res {
                    tracing::warn!(error = %e, "test extension rejected");
                }
                queue::with_app(|a| {
                    refresh_toolbar(a);
                });
            }),
            Err(e) => tracing::warn!(error = %e, "test extension could not be prepared"),
        }
        return true;
    }
    view.list_extensions(move |exts| {
        // Only what the user installed: the engine also lists its own components (the PDF
        // viewer, clipboard helper), which have no folder in the profile.
        let items: Vec<ExtItem> = exts
            .into_iter()
            .filter(|e| e.enabled)
            .filter_map(|e| {
                let (dir, m) = find_ext(&root, &e.id, &e.name)?;
                Some(ExtItem {
                    icon: icon_data_url(&dir, &m),
                    popup: popup_page(&m),
                    name: e.name,
                    id: e.id,
                })
            })
            .collect();
        for e in &items {
            tracing::debug!(
                name = e.name,
                icon = e.icon.is_some(),
                popup = e.popup.as_deref().unwrap_or(""),
                "toolbar extension"
            );
        }
        queue::with_app(move |app| {
            app.ext_items = items;
            for w in &mut app.windows {
                w.state_dirty = true;
            }
            // Test hook: RHROME_TEST_EXT_POPUP=1 clicks the first extension with a popup once;
            // any other value clicks the first extension whose name contains it.
            if let Ok(want) = std::env::var("RHROME_TEST_EXT_POPUP") {
                // SAFETY: read and cleared only on this (UI) thread.
                unsafe { std::env::remove_var("RHROME_TEST_EXT_POPUP") };
                let want = want.to_lowercase();
                let first = app
                    .ext_items
                    .iter()
                    .find(|e| {
                        if want == "1" {
                            e.popup.is_some()
                        } else {
                            e.name.to_lowercase().contains(&want)
                        }
                    })
                    .map(|e| e.id.clone());
                let target = app.windows.first().map(|w| {
                    (
                        w.id,
                        crate::win::client_rect(w.hwnd).right,
                        crate::win::dpi_scale(w.hwnd),
                    )
                });
                if let (Some(id), Some((window, right, scale))) = (first, target) {
                    let anchor = rhrome_ui::Anchor {
                        x: f64::from(right) / scale - 90.0,
                        y: 46.0,
                        width: 34.0,
                        height: 34.0,
                    };
                    // After start-up, once the window has taken focus (it would close the popup).
                    crate::ext_popup::later(3000, move |app| {
                        open_popup(app, window, id, Some(anchor))
                    });
                }
            }
        });
    });
    true
}

/// The toolbar's extension list for the chrome and the puzzle menu.
pub fn toolbar_json(app: &App) -> Vec<Value> {
    let pinned = &app.settings.appearance.pinned_extensions;
    app.ext_items
        .iter()
        .map(|e| {
            json!({
                "id": e.id,
                "name": e.name,
                "icon": e.icon,
                "popup": e.popup.is_some(),
                "pinned": pinned.contains(&e.id),
            })
        })
        .collect()
}

fn popup_page(manifest: &Value) -> Option<String> {
    manifest["action"]["default_popup"]
        .as_str()
        .or_else(|| manifest["browser_action"]["default_popup"].as_str())
        .map(str::trim)
        .filter(|p| !p.is_empty())
        .map(str::to_owned)
}

/// The extension's toolbar icon (`action.default_icon`, else `icons`), the smallest of at least
/// 32 px, as a `data:` URL.
fn icon_data_url(dir: &Path, manifest: &Value) -> Option<String> {
    use base64::Engine as _;
    let pick = |v: &Value| -> Option<String> {
        if let Some(s) = v.as_str() {
            return Some(s.to_owned());
        }
        let mut sizes: Vec<(u32, &str)> = v
            .as_object()?
            .iter()
            .filter_map(|(k, v)| Some((k.parse().ok()?, v.as_str()?)))
            .collect();
        sizes.sort_by_key(|(size, _)| *size);
        sizes
            .iter()
            .find(|(size, _)| *size >= 32)
            .or(sizes.last())
            .map(|(_, p)| (*p).to_owned())
    };
    let rel = pick(&manifest["action"]["default_icon"])
        .or_else(|| pick(&manifest["browser_action"]["default_icon"]))
        .or_else(|| pick(&manifest["icons"]))?;
    if rel.contains("..") {
        return None;
    }
    let path = dir.join(rel.trim_start_matches('/'));
    let mime = match path.extension()?.to_str()?.to_ascii_lowercase().as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "ico" => "image/x-icon",
        _ => return None,
    };
    let bytes = std::fs::read(&path)
        .ok()
        .filter(|b| !b.is_empty() && b.len() <= 512 * 1024)?;
    Some(format!(
        "data:{mime};base64,{}",
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}

/// Shows an extension's popup under `anchor` (its toolbar button), or under the button the
/// puzzle menu was opened from. A second click on the same button closes it.
pub fn open_popup(app: &mut App, window: WindowId, id: String, anchor: Option<rhrome_ui::Anchor>) {
    if app
        .window(window)
        .and_then(|w| w.ext_popup.as_ref())
        .is_some_and(|p| p.ext_id == id)
    {
        app.close_ext_popup(window);
        return;
    }
    if let Some((w, last, at)) = &app.ext_popup_closed {
        if *w == window && *last == id && at.elapsed() < std::time::Duration::from_millis(350) {
            app.ext_popup_closed = None;
            return;
        }
    }
    app.close_ext_popup(window);
    let Some(item) = app.ext_items.iter().find(|e| e.id == id).cloned() else {
        return;
    };
    let Some(page) = item.popup else {
        click_without_popup(app, window, id);
        return;
    };
    let devtools = app.settings.advanced.developer_tools;
    let background = crate::theme::page_rgba(&app.settings, false);
    let Some(w) = app.window_mut(window) else {
        return;
    };
    let rect = match anchor {
        Some(a) => {
            let origin = if w.is_maximized() || w.fullscreen.active() {
                0
            } else {
                (4.0 * crate::win::dpi_scale(w.hwnd)).round() as i32
            };
            crate::flyout::anchor_rect(w.hwnd, origin, a)
        }
        None => w.flyout.anchor(),
    };
    w.flyout.hide();
    let popup = ExtPopup::new(w.hwnd, window, id.clone(), rect);
    let (hwnd, key) = (popup.hwnd, popup.key);
    w.ext_popup = Some(popup);
    hot::register(key, Role::ExtPopup(window), false);
    let config = ViewConfig {
        key,
        profile: ProfileKind::Normal,
        chrome: false,
        devtools,
        smartscreen: false,
        background,
        intercept_all: false,
        internal_scheme: rhrome_core::internal::SCHEME.into(),
    };
    let url = format!("chrome-extension://{id}/{}", page.trim_start_matches('/'));
    tracing::info!(url, "opening extension popup");
    View::create(&app.engine, hwnd, config, app.handler.clone(), move |res| {
        queue::with_app(move |app| match res {
            Ok(view) => {
                let live = app
                    .window_mut(window)
                    .and_then(|w| w.ext_popup.as_mut())
                    .filter(|p| p.key == key);
                let Some(p) = live else {
                    view.close();
                    return;
                };
                hot::attach_view(key, view.clone());
                // Laid out at the largest size first, so the page's preferred width can be measured.
                view.set_bounds(RECT {
                    left: 0,
                    top: 0,
                    right: 800,
                    bottom: 600,
                });
                view.set_document_script(Some(crate::ext_popup::SIZE_SCRIPT.into()));
                view.navigate(&url);
                p.view = Some(view);
                // A page that never reports its size still opens, at a typical popup size.
                crate::ext_popup::later(1500, move |app| {
                    let Some(w) = app.window_mut(window) else {
                        return;
                    };
                    let owner = w.hwnd;
                    if let Some(p) = w.ext_popup.as_mut().filter(|p| p.key == key && !p.shown) {
                        p.resize(owner, 360.0, 480.0);
                    }
                });
            }
            Err(e) => {
                tracing::error!(error = %e, "extension popup failed");
                app.close_ext_popup(window);
            }
        });
    });
}

pub fn list(app: &mut App, key: ViewKey, rid: Option<u64>) -> CmdResult {
    let view = require_view(app)?;
    let root = app.paths.extensions();
    view.list_extensions(move |exts| {
        // Only what the user installed (not the engine's own PDF viewer and clipboard helper).
        let items: Vec<Value> = exts
            .into_iter()
            .filter_map(|e| {
                let (dir, manifest) = find_ext(&root, &e.id, &e.name)?;
                Some(json!({
                    "id": e.id,
                    "name": e.name,
                    "enabled": e.enabled,
                    "version": manifest["version"].as_str(),
                    "has_options": options_page(&manifest).is_some(),
                    "icon": icon_data_url(&dir, &manifest),
                }))
            })
            .collect();
        if let Some(rid) = rid {
            reply(key, rid, Value::Array(items));
        }
    });
    Ok(None)
}

pub fn install(app: &mut App, window: WindowId, key: ViewKey, rid: Option<u64>) -> CmdResult {
    require_view(app)?;
    let owner = app.window(window).map(|w| w.hwnd).unwrap_or_default();
    let dest_root = app.paths.extensions();
    queue::outside(move || {
        let picked = crate::dialogs::pick_file(
            owner,
            "Install extension (.zip, .crx or manifest.json)",
            "Extensions",
            "*.zip;*.crx;manifest.json",
        );
        let Some(picked) = picked else {
            if let Some(rid) = rid {
                reply(key, rid, Value::Null);
            }
            return;
        };
        let prepared = prepare(Path::new(&picked), &dest_root);
        queue::with_app(move |app| {
            let folder = match prepared {
                Ok(f) => f,
                Err(e) => {
                    if let Some(rid) = rid {
                        reply_err(key, rid, e);
                    }
                    return;
                }
            };
            let Some(view) = profile_view(app) else {
                return;
            };
            let folder_str = folder.to_string_lossy().into_owned();
            view.add_extension(&folder_str, move |res| match res {
                Ok(info) => {
                    tracing::info!(name = info.name, "extension installed");
                    queue::with_app(|a| {
                        refresh_toolbar(a);
                    });
                    if let Some(rid) = rid {
                        reply(key, rid, json!({ "id": info.id, "name": info.name }));
                    }
                }
                Err(e) => {
                    let _ = std::fs::remove_dir_all(&folder);
                    if let Some(rid) = rid {
                        reply_err(key, rid, format!("The engine rejected the extension: {e}"));
                    }
                }
            });
        });
    });
    Ok(None)
}

// ───────────────────────── Web stores ─────────────────────────

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Store {
    Chrome,
    Edge,
}

fn is_extension_id(s: &str) -> bool {
    s.len() == 32 && s.bytes().all(|b| (b'a'..=b'p').contains(&b))
}

/// Recognises store detail pages (and bare extension ids) and returns the store and id.
pub fn parse_store_url(input: &str) -> Option<(Store, String)> {
    let input = input.trim();
    if is_extension_id(input) {
        return Some((Store::Chrome, input.to_owned()));
    }
    let url = url::Url::parse(input).ok()?;
    let host = url.host_str()?;
    let store = match host {
        "chromewebstore.google.com" | "chrome.google.com" => Store::Chrome,
        "microsoftedge.microsoft.com" => Store::Edge,
        _ => return None,
    };
    let segments: Vec<&str> = url.path_segments()?.collect();
    let detail = segments.iter().position(|s| *s == "detail")?;
    segments[detail + 1..]
        .iter()
        .find(|s| is_extension_id(s))
        .map(|id| (store, (*id).to_owned()))
}

/// Official update-service URL that redirects to the extension's signed CRX package.
fn crx_url(store: Store, id: &str) -> String {
    match store {
        Store::Chrome => {
            let engine = rhrome_engine::browser_version().unwrap_or_else(|| "130.0.0.0".into());
            let version: String = engine.split(' ').next().unwrap_or("130.0.0.0").to_owned();
            format!(
                "https://clients2.google.com/service/update2/crx?response=redirect&prodversion={version}&acceptformat=crx2,crx3&x=id%3D{id}%26uc"
            )
        }
        Store::Edge => format!(
            "https://edge.microsoft.com/extensionwebstorestorebase/v1/crx?response=redirect&x=id%3D{id}%26installsource%3Dondemand%26uc"
        ),
    }
}

pub fn install_from_store(app: &mut App, key: ViewKey, rid: Option<u64>, input: &str) -> CmdResult {
    require_view(app)?;
    let (store, id) = parse_store_url(input).ok_or(
        "Paste the address of an extension page on the Chrome Web Store or Microsoft Edge Add-ons.",
    )?;
    tracing::info!(?store, id, "downloading extension from store");
    let sender = app.worker.clone();
    let url = crx_url(store, &id);
    std::thread::spawn(move || {
        const LIMIT: u64 = 200 * 1024 * 1024;
        let result = rhrome_privacy::fetch_https_bytes(&url, LIMIT).map_err(|e| e.to_string()).and_then(|b| {
            if b.starts_with(b"Cr24") || b.starts_with(b"PK") {
                Ok(b)
            } else {
                Err("The store did not return an extension package (it may be unavailable in your region or not a Chromium extension).".into())
            }
        });
        sender.send(crate::queue::WorkerResult::ExtensionDownloaded { key, rid, result });
    });
    Ok(None)
}

pub fn finish_store_install(
    app: &mut App,
    key: ViewKey,
    rid: Option<u64>,
    result: Result<Vec<u8>, String>,
) {
    let fail = |msg: String| {
        if let Some(rid) = rid {
            reply_err(key, rid, msg);
        }
    };
    let bytes = match result {
        Ok(b) => b,
        Err(e) => return fail(e),
    };
    let folder = match prepare_archive(&bytes, &app.paths.extensions()) {
        Ok(f) => f,
        Err(e) => return fail(e),
    };
    let Some(view) = profile_view(app) else {
        return fail("Open a normal window first.".into());
    };
    let folder_str = folder.to_string_lossy().into_owned();
    view.add_extension(&folder_str, move |res| match res {
        Ok(info) => {
            tracing::info!(name = info.name, "extension installed from store");
            queue::with_app(|a| {
                refresh_toolbar(a);
            });
            if let Some(rid) = rid {
                reply(key, rid, json!({ "id": info.id, "name": info.name }));
            }
        }
        Err(e) => {
            let _ = std::fs::remove_dir_all(&folder);
            if let Some(rid) = rid {
                reply_err(key, rid, format!("The engine could not install this extension: {e}. Manifest V2 extensions are no longer supported by Chromium."));
            }
        }
    });
}

pub fn toggle(
    app: &mut App,
    key: ViewKey,
    rid: Option<u64>,
    id: String,
    enabled: bool,
) -> CmdResult {
    let view = require_view(app)?;
    view.enable_extension(&id, enabled, move |ok| {
        queue::with_app(|a| {
            refresh_toolbar(a);
        });
        if let Some(rid) = rid {
            reply(key, rid, json!({ "ok": ok }));
        }
    });
    Ok(None)
}

pub fn remove(app: &mut App, key: ViewKey, rid: Option<u64>, id: String) -> CmdResult {
    let view = require_view(app)?;
    view.remove_extension(&id, move |ok| {
        queue::with_app(|a| {
            refresh_toolbar(a);
        });
        if let Some(rid) = rid {
            reply(key, rid, json!({ "ok": ok }));
        }
    });
    Ok(None)
}

/// Opens the extension's options page (or its popup page) in a tab: the "Options" button of
/// the extensions page.
pub fn open(app: &mut App, window: WindowId, id: String) -> CmdResult {
    open_target(app, window, id, false)
}

/// What clicking the toolbar button of an extension without a popup does. Chrome would send the
/// extension its click event, which the engine cannot do: Rhrome opens what the click handler
/// opens when that can be read from the extension's code, else its options page or home page,
/// else it says why nothing happens.
pub fn click_without_popup(app: &mut App, window: WindowId, id: String) {
    let _ = open_target(app, window, id, true);
}

fn open_target(app: &mut App, window: WindowId, id: String, clicked: bool) -> CmdResult {
    let view = require_view(app)?;
    let root = app.paths.extensions();
    let id_for_url = id.clone();
    view.list_extensions(move |exts| {
        let Some(ext) = exts.into_iter().find(|e| e.id == id) else { return };
        let found = find_ext(&root, &ext.id, &ext.name);
        let on_click = if clicked { found.as_ref().and_then(|(dir, m)| click_url(dir, m)) } else { None };
        let manifest = found.map(|(_, m)| m);
        let page = manifest.as_ref().and_then(options_page);
        let homepage = manifest.as_ref().and_then(|m| m["homepage_url"].as_str()).filter(|u| u.starts_with("https://")).map(str::to_owned);
        queue::with_app(move |a| {
            let target = on_click
                .or_else(|| page.map(|page| format!("chrome-extension://{id_for_url}/{}", page.trim_start_matches('/'))))
                .or(homepage);
            match target {
                Some(url) => {
                    a.open_tab(window, url, crate::tabs::OpenOptions::foreground());
                }
                // Nothing to open: the extension works only through Chrome's button click and
                // badge, which the engine does not expose. Say so instead of a missing page.
                None => {
                    if let Some(w) = a.window(window) {
                        let message = format!("{} has no window to open: it relies on Chrome's button click and badge, which Rhrome can't show yet.", ext.name);
                        w.post_chrome(&rhrome_ui::Event::Toast { message }.to_json());
                    }
                }
            }
        });
    });
    Ok(Some(Value::Null))
}

/// The address a simple extension's toolbar click opens. Many register `action.onClicked` with
/// a handler that only opens a fixed page (`chrome.tabs.create({ url: "https://…" })`); that
/// address is read from the background script. None when the code does not follow that pattern.
fn click_url(dir: &Path, manifest: &Value) -> Option<String> {
    let bg = &manifest["background"];
    let mut files: Vec<&str> = bg["service_worker"].as_str().into_iter().collect();
    files.extend(
        bg["scripts"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str),
    );
    files
        .into_iter()
        .filter(|f| !f.contains(".."))
        .find_map(|f| {
            let src = std::fs::read_to_string(dir.join(f.trim_start_matches('/')))
                .ok()
                .filter(|s| s.len() <= 4 * 1024 * 1024)?;
            click_url_in(&src)
        })
}

/// The first `http(s)://` string literal in a `tabs.create(` call that follows
/// `onClicked.addListener` (within a short distance, so it belongs to that handler).
fn click_url_in(src: &str) -> Option<String> {
    let window = |text: &str, len: usize| -> String {
        let mut end = text.len().min(len);
        while !text.is_char_boundary(end) {
            end -= 1;
        }
        text[..end].to_owned()
    };
    let handler = window(&src[src.find("onClicked.addListener")?..], 1500);
    let call = window(&handler[handler.find("tabs.create(")?..], 300);
    let start = ["\"http", "'http", "`http"]
        .iter()
        .filter_map(|q| call.find(q))
        .min()?;
    let quote = call[start..].chars().next()?;
    let rest = &call[start + 1..];
    let url = &rest[..rest.find(quote)?];
    let ok = (url.starts_with("https://") || url.starts_with("http://"))
        && url.len() < 2048
        && !url.contains(char::is_whitespace)
        && !url.contains("${");
    ok.then(|| url.to_owned())
}

fn options_page(manifest: &Value) -> Option<String> {
    manifest["options_ui"]["page"]
        .as_str()
        .or_else(|| manifest["options_page"].as_str())
        .or_else(|| manifest["action"]["default_popup"].as_str())
        .or_else(|| manifest["browser_action"]["default_popup"].as_str())
        .map(str::to_owned)
}

/// Chromium's extension id for a manifest `key`: the first 16 bytes of the SHA-256 of the
/// public key, each hex digit written as a letter from a to p.
fn id_from_key(key_b64: &str) -> Option<String> {
    use base64::Engine as _;
    let der = base64::engine::general_purpose::STANDARD
        .decode(key_b64.trim())
        .ok()?;
    let hex = rhrome_update::sha256_hex(&der);
    hex.get(..32)?
        .chars()
        .map(|c| c.to_digit(16).map(|d| char::from(b'a' + d as u8)))
        .collect()
}

/// Finds an installed extension's folder and manifest. By its id first (store packages carry
/// their key; the newest copy wins when it was installed more than once), else by its name in
/// any of its languages: the engine reports names in the interface language.
fn find_ext(root: &Path, id: &str, name: &str) -> Option<(PathBuf, Value)> {
    let mut by_id: Option<(std::time::SystemTime, PathBuf, Value)> = None;
    let mut by_name = None;
    for entry in std::fs::read_dir(root).ok()?.flatten() {
        let dir = entry.path();
        let Some(m) = read_manifest(&dir.join("manifest.json")) else {
            continue;
        };
        if m["key"].as_str().and_then(id_from_key).as_deref() == Some(id) {
            let modified = entry
                .metadata()
                .and_then(|md| md.modified())
                .unwrap_or(std::time::UNIX_EPOCH);
            if by_id.as_ref().is_none_or(|(t, ..)| modified > *t) {
                by_id = Some((modified, dir, m));
            }
        } else if by_name.is_none() && names_of(&dir, &m).iter().any(|n| n == name) {
            by_name = Some((dir, m));
        }
    }
    by_id.map(|(_, dir, m)| (dir, m)).or(by_name)
}

fn read_manifest(path: &Path) -> Option<Value> {
    let text = std::fs::read_to_string(path).ok()?;
    serde_json::from_str(text.trim_start_matches('\u{feff}')).ok()
}

/// Every name an extension goes by: its manifest name, or for `__MSG_name__` the message in
/// each of its `_locales/<lang>/messages.json`.
fn names_of(dir: &Path, manifest: &Value) -> Vec<String> {
    let Some(raw) = manifest["name"].as_str() else {
        return Vec::new();
    };
    let Some(key) = raw
        .strip_prefix("__MSG_")
        .and_then(|k| k.strip_suffix("__"))
    else {
        return vec![raw.to_owned()];
    };
    let Ok(locales) = std::fs::read_dir(dir.join("_locales")) else {
        return Vec::new();
    };
    locales
        .flatten()
        .filter_map(|l| read_manifest(&l.path().join("messages.json")))
        .filter_map(|msgs| {
            msgs.as_object()?
                .iter()
                .find(|(k, _)| k.eq_ignore_ascii_case(key))
                .and_then(|(_, v)| v["message"].as_str().map(str::to_owned))
        })
        .collect()
}

/// Copies or unpacks the chosen extension into the profile and returns the folder.
fn prepare(picked: &Path, dest_root: &Path) -> Result<PathBuf, String> {
    let name = picked
        .file_name()
        .map(|n| n.to_string_lossy().to_ascii_lowercase())
        .unwrap_or_default();
    if name == "manifest.json" {
        let dest = new_dest(dest_root)?;
        let src = picked.parent().ok_or("invalid path")?;
        return finish_prepare(copy_dir(src, &dest, 0), dest);
    }
    let bytes = std::fs::read(picked).map_err(|e| e.to_string())?;
    prepare_archive(&bytes, dest_root)
}

fn new_dest(dest_root: &Path) -> Result<PathBuf, String> {
    let stamp = format!("{:x}", rhrome_storage::now_ms());
    let dest = dest_root.join(format!("ext-{stamp}"));
    std::fs::create_dir_all(&dest).map_err(|e| e.to_string())?;
    Ok(dest)
}

/// Unpacks a `.crx` (detected by its magic) or `.zip` archive into the profile.
fn prepare_archive(bytes: &[u8], dest_root: &Path) -> Result<PathBuf, String> {
    let dest = new_dest(dest_root)?;
    let zip = if bytes.starts_with(b"Cr24") {
        strip_crx_header(bytes)?
    } else {
        bytes
    };
    let root = finish_prepare(unzip(zip, &dest), dest)?;
    // Store packages keep their key in the CRX header, not in manifest.json. Without it an
    // unpacked extension's id comes from its folder, so a reinstall or update became a "new"
    // extension and lost its settings. With the key the id is stable (and equals Chrome's).
    if let Some(key) = crx3_public_key(bytes) {
        add_manifest_key(&root, &key);
    }
    Ok(root)
}

fn add_manifest_key(root: &Path, public_key: &[u8]) {
    use base64::Engine as _;
    let path = root.join("manifest.json");
    let Some(mut manifest) = read_manifest(&path) else {
        return;
    };
    if manifest.get("key").is_some() {
        return;
    }
    manifest["key"] = Value::String(base64::engine::general_purpose::STANDARD.encode(public_key));
    if let Ok(text) = serde_json::to_string_pretty(&manifest) {
        let _ = std::fs::write(&path, text);
    }
}

/// Reads one protobuf varint.
fn varint(buf: &[u8], pos: &mut usize) -> Option<u64> {
    let mut v = 0u64;
    for shift in (0..64).step_by(7) {
        let b = *buf.get(*pos)?;
        *pos += 1;
        v |= u64::from(b & 0x7f) << shift;
        if b & 0x80 == 0 {
            return Some(v);
        }
    }
    None
}

/// Length-delimited fields of a protobuf message: (field number, bytes).
fn proto_fields(buf: &[u8]) -> Vec<(u64, &[u8])> {
    let mut out = Vec::new();
    let mut pos = 0;
    while pos < buf.len() {
        let Some(tag) = varint(buf, &mut pos) else {
            break;
        };
        match tag & 7 {
            0 => {
                if varint(buf, &mut pos).is_none() {
                    break;
                }
            }
            2 => {
                let Some(len) = varint(buf, &mut pos) else {
                    break;
                };
                let end = pos + len as usize;
                let Some(data) = buf.get(pos..end) else { break };
                out.push((tag >> 3, data));
                pos = end;
            }
            5 => pos += 4,
            1 => pos += 8,
            _ => break,
        }
    }
    out
}

/// The developer's public key from a CRX3 header: the RSA key whose hash is the extension id
/// (`CrxFileHeader.sha256_with_rsa[*].public_key` matched against `signed_header_data.crx_id`).
fn crx3_public_key(bytes: &[u8]) -> Option<Vec<u8>> {
    if bytes.len() < 12
        || &bytes[..4] != b"Cr24"
        || u32::from_le_bytes(bytes[4..8].try_into().ok()?) != 3
    {
        return None;
    }
    let len = u32::from_le_bytes(bytes[8..12].try_into().ok()?) as usize;
    let header = bytes.get(12..12 + len)?;
    let fields = proto_fields(header);
    let crx_id: Option<Vec<u8>> = fields
        .iter()
        .filter(|(f, _)| *f == 10000)
        .flat_map(|(_, d)| proto_fields(d))
        .find(|(f, _)| *f == 1)
        .map(|(_, d)| d.to_vec());
    let keys: Vec<Vec<u8>> = fields
        .iter()
        .filter(|(f, _)| *f == 2)
        .filter_map(|(_, d)| {
            proto_fields(d)
                .into_iter()
                .find(|(f, _)| *f == 1)
                .map(|(_, k)| k.to_vec())
        })
        .collect();
    let id_of = |key: &[u8]| -> Vec<u8> {
        let hex = rhrome_update::sha256_hex(key);
        (0..16)
            .filter_map(|i| u8::from_str_radix(&hex[i * 2..i * 2 + 2], 16).ok())
            .collect()
    };
    match crx_id {
        Some(id) => keys.into_iter().find(|k| id_of(k) == id),
        None => keys.into_iter().next(),
    }
}

fn finish_prepare(result: Result<(), String>, dest: PathBuf) -> Result<PathBuf, String> {
    if let Err(e) = result {
        let _ = std::fs::remove_dir_all(&dest);
        return Err(e);
    }
    // Some archives contain a single top-level folder.
    let root = if dest.join("manifest.json").exists() {
        dest.clone()
    } else {
        let mut dirs = std::fs::read_dir(&dest)
            .map_err(|e| e.to_string())?
            .flatten()
            .filter(|e| e.path().is_dir());
        match (dirs.next(), dirs.next()) {
            (Some(only), None) if only.path().join("manifest.json").exists() => only.path(),
            _ => {
                let _ = std::fs::remove_dir_all(&dest);
                return Err("No manifest.json found in the extension.".into());
            }
        }
    };
    let manifest =
        read_manifest(&root.join("manifest.json")).ok_or("manifest.json is not valid JSON")?;
    if manifest["manifest_version"].as_i64() == Some(2) {
        tracing::warn!("installing a Manifest V2 extension; the engine may refuse it");
    }
    Ok(root)
}

/// CRX3: "Cr24" | version u32 | header_size u32 | header | zip.
fn strip_crx_header(bytes: &[u8]) -> Result<&[u8], String> {
    if bytes.len() < 12 || &bytes[..4] != b"Cr24" {
        return Err("Not a CRX file".into());
    }
    let version = u32::from_le_bytes(bytes[4..8].try_into().map_err(|_| "bad header")?);
    let header_len =
        u32::from_le_bytes(bytes[8..12].try_into().map_err(|_| "bad header")?) as usize;
    let start = match version {
        3 => 12 + header_len,
        2 => {
            // CRX2: key_len at 8, sig_len at 12.
            let sig = u32::from_le_bytes(
                bytes
                    .get(12..16)
                    .ok_or("bad header")?
                    .try_into()
                    .map_err(|_| "bad header")?,
            ) as usize;
            16 + header_len + sig
        }
        _ => return Err(format!("Unsupported CRX version {version}")),
    };
    bytes
        .get(start..)
        .ok_or_else(|| "Truncated CRX file".into())
}

fn unzip(bytes: &[u8], dest: &Path) -> Result<(), String> {
    const LIMIT: u64 = 300 * 1024 * 1024;
    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(bytes))
        .map_err(|e| format!("Invalid archive: {e}"))?;
    let mut total = 0u64;
    for i in 0..archive.len() {
        let mut file = archive.by_index(i).map_err(|e| e.to_string())?;
        // `enclosed_name` rejects absolute paths and `..` (zip-slip).
        let Some(rel) = file.enclosed_name() else {
            continue;
        };
        let out = dest.join(rel);
        if file.is_dir() {
            std::fs::create_dir_all(&out).map_err(|e| e.to_string())?;
            continue;
        }
        if let Some(parent) = out.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let mut buf = Vec::new();
        (&mut file)
            .take(LIMIT - total)
            .read_to_end(&mut buf)
            .map_err(|e| e.to_string())?;
        total += buf.len() as u64;
        if total >= LIMIT {
            return Err("Extension archive is too large".into());
        }
        std::fs::write(&out, buf).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn copy_dir(src: &Path, dest: &Path, depth: usize) -> Result<(), String> {
    if depth > 16 {
        return Err("Extension folder is nested too deeply".into());
    }
    std::fs::create_dir_all(dest).map_err(|e| e.to_string())?;
    for entry in std::fs::read_dir(src).map_err(|e| e.to_string())?.flatten() {
        let ty = entry.file_type().map_err(|e| e.to_string())?;
        let to = dest.join(entry.file_name());
        if ty.is_symlink() {
            continue;
        } else if ty.is_dir() {
            copy_dir(&entry.path(), &to, depth + 1)?;
        } else {
            std::fs::copy(entry.path(), &to).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_developer_key_in_a_crx3_header() {
        fn field(n: u64, data: &[u8]) -> Vec<u8> {
            let mut out = Vec::new();
            let mut tag = n << 3 | 2;
            loop {
                let b = (tag & 0x7f) as u8;
                tag >>= 7;
                if tag == 0 {
                    out.push(b);
                    break;
                }
                out.push(b | 0x80);
            }
            out.push(data.len() as u8);
            out.extend_from_slice(data);
            out
        }
        let dev_key = b"developer-public-key".to_vec();
        let store_key = b"store-public-key".to_vec();
        let hex = rhrome_update::sha256_hex(&dev_key);
        let id: Vec<u8> = (0..16)
            .map(|i| u8::from_str_radix(&hex[i * 2..i * 2 + 2], 16).unwrap())
            .collect();
        let mut header = field(2, &field(1, &store_key));
        header.extend(field(2, &field(1, &dev_key)));
        header.extend(field(10000, &field(1, &id)));
        let mut crx = b"Cr24".to_vec();
        crx.extend(3u32.to_le_bytes());
        crx.extend((header.len() as u32).to_le_bytes());
        crx.extend(&header);
        crx.extend(b"PK");
        assert_eq!(crx3_public_key(&crx), Some(dev_key));
    }

    #[test]
    fn crx_header() {
        let mut crx = b"Cr24".to_vec();
        crx.extend(3u32.to_le_bytes());
        crx.extend(2u32.to_le_bytes());
        crx.extend([0xAA, 0xBB]);
        crx.extend(b"PK");
        assert_eq!(strip_crx_header(&crx).unwrap(), b"PK");
        assert!(strip_crx_header(b"PK\x03\x04").is_err());
    }

    /// `RHROME_TEST_CRX=<path to a .crx> cargo test -p rhrome-browser crx_unpacks -- --ignored`
    #[test]
    #[ignore = "needs a real CRX file"]
    fn crx_unpacks() {
        let path = std::env::var("RHROME_TEST_CRX").expect("set RHROME_TEST_CRX");
        let bytes = std::fs::read(path).unwrap();
        let dir = std::env::temp_dir().join(format!("rhrome-crx-{}", std::process::id()));
        let root = prepare_archive(&bytes, &dir).unwrap();
        let manifest = read_manifest(&root.join("manifest.json")).unwrap();
        assert!(manifest["manifest_version"].as_i64().is_some());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn parses_store_urls() {
        let id = "ddkjiahejlhfcafbddmgiahcphecmpfh";
        assert_eq!(
            parse_store_url(&format!(
                "https://chromewebstore.google.com/detail/ublock-origin-lite/{id}"
            )),
            Some((Store::Chrome, id.into()))
        );
        assert_eq!(
            parse_store_url(&format!(
                "https://chrome.google.com/webstore/detail/x/{id}?hl=en"
            )),
            Some((Store::Chrome, id.into()))
        );
        let edge = "cimighlppcgcoapaliogpjjdehbnofhn";
        assert_eq!(
            parse_store_url(&format!(
                "https://microsoftedge.microsoft.com/addons/detail/ublock-origin-lite/{edge}"
            )),
            Some((Store::Edge, edge.into()))
        );
        assert_eq!(parse_store_url(id), Some((Store::Chrome, id.into())));
        assert_eq!(
            parse_store_url("https://evil.example/detail/x/ddkjiahejlhfcafbddmgiahcphecmpfh"),
            None
        );
    }

    #[test]
    fn options_page_lookup() {
        let m = json!({"options_ui": {"page": "dashboard.html"}});
        assert_eq!(options_page(&m).as_deref(), Some("dashboard.html"));
        let m = json!({"action": {"default_popup": "popup.html"}});
        assert_eq!(options_page(&m).as_deref(), Some("popup.html"));
    }
}

#[cfg(test)]
mod toolbar_tests {
    use super::*;

    #[test]
    fn popup_page_comes_from_the_action() {
        assert_eq!(
            popup_page(&json!({ "action": { "default_popup": "popup.html" } })).as_deref(),
            Some("popup.html")
        );
        assert_eq!(
            popup_page(&json!({ "browser_action": { "default_popup": "p.html" } })).as_deref(),
            Some("p.html")
        );
        assert_eq!(
            popup_page(&json!({ "action": { "default_popup": " " } })),
            None
        );
        assert_eq!(popup_page(&json!({ "name": "x" })), None);
    }

    #[test]
    fn toolbar_icon_prefers_32px_and_stays_inside_the_folder() {
        let dir = std::env::temp_dir().join(format!("rhrome-ext-test-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("img")).unwrap();
        std::fs::write(dir.join("img/16.png"), b"sixteen").unwrap();
        std::fs::write(dir.join("img/32.png"), b"thirty-two").unwrap();
        let m = json!({ "action": { "default_icon": { "16": "img/16.png", "32": "img/32.png" } } });
        let url = icon_data_url(&dir, &m).unwrap();
        assert!(url.starts_with("data:image/png;base64,"));
        assert!(url.ends_with(&base64::Engine::encode(
            &base64::engine::general_purpose::STANDARD,
            b"thirty-two"
        )));
        // Falls back to "icons", and refuses paths that leave the extension's folder.
        assert!(icon_data_url(&dir, &json!({ "icons": { "16": "img/16.png" } })).is_some());
        assert!(icon_data_url(&dir, &json!({ "icons": { "32": "../secret.png" } })).is_none());
        let _ = std::fs::remove_dir_all(&dir);
    }
}

#[cfg(test)]
mod id_tests {
    use super::*;

    #[test]
    fn reads_the_page_a_click_handler_opens() {
        // Dólar Hoje's background script.
        let src = r#"attachBehaviors: function(){
    chrome.action.onClicked.addListener(() => {
      chrome.tabs.create({ url: "https://dolarhoje.com" });
    });"#;
        assert_eq!(click_url_in(src).as_deref(), Some("https://dolarhoje.com"));
        assert_eq!(click_url_in("chrome.browserAction.onClicked.addListener(function(){chrome.tabs.create({url:'http://a.example/x'})})").as_deref(), Some("http://a.example/x"));
        // Computed addresses and handlers that do something else are not guessed.
        assert_eq!(
            click_url_in(
                "chrome.action.onClicked.addListener(t => chrome.tabs.create({ url: chrome.runtime.getURL('p.html') }))"
            ),
            None
        );
        assert_eq!(
            click_url_in(
                "chrome.action.onClicked.addListener(t => chrome.tabs.create({ url: `https://x.example/${t.id}` }))"
            ),
            None
        );
        assert_eq!(
            click_url_in("const u = 'https://x.example'; chrome.tabs.create({ url: u });"),
            None
        );
    }

    #[test]
    fn id_comes_from_the_manifest_key() {
        // uBlock Origin Lite's public key and its Chrome Web Store id.
        let key = "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqJE6DLdtfHXfeaGDSKdUuCvvb3pYEpH7jsuYMdExgIqmKRux2dknlJAnYkamBMcirGBfwCFjqE++TAkCs8AcrYLOGRRMt8oa7DXuFWzgtQpkwigI1+dnIuYLzERLQx/O02/p//fHdDQfxWKvySnN+VHdINOHsUD6OcoC5I7CXIBSrateRpRGpFxxR6F4nWvK3aq2j3L6A/qRg+pr0QVqL8p1TOJG+vSh234YHnsO9Dsys+VNbT0k0n8enCm/VsOCMjihgHpmftd1bSfSr8s1IwBuFdaLVQKghyDn1PvhFNBkuAXu+J/z0/o5Nio+/bIz406ECI9Qtkr9kqVboFDtzwIDAQAB";
        assert_eq!(
            id_from_key(key).as_deref(),
            Some("ddkjiahejlhfcafbddmgiahcphecmpfh")
        );
        assert_eq!(id_from_key("not base64!"), None);
    }

    #[test]
    fn names_cover_every_language() {
        let dir = std::env::temp_dir().join(format!("rhrome-ext-names-{}", std::process::id()));
        for (lang, name) in [("en", "Authenticator"), ("pt_BR", "Autenticador")] {
            std::fs::create_dir_all(dir.join("_locales").join(lang)).unwrap();
            std::fs::write(
                dir.join("_locales").join(lang).join("messages.json"),
                format!(r#"{{"extName":{{"message":"{name}"}}}}"#),
            )
            .unwrap();
        }
        let names = names_of(&dir, &json!({ "name": "__MSG_extName__" }));
        assert!(
            names.contains(&"Authenticator".to_owned())
                && names.contains(&"Autenticador".to_owned())
        );
        assert_eq!(
            names_of(&dir, &json!({ "name": "Dólar Hoje" })),
            vec!["Dólar Hoje".to_owned()]
        );
        let _ = std::fs::remove_dir_all(&dir);
    }
}
