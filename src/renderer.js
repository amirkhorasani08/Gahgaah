/* global Jalali, Calendars, I18N, rz, SOLAR_OCCASIONS */
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const CAL_IDS = ['jalali', 'hijri', 'gregorian', 'afghan'];

let settings = null;
let lang = 'fa';
let mainCal = 'jalali';
let todayDate = null;          // Date (today)
let view = null;               // {y, m} in mainCal
let selDate = null;            // selected Date
let holidays = {};             // "jy-jm" -> [{day, holiday, title}]
let prayer = null;
let prayerKey = '';
let updateInfo = null; // {current, latest, available, url, error}

const MAC_WORDS = [[/ویندوز/g, 'مک'], [/وینډوز/g, 'مک'], [/ويندوز/g, 'ماك'], [/Windows/g, 'macOS']];
const forMac = (s) => (rz.platform === 'darwin' && typeof s === 'string' ? MAC_WORDS.reduce((a, [re, w]) => a.replace(re, w), s) : s);
const t = (key, vars) => forMac(I18N.tr(lang, key, vars));
const D = (s) => I18N.digits(s, lang);
const calOf = (id) => Calendars[id];
const dateStr = (cal, date, withSlash) => {
  const p = calOf(cal).from(date);
  const mn = I18N.monthName(cal, p.m, lang);
  return withSlash ? D(p.d) + '/' + mn + '/' + D(p.y) : D(p.d) + ' ' + mn + ' ' + D(p.y);
};
const weekdayName = (date) => I18N.WEEKDAYS[lang][date.getDay()];
const otherCals = () => CAL_IDS.filter((c) => c !== mainCal);

// ---------- language ----------
function applyLang() {
  const L = I18N.LANGS.find((x) => x.id === lang) || I18N.LANGS[0];
  document.documentElement.lang = L.id === 'prs' ? 'fa-AF' : L.id;
  document.documentElement.dir = L.dir;
  $('back').textContent = L.dir === 'ltr' ? '‹' : '›';
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  const wd = $('wdRow');
  wd.innerHTML = '';
  I18N.WD_SHORT[lang].forEach((s, i) => { const sp = document.createElement('span'); sp.textContent = s; if (i === 6) sp.className = 'fri'; wd.appendChild(sp); });
  const ls = $('langSel');
  ls.innerHTML = '';
  I18N.LANGS.forEach((l) => { const o = document.createElement('option'); o.value = l.id; o.textContent = l.name; ls.appendChild(o); });
  ls.value = lang;
  buildLangMenu();
  rz.setLang && rz.setLang(lang);
}
async function setLang(id) {
  lang = id;
  settings = await rz.setSettings({ lang: id });
  applyLang();
  refreshAll();
  if (!$('setView').hidden) fillSettings();
}
function buildLangMenu() {
  const m = $('langMenu');
  m.innerHTML = '';
  I18N.LANGS.forEach((l) => {
    const b = document.createElement('button');
    b.textContent = l.name;
    if (l.id === lang) b.className = 'on';
    b.addEventListener('click', () => { m.hidden = true; setLang(l.id); });
    m.appendChild(b);
  });
}
$('langBtn').addEventListener('click', (e) => { e.stopPropagation(); $('langMenu').hidden = !$('langMenu').hidden; });
document.addEventListener('click', (e) => { if (!e.target.closest('#langMenu') && !e.target.closest('#langBtn')) $('langMenu').hidden = true; });

// ---------- clock ----------
function tick() {
  const now = new Date();
  $('hm').textContent = D(pad(now.getHours()) + ':' + pad(now.getMinutes()));
  $('ss').textContent = D(pad(now.getSeconds()));
  if (!todayDate || !Calendars.sameDay(now, todayDate)) {
    const first = !todayDate;
    todayDate = Calendars.atNoon(now.getFullYear(), now.getMonth() + 1, now.getDate());
    if (first || !selDate) goToday();
    else { renderHeader(); renderMonth(); }
    loadPrayer();
  }
  updateNextPrayer(now);
  setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
}
function goToday() {
  const p = calOf(mainCal).from(todayDate);
  view = { y: p.y, m: p.m };
  selDate = todayDate;
  renderHeader();
  renderMonth();
}
function refreshAll() { if (todayDate) { renderHeader(); renderMonth(); renderPrayer(); } }

