//! Favicons for bookmarks: kept per page address (from an import) and per host (from visited
//! pages), so the bookmarks bar and its folder menus can show site icons like Chrome does.
//! Icons are PNG bytes; nothing is ever fetched from the network for them.

use crate::{Result, Storage, now_ms, url_host};
use rusqlite::{OptionalExtension, params};

/// Larger icons are ignored: bar icons are drawn at 16 px.
const MAX_ICON_BYTES: usize = 64 * 1024;

fn page_key(url: &str) -> String {
    format!("u:{url}")
}

fn host_key(url: &str) -> Option<String> {
    url_host(url)
        .filter(|h| !h.is_empty())
        .map(|h| format!("h:{h}"))
}

impl Storage {
    /// A page showed this icon: it becomes its host's icon, and replaces the page's own
    /// icon if one was imported. Returns whether anything changed.
    pub fn record_page_favicon(&self, url: &str, png: &[u8]) -> Result<bool> {
        if png.is_empty()
            || png.len() > MAX_ICON_BYTES
            || !(url.starts_with("http://") || url.starts_with("https://"))
        {
            return Ok(false);
        }
        let Some(host) = host_key(url) else {
            return Ok(false);
        };
        let now = now_ms();
        let mut changed = self.conn().execute(
            "INSERT INTO favicons (key, png, updated_at) VALUES (?1, ?2, ?3)
             ON CONFLICT(key) DO UPDATE SET png = excluded.png, updated_at = excluded.updated_at
             WHERE favicons.png IS NOT excluded.png",
            params![host, png, now],
        )? > 0;
        changed |= self.conn().execute(
            "UPDATE favicons SET png = ?2, updated_at = ?3 WHERE key = ?1 AND png IS NOT ?2",
            params![page_key(url), png, now],
        )? > 0;
        Ok(changed)
    }

    /// Icons imported from another browser, per page address. A host without an icon yet
    /// takes the first one seen. Returns how many were stored.
    pub fn import_favicons(&mut self, icons: &[(String, Vec<u8>)]) -> Result<usize> {
        let tx = self.conn_mut().transaction()?;
        let mut stored = 0;
        {
            let mut page = tx.prepare(
                "INSERT INTO favicons (key, png, updated_at) VALUES (?1, ?2, ?3)
                 ON CONFLICT(key) DO UPDATE SET png = excluded.png, updated_at = excluded.updated_at",
            )?;
            let mut host = tx.prepare(
                "INSERT OR IGNORE INTO favicons (key, png, updated_at) VALUES (?1, ?2, ?3)",
            )?;
            let now = now_ms();
            for (url, png) in icons {
                if png.is_empty() || png.len() > MAX_ICON_BYTES {
                    continue;
                }
                page.execute(params![page_key(url), png, now])?;
                if let Some(h) = host_key(url) {
                    host.execute(params![h, png, now])?;
                }
                stored += 1;
            }
        }
        tx.commit()?;
        Ok(stored)
    }

    /// The icon for a page: its own imported icon, else its host's.
    pub fn favicon_for(&self, url: &str) -> Result<Option<Vec<u8>>> {
        let mut stmt = self
            .conn()
            .prepare_cached("SELECT png FROM favicons WHERE key = ?1")?;
        if let Some(png) = stmt
            .query_row([page_key(url)], |r| r.get::<_, Vec<u8>>(0))
            .optional()?
        {
            return Ok(Some(png));
        }
        match host_key(url) {
            Some(h) => Ok(stmt.query_row([h], |r| r.get::<_, Vec<u8>>(0)).optional()?),
            None => Ok(None),
        }
    }

    pub fn clear_favicons(&self) -> Result<usize> {
        Ok(self.conn().execute("DELETE FROM favicons", [])?)
    }
}

#[cfg(test)]
mod tests {
    use crate::Storage;

    #[test]
    fn page_icon_wins_over_host_icon() {
        let mut s = Storage::in_memory().unwrap();
        assert!(
            s.record_page_favicon("https://docs.google.com/a", b"host")
                .unwrap()
        );
        assert!(
            !s.record_page_favicon("https://docs.google.com/b", b"host")
                .unwrap(),
            "same icon is no change"
        );
        s.import_favicons(&[(
            "https://docs.google.com/spreadsheets/x".into(),
            b"sheet".to_vec(),
        )])
        .unwrap();
        assert_eq!(
            s.favicon_for("https://docs.google.com/spreadsheets/x")
                .unwrap()
                .unwrap(),
            b"sheet"
        );
        assert_eq!(
            s.favicon_for("https://docs.google.com/other")
                .unwrap()
                .unwrap(),
            b"host"
        );
        assert!(s.favicon_for("https://example.com/").unwrap().is_none());
        assert!(!s.record_page_favicon("rhrome://settings/", b"x").unwrap());
        s.clear_favicons().unwrap();
        assert!(
            s.favicon_for("https://docs.google.com/a")
                .unwrap()
                .is_none()
        );
    }
}
