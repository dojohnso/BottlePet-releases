// Built by tools/build-website.py from the app's engine. Don't edit by hand.
// Drawing helpers shared by the characters. Everything is drawn with the feet at 0,0, facing up the
// negative y axis, about 64 units wide and 85 tall.
//
// s, the pose the engine passes to draw(c, s):
//   act   idle look walk sit sleep happy cheer dance eat chew yawn wide surf dizzy yuck sad
//   air   true while falling, thrown or carried     near  true while a file is close
//   t     time in seconds                           walk  step phase
//   dir   -1 or 1, the way it faces                 sway  how far loose bits trail behind
//   lookX, lookY  where the eyes point, -1 to 1     blink, low (battery), fx (phones specs tint puff)
{
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, n) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * n))})`; };

const Kit = {
  ellipse(c, x, y, a, b, r = 0) { c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); },

  // Takes named hex colours. Cycles hues for fx 'tint' and dulls them when the battery is low.
  colors(s, list) {
    const out = {};
    Object.entries(list).forEach(([k, v], i) => {
      const [r, g, b] = rgb(v), light = (Math.max(r, g, b) + Math.min(r, g, b)) / 5.1;
      out[k] = s.fx === 'tint' ? `hsl(${(s.t * 150 + i * 30) % 360} 62% ${light}%)` : s.low ? mix(v, '#8a9094', .45) : v;
    });
    return out;
  },

  mood(s) {
    const a = s.act, air = s.air, sleep = a === 'sleep' && !air;
    return { sleep, sit: (a === 'sit' || sleep) && !air, shut: sleep || a === 'yawn', dizzy: a === 'dizzy',
      joy: ['happy', 'cheer', 'dance', 'eat'].includes(a), big: air || a === 'wide' || s.near || a === 'surf',
      up: air || a === 'cheer' || a === 'surf' ? 1 : s.near || a === 'dance' ? .6 : 0 };
  },

  legs(c, s, color, gap = 10) {
    const m = Kit.mood(s), e = Kit.ellipse, w = s.walk, k = Math.sin(s.t * 14) * 3;
    c.fillStyle = color;
    if (s.air) { e(c, -gap, 3 + k, 6, 8); e(c, gap, 3 - k, 6, 8); }
    else if (m.sit) { e(c, -gap - 3, -3, 9, 5); e(c, gap + 3, -3, 9, 5); }
    else if (s.act === 'walk') {
      const stride = Math.cos(w) * -s.dir * 6;   // a lifted foot swings the way it's facing
      e(c, -gap + 1 + stride, -3 - Math.max(0, Math.sin(w)) * 7, 8, 5);
      e(c, gap - 1 - stride, -3 - Math.max(0, -Math.sin(w)) * 7, 8, 5);
    } else { e(c, -gap, -3, 8, 5); e(c, gap, -3, 8, 5); }
  },

  // Calls paint(side) for each arm, with the shoulder at 0,0 and the arm hanging down.
  arms(c, s, x, y, paint) {
    // Holding a file: the engine draws the file first, then these arms reaching in over it.
    if (s.holding && !s.reaching) { s.reaching = () => Kit.arms(c, s, x, y, paint); return; }
    const up = Kit.mood(s).up;
    for (const i of [-1, 1]) {
      let r = i * (.5 - up * 2.3);
      if (s.act === 'dance') r += Math.sin(s.t * 7 + i) * .5;
      if (s.air) r += Math.sin(s.t * 16 + i) * .3;
      if (s.holding) r = -i * .72;
      c.save(); c.translate(i * x, y); c.rotate(-r); paint(i); c.restore();
    }
  },

  eyes(c, s, { x = 0, y = -35, gap = 10, size = 1, lid, ink = '#10312f' }) {
    const m = Kit.mood(s), e = Kit.ellipse, a = s.act;
    c.lineWidth = 2.4; c.lineCap = 'round';
    for (const i of [-1, 1]) {
      c.save(); c.translate(x + i * gap, y); c.scale(size, size); c.strokeStyle = ink; c.beginPath();
      if (m.shut || (s.blink && !m.joy && !m.dizzy)) { c.arc(0, -2, 5, .3, 2.84); c.stroke(); }
      else if (m.joy) { c.arc(0, 3, 5, 3.5, 5.9); c.stroke(); }
      else if (m.dizzy) {
        for (let k = 0; k < 22; k++) { const q = k * .6 + s.t * 8 * i; c.lineTo(Math.cos(q) * k * .3, Math.sin(q) * k * .3); }
        c.stroke();
      } else {
        c.fillStyle = '#fff'; e(c, 0, 0, m.big ? 8.5 : 7, m.big ? 9.5 : 8);
        c.fillStyle = ink; e(c, s.lookX * 3, s.lookY * 3, m.big ? 3.2 : 4, m.big ? 3.6 : 4.6);
        c.fillStyle = '#fff'; e(c, s.lookX * 3 + 1.3, s.lookY * 3 - 1.6, 1.4, 1.4);
        if (a === 'yuck' || a === 'sad') { const k = a === 'sad' ? -i * 2 : i * 2; c.beginPath(); c.moveTo(-6, -11 + k); c.lineTo(6, -11 - k); c.stroke(); }
        if (lid && (s.low || a === 'sit')) { c.fillStyle = lid; c.fillRect(-9, -10, 18, s.low ? 9 : 6); }
      }
      c.restore();
    }
  },

  mouth(c, s, { x = 0, y = -23, ink = '#10312f', inside = '#4a1420' }) {
    const m = Kit.mood(s), e = Kit.ellipse, a = s.act, chew = Math.sin(s.t * 18);
    c.fillStyle = inside; c.strokeStyle = ink; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath();
    if (s.near) e(c, x, y + 1, 8, 8);
    else if (a === 'eat' || a === 'chew') e(c, x, y, 5 + chew * 2, 2.5 + Math.abs(chew) * 3);
    else if (a === 'yawn') e(c, x, y + 1, 5, 7);
    else if (m.big) e(c, x, y, 3.5, 4);
    else if (a === 'yuck' || a === 'sad') { c.arc(x, y + 4, 5, 3.5, 5.9); c.stroke(); }
    else if (m.sleep) e(c, x, y, 2, 2);
    else if (m.joy) { c.arc(x, y - 2, 6, 0, 3.14); c.fill(); }
    else { c.arc(x, y - 4, 5, .5, 2.64); c.stroke(); }
  },

  cheeks(c, s, x, y, gap = 19) {
    c.fillStyle = '#ff9d86'; c.globalAlpha = Kit.mood(s).joy ? .8 : .4;
    Kit.ellipse(c, x - gap, y, 4, 2.6); Kit.ellipse(c, x + gap, y, 4, 2.6); c.globalAlpha = 1;
  },

  // Reading glasses and headphones, when a reaction asks for them.
  props(c, s, { x = 0, eyeY = -35, gap = 10, headY = -34, head = 29, size = 1 }) {
    if (s.fx === 'specs') {
      c.lineWidth = 2.6; c.strokeStyle = '#2b1a22';
      for (const i of [-1, 1]) { c.beginPath(); c.arc(x + i * gap, eyeY, 9.5 * size, 0, 7); c.stroke(); }
    }
    if (s.fx === 'phones') {
      c.strokeStyle = '#d9573f'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(0, headY, head, 3.4, 6.02); c.stroke();
      c.fillStyle = '#d9573f'; Kit.ellipse(c, -head + 1, headY - 2, 6, 9); Kit.ellipse(c, head - 1, headY - 2, 6, 9);
    }
  },
};
window.Kit = Kit;
window.Characters = {};
}

// A character pack: what the pet looks like, what it says, and how it reacts to files.
// The engine decides where the pet is and what it is doing; this file only decides how that looks.
// To add a character: copy this file, change the name and the last line, and add it to index.html.
{
const genie = {
  name: 'Genie',
  loves: ['bubbles', 'lamp'], ignores: ['books'],   // things in the playroom
  smoke: '#19a79a',   // trail in and out of the bottle
  puff: '#4cc4b6',    // little clouds

  lines: {
    hello: ['Oh, hello.'],
    back: ['You’re back!'],
    poke: ['Hm?', 'Boop.', 'Hey!', 'That tickles.'],
    woken: ['I’m up!'],
    petted: ['Mmm.', 'Left a bit…', 'Yes. That spot.'],
    lowBattery: ['Running on fumes…'],
    popped: ['…compressed.'],
    passed: ['Shipped it!', 'Wish granted.'], failed: ['We’ll get it next time.', 'That wish needs work.'],
  },

  // act = pose, secs = how long, fx = prop or effect, shower = characters that float up,
  // next = pose to go into afterwards, spit = throw the file back out.
  reactions: {
    audio:  { say: 'This one slaps.', act: 'dance', secs: 5, fx: 'phones' },
    image:  { say: 'I can taste the colors.', act: 'happy', secs: 5, fx: 'tint' },
    code:   { say: 'Crunchy. Is that a tab or spaces?', act: 'chew', secs: 4, fx: 'specs' },
    doc:    { say: 'Page 1 of 94…', act: 'yawn', secs: 2, next: 'sleep' },
    zip:    { say: 'Bigger than it looked…', act: 'wide', secs: 2.6, fx: 'puff' },
    sheet:  { say: 'Carry the two…', act: 'chew', secs: 3.5, shower: '1234567890+=%' },
    video:  { say: 'Shh. It’s starting.', act: 'wide', secs: 4 },
    app:    { say: 'Pleh. Not eating an app.', act: 'yuck', secs: 2, spit: true },
    folder: { say: 'Roomy in there.', act: 'wide', secs: 2.5 },
    odd:    { say: 'Huh. Never had one of those.', act: 'look', secs: 2.5 },
  },

  // kit.js explains s and has the shared parts.
  draw(c, s) {
    const m = Kit.mood(s), e = Kit.ellipse, { main, dark, lite } = Kit.colors(s, { main: '#19a79a', dark: '#0f7d74', lite: '#8fe3d4' });
    Kit.legs(c, s, dark);
    if (m.sit) c.translate(0, 3);

    // smoke curl
    const y = s.sway - (s.act === 'walk' ? s.dir * 5 : 0) + Math.sin(s.t * 2.2) * 4;
    c.fillStyle = main; c.beginPath(); c.moveTo(-12, -50);
    c.bezierCurveTo(-10, -66, 8 + y, -62, 2 + y, -76); c.bezierCurveTo(1 + y, -82, 10 + y, -86, 13 + y, -80);
    c.bezierCurveTo(20 + y, -68, 16, -60, 13, -49); c.fill();

    // body
    const g = c.createLinearGradient(-20, -56, 22, 0); g.addColorStop(0, main); g.addColorStop(1, dark);
    c.fillStyle = g; c.beginPath(); c.moveTo(-21, -6); c.bezierCurveTo(-35, -28, -24, -57, 0, -57);
    c.bezierCurveTo(24, -57, 35, -28, 21, -6); c.quadraticCurveTo(0, 1, -21, -6); c.fill();
    const f = s.dir * 4;
    c.fillStyle = lite; c.globalAlpha = .5; e(c, f * .7, -15, 14, 10); c.globalAlpha = 1;

    // arms with gold cuffs
    Kit.arms(c, s, 24, -28, () => { c.fillStyle = main; e(c, 0, 8, 5, 10); c.fillStyle = '#f3b73e'; c.fillRect(-5.5, 9, 11, 3.5); });
    Kit.eyes(c, s, { x: f, lid: main });
    Kit.cheeks(c, s, f * .6, -26);
    Kit.mouth(c, s, { x: f });
    Kit.props(c, s, { x: f });
  },
};

window.Characters.genie = genie;
}

// A small, gruff house gnome with a very tall hat.
{
const nisse = {
  name: 'Nisse',
  loves: ['books', 'chest'], ignores: ['trampoline'],   // things in the playroom
  smoke: '#c23b34', puff: '#f3ece2',

  lines: {
    hello: ['Hmph. Hello.'], back: ['Kept an eye on things.'],
    poke: ['Mind the beard.', 'What now?', 'Careful.', 'Hmph!'], woken: ['Wasn’t asleep.'],
    petted: ['…carry on.', 'Hm. Nice.', 'Tell no one.'], lowBattery: ['Needs more firewood…'], popped: ['Never again.'],
    passed: ['Hm. Good work.', 'Solid. I checked.'], failed: ['Seen worse.', 'Measure twice.'],
  },
  reactions: {
    audio:  { say: 'Now that’s a tune!', act: 'dance', secs: 5, fx: 'phones' },
    image:  { say: 'Put it on the wall.', act: 'happy', secs: 4 },
    code:   { say: 'Who wrote this? …Oh.', act: 'chew', secs: 4, fx: 'specs' },
    doc:    { say: 'Too many words.', act: 'yawn', secs: 2, next: 'sleep' },
    zip:    { say: 'Packed too much…', act: 'wide', secs: 2.6, fx: 'puff' },
    sheet:  { say: 'I’ll check the sums.', act: 'chew', secs: 4, fx: 'specs', shower: '1234567890+=%' },
    video:  { say: 'Tiny people in there!', act: 'wide', secs: 4 },
    app:    { say: 'Not in my house.', act: 'yuck', secs: 2, spit: true },
    folder: { say: 'Needs sweeping.', act: 'look', secs: 2.5 },
    odd:    { say: 'Not porridge, then.', act: 'yuck', secs: 2 },
  },

  draw(c, s) {
    const m = Kit.mood(s), e = Kit.ellipse, f = s.dir * 3;
    const k = Kit.colors(s, { hat: '#c93f37', hatDark: '#96282a', coat: '#476a8c', coatDark: '#2f4a66', beard: '#f5efe6', skin: '#f0bd98' });
    Kit.legs(c, s, '#4a3327', 9);
    if (m.sit) c.translate(0, 3);

    // coat and belt
    const g = c.createLinearGradient(-20, -40, 20, 0); g.addColorStop(0, k.coat); g.addColorStop(1, k.coatDark);
    c.fillStyle = g; c.beginPath(); c.moveTo(-24, -7); c.bezierCurveTo(-27, -24, -20, -42, 0, -42);
    c.bezierCurveTo(20, -42, 27, -24, 24, -7); c.quadraticCurveTo(0, 0, -24, -7); c.fill();
    c.fillStyle = '#4a3327'; c.fillRect(-24, -13, 48, 4.5);
    Kit.arms(c, s, 22, -28, () => { c.fillStyle = k.coat; e(c, 0, 6, 5.5, 9); c.fillStyle = k.hat; e(c, 0, 15, 5, 5); });

    // face, then a beard that swings a little
    c.fillStyle = k.skin; e(c, f, -37, 21, 13);
    const b = f - s.sway * .4 + Math.sin(s.t * 2) * .8;
    c.fillStyle = k.beard; c.beginPath(); c.moveTo(f - 21, -37); c.bezierCurveTo(f - 24, -20, b - 12, -8, b, -5);
    c.bezierCurveTo(b + 12, -8, f + 24, -20, f + 21, -37); c.quadraticCurveTo(f + 10, -28, f, -29); c.quadraticCurveTo(f - 10, -28, f - 21, -37); c.fill();
    Kit.mouth(c, s, { x: f, y: -19, ink: '#6b5648' });
    Kit.eyes(c, s, { x: f, y: -38, gap: 9, size: .78, lid: k.skin, ink: '#33261f' });
    Kit.cheeks(c, s, f, -31, 17);
    c.fillStyle = '#e39a78'; e(c, f * 1.6, -30, 6.5, 5.5);
    c.fillStyle = '#fff6'; e(c, f * 1.6 - 2, -32, 2, 1.5);

    // hat, with a tip that flops
    const y = s.sway * 1.2 + (s.act === 'walk' ? -s.dir * 6 : 0) + Math.sin(s.t * 1.8) * 2 + (m.sleep ? 12 : 0), top = m.sleep ? -78 : -89;
    c.fillStyle = k.hat; c.beginPath(); c.moveTo(-24, -45); c.bezierCurveTo(-18, -62, -7 + y * .4, -74, y, top);
    c.bezierCurveTo(7 + y * .6, -74, 20, -60, 24, -45); c.quadraticCurveTo(0, -54, -24, -45); c.fill();
    c.fillStyle = k.hatDark; c.globalAlpha = .55; c.beginPath(); c.moveTo(y, top); c.bezierCurveTo(7 + y * .6, -74, 20, -60, 24, -45);
    c.quadraticCurveTo(15, -50, 8, -50.5); c.bezierCurveTo(9, -64, 5 + y * .5, -76, y, top); c.fill(); c.globalAlpha = 1;
    c.strokeStyle = k.beard; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-23, -45.5); c.quadraticCurveTo(0, -54, 23, -45.5); c.stroke();
    Kit.props(c, s, { x: f, eyeY: -38, gap: 9, size: .85, headY: -38, head: 27 });
  },
};
window.Characters.nisse = nisse;
}

// A tiny planet with a ring, and a moon that circles it.
{
const orbit = {
  name: 'Orbit',
  loves: ['rocket', 'window'], ignores: ['duck'],   // things in the playroom
  smoke: '#4f6bd0', puff: '#c9d4ff',
  restless: true,   // the moon never stops, so it's drawn a little more often

  lines: {
    hello: ['Contact!'], back: ['Signal reacquired.'],
    poke: ['Impact detected.', 'Wobbling…', 'Beep?', 'New crater.'], woken: ['Systems on!'],
    petted: ['Warm front.', 'Stable orbit.', 'More sunlight, please.'], lowBattery: ['Solar panels dim…'], popped: ['Small bang.'],
    passed: ['We have liftoff!', 'Orbit achieved.'], failed: ['Launch scrubbed.', 'Recalculating…'],
  },
  reactions: {
    audio:  { say: 'Music of the spheres!', act: 'dance', secs: 5, fx: 'phones' },
    image:  { say: 'Is that a nebula?', act: 'happy', secs: 5, fx: 'tint' },
    code:   { say: 'Uploading to probe.', act: 'chew', secs: 4, fx: 'specs' },
    doc:    { say: 'Light years of text…', act: 'yawn', secs: 2, next: 'sleep' },
    zip:    { say: 'Gravity rising…', act: 'wide', secs: 2.6, fx: 'puff' },
    sheet:  { say: 'Plotting a course.', act: 'chew', secs: 3.5, shower: '0123456789°.' },
    video:  { say: 'Receiving footage.', act: 'wide', secs: 4 },
    app:    { say: 'Docking refused.', act: 'yuck', secs: 2, spit: true },
    folder: { say: 'Mostly empty space.', act: 'wide', secs: 2.5 },
    odd:    { say: 'Unidentified object.', act: 'look', secs: 2.5 },
  },

  draw(c, s) {
    const m = Kit.mood(s), e = Kit.ellipse, f = s.dir * 4;
    const k = Kit.colors(s, { main: '#5b7be0', dark: '#33479c', lite: '#a8bcff', ring: '#f2c14e', moon: '#e6e2d8' });
    Kit.legs(c, s, k.dark);
    if (m.sit) c.translate(0, 3);
    const cy = -35, tilt = -.22 - s.sway * .02 + Math.sin(s.t * 1.7) * .05, q = s.t * (m.sleep ? .5 : s.act === 'dance' ? 5 : 1.3) - 1;
    const moon = () => {
      c.save(); c.translate(0, cy); c.rotate(-.75); c.fillStyle = k.moon; const x = Math.cos(q) * 41, y = Math.sin(q) * 13, r = 5.5 + Math.sin(q);
      e(c, x, y, r, r); c.fillStyle = '#0002'; e(c, x + 1.5, y + 1, 1.6, 1.6); c.restore();
    };
    const ring = (from, to) => { c.save(); c.translate(0, cy + 7); c.rotate(tilt); c.strokeStyle = k.ring; c.lineWidth = 5; c.lineCap = 'butt';
      c.beginPath(); c.ellipse(0, 0, 38, 10, 0, from, to); c.stroke(); c.restore(); };

    if (Math.sin(q) < 0) moon();
    ring(Math.PI, Math.PI * 2);
    Kit.arms(c, s, 24, -26, () => { c.fillStyle = k.main; e(c, 0, 8, 4.5, 9); });
    c.save(); c.beginPath(); c.arc(0, cy, 28, 0, 7); c.clip();
    c.fillStyle = k.main; c.fillRect(-30, -66, 60, 62);
    c.fillStyle = k.dark; c.globalAlpha = .45; c.beginPath(); c.arc(0, cy, 40, 0, 7); c.arc(-9, cy - 9, 31, 7, 0, true); c.fill('evenodd');
    c.fillStyle = k.lite; c.globalAlpha = .5; e(c, -12, -55, 8, 4, -.5); e(c, 15, -52, 4, 2.5, .5); e(c, -22, -40, 2.5, 3.5);
    c.restore();
    ring(0, Math.PI);
    Kit.eyes(c, s, { x: f, y: -43, lid: k.main, ink: '#1a2350' });
    Kit.cheeks(c, s, f * .6, -35, 19);
    Kit.mouth(c, s, { x: f, y: -32, ink: '#1a2350' });
    Kit.props(c, s, { x: f, eyeY: -43, headY: -40, head: 30 });
    if (Math.sin(q) >= 0) moon();
  },
};
window.Characters.orbit = orbit;
}

// A baby dragon with small wings and a flame on its tail.
{
const ember = {
  name: 'Ember',
  loves: ['ball', 'trampoline'], ignores: ['books'],   // things in the playroom
  smoke: '#ee7a35', puff: '#ffd08a',

  lines: {
    hello: ['Rawr! …Hi.'], back: ['You came back!'],
    poke: ['Rawr!', 'Hehe!', 'Again!', 'I bite. Maybe.'], woken: ['Huh? Fire?'],
    petted: ['Prrrr…', 'Behind the horns!', 'Hehehe.'], lowBattery: ['Flame’s going out…'], popped: ['*hic*'],
    passed: ['RAWR! It worked!', 'Victory flame!'], failed: ['Aw. Try again?', 'I didn’t burn it!'],
  },
  reactions: {
    audio:  { say: 'Stomp stomp stomp!', act: 'dance', secs: 5, fx: 'phones' },
    image:  { say: 'Ooh, shiny!', act: 'happy', secs: 5, fx: 'tint' },
    code:   { say: 'Spicy brackets!', act: 'chew', secs: 4, fx: 'specs' },
    doc:    { say: 'Story time? Zzz…', act: 'yawn', secs: 2, next: 'sleep' },
    zip:    { say: 'Too… many… snacks…', act: 'wide', secs: 2.6, fx: 'puff' },
    sheet:  { say: 'Counting my hoard!', act: 'happy', secs: 4, shower: '$1234567890' },
    video:  { say: 'Is there a dragon in it?', act: 'wide', secs: 4 },
    app:    { say: 'Blegh! Too chewy.', act: 'yuck', secs: 2, spit: true },
    folder: { say: 'A cave!', act: 'wide', secs: 2.5 },
    odd:    { say: 'Can I burn it?', act: 'look', secs: 2.5 },
  },

  draw(c, s) {
    const m = Kit.mood(s), e = Kit.ellipse, f = s.dir * 4, d = s.dir || 1, t = s.t;
    const k = Kit.colors(s, { main: '#e9743a', dark: '#b8452a', belly: '#ffdf9f', horn: '#f7ecd2', wing: '#f6a04a' });

    // tail behind, flame at the tip
    const w = Math.sin(t * (m.joy ? 9 : 2.4)) * 4 - s.sway * .3, tx = -d * 37, ty = -24 + w;
    c.strokeStyle = k.dark; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(-d * 12, -9); c.quadraticCurveTo(-d * 38, -2, tx, ty + 4); c.stroke();
    const fl = (s.low ? .5 : 1) * (m.sleep ? .6 : 1) * (1 + Math.sin(t * 13) * .12);
    for (const [r, col] of [[1, '#ffb02e'], [.55, '#fff0b0']]) {
      c.fillStyle = col; c.beginPath(); c.moveTo(tx, ty - 19 * fl * r); c.bezierCurveTo(tx + 10 * r, ty - 6, tx + 7 * r, ty + 4, tx, ty + 4);
      c.bezierCurveTo(tx - 7 * r, ty + 4, tx - 10 * r, ty - 6, tx, ty - 19 * fl * r); c.fill();
    }

    // wings: folded, or flapping in the air
    const flap = s.air ? Math.sin(t * 26) * .6 - .3 : m.joy ? Math.sin(t * 12) * .25 - .1 : .35;
    for (const i of [-1, 1]) {
      c.save(); c.translate(i * 17, -34); c.scale(i, 1); c.rotate(flap); c.fillStyle = k.wing;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(10, -20, 25, -17); c.quadraticCurveTo(20, -9, 22, -3); c.quadraticCurveTo(14, -4, 12, 3); c.quadraticCurveTo(6, 1, 0, 6); c.fill(); c.restore();
    }
    Kit.legs(c, s, k.dark, 11);
    if (m.sit) c.translate(0, 3);

    // horns, body, belly
    c.fillStyle = k.horn;
    for (const i of [-1, 1]) { c.beginPath(); c.moveTo(i * 7, -57); c.quadraticCurveTo(i * 11, -72, i * 21, -75); c.quadraticCurveTo(i * 22, -62, i * 18, -51); c.fill(); }
    const g = c.createLinearGradient(-20, -60, 20, 0); g.addColorStop(0, k.main); g.addColorStop(1, k.dark);
    c.fillStyle = g; c.beginPath(); c.moveTo(-20, -5); c.bezierCurveTo(-27, -16, -20, -25, -25, -34); c.bezierCurveTo(-31, -52, -16, -62, 0, -62);
    c.bezierCurveTo(16, -62, 31, -52, 25, -34); c.bezierCurveTo(20, -25, 27, -16, 20, -5); c.quadraticCurveTo(0, 1, -20, -5); c.fill();
    c.fillStyle = k.belly; e(c, f * .6, -12, 13, 9.5);
    c.strokeStyle = k.wing; c.lineWidth = 1.6; for (const y of [-15, -10]) { c.beginPath(); c.moveTo(f * .6 - 8, y); c.quadraticCurveTo(f * .6, y + 2, f * .6 + 8, y); c.stroke(); }
    c.fillStyle = k.dark; c.beginPath(); c.moveTo(-5, -61); c.lineTo(0, -70); c.lineTo(5, -61); c.fill();
    Kit.arms(c, s, 21, -23, () => { c.fillStyle = k.main; e(c, 0, 6, 4.5, 8); });

    // muzzle and face
    Kit.eyes(c, s, { x: f, y: -45, gap: 11, lid: k.main, ink: '#43180f' });
    c.fillStyle = k.belly; e(c, f * 1.4, -31, 13, 8);
    c.fillStyle = k.dark; e(c, f * 1.4 - 4, -35, 1.5, 1.2); e(c, f * 1.4 + 4, -35, 1.5, 1.2);
    Kit.cheeks(c, s, f * .6, -35, 21);
    Kit.mouth(c, s, { x: f * 1.4, y: -28, ink: '#43180f' });
    Kit.props(c, s, { x: f, eyeY: -45, gap: 11, headY: -43, head: 30 });
  },
};
window.Characters.ember = ember;
}

// The pet's behaviour: movement, physics, moods and file reactions.
// Swift calls the functions on window.Pet; this file answers through tell().
// All coordinates are points from the top left of the main screen, the same as macOS window bounds.
// Screens above or to the left of it have negative ones.
{
const $ = s => document.querySelector(s), cv = $('#cv'), c = cv.getContext('2d'), say = $('#say');
// The playroom has no Swift around it, so it listens by setting window.PetHost.
const tell = (type, value) => window.PetHost ? window.PetHost({ type, value }) : window.webkit?.messageHandlers?.pet?.postMessage({ type, value });
const R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const pick = list => list[R() * list.length | 0], now = () => performance.now() / 1000;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const G = 1900, CHILL = 0, BOUNCE = 2;
const S = { energy: 1, size: 1.1, smooth: false };   // smooth: for the playroom, which is watched up close and isn't open all day
let who = window.Characters.genie, whoId = 'genie';
// The Mac around the pet, sent over by Swift. windows are front to back: {id,x,y,w,h}
// screens are the ones it may use: {id,x,y,w,h,menu,dock}, where menu is the menu bar's height
const World = { screens: [{ id: 0, x: 0, y: 0, w: innerWidth, h: innerHeight, menu: 34, dock: null }], bottle: { screen: 0, x: innerWidth - 200 }, windows: [] };
const M = { x: 0, y: 0, t: 0, btn: false };
const P = { mode: 'home', x: 300, y: 300, vx: 0, vy: 0, dir: 1, on: null, last: null, act: 'idle', t: 0, e: 0, rot: 0, vr: 0,
  lean: 0, sq: 0, vs: 0, walk: 0, goal: 0, blink: 2, fx: null, fxT: 0, puff: 0, love: 0, to: null, landed: null, next: null, meal: null, shower: null, hard: false,
  free: false, dest: null, leap: null, stay: null };   // free: on its way to a chosen spot, so walls don't apply. leap: hop there after this walk
let parts = [], low = false, near = false, grab = null, wants = false, sayT = 0;

/* ---------- screens ---------- */
const screenAt = (x, y) => World.screens.find(s => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
const nearest = (x, y) => {
  const far = s => Math.hypot(x - clamp(x, s.x, s.x + s.w), y - clamp(y, s.y, s.y + s.h));
  return World.screens.reduce((a, b) => far(b) < far(a) ? b : a);
};
const on = (x, y) => screenAt(x, y) || nearest(x, y);
const here = () => on(P.x, P.y - 32 * S.size);
const cellar = () => World.screens.find(s => s.id === World.bottle.screen) || World.screens[0];   // where the bottle is
const wanted = () => P.mode === 'pour' || P.mode === 'sip' ? cellar() : P.mode === 'held' ? on(M.x, M.y) : here();
// macOS shows a window on one screen at a time, so Swift moves ours to whichever screen the pet is on.
// Until it has, nothing is drawn, or the pet would flash up in the wrong place.
let shown = null, asked = null;
const checkScreen = () => {
  const id = wanted().id;
  if (id !== shown && id !== asked) { asked = id; tell('screen', id); }
  (document.getElementById('pet') || document.body).style.visibility = id === shown ? '' : 'hidden';
};

// The canvas is a small tile that follows the pet, because redrawing the whole screen every frame
// wastes battery. It only grows to full size for the trip in and out of the bottle.
const view = { x: 0, y: 0, w: 0, h: 0, d: 0 };
const frameView = () => {
  const full = P.mode === 'pour' || P.mode === 'sip', d = Math.min(devicePixelRatio || 1, 2);
  const sc = wanted(), w = full ? sc.w : Math.round(Math.max(540, 340 * S.size)), h = full ? sc.h : Math.round(Math.max(420, 300 * S.size));
  if (w !== view.w || h !== view.h || d !== view.d) {
    Object.assign(view, { w, h, d }); cv.width = w * d; cv.height = h * d; cv.style.width = w + 'px'; cv.style.height = h + 'px';
  }
  view.x = full ? sc.x : Math.round(P.x - w / 2); view.y = full ? sc.y : Math.round(P.y - h * .76);
  cv.style.transform = `translate3d(${view.x - sc.x}px,${view.y - sc.y}px,0)`;
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.translate(-view.x, -view.y);
};

/* ---------- small helpers ---------- */
const talk = (text, secs = 2.2, always = false) => { if (S.energy === CHILL && text.length > 12 && !always) return; say.textContent = text; say.classList.add('on'); sayT = secs; };
const hush = () => { say.classList.remove('on'); sayT = 0; };
const act = (a, secs) => { P.act = a; P.t = secs; };
// Letters and hearts are their own elements, which the system moves smoothly by itself. The canvas can
// then stay at a low frame rate, such as while the pet sleeps.
const float = (ch, n = 1, col = '#fff') => {
  const s = wanted(), layer = getComputedStyle(cv).zIndex;
  for (let i = 0; i < n; i++) {
    const x = P.x - s.x + (R() - .5) * 44 * S.size, y = P.y - s.y - 55 * S.size, dx = (R() - .5) * 98, dy = -56 - R() * 84;
    if (window.PetFloat) { window.PetFloat({ ch, col, x, y, dx, dy }); continue; }   // on other people's websites the page shows them
    const e = document.createElement('div');
    e.className = 'float'; e.textContent = ch; e.setAttribute('aria-hidden', 'true');
    e.style.cssText = `position:fixed;left:0;top:0;z-index:${layer};pointer-events:none;font:700 20px/24px system-ui;color:${col};-webkit-text-stroke:3px #3b2230;paint-order:stroke fill`;
    cv.after(e);
    const at = (x, y) => `translate(${x}px,${y}px) translate(-50%,-80%)`;
    e.animate([{ transform: at(x, y), opacity: 1 }, { transform: at(x + dx * .286, y + dy * .286), opacity: 1, offset: .286 }, { transform: at(x + dx, y + dy), opacity: 0 }], { duration: 1400, fill: 'forwards' }).onfinish = () => e.remove();
  }
};
const clouds = n => { for (let i = 0; i < n; i++) parts.push({ x: P.x, y: P.y - 28 * S.size, vx: (R() - .5) * 260, vy: (R() - .5) * 200, l: .7, r: 4 + R() * 8, col: who.puff }); };
const middle = () => ({ x: P.x, y: P.y - 32 * S.size });
const out = () => P.mode === 'ground' || P.mode === 'air';

