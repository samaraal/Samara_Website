/* Samara reviews widget (04-12-2026) — shows the reviews Samara approved in the ERP (Feedback & Reviews → "Show on website").
 * Used on samaraassistedliving.com (home section + reviews.html) and samarahealth.in.
 * Put <div data-samara-reviews="home" data-limit="6"></div> (or "page" / "compact") where the reviews should appear.
 * Reads public_reviews() from the Samara ERP (no login; returns only approved reviews, names already shortened).
 */
(function () {
  var CFG = window.SAMARA_PUBLIC_CONFIG || {};
  var URL = (CFG.supabaseUrl || 'https://askalabwtlrnoodinayq.supabase.co') + '/rest/v1/rpc/public_reviews';
  var KEY = CFG.supabasePublishableKey || 'sb_publishable_MPf0spA1IsJWWR5-ltVAyA_Z_gctBr-';
  var REVIEWS_PAGE = 'https://samaraassistedliving.com/reviews.html';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function stars(n) { n = Math.max(0, Math.min(5, Math.round(Number(n) || 0))); return '<span class="sr-stars" aria-label="' + n + ' out of 5 stars">' + '★★★★★'.slice(0, n) + '<span class="sr-off">' + '★★★★★'.slice(0, 5 - n) + '</span></span>'; }

  function css() {
    if (document.getElementById('samara-reviews-css')) return;
    var st = document.createElement('style'); st.id = 'samara-reviews-css';
    st.textContent = [
      '.sr-wrap{display:grid;gap:18px}',
      '.sr-summary{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;padding:18px 20px;border-radius:18px;background:linear-gradient(135deg,#fff6fa,#fde3ef);border:1px solid #f3c7da}',
      '.sr-score{display:flex;align-items:center;gap:14px}',
      '.sr-big{font-size:2.6rem;font-weight:900;line-height:1;color:#7d1748}',
      '.sr-score small{display:block;color:#6e5361;font-weight:600}',
      '.sr-stars{color:#f2a900;letter-spacing:2px;font-size:1.15rem;white-space:nowrap}.sr-off{color:#e5d3da}',
      '.sr-btns{display:flex;flex-wrap:wrap;gap:10px}',
      '.sr-btn{display:inline-flex;align-items:center;gap:6px;padding:10px 16px;border-radius:999px;font-weight:800;text-decoration:none;border:2px solid #b01867;color:#b01867;background:#fff}',
      '.sr-btn.sr-primary{background:linear-gradient(100deg,#7d1748,#b01867,#e03a7c);color:#fff;border-color:transparent}',
      '.sr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:16px}',
      '.sr-card{display:flex;flex-direction:column;gap:10px;padding:18px;border-radius:16px;background:#fff;border:1px solid #f1d4e1;box-shadow:0 6px 18px rgba(125,23,72,.07)}',
      '.sr-head{display:flex;align-items:center;gap:10px}',
      '.sr-avatar{flex:0 0 40px;height:40px;border-radius:50%;display:grid;place-items:center;font-weight:900;color:#fff;background:linear-gradient(135deg,#b01867,#e03a7c)}',
      '.sr-name{font-weight:800;color:#2e252a}.sr-meta{font-size:.82rem;color:#806575}',
      '.sr-text{margin:0;color:#3c3338;line-height:1.55;white-space:pre-line}',
      '.sr-text.sr-clamp{display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}',
      '.sr-more{align-self:flex-start;background:none;border:0;padding:0;color:#b01867;font-weight:800;cursor:pointer}',
      '.sr-google{margin-top:auto;font-size:.8rem;color:#806575;text-decoration:none}.sr-google:hover{color:#b01867}',
      '.sr-foot{text-align:center}.sr-note{font-size:.78rem;color:#8a7380;text-align:center}',
      '.sr-loading{padding:18px;text-align:center;color:#806575}'
    ].join('');
    document.head.appendChild(st);
  }

  var cache = null;
  function load() {
    if (cache) return cache;
    try { var s = JSON.parse(sessionStorage.getItem('samara-reviews') || 'null'); if (s && Date.now() - s.t < 600000) return (cache = Promise.resolve(s.d)); } catch (e) {}
    cache = fetch(URL, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_limit: 200 }) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { try { sessionStorage.setItem('samara-reviews', JSON.stringify({ t: Date.now(), d: d })); } catch (e) {} return d; });
    return cache;
  }

  function card(it) {
    var initial = esc(String(it.name || 'S').trim().charAt(0).toUpperCase());
    var long = String(it.text || '').length > 260;
    return '<article class="sr-card">' +
      '<div class="sr-head"><div class="sr-avatar" aria-hidden="true">' + initial + '</div><div><div class="sr-name">' + esc(it.name) + '</div>' +
      '<div class="sr-meta">' + stars(it.stars) + ' · ' + esc(it.month || '') + '</div></div></div>' +
      '<p class="sr-text' + (long ? ' sr-clamp' : '') + '">' + esc(it.text) + '</p>' +
      (long ? '<button type="button" class="sr-more">Read more</button>' : '') +
      (it.source === 'Google' ? '<a class="sr-google" href="' + esc(it.url || '#') + '" target="_blank" rel="noopener">Google review ↗</a>' : '<span class="sr-google">Samara family feedback</span>') +
      '</article>';
  }

  function render(el, d) {
    var mode = el.getAttribute('data-samara-reviews') || 'home';
    var items = (d && d.items) || [];
    var limit = mode === 'page' ? items.length : Number(el.getAttribute('data-limit') || (mode === 'compact' ? 3 : 6));
    var rating = d && d.google_rating != null ? Number(d.google_rating).toFixed(1) : null;
    var summary = rating ? '<div class="sr-summary"><div class="sr-score"><div class="sr-big">' + rating + '</div><div>' + stars(Math.round(rating)) +
      '<small>' + esc(d.google_count) + ' Google reviews</small></div></div><div class="sr-btns">' +
      '<a class="sr-btn sr-primary" href="' + esc(d.write_review_url) + '" target="_blank" rel="noopener">★ Write a review</a>' +
      '<a class="sr-btn" href="' + esc(d.maps_url) + '" target="_blank" rel="noopener">See all on Google ↗</a></div></div>' : '';
    var more = mode !== 'page' && items.length > limit
      ? '<div class="sr-foot"><a class="sr-btn" href="' + (/samaraassistedliving\.com$/.test(location.hostname) || location.hostname === '' ? './reviews.html' : REVIEWS_PAGE) + '">Read all ' + items.length + ' reviews</a></div>' : '';
    el.innerHTML = '<div class="sr-wrap">' + summary + (items.length ? '<div class="sr-grid">' + items.slice(0, limit).map(card).join('') + '</div>' : '') + more +
      '<p class="sr-note">Reviews shared by families and visitors on Google and with Samara. Names are shortened for privacy.</p></div>';
    el.querySelectorAll('.sr-more').forEach(function (b) {
      b.addEventListener('click', function () { var p = b.previousElementSibling; var open = p.classList.toggle('sr-clamp'); b.textContent = open ? 'Read more' : 'Show less'; });
    });
  }

  function start() {
    var els = document.querySelectorAll('[data-samara-reviews]');
    if (!els.length) return;
    css();
    els.forEach(function (el) { el.innerHTML = '<div class="sr-loading">Loading reviews…</div>'; });
    load().then(function (d) { els.forEach(function (el) { render(el, d); }); })
      .catch(function () { els.forEach(function (el) { el.innerHTML = '<div class="sr-loading"><a class="sr-btn" href="https://maps.app.goo.gl/NwdW9T6WFnosJg8V7" target="_blank" rel="noopener">Read our reviews on Google ↗</a></div>'; }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
