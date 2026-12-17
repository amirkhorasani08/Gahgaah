/* global Jalali, rz, SOLAR_OCCASIONS */
const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const WEEKDAYS = ['یک‌شنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه']; // by JS getDay()
const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const pad = (n) => String(n).padStart(2, '0');
const $ = (id) => document.getElementById(id);

let settings = null;
let today = null;            // {jy,jm,jd}
let view = null;             // {jy,jm}
let selDay = null;           // selected day in view
let holidays = {};           // "jy-jm" -> [{day,holiday,title}]
let prayer = null;           // {fajr,dhuhr,maghrib}
let prayerKey = '';

// ---------- clock ----------
function tick() {
  const now = new Date();
  $('hm').textContent = fa(pad(now.getHours()) + ':' + pad(now.getMinutes()));
  $('ss').textContent = fa(pad(now.getSeconds()));
  const j = Jalali.toJalali(now);
  if (!today || j.jd !== today.jd || j.jm !== today.jm || j.jy !== today.jy) {
    const first = !today;
    today = j;
    if (first || (view && view.jy === today.jy)) { view = { jy: j.jy, jm: j.jm }; selDay = j.jd; }
    renderHeader(now);
    renderMonth();
    loadPrayer();
  }
  updateNextPrayer(now);
  setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
}

function renderHeader(now) {
  $('weekday').textContent = WEEKDAYS[now.getDay()];
  $('dateFa').textContent = fa(today.jd) + '/' + MONTHS[today.jm - 1] + '/' + fa(today.jy);
  $('dateEn').textContent = fa(now.getFullYear() + '/' + pad(now.getMonth() + 1) + '/' + pad(now.getDate()));
  renderTodayEvent();
}

function eventsFor(jy, jm, d) {
  const out = [];
  const list = holidays[jy + '-' + jm] || [];
  const h = list.find((x) => x.day === d);
  if (h && h.title) out.push({ title: h.title, holiday: h.holiday });
  const s = SOLAR_OCCASIONS[jm + '-' + d];
  if (s && !out.some((e) => e.title.includes(s) || s.includes(e.title))) out.push({ title: s, holiday: false });
  return out;
}
function isOff(jy, jm, d, weekdayIdx) {
  if (weekdayIdx === 6) return true; // Friday column
  const list = holidays[jy + '-' + jm] || [];
  const h = list.find((x) => x.day === d);
  return !!(h && h.holiday);
}

function renderTodayEvent() {
  const el = $('todayEvent');
  if (!today) return;
  const ev = eventsFor(today.jy, today.jm, today.jd);
  if (!ev.length) { el.hidden = true; return; }
  el.hidden = false;
  el.textContent = '✦ ' + ev.map((e) => e.title).join(' · ');
  el.classList.toggle('holiday', ev.some((e) => e.holiday));
}

// ---------- month grid ----------
function renderMonth() {
  const { jy, jm } = view;
  $('monthTitle').textContent = MONTHS[jm - 1] + ' ' + fa(jy);
  const g = Jalali.toGregorian(jy, jm, 1);
  const jsDay = new Date(g.gy, g.gm - 1, g.gd).getDay();
  const startCol = (jsDay + 1) % 7; // Saturday = 0
  const len = Jalali.monthLength(jy, jm);
  const grid = $('grid');
  grid.innerHTML = '';
  for (let i = 0; i < startCol; i++) grid.appendChild(document.createElement('span'));
  for (let d = 1; d <= len; d++) {
    const col = (startCol + d - 1) % 7;
    const el = document.createElement('div');
    el.className = 'day';
    el.textContent = fa(d);
    if (isOff(jy, jm, d, col)) el.classList.add('off');
    if (today && jy === today.jy && jm === today.jm && d === today.jd) el.classList.add('today');
    if (d === selDay) el.classList.add('sel');
    if (eventsFor(jy, jm, d).length) { const dot = document.createElement('i'); dot.className = 'dot'; el.appendChild(dot); }
    el.addEventListener('mouseenter', () => showDayInfo(d));
    el.addEventListener('mouseleave', () => showDayInfo(selDay));
    el.addEventListener('click', () => { selDay = d; renderMonth(); });
    grid.appendChild(el);
  }
  showDayInfo(selDay);
  loadHolidays(jy, jm);
}

