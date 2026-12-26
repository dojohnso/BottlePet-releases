// Bottle Pet for websites. https://bottlepet.app/embed/
//
//   <script src="https://bottlepet.app/embed/v1.js" data-pet="murphy" defer></script>
//
// data-pet       a character from bottlepet.app/gallery, or the address of a .bottlepet file
// data-stand-on  what it can stand on, as a CSS selector, such as "header, .card"
// data-size      0.5 to 1.6. Normally 1, or 0.8 on small screens.
// data-energy    chill, normal or bouncy
// data-corner    right or left, for the bottle
// data-start     in, to wait in the bottle until someone lets it out
//
// From your own code: BottlePet.win(), .lose(), .say('Hi!'), .out(), .home() and .remove().
//
// The pet runs in a tiny sandboxed frame behind the bottle. It can't see your page, use the network or set cookies. This script tells
// it where the things it can stand on are and nothing else about the page, and shows the pictures it sends back.
(() => {
  const me = document.currentScript;
  if (window.BottlePet || !me) return;
  // On iPhone and iPad the frame can swallow swipes, so a page that scrolls inside a panel gets stuck. Until that's solved the pet stays away there.
  if (window.CSS?.supports?.('-webkit-touch-callout', 'none') && me.dataset.iphone !== 'try') { const no = () => {}; window.BottlePet = { out: no, home: no, say: no, win: no, lose: no, remove: no }; return; }
  const o = me.dataset, base = new URL('.', me.src), BUILT_IN = ['genie', 'nisse', 'orbit', 'ember'], small = innerWidth < 640;
  const size = Math.min(1.6, Math.max(.5, parseFloat(o.size) || (small ? .8 : 1))), energy = { chill: 0, normal: 1, bouncy: 2 }[o.energy] ?? 1, left = o.corner === 'left';
  const store = { get: () => { try { return localStorage.getItem('bottle-pet'); } catch { return null; } }, set: v => { try { localStorage.setItem('bottle-pet', v); } catch {} } };
  let frame, root, host, bottle, menu, handle, stage, paint, bubble, ready = false, home = true, name = 'the pet', pos = null, held = null, wanted = false, gone = false, loads = 0, timer = 0;

  const send = (type, value) => frame?.contentWindow?.postMessage({ bottlePet: 1, type, value }, '*');
  const warn = text => console.warn('Bottle Pet: ' + text);

  /* ---------- the page, as the pet knows it ---------- */
  const numbers = new WeakMap(); let count = 0, queued = false, lastWorld = '';
  const world = () => {
    queued = false; if (gone || (home && !wanted)) return;
    const w = document.documentElement.clientWidth || innerWidth, h = innerHeight, b = bottle.getBoundingClientRect(), windows = [];
    let spots = []; if (o.standOn) try { spots = document.querySelectorAll(o.standOn); } catch { o.standOn = ''; warn('data-stand-on isn’t a valid CSS selector.'); }
    for (const el of spots) {
      const r = el.getBoundingClientRect(); if (r.width < 70 || r.bottom < 0 || r.top > h || r.top < 60 * size || !el.getClientRects().length) continue;
      if (!numbers.has(el)) numbers.set(el, ++count);
      windows.push({ id: numbers.get(el), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }); if (windows.length === 40) break;
    }
    const value = { screens: [{ id: 0, x: 0, y: 0, w, h, menu: 0, dock: null }], bottle: { screen: 0, x: b.left + b.width / 2, y: b.top + 8 }, windows }, text = JSON.stringify(value);
    if (text !== lastWorld) { lastWorld = text; send('world', value); }
  };
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(() => { world(); shade(); }); } };

  /* ---------- never in the way ---------- */
  // Only a small handle over the pet can be touched. If there's something underneath that people may want to press, even that lets go.
  const PRESSABLE = 'a,button,input,select,textarea,label,summary,audio,video,iframe,[role=button],[role=link],[role=tab],[role=dialog],[role=slider],[onclick],[contenteditable],[tabindex]';
  const pressable = (x, y) => { const el = document.elementsFromPoint(x, y).find(el => el !== host); return !!el && (!!el.closest(PRESSABLE) || getComputedStyle(el).cursor === 'pointer'); };
  const middle = () => ({ x: pos.x, y: pos.y - 32 * size });
  const isOut = () => !home && pos && (pos.mode === 'ground' || pos.mode === 'air' || pos.mode === 'held');
  let yielding = false;
  const shade = () => {
    if (held != null) return; if (!isOut()) { handle.style.display = 'none'; return; }
    const m = middle(), r = 27 * size, w = innerWidth, h = innerHeight; yielding = [[0, 0], [-r, 0], [r, 0], [0, -r], [0, r]].some(([a, b]) => { const x = m.x + a, y = m.y + b; return x > 0 && y > 0 && x < w && y < h && pressable(x, y); });
    handle.style.display = 'block'; handle.style.pointerEvents = yielding ? 'none' : 'auto'; handle.style.transform = `translate(${m.x - 30 * size}px,${m.y - 34 * size}px)`;
  };
  const near = e => isOut() && Math.hypot(e.clientX - middle().x, e.clientY - middle().y) < 75 * size;
  let mouse = null;
  const onMove = e => {
    if (home || held != null || e.pointerType === 'touch') return;
    if (!mouse) requestAnimationFrame(() => { if (mouse && held == null) send('mouse', { ...mouse, btn: false }); mouse = null; });   // never after a press: it would read as letting go
    mouse = { x: e.clientX, y: e.clientY }; stage.style.opacity = yielding && near(e) ? .4 : 1;   // see-through, so you can read what's behind it
  };
  const onPress = e => { if (yielding && near(e) && !e.composedPath().includes(host)) send('scoot', { w: innerWidth }); };

  /* ---------- picking it up ---------- */
  // Browsers don't always say when a press ends, and a pet that's still "held" can't be touched again. So anything that could mean the end counts as one.
  let at = null;
  const drop = () => { if (held == null) return; held = null; handle.classList.remove('held'); send('up', at); shade(); };
  const grab = e => {
    if (e.button > 0 || e.ctrlKey || (held != null && !e.isPrimary)) return; drop(); e.preventDefault();
    held = e.pointerId; mouse = null; at = { x: e.clientX, y: e.clientY }; handle.classList.add('held'); send('down', at); try { handle.setPointerCapture(held); } catch {}
  };
  const drag = e => { if (held == null || e.pointerId !== held) return; if (e.pointerType === 'mouse' && !(e.buttons & 1)) return drop(); at = { x: e.clientX, y: e.clientY }; send('mouse', { ...at, btn: true }); };
  const letGo = e => { if (held == null || e.pointerId !== held) return; if (e.type === 'pointerup') at = { x: e.clientX, y: e.clientY }; drop(); };

  /* ---------- the bottle ---------- */
  const label = () => {
    bottle.setAttribute('aria-label', `Bottle Pet: ${name}`); bottle.classList.toggle('out', !home);
    menu.querySelector('button').textContent = home ? `Let ${name} out` : `Send ${name} home`;
  };
  const open = yes => { menu.hidden = !yes; bottle.setAttribute('aria-expanded', yes); };
  const out = () => { if (gone) return; wanted = true; if (!ready || !home) return; home = false; lastWorld = ''; world(); send('out'); label(); };
  const goHome = () => { wanted = false; if (!home) send('home'); };

  const build = () => {
    host = document.createElement('div'); host.id = 'bottle-pet'; host.style.cssText = 'all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:2147483000';
    root = host.attachShadow({ mode: 'closed' });
    const css = `:host{color-scheme:light}*{box-sizing:border-box}iframe{position:fixed;${left ? 'left' : 'right'}:calc(20px + env(safe-area-inset-${left ? 'left' : 'right'},0px));bottom:calc(20px + env(safe-area-inset-bottom,0px));width:30px;height:30px;border:0;background:none;pointer-events:none;color-scheme:light}
.stage{pointer-events:none;transition:opacity .15s}.stage *{position:fixed;left:0;top:0;pointer-events:none;user-select:none;-webkit-user-select:none}canvas{will-change:transform}
.say{background:#fff;color:#2b1a22;border-radius:12px;padding:5px 11px;font:600 14px/1.45 ui-rounded,-apple-system,system-ui,sans-serif;white-space:nowrap;opacity:0;transition:opacity .2s;box-shadow:0 3px 10px #0004}.say.on{opacity:1}
.float{font:700 20px/24px system-ui;-webkit-text-stroke:3px #3b2230;paint-order:stroke fill}
.handle{position:fixed;left:0;top:0;display:none;width:${60 * size}px;height:${68 * size}px;border-radius:50%;cursor:grab;touch-action:none;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}.handle.held{cursor:grabbing}
.bottle{position:fixed;${left ? 'left' : 'right'}:calc(12px + env(safe-area-inset-${left ? 'left' : 'right'},0px));bottom:calc(12px + env(safe-area-inset-bottom,0px));width:46px;height:46px;padding:5px;border:0;border-radius:50%;background:#fff8f0;box-shadow:0 2px 10px #0004;cursor:pointer}.bottle svg{display:block;width:100%;height:100%}.bottle.out .fill{opacity:.12}
:focus-visible{outline:3px solid #128c81;outline-offset:2px}
.menu{position:fixed;${left ? 'left' : 'right'}:12px;bottom:calc(66px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;min-width:180px;padding:8px;border-radius:16px;background:#fff8f0;box-shadow:0 8px 30px #0005;font:600 15px/1.3 ui-rounded,system-ui,sans-serif}.menu[hidden]{display:none}
.menu button,.menu a{display:block;width:100%;padding:11px 12px;border:0;border-radius:10px;background:none;color:#43202c;font:inherit;text-align:left;text-decoration:none;cursor:pointer}.menu button:hover,.menu a:hover{background:#f3dfc6}.menu a{font-size:13px;color:#7a4a55}@media print{:host{display:none}}`;
    try { const sheet = new CSSStyleSheet(); sheet.replaceSync(css); root.adoptedStyleSheets = [sheet]; } catch { const s = document.createElement('style'); s.textContent = css; root.append(s); }
    const box = document.createElement('div');
    box.innerHTML = `<div class="stage" aria-hidden="true"><canvas width="1" height="1"></canvas><div class="say"></div></div><div class="handle"></div><div class="menu" hidden><button type="button"></button><a href="https://bottlepet.app/" target="_blank" rel="noopener">What’s Bottle Pet?</a></div><button class="bottle" type="button" aria-expanded="false"><svg viewBox="0 0 40 40" aria-hidden="true"><path class="fill" d="M15 17C9 19 7 23 7 27C7 33 13 35 20 35S33 33 33 27C33 23 31 19 25 17Z" fill="#19a79a"/><path d="M16 6V13C16 17 7 18 7 27C7 33 13 35 20 35S33 33 33 27C33 18 24 17 24 13V6" fill="none" stroke="#43202c" stroke-width="2.6"/><path d="M13 6H27" stroke="#43202c" stroke-width="3.4" stroke-linecap="round"/></svg></button>`;
    frame = document.createElement('iframe'); frame.setAttribute('sandbox', 'allow-scripts'); frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1; frame.title = 'Bottle Pet'; frame.src = new URL('v1/stage.html', base).href;
    frame.addEventListener('load', () => { if (++loads > 1) { warn('the pet tried to open another page, so it was removed.'); remove(); } });   // nothing in there should ever navigate
    root.append(frame, ...box.childNodes); [handle, menu, bottle, stage, paint, bubble] = ['.handle', '.menu', '.bottle', '.stage', 'canvas', '.say'].map(s => root.querySelector(s)); pen = paint.getContext('bitmaprenderer');

    bottle.addEventListener('click', () => open(menu.hidden));
    menu.querySelector('button').addEventListener('click', () => { open(false); if (home) { store.set('out'); out(); } else { store.set('in'); goHome(); } });
    for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, e => { if (type === 'keydown' && e.key === 'Escape') open(false); e.stopPropagation(); });   // so games don't take them as moves

    handle.addEventListener('pointerdown', grab); handle.addEventListener('lostpointercapture', letGo); handle.addEventListener('dragstart', e => e.preventDefault());
    addEventListener('pointermove', drag, true); for (const type of ['pointerup', 'pointercancel']) addEventListener(type, letGo, true);
    addEventListener('contextmenu', drop, true); addEventListener('blur', drop); document.addEventListener('visibilitychange', drop);
    document.body.append(host); label();
    addEventListener('message', hear); addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onPress, { passive: true, capture: true });
    addEventListener('pointerdown', e => { if (!menu.hidden && !e.composedPath().includes(host)) open(false); }, { passive: true });
    addEventListener('scroll', soon, { passive: true, capture: true }); addEventListener('resize', soon); timer = setInterval(() => { if (!document.hidden && !home) soon(); }, 700);
  };

  /* ---------- drawing ---------- */
  // Nothing here can be touched, and no frame lies over the page: browsers let those swallow scrolling, even when they're invisible.
  let pen;
  const px = (n, most) => Math.min(most, Math.max(-most, +n || 0));
  const show = v => {
    if (!(v?.picture instanceof ImageBitmap)) return; if (home) return v.picture.close();
    pen.transferFromImageBitmap(v.picture); paint.style.cssText = `width:${px(v.w, innerWidth + 1700)}px;height:${px(v.h, innerHeight + 1700)}px;transform:translate3d(${px(v.x, 9999)}px,${px(v.y, 9999)}px,0)`;
    const text = String(v.text || '').slice(0, 80); bubble.classList.toggle('on', !!text); if (text) { if (bubble.textContent !== text) bubble.textContent = text; bubble.style.transform = `translate(${px(v.lx, 9999)}px,${px(v.ly, 9999)}px)`; }
  };
  const clear = () => { pen.transferFromImageBitmap(null); bubble.classList.remove('on'); stage.querySelectorAll('.float').forEach(e => e.remove()); };
  const float = v => {
    if (home || stage.childElementCount > 60) return; const e = document.createElement('div'), x = px(v?.x, 9999), y = px(v?.y, 9999), dx = px(v?.dx, 200), dy = px(v?.dy, 200), at = (x, y) => `translate(${x}px,${y}px) translate(-50%,-80%)`;
    e.className = 'float'; e.textContent = String(v?.ch || '').slice(0, 8); e.style.color = /^#[0-9a-f]{3,8}$/i.test(v?.col) ? v.col : '#fff'; stage.append(e);
    e.animate([{ transform: at(x, y), opacity: 1 }, { transform: at(x + dx * .286, y + dy * .286), opacity: 1, offset: .286 }, { transform: at(x + dx, y + dy), opacity: 0 }], { duration: 1400, fill: 'forwards' }).onfinish = () => e.remove();
  };

  /* ---------- what the pet says back ---------- */
  const load = async () => {
    const pet = (o.pet || 'genie').trim(), id = pet.toLowerCase();
    send('setup', { size, energy }); if (BUILT_IN.includes(id)) return send('pick', id);
    try {
      const answer = await fetch(/^[a-z0-9-]+$/.test(id) ? new URL(`../characters/${id}.bottlepet`, base) : new URL(pet, document.baseURI), { credentials: 'omit' }), code = answer.ok ? await answer.text() : '';
      if (!code || code.length > 200000) throw new Error(answer.ok ? 'the file is empty or too big' : `the file answered ${answer.status}`);
      send('character', code);
    } catch (error) { warn(`“${pet}” couldn’t be loaded (${error.message}), so the Genie came instead.`); send('pick', 'genie'); }
  };
  const hear = e => {
    if (gone || e.source !== frame.contentWindow || e.data?.bottlePet !== 1) return; const { type, value } = e.data;
    if (type === 'next') requestAnimationFrame(() => send('tick'));
    else if (type === 'picture') show(value);
    else if (type === 'float') float(value);
    else if (type === 'loaded') load();
    else if (type === 'broken') { warn(`this character doesn’t work: ${value}`); send('pick', 'genie'); }
    else if (type === 'state') { const { x, y, mode } = value || {}; if (Number.isFinite(x) && Number.isFinite(y)) { pos = { x, y, mode }; shade(); } }
    else if (type === 'home') { home = true; pos = null; held = null; handle.classList.remove('held'); handle.style.display = 'none'; clear(); label(); if (wanted) wanted = false; }
    else if (type === 'ready' && !ready) {
      ready = true; name = String(value?.name || 'the pet').slice(0, 20); if (/^#[0-9a-f]{6}$/i.test(value?.smoke)) bottle.querySelector('.fill').setAttribute('fill', value.smoke); label();
      const before = store.get(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
      if (wanted || before === 'out' || (before !== 'in' && o.start !== 'in' && !calm)) setTimeout(out, 900);
    }
  };
  const remove = () => { gone = true; clearInterval(timer); removeEventListener('message', hear); held = null; removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onPress, true); removeEventListener('scroll', soon, true); removeEventListener('resize', soon); host?.remove(); };

  window.BottlePet = { out, home: goHome, say: text => { if (!home) send('say', String(text)); }, win: () => { if (!home) send('news', true); }, lose: () => { if (!home) send('news', false); }, remove };
  if (document.body && document.readyState !== 'loading') build(); else addEventListener('DOMContentLoaded', build, { once: true });
})();