/* ---------- things to stand on: 'floor:1' or 'dock:1' for screen 1, or a window id ---------- */
const rect = s => {
  if (typeof s === 'string') {
    const [kind, id] = s.split(':'), sc = World.screens.find(o => o.id === +id);
    if (!sc) return;
    if (kind === 'floor') return { left: sc.x, right: sc.x + sc.w, top: sc.y + sc.h - 2 };
    return sc.dock ? { left: sc.dock.x, right: sc.dock.x + sc.dock.w, top: sc.dock.y } : undefined;
  }
  const w = World.windows.find(w => w.id === s);
  return w && { left: w.x, right: w.x + w.w, top: w.y };
};
const surfaces = (screens = World.screens) => [...screens.flatMap(s => s.dock ? ['floor:' + s.id, 'dock:' + s.id] : ['floor:' + s.id]), ...World.windows.map(w => w.id)];
// Can it stand on s at x? Not if the edge is off screen, up against the menu bar, or behind another window.
const solid = (s, x) => {
  const r = rect(s);
  if (!r || x < r.left + 4 || x > r.right - 4) return false;
  if (typeof s === 'string') return true;
  const sc = screenAt(x, r.top);
  if (!sc || r.top > sc.y + sc.h - 20 || r.top < sc.y + sc.menu + 72 * S.size) return false;
  for (const o of World.windows) {
    if (o.id === s) return true;
    if (x > o.x && x < o.x + o.w && r.top > o.y + 2 && r.top < o.y + o.h) return false;
  }
  return true;
};
const stand = s => { P.mode = 'ground'; P.on = s; P.last = rect(s); P.y = P.last.top; P.vx = P.vy = P.rot = P.vr = 0; P.free = false; };
const fall = (vx, vy) => { P.mode = 'air'; P.on = null; P.vx = vx; P.vy = vy; P.free = false; };
const hop = (s, x) => {
  const top = rect(s).top, rise = Math.max(0, P.y - top) + 46 + Math.min(140, Math.abs(x - P.x) * .12), vy = -Math.sqrt(2 * G * rise), down = Math.sqrt(2 * (top - (P.y - rise)) / G);
  P.dir = x > P.x ? 1 : -1; fall((x - P.x) / (-vy / G + down), vy); P.sq = -.25; P.free = true; P.dest = s;
};