function showDayInfo(d) {
  const box = $('dayInfo');
  if (!d) { box.textContent = ''; return; }
  const { jy, jm } = view;
  const g = Jalali.toGregorian(jy, jm, d);
  const wd = WEEKDAYS[new Date(g.gy, g.gm - 1, g.gd).getDay()];
  const ev = eventsFor(jy, jm, d);
  box.innerHTML = '';
  const head = document.createElement('div');
  head.textContent = wd + ' ' + fa(d) + ' ' + MONTHS[jm - 1] + ' — ' + fa(g.gy + '/' + pad(g.gm) + '/' + pad(g.gd));
  box.appendChild(head);
  ev.forEach((e) => { const s = document.createElement('span'); s.className = 'ev' + (e.holiday ? ' h' : ''); s.textContent = (e.holiday ? '● ' : '✦ ') + e.title; box.appendChild(s); });
}

async function loadHolidays(jy, jm) {
  const key = jy + '-' + jm;
  if (holidays[key]) return;
  const cacheKey = 'hol-' + key;
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
    if (cached && cached.length) { holidays[key] = cached; rerenderIf(jy, jm); return; }
  } catch (e) { /* ignore */ }
  holidays[key] = [];
  try {
    const list = await rz.holidays({ jy, jm });
    holidays[key] = list.filter((x) => x.title || x.holiday);
    if (list.length) localStorage.setItem(cacheKey, JSON.stringify(holidays[key]));
    rerenderIf(jy, jm);
  } catch (e) {
    delete holidays[key]; // retry next time
  }
}
function rerenderIf(jy, jm) {
  if (view.jy === jy && view.jm === jm) renderMonth();
  if (today && today.jy === jy && today.jm === jm) renderTodayEvent();
}

function shiftMonth(delta) {
  let { jy, jm } = view;
  jm += delta;
  if (jm < 1) { jm = 12; jy--; } else if (jm > 12) { jm = 1; jy++; }
  view = { jy, jm };
  selDay = today && jy === today.jy && jm === today.jm ? today.jd : null;
  renderMonth();
}
$('prevM').addEventListener('click', () => shiftMonth(-1));
// (in RTL the right-hand › button is "next", the left-hand ‹ is "previous")
$('nextM').addEventListener('click', () => shiftMonth(1));
$('monthTitle').addEventListener('click', () => { view = { jy: today.jy, jm: today.jm }; selDay = today.jd; renderMonth(); });
document.addEventListener('wheel', (e) => { if (!$('mainView').hidden && e.target.closest('.cal')) shiftMonth(e.deltaY > 0 ? 1 : -1); });

