/* Page on/off switches (set in the Manager's "Pages" tab -> data/settings.json "pages": {"tools": false}).
   HOW IT WORKS (for future pages):
   - a whole page:   <html data-page-self="key" data-page-label="Nice name">  -> if that key is off, visitors are sent to the home page
   - a home section: <section data-page="key" data-page-label="Nice name">     -> hidden when off
   - any link/button to a switchable page or section: add data-page="key"      -> hidden when off
   The Manager finds keys by scanning site/*.html for data-page-self / data-page-label, so a new page shows up in the Pages tab by itself.
   Missing key = on. The home page itself can never be switched off. */
// a missing poster file is removed so the titled gradient behind it shows (registered in <head>, before any image can fail)
document.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.closest('.poster')) t.remove(); }, true);
(function () {
  var root = document.documentElement, CK = 'medusa-pages-off', st;
  // tidy address bar: medusalabs.dev/ instead of /index.html, and /tools instead of /tools.html
  try { if (/\.html$/.test(location.pathname)) history.replaceState(null, '', location.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '') + location.search + location.hash); } catch (e) {}
  function apply(off) {
    var self = root.getAttribute('data-page-self');
    if (self && off.indexOf(self) > -1) { location.replace('./'); return; }
    root.setAttribute('data-off', off.join(' '));
    if (!st) { st = document.createElement('style'); (document.head || root).appendChild(st); }
    st.textContent = off.map(function (k) { return '[data-page="' + k.replace(/[^\w-]/g, '') + '"]{display:none!important}'; }).join('');
  }
  try { apply(JSON.parse(localStorage.getItem(CK) || '[]')); } catch (e) { apply([]); }
  fetch('data/settings.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    .then(function (c) {
      var p = (c && c.pages) || {}, off = Object.keys(p).filter(function (k) { return p[k] === false; });
      try { localStorage.setItem(CK, JSON.stringify(off)); } catch (e) {}
      apply(off);
    });
})();