/* ---------- bottle ---------- */
// Which way the room is: to the left, unless the bottle is over on the left itself. 1 is left, and -1 is right.
const roomy = () => World.bottle.x < cellar().x + cellar().w * .4 ? -1 : 1;
const besideBottle = () => {
  const s = cellar();
  return { x: clamp(World.bottle.x - roomy() * Math.min(s.w * .25, 330), s.x + 50, s.x + s.w - 60), y: s.y + Math.min(s.h * .4, 340) };
};
const comeOut = line => {
  if (P.mode !== 'home') return;
  P.to = besideBottle();
  P.mode = 'pour'; P.e = 0; P.dir = -roomy(); P.act = 'idle';
  P.landed = () => talk(pick(who.lines[line] || who.lines.hello));
  wake();
};
const goHome = () => {
  if (!out() && P.mode !== 'held') return;
  // From another screen it vanishes in a puff of smoke first, since it can't be drawn on two at once.
  const away = wanted() !== cellar();
  if (away) clouds(26);
  P.to = { x: P.x, y: P.y }; P.mode = away ? 'poof' : 'sip'; P.e = 1; P.fx = P.next = P.shower = null; P.act = 'idle'; grab = null; near = false; hush();
};
const path = u => {
  const q = P.to, a = 1 - u, d = roomy(), mx = World.bottle.x, my = World.bottle.y ?? cellar().y + cellar().menu * .4;
  return { x: a * a * a * mx + 3 * a * a * u * (mx + 10 * d) + 3 * a * u * u * (q.x + 90 * d) + u * u * u * q.x,
           y: a * a * a * my + 3 * a * a * u * (my + 70) + 3 * a * u * u * (q.y - 150) + u * u * u * q.y };
};
const overBottle = (x, y) => on(x, y) === cellar() && Math.abs(x - World.bottle.x) < 44 && (World.bottle.y == null ? y < cellar().y + cellar().menu + 26 : Math.abs(y - World.bottle.y) < 70);

