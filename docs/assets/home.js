// The pet on the home page. It is the Mac app's own engine (pet.js): the browser window is its
// screen, the sticky header is its menu bar, and anything marked data-perch is a window it can
// stand on. The bottle in the corner is its home.
{
const $ = s => document.querySelector(s), Pet = window.Pet, CAST = ['genie', 'nisse', 'orbit', 'ember'];
const bottle = $('#bottle'), picker = $('#picker'), layer = $('#pet'), html = document.documentElement;
const store = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };
const keep = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
let home = true, who = store.get('bp-who'), energy = +(keep.get('bp-energy') ?? 1), held = null, swallowClick = false;
if (!CAST.includes(who)) who = CAST[Math.random() * CAST.length | 0];

/* ---------- the world: the viewport, the header and the perches ---------- */
const perches = [...document.querySelectorAll('[data-perch]')];
let queued = false;
const world = () => {
  queued = false;
  const W = document.documentElement.clientWidth || innerWidth, H = innerHeight, head = $('.top')?.getBoundingClientRect().bottom || 0, b = bottle.getBoundingClientRect(), windows = [];
  perches.forEach((el, i) => {
    const r = el.getBoundingClientRect();
    if (r.width < 70 || r.bottom < head || r.top > H || !el.offsetParent) return;
    windows.push({ id: i + 1, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
  });
  Pet.world({ screens: [{ id: 0, x: 0, y: 0, w: W, h: H, menu: Math.round(head), dock: null }], bottle: { screen: 0, x: b.left + b.width / 2, y: b.top + 8 }, windows });
};
const soon = () => { if (!queued) { queued = true; requestAnimationFrame(world); } };
addEventListener('scroll', soon, { passive: true }); addEventListener('resize', soon);
new ResizeObserver(soon).observe(document.body);
setInterval(soon, 700);   // images loading, fonts, details opening

/* ---------- what the engine says back ---------- */
window.PetHost = m => {
  if (m.type === 'screen') Pet.view(m.value);
  else if (m.type === 'wantsMouse') html.classList.toggle('pet-hover', m.value && !held);
  else if (m.type === 'home') { home = true; bottle.classList.remove('out'); label(); }
};
const label = () => {
  const name = window.Characters[who].name;
  bottle.setAttribute('aria-label', home ? 'Bottle: choose a pet to let out' : `Bottle: send ${name} home`);
  bottle.title = home ? 'Let a pet out' : `Send ${name} home`;
  document.querySelectorAll('[data-try]').forEach(b => b.setAttribute('aria-pressed', !home && b.dataset.try === who));
};

/* ---------- coming out and going home ---------- */
const letOut = id => {
  who = id; store.set('bp-who', id); keep.set('bp-hidden', '0');
  Pet.setup({ character: id }); fill();
  if (home) { home = false; bottle.classList.add('out'); world(); Pet.comeOut('hello'); }
  label();
};
const sendHome = () => { keep.set('bp-hidden', '1'); Pet.goHome(); };
const fill = () => bottle.querySelector('.fill').setAttribute('fill', window.Characters[who].smoke || '#19a79a');
const showPicker = open => {
  picker.hidden = !open; bottle.setAttribute('aria-expanded', open);
  if (open) picker.querySelector(`[data-pick="${who}"]`)?.focus();
};
bottle.addEventListener('click', () => {
  if (!picker.hidden) return showPicker(false);
  if (home) showPicker(true); else sendHome();
});
picker.addEventListener('click', e => {
  const p = e.target.closest('[data-pick]'), en = e.target.closest('[data-energy]');
  if (p) { showPicker(false); letOut(p.dataset.pick); }
  if (en) setEnergy(+en.dataset.energy);
});
addEventListener('keydown', e => { if (e.key === 'Escape' && !picker.hidden) { showPicker(false); bottle.focus(); } });
addEventListener('pointerdown', e => { if (!picker.hidden && !e.target.closest('#picker, #bottle')) showPicker(false); });
const setEnergy = n => {
  energy = n; keep.set('bp-energy', n); Pet.setup({ energy: n });
  picker.querySelectorAll('[data-energy]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.energy === n));
};
// "Let them out" buttons in Meet the residents.
document.querySelectorAll('[data-try]').forEach(b => b.addEventListener('click', () => { showPicker(false); letOut(b.dataset.try); }));

/* ---------- picking it up, petting, throwing ---------- */
addEventListener('pointermove', e => { if (held == null) Pet.mouse(e.clientX, e.clientY, false); }, { passive: true });
addEventListener('pointerdown', e => {
  if (home || held != null || e.button > 0 || e.target.closest('#picker, #bottle, .consent')) return;
  const x = e.clientX, y = e.clientY;
  Pet.mouse(x, y, true); Pet.down(x, y);
  if (!Pet.holding()) { Pet.mouse(x, y, false); return; }
  held = e.pointerId; swallowClick = true; html.classList.add('pet-held'); html.classList.remove('pet-hover');
  e.preventDefault(); e.stopPropagation();
}, true);
addEventListener('touchstart', e => { if (held != null) e.preventDefault(); }, { passive: false, capture: true });   // no scrolling while it's in your hand
addEventListener('touchmove', e => { if (held != null) e.preventDefault(); }, { passive: false, capture: true });
const move = e => { if (e.pointerId === held) Pet.mouse(e.clientX, e.clientY, true); };
const drop = e => {
  if (e.pointerId !== held) return;
  held = null; html.classList.remove('pet-held');
  Pet.up(e.clientX, e.clientY); Pet.mouse(e.pointerType === 'mouse' ? e.clientX : -99, e.pointerType === 'mouse' ? e.clientY : -99, false);
  setTimeout(() => { swallowClick = false; }, 0);
};
addEventListener('pointermove', move, true); addEventListener('pointerup', drop, true); addEventListener('pointercancel', drop, true);
addEventListener('click', e => { if (swallowClick) { e.preventDefault(); e.stopPropagation(); swallowClick = false; } }, true);   // a pet dropped on a link doesn't follow it

/* ---------- feeding it files ---------- */
// The pretend files in "Feed it a file": tap one, or drag it onto the pet. The drag is followed on the
// whole window, not the chip, so a release anywhere ends it and the chip can be dragged again.
const pet = () => { const s = Pet.state(); return { out: s.mode === 'ground' || s.mode === 'air', x: s.x, y: s.y - 32 * s.size }; };
const near = (x, y, reach = 150) => { const p = pet(); return p.out && Math.hypot(p.x - x, p.y - y) < reach; };
// It can only eat with its feet on something, so wait a moment if it's mid-hop.
const feed = (name, tries = 0) => {
  if (home) { letOut(who); return setTimeout(() => feed(name), 1800); }
  if (Pet.state().mode === 'ground') Pet.feed(name, false); else if (tries < 40) setTimeout(() => feed(name, tries + 1), 100);
};
let drag = null;
const endDrag = (e, eat) => {
  if (!drag) return;
  const d = drag; drag = null; d.ghost?.remove(); Pet.fileNear(false); document.documentElement.classList.remove('pet-held');
  removeEventListener('pointermove', dragMove, true); removeEventListener('pointerup', dragUp, true); removeEventListener('pointercancel', dragCancel, true);
  if (!eat) return;
  if (!d.ghost) feed(d.chip.dataset.file);   // a tap
  else if (near(e.clientX, e.clientY)) feed(d.chip.dataset.file);
};
const dragMove = e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
    drag.ghost = drag.chip.cloneNode(true); drag.ghost.removeAttribute('data-file');
    Object.assign(drag.ghost.style, { position: 'fixed', left: 0, top: 0, zIndex: 80, pointerEvents: 'none', margin: 0, boxShadow: '0 8px 20px #0003' });
    document.body.append(drag.ghost); document.documentElement.classList.add('pet-held');
  }
  if (drag.ghost) { e.preventDefault(); drag.ghost.style.transform = `translate(${e.clientX - drag.ghost.offsetWidth / 2}px,${e.clientY - drag.ghost.offsetHeight / 2}px)`; Pet.fileNear(near(e.clientX, e.clientY)); }
};
const dragUp = e => { if (drag && e.pointerId === drag.id) endDrag(e, true); };
const dragCancel = e => { if (drag && e.pointerId === drag.id) endDrag(e, false); };
document.querySelectorAll('[data-file]').forEach(chip => {
  chip.addEventListener('dragstart', e => e.preventDefault());
  chip.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    endDrag(e, false);
    e.preventDefault();   // no text selection or native drag
    drag = { chip, id: e.pointerId, x: e.clientX, y: e.clientY, ghost: null };
    addEventListener('pointermove', dragMove, true); addEventListener('pointerup', dragUp, true); addEventListener('pointercancel', dragCancel, true);
  });
  chip.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); feed(chip.dataset.file); } });
});
addEventListener('blur', () => endDrag(null, false));
// A real file dragged in from the desktop. Only its name is read; nothing is opened or uploaded.
addEventListener('dragover', e => { if (home || !e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); Pet.fileNear(near(e.clientX, e.clientY)); });
addEventListener('dragleave', e => { if (!e.relatedTarget) Pet.fileNear(false); });
addEventListener('drop', e => {
  if (home || !e.dataTransfer?.types.includes('Files')) return;
  e.preventDefault(); Pet.fileNear(false);
  const f = e.dataTransfer.items?.[0], entry = f?.webkitGetAsEntry?.(), name = e.dataTransfer.files[0]?.name;
  if (name && near(e.clientX, e.clientY)) Pet.feed(name, !!entry?.isDirectory);
});

/* ---------- start ---------- */
Pet.setup({ energy, size: innerWidth < 600 ? .85 : 1, character: who }); fill();
picker.querySelectorAll('[data-energy]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.energy === energy));
world(); label();
if (keep.get('bp-hidden') !== '1') setTimeout(() => letOut(who), 900);
}