function renderHeader() {
  $('weekday').textContent = weekdayName(todayDate);
  $('dateMain').textContent = dateStr(mainCal, todayDate, true);
  // small line under the clock: Gregorian, or Solar Hijri when Gregorian is main
  const alt = mainCal === 'gregorian' ? 'jalali' : 'gregorian';
  $('dateAlt').textContent = dateStr(alt, todayDate, false);
  renderTodayEvent();
}

// ---------- occasions ----------
function eventsFor(date) {
  const j = Jalali.toJalali(date);
  const out = [];
  const h = (holidays[j.jy + '-' + j.jm] || []).find((x) => x.day === j.jd);
  if (h && h.title) out.push({ title: h.title, holiday: h.holiday });
  const s = SOLAR_OCCASIONS[j.jm + '-' + j.jd];
  if (s && !out.some((e) => e.title.includes(s) || s.includes(e.title))) out.push({ title: s, holiday: false });
  return out;
}
function isOff(date) {
  if (date.getDay() === 5) return true; // Friday
  const j = Jalali.toJalali(date);
  const h = (holidays[j.jy + '-' + j.jm] || []).find((x) => x.day === j.jd);
  return !!(h && h.holiday);
}
function renderTodayEvent() {
  const el = $('todayEvent');
  const ev = eventsFor(todayDate);
  if (!ev.length) { el.hidden = true; return; }
  el.hidden = false;
  el.textContent = '✦ ' + ev.map((e) => e.title).join(' · ');
  el.classList.toggle('holiday', ev.some((e) => e.holiday));
}

// ---------- month grid ----------
function renderMonth() {
  const cal = calOf(mainCal);
  const { y, m } = view;
  $('monthTitle').textContent = I18N.monthName(mainCal, m, lang) + ' ' + D(y);
  const first = cal.first(y, m);
  const len = cal.len(y, m);
  const startCol = (first.getDay() + 1) % 7; // Saturday = 0
  const grid = $('grid');
  grid.innerHTML = '';
  for (let i = 0; i < startCol; i++) grid.appendChild(document.createElement('span'));
  const jMonths = new Set();
  for (let d = 1; d <= len; d++) {
    const date = Calendars.addDays(first, d - 1);
    const j = Jalali.toJalali(date); jMonths.add(j.jy + '-' + j.jm);
    const el = document.createElement('div');
    el.className = 'day';
    el.textContent = D(d);
    if (isOff(date)) el.classList.add('off');
    if (Calendars.sameDay(date, todayDate)) el.classList.add('today');
    if (selDate && Calendars.sameDay(date, selDate)) el.classList.add('sel');
    if (eventsFor(date).length) { const dot = document.createElement('i'); dot.className = 'dot'; el.appendChild(dot); }
    el.addEventListener('mouseenter', () => showDayInfo(date));
    el.addEventListener('mouseleave', () => showDayInfo(selDate));
    el.addEventListener('click', () => { selDate = date; renderMonth(); });
    grid.appendChild(el);
  }
  showDayInfo(selDate || first);
  jMonths.forEach((k) => { const [jy, jm] = k.split('-').map(Number); loadHolidays(jy, jm); });
}

function showDayInfo(date) {
  const box = $('dayInfo');
  box.innerHTML = '';
  if (!date) return;
  const head = document.createElement('div');
  head.textContent = weekdayName(date) + ' ' + dateStr(mainCal, date, false);
  box.appendChild(head);
  const alt = document.createElement('span');
  alt.className = 'alt';
  alt.textContent = otherCals().map((c) => dateStr(c, date, false)).join(' · ');
  box.appendChild(alt);
  eventsFor(date).forEach((e) => {
    const s = document.createElement('span');
    s.className = 'ev' + (e.holiday ? ' h' : '');
    s.textContent = (e.holiday ? '● ' : '✦ ') + e.title;
    box.appendChild(s);
  });
}

async function loadHolidays(jy, jm) {
  const key = jy + '-' + jm;
  if (holidays[key]) return;
  try {
    const cached = JSON.parse(localStorage.getItem('hol-' + key) || 'null');
    if (cached && cached.length) { holidays[key] = cached; scheduleRerender(); return; }
  } catch (e) { /* ignore */ }
  holidays[key] = [];
  try {
    const list = await rz.holidays({ jy, jm });
    holidays[key] = list.filter((x) => x.title || x.holiday);
    if (list.length) localStorage.setItem('hol-' + key, JSON.stringify(holidays[key]));
    scheduleRerender();
  } catch (e) { delete holidays[key]; }
}
let rerenderTimer = null;
function scheduleRerender() {
  if (rerenderTimer) return;
  rerenderTimer = setTimeout(() => { rerenderTimer = null; renderMonth(); renderTodayEvent(); }, 30);
}