/* ---------- what to do next ---------- */
// Sets off for a screen that touches this one: walks to where they meet, then hops over.
const travel = () => {
  const a = here(), touch = (p, q) => Math.abs(p - q) < 3, ways = [];
  for (const s of World.screens) {
    if (s === a) continue;
    const left = Math.max(a.x, s.x), right = Math.min(a.x + a.w, s.x + s.w), shared = Math.min(a.y + a.h, s.y + s.h) - Math.max(a.y, s.y);
    if (right - left > 160 && (touch(a.y + a.h, s.y) || touch(s.y + s.h, a.y))) { const x = clamp(P.x, left + 60, right - 60); ways.push({ s, from: x, to: x }); }
    else if (shared > 160 && touch(a.x + a.w, s.x)) ways.push({ s, from: a.x + a.w - 40, to: s.x + 80 });
    else if (shared > 160 && touch(s.x + s.w, a.x)) ways.push({ s, from: a.x + 40, to: s.x + s.w - 80 });
  }
  if (!ways.length) return false;
  const w = pick(ways), b = rect(P.on);
  if (w.from < b.left + 20 || w.from > b.right - 20) { hop('floor:' + a.id, clamp(P.x + Math.sign(w.from - P.x) * 200, a.x + 40, a.x + a.w - 40)); return true; }
  P.leap = { s: 'floor:' + w.s.id, x: w.to }; P.goal = w.from; act('walk', 60);
  return true;
};
// Asked to stay: it keeps to one spot, kept as how far along (dx) something (s) it is, so it rides along when that moves. With no s yet,
// it's wherever it is now. If something moves it, it comes back, and if what it was on is gone, it waits where it ended up.
const stayPut = () => {
  const q = P.stay, r = R(); if (q.s == null) { q.s = P.on; q.dx = P.x - rect(P.on).left; }
  const b = rect(q.s); if (b) {
    const sc = on(clamp(P.x, b.left, b.right), b.top - 1), x = clamp(b.left + (q.dx ?? Math.min((b.right - b.left) / 2, 130)), Math.max(b.left + 6, sc.x + 24), Math.min(b.right - 6, sc.x + sc.w - 24));
    if ((P.on !== q.s || Math.abs(P.x - x) > 12) && solid(q.s, x)) { if (P.on !== q.s) return hop(q.s, x); P.goal = x; P.hurry = true; return act('walk', 12); }
  }
  if (r < .5) return act('sit', 5 + R() * 7);
  if (r < .75) return act('look', 2 + R() * 3);
  act(r < .88 ? 'idle' : 'sleep', r < .88 ? 4 : 9);
};
const decide = () => {
  const r = R(), sc = here(); P.leap = null; P.hurry = false;
  if (P.busy) return act('look', .4);   // the playroom has something planned, and gives the next step
  if (P.stay && !World.dark) return stayPut();
  // Furniture in the playroom can suggest something, such as sleeping on the bed. dark: the lights are out.
  const likes = World.windows.find(w => w.id === P.on)?.likes;
  if (World.dark) return act('sleep', 12);
  if (likes && R() < .55) return act(likes, likes === 'sleep' ? 12 : 6);
  if (calm || low || S.energy === CHILL) {
    if (r < .55) return act('sit', 6 + R() * 8);
    if (r < .75) return act('sleep', 12);
    if (calm || r < .9) return act('idle', 4);
  }
  if (World.screens.length > 1 && R() < (S.energy === BOUNCE ? .3 : .18) && travel()) return;
  if (r < .42) {
    const b = rect(P.on);
    P.goal = clamp(P.x + (R() - .5) * 460, Math.max(b.left, sc.x) + 20, Math.min(b.right, sc.x + sc.w) - 20);
    return act('walk', 8);
  }
  if (r < (S.energy === BOUNCE ? .8 : .58)) {
    const others = surfaces([sc]).filter(s => s !== P.on);
    for (let i = 0; i < 10 && others.length; i++) {
      const s = pick(others), b = rect(s), x = lerp(Math.max(b.left, sc.x + 20) + 24, Math.min(b.right, sc.x + sc.w - 20) - 24, R());
      if (x > sc.x + 30 && x < sc.x + sc.w - 30 && b.top > sc.y && b.top < sc.y + sc.h && solid(s, x)) return hop(s, x);
    }
    return act('idle', 1);
  }
  if (r < .78) return act('sit', 4 + R() * 5);
  if (r < .92) return act('look', 2 + R() * 2);
  act('sleep', 9);
};

