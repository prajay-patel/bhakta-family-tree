/**
 * updatetimes.js — one small line saying when the tree is updated each day:
 * "Updated daily at 10 PM CST (11 PM EST / 8 PM PST / 4 AM UTC)".
 * The visitor's own time zone comes first and the others follow.
 *
 *   UpdateTimes.show(el, daily)
 *     daily   { at: '22:00', zone: 'America/Chicago' } when updates are
 *             scheduled. Without it the line stays hidden.
 */
const UpdateTimes = (() => {
  const ZONES = ['America/Chicago', 'America/New_York', 'America/Los_Angeles', 'UTC'];

  // en-US gives CST or CDT, whichever applies on that day. It has no short name
  // for most places outside North America, only "GMT+5:30".
  const zoneName = (date, zone) => new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' })
    .formatToParts(date).find(p => p.type === 'timeZoneName').value;
  const clock = (date, zone) => new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' })
    .format(date).replace(':00', '');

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

  function line(daily, own = Intl.DateTimeFormat().resolvedOptions().timeZone || daily.zone, now = new Date()) {
    const t = next(daily, now);
    const name = zoneName(t, own);
    const first = `${clock(t, own)} ${/^GMT./.test(name) ? SiteLang.t('your time', '(તમારો સમય)') : name}`;
    const others = ZONES.filter(z => zoneName(t, z) !== name).map(z => `${clock(t, z)} ${zoneName(t, z)}`).join(' / ');
    return SiteLang.t(`Updated daily at ${first} (${others})`, `દરરોજ અપડેટ: ${first} (${others})`);
  }

  function show(el, daily) {
    el.hidden = !daily;
    if (daily) el.textContent = line(daily);
  }

  return { show, line, next };
})();
if (typeof module !== 'undefined') module.exports = UpdateTimes;
