/**
 * updatetimes.js — when the tree was last updated and when it will be next,
 * in Central, Eastern, Pacific and UTC.
 *
 *   UpdateTimes.show(detailsEl, generated, daily)
 *     generated   ISO time the tree was built
 *     daily       { at: '22:00', zone: 'America/Chicago' } when updates are
 *                 scheduled, otherwise missing and only the last update is shown
 */
const UpdateTimes = (() => {
  const ZONES = ['America/Chicago', 'America/New_York', 'America/Los_Angeles', 'UTC'];

  // en-US gives CST or CDT, whichever applies on that day
  const part = (date, zone, options, type) =>
    new Intl.DateTimeFormat('en-US', { timeZone: zone, ...options }).formatToParts(date).find(p => p.type === type).value;
  const zoneName = (date, zone) => part(date, zone, { timeZoneName: 'short' }, 'timeZoneName');
  const clock = (date, zone) => new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' }).format(date);
  const day = (date, zone) => new Intl.DateTimeFormat(SiteLang.t('en-US', 'gu-IN-u-nu-gujr'), { timeZone: zone, month: 'short', day: 'numeric' }).format(date);

  // How far the zone's clock is ahead of UTC at that moment, in ms
  function offset(date, zone) {
    const p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(date).forEach(x => { p[x.type] = +x.value; });
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(date / 1000) * 1000;
  }

  function next(daily, now = new Date()) {
    const [h, m] = daily.at.split(':').map(Number);
    const local = new Date(now.getTime() + offset(now, daily.zone));     // the zone's clock, read as UTC
    for (let d = 0; d < 3; d++) {
      const wall = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + d, h, m);
      let t = new Date(wall - offset(new Date(wall), daily.zone));
      t = new Date(wall - offset(t, daily.zone));                        // again, for days the clocks change
      if (t > now) return t;
    }
  }

  function show(el, generated, daily) {
    const last = new Date(generated || NaN);
    if (isNaN(last)) { el.hidden = true; return; }
    const upcoming = daily ? next(daily) : null;
    const main = daily ? daily.zone : ZONES[0];
    const cell = (tag, text) => { const c = document.createElement(tag); c.textContent = text; return c; };
    const row = cells => { const r = document.createElement('tr'); r.append(...cells); return r; };

    el.querySelector('summary').textContent = upcoming
      ? SiteLang.t(`Updated daily at ${clock(upcoming, main)} ${zoneName(upcoming, main)}`, `દરરોજ ${clock(upcoming, main)} ${zoneName(upcoming, main)} વાગ્યે અપડેટ થાય છે`)
      : SiteLang.t(`Last updated ${day(last, main)}, ${clock(last, main)} ${zoneName(last, main)}`, `છેલ્લું અપડેટ ${day(last, main)}, ${clock(last, main)} ${zoneName(last, main)}`);
    const head = [cell('td', ''), cell('th', SiteLang.t('Last update', 'છેલ્લું અપડેટ'))];
    if (upcoming) head.push(cell('th', SiteLang.t('Next update', 'હવે પછીનું અપડેટ')));
    el.querySelector('table').replaceChildren(row(head), ...ZONES.map(z => {
      const cells = [cell('th', zoneName(upcoming || last, z)), cell('td', `${day(last, z)}, ${clock(last, z)}`)];
      if (upcoming) cells.push(cell('td', `${day(upcoming, z)}, ${clock(upcoming, z)}`));
      return row(cells);
    }));
    el.hidden = false;
  }

  return { show, next };
})();
if (typeof module !== 'undefined') module.exports = UpdateTimes;