/* ---------- files: only the name is ever used ---------- */
const kinds = { audio: 'mp3 wav m4a flac aac ogg aiff', image: 'png jpg jpeg gif webp svg heic psd tiff', code: 'js ts jsx tsx py php sh html css json yml yaml swift rb go rs java c h cpp sql',
  doc: 'pdf doc docx txt md pages rtf', zip: 'zip rar gz tar tgz 7z', sheet: 'csv xlsx xls numbers tsv', video: 'mp4 mov mkv webm m4v', app: 'app dmg pkg exe msi' };
const kindOf = (name, isFolder) => {
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  return Object.keys(kinds).find(k => kinds[k].split(' ').includes(ext)) || (isFolder ? 'folder' : 'odd');
};
const react = kind => {
  const r = who.reactions[kind] || who.reactions.odd;
  act(r.act, r.secs); P.next = r.next || null; P.shower = r.shower || null;
  if (r.fx) { P.fx = r.fx; P.fxT = r.secs; }
  if (P.note) talk(P.note, 3, true); else if (r.say) talk(r.say);
  if (r.spit && !P.note) parts.push({ x: P.x + P.dir * 16, y: P.y - 28 * S.size, vx: P.dir * 300, vy: -260, l: .8, file: true, g: 900 });
};

/* ---------- news from the pet command ---------- */
let news = null;   // waits here if the pet is in the air or has its mouth full
const tellNews = () => {
  const passed = news; news = null;
  P.fx = P.next = P.shower = null; P.love = 0;
  act(passed ? 'cheer' : 'sad', passed ? 2.6 : 3.2);
  talk(pick(passed ? who.lines.passed : who.lines.failed), 3, true);
  if (passed) for (const ch of ['✦', '•', '✦', '•', '✦']) float(ch, 1, '#ffe08a');
};