function shiftMonth(delta) {
  view = Calendars.shift(view.y, view.m, delta);
  const tp = calOf(mainCal).from(todayDate);
  selDate = tp.y === view.y && tp.m === view.m ? todayDate : null;
  renderMonth();
}
// right-hand › = next, left-hand ‹ = previous (mirrored for English)
$('prevM').addEventListener('click', () => shiftMonth(-1));
$('nextM').addEventListener('click', () => shiftMonth(1));
$('monthTitle').addEventListener('click', goToday);
document.addEventListener('wheel', (e) => { if (!$('mainView').hidden && e.target.closest('.cal')) shiftMonth(e.deltaY > 0 ? 1 : -1); });

// ---------- prayer times ----------
const PRAYERS = [
  { k: 'fajr', cls: 'fajr' }, { k: 'sunrise', cls: 'sunrise' }, { k: 'dhuhr', cls: 'dhuhr' },
  { k: 'asr', cls: 'asr' }, { k: 'maghrib', cls: 'maghrib' }, { k: 'isha', cls: 'isha' },
];
const clean = (x) => String(x || '').slice(0, 5);
const enabledPrayers = () => {
  const on = (settings && settings.prayers) || ['fajr', 'dhuhr', 'maghrib'];
  return PRAYERS.filter((p) => on.includes(p.k));
};
async function loadPrayer(force) {
  if (!settings) return;
  const now = new Date();
  const date = pad(now.getDate()) + '-' + pad(now.getMonth() + 1) + '-' + now.getFullYear();
  const c = settings.city;
  const key = date + '|' + c.lat.toFixed(4) + ',' + c.lon.toFixed(4) + '|' + settings.method;
  $('cityName').textContent = c.name;
  if (!force && key === prayerKey && prayer) { renderPrayer(); return; }
  try {
    const cached = JSON.parse(localStorage.getItem('pray2') || 'null');
    if (!force && cached && cached.key === key) { prayer = cached.t; prayerKey = key; renderPrayer(); return; }
  } catch (e) { /* ignore */ }
  try {
    const r = await rz.prayer({ lat: c.lat, lon: c.lon, date });
    prayer = {};
    PRAYERS.forEach((p) => { prayer[p.k] = clean(r[p.k]); });
    prayerKey = key;
    localStorage.setItem('pray2', JSON.stringify({ key, t: prayer }));
    renderPrayer();
  } catch (e) {
    $('nextPrayer').textContent = t('offline');
    setTimeout(() => loadPrayer(true), 60000);
  }
}
function renderPrayer() {
  const row = $('prayerRow');
  const list = enabledPrayers();
  row.innerHTML = '';
  row.style.gridTemplateColumns = 'repeat(' + Math.min(3, Math.max(1, list.length)) + ', 1fr)';
  $('nextPrayer').textContent = '';
  list.forEach((p) => {
    const el = document.createElement('div');
    el.className = 'pchip ' + p.cls;
    el.id = 'p-' + p.k;
    const l = document.createElement('div'); l.className = 'pl'; l.textContent = t(p.k);
    const v = document.createElement('div'); v.className = 'pt'; v.textContent = prayer && prayer[p.k] ? D(prayer[p.k]) : '--:--';
    el.append(l, v);
    row.appendChild(el);
  });
  $('prayer').hidden = list.length === 0;
  if (settings) $('cityName').textContent = settings.city.name;
  updateNextPrayer(new Date());
}
function updateNextPrayer(now) {
  if (!prayer) return;
  const list = enabledPrayers().filter((p) => prayer[p.k]);
  if (!list.length) return;
  const mins = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const items = list.map((p) => { const [h, m] = prayer[p.k].split(':').map(Number); return { k: p.k, id: 'p-' + p.k, at: h * 60 + m }; });
  let next = items.find((x) => x.at > mins);
  let diff;
  if (next) diff = next.at - mins; else { next = items[0]; diff = next.at + 1440 - mins; }
  items.forEach((x) => { const el = $(x.id); if (el) el.classList.toggle('next', x === next); });
  const h = Math.floor(diff / 60), m = Math.floor(diff % 60);
  const tm = h ? t('hm', { h: D(h), m: D(m) }) : t('m', { m: D(m) });
  $('nextPrayer').textContent = t('until', { p: t(next.k), t: tm });
}

