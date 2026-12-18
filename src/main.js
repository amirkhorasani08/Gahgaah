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
function getAutostart() {
  if (IS_MAC) return !!app.getLoginItemSettings().openAtLogin;
  if (process.platform !== 'win32') return !!settings.autostartDev;
  try { execFileSync('reg', ['query', RUN_KEY, '/v', 'Gahgaah'], { stdio: 'ignore', windowsHide: true }); return true; } catch (e) { return false; }
}
function setAutostart(on) {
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
  win.setBounds({ x: Math.round(x), y: Math.round(Math.max(w.y, y)), width: WIN_W, height: winH });
}

let curZone = null, curDisplay = null;
function showPopup() {
  curDisplay = displayForTaskbar();
  curZone = clockZone(curDisplay);
  placeWindow(curDisplay, curZone);
  win.webContents.send('popup:show');
  win.showInactive(); // never steal focus from what the user is doing
  win.setAlwaysOnTop(true, 'pop-up-menu');
  visible = true;
}
function hidePopup() {
  if (!win) return;
  win.hide();
  visible = false;
  pinned = false;
  win.webContents.send('popup:hide');
}
function togglePinned() { if (visible) hidePopup(); else { showPopup(); } }

let dwellStart = 0, lastInside = 0;
function poll() {
  if (!win) return;
  const p = screen.getCursorScreenPoint();
  const d = screen.getDisplayNearestPoint(p);
  const zone = clockZone(d);
  const now = Date.now();
  const inZone = inside(p, zone);
  if (!visible) {
    if (inZone) {
      if (!dwellStart) dwellStart = now;
      if (now - dwellStart >= settings.hoverDelay) { showPopup(); lastInside = now; dwellStart = 0; }
    } else dwellStart = 0;
    return;
  }
  const b = win.getBounds();
  const inWin = inside(p, { x: b.x, y: b.y, w: b.width, h: b.height });
  if (inZone || inWin) lastInside = now;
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

ipcMain.handle('prayer', async (_e, { lat, lon, date }) => {
  // date = DD-MM-YYYY (Gregorian). Method 7 = University of Tehran.
  const url = `https://api.aladhan.com/v1/timings/${date}?latitude=${lat}&longitude=${lon}&method=${settings.method}`;
  const j = await getJSON(url);
  const t = j && j.data && j.data.timings;
  if (!t) throw new Error('bad response');
  return { fajr: t.Fajr, sunrise: t.Sunrise, dhuhr: t.Dhuhr, asr: t.Asr, maghrib: t.Maghrib, isha: t.Isha };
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

ipcMain.handle('settings:get', () => ({ ...settings, autostart: getAutostart(), version: app.getVersion() }));
ipcMain.handle('settings:set', (_e, patch) => {
  if (patch && typeof patch === 'object') {
    if ('autostart' in patch) { setAutostart(patch.autostart); delete patch.autostart; }
    settings = { ...settings, ...patch };
    saveSettings();
    if ('opacity' in patch) applyOpacity();
  }
  return { ...settings, autostart: getAutostart(), version: app.getVersion() };
});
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
};
const MAC_WORDS = [[/ویندوز/g, 'مک'], [/وینډوز/g, 'مک'], [/ويندوز/g, 'ماك'], [/Windows/g, 'macOS']];
const trayTxt = () => { const a = TRAY_TXT[settings.lang] || TRAY_TXT.fa; return IS_MAC ? a.map((x) => MAC_WORDS.reduce((s, [re, w]) => s.replace(re, w), x)) : a; };
ipcMain.on('lang', (_e, l) => { if (TRAY_TXT[l]) { settings.lang = l; updateTray(true); } });
ipcMain.on('open', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.on('hide', () => hidePopup());

// ---------- tray ----------
// The tray icon shows today's Jalali day number; hovering shows the full Jalali date (e.g. ۲۷/آذر/۱۴۰۵).
const Jalali = require('./jalali.js');
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const faNum = (n) => String(n).replace(/\d/g, (c) => FA_DIGITS[c]);
const FA_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
let trayDayKey = '';
function trayIcon(jd) {
  // Windows takes the multi-size .ico; macOS takes the PNG (+ @2x for Retina) sized for the menu bar.
  const img = nativeImage.createFromPath(path.join(__dirname, 'tray', IS_MAC ? `day-${jd}.png` : `day-${jd}.ico`));
  return img.isEmpty() ? nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 }) : img;
}
function updateTray(force) {
  if (!tray) return;
  const j = Jalali.toJalali(new Date());
  const key = `${j.jy}-${j.jm}-${j.jd}`;
  if (!force && key === trayDayKey) return;
  trayDayKey = key;
  tray.setImage(trayIcon(j.jd));
  tray.setToolTip(`${faNum(j.jd)}/${FA_MONTHS[j.jm - 1]}/${faNum(j.jy)}`);
}
function buildTray() {
  const j = Jalali.toJalali(new Date());
  tray = new Tray(trayIcon(j.jd));
  updateTray(true);
  setInterval(() => updateTray(false), 30 * 1000);
  powerMonitor.on('resume', () => updateTray(true));
  const menu = () => Menu.buildFromTemplate([
    { label: trayTxt()[0], click: () => { showPopup(); pinned = true; win.focus(); } },
    { label: trayTxt()[1], type: 'checkbox', checked: getAutostart(), click: (it) => setAutostart(it.checked) },
    { type: 'separator' },
    { label: trayTxt()[2], click: () => { app.isQuitting = true; app.quit(); } },
  ]);
  tray.on('click', () => { if (visible) hidePopup(); else { showPopup(); pinned = true; win.focus(); } });
  tray.on('right-click', () => tray.popUpContextMenu(menu()));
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
  setInterval(poll, POLL_MS);
  // Make sure the window repositions when displays change.
  screen.on('display-metrics-changed', () => { if (visible) showPopup(); });
});
