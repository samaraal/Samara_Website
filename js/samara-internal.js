/*!
 * Samara — leave Samara staff and Guest families out of Google Analytics / Google Ads (11-12-2026)
 * Same file on samaraassistedliving.com (Samara_Website) and samarahealth.in (samarahealth-site).
 *
 * A phone or computer counts as "Samara's own" (not counted) when:
 *   • the ERP (app.samaraassistedliving.com) or the Family Portal (family.samaraassistedliving.com) has been opened
 *     on it — they leave a cookie "samara_internal=1" for *.samaraassistedliving.com, or
 *   • the website was once opened with ?samara_internal=1 at the end of the address
 *     (open it with ?samara_internal=0 to be counted again).
 * samarahealth.in cannot read that cookie directly, so it asks samaraassistedliving.com/internal-check.html
 * (hidden, about one second); until the answer comes nothing is sent, then the page view is sent if not Samara's own.
 * Must load BEFORE the Google tag on every page. It never stops the website from working.
 */
(function () {
  'use strict';
  var KEY = 'samara_internal';
  var health = /(^|\.)samarahealth\.in$/i.test(location.hostname);
  var IDS = health ? ['G-DZKWFYWBVN'] : ['G-GGV9DS3ZZH', 'G-7Z6DBS690K', 'AW-18498277330'];
  var CHECK_URL = health ? 'https://samaraassistedliving.com/internal-check.html' : '';

  function store(v) {
    try {
      if (v === undefined) return window.localStorage.getItem(KEY);
      if (v === null) window.localStorage.removeItem(KEY); else window.localStorage.setItem(KEY, v);
    } catch (e) { return null; }
  }
  function cookie() { return /(?:^|;\s*)samara_internal=1/.test(document.cookie || ''); }
  function off() { IDS.forEach(function (id) { window['ga-disable-' + id] = true; }); }
  function on() { IDS.forEach(function (id) { window['ga-disable-' + id] = false; }); }

  var q = (location.search || '').match(/[?&]samara_internal=([01])/);
  if (q) store(q[1] === '1' ? '1' : null);

  var internal = store() === '1' || (!health && cookie());
  window.SAMARA_INTERNAL = internal;
  if (internal) { off(); return; }
  if (!CHECK_URL) return;

  // samarahealth.in: hold Google until samaraassistedliving.com answers (max 2.5 seconds)
  off();
  window.SAMARA_INTERNAL = null;
  var done = false;
  function finish(isInternal) {
    if (done) return;
    done = true;
    window.SAMARA_INTERNAL = isInternal;
    if (isInternal) { store('1'); return; }
    on();
    try {
      if (typeof window.gtag === 'function') {
        IDS.forEach(function (id) { if (!/^AW-/.test(id)) window.gtag('config', id); });
      }
    } catch (e) { /* never break the site */ }
  }
  window.addEventListener('message', function (e) {
    if (!/^https:\/\/(www\.)?samaraassistedliving\.com$/.test(e.origin)) return;
    if (e.data && typeof e.data.samaraInternal === 'boolean') finish(e.data.samaraInternal);
  });
  function addFrame() {
    try {
      var f = document.createElement('iframe');
      f.src = CHECK_URL;
      f.title = '';
      f.setAttribute('aria-hidden', 'true');
      f.setAttribute('tabindex', '-1');
      f.style.cssText = 'display:none;width:0;height:0;border:0';
      (document.body || document.documentElement).appendChild(f);
    } catch (e) { finish(false); }
  }
  if (document.body) addFrame(); else document.addEventListener('DOMContentLoaded', addFrame);
  setTimeout(function () { finish(false); }, 2500);
})();