// ---------- prayer times ----------
const PRAYERS = [
  { k: 'fajr', label: 'اذان صبح', cls: 'fajr' },
  { k: 'sunrise', label: 'طلوع آفتاب', cls: 'sunrise' },
  { k: 'dhuhr', label: 'اذان ظهر', cls: 'dhuhr' },
  { k: 'asr', label: 'نماز عصر', cls: 'asr' },
  { k: 'maghrib', label: 'اذان مغرب', cls: 'maghrib' },
  { k: 'isha', label: 'نماز عشا', cls: 'isha' },
];
const clean = (t) => String(t || '').slice(0, 5);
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
    const t = await rz.prayer({ lat: c.lat, lon: c.lon, date });
    prayer = {};
    PRAYERS.forEach((p) => { prayer[p.k] = clean(t[p.k]); });
    prayerKey = key;
    localStorage.setItem('pray2', JSON.stringify({ key, t: prayer }));
    renderPrayer();
  } catch (e) {
    $('nextPrayer').textContent = 'اتصال اینترنت برقرار نیست';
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
    el.innerHTML = '<div class="pl">' + p.label + '</div><div class="pt">' + (prayer && prayer[p.k] ? fa(prayer[p.k]) : '--:--') + '</div>';
    row.appendChild(el);
  });
  $('prayer').hidden = list.length === 0;
  updateNextPrayer(new Date());
}
function updateNextPrayer(now) {
  if (!prayer) return;
  const list = enabledPrayers().filter((p) => prayer[p.k]);
  if (!list.length) return;
  const mins = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const items = list.map((p) => { const [h, m] = prayer[p.k].split(':').map(Number); return { label: p.label, id: 'p-' + p.k, at: h * 60 + m }; });
  let next = items.find((x) => x.at > mins);
  let diff;
  if (next) diff = next.at - mins; else { next = items[0]; diff = next.at + 1440 - mins; }
  items.forEach((x) => { const el = $(x.id); if (el) el.classList.toggle('next', x === next); });
  const h = Math.floor(diff / 60), m = Math.floor(diff % 60);
  $('nextPrayer').textContent = next.label + ' تا ' + (h ? fa(h) + ' ساعت و ' : '') + fa(m) + ' دقیقه';
}

// ---------- themes ----------
const THEMES = [
  { id: 'violet', name: 'بنفش' },
  { id: 'win11', name: 'ویندوز ۱۱' },
  { id: 'win11light', name: 'ویندوز ۱۱ روشن' },
  { id: 'mono', name: 'سیاه و سفید' },
  { id: 'ocean', name: 'اقیانوس' },
  { id: 'sunset', name: 'غروب' },
  { id: 'forest', name: 'جنگل' },
  { id: 'rose', name: 'گلبهی' },
];
function applyTheme(id) {
  document.documentElement.dataset.theme = THEMES.some((t) => t.id === id) ? id : 'violet';
  document.querySelectorAll('.theme').forEach((b) => b.classList.toggle('on', b.dataset.id === document.documentElement.dataset.theme));
}
function buildThemePicker() {
  const box = $('themes');
  box.innerHTML = '';
  THEMES.forEach((t) => {
    const b = document.createElement('button');
    b.className = 'theme';
    b.dataset.id = t.id;
    b.innerHTML = '<span class="sw sw-' + t.id + '"></span><span>' + t.name + '</span>';
    b.addEventListener('click', async () => { applyTheme(t.id); settings = await rz.setSettings({ theme: t.id }); });
    box.appendChild(b);
  });
}
function buildPrayerChecks() {
  const box = $('prayerChecks');
  box.innerHTML = '';
  PRAYERS.forEach((p) => {
    const l = document.createElement('label');
    l.className = 'chk';
    const on = (settings.prayers || []).includes(p.k);
    l.innerHTML = '<input type="checkbox"' + (on ? ' checked' : '') + '><span class="box"></span><span>' + p.label + '</span>';
    l.querySelector('input').addEventListener('change', async () => {
      const sel = [...box.querySelectorAll('input')].map((i, idx) => (i.checked ? PRAYERS[idx].k : null)).filter(Boolean);
      settings = await rz.setSettings({ prayers: sel });
      renderPrayer();
    });
    box.appendChild(l);
  });
}

// ---------- settings ----------
function openSettings() {
  $('mainView').hidden = true; $('setView').hidden = false;
  rz.pin(true);
  $('curCity').textContent = settings.city.name;
  $('curCoords').textContent = settings.city.lat.toFixed(4) + ', ' + settings.city.lon.toFixed(4);
  $('autostart').checked = !!settings.autostart;
  $('delay').value = settings.hoverDelay;
  $('delayVal').textContent = fa(settings.hoverDelay) + ' ms';
  $('ver').textContent = 'نسخه ' + fa(settings.version || '');
  $('method').value = String(settings.method);
  $('opacity').value = settings.opacity || 100;
  $('opacityVal').textContent = fa(settings.opacity || 100) + '٪';
  buildPrayerChecks();
  buildThemePicker();
  applyTheme(settings.theme);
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
$('back').addEventListener('click', closeSettings);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('setView').hidden) closeSettings(); else rz.hide(); } });