/* ---------- characters ---------- */
const become = id => {
  if (id === whoId || !window.Characters[id]) return;
  who = window.Characters[id]; whoId = id;
  if (P.mode === 'home') return;
  P.fx = P.next = P.shower = null; P.puff = 0; P.sq = .45; clouds(26);
  if (P.mode === 'ground') { act('wide', 1.4); talk(pick(who.lines.hello)); }
};
// Small pictures for the menu, drawn by the characters themselves.
const portrait = ch => {
  const k = document.createElement('canvas'); k.width = k.height = 84;
  const g = k.getContext('2d'); g.translate(42, 80); g.scale(.86, .86);
  ch.draw(g, { act: 'idle', air: false, t: 0, dir: 0, walk: 0, sway: 0, lookX: 0, lookY: 0, near: false, low: false, blink: false, fx: null });
  return k.toDataURL('image/png');
};

/* ---------- mouse ---------- */
const hit = (x, y) => {
  if (!out()) return false;
  const m = middle(), dx = (x - m.x) / (32 * S.size), dy = (y - m.y) / (38 * S.size);
  return dx * dx + dy * dy < 1;
};
const closeTo = (x, y, d) => { const m = middle(); return out() && Math.hypot(x - m.x, y - m.y) < d * Math.max(1, S.size); };
// Swift lets clicks through to other apps unless this says the pet wants them. While a button is
// held the area is wider, so a dragged file is noticed as it comes close.
let sent = { x: -999, y: -999 }, resting = false;
const updateWants = () => {
  const m = middle();   // Swift watches the mouse closely only when it is near the pet
  if (Math.hypot(m.x - sent.x, m.y - sent.y) > 20) { sent = m; tell('position', [m.x, m.y]); }
  const r = P.mode === 'ground' && (P.act === 'sleep' || P.act === 'sit');
  if (r !== resting) { resting = r; tell('resting', r); }
  const w = !!grab || hit(M.x, M.y) || (M.btn && closeTo(M.x, M.y, 120));
  if (w !== wants) { wants = w; tell('wantsMouse', w); }
};
const stroke = d => {
  if (M.btn || P.mode !== 'ground' || !hit(M.x, M.y)) return;
  P.love += d;
  if (P.love > 260) { P.love = 0; if (P.act !== 'happy') talk(pick(who.lines.petted)); act('happy', 2); P.next = null; float('♥', 2); }
};

/* ---------- what Swift can call ---------- */
window.Pet = {
  setup(o) { Object.assign(S, o); if (o.character) become(o.character); },
  world(o) {
    if (JSON.stringify(o.screens) !== JSON.stringify(World.screens)) asked = null;   // ask again, now they have changed
    Object.assign(World, o);
    if (P.mode === 'ground') { const r = rect(P.on); if (!r || r.left !== P.last.left || r.top !== P.last.top) nudge(); }
  },
  // Swift has moved the window to this screen.
  view(id) { shown = id; asked = null; nudge(); },
  mouse(x, y, btn) {
    const d = Math.hypot(x - M.x, y - M.y); M.x = x; M.y = y; M.btn = btn; M.t = now();
    if (grab) {
      if (!grab.moved && Math.hypot(x - grab.x, y - grab.y) > 6) { grab.moved = true; if (P.stay) P.stay = {}; P.mode = 'held'; P.on = null; P.fx = P.next = P.shower = null; hush(); }
      grab.h.push([now(), x, y]); if (grab.h.length > 6) grab.h.shift();
      if (!btn) Pet.up(x, y);
    } else stroke(d);
    if (grab || hit(x, y)) nudge();
    updateWants();
  },
  down(x, y) { if (hit(x, y)) grab = { x, y, moved: false, h: [[now(), x, y]] }; nudge(); updateWants(); },
  up(x, y) {
    if (!grab) return;
    const g = grab; grab = null;
    if (!g.moved) {
      if (P.mode === 'ground') { const asleep = P.act === 'sleep'; P.sq = .35; P.next = null; act(asleep ? 'wide' : 'look', 1.6); talk(pick(asleep ? who.lines.woken : who.lines.poke), 1.4); }
    } else if (overBottle(x, y)) goHome();
    else {
      const a = g.h[0], b = g.h.at(-1), dt = now() - a[0] < .25 ? Math.max(.016, b[0] - a[0]) : 1e9;
      const vx = clamp((b[1] - a[1]) / dt, -2400, 2400), vy = clamp((b[2] - a[2]) / dt, -2400, 2400);
      fall(vx, vy); P.vr = vx / 160; act('wide', 9);
    }
    updateWants();
  },
  fileNear(on) { near = on && out(); nudge(); },
  // Holds a file up while the person picks where it should go. feed() always follows.
  hold() { near = false; if (!out()) return; nudge(); act('hold', 3600); P.fx = P.next = P.shower = null; hush(); },
  say(text) { if (!out()) return; nudge(); if (P.mode === 'ground') act('look', 2); talk(text, 2.6, true); },
  feed(name, isFolder, note) { near = false; if (!out()) return; nudge(); P.note = note || null; P.meal = kindOf(name, isFolder); act('eat', .9); P.fx = P.next = P.shower = null; hush(); },
  news(passed) { news = passed; nudge(); },
  // Used by the playroom. Comes to a spot: walks if it's on the same surface, otherwise hops.
  come(x, y) {
    if (P.mode !== 'ground' || P.act === 'eat' || P.act === 'hold') return false;
    let s = null, best = 1e9;
    for (const o of surfaces()) { const b = rect(o); if (solid(o, x) && b.top >= y - 30 && b.top < best) { s = o; best = b.top; } }
    if (s === null) return false;
    P.next = P.fx = P.shower = P.leap = null; nudge();
    if (s === P.on) { P.goal = x; P.hurry = true; act('walk', 12); } else hop(s, x);
    return true;
  },
  // true to stay right here, a window's id to go to that and stay, or false to wander again.
  stay(v) {
    P.stay = v === false || v == null ? null : v === true ? {} : { s: v }; nudge(); if (P.mode !== 'ground' || P.busy || P.act === 'eat' || P.act === 'hold') return;
    P.next = P.leap = null; if (P.stay) stayPut(); else act('look', .8);
  },
  // The playroom's planner: takes over from wandering, one step at a time.
  busy(yes) { P.busy = yes; if (!yes) P.carry = false; },
  carry(toy) { P.carry = toy || null; nudge(); },
  notice(x, mark) { if (P.mode !== 'ground') return; nudge(); P.next = null; P.dir = x > P.x ? 1 : -1; act('look', .9); float(mark, 1, '#ffe08a'); },
  tap(x) { if (P.mode !== 'ground') return; nudge(); P.next = null; P.dir = x > P.x ? 1 : -1; P.sq = .3; act('cheer', .45); },
  read(secs) { if (P.mode !== 'ground') return; nudge(); P.next = null; act('chew', secs); P.fx = 'specs'; P.fxT = secs; },
  toss(vx, vy) { if (P.mode !== 'ground') return; nudge(); hush(); P.next = P.fx = P.shower = null; act('wide', 9); fall(vx, vy); },
  mood(a, secs) { if (P.mode !== 'ground' || P.act === 'eat') return; nudge(); P.next = null; act(a, secs); },
  // Petting by touch, where there's no pointer to rub with.
  cuddle() { if (P.mode !== 'ground') return; nudge(); if (P.act !== 'happy') talk(pick(who.lines.petted)); act('happy', 1.6); P.next = null; float('♥', 1); },
  holding: () => !!grab,
  letGo() { grab = null; updateWants(); },
  battery(isLow) { if (isLow && !low && P.mode === 'ground') { act('yawn', 2); talk(pick(who.lines.lowBattery)); } low = isLow; },
  comeOut, goHome,
  // Characters made with AI. Swift adds them after the page loads, then asks for the list.
  add(id, raw) { window.Characters[id] = window.Custom.tidy(raw); },
  remove(id) { delete window.Characters[id]; },
  list() { tell('characters', Object.entries(window.Characters).map(([id, ch]) => ({ id, name: ch.name, picture: portrait(ch) }))); },
  state: () => ({ who: whoId, mode: P.mode, act: P.act, x: P.x, y: P.y, on: P.on, fx: P.fx, wants, near, screen: wanted().id, shown, size: S.size, goal: P.goal, stay: !!P.stay }),
};

