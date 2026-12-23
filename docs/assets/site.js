// Shared by every page: the Google Analytics consent banner.
// To turn analytics on, put your GA4 measurement ID here, like 'G-ABC123XYZ'. Left empty, nothing
// loads, no banner shows and no cookies are set.
const GA_ID = '';
{
const KEY = 'bp-consent', footerLink = document.querySelector('[data-consent]');
const load = () => {
  if (!GA_ID || window.gtag) return;
  const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID); document.head.append(s);
  window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); };
  gtag('js', new Date()); gtag('config', GA_ID, { anonymize_ip: true });
};
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const save = v => { try { localStorage.setItem(KEY, v); } catch {} };
const ask = () => {
  if (document.querySelector('.consent')) return;
  const box = document.createElement('div'); box.className = 'consent'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Cookies');
  const privacy = document.querySelector('link[rel="privacy-policy"]')?.getAttribute('href') || 'privacy/';
  box.innerHTML = `<p>May we use Google Analytics to count visits? It sets cookies. The app itself never tracks you. <a href="${privacy}">Privacy</a></p><div class="row"><button class="btn teal" data-v="yes">Allow</button><button class="btn ghost" data-v="no">No thanks</button></div>`;
  box.addEventListener('click', e => {
    const v = e.target.closest('button')?.dataset.v; if (!v) return;
    const was = saved(); save(v); box.remove();
    if (v === 'yes') load(); else if (was === 'yes') location.reload();   // stops analytics that already loaded
  });
  document.body.append(box); box.querySelector('button').focus({ preventScroll: true });
};
if (GA_ID) {
  if (saved() === 'yes') load(); else if (!saved()) ask();
  footerLink?.addEventListener('click', ask);
} else footerLink?.remove();
}