// ---------- themes ----------
const THEMES = ['violet', 'win11', 'win11light', 'mono', 'ocean', 'sunset', 'forest', 'rose'];
function applyTheme(id) {
  document.documentElement.dataset.theme = THEMES.includes(id) ? id : 'violet';
  document.querySelectorAll('.theme').forEach((b) => b.classList.toggle('on', b.dataset.id === document.documentElement.dataset.theme));
}
function buildThemePicker() {
  const box = $('themes');
  box.innerHTML = '';
  THEMES.forEach((id) => {
    const b = document.createElement('button');
    b.className = 'theme';
    b.dataset.id = id;
    const sw = document.createElement('span'); sw.className = 'sw sw-' + id;
    const nm = document.createElement('span'); nm.textContent = t('t_' + id);
    b.append(sw, nm);
    b.addEventListener('click', async () => { applyTheme(id); settings = await rz.setSettings({ theme: id }); });
    box.appendChild(b);
  });
  applyTheme(settings.theme);
}
function buildPrayerChecks() {
  const box = $('prayerChecks');
  box.innerHTML = '';
  PRAYERS.forEach((p) => {
    const l = document.createElement('label');
    l.className = 'chk';
    const i = document.createElement('input'); i.type = 'checkbox'; i.checked = (settings.prayers || []).includes(p.k);
    const bx = document.createElement('span'); bx.className = 'box';
    const tx = document.createElement('span'); tx.textContent = t(p.k);
    l.append(i, bx, tx);
    i.addEventListener('change', async () => {
      const sel = [...box.querySelectorAll('input')].map((x, idx) => (x.checked ? PRAYERS[idx].k : null)).filter(Boolean);
      settings = await rz.setSettings({ prayers: sel });
      renderPrayer();
    });
    box.appendChild(l);
  });
}

// ---------- settings ----------
function fillSettings() {
  $('curCity').textContent = settings.city.name;
  $('curCoords').textContent = settings.city.lat.toFixed(4) + ', ' + settings.city.lon.toFixed(4);
  $('autostart').checked = !!settings.autostart;
  $('delay').value = settings.hoverDelay;
  $('delayVal').textContent = D(settings.hoverDelay) + ' ms';
  $('ver').textContent = t('version') + ' ' + D(settings.version || '');
  $('method').value = String(settings.method);
  $('calSel').value = mainCal;
  $('langSel').value = lang;
  $('fsGuard').value = settings.fullscreenGuard === 'all' ? 'all' : 'players';
  renderUpdate();
  $('opacity').value = settings.opacity || 100;
  $('opacityVal').textContent = D(settings.opacity || 100) + '%';
  buildPrayerChecks();
  buildThemePicker();
}
function openSettings() {
  $('mainView').hidden = true; $('setView').hidden = false;
  $('langMenu').hidden = true;
  rz.pin(true);
  fillSettings();
  $('results').innerHTML = '';
  window.scrollTo(0, 0);
  setTimeout(() => { $('q').focus({ preventScroll: true }); window.scrollTo(0, 0); }, 50);
}
function closeSettings() {
  $('setView').hidden = true; $('mainView').hidden = false;
  window.scrollTo(0, 0);
  rz.pin(false);
}
$('gear').addEventListener('click', openSettings);
$('updMark').addEventListener('click', openSettings);
$('back').addEventListener('click', closeSettings);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('setView').hidden) closeSettings(); else rz.hide(); } });