async function setCity(city) {
  settings = await rz.setSettings({ city });
  $('curCity').textContent = city.name;
  $('curCoords').textContent = city.lat.toFixed(4) + ', ' + city.lon.toFixed(4);
  $('results').innerHTML = '<div class="res-msg">✓ ذخیره شد: ' + escapeHtml(city.name) + '</div>';
  prayer = null; prayerKey = '';
  loadPrayer(true);
}
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toLatin = (s) => s.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫]/g, '.').replace(/[،]/g, ',');

async function search() {
  const raw = $('q').value.trim();
  if (!raw) return;
  const box = $('results');
  const q = toLatin(raw);
  const m = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (m) {
    const lat = parseFloat(m[1]), lon = parseFloat(m[2]);
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) { box.innerHTML = '<div class="res-msg">مختصات نامعتبر است</div>'; return; }
    box.innerHTML = '<div class="res-msg">در حال پیدا کردن نام محل…</div>';
    const name = (await rz.reverse({ lat, lon })) || (fa(lat.toFixed(3)) + '، ' + fa(lon.toFixed(3)));
    setCity({ name, lat, lon });
    return;
  }
  box.innerHTML = '<div class="res-msg">در حال جستجو…</div>';
  try {
    const list = await rz.geocode(raw);
    if (!list.length) { box.innerHTML = '<div class="res-msg">چیزی پیدا نشد</div>'; return; }
    box.innerHTML = '';
    list.forEach((r) => {
      const b = document.createElement('button');
      b.className = 'res';
      b.innerHTML = escapeHtml(r.name) + '<span class="rg">' + escapeHtml(r.region) + '</span>';
      b.addEventListener('click', () => setCity({ name: r.name, lat: r.lat, lon: r.lon }));
      box.appendChild(b);
    });
  } catch (e) {
    box.innerHTML = '<div class="res-msg">اتصال اینترنت برقرار نیست</div>';
  }
}
$('go').addEventListener('click', search);
$('q').addEventListener('keydown', (e) => { if (e.key === 'Enter') search(); });
$('autostart').addEventListener('change', async (e) => { settings = await rz.setSettings({ autostart: e.target.checked }); e.target.checked = !!settings.autostart; });
$('method').addEventListener('change', async (e) => { settings = await rz.setSettings({ method: parseInt(e.target.value, 10) }); prayer = null; prayerKey = ''; loadPrayer(true); });
$('opacity').addEventListener('input', (e) => { $('opacityVal').textContent = fa(e.target.value) + '٪'; rz.setSettings({ opacity: parseInt(e.target.value, 10) }).then((s2) => { settings = s2; }); });
$('delay').addEventListener('input', (e) => { $('delayVal').textContent = fa(e.target.value) + ' ms'; });
$('delay').addEventListener('change', async (e) => { settings = await rz.setSettings({ hoverDelay: parseInt(e.target.value, 10) }); });
document.querySelectorAll('.link').forEach((b) => b.addEventListener('click', () => rz.open(b.dataset.url)));

// ---------- window show/hide + auto size ----------
rz.onShow(() => {
  requestAnimationFrame(() => $('card').classList.add('show'));
  if (today) { view = { jy: today.jy, jm: today.jm }; selDay = today.jd; renderMonth(); }
  loadPrayer();
});
rz.onHide(() => { $('card').classList.remove('show'); if (!$('setView').hidden) closeSettings(); });
new ResizeObserver(() => rz.resize(document.body.scrollHeight)).observe(document.body);

(async function init() {
  settings = await rz.getSettings();
  applyTheme(settings.theme);
  tick();
})();
