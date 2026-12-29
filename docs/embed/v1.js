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
// data-stay      to stay in one spot instead of wandering: a CSS selector for where, or nothing for wherever it lands
// data-help      words for a line in the bottle's menu, such as "Get help". Choosing it counts as a click on the pet
//
// From your own code: BottlePet.win(), .lose(), .say('Hi!'), .out(), .home() and .remove().
//   BottlePet.stay('#help')                                   goes there and stays. With nothing, it stays where it is. false lets it wander again
//   await BottlePet.change('murphy')                          another character, by name or address. Gives back whether it worked
// To help people out:
//   await BottlePet.goTo('#save', 'Click here to save.')      walks over, and points it out
//   await BottlePet.ask('Need a hand?', ['Yes', 'No'])        gives back what they chose, or null
//   await BottlePet.tour([{ on: '#name', say: '…' }, …])      one thing after another, with Next and Back
//   BottlePet.on('click', () => …)                            also 'ready', 'out' and 'home'. Gives back a way to stop listening
//   BottlePet.clear()                                         puts away what it's saying
// The document also gets a 'bottlepet:ready' event, for code that runs before this script has loaded.
//
// The pet runs in a tiny sandboxed frame behind the bottle. It can't see your page, use the network or set cookies. This script tells
// it where the things it can stand on are and nothing else about the page, and shows the pictures it sends back.
(() => {
  const me = document.currentScript;
  if (window.BottlePet || !me) return;
  const o = me.dataset, base = new URL('.', me.src), BUILT_IN = ['genie', 'nisse', 'orbit', 'ember'], small = innerWidth < 640;
  const size = Math.min(1.6, Math.max(.5, parseFloat(o.size) || (small ? .8 : 1))), energy = { chill: 0, normal: 1, bouncy: 2 }[o.energy] ?? 1, left = o.corner === 'left';
  const store = { get: (k = 'bottle-pet') => { try { return localStorage.getItem(k); } catch { return null; } }, set: (v, k = 'bottle-pet') => { try { localStorage.setItem(k, v); } catch {} } };
  let frame, root, host, bottle, menu, handle, stage, paint, bubble, ready = false, home = true, name = 'the pet', pos = null, held = null, wanted = false, gone = false, loads = 0, timer = 0, aim = null, staying = false, post = null, postAt = '', under = null;   // aim: what it was asked to point out. post: what it was asked to stay on

  const send = (type, value) => frame?.contentWindow?.postMessage({ bottlePet: 1, type, value }, '*');
  const warn = text => console.warn('Bottle Pet: ' + text);

  /* ---------- the page, as the pet knows it ---------- */
  const numbers = new WeakMap(); let count = 0, queued = false, lastWorld = '';
  const number = el => { if (!numbers.has(el)) numbers.set(el, ++count); return numbers.get(el); };
  const stands = r => r.width > 0 && r.top > 76 * size && r.top < innerHeight - 24;   // there's room on top of it
  const world = () => {
    queued = false; if (gone || (home && !wanted)) return;
    const w = document.documentElement.clientWidth || innerWidth, h = innerHeight, b = bottle.getBoundingClientRect(), windows = [];
    let spots = []; if (o.standOn) try { spots = document.querySelectorAll(o.standOn); } catch { o.standOn = ''; warn('data-stand-on isn’t a valid CSS selector.'); }
    // What's inside something else comes first, since the pet takes the first ones to be in front.
    if (postAt && !post?.isConnected) { const again = document.querySelector(postAt); if (again !== post) { post = again; if (again) setTimeout(sendStay, 0); } }   // the page drew it anew
    // What it was sent to stays solid until it has left, even when it's not on the list, or it would drop through before it could jump.
    if (under && under !== aim && under !== post && pos?.mode === 'ground' && pos.on !== number(under)) under = null;
    const asked = [...new Set([aim, post, under])].filter(el => el?.isConnected); for (const el of [...asked, ...[...spots].reverse().filter(el => !asked.includes(el))]) {
      const r = el.getBoundingClientRect(), wide = asked.includes(el) ? Math.max(0, 90 - r.width) / 2 : 0; if (wide) { if (stands(r)) windows.push({ id: number(el), x: Math.round(r.left - wide), y: Math.round(r.top), w: 90, h: Math.round(r.height) }); continue; }   // it can balance on something small if you ask it to
      if (r.width < 70 || r.bottom < 0 || r.top > h || r.top < 60 * size || !el.getClientRects().length) continue;
      windows.push({ id: number(el), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }); if (windows.length === 40) break;
    }
    const value = { screens: [{ id: 0, x: 0, y: 0, w, h, menu: 0, dock: null }], bottle: { screen: 0, x: b.left + b.width / 2, y: b.top + 8 }, windows }, text = JSON.stringify(value);
    if (text !== lastWorld) { lastWorld = text; send('world', value); }
  };
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(() => { world(); shade(); arrange(); }); } };

  /* ---------- never in the way ---------- */
  // Only a small handle over the pet can be touched. If there's something underneath that people may want to press, even that lets go.
  const PRESSABLE = 'a,button,input,select,textarea,summary,audio,video,iframe,[role=button],[role=link],[role=tab],[role=dialog],[role=slider],[onclick],[contenteditable],[tabindex]:not([tabindex="-1"])';
  // A label is often a wide, mostly empty box, so only its words count.
  const onWords = (label, x, y) => {
    if (!label) return false; const all = document.createTreeWalker(label, NodeFilter.SHOW_TEXT), range = document.createRange();
    while (all.nextNode()) { if (!all.currentNode.data.trim()) continue; range.selectNodeContents(all.currentNode); for (const q of range.getClientRects()) if (x > q.left - 3 && x < q.right + 3 && y > q.top - 3 && y < q.bottom + 3) return true; } return false;
  };
  const pressable = (x, y) => { const el = document.elementsFromPoint(x, y).find(el => el !== host); return !!el && (!!el.closest(PRESSABLE) || getComputedStyle(el).cursor === 'pointer' || onWords(el.closest('label'), x, y)); };
  const middle = () => ({ x: pos.x, y: pos.y - 32 * size });
  const isOut = () => !home && pos && (pos.mode === 'ground' || pos.mode === 'air' || pos.mode === 'held');
  let yielding = false, over = null;   // over: where the mouse is
  const shade = () => {
    if (held != null) return; if (!isOut()) { handle.style.display = 'none'; return; }
    const m = middle(), r = 27 * size, w = innerWidth, h = innerHeight;
    // With a mouse, what matters is the spot it's on. A finger gives no warning, so then it's anywhere the pet covers.
    yielding = over && Math.hypot(over.x - m.x, over.y - m.y) < 75 * size ? pressable(over.x, over.y) : [[0, 0], [-r, 0], [r, 0], [0, -r], [0, r]].some(([a, b]) => { const x = m.x + a, y = m.y + b; return x > 0 && y > 0 && x < w && y < h && pressable(x, y); });
    handle.style.display = 'block'; handle.style.pointerEvents = yielding ? 'none' : 'auto'; handle.style.transform = `translate(${m.x - 30 * size}px,${m.y - 34 * size}px)`;
  };
  const near = e => isOut() && Math.hypot(e.clientX - middle().x, e.clientY - middle().y) < 75 * size;
  let mouse = null;
  const onMove = e => {
    if (e.pointerType === 'touch') over = null; if (home || held != null || e.pointerType === 'touch') return;
    const was = over; over = { x: e.clientX, y: e.clientY }; if (near(e) || (was && Math.hypot(was.x - middle().x, was.y - middle().y) < 75 * size)) shade();
    if (!mouse) requestAnimationFrame(() => { if (mouse && held == null) send('mouse', { ...mouse, btn: false }); mouse = null; });   // never after a press: it would read as letting go
    mouse = { x: e.clientX, y: e.clientY }; stage.style.opacity = yielding && !showing && near(e) ? .4 : 1;   // see-through, so you can read what's behind it
  };
  const onPress = e => { if (e.pointerType === 'touch' && over) { over = null; shade(); } if (yielding && near(e) && !e.composedPath().includes(host)) send('scoot', { w: innerWidth }); };

  /* ---------- picking it up ---------- */
  // Browsers don't always say when a press ends, and a pet that's still "held" can't be touched again. So anything that could mean the end counts as one.
  let at = null;
  let from = null;
  const drop = () => { if (held == null) return; held = null; handle.classList.remove('held'); send('up', at); shade(); };
  const grab = e => {
    if (e.button > 0 || e.ctrlKey || (held != null && !e.isPrimary)) return; drop(); e.preventDefault();
    held = e.pointerId; mouse = null; from = at = { x: e.clientX, y: e.clientY }; handle.classList.add('held'); send('down', at); try { handle.setPointerCapture(held); } catch {}
  };
  const drag = e => { if (held == null || e.pointerId !== held) return; if (e.pointerType === 'mouse' && !(e.buttons & 1)) return drop(); at = { x: e.clientX, y: e.clientY }; send('mouse', { ...at, btn: true }); };
  const letGo = e => { if (held == null || e.pointerId !== held) return; const tap = e.type === 'pointerup' && from && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 7; if (e.type === 'pointerup') at = { x: e.clientX, y: e.clientY }; drop(); if (tap) tellPage('click'); else { post = null; postAt = ''; } };   // put down somewhere else, that's where it stays

  /* ---------- the bottle ---------- */
  const label = () => {
    bottle.setAttribute('aria-label', `Bottle Pet: ${name}`); bottle.classList.toggle('out', !home);
    menu.querySelector('button').textContent = home ? `Let ${name} out` : `Send ${name} home`;
    const still = menu.querySelector('.still'); still.hidden = home; still.textContent = staying ? 'Wander around' : 'Stay here';
    const help = menu.querySelector('.help'); help.hidden = !o.help && !ears.click?.size; help.textContent = o.help || `Ask ${name}`;
  };
  const open = yes => { menu.hidden = !yes; bottle.setAttribute('aria-expanded', yes); };
  const out = () => { if (gone) return; wanted = true; if (!ready || !home) return; home = false; lastWorld = ''; world(); send('out'); label(); tellPage('out'); };
  const goHome = () => { wanted = false; clear_(); if (!home) send('home'); };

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
.menu button,.menu a{display:block;width:100%;padding:11px 12px;border:0;border-radius:10px;background:none;color:#43202c;font:inherit;text-align:left;text-decoration:none;cursor:pointer}.menu button:hover,.menu a:hover{background:#f3dfc6}.menu a{font-size:13px;color:#7a4a55}.menu [hidden]{display:none}
.ring{position:fixed;left:0;top:0;border-radius:12px;pointer-events:none;box-shadow:0 0 0 3px #fff8f0,0 0 0 6px #d9573f,0 0 22px 6px #d9573f66;animation:ring 1.6s ease-in-out infinite}.ring[hidden],.card[hidden]{display:none}@keyframes ring{50%{box-shadow:0 0 0 3px #fff8f0,0 0 0 8px #d9573f,0 0 30px 10px #d9573f55}}@media(prefers-reduced-motion:reduce){.ring{animation:none}}
.card{position:fixed;left:0;top:0;width:max-content;max-width:min(300px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;padding:14px 16px;border-radius:18px;background:#fff;color:#2b1a22;box-shadow:0 8px 30px #0005;font:500 15px/1.45 ui-rounded,-apple-system,system-ui,sans-serif;text-align:left}
.card p{margin:0;white-space:pre-line;overflow-wrap:anywhere;padding-right:22px}.card .row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px}.card .row:empty{display:none}.card button{font:inherit;cursor:pointer;border:0}.card .row button{min-height:38px;padding:6px 14px;border-radius:19px;background:#f3dfc6;color:#43202c;font-weight:600}.card .row .main{background:#0f7d74;color:#fff}.card .row button:hover{filter:brightness(.95)}.card .row span{margin-right:auto;color:#7a5a62;font-size:13px}
.card.byhand button:focus{outline:none}.card .shut{position:absolute;right:6px;top:6px;width:32px;height:32px;border-radius:50%;background:none;color:#7a5a62;font-size:20px;line-height:1}.card .shut:hover{background:#f6ece0}@media print{:host{display:none}}`;
    try { const sheet = new CSSStyleSheet(); sheet.replaceSync(css); root.adoptedStyleSheets = [sheet]; } catch { const s = document.createElement('style'); s.textContent = css; root.append(s); }
    const box = document.createElement('div');
    box.innerHTML = `<div class="stage" aria-hidden="true"><canvas width="1" height="1"></canvas><div class="say"></div></div><div class="handle"></div><div class="ring" hidden></div><div class="card" role="dialog" aria-live="polite" hidden><p></p><button class="shut" type="button" aria-label="Close">×</button><div class="row"></div></div><div class="menu" hidden><button type="button"></button><button class="still" type="button" hidden></button><button class="help" type="button" hidden></button><a href="https://bottlepet.app/" target="_blank" rel="noopener">What’s Bottle Pet?</a></div><button class="bottle" type="button" aria-expanded="false"><svg viewBox="0 0 40 40" aria-hidden="true"><path class="fill" d="M15 17C9 19 7 23 7 27C7 33 13 35 20 35S33 33 33 27C33 23 31 19 25 17Z" fill="#19a79a"/><path d="M16 6V13C16 17 7 18 7 27C7 33 13 35 20 35S33 33 33 27C33 18 24 17 24 13V6" fill="none" stroke="#43202c" stroke-width="2.6"/><path d="M13 6H27" stroke="#43202c" stroke-width="3.4" stroke-linecap="round"/></svg></button>`;
    frame = document.createElement('iframe'); frame.setAttribute('sandbox', 'allow-scripts'); frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1; frame.title = 'Bottle Pet'; frame.src = new URL('v1/stage.html', base).href;
    frame.addEventListener('load', () => { if (++loads > 1) { warn('the pet tried to open another page, so it was removed.'); remove(); } });   // nothing in there should ever navigate
    root.append(frame, ...box.childNodes); [ring, card] = ['.ring', '.card'].map(s => root.querySelector(s)); [handle, menu, bottle, stage, paint, bubble] = ['.handle', '.menu', '.bottle', '.stage', 'canvas', '.say'].map(s => root.querySelector(s)); pen = paint.getContext('bitmaprenderer');

    bottle.addEventListener('click', () => open(menu.hidden));
    menu.querySelector('button').addEventListener('click', () => { open(false); if (home) { store.set('out'); out(); } else { store.set('in'); goHome(); } });
    menu.querySelector('.still').addEventListener('click', () => { open(false); stay(!staying); store.set(staying ? 'stay' : 'roam', 'bottle-pet-stay'); });
    menu.querySelector('.help').addEventListener('click', () => { open(false); tellPage('click'); });
    // The outline on a button is for people using the keyboard.
    addEventListener('pointerdown', () => card.classList.add('byhand'), { passive: true, capture: true }); addEventListener('keydown', () => card.classList.remove('byhand'), true);
    card.querySelector('.shut').addEventListener('click', () => clear_()); addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) clear_(); });
    addEventListener('pointerup', e => { if (aim && !choosing && e.composedPath().includes(aim)) setTimeout(clear_, 0); }, true);   // they did what it was pointing at
    for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, e => { if (type === 'keydown' && e.key === 'Escape') { open(false); clear_(); } e.stopPropagation(); });   // so games don't take them as moves

    handle.addEventListener('pointerdown', grab); handle.addEventListener('lostpointercapture', letGo); handle.addEventListener('dragstart', e => e.preventDefault());
    addEventListener('pointermove', drag, true); for (const type of ['pointerup', 'pointercancel']) addEventListener(type, letGo, true);
    addEventListener('contextmenu', drop, true); addEventListener('blur', drop); document.addEventListener('visibilitychange', drop);
    document.body.append(host); label();
    addEventListener('message', hear); addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerdown', onPress, { passive: true, capture: true });
    addEventListener('pointerdown', e => { if (!menu.hidden && !e.composedPath().includes(host)) open(false); }, { passive: true });
    addEventListener('scroll', soon, { passive: true, capture: true }); addEventListener('resize', soon); timer = setInterval(() => { if (!document.hidden && !home) soon(); }, 700);
  };

  /* ---------- helping out: pointing at things, asking, and showing people around ---------- */
  let ring, card, choosing = null, trip = 0, arrival = null, showing = false;
  const ears = {}, sleep = ms => new Promise(r => setTimeout(r, ms)), slow = matchMedia('(prefers-reduced-motion:reduce)');
  const tellPage = type => { for (const f of [...(ears[type] || [])]) try { f({ type, name }); } catch (error) { setTimeout(() => { throw error; }); } try { document.dispatchEvent(new CustomEvent('bottlepet:' + type, { detail: { name } })); } catch {} };
  const find = target => { if (target instanceof Element) return target; try { return document.querySelector(target); } catch { warn(`“${target}” isn’t a valid CSS selector.`); return null; } };
  const spot = r => Math.max(34, Math.min((document.documentElement.clientWidth || innerWidth) - 34, r.left + Math.min(r.width / 2, 130)));   // where on it the pet stands
  const inSight = r => r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  // The part of it that shows, when it sits in something that scrolls.
  const visible = el => {
    const b = el.getBoundingClientRect(), r = { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX === 'visible' && s.overflowY === 'visible') continue; const q = p.getBoundingClientRect(); r.left = Math.max(r.left, q.left); r.top = Math.max(r.top, q.top); r.right = Math.min(r.right, q.right); r.bottom = Math.min(r.bottom, q.bottom); }
    return { ...r, width: r.right - r.left, height: r.bottom - r.top };
  };
  // Keeps the ring on what it's pointing at, and the card beside the pet but never over that thing.
  const arrange = () => {
    if (!ring) return; const r = aim?.isConnected ? visible(aim) : null, there = r && r.width > 0 && r.height > 0 && inSight(r); ring.hidden = !there || !showing;
    if (there) ring.style.cssText = `width:${r.width + 8}px;height:${r.height + 8}px;transform:translate(${r.left - 4}px,${r.top - 4}px)`;
    if (card.hidden) return; const w = card.offsetWidth, h = card.offsetHeight, W = document.documentElement.clientWidth || innerWidth, p = there && showing && stands(aim.getBoundingClientRect()) ? { x: spot(aim.getBoundingClientRect()), y: r.top } : !home && pos ? pos : { x: left ? 60 : W - 60, y: innerHeight - 20 }, head = p.y - 84 * size, keep = (v, a, b) => Math.max(a, Math.min(b, v));
    let x = keep(p.x - w / 2, 12, W - w - 12), y = head - h; const hits = (x, y) => there && x < r.right + 8 && x + w > r.left - 8 && y < r.bottom + 8 && y + h > r.top - 8;
    if (y < 12) { y = keep(head, 12, innerHeight - h - 12); x = p.x + 44 * size + w < W - 12 ? p.x + 44 * size : p.x - 44 * size - w; x = keep(x, 12, W - w - 12); }   // no room above, so beside it
    if (hits(x, y)) { if (r.bottom + 14 + h < innerHeight - 8) y = r.bottom + 14; else if (r.top - 14 - h > 8) y = r.top - 14 - h; }
    card.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  };
  const settle = answer => { const f = choosing; choosing = null; f?.(answer); };
  const putAway = brb => { if (!card) return; const focused = !brb && card.contains(root.activeElement); card.hidden = true; root.querySelector('.say').style.visibility = ''; if (focused) bottle.focus({ preventScroll: true }); };
  // Everything it was in the middle of is over: whoever is waiting for an answer gets null.
  const clear_ = () => { trip++; aim = null; showing = false; settle(null); arrival?.(false); arrival = null; if (!ring) return; putAway(); ring.hidden = true; if (ready) send('stay', false); soon(); };
  const comeOut = async () => {
    for (let i = 0; !ready && i < 100 && !gone; i++) await sleep(100); if (gone || !ready) return false;
    if (home) out(); for (let i = 0; i < 40 && !gone; i++) { if (!home && pos?.mode === 'ground') return true; await sleep(100); } return !home;
  };
  const write = (text, buttons = [], note = '') => {
    const row = card.querySelector('.row'), focused = card.contains(root.activeElement); card.querySelector('p').textContent = String(text).slice(0, 400); card.setAttribute('aria-label', name); row.replaceChildren();
    if (note) { const s = document.createElement('span'); s.textContent = note; row.append(s); }
    buttons.forEach((b, i) => { const e = document.createElement('button'), value = b?.value ?? b?.label ?? b; e.type = 'button'; e.textContent = String(b?.label ?? b).slice(0, 40); if (b?.main ?? !i) e.className = 'main'; e.addEventListener('click', () => settle(value)); row.append(e); });
    card.hidden = false; root.querySelector('.say').style.visibility = 'hidden'; if (focused) (row.querySelector('.main') || card.querySelector('.shut')).focus({ preventScroll: true }); arrange();
  };
  const choice = (text, buttons, note) => new Promise(r => { choosing = r; write(text, buttons, note); });
  // Scrolls to something if it's out of sight and sends the pet there. When it lands, the thing is outlined and then() brings up the words.
  // If it's held up on the way, they come without it.
  const walkTo = async (el, mine, then) => {
    arrival?.(false); arrival = null; const typing = card?.contains(root.activeElement); putAway(true); aim = el; showing = false; soon(); for (let i = 0; !ready && i < 100 && !gone; i++) await sleep(100); if (!ready || gone || mine !== trip) return false; if (home) out();
    let r = el.getBoundingClientRect(); if (r.top < 130 * size || r.bottom > innerHeight - 70) { el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: slow.matches ? 'auto' : 'smooth' }); for (let i = 0, was = NaN; i < 30; i++) { await sleep(60); const y = el.getBoundingClientRect().top; if (Math.abs(y - was) < 1) break; was = y; } }
    if (mine !== trip) return false; r = el.getBoundingClientRect(); if (!r.width || !el.getClientRects().length) { warn('what it was asked to go to isn’t showing on the page.'); aim = null; then?.(); return false; }
    stage.style.opacity = 1; lastWorld = ''; world(); const on = stands(r), n = ++count, came = new Promise(done => { arrival = done; }); waitingFor = n;
    send('go', on ? { n, id: number(el), look: r.left + r.width / 2 } : { n, x: spot(r), y: r.bottom, look: r.left + r.width / 2 });   // with no room on top, it waits underneath
    await Promise.race([came, sleep(2200)]); if (mine !== trip || aim !== el) return false;
    showing = true; then?.(); arrange(); if (typing) (card.querySelector('.main') || card.querySelector('.shut')).focus({ preventScroll: true });
    return await came;
  };
  let waitingFor = 0;
  const goTo = async (target, text) => {
    clear_(); const mine = trip, el = find(target); if (!el) { warn(`there’s nothing on the page for “${target}”.`); return false; }
    return await walkTo(el, mine, () => text && write(text));
  };
  const ask = async (text, buttons = ['OK']) => { clear_(); const mine = trip; if (!await comeOut() || mine !== trip) return null; send('stay', true); const answer = await choice(text, buttons); if (mine === trip) clear_(); return answer; };
  const tour = async steps => {
    clear_(); const mine = trip, list = [...steps]; let i = 0;
    while (i < list.length) {
      const s = list[i], el = s.on ? find(s.on) : null; if (s.on && !el) { warn(`the tour left out “${s.on}”, which isn’t on the page.`); list.splice(i, 1); continue; }
      const last = i === list.length - 1, show = () => choice(s.say || '', [...(i ? [{ label: 'Back', value: -1, main: false }] : []), { label: last ? 'Done' : 'Next', value: 1, main: true }], `${i + 1} of ${list.length}`); let answer;
      if (el) answer = await new Promise(done => { walkTo(el, mine, () => show().then(done)).then(() => { if (mine !== trip) done(null); }); }); else { arrival?.(false); arrival = null; aim = null; showing = false; if (!await comeOut() || mine !== trip) return false; send('stay', true); soon(); answer = await show(); }
      if (answer === null || mine !== trip) return false; i += answer;
    }
    clear_(); BottlePet.win(); return true;
  };
  const on = (type, f) => { (ears[type] ??= new Set()).add(f); if (type === 'ready' && ready) setTimeout(() => f({ type, name }), 0); if (menu) label(); return () => { ears[type].delete(f); if (menu) label(); }; };

  /* ---------- staying put ---------- */
  const sendStay = () => { if (!ready) return; lastWorld = ''; world(); send('settle', post ? number(post) : staying); };
  // Its spot is kept while it's off showing people things, or home in the bottle, and it goes back there afterwards.
  const stay = target => {
    const el = target == null || typeof target === 'boolean' ? null : find(target); if (target != null && typeof target !== 'boolean' && !el) { warn(`there’s nothing on the page for “${target}”, so it didn’t stay there.`); return false; }
    staying = target !== false; post = el; postAt = el && typeof target === 'string' ? target : ''; sendStay(); if (menu) label(); return true;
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
  // The code of a character: a name from the gallery, or the address of a file.
  const codeOf = async pet => {
    const id = pet.toLowerCase(), answer = await fetch(/^[a-z0-9-]+$/.test(id) ? new URL(`../characters/${id}.bottlepet`, base) : new URL(pet, document.baseURI), { credentials: 'omit' }), code = answer.ok ? await answer.text() : '';
    if (!code || code.length > 200000) throw new Error(answer.ok ? 'the file is empty or too big' : `the file answered ${answer.status}`); return code;
  };
  let current = (o.pet || 'genie').trim(), swaps = 0, swapped = null;
  const load = async () => {
    send('setup', { size, energy }); if (BUILT_IN.includes(current.toLowerCase())) return send('pick', current.toLowerCase());
    try { send('character', await codeOf(current)); } catch (error) { warn(`“${current}” couldn’t be loaded (${error.message}), so the Genie came instead.`); current = 'genie'; send('pick', 'genie'); }
  };
  const look = v => { name = String(v?.name || 'the pet').slice(0, 20); if (/^#[0-9a-f]{6}$/i.test(v?.smoke)) bottle.querySelector('.fill').setAttribute('fill', v.smoke); label(); };
  // Swaps the pet for another, wherever it is. If that doesn't work out, nothing changes. When asked more than once, the last one counts.
  const change = async pet => {
    pet = String(pet ?? '').trim(); const n = ++swaps; swapped?.({ late: true }); swapped = null; for (let i = 0; !ready && i < 100 && !gone; i++) await sleep(100); if (!pet || !ready || gone || n !== swaps) return false; if (pet.toLowerCase() === current.toLowerCase()) return true;
    try {
      const own = BUILT_IN.includes(pet.toLowerCase()), code = own ? null : await codeOf(pet); if (n !== swaps || gone) return false;
      const got = await new Promise(done => { swapped = done; setTimeout(done, 5000, { problem: 'it took too long' }); send('swap', own ? { n, pick: pet.toLowerCase() } : { n, code }); }); if (got.late) return false; if (got.problem) throw new Error(got.problem);
      current = pet; look(got); return true;
    } catch (error) { warn(`“${pet}” couldn’t be loaded (${error.message}), so ${name} stayed.`); return false; }
  };
  const hear = e => {
    if (gone || e.source !== frame.contentWindow || e.data?.bottlePet !== 1) return; const { type, value } = e.data;
    if (type === 'next') requestAnimationFrame(() => send('tick'));
    else if (type === 'picture') show(value);
    else if (type === 'float') float(value);
    else if (type === 'loaded') load();
    else if (type === 'broken') { warn(`this character doesn’t work: ${value}`); current = 'genie'; send('pick', 'genie'); }
    else if (type === 'state') { const { x, y, mode, on } = value || {}; if (Number.isFinite(x) && Number.isFinite(y)) { pos = { x, y, mode, on }; if (mode === 'ground') for (const el of [aim, post]) if (el && on === number(el)) under = el;
        shade(); arrange(); } }
    else if (type === 'swapped') { if (value?.n === swaps) { swapped?.(value); swapped = null; } }
    else if (type === 'there') { if (value?.n === waitingFor) { arrival?.(!!value.there); arrival = null; } }
    else if (type === 'home') { home = true; pos = null; held = null; handle.classList.remove('held'); handle.style.display = 'none'; clear(); label(); if (wanted) wanted = false; clear_(); tellPage('home'); }
    else if (type === 'ready' && !ready) {
      ready = true; look(value); if (staying) sendStay(); else { const said = store.get('bottle-pet-stay'); if (said === 'stay') stay(); else if (said !== 'roam' && o.stay != null) stay(o.stay.trim() || true); } tellPage('ready');
      const before = store.get(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
      if (wanted || before === 'out' || (before !== 'in' && o.start !== 'in' && !calm)) setTimeout(out, 900);
    }
  };
  const remove = () => { clear_(); gone = true; clearInterval(timer); removeEventListener('message', hear); held = null; removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onPress, true); removeEventListener('scroll', soon, true); removeEventListener('resize', soon); host?.remove(); };

  // Short things go in a bubble that fades. Longer ones go on a card, which stays until it's been read or closed.
  let reading = 0;
  const say = text => { text = String(text); if (home) return; if (text.length <= 60) return pos ? send('say', text) : comeOut().then(yes => { if (yes && !home) send('say', text); });   // still pouring out of the bottle, so it waits until it's landed
    clear_(); write(text); send('stay', true); const mine = trip; clearTimeout(reading); reading = setTimeout(() => { if (mine === trip) clear_(); }, 3000 + text.length * 70); };
  window.BottlePet = { change, stay, goTo, ask, tour, on, clear: () => clear_(), out, home: goHome, say, win: () => { if (!home) send('news', true); }, lose: () => { if (!home) send('news', false); }, remove };
  if (document.body && document.readyState !== 'loading') build(); else addEventListener('DOMContentLoaded', build, { once: true });
})();