function msg(text) { const d = document.createElement('div'); d.className = 'res-msg'; d.textContent = text; $('results').replaceChildren(d); }
async function setCity(city) {
  settings = await rz.setSettings({ city });
  $('curCity').textContent = city.name;
  $('curCoords').textContent = city.lat.toFixed(4) + ', ' + city.lon.toFixed(4);
  msg(t('saved') + ' ' + city.name);
  prayer = null; prayerKey = '';
  loadPrayer(true);
}
const toLatin = (s) => s.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫]/g, '.').replace(/[،]/g, ',');
async function search() {
  const raw = $('q').value.trim();
  if (!raw) return;
  const q = toLatin(raw);
  const mm = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (mm) {
    const lat = parseFloat(mm[1]), lon = parseFloat(mm[2]);
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) { msg(t('badCoords')); return; }
    msg(t('locating'));
    const name = (await rz.reverse({ lat, lon })) || (lat.toFixed(3) + ', ' + lon.toFixed(3));
    setCity({ name, lat, lon });
    return;
  }
  msg(t('searching'));
  try {
    const list = await rz.geocode(raw);
    if (!list.length) { msg(t('notFound')); return; }
    const box = $('results');
    box.innerHTML = '';
    list.forEach((r) => {
      const b = document.createElement('button');
      b.className = 'res';
      b.textContent = r.name;
      const rg = document.createElement('span'); rg.className = 'rg'; rg.textContent = r.region;
      b.appendChild(rg);
      b.addEventListener('click', () => setCity({ name: r.name, lat: r.lat, lon: r.lon }));
      box.appendChild(b);
    });
  } catch (e) { msg(t('offline')); }
}
$('go').addEventListener('click', search);
$('q').addEventListener('keydown', (e) => { if (e.key === 'Enter') search(); });
$('autostart').addEventListener('change', async (e) => { settings = await rz.setSettings({ autostart: e.target.checked }); e.target.checked = !!settings.autostart; });
$('delay').addEventListener('input', (e) => { $('delayVal').textContent = D(e.target.value) + ' ms'; });
$('delay').addEventListener('change', async (e) => { settings = await rz.setSettings({ hoverDelay: parseInt(e.target.value, 10) }); });
$('method').addEventListener('change', async (e) => { settings = await rz.setSettings({ method: parseInt(e.target.value, 10) }); prayer = null; prayerKey = ''; loadPrayer(true); });
$('opacity').addEventListener('input', (e) => { $('opacityVal').textContent = D(e.target.value) + '%'; rz.setSettings({ opacity: parseInt(e.target.value, 10) }).then((s2) => { settings = s2; }); });
$('calSel').addEventListener('change', async (e) => { mainCal = e.target.value; settings = await rz.setSettings({ calendar: mainCal }); goToday(); });
$('langSel').addEventListener('change', (e) => setLang(e.target.value));
$('fsGuard').addEventListener('change', async (e) => { settings = await rz.setSettings({ fullscreenGuard: e.target.value }); });

// ---------- update check ----------
function renderUpdate() {
  const badge = $('gearBadge');
  if (badge) badge.hidden = !(updateInfo && updateInfo.available);
  const mark = $('updMark');
  if (mark) {
    const on = !!(updateInfo && updateInfo.available);
    mark.hidden = !on;
    mark.title = on ? t('updateAvailable') + ' (' + D(updateInfo.latest) + ') — ' + t('updateFromSettings') : '';
  }
  const st = $('updateStatus');
  const btn = $('checkUpdate');
  if (!st || !btn) return;
  btn.textContent = t('checkUpdate');
  btn.disabled = false;
  if (!updateInfo) { st.textContent = ''; return; }
  if (updateInfo.available) {
    st.textContent = '⬤ ' + t('updateAvailable') + ' (' + D(updateInfo.latest) + ')';
    btn.textContent = t('getUpdate');
  } else if (updateInfo.error) st.textContent = t('updateError');
  else if (updateInfo.latest) st.textContent = '✓ ' + t('upToDate');
  else st.textContent = '';
}
$('checkUpdate').addEventListener('click', async () => {
  if (updateInfo && updateInfo.available && updateInfo.url) { rz.open(updateInfo.url); return; }
  const btn = $('checkUpdate');
  btn.disabled = true;
  btn.textContent = t('checking');
  try { updateInfo = await rz.checkUpdate(); } catch (e) { updateInfo = { ...(updateInfo || {}), error: true }; }
  renderUpdate();
});
if (rz.onUpdate) rz.onUpdate((u) => { updateInfo = u; renderUpdate(); });
document.querySelectorAll('.link').forEach((b) => b.addEventListener('click', () => rz.open(b.dataset.url)));

// ---------- window show/hide + auto size ----------
rz.onShow(() => {
  requestAnimationFrame(() => $('card').classList.add('show'));
  if (todayDate) goToday();
  loadPrayer();
});
rz.onHide(() => { $('card').classList.remove('show'); $('langMenu').hidden = true; if (!$('setView').hidden) closeSettings(); });
new ResizeObserver(() => rz.resize(document.body.scrollHeight)).observe(document.body);

(async function init() {
  settings = await rz.getSettings();
  updateInfo = settings.update || null;
  lang = I18N.LANGS.some((l) => l.id === settings.lang) ? settings.lang : 'fa';
  mainCal = CAL_IDS.includes(settings.calendar) ? settings.calendar : 'jalali';
  applyTheme(settings.theme);
  applyLang();
  renderUpdate();
  tick();
})();
