// Gahgaah (گهگاه) — calendar that pops up when the mouse rests
// on the Windows taskbar clock (no click needed).
const { app, BrowserWindow, screen, ipcMain, Tray, Menu, nativeImage, shell, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_ID = 'com.amirkhorasani08.gahgaah';
const UA = 'Gahgaah/' + app.getVersion() + ' (+https://github.com/amirkhorasani08)';
const POLL_MS = 90;
const HIDE_AFTER_MS = 450;

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
const IS_MAC = process.platform === 'darwin';
const IS_LINUX = process.platform === 'linux';
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);
if (IS_MAC && app.dock) app.dock.hide(); // menu-bar app, no Dock icon

// ---------- settings (userData/settings.json) ----------
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const DEFAULTS = {
  city: { name: 'بردسکن', lat: 35.2641198, lon: 57.9641198 },
  method: 7, // University of Tehran (Institute of Geophysics)
  hoverDelay: 350,
  clockWidth: 170,
  firstRunDone: false,
  prayers: ['fajr', 'dhuhr', 'maghrib'],
  theme: 'violet',
  lang: 'fa',
  calendar: 'jalali',
  opacity: 100,
  fullscreenGuard: true, // don't pop up over fullscreen games/players
  openMode: 'hover', // 'hover' = rest the mouse on the clock; 'click' = click the tray icon to open/close
};
let settings = { ...DEFAULTS };
// Carry settings over once from the app's old name (up to v1.2.1).
function migrateOldSettings() {
  try {
    if (fs.existsSync(settingsFile())) return;
    const old = path.join(app.getPath('appData'), 'Rooznama', 'settings.json');
    if (!fs.existsSync(old)) return;
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.copyFileSync(old, settingsFile());
  } catch (e) { /* ignore */ }
}
function loadSettings() {
  migrateOldSettings();
  try { settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch (e) { settings = { ...DEFAULTS }; }
}
function saveSettings() {
  try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch (e) { /* ignore */ }
}

// ---------- start with Windows ----------
function exePath() {
  // Portable build extracts to %TEMP%; register the real file instead.
  return process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
}
// Registry Run key HKCU\...\Run\Gahgaah, managed directly with reg.exe
// (Electron's login-item API did not report the state back reliably,
// so the switch in settings snapped back).
const { execFileSync } = require('child_process');
const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
// Linux: XDG autostart entry (~/.config/autostart/gahgaah.desktop)
const linuxAutostartFile = () => path.join(app.getPath('appData'), 'autostart', 'gahgaah.desktop');
function linuxExec() { return process.env.APPIMAGE || process.execPath; }
function getAutostart() {
  if (IS_LINUX) return fs.existsSync(linuxAutostartFile());
  if (IS_MAC) return !!app.getLoginItemSettings().openAtLogin;
  if (process.platform !== 'win32') return !!settings.autostartDev;
  try { execFileSync('reg', ['query', RUN_KEY, '/v', 'Gahgaah'], { stdio: 'ignore', windowsHide: true }); return true; } catch (e) { return false; }
}
function setAutostart(on) {
  if (IS_LINUX) {
    try {
      if (on) {
        fs.mkdirSync(path.dirname(linuxAutostartFile()), { recursive: true });
        fs.writeFileSync(linuxAutostartFile(), ['[Desktop Entry]', 'Type=Application', 'Name=Gahgaah',
          'Comment=Persian calendar', `Exec="${linuxExec()}" --hidden`, 'Terminal=false',
          'X-GNOME-Autostart-enabled=true', ''].join('\n'));
      } else if (fs.existsSync(linuxAutostartFile())) fs.unlinkSync(linuxAutostartFile());
    } catch (e) { /* ignore */ }
    return getAutostart();
  }
  if (IS_MAC) { try { app.setLoginItemSettings({ openAtLogin: !!on, openAsHidden: true }); } catch (e) { /* ignore */ } return getAutostart(); }
  if (process.platform !== 'win32') { settings.autostartDev = !!on; return !!on; }
  try {
    if (on) execFileSync('reg', ['add', RUN_KEY, '/v', 'Gahgaah', '/t', 'REG_SZ', '/d', '"' + exePath() + '" --hidden', '/f'], { stdio: 'ignore', windowsHide: true });
    else execFileSync('reg', ['delete', RUN_KEY, '/v', 'Gahgaah', '/f'], { stdio: 'ignore', windowsHide: true });
    // remove autostart entries left by the app's old name (up to v1.2.1)
    for (const old of ['electron.app.Rooznama', 'Rooznama']) {
      try { execFileSync('reg', ['delete', RUN_KEY, '/v', old, '/f'], { stdio: 'ignore', windowsHide: true }); } catch (e) { /* none */ }
    }
  } catch (e) { /* ignore */ }
  return getAutostart();
}

// ---------- popup window ----------
let win = null;
let tray = null;
let visible = false;
let pinned = false; // settings open / typing: don't auto-hide
let winH = 600;
const WIN_W = 372;

function applyOpacity() {
  if (win) win.setOpacity(Math.max(0.3, Math.min(1, (settings.opacity || 100) / 100)));
}

function createWindow() {
  win = new BrowserWindow({
    width: WIN_W, height: winH, show: false, frame: false, transparent: true,
    resizable: false, movable: false, minimizable: false, maximizable: false,
    skipTaskbar: true, alwaysOnTop: true, focusable: true, hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, 'pop-up-menu');
  if (IS_MAC) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile(path.join(__dirname, 'index.html'));
  applyOpacity();
  win.on('blur', () => { if (pinned) { pinned = false; hidePopup(); } });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

function displayForTaskbar() {
  const pt = screen.getCursorScreenPoint();
  return screen.getDisplayNearestPoint(pt);
}

// Where the taskbar clock lives on this display (DIP). Handles a bottom
// taskbar (default), top/right/left taskbars and an auto-hidden one.
function clockZone(d) {
  const b = d.bounds, w = d.workArea;
  const cw = settings.clockWidth;
  const bottomH = (b.y + b.height) - (w.y + w.height);
  const topH = w.y - b.y;
  const rightW = (b.x + b.width) - (w.x + w.width);
  const leftW = w.x - b.x;
  // GNOME and similar: the clock sits in the middle of the top bar
  if (IS_LINUX && topH > 0 && /gnome|unity|budgie|pantheon/i.test(process.env.XDG_CURRENT_DESKTOP || '')) {
    return { x: b.x + b.width / 2 - cw / 2, y: b.y, w: cw, h: topH, edge: 'top', center: true };
  }
  if (bottomH > 0) return { x: b.x + b.width - cw, y: w.y + w.height, w: cw, h: bottomH, edge: 'bottom' };
  if (topH > 0) return { x: b.x + b.width - cw, y: b.y, w: cw, h: topH, edge: 'top' };
  if (rightW > 0) return { x: w.x + w.width, y: b.y + b.height - 90, w: rightW, h: 90, edge: 'right' };
  if (leftW > 0) return { x: b.x, y: b.y + b.height - 90, w: leftW, h: 90, edge: 'left' };
  // auto-hide taskbar: bottom-right strip
  return { x: b.x + b.width - cw, y: b.y + b.height - 48, w: cw, h: 48, edge: 'bottom' };
}
const inside = (p, r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

function placeWindow(d, zone) {
  const w = d.workArea, gap = 10;
  let x = w.x + w.width - WIN_W - gap;
  let y = w.y + w.height - winH - gap;
  if (zone.edge === 'top') y = w.y + gap;
  if (zone.edge === 'left') x = w.x + gap;
  if (zone.center) x = w.x + w.width / 2 - WIN_W / 2;
  win.setBounds({ x: Math.round(x), y: Math.round(Math.max(w.y, y)), width: WIN_W, height: winH });
}

let curZone = null, curDisplay = null;
function showPopup() {
  curDisplay = displayForTaskbar();
  curZone = clockZone(curDisplay);
  placeWindow(curDisplay, curZone);
  win.webContents.send('popup:show');
  win.webContents.send('update:state', publicUpdate());
  // re-check quietly if the last check is old (e.g. the PC slept for days)
  if (Date.now() - updateState.checkedAt > 3 * 3600 * 1000) checkForUpdate();
  win.showInactive(); // never steal focus from what the user is doing
  win.setAlwaysOnTop(true, 'pop-up-menu');
  visible = true;
}
let lastHideAt = 0;
let openedByClick = false;
function hidePopup() {
  if (!win) return;
  if (visible) lastHideAt = Date.now();
  openedByClick = false;
  win.hide();
  visible = false;
  pinned = false;
  win.webContents.send('popup:hide');
}
function togglePinned() { if (visible) hidePopup(); else { showPopup(); } }

let dwellStart = 0, lastInside = 0, guardChecking = false;
function poll() {
  if (!win) return;
  const p = screen.getCursorScreenPoint();
  const d = screen.getDisplayNearestPoint(p);
  const zone = clockZone(d);
  const now = Date.now();
  const inZone = inside(p, zone);
  const clickMode = settings.openMode === 'click';
  if (!visible && clickMode) { dwellStart = 0; return; } // opens only from the tray icon
  if (!visible) {
    if (inZone) {
      if (!dwellStart) dwellStart = now;
      // Prefetch the fullscreen check while dwelling, so the PowerShell
      // query overlaps the hover delay instead of adding to it.
      if (process.platform === 'win32' && now - dwellStart > 100 && Date.now() - guardCache.at > 800) fullscreenBlocks();
      if (now - dwellStart >= settings.hoverDelay) {
        if (process.platform !== 'win32') { showPopup(); lastInside = now; dwellStart = 0; }
        else if (!guardChecking) {
          guardChecking = true;
          fullscreenBlocks().then((blocked) => {
            guardChecking = false;
            if (visible) return;
            if (blocked) { dwellStart = Date.now() - settings.hoverDelay + 700; return; } // re-check shortly
            const p2 = screen.getCursorScreenPoint();
            if (inside(p2, clockZone(screen.getDisplayNearestPoint(p2)))) { showPopup(); lastInside = Date.now(); dwellStart = 0; }
            else dwellStart = 0;
          }).catch(() => { guardChecking = false; });
        }
      }
    } else dwellStart = 0;
    return;
  }
  const b = win.getBounds();
  const inWin = inside(p, { x: b.x, y: b.y, w: b.width, h: b.height });
  if (inZone || inWin) lastInside = now;
  else if (clickMode || openedByClick) return; // stays open until the icon is clicked again
  else if (!pinned && now - lastInside > HIDE_AFTER_MS) hidePopup();
}

// ---------- network (main process: no CORS, proper User-Agent) ----------
async function getJSON(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'fa,en' }, signal: ctrl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(t); }
}

// Calculation methods. Aladhan ids, plus 100 = "time.ir": a custom set
// (Fajr 18°, Maghrib 4.3°, Isha 14°, Jafari midnight) calibrated so the
// times match time.ir (the Iranian official-time site), which has no
// public API for arbitrary coordinates.
function methodQuery(method) {
  const m = Number(method);
  if (m === 100) return 'method=99&methodSettings=18,4.3,14&midnightMode=1';
  // Shia methods: midnight = halfway from sunset to Fajr (نیمه‌شب شرعی)
  const jafari = m === 7 || m === 0;
  return 'method=' + (Number.isFinite(m) ? m : 7) + (jafari ? '&midnightMode=1' : '');
}
ipcMain.handle('prayer', async (_e, { lat, lon, date }) => {
  // date = DD-MM-YYYY (Gregorian).
  const url = `https://api.aladhan.com/v1/timings/${date}?latitude=${lat}&longitude=${lon}&${methodQuery(settings.method)}`;
  const j = await getJSON(url);
  const t = j && j.data && j.data.timings;
  if (!t) throw new Error('bad response');
  return { fajr: t.Fajr, sunrise: t.Sunrise, dhuhr: t.Dhuhr, asr: t.Asr, sunset: t.Sunset, maghrib: t.Maghrib, isha: t.Isha, midnight: t.Midnight };
});

ipcMain.handle('holidays', async (_e, { jy, jm }) => {
  const mm = String(jm).padStart(2, '0');
  const j = await getJSON(`https://api.persian-calendar.ir/api/v1/calendar/get-month/${jy}/${mm}`);
  return (j && j.data || []).map((d) => ({ day: parseInt(String(d.shamsiDate).split('/')[2], 10), holiday: !!d.isHoliday, title: d.holidayDesription || '' }));
});

ipcMain.handle('geocode', async (_e, q) => {
  const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=7&accept-language=fa&addressdetails=1&q=' + encodeURIComponent(q);
  const list = await getJSON(url);
  return (list || []).map((r) => {
    const a = r.address || {};
    const name = a.city || a.town || a.village || a.county || r.name || (r.display_name || '').split(',')[0];
    const region = [a.state || a.province, a.country].filter(Boolean).join('، ');
    return { name, region, lat: parseFloat(r.lat), lon: parseFloat(r.lon) };
  });
});

ipcMain.handle('reverse', async (_e, { lat, lon }) => {
  try {
    const r = await getJSON(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=fa&lat=${lat}&lon=${lon}`);
    const a = (r && r.address) || {};
    return a.city || a.town || a.village || a.county || a.state || '';
  } catch (e) { return ''; }
});

ipcMain.handle('settings:get', () => ({ ...settings, autostart: getAutostart(), version: app.getVersion(), update: publicUpdate() }));
ipcMain.handle('settings:set', (_e, patch) => {
  if (patch && typeof patch === 'object') {
    if ('autostart' in patch) { setAutostart(patch.autostart); delete patch.autostart; }
    settings = { ...settings, ...patch };
    saveSettings();
    if ('opacity' in patch) applyOpacity();
    if ('lang' in patch || 'calendar' in patch) updateTray(true);
  }
  return { ...settings, autostart: getAutostart(), version: app.getVersion(), update: publicUpdate() };
});
ipcMain.handle('update:check', async () => checkForUpdate());
ipcMain.on('pin', (_e, on) => {
  pinned = !!on;
  if (pinned && win) { win.focus(); }
});
ipcMain.on('resize', (_e, h) => {
  const nh = Math.max(300, Math.min(900, Math.ceil(h)));
  if (nh === winH || !win) return;
  winH = nh;
  if (visible && curDisplay) placeWindow(curDisplay, curZone); else win.setSize(WIN_W, winH);
});
const TRAY_TXT = {
  fa: ['نمایش تقویم', 'اجرا همراه با ویندوز', 'خروج', 'گهگاه — تقویم'],
  prs: ['نمایش تقویم', 'اجرا همراه با ویندوز', 'خروج', 'گهگاه — تقویم'],
  ps: ['کلیز ښودل', 'له وینډوز سره پیلول', 'وتل', 'گهگاه — کلیز'],
  ar: ['عرض التقويم', 'التشغيل مع ويندوز', 'خروج', 'گهگاه — التقويم'],
  en: ['Show calendar', 'Start with Windows', 'Quit', 'Gahgaah — calendar'],
  es: ['Mostrar calendario', 'Iniciar con Windows', 'Salir', 'Gahgaah — calendario'],
  sv: ['Visa kalender', 'Starta med Windows', 'Avsluta', 'Gahgaah — kalender'],
  de: ['Kalender anzeigen', 'Mit Windows starten', 'Beenden', 'Gahgaah — Kalender'],
  fr: ['Afficher le calendrier', 'Lancer avec Windows', 'Quitter', 'Gahgaah — calendrier'],
};
const MAC_WORDS = [[/ویندوز/g, 'مک'], [/وینډوز/g, 'مک'], [/ويندوز/g, 'ماك'], [/Windows/g, 'macOS']];
const trayTxt = () => { const a = TRAY_TXT[settings.lang] || TRAY_TXT.fa; return IS_MAC ? a.map((x) => MAC_WORDS.reduce((s, [re, w]) => s.replace(re, w), x)) : a; };
ipcMain.on('lang', (_e, l) => { if (TRAY_TXT[l]) { settings.lang = l; updateTray(true); } });
ipcMain.on('open', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.on('hide', () => hidePopup());


// ---------- update check (GitHub releases) ----------
const RELEASES_URL = 'https://github.com/amirkhorasani08/Gahgaah/releases';
let updateState = { available: false, latest: null, url: RELEASES_URL, error: false, checkedAt: 0 };
function publicUpdate() {
  return { current: app.getVersion(), latest: updateState.latest, available: updateState.available, url: updateState.url, error: updateState.error };
}
function cmpVersion(a, b) {
  const pa = String(a).split('.').map((x) => parseInt(x, 10) || 0);
  const pb = String(b).split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}
async function checkForUpdate() {
  try {
    const j = await getJSON('https://api.github.com/repos/amirkhorasani08/Gahgaah/releases/latest');
    const latest = String((j && j.tag_name) || '').replace(/^v/i, '');
    if (!latest) throw new Error('no tag');
    updateState = {
      available: cmpVersion(latest, app.getVersion()) > 0,
      latest,
      url: (j && j.html_url) || RELEASES_URL,
      error: false,
      checkedAt: Date.now(),
    };
  } catch (e) {
    updateState = { ...updateState, error: true, checkedAt: Date.now() };
  }
  updateTray(true); // badge on/off + tooltip line
  if (win && !win.isDestroyed()) win.webContents.send('update:state', publicUpdate());
  return publicUpdate();
}

// ---------- fullscreen guard (Windows) ----------
// When the foreground window covers its whole monitor, the calendar
// must not pop up over it. Mode 'players': only media players block.
// Mode 'all': every app blocks. Windows' own windows (File Explorer,
// shell, Settings, …) are always exempt. Detection is a short
// PowerShell/Win32 query, run only when the mouse dwells on the clock
// corner, and cached briefly. On macOS/other platforms it never blocks.
const { execFile } = require('child_process');
const PLAYER_PROCS = new Set([
  'vlc', 'mpc-hc', 'mpc-hc64', 'mpc-be', 'mpc-be64', 'mpc-qt', 'potplayer', 'potplayermini', 'potplayermini64',
  'wmplayer', 'microsoft.media.player', 'mediaplayer', 'mpv', 'mpvnet', 'kmplayer', 'kmplayer64', 'gom', 'gomplayer',
  'smplayer', 'bsplayer', 'kodi', 'plex', 'plexhtpc', 'jellyfinmediaplayer', 'celluloid', 'totem', 'dragonplayer',
  'quicktimeplayer', 'divx player', 'powerdvd', 'windvd', 'splash', 'zoomplayer', 'mpc', 'mplayer', 'ffplay',
]);
const isPlayerProc = (p) => PLAYER_PROCS.has(p) || /^(mpc-|potplayer|kmplayer|gom)/.test(p);
// Note: applicationframehost is NOT exempt — the new Windows Media
// Player runs inside it, so exempting it let the calendar pop over it.
const EXEMPT_PROCS = new Set([
  'explorer', 'dwm', 'searchhost', 'startmenuexperiencehost', 'shellexperiencehost', 'textinputhost',
  'systemsettings', 'lockapp', 'sihost', 'taskmgr', 'consent', 'credentialuibroker',
  'smartscreen', 'widgets', 'widgetservice', 'securityhealthsystray', 'ctfmon', 'fontdrvhost', 'csrss', 'winlogon',
]);
const EXEMPT_CLASSES = new Set(['progman', 'workerw', 'shell_traywnd', 'shell_secondarytraywnd', 'notifyiconoverflowwindow']);
// The query runs in ONE long-lived PowerShell process: the C# helper is
// compiled once, then each request is a line on stdin and the answer a
// line on stdout. The script goes in with -EncodedCommand (UTF-16LE
// base64); passing it with -Command broke on the embedded quotes and
// here-string, so the check failed silently and never blocked (v1.6.x).
const FG_PS = [
  "$ErrorActionPreference='SilentlyContinue'",
  'Add-Type -TypeDefinition @"',
  'using System; using System.Runtime.InteropServices; using System.Text;',
  'public class GG {',
  ' [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
  ' [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);',
  ' [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint f);',
  ' [DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern bool GetMonitorInfo(IntPtr h, ref MONITORINFO m);',
  ' [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);',
  ' [DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);',
  ' [DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int state);',
  ' [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }',
  ' [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Auto)] public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }',
  '}',
  '"@',
  'function Q {',
  '  $quns=5; [void][GG]::SHQueryUserNotificationState([ref]$quns)',
  '  $h=[GG]::GetForegroundWindow(); if ($h -eq [IntPtr]::Zero) { return "none|none|0|0|0|0|0|0|0|0|$quns" }',
  '  $r=New-Object GG+RECT; [void][GG]::GetWindowRect($h,[ref]$r)',
  '  $mon=[GG]::MonitorFromWindow($h,2); $mi=New-Object GG+MONITORINFO; $mi.cbSize=[Runtime.InteropServices.Marshal]::SizeOf($mi); [void][GG]::GetMonitorInfo($mon,[ref]$mi)',
  '  $procId=0; [void][GG]::GetWindowThreadProcessId($h,[ref]$procId)',
  '  $p=""; try { $p=(Get-Process -Id $procId -ErrorAction Stop).ProcessName } catch { $p="unknown" }',
  '  $sb=New-Object System.Text.StringBuilder 256; [void][GG]::GetClassName($h,$sb,256)',
  '  return "$p|$($sb.ToString())|$($r.Left)|$($r.Top)|$($r.Right)|$($r.Bottom)|$($mi.rcMonitor.Left)|$($mi.rcMonitor.Top)|$($mi.rcMonitor.Right)|$($mi.rcMonitor.Bottom)|$quns"',
  '}',
  '[Console]::Out.WriteLine("ready"); [Console]::Out.Flush()',
  'while ($true) {',
  '  $line=[Console]::In.ReadLine(); if ($line -eq $null) { break }',
  '  $out="err"; try { $out=Q } catch { $out="err" }',
  '  [Console]::Out.WriteLine($out); [Console]::Out.Flush()',
  '}',
].join('\n');
const { spawn } = require('child_process');
let guardProc = null, guardBuf = '', guardWaiters = [], guardFails = 0;
function startGuardProc() {
  try {
    const enc = Buffer.from(FG_PS, 'utf16le').toString('base64');
    guardProc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    guardBuf = '';
    guardProc.stdout.setEncoding('utf8');
    guardProc.stdout.on('data', (chunk) => {
      guardBuf += chunk;
      let i;
      while ((i = guardBuf.indexOf('\n')) >= 0) {
        const line = guardBuf.slice(0, i).trim();
        guardBuf = guardBuf.slice(i + 1);
        if (!line || line === 'ready') continue;
        const w = guardWaiters.shift();
        if (w) w(line);
      }
    });
    const dead = () => { guardProc = null; guardWaiters.splice(0).forEach((w) => w('')); };
    guardProc.on('exit', dead);
    guardProc.on('error', dead);
  } catch (e) { guardProc = null; }
}
function guardQuery() {
  return new Promise((resolve) => {
    if (!guardProc) startGuardProc();
    if (!guardProc) { resolve(''); return; }
    let done = false;
    const finish = (line) => { if (done) return; done = true; resolve(line); };
    guardWaiters.push(finish);
    // First call also waits for PowerShell to start and compile (~1-2 s).
    setTimeout(() => {
      if (done) return;
      const i = guardWaiters.indexOf(finish); if (i >= 0) guardWaiters.splice(i, 1);
      if (++guardFails >= 3 && guardProc) { try { guardProc.kill(); } catch (e) { /* ignore */ } guardProc = null; guardFails = 0; }
      finish('');
    }, 4000);
    try { guardProc.stdin.write('q\n'); } catch (e) { finish(''); }
  });
}
function parseGuard(line) {
  const f = String(line || '').trim().split('|');
  if (f.length < 11) return false;
  const proc = f[0].trim().toLowerCase();
  const cls = f[1].trim().toLowerCase();
  const [l, t, r, b, ml, mt, mr, mb] = f.slice(2, 10).map(Number);
  const quns = Number(f[10] || 5);
  const own = proc === 'gahgaah' || proc === 'electron' ||
    proc === path.basename(exePath(), path.extname(exePath())).toLowerCase();
  if (own) return false;
  // QUNS (Windows' own report): 2 = a fullscreen app is running,
  // 3 = Direct3D fullscreen game, 4 = presentation mode.
  if (quns === 2 || quns === 3 || quns === 4) return true;
  // Any other window covering the whole monitor (player, browser video,
  // game). A maximised app only covers the work area, so it does not.
  const fullscreen = r > l && b > t && l <= ml + 2 && t <= mt + 2 && r >= mr - 2 && b >= mb - 2;
  return fullscreen && !EXEMPT_PROCS.has(proc) && !EXEMPT_CLASSES.has(cls);
}
let guardCache = { at: 0, blocked: false };
let guardPromise = null;
function fullscreenBlocks() {
  if (process.platform !== 'win32' || settings.fullscreenGuard === false) return Promise.resolve(false);
  if (Date.now() - guardCache.at < 1000) return Promise.resolve(guardCache.blocked);
  if (guardPromise) return guardPromise;
  guardPromise = guardQuery().then((line) => {
    guardPromise = null;
    let blocked = false;
    try { blocked = parseGuard(line); if (line) guardFails = 0; } catch (e) { blocked = false; } // never break the calendar on detection failure
    guardCache = { at: Date.now(), blocked };
    return blocked;
  });
  return guardPromise;
}
app.on('will-quit', () => { if (guardProc) { try { guardProc.kill(); } catch (e) { /* ignore */ } } });

// ---------- keep the tray icon next to the clock (Windows) ----------
// Windows 11 stores each tray icon under
// HKCU\Control Panel\NotifyIconSettings\<id> with IsPromoted=1 meaning
// "show next to the clock, not in the ^ overflow" — the same value the
// Settings app flips. We set it for our executable. The entry only
// exists after the icon has been shown once, hence the retries; if
// Windows still keeps it in the overflow, the user can drag it out
// once and Windows remembers.
function ensureTrayPromoted() {
  if (process.platform !== 'win32') return;
  const ps = [
    "$ErrorActionPreference='SilentlyContinue'",
    'Get-ChildItem "HKCU:\\Control Panel\\NotifyIconSettings" | ForEach-Object {',
    '  $p = Get-ItemProperty $_.PSPath',
    "  if ($p.ExecutablePath -and ($p.ExecutablePath -eq $env:GAHGAAH_EXE -or $p.ExecutablePath -like '*Gahgaah*')) {",
    '    New-ItemProperty -Path $_.PSPath -Name IsPromoted -Value 1 -PropertyType DWord -Force | Out-Null',
    '  }',
    '}',
  ].join('\n');
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')],
    { windowsHide: true, timeout: 8000, env: { ...process.env, GAHGAAH_EXE: exePath() } }, () => { /* best effort */ });
}

// ---------- tray ----------
// The tray icon shows today's Jalali day number; hovering shows the
// weekday and full date in the chosen language and calendar
// (e.g. پنج‌شنبه ۱۲ آذر ۱۴۰۵), plus a line when a new version exists.
const Jalali = require('./jalali.js');
const I18N = require('./i18n.js');
function trayDateParts(date) {
  const cal = settings.calendar || 'jalali';
  if (cal === 'gregorian') return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
  if (cal === 'hijri') {
    const p = {};
    new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { year: 'numeric', month: 'numeric', day: 'numeric' })
      .formatToParts(date).forEach((x) => { p[x.type] = x.value; });
    return { y: parseInt(p.year, 10), m: parseInt(p.month, 10), d: parseInt(p.day, 10) };
  }
  const j = Jalali.toJalali(date); // jalali + afghan share the same math
  return { y: j.jy, m: j.jm, d: j.jd };
}
function trayTooltip(date) {
  const lang = I18N.WEEKDAYS[settings.lang] ? settings.lang : 'fa';
  const cal = settings.calendar || 'jalali';
  const p = trayDateParts(date);
  const wd = I18N.WEEKDAYS[lang][date.getDay()];
  const mn = I18N.monthName(cal, p.m, lang);
  const D = (x) => I18N.digits(x, lang);
  let line = (lang === 'en' && cal === 'gregorian')
    ? `${wd}, ${mn} ${D(p.d)}, ${D(p.y)}`
    : I18N.LATIN.includes(lang) ? `${wd}, ${D(p.d)} ${mn} ${D(p.y)}`
    : `${wd} ${D(p.d)} ${mn} ${D(p.y)}`;
  if (updateState.available) line += '\n' + I18N.tr(lang, 'updateAvailable') + ' (' + D(updateState.latest) + ')';
  return line;
}
// Day icon with a red badge dot in the top corner (new version).
function badgedTrayIcon(jd) {
  try {
    const S = IS_MAC ? 36 : 32;
    let img = nativeImage.createFromPath(path.join(__dirname, 'tray', `day-${jd}.png`));
    if (img.isEmpty()) return trayIcon(jd);
    img = img.resize({ width: S, height: S });
    const bmp = Buffer.from(img.toBitmap()); // BGRA
    const cx = S - (IS_MAC ? 8 : 7), cy = IS_MAC ? 8 : 7, r = IS_MAC ? 6.5 : 5.5;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > r + 1.6) continue;
      const i = (y * S + x) * 4;
      if (dist <= r) { bmp[i] = 70; bmp[i + 1] = 60; bmp[i + 2] = 255; bmp[i + 3] = 255; } // red
      else { bmp[i] = 255; bmp[i + 1] = 255; bmp[i + 2] = 255; bmp[i + 3] = 255; } // white ring
    }
    return nativeImage.createFromBitmap(bmp, { width: S, height: S, scaleFactor: IS_MAC ? 2 : 1 });
  } catch (e) { return trayIcon(jd); }
}
let trayDayKey = '';
function trayIcon(jd) {
  // Windows takes the multi-size .ico; macOS takes the PNG (+ @2x for Retina) sized for the menu bar.
  const img = nativeImage.createFromPath(path.join(__dirname, 'tray', (IS_MAC || IS_LINUX) ? `day-${jd}.png` : `day-${jd}.ico`));
  return img.isEmpty() ? nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 }) : img;
}
function updateTray(force) {
  if (!tray) return;
  const now = new Date();
  const j = Jalali.toJalali(now);
  const key = `${j.jy}-${j.jm}-${j.jd}|${settings.lang}|${settings.calendar}|${updateState.available ? updateState.latest : ''}`;
  if (!force && key === trayDayKey) return;
  trayDayKey = key;
  tray.setImage(trayIcon(j.jd)); // update mark lives on the popup header, not the icon
  tray.setToolTip(trayTooltip(now));
  if (IS_LINUX && trayMenu) tray.setContextMenu(trayMenu()); // Linux indicators show this menu on click
}
let trayMenu = null;
function buildTray() {
  const j = Jalali.toJalali(new Date());
  tray = new Tray(trayIcon(j.jd), '8f2c1d4e-6b3a-4c9d-9e1f-2a5b7c8d0e11');
  updateTray(true);
  setInterval(() => updateTray(false), 30 * 1000);
  powerMonitor.on('resume', () => updateTray(true));
  const menu = () => Menu.buildFromTemplate([
    ...(updateState.available ? [{ label: I18N.tr(settings.lang, 'updateAvailable') + ' (' + updateState.latest + ')', click: () => shell.openExternal(updateState.url) }, { type: 'separator' }] : []),
    { label: trayTxt()[0], click: () => { if (IS_LINUX) { if (visible) hidePopup(); else { showPopup(); openedByClick = true; } } else { showPopup(); pinned = true; win.focus(); } } },
    { label: trayTxt()[1], type: 'checkbox', checked: getAutostart(), click: (it) => setAutostart(it.checked) },
    { type: 'separator' },
    { label: trayTxt()[2], click: () => { app.isQuitting = true; app.quit(); } },
  ]);
  // A click on the window's own blur would hide it a moment before the tray
  // click arrives and the click would reopen it; remember a very recent hide.
  // In both modes the icon toggles: first click opens, second click closes
  // (like the other taskbar icons). Opened by click, it stays until clicked again.
  tray.on('click', () => {
    if (visible || Date.now() - lastHideAt < 600) hidePopup();
    else { showPopup(); openedByClick = true; }
  });
  tray.on('right-click', () => tray.popUpContextMenu(menu()));
  if (IS_LINUX) { trayMenu = menu; tray.setContextMenu(menu()); }
}

app.on('second-instance', () => { if (win) { showPopup(); pinned = true; win.focus(); } });
app.on('window-all-closed', (e) => { /* keep running in tray */ });

app.whenReady().then(() => {
  loadSettings();
  if (!settings.firstRunDone) {
    setAutostart(true); // start with Windows by default
    settings.firstRunDone = true;
    saveSettings();
  }
  createWindow();
  buildTray();
  // Check for a new version on every start (i.e. after each Windows
  // sign-in, since the app autostarts); the tray badge appears only
  // while a newer release exists and goes away once updated.
  setTimeout(() => { checkForUpdate(); }, 4000);
  setInterval(() => { checkForUpdate(); }, 6 * 3600 * 1000);
  powerMonitor.on('resume', () => setTimeout(() => checkForUpdate(), 15000));
  // Ask Windows to keep the tray icon next to the clock (not in the
  // ^ overflow). The registry entry appears after the icon is shown,
  // so retry a few times.
  [500, 1500, 4000, 10000, 30000, 90000].forEach((ms) => setTimeout(ensureTrayPromoted, ms));
  if (process.platform === 'win32') setTimeout(startGuardProc, 2000);
  setInterval(poll, POLL_MS);
  // Make sure the window repositions when displays change.
  screen.on('display-metrics-changed', () => { if (visible) showPopup(); });
});
