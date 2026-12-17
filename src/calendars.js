/* global Jalali */
// Four calendars behind one interface:
//   from(date) -> {y,m,d}   first(y,m) -> Date of day 1   len(y,m) -> days
(function (root) {
  const DAY = 86400000;
  const atNoon = (y, m, d) => new Date(y, m - 1, d, 12);
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const addDays = (date, n) => { const x = new Date(date); x.setDate(x.getDate() + n); return x; };
  const daysBetween = (a, b) => Math.round((atNoon(b.getFullYear(), b.getMonth() + 1, b.getDate()) - atNoon(a.getFullYear(), a.getMonth() + 1, a.getDate())) / DAY);

  const jalali = {
    from(date) { const j = Jalali.toJalali(date); return { y: j.jy, m: j.jm, d: j.jd }; },
    first(y, m) { const g = Jalali.toGregorian(y, m, 1); return atNoon(g.gy, g.gm, g.gd); },
    len(y, m) { return Jalali.monthLength(y, m); },
  };

  // Hijri (lunar) via the Umm al-Qura tables built into Chromium/ICU.
  let hijriFmt = null;
  function hijriParts(date) {
    if (!hijriFmt) hijriFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { year: 'numeric', month: 'numeric', day: 'numeric' });
    const p = {};
    hijriFmt.formatToParts(date).forEach((x) => { p[x.type] = x.value; });
    return { y: parseInt(p.year, 10), m: parseInt(p.month, 10), d: parseInt(p.day, 10) };
  }
  const hijriFirstCache = {};
  const hijri = {
    from: hijriParts,
    first(y, m) {
      const key = y + '-' + m;
      if (hijriFirstCache[key]) return new Date(hijriFirstCache[key]);
      // estimate from the civil epoch (16 July 622), then correct by a few days
      const est = new Date(622, 6, 16, 12);
      est.setDate(est.getDate() + Math.floor((y - 1) * 354.36707 + (m - 1) * 29.530589));
      let found = est;
      for (let i = -6; i <= 6; i++) {
        const c = addDays(est, i);
        const p = hijriParts(c);
        if (p.y === y && p.m === m && p.d === 1) { found = c; break; }
      }
      hijriFirstCache[key] = found.getTime();
      return new Date(found);
    },
    len(y, m) {
      const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
      return daysBetween(this.first(y, m), this.first(ny, nm));
    },
  };

  const gregorian = {
    from(date) { return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() }; },
    first(y, m) { return atNoon(y, m, 1); },
    len(y, m) { return new Date(y, m, 0).getDate(); },
  };

  root.Calendars = {
    jalali, afghan: jalali, hijri, gregorian,
    addDays, sameDay, daysBetween, atNoon,
    shift(y, m, delta) { m += delta; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return { y, m }; },
  };
})(this);