/* ---------- physics and timers ---------- */
const land = (s, v) => {
  const spring = typeof s === 'string' ? null : World.windows.find(w => w.id === s && w.bounce);
  if (spring && P.act !== 'eat' && P.act !== 'hold' && (P.boings = (P.boings || 0) + 1) < 7) {   // a trampoline: up again, back towards the middle
    P.y = spring.y; P.free = false; P.landed = null; P.vr = P.rot = 0; P.vy = -Math.sqrt(2 * G * (110 + R() * 130) * S.size); P.vx = (spring.x + spring.w / 2 - P.x) / (2 * -P.vy / G); P.sq = .38; act('wide', 9); tell('boing');
    return;
  }
  P.boings = 0;
  const spun = Math.abs(P.vr) > 2;
  if (v > 620 && !P.free) { P.y = rect(s).top; P.vy = -v * .38; P.vx *= .65; P.vr *= .5; P.sq = .3; return; }
  stand(s); P.sq = Math.min(.4, v / 1500);
  if (P.act !== 'eat' && P.act !== 'hold') { if (spun || P.hard) act('dizzy', 2.2); else act('idle', .5 + R()); }
  P.hard = false;
  if (P.landed) { P.landed(); P.landed = null; }
};
const step = dt => {
  if (dt > .05) P.sq = P.vs = 0;   // too coarse for the spring, and only happens when it is at rest
  P.vs += (-P.sq * 260 - P.vs * 16) * dt; P.sq += P.vs * dt;
  if ((P.blink -= dt) < -.13) P.blink = 1.5 + R() * 4;
  P.love = Math.max(0, P.love - dt * 90);
  if (P.fxT > 0 && (P.fxT -= dt) <= 0) { if (P.fx === 'puff') { clouds(22); P.sq = .4; talk(pick(who.lines.popped)); } P.fx = null; }
  P.puff = lerp(P.puff, P.fx === 'puff' ? .75 : 0, Math.min(1, dt * 4));
  if (sayT > 0 && (sayT -= dt) <= 0) hush();

  if (P.mode === 'pour') { P.e += dt / (calm ? .2 : 1.25); if (P.e >= 1) { P.x = P.to.x; P.y = P.to.y; clouds(10); fall(0, 0); act('wide', 9); } return; }
  if (P.mode === 'sip') { P.e -= dt / (calm ? .2 : 1); if (P.e <= 0) { P.mode = 'home'; parts = []; tell('home', true); } return; }
  if (P.mode === 'poof') { P.e -= dt / .35; if (P.e <= 0) { P.to = besideBottle(); P.x = P.to.x; P.y = P.to.y; P.mode = 'sip'; P.e = 1; parts = []; clouds(16); } return; }
  if (P.mode === 'held') {
    const px = P.x, s = on(M.x, M.y); P.x = clamp(M.x, s.x + 10, s.x + s.w - 10); P.y = clamp(M.y + 58 * S.size, s.y + 60, s.y + s.h + 30);
    P.vr += (-(P.x - px) * .35 - P.rot * 90 - P.vr * 7) * dt; P.rot = clamp(P.rot + P.vr * dt + (P.x - px) * .006, -1, 1); return;
  }
  if (P.mode === 'air') {
    const x0 = P.x, y0 = P.y, k = S.size; P.vy += G * dt; P.x += P.vx * dt; P.y += P.vy * dt; P.rot += P.vr * dt;
    if (Math.abs(P.vr) > 9) P.hard = true;
    if (!P.free) {
      // It passes through an edge if there is a screen on the other side, and bounces if there isn't.
      if (P.vx && !screenAt(P.x + Math.sign(P.vx) * 26, y0 - 20 * k)) { P.x = x0; P.vx *= -.6; P.vr *= -.7; P.sq = .2; }
      if (P.vy < 0) { const head = P.y - 60 * k, s = screenAt(P.x, head); if (!s || (head < s.y + s.menu && !screenAt(P.x, s.y - 1))) P.vy *= -.3; }
    }
    if (P.vy > 0) {
      let best = null, by = 1e9;
      // A hop only lands where it was aimed, or jumping down would land it back on the edge it left.
      if (P.free && !rect(P.dest)) P.free = false;
      for (const s of P.free ? [P.dest] : surfaces()) { const r = rect(s); if (r.top >= y0 - 1 && r.top <= P.y + 1 && r.top < by && solid(s, P.x)) { best = s; by = r.top; } }
      if (best !== null) land(best, P.vy);
    }
    // Somewhere no screen is, such as one that was just unplugged: go to the closest one.
    const lost = P.free ? P.vy > 0 && P.y > rect(P.dest).top + 80 : !screenAt(P.x, P.y - 20 * k);
    if (P.mode === 'air' && lost) { const s = nearest(P.x, P.y - 20 * k); P.x = clamp(P.x, s.x + 30, s.x + s.w - 30); P.y = clamp(P.y, s.y + 90 * k, s.y + s.h - 20); P.vx = P.vy = 0; P.free = false; }
    return;
  }
  if (P.mode !== 'ground') return;

  if (news !== null && P.act !== 'eat' && P.act !== 'hold' && !(P.note && sayT > 0)) tellNews();
  if (!solid(P.on, P.x)) {   // its window may have moved, closed, or been covered
    const r = rect(P.on), dx = r ? r.left - P.last.left : 0;
    if (!(dx && solid(P.on, P.x + dx))) { if (P.act !== 'hold') act('wide', 9); return fall(0, -120); }
  }
  const r = rect(P.on), dx = r.left - P.last.left, dy = r.top - P.last.top;
  if (typeof P.on !== 'string' && (dx || dy)) {   // ride along
    const s = on(P.x + dx, r.top - 1); P.x = clamp(P.x + dx, s.x + 20, s.x + s.w - 20); P.lean = clamp(P.lean - dx * .02, -.5, .5);
    if (P.act === 'walk' || P.act === 'sleep') act('surf', .8); else if (P.act === 'surf') P.t = .8;
  }
  P.lean *= Math.exp(-dt * 7); P.y = r.top; P.last = r;
  if (P.act === 'walk') {
    const v = (P.hurry ? 2.4 : 1) * (low ? 26 : S.energy === BOUNCE ? 92 : 58) * Math.sqrt(S.size), d = P.goal - P.x;
    P.dir = d > 0 ? 1 : -1; const nx = P.x + P.dir * v * dt;
    if (Math.abs(d) < 3 || !solid(P.on, nx + P.dir * 8)) {
      const l = P.leap; P.leap = null;
      if (l && Math.abs(d) < 12 && solid(l.s, l.x)) return hop(l.s, l.x);
      act('look', 1 + R());
    } else { P.x = nx; P.walk += dt * v / 7 / Math.sqrt(S.size); }
  }
  if (P.act === 'sleep' && R() < dt * .9) float('z');
  if (P.act === 'dance' && R() < dt * 4) float(pick(['♪', '♫']), 1, '#fff3c4');
  if (P.shower && R() < dt * 6) float(pick(P.shower), 1, '#fff3c4');
  if ((P.t -= dt) <= 0) {
    P.shower = null;
    if (P.act === 'eat') react(P.meal);
    else if (P.next) { const n = P.next; P.next = null; act(n, 10); }
    else decide();
  }
};

