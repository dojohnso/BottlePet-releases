// Shared by every page: the phone menu, and Google Analytics with its cookie banner.
// Nothing from Google loads, and no cookies are set, until someone chooses Allow. Leave GA_ID empty to
// turn analytics and the banner off.
const GA_ID = 'G-K04PD8PHQN';
{
const KEY = 'bp-consent', footerLink = document.querySelector('[data-consent]');
const load = () => {
  if (!GA_ID || window.gtag) return;
  const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID); document.head.append(s);
  window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); };
  gtag('js', new Date()); gtag('config', GA_ID); dispatchEvent(new Event('bp-allowed'));   // the gallery's votes wait for this
};
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const save = v => { try { localStorage.setItem(KEY, v); } catch {} };
const ask = () => {
  if (document.querySelector('.consent')) return;
  const box = document.createElement('div'); box.className = 'consent'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Cookies');
  const privacy = document.querySelector('link[rel="privacy-policy"]')?.getAttribute('href') || 'privacy/';
  box.innerHTML = `<p><b>Cookies?</b> We'd like to use Google Analytics to see which pages people enjoy. Voting in the gallery needs cookies too. The app itself never tracks you. <a href="${privacy}">Privacy</a></p><div class="row"><button class="btn teal" data-v="yes">Allow</button><button class="btn ghost" data-v="no">No thanks</button></div>`;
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

/* ---------- the menu on phones ---------- */
const menu = document.querySelector('.menu'), nav = document.getElementById('nav');
if (menu && nav) {
  const show = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); };
  menu.addEventListener('click', () => show(!nav.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) show(false); });
  addEventListener('pointerdown', e => { if (!e.target.closest('#nav, .menu')) show(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { show(false); menu.focus(); } });
}

/* ---------- is the playroom fun? ---------- */
// Google counts time while the page itself has focus, which can miss play inside the frame. So the page
// says when someone starts playing, and then once for each minute they keep at it.
const frame = document.querySelector('iframe[data-playroom]');
if (frame) {
  let touched = -1e9, secs = 0, started = false;
  const touch = () => { touched = performance.now(); if (!started && window.gtag) { started = true; gtag('event', 'playroom_play'); } };
  const listen = () => { try { for (const type of ['pointerdown', 'keydown']) frame.contentWindow.addEventListener(type, touch, true); } catch {} };
  frame.addEventListener('load', listen); listen();
  setInterval(() => {
    if (document.hidden || performance.now() - touched > 60000 || !window.gtag) return;   // gone, or just watching
    if (++secs % 60 === 0) gtag('event', 'playroom_minute', { minute: secs / 60 });
  }, 1000);
}
}
