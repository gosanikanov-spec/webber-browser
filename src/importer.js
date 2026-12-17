'use strict';

// Imports bookmarks and history from Helium (imput's Chromium-based browser).
//
// Helium keeps a standard Chromium profile folder:
//   Linux:   $HELIUM_CONFIG_HOME or ~/.config, then net.imput.helium
//   macOS:   ~/Library/Application Support/net.imput.helium
//   Windows: %LOCALAPPDATA%\imput\Helium\User Data
// Inside it, each profile ("Default", "Profile 1", …) has a Bookmarks JSON file and a
// History SQLite database. Passwords and cookies are encrypted with Helium's own key,
// so they are deliberately left alone.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Chromium stores times as microseconds since 1601-01-01.
const WEBKIT_EPOCH_OFFSET_MS = 11644473600000;
const MAX_HISTORY = 5000;

function heliumRoot() {
  const home = os.homedir();
  if (process.platform === 'darwin') return path.join(home, 'Library', 'Application Support', 'net.imput.helium');
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    return path.join(local, 'imput', 'Helium', 'User Data');
  }
  const config = process.env.HELIUM_CONFIG_HOME || process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  return path.join(config, 'net.imput.helium');
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

const hasData = (dir) => fs.existsSync(path.join(dir, 'History')) || fs.existsSync(path.join(dir, 'Bookmarks'));

// Profiles that have something to import, with the names the user gave them.
function findProfiles(root = heliumRoot()) {
  if (!fs.existsSync(root)) return [];
  const names = (readJson(path.join(root, 'Local State')) || {}).profile?.info_cache || {};
  let dirs = Object.keys(names);
  if (!dirs.length) {
    try {
      dirs = fs.readdirSync(root).filter((d) => d === 'Default' || /^Profile \d+$/.test(d));
    } catch { dirs = []; }
  }
  return dirs
    .filter((d) => hasData(path.join(root, d)))
    .map((d) => ({ dir: d, name: (names[d] && names[d].name) || d, path: path.join(root, d) }));
}

function readBookmarks(profilePath) {
  const data = readJson(path.join(profilePath, 'Bookmarks'));
  if (!data || !data.roots) return [];
  const out = [];
  const walk = (node, folder) => {
    if (!node) return;
    if (node.type === 'url' && /^https?:/i.test(node.url || '')) {
      out.push({ title: node.name || '', url: node.url, folder });
    } else if (Array.isArray(node.children)) {
      const here = node.name && folder !== null ? (folder ? `${folder}/${node.name}` : node.name) : '';
      for (const child of node.children) walk(child, here);
    }
  };
  // The bookmark bar's own name ("Bookmarks bar") isn't useful as a folder label.
  for (const key of ['bookmark_bar', 'other', 'synced']) {
    const root = data.roots[key];
    if (root && Array.isArray(root.children)) for (const child of root.children) walk(child, '');
  }
  return out;
}

function readHistory(profilePath) {
  const src = path.join(profilePath, 'History');
  if (!fs.existsSync(src)) return [];
  // Helium may be running and holding the database; work on a copy.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'webber-import-'));
  try {
    const copy = path.join(tmp, 'History');
    fs.copyFileSync(src, copy);
    for (const extra of ['-wal', '-journal']) {
      if (fs.existsSync(src + extra)) fs.copyFileSync(src + extra, copy + extra);
    }
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(copy, { readOnly: true });
    try {
      const rows = db.prepare(
        // last_visit_time is in microseconds, too big for a JS number; let SQLite
        // turn it into milliseconds first.
        `SELECT url, title, visit_count AS visits, last_visit_time / 1000 AS t
           FROM urls
          WHERE hidden = 0 AND (url LIKE 'http://%' OR url LIKE 'https://%')
          ORDER BY last_visit_time DESC
          LIMIT ${MAX_HISTORY}`,
      ).all();
      return rows.map((r) => ({
        url: r.url,
        title: r.title || '',
        visits: Math.max(1, Number(r.visits) || 1),
        last: Math.max(0, Number(r.t) - WEBKIT_EPOCH_OFFSET_MS),
      }));
    } finally {
      db.close();
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

// Reads one profile. Errors in one part don't stop the other.
function readProfile(profilePath) {
  const result = { bookmarks: [], history: [], errors: [] };
  try { result.bookmarks = readBookmarks(profilePath); } catch (err) { result.errors.push(`bookmarks: ${err.message}`); }
  try { result.history = readHistory(profilePath); } catch (err) {
    result.errors.push(/EBUSY|EPERM|locked/i.test(err.message)
      ? 'history: Helium has it locked. Close Helium and try again.'
      : `history: ${err.message}`);
  }
  return result;
}

module.exports = { heliumRoot, findProfiles, readProfile, readBookmarks, readHistory };