/* ---------- drawing ---------- */
const body = (x, y, sx, sy, rot, t) => {
  const a = P.act, k = S.size, air = P.mode === 'air' || P.mode === 'held', sleep = a === 'sleep' && !air;
  c.save(); c.translate(x, y);
  if (P.mode === 'ground') { c.fillStyle = '#0003'; c.beginPath(); c.ellipse(0, 0, 24 * k * (1 + P.puff), 4 * k, 0, 0, 7); c.fill(); }
  if (air) { c.translate(0, -32 * k); c.rotate(rot); c.translate(0, 32 * k); } else c.rotate(rot);
  if (a === 'dance' && !air) { c.rotate(Math.sin(t * 7) * .13); c.translate(0, -Math.abs(Math.sin(t * 7)) * 8 * k); }
  if (a === 'cheer' && !air) c.translate(0, -Math.abs(Math.sin(t * 8)) * 20 * k);
  const br = Math.sin(t * (sleep ? 1.6 : 2.6)) * .018;
  c.scale(k * sx * (1 + P.sq * .8 - br) * (1 + P.puff), k * sy * (1 - P.sq + br) * (1 + P.puff * .8) * (sleep ? .84 : 1));
  const m = middle(), holding = a === 'hold', fresh = now() - M.t < 4 || near;
  const pose = { act: holding ? 'look' : a, air, t, dir: P.dir, walk: P.walk, near, holding: holding || !!P.carry, low, fx: P.fx, blink: P.blink < 0, sway: air ? clamp(-P.vx * .02, -14, 14) : 0,
    lookX: fresh ? clamp((M.x - m.x) / 60, -1, 1) : P.dir * .7, lookY: fresh ? clamp((M.y - m.y) / 60, -1, 1) : 0 };
  who.draw(c, pose);
  if (P.carry) {   // a toy from the playroom: { picture, size }
    const n = P.carry.size, g = P.carry.picture; c.save(); c.translate(0, -11 + Math.sin(t * 6) * .8); c.rotate(Math.sin(t * 5) * .05);
    if (g.complete && g.naturalWidth) c.drawImage(g, -n / 2, -n / 2, n, n); c.restore(); pose.reaching?.();
  }
  if (holding) {   // the file, held in front with both hands
    c.save(); c.translate(0, -7.5 + Math.sin(t * 2.6) * .8); c.rotate(Math.sin(t * 1.9) * .04); c.scale(.9, .9);
    c.fillStyle = '#fffaf2'; c.strokeStyle = '#3b2230'; c.lineWidth = 1.8; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-12, -13); c.lineTo(5, -13); c.lineTo(12, -6); c.lineTo(12, 13); c.lineTo(-12, 13); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(5, -13); c.lineTo(5, -6); c.lineTo(12, -6); c.moveTo(-6, -1); c.lineTo(6, -1); c.moveTo(-6, 5); c.lineTo(4, 5); c.stroke();
    c.restore(); pose.reaching?.();
  }
  c.restore();
};
const draw = t => {
  checkScreen(); frameView();
  if (P.mode === 'pour' || P.mode === 'sip') {
    const e = clamp(P.e, 0, 1), q = e * e * (3 - 2 * e), pour = P.mode === 'pour', u0 = pour ? Math.max(0, (e - .55) / .45) * q : 0;
    c.fillStyle = who.smoke;
    for (let i = 0; i <= 60; i++) {
      const f = i / 60, u = lerp(u0, q, f), p = path(u), r = lerp(2.5, 17 * S.size * q, f ** 1.6) * (pour && e > .55 ? .4 + .6 * f : 1);
      c.globalAlpha = .55 + .45 * f; c.beginPath(); c.arc(p.x + Math.sin(u * 16 - t * 9) * 7 * f * (1 - q * .6), p.y, r, 0, 7); c.fill();
    }
    c.globalAlpha = 1; const p = path(q);
    if (q > .12) body(p.x, p.y + 26 * S.size * q * (1 - q), q * (.55 + .45 * q), q * (1.3 - .3 * q), Math.sin(t * 8) * .2 * (1 - q), t);
  } else if (P.mode === 'poof') body(P.x, P.y, P.e, P.e, 0, t);
  else if (P.mode !== 'home') body(P.x, P.y, 1, 1, P.mode === 'ground' ? P.lean : P.rot, t);
  c.strokeStyle = '#3b2230';
  for (const p of parts) {
    c.globalAlpha = clamp(p.l, 0, 1); c.fillStyle = p.col || '#fff';
    if (p.file) { c.save(); c.translate(p.x, p.y); c.rotate(p.l * 9); c.fillRect(-9, -12, 18, 24); c.lineWidth = 1; c.strokeRect(-9, -12, 18, 24); c.restore(); }
    else { c.beginPath(); c.arc(p.x, p.y, p.r * p.l, 0, 7); c.fill(); }
  }
  c.globalAlpha = 1;
  if (sayT > 0) { const w = say.offsetWidth, s = wanted(); say.style.transform = `translate(${clamp(P.x - s.x - w / 2, 8, s.w - w - 8)}px,${Math.max(s.menu + 4, P.y - s.y - 94 * S.size * (1 + P.puff * .8) - 30)}px)`; }
};

/* ---------- loop: stops in the bottle, and draws less often when little is moving ---------- */
let running = false, prev = 0, timer = 0, due = 0;
// Only ever one frame on its way. Asking twice would start a second loop that never ends.
const ask = () => { if (!due) due = requestAnimationFrame(frame); };
const framesPerSecond = () => {
  if (P.mode !== 'ground' || parts.length || near || grab || Math.abs(P.sq) > .02 || Math.abs(P.vs) > .3 || Math.abs(P.lean) > .02) return 60;
  if (P.carry) return 60;
  if (P.act === 'sleep') return S.smooth ? 20 : 10;
  if (P.act === 'hold') return 30;
  if (S.smooth) return P.act === 'sit' || P.act === 'idle' || P.act === 'look' ? 30 : 60;
  if (P.act === 'sit' || P.act === 'idle' || P.act === 'look') return who.restless ? 24 : 20;
  return P.act === 'walk' || P.act === 'yawn' || P.act === 'wide' || P.act === 'sad' ? 30 : 60;
};
const frame = () => {
  due = 0; if (timer) { clearTimeout(timer); timer = 0; }
  const t = now(), dt = Math.min(P.mode === 'ground' ? .15 : .05, t - prev);
  prev = t; step(dt);
  parts = parts.filter(p => (p.l -= dt) > 0);
  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt; }
  draw(t); updateWants();
  if (P.mode === 'home') { running = false; document.querySelectorAll('.float').forEach(e => e.remove()); return; }
  const fps = framesPerSecond();
  // Aim a little early, since the frame itself waits for the screen's next refresh.
  if (fps < 60) timer = setTimeout(() => { timer = 0; ask(); }, 1000 / fps - 10); else ask();
};
const wake = () => { if (!running) { running = true; prev = now(); ask(); } };
// Something just happened, so don't sit out the rest of a slow frame.
const nudge = () => { if (timer) { clearTimeout(timer); timer = 0; ask(); } };

tell('ready', true);
}
