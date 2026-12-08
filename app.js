/* NO TRICKS, JUST TIPS · desktop prototype of the DS3 tip-screen simulator.
   Pages follow the Figma "Website" page (file giLzTLqPR1cSPOepacMncO). Routes live in the
   URL hash (#landing, #intro, #guilt, #rate, #fair, #rate-fair, #compare, #screens,
   #screen-1 … #screen-8, #your-move) so any page can be opened directly. */
{
const stage = document.getElementById('stage'), view = document.getElementById('view');
const $ = (s, r = stage) => r.querySelector(s), $$ = (s, r = stage) => [...r.querySelectorAll(s)];
const money = v => '$' + v.toFixed(2);
const PRICE = 6.49;
const LINKS = { dp: 'https://www.deceptive.design/', challenge: '' }; // challenge URL: add when ready
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
// how far the window reaches past the 1440 stage on each side (in stage px)
const bleed = () => Math.max(0, (document.documentElement.clientWidth / (parseFloat(stage.style.zoom) || 1) - 1440) / 2);
const setPage = c => document.documentElement.style.setProperty('--page', c);

/* ---------- state (kept for this browser tab only) ---------- */
let S = { guilt: null, guiltFeel: null, fair: null, fairFeel: null, rated: {} };
try { Object.assign(S, JSON.parse(sessionStorage.getItem('ntjt') || '{}')); } catch (e) {}
const save = () => { try { sessionStorage.setItem('ntjt', JSON.stringify(S)); } catch (e) {} };

/* ---------- Druk headlines (outlined in druk.js) ---------- */
let pid = 0;
function D(key, { left, cx, base, color = 'currentColor', cls = '', style = '' } = {}) {
  const g = DRUK[key], s = g.h, top = base - 0.8 * s;
  const x = cx != null ? cx - g.w / 2 : left;
  let tape = '';
  if (g.tape.length) {
    const id = 'tp' + (++pid), P = Math.max(8, s * 0.085);
    tape = `<defs><pattern id="${id}" width="${P}" height="${P}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${P}" height="${P}" fill="#F3D250"/><rect width="${P / 2}" height="${P}" fill="#202020"/></pattern></defs>` +
      g.tape.map(([tx, tw, ang, capH]) => { // exactly over the I stem: baseline to cap top, slanted like the italic
        const base = 0.8 * s, sk = ang ? `translate(0 ${base}) skewX(${-ang}) translate(0 ${-base})` : '';
        return `<rect x="${tx}" y="${base - capH}" width="${tw}" height="${capH}" fill="url(#${id})" transform="${sk}"/>`;
      }).join('');
  }
  return `<svg class="dk abs ${cls}" width="${g.w}" height="${s}" viewBox="0 0 ${g.w} ${s}" style="left:${x}px;top:${top}px;color:${color};${style}">${tape}<path d="${g.d}" fill="currentColor"/></svg>`;
}
const fy = (y, size) => y + 0.8947 * size; // Figma text box top -> baseline

/* ---------- sound: tiny synthesised effects (Web Audio, no files), kept quiet ---------- */
const SFX = (() => {
  let ctx = null, out = null, on = localStorage.getItem('ntjt-sound') !== 'off', timers = [];
  const unlock = () => {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination); } catch (e) { return; } }
    if (ctx.state === 'suspended') ctx.resume();
  };
  addEventListener('pointerdown', unlock, true); addEventListener('keydown', unlock, true);
  const ok = () => on && ctx && ctx.state === 'running';
  let nbuf = null;
  const noiseBuf = () => { if (!nbuf) { nbuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return nbuf; };
  const env = (g, t, a, peak, dur) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); };
  function tone(f, dur, { type = 'sine', gain = .08, at = 0, to, attack = .004 } = {}) {
    if (!ok()) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, attack, gain, dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05);
  }
  function noise(dur, { gain = .05, at = 0, type = 'bandpass', f = 1500, to, q = 1, attack = .01, am } = {}) {
    if (!ok()) return; const t = ctx.currentTime + at, src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf(); src.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, attack, gain, dur); let last = g;
    if (am) { // stripes peeling off the roll: a fast flutter
      const m = ctx.createGain(), lfo = ctx.createOscillator(), d = ctx.createGain();
      m.gain.value = .55; lfo.frequency.setValueAtTime(am, t); lfo.frequency.linearRampToValueAtTime(am * .6, t + dur); d.gain.value = .45;
      lfo.connect(d).connect(m.gain); lfo.start(t); lfo.stop(t + dur + .05); g.connect(m); last = m;
    }
    src.connect(fl).connect(g); last.connect(out); src.start(t); src.stop(t + dur + .05);
  }
  // tape = a musical run: five soft notes up as it rolls out, down as it rolls back, timed to the eased roll
  const easeInv = y => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2, e = m < .5 ? 4 * m * m * m : 1 - Math.pow(-2 * m + 2, 3) / 2; e < y ? lo = m : hi = m; } return lo; };
  const RUN = [523, 659, 784, 988, 1175];
  const fx = {
    click: () => { tone(1400, .045, { gain: .05, attack: .001 }); tone(2800, .025, { gain: .015, attack: .001 }); },
    hover: () => tone(2200, .025, { gain: .01, attack: .001 }),
    key: () => { tone(1760, .07, { gain: .05, attack: .001 }); tone(3520, .03, { gain: .01, attack: .001 }); },   // card-reader beep
    paid: (at = 0) => { tone(988, .16, { gain: .05, at }); tone(1480, .3, { gain: .05, at: at + .15 }); },
    pay: () => { fx.key(); fx.paid(.4); },
    pick: v => { tone(380 + v * 90, .12, { type: 'triangle', gain: .07 }); tone(760 + v * 180, .08, { gain: .02 }); },
    nope: () => tone(220, .12, { type: 'triangle', gain: .05, to: 180 }),
    tape: (dur, back) => (back ? [...RUN].reverse() : RUN).forEach((f, i) => tone(f, .16, { gain: back ? .04 : .045, at: easeInv((i + .5) / 5) * dur })),
    whoosh: (dur = .5) => noise(dur, { gain: .045, f: 350, to: 1800, q: .8, attack: dur * .5 }),
    pop: () => { tone(520, .09, { type: 'triangle', gain: .06, to: 780 }); },
    thump: () => tone(130, .22, { gain: .12, to: 55 }),
    tick: () => tone(2100, .02, { gain: .03 }),
    murmur: dur => noise(dur, { gain: .03, type: 'lowpass', f: 520, attack: .4 }),
    shut: () => { noise(.8, { gain: .05, type: 'lowpass', f: 300, to: 1200, attack: .6 }); fx_at(.88, () => tone(90, .25, { gain: .12, to: 50 })); }
  };
  function fx_at(sec, fn) { if (RM) return; timers.push(setTimeout(fn, sec * 1000)); }
  fx.at = fx_at;
  fx.clear = () => { timers.forEach(clearTimeout); timers = []; };
  fx.toggle = () => { on = !on; localStorage.setItem('ntjt-sound', on ? 'on' : 'off'); return on; };
  fx.isOn = () => on;
  return fx;
})();
// every press makes a sound: keys on a tip screen beep like a card reader, everything else clicks
document.addEventListener('click', e => {
  const b = e.target.closest('button, a'); if (!b || b.disabled || b.id === 'snd') return;
  if (b.classList.contains('stop')) return SFX.pick(+b.dataset.v);
  const onScreen = b.closest('.scr, .tablet, .shot, .device, .twin, .boxes, .bars, .slide, .hold');
  const isPay = b.matches('#fpay, [data-pay], [data-pay0], [data-pay1], [data-k="pay"]') || /^Pay\b/.test(b.textContent.trim());
  if (onScreen) return isPay ? SFX.pay() : SFX.key();
  SFX.click();
}, true);
let lastHover = null;
document.addEventListener('pointerover', e => {
  const h = e.target.closest('.tbtn, .sticker, .card, .mcard, .skip, .home'); if (h === lastHover) return; lastHover = h;
  if (h && !h.disabled) SFX.hover();
});

/* ---------- shared pieces ---------- */
const STEPS = { 'TRY IT': 1, 'TRY FAIR': 2, 'COMPARE': 3, 'YOUR TURN': 4, 'YOUR MOVE': 5 };
const SKIP = { 'TRY IT': 'fair', 'TRY FAIR': 'compare' }; // the try-it experiences can be skipped at any time, like the intro
const chrome = step => `<a class="home" href="#landing">No tricks, just tips</a>` +
  (SKIP[step] ? `<a class="skip" href="#${SKIP[step]}">SKIP →</a>` :
   step ? `<div class="step"><i><b style="width:${STEPS[step] * 20}%"></b></i>${step}</div>` : '');
const tbtn = (label, x, y, id, w) => `<button class="tbtn" id="${id}" style="left:${x}px;top:${y}px;${w ? 'width:' + w + 'px' : ''}">${label}</button>`;
function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.append(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2200);
}
const icon = {
  speaker: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 6h3l4-3v10L5 10H2z" fill="currentColor"/><path d="M11.5 5.5a3.5 3.5 0 0 1 0 5M13 3.5a6 6 0 0 1 0 9"/></svg>',
  globe: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="6.3"/><path d="M1.7 8h12.6M8 1.7c2 2 2 10.6 0 12.6M8 1.7c-2 2-2 10.6 0 12.6"/></svg>'
};

/* ---------- the line behind you: people join (mostly) and sometimes leave ---------- */
let QN = 4, qTimer = null;
const queueText = () => `${QN} ${QN === 1 ? 'person' : 'people'} waiting`;
// shown on the page under the terminal, never on the screen itself (a real card reader doesn't know who's in line)
const PERSON = '<svg width="14" height="20" viewBox="0 0 14 20"><circle cx="7" cy="5" r="4"/><path d="M0 20v-4a7 7 0 0 1 14 0v4z"/></svg>';
const qline = top => `<div class="qline abs" style="top:${top}px"><span class="ppl"></span><span class="qt"></span></div>`;
function drawQueue() {
  const q = $('.qline'); if (!q) return;
  $('.ppl', q).innerHTML = Array.from({ length: QN }, () => PERSON).join('');
  $('.qt', q).textContent = queueText() + ' behind you';
}
function startQueue(n) {
  QN = n; clearTimeout(qTimer);
  const anchor = $('#term');
  const tick = () => {
    if (!anchor || !anchor.isConnected) return;
    const r = Math.random();
    QN = Math.max(1, Math.min(8, QN + (r < .62 ? 1 : r < .87 ? -1 : 0)));
    drawQueue();
    qTimer = setTimeout(tick, 3500 + Math.random() * 3500);
  };
  drawQueue();
  qTimer = setTimeout(tick, 2500 + Math.random() * 2000);
}

/* ---------- guilt screen (Taped terminal, 872 x 558) ---------- */
const G_OPTS = [['25%', 'Amazing!', 1.62], ['20%', 'Great', 1.30], ['18%', 'Good', 1.17]];
const guiltScreen = sel => `<div class="g">
  <div class="g-top"><span>Coffee: $6.49</span><span></span></div>
  <h2>Add a tip?</h2>
  <div class="g-opts">${G_OPTS.map(([p, l], i) => `<button class="g-opt${sel === i ? ' on' : ''}" data-g="${i}"><b>${p}</b><span>${l}</span></button>`).join('')}</div>
  <button class="g-cust" data-g="custom">Custom</button>
  <button class="g-no" data-g="none">no tip</button></div>`;
// after paying: the receipt moment (v = 0..2, 'none' or 'custom' with the amount in amt)
const guiltTip = (v, amt) => typeof v === 'number' ? G_OPTS[v][2] : v === 'custom' ? amt || 0 : 0;
const guiltDone = (v, amt) => { const tip = guiltTip(v, amt); return `<div class="g g-done">
  <div class="g-top"><span>Coffee: $6.49</span><span></span></div>
  <div class="g-paid"><div class="tick"></div><h4>Paid ${money(PRICE + tip)}</h4>
  <p>${tip ? 'Coffee ' + money(PRICE) + ' + tip ' + money(tip) : 'Coffee ' + money(PRICE) + ' · no tip'}</p><p class="g-thx">Thank you! Take your receipt.</p></div></div>`; };
// custom: type the tip like a real card reader (cents first)
const guiltKeys = digits => { const amt = (+digits || 0) / 100; return `<div class="g g-key">
  <div class="g-top"><span>Coffee: $6.49</span><span></span></div>
  <div class="g-kl"><h2>Custom tip</h2><div class="g-amt${digits ? '' : ' zero'}">${money(amt)}</div>
    <p class="g-tot">Total ${money(PRICE + amt)}</p>
    <div class="g-kb"><button data-k="back">Back</button><button data-k="pay"${amt ? '' : ' disabled'}>Pay ${money(PRICE + amt)}</button></div></div>
  <div class="g-pad">${['1','2','3','4','5','6','7','8','9','00','0','⌫'].map(k => `<button data-k="${k}">${k}</button>`).join('')}</div></div>`; };
const guiltTablet = sel => `<div class="tablet" id="term" style="left:250px;top:104px;width:940px;height:627px">
  <div class="depth" style="left:13px;top:16px;width:940px;height:627px;background:#CFCFCB"></div>
  <div class="frame"></div><div class="scr" style="left:34px;top:34px;width:872px;height:558px;border-radius:14px">${guiltScreen(sel)}</div></div>`;

/* ---------- fair screen (Equal choice, 950 x 551) ---------- */
const F_OPTS = [['No tip', '$0', 0], ['$0.97', '15%', .97], ['$1.17', '18%', 1.17], ['$1.30', '20%', 1.30]];
const fairScreen = (sel, big = true) => `<div class="f">
  <div class="f-top"><span>Coffee · $6.49</span><span></span></div>
  <h2>Would you like to leave a tip?</h2>
  <div class="opts">${F_OPTS.map(([a, b], i) => `<button class="opt${sel === i ? ' on' : ''}" data-f="${i}"><b>${a}</b><span>${b}</span></button>`).join('')}</div>
  <div class="total"><span>Total</span><b>${money(PRICE + (sel != null ? F_OPTS[sel][2] : 0))}</b></div>
  <button class="pay${sel != null ? ' on' : ''}" id="fpay">Pay ${money(PRICE + (sel != null ? F_OPTS[sel][2] : 0))}</button></div>`;
const fairDone = sel => { const tip = sel != null ? F_OPTS[sel][2] : 0; return `<div class="f"><div class="done" style="background:var(--screen)"><div class="tick"></div>
  <h4>Paid ${money(PRICE + tip)}</h4><p>${tip ? 'Coffee ' + money(PRICE) + ' + tip ' + money(tip) : 'Coffee ' + money(PRICE) + ' · no tip'}</p><p style="font-size:14px;color:#8A8F99">Thank you! Take your receipt.</p></div></div>`; };
const fairTablet = sel => `<div class="tablet" id="term" style="left:210px;top:114px;width:1034px;height:635px">
  <div class="depth" style="left:16px;top:18px;width:1034px;height:635px;background:#CFCFCA;border-radius:44px"></div>
  <div class="frame" style="border-radius:44px"></div><div class="scr" style="left:42px;top:42px;width:950px;height:551px;border-radius:22px">${fairScreen(sel)}</div></div>`;

/* ---------- feeling card ---------- */
const feelCard = (top, label, id) => `<div class="feel" style="top:${top}px">
  ${D('feel', { left: 36, base: 76, color: '#202020' })}
  <div class="scale">${FEEL_WORDS.map((w, i) => `<button class="stop" data-v="${i + 1}" style="--t:${i / 4}"><b>${i + 1}</b><span>${w}</span></button>`).join('')}</div>
  <div class="ends"><span>Less pressure</span><span>More pressure</span></div>
  ${tbtn(label, 36, 240, id)}</div>`;
const FEEL_WORDS = ['None', 'A little', 'Some', 'A lot', 'Very much'];
function bindFeel(key, btnId, onGo) {
  const b = $('#' + btnId); b.disabled = S[key] == null;
  $$('.stop').forEach(s => {
    s.classList.toggle('on', +s.dataset.v === S[key]);
    s.onclick = () => { S[key] = +s.dataset.v; save(); $$('.stop').forEach(x => x.classList.toggle('on', x === s)); b.disabled = false; };
  });
  b.onclick = onGo;
}

/* ---------- animation helpers ---------- */
/* the big transition tape: tall enough and low enough to cover every line of type behind it (Add a tip?, Druk lines at base 477) */
const TAPE = { top: 350, h: 196, rollW: 122, rollH: 208, rollTop: 344 };
const EASE = 'cubic-bezier(.65,0,.35,1)';
function K(el, total, keys) { // keys: [t seconds, css props, easing of the segment that follows]
  if (!el) return;
  const frames = keys.map(([t, p, e]) => ({ offset: Math.min(1, t / total), easing: e || 'linear', ...p }));
  if (frames[0].offset > 0) frames.unshift({ ...frames[0], offset: 0 });
  if (frames[frames.length - 1].offset < 1) frames.push({ ...frames[frames.length - 1], offset: 1 });
  return el.animate(frames, { duration: total * 1000, fill: 'both' });
}
/* one caution-tape roll that lays tape from x0 to x1, then rewinds (Abi's roll, Dec 5) */
function tapeRoll(ov, total, { x0, x1, top, h, rollW, rollH, rollTop, t }) {
  const L = x1 - x0, s = h * 0.4;
  const lay = document.createElement('div');
  lay.className = 'lay'; lay.style.cssText = `left:${x0}px;top:${top}px;width:${L}px;height:${h}px`;
  lay.innerHTML = `<div class="tape stripes" style="width:${L}px;--s:${s}px"></div>`;
  const roll = document.createElement('div');
  roll.className = 'roll'; roll.style.cssText = `left:${x0 - rollW / 2}px;top:${rollTop}px;width:${rollW}px;height:${rollH}px`;
  roll.innerHTML = `<div class="spin stripes" style="--s:${rollH * 0.4}px"></div><div class="shade"></div>`;
  ov.append(lay, roll);
  const [a, b, c, d] = t;
  SFX.at(a, () => SFX.tape(b - a)); SFX.at(c, () => SFX.tape(d - c, true));
  K(lay, total, [[a, { clipPath: 'inset(0 100% 0 0)' }, EASE], [b, { clipPath: 'inset(0 0% 0 0)' }], [c, { clipPath: 'inset(0 0% 0 0)' }, EASE], [d, { clipPath: 'inset(0 100% 0 0)' }]]);
  K(roll, total, [[a, { transform: 'translateX(0) scaleX(1)' }, EASE], [b, { transform: `translateX(${L}px) scaleX(.82)` }], [c, { transform: `translateX(${L}px) scaleX(.82)` }, EASE], [d, { transform: 'translateX(0) scaleX(1)' }]]);
  K(roll.firstChild, total, [[a, { backgroundPosition: '0 0' }, EASE], [b, { backgroundPosition: `${-L}px 0` }], [c, { backgroundPosition: `${-L}px 0` }, EASE], [d, { backgroundPosition: '0 0' }]]);
}
function overlay(step, total, build, done) {
  const ov = document.createElement('div');
  ov.className = 'ov cream-ui';
  ov.innerHTML = `<div class="bg"></div>${step === false ? '' : chrome(step)}`;
  stage.append(ov);
  build(ov);
  const end = () => { if (ov.isConnected) { ov.remove(); done && done(); } };
  ov._t = setTimeout(end, RM ? 50 : total * 1000);
  return ov;
}

/* ---------- pages ---------- */
const P = {};
// the headline, one <g> per letter so each can move. TRICKS (3-8) is shifty, the rest stays honest.
const TRICKY = new Set([3, 4, 5, 6, 7, 8]);
function title() {
  const g = DRUK.landing, s = g.h, base = 0.8 * s; let ti = 0;
  const id = 'tpL', P = Math.max(8, s * 0.085);
  const gs = g.L.map(([x, adv, d, taped], i) => {
    if (!d && !taped) return '';
    let body = `<path d="${d}"/>`;
    if (taped) { const [tx, tw, ang, capH] = g.tape[ti++];
      const sk = ang ? `translate(0 ${base}) skewX(${-ang}) translate(0 ${-base})` : '';
      body = `<rect class="tp" x="${tx}" y="${base - capH}" width="${tw}" height="${capH}" fill="url(#${id})" transform="${sk}"/>`; }
    return `<g class="lt${TRICKY.has(i) ? ' tr' : ''}${taped ? ' taped' : ''}" data-cx="${(x + adv / 2).toFixed(1)}" style="--i:${i}">${body}</g>`;
  }).join('');
  return `<svg class="dk abs ttl" width="${g.w}" height="${s}" viewBox="0 0 ${g.w} ${s}" style="left:${3000 - 23}px;top:${161 - base}px;color:#202020" aria-label="No tricks, just tips" role="img">
    <defs><pattern id="${id}" width="${P}" height="${P}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${P}" height="${P}" fill="#F3D250"/><rect width="${P / 2}" height="${P}" fill="#202020"/></pattern></defs>
    <g fill="currentColor">${gs}</g></svg>`;
}
/* letters near the cursor lift (by ~lift px at the closest one); .tr letters also get their own little dodge */
function liftLetters(zone, lts, lift) {
  const jit = lts.map(l => l.classList.contains('tr') ? [(Math.random() - .5) * 24, (Math.random() - .5) * 18] : [0, 0]);
  const tgt = lts.map(() => 0), cur = lts.map(() => 0);
  let raf = 0;
  const tick = () => {
    let moving = false;
    lts.forEach((l, i) => {
      const d = tgt[i] - cur[i];
      cur[i] = Math.abs(d) < .002 ? tgt[i] : cur[i] + d * .22; // eases toward the cursor every frame
      if (cur[i] !== tgt[i]) moving = true;
      const k = cur[i];
      l.style.transform = k ? `translate(${jit[i][1] * k}px, ${-lift * k}px) rotate(${jit[i][0] * k}deg)` : '';
    });
    raf = moving ? requestAnimationFrame(tick) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  zone.onpointermove = e => {
    if (RM) return;
    const z = parseFloat(stage.style.zoom) || 1, sl = stage.getBoundingClientRect().left;
    const x = (e.clientX - sl) / z;
    lts.forEach((l, i) => {
      if (l._cx == null) { const r = l.getBoundingClientRect(); l._cx = (r.left + r.width / 2 - sl) / z - (cur[i] ? jit[i][1] * cur[i] : 0); }
      const f = Math.max(0, 1 - Math.abs(x - l._cx) / 200);
      tgt[i] = f * f * (3 - 2 * f);
    });
    kick();
  };
  zone.onpointerleave = () => { tgt.fill(0); kick(); };
}
P.landing = {
  bg: '#FAFAF4', noChrome: true, html: () => `
    <a href="${LINKS.dp}" target="_blank" rel="noopener" class="abs edge-l" style="left:calc(41px - var(--bl, 0px));top:29px"><img src="dp-logo.png" width="116" height="116" alt="Deceptive Patterns"></a>
    <a href="${LINKS.dp}" target="_blank" rel="noopener" class="abs" style="left:calc(47px - var(--bl, 0px));top:152px;font:400 12px/16px var(--sans);text-decoration:none">deceptive.design ↗</a>
    <div class="abs jump">JUMP TO</div>
    <a class="sticker" href="#guilt" style="top:50px;background:#CFCFCD;text-decoration:none">Guilt Screen</a>
    <a class="sticker" href="#screens" style="top:94px;background:var(--cream);border-color:var(--blue);text-decoration:none">Fair Screens</a>
    <a class="sticker" href="#your-move" style="top:138px;background:var(--pale);text-decoration:none">Challenge</a>
    <div class="hwrap abs">
    <div class="hero abs" title="">
      ${title()}</div>
    <div class="abs" style="left:220px;top:466px;font:700 14px/18px var(--sans);color:var(--blue)">A tip screen experiment</div>
    <div class="abs" style="left:791px;top:467px;font:700 14px/18px var(--sans);color:var(--blue)">For a campaign for Deceptive Patterns</div></div>
    ${tbtn('Start', 657, 561, 'start', 125)}
    <div class="credit abs">Prototyped with Claude Code</div>`,
  bind() {
    $('#start').onclick = playStart;
    liftLetters($('.hero'), $$('.ttl .lt'), 26);
  }
};
function playStart() {
  const total = 2.75;
  SFX.at(0, SFX.shut);
  overlay(false, total, ov => {
    ov.querySelector('.bg').remove();
    ov.insertAdjacentHTML('beforeend', `<div class="abs sh" style="left:-3000px;top:-450px;width:7440px;height:450px;background:var(--charcoal)"></div><div class="abs sh" style="left:-3000px;top:900px;width:7440px;height:450px;background:var(--charcoal)"></div>`);
    const [top, bot] = $$('.sh', ov);
    K(top, total, [[0, { transform: 'translateY(0)' }, EASE], [0.9, { transform: 'translateY(450px)' }]]);
    K(bot, total, [[0, { transform: 'translateY(0)' }, EASE], [0.9, { transform: 'translateY(-450px)' }]]);
    const hk = parseFloat(stage.style.getPropertyValue("--hk")) || 1, hy = y => 405 + (y - 405) * hk; // follow the scaled headline
    tapeRoll(ov, total, { x0: -bleed() - 30, x1: 1440 + bleed() + 30, top: hy(464), h: 36 * hk, rollW: 27 * hk, rollH: 39 * hk, rollTop: hy(462.5), t: [0.66, 1.56, 1.7, 2.6] });
  }, () => go('intro'));
  setTimeout(() => setPage('#333532'), RM ? 0 : 900);
}

P.guilt = {
  bg: '#333532', ui: 'cream-ui quiet', step: 'TRY IT', html: () => `
    <div class="caption" style="top:65px;color:#D8D8D4">Pay for your coffee</div>
    ${guiltTablet(null)}
    ${qline(778)}
    <div class="demo" style="color:#8A8A84">DEMO · NO REAL PAYMENT</div>`,
  bind(opts) {
    let chosen = false, digits = '';
    const scr = () => $('#term .scr');
    startQueue(opts.intro ? 4 : 1 + (Math.random() < .5 ? 1 : 0));
    const done = (v, amt) => {
      if (chosen) return; chosen = true; keyHandler = null; clearTimeout(qTimer);
      S.guilt = v; S.guiltAmt = amt || 0; S.guiltFeel = null; save();
      if (v !== 'custom') SFX.at(typeof v === 'number' ? .45 : .15, () => SFX.paid());
      if (typeof v === 'number') $$('.g-opt').forEach(o => o.classList.toggle('on', o.dataset.g === String(v)));
      setTimeout(() => { if (current === 'guilt') scr().innerHTML = guiltDone(v, amt); }, typeof v === 'number' ? 450 : 150);
      setTimeout(() => { if (current === 'guilt') go('rate'); }, 2700);
    };
    const keys = () => {
      scr().innerHTML = guiltKeys(digits);
      $$('#term [data-k]').forEach(b => b.onclick = () => press(b.dataset.k));
    };
    const press = k => {
      if (k === 'back') { digits = ''; return main(); }
      if (k === 'pay') { if (+digits) done('custom', +digits / 100); return; }
      if (k === '⌫') digits = digits.slice(0, -1);
      else if (digits.length < 5) digits = (digits + k).replace(/^0+/, '').slice(0, 5);
      keys();
    };
    const main = () => {
      keyHandler = null; scr().innerHTML = guiltScreen(null);
      $$('#term [data-g]').forEach(b => b.onclick = () => {
        const g = b.dataset.g;
        if (g === 'custom') { keys(); keyHandler = e => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('⌫'); else if (e.key === 'Enter') press('pay'); else if (e.key === 'Escape') press('back'); }; }
        else done(/\d/.test(g) ? +g : g);
      });
    };
    main();
  }
};
P.rate = {
  bg: '#333532', ui: 'cream-ui', step: 'TRY IT', html: () => `
    <div class="caption" style="top:65px;color:#D8D8D4;opacity:0">Pay for your coffee</div>
    ${guiltTablet(null).replace(guiltScreen(null), guiltDone(S.guilt, S.guiltAmt))}
    <div class="abs" style="left:250px;top:104px;width:953px;height:643px;border-radius:40px;background:rgba(51,53,50,.62);z-index:6"></div>
    ${feelCard(269, 'Try another screen', 'next')}`,
  bind() { bindFeel('guiltFeel', 'next', () => go('fair', 'bridge')); }
};
P.fair = {
  bg: '#FAFAF4', ui: 'quiet', step: 'TRY FAIR', html: () => `
    <div class="caption" style="top:65px;color:#55554F">Pay for your coffee</div>
    ${fairTablet(null)}
    ${qline(784)}
    <div class="demo">DEMO · NO REAL PAYMENT</div>`,
  bind() {
    let sel = null;
    startQueue(1 + (Math.random() < .5 ? 1 : 0));
    const draw = () => { $('#term .scr').innerHTML = fairScreen(sel); wire(); };
    const wire = () => {
      $$('#term [data-f]').forEach(b => b.onclick = () => { sel = +b.dataset.f; draw(); });
      $('#fpay').onclick = () => { if (sel == null) { $$('#term .opt').forEach(o => o.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], 300)); return; } S.fair = sel; S.fairFeel = null; save(); clearTimeout(qTimer); $('#term .scr').innerHTML = fairDone(sel); setTimeout(() => { if (current === 'fair') go('rate-fair'); }, 2400); };
    };
    wire();
  }
};
P['rate-fair'] = {
  bg: '#FAFAF4', step: 'TRY FAIR', html: () => `
    ${fairTablet(null).replace(fairScreen(null), fairDone(S.fair))}
    <div class="abs" style="left:210px;top:114px;width:1050px;height:653px;border-radius:44px;background:rgba(250,250,244,.62);z-index:6"></div>
    ${feelCard(200, 'Compare both →', 'next')}`,
  bind() { $('#term .frame').style.background = '#C4C4BE'; bindFeel('fairFeel', 'next', () => go('compare', 'spot')); }
};
// what the guilt screen does, found on hover (numbers match the Figma "Caught" list)
const CAUGHT = [
  [1, '.g-opt span', '“Amazing!” and “Great” praise you for tipping more'],
  [2, '.g-no', '“No tip” is hidden in small grey text'],
  [3, '.g-opt b', 'Percents hide the cost: 25% = $1.62'],
  [4, null, 'The screen turns to you while people wait in line']
];
function caught() {
  const win = $('#cmp .win'), layer = $('#gside .dps'), co = $('#callout');
  const z = parseFloat(stage.style.zoom) || 1, wr = win.getBoundingClientRect();
  const box = el => { const r = el.getBoundingClientRect(); return [(r.left - wr.left) / z, (r.top - wr.top) / z, r.width / z, r.height / z]; };
  let html = '';
  CAUGHT.forEach(([n, sel, text]) => {
    const els = sel ? $$('#gside ' + sel) : [null];
    els.forEach((el, i) => {
      const [px, py] = { 1: [10, 1], 2: [10, 6], 3: [10, -2], 4: [-8, -8] }[n], [x, y, w, h] = el ? box(el) : [0, 0, 964, 558];
      html += `<div class="dp${n === 4 ? ' all' : ''}${n === 1 ? ' br' : ''}" data-n="${n}" style="left:${x - px}px;top:${y - py}px;width:${w + 2 * px}px;height:${h + 2 * py}px">${i ? '' : `<b>${n}</b>`}</div>`;
    });
  });
  layer.innerHTML = html;
  const show = n => {
    $$('.dp', layer).forEach(d => d.classList.toggle('hot', +d.dataset.n === n));
    if (!n) return co.classList.remove('on');
    const first = $(`.dp[data-n="${n}"]`, layer), [x, y, , h] = [first.offsetLeft, first.offsetTop, 0, first.offsetHeight];
    const cy = n === 4 ? 70 : y + h / 2; // stage y of the callout's middle, inside the tablet coords
    $('i', co).textContent = n; $('span', co).textContent = CAUGHT[n - 1][2];
    co.style.top = (158 + 30 + cy) + 'px';
    $('.lead', co).style.width = Math.max(12, x + 29) + 'px';
    co.classList.add('on');
  };
  $$('.dp', layer).forEach(d => { d.onpointerenter = () => show(+d.dataset.n); });
  layer.parentElement.onpointerleave = () => show(0);
}
P.compare = {
  bg: '#FAFAF4', step: 'COMPARE', html: () => `
    ${D('see', { cx: 726, base: fy(51, 64) - 4, color: '#202020' })}
    <div class="cmp" id="cmp"><div class="win">
      <div class="side" id="gside">${guiltScreen(null)}<span class="tag" style="left:16px;background:var(--ink);color:var(--yellow)">GUILT</span><div class="dps"></div></div>
      <div class="side" id="fside">${fairScreen(null)}<span class="tag" style="right:16px;background:var(--pale);color:var(--deep)">FAIR</span></div>
    </div><div class="line" id="cline"></div><div class="knob" id="cknob"><svg width="30" height="16" viewBox="0 0 30 16" fill="none" stroke="#202020" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h24M8 3 3 8l5 5M22 3l5 5-5 5"/></svg></div></div>
    <div class="abs" style="left:650px;top:806px;font:400 12px/16px var(--mono);letter-spacing:.06em;color:var(--grey)">← DRAG TO COMPARE →</div>
    <div class="callout" id="callout"><i></i><span></span><em class="lead"></em></div>
    <button class="textbtn" id="replay" style="left:1256px;top:726px;width:105px;height:50px">↺ Replay</button>
    ${tbtn('Try all the fair screens →', 1067, 798, 'toall', 294)}`,
  bind() {
    const cmp = $('#cmp'), fs = $('#fside'), line = $('#cline'), knob = $('#cknob');
    $$('#cmp button').forEach(b => b.tabIndex = -1);
    const gs = $('#gside');
    const set = f => { f = Math.max(0, Math.min(1, f)); const x = 30 + f * 964; fs.style.clipPath = `inset(0 0 0 ${f * 964}px)`; gs.style.clipPath = `inset(0 ${964 - f * 964}px 0 0)`; line.style.left = knob.style.left = x + 'px'; };
    caught();
    set(.5);
    let drag = false, anim;
    const at = e => { const r = cmp.getBoundingClientRect(); return ((e.clientX - r.left) / r.width * 1024 - 30) / 964; };
    cmp.onpointerdown = e => { drag = true; cancelAnimationFrame(anim); cmp.setPointerCapture(e.pointerId); set(at(e)); };
    cmp.onpointermove = e => drag && set(at(e));
    cmp.onpointerup = () => drag = false;
    const sweep = () => { // slow reveal: guilt, then fair, then back to the middle
      if (RM) return set(.5);
      const pts = [[0, .5], [700, .12], [1700, .88], [2500, .5]], t0 = performance.now();
      const step = now => {
        const t = Math.max(1, now - t0); let i = pts.findIndex(p => p[0] > t); if (i < 1) return set(.5);
        const [ta, a] = pts[i - 1], [tb, b] = pts[i], k = (t - ta) / (tb - ta), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        set(a + (b - a) * e); anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    };
    $('#replay').onclick = sweep;
    $('#toall').onclick = () => go('screens');
    setTimeout(sweep, P.compare._delay || 400);
  }
};

/* ---------- the 8 fair screens (787 x 575 each) ---------- */
const NAMES = ['Equal choice', 'Counter service', 'Tip after paying', 'High contrast & keypad', 'Slide to pay', 'Number wheel', 'Who gets it', 'Hold to add'];
const opts4 = (sel, keys) => `<div class="opts">${F_OPTS.map(([a, b], i) => `<button class="opt${sel === i ? ' on' : ''}" data-i="${i}">${keys ? `<span class="key">${i}</span>` : ''}<b>${a}</b><span>${b}</span></button>`).join('')}</div>`;
const tot = v => `<div class="total"><span data-t="total">Total</span><b>${money(PRICE + v)}</b></div>`;
const SCREENS = [
  { // 1 Equal choice
    st: () => ({ sel: null }),
    html: s => `<h3>Would you like to leave a tip?</h3>${opts4(s.sel)}${tot(s.sel == null ? 0 : F_OPTS[s.sel][2])}<button class="pay${s.sel != null ? ' on' : ''}" data-pay>Pay ${money(PRICE + (s.sel == null ? 0 : F_OPTS[s.sel][2]))}</button>`,
    bind: (r, s, re, paid) => { $$('[data-i]', r).forEach(b => b.onclick = () => { s.sel = +b.dataset.i; re(); }); $('[data-pay]', r).onclick = () => s.sel != null && paid(F_OPTS[s.sel][2]); }
  },
  { // 2 Counter service: flat amounts, nothing picked, pay is always there
    st: () => ({ sel: null, other: null }),
    html: s => { const v = s.other != null ? s.other : [0, 1, 2, 3][s.sel] || 0; return `<h3>Would you like to leave a tip?</h3>
      <div class="opts">${['No tip', '$1', '$2', '$3'].map((a, i) => `<button class="opt${s.sel === i && s.other == null ? ' on' : ''}" data-i="${i}"><b style="font-size:22px">${a}</b></button>`).join('')}</div>
      ${s.other == null ? '<button class="bar" data-other>Other amount</button>' : `<div class="bar step-row" style="display:flex;justify-content:center;background:var(--pale)"><button class="circ" data-m>−</button><b style="font:600 22px/1 var(--sans);color:#1B1D21;min-width:90px;text-align:center">${money(s.other)}</b><button class="circ" data-p>+</button></div>`}
      ${tot(v)}<button class="pay grey" data-pay>Pay ${money(PRICE + v)}</button>`; },
    bind: (r, s, re, paid) => {
      $$('[data-i]', r).forEach(b => b.onclick = () => { s.sel = +b.dataset.i; s.other = null; re(); });
      $('[data-other]', r) && ($('[data-other]', r).onclick = () => { s.other = 0.5; s.sel = null; re(); });
      $('[data-m]', r) && ($('[data-m]', r).onclick = () => { s.other = Math.max(0, s.other - .25); re(); });
      $('[data-p]', r) && ($('[data-p]', r).onclick = () => { s.other = Math.min(20, s.other + .25); re(); });
      $('[data-pay]', r).onclick = () => paid(s.other != null ? s.other : [0, 1, 2, 3][s.sel] || 0);
    }
  },
  { // 3 Tip after paying
    st: () => ({}),
    html: () => `<span class="chip">✓ Paid $6.49</span><h3 style="margin-top:22px">Would you like to leave a tip?</h3>
      <div class="opts">${[['Done', '', 0], ...F_OPTS.slice(1)].map(([a, b], i) => `<button class="opt" data-i="${i}"><b>${a}</b>${b ? `<span>${b}</span>` : ''}</button>`).join('')}</div>`,
    bind: (r, s, re, paid) => $$('[data-i]', r).forEach(b => b.onclick = () => paid(+b.dataset.i ? F_OPTS[+b.dataset.i][2] : 0, true))
  },
  { // 4 High contrast & keypad
    dark: true, st: () => ({ sel: null, big: false, es: false, voice: false }),
    html: s => { const v = s.sel == null ? 0 : F_OPTS[s.sel][2], es = s.es;
      return `<div class="tools"><button data-big class="${s.big ? 'on' : ''}" aria-label="Larger text">A+</button><button data-voice class="${s.voice ? 'on' : ''}" aria-label="Read aloud">${icon.speaker}</button><button data-es class="${es ? 'on' : ''}" aria-label="Language">${icon.globe}</button></div>
      <div style="zoom:${s.big ? 1.12 : 1}"><h3 style="margin-top:64px">${es ? '¿Le gustaría dejar propina?' : 'Would you like to leave a tip?'}</h3>
      ${opts4(s.sel, true).replace('No tip', es ? 'Sin propina' : 'No tip')}
      <div class="total"><span>${es ? 'Total' : 'Total'}</span><b>${money(PRICE + v)}</b></div>
      <button class="pay${s.sel != null ? ' on' : ''}" data-pay style="${s.sel == null ? 'background:#3A3D45;color:#C9CDD4' : ''}">${es ? 'Pagar' : 'Pay'} ${money(PRICE + v)}</button>
      <div style="margin-top:12px;font:400 12px/1 var(--mono);color:#8A8E96;letter-spacing:.04em">${es ? 'TECLAS 0–3 PARA ELEGIR' : 'PRESS 0–3 ON YOUR KEYBOARD'}</div></div>`; },
    bind: (r, s, re, paid) => {
      $$('[data-i]', r).forEach(b => b.onclick = () => { s.sel = +b.dataset.i; re(); });
      $('[data-big]', r).onclick = () => { s.big = !s.big; re(); };
      $('[data-es]', r).onclick = () => { s.es = !s.es; re(); };
      $('[data-voice]', r).onclick = () => { s.voice = !s.voice; re();
        try { if (s.voice) speechSynthesis.speak(new SpeechSynthesisUtterance('Would you like to leave a tip? Press 0 for no tip, 1 for 97 cents, 2 for 1 dollar 17, 3 for 1 dollar 30.')); else speechSynthesis.cancel(); } catch (e) {} };
      $('[data-pay]', r).onclick = () => s.sel != null && paid(F_OPTS[s.sel][2]);
      r._key = e => { if (/^[0-3]$/.test(e.key)) { s.sel = +e.key; re(); } if (e.key === 'Enter' && s.sel != null) paid(F_OPTS[s.sel][2]); };
    }
  },
  { // 5 Slide to pay
    st: () => ({ tip: .97 }),
    html: s => `<h3>Would you like to leave a tip?</h3>
      <div style="display:flex;align-items:center;justify-content:space-between;height:72px;margin-top:24px;padding:0 24px;border-radius:12px;background:var(--opt)">
        <span style="font:500 16.4px/1 var(--sans);color:#5c5c5c">Tip amount</span>
        <span class="step-row"><button data-m style="font:500 23px/1 var(--sans);width:32px">−</button><b style="font:600 32.8px/1 var(--sans);min-width:110px;text-align:center">${money(s.tip)}</b><button data-p style="font:500 23px/1 var(--sans);width:32px">+</button></span></div>
      <div class="slide" data-v="0"><div class="fill"></div><div class="knob">→</div><span>Slide to pay, no tip</span><b>${money(PRICE)}</b></div>
      <div class="slide" data-v="1"><div class="fill"></div><div class="knob">→</div><span>Slide to pay with ${money(s.tip)} tip</span><b>${money(PRICE + s.tip)}</b></div>`,
    bind: (r, s, re, paid) => {
      $('[data-m]', r).onclick = () => { s.tip = Math.max(.25, +(s.tip - .25).toFixed(2)); re(); };
      $('[data-p]', r).onclick = () => { s.tip = Math.min(10, +(s.tip + .25).toFixed(2)); re(); };
      $$('.slide', r).forEach(tr => {
        const k = $('.knob', tr), fill = $('.fill', tr); let x0 = null, max = 0;
        k.onpointerdown = e => { k.setPointerCapture(e.pointerId); const rr = tr.getBoundingClientRect(); max = tr.offsetWidth - 72; x0 = e.clientX; tr._scale = tr.offsetWidth / rr.width; k.style.transition = fill.style.transition = 'none'; };
        k.onpointermove = e => { if (x0 == null) return; const dx = Math.max(0, Math.min(max, (e.clientX - x0) * tr._scale)); k.style.transform = `translateX(${dx}px)`; fill.style.width = 72 + dx + 'px'; k._dx = dx; };
        k.onpointerup = () => { if (x0 == null) return; x0 = null; if ((k._dx || 0) > max * .92) return paid(+tr.dataset.v ? s.tip : 0); k.style.transition = fill.style.transition = 'transform .3s, width .3s'; k.style.transform = ''; fill.style.width = '72px'; };
      });
    }
  },
  { // 6 Number wheel
    st: () => ({ i: 0 }),
    html: s => { const vals = Array.from({ length: 11 }, (_, k) => k * .5);
      return `<h3>Would you like to leave a tip?</h3>
      <div style="display:flex;align-items:center;justify-content:center;gap:60px;margin-top:24px"><button class="circ big" data-m aria-label="Less">−</button>
        <div class="wheel" data-w><div class="hi"></div><ul style="transform:translateY(${-s.i * 58}px)">${vals.map((v, k) => `<li class="${k === s.i ? 'on' : Math.abs(k - s.i) === 1 ? 'near' : Math.abs(k - s.i) === 2 ? 'far' : ''}">${money(v)}</li>`).join('')}</ul></div>
        <button class="circ big" data-p aria-label="More">+</button></div>
      <div style="text-align:center;margin-top:14px;font:400 14px/1 var(--sans);color:#55554F">Starts at $0.00</div>
      ${tot(s.i * .5)}<button class="pay on" data-pay>Pay ${money(PRICE + s.i * .5)}</button>`; },
    bind: (r, s, re, paid) => {
      const mv = d => { s.i = Math.max(0, Math.min(10, s.i + d)); re(); };
      $('[data-m]', r).onclick = () => mv(-1); $('[data-p]', r).onclick = () => mv(1);
      const w = $('[data-w]', r); let y0 = null;
      w.onwheel = e => { e.preventDefault(); mv(e.deltaY > 0 ? 1 : -1); };
      w.onpointerdown = e => { y0 = e.clientY; w.setPointerCapture(e.pointerId); };
      w.onpointermove = e => { if (y0 == null) return; const d = Math.round((y0 - e.clientY) / 30); if (d) { y0 = e.clientY; s.i = Math.max(0, Math.min(10, s.i + d)); $('ul', w).style.transform = `translateY(${-s.i * 44}px)`; $$('li', w).forEach((li, k) => li.className = k === s.i ? 'on' : Math.abs(k - s.i) === 1 ? 'near' : ''); } };
      w.onpointerup = () => { y0 = null; re(); };
      $('[data-pay]', r).onclick = () => paid(s.i * .5);
    }
  },
  { // 7 Who gets it
    st: () => ({ sel: null, split: 50 }),
    html: s => { const v = s.sel == null ? 0 : F_OPTS[s.sel][2], k = v * s.split / 100;
      return `<h3>Would you like to leave a tip?</h3>${opts4(s.sel)}
      <div class="split"><div class="lbl">Who gets your tip?</div>
        <div class="row"><div>Kitchen<b>${money(k)}</b></div><div>Front counter<b>${money(v - k)}</b></div></div>
        <input type="range" min="0" max="100" value="${s.split}" data-s aria-label="Split between kitchen and front counter"></div>
      ${tot(v)}<button class="pay on" data-pay>Pay ${money(PRICE + v)}</button>`; },
    bind: (r, s, re, paid) => {
      $$('[data-i]', r).forEach(b => b.onclick = () => { s.sel = +b.dataset.i; re(); });
      $('[data-s]', r).oninput = e => { s.split = +e.target.value; const v = s.sel == null ? 0 : F_OPTS[s.sel][2], k = v * s.split / 100; const bs = $$('.row b', r); bs[0].textContent = money(k); bs[1].textContent = money(v - k); };
      $('[data-pay]', r).onclick = () => paid(s.sel == null ? 0 : F_OPTS[s.sel][2]);
    }
  },
  { // 8 Hold to add
    st: () => ({ v: 0 }),
    html: s => `<h3>Would you like to leave a tip?</h3>
      <div style="display:flex;align-items:center;justify-content:center;gap:60px;margin-top:16px">
        <div style="text-align:center"><div data-amt style="font:600 52px/1.1 var(--sans)">${money(s.v)}</div>
          <div style="font:400 12px/1 var(--sans);color:#55554F;margin-top:6px">+$0.50 every second</div>
          <div class="step-row" style="justify-content:center;gap:8px;margin-top:14px"><button class="mini r" data-m>−</button><button class="mini r" data-p>+</button><button class="mini" data-z>Reset to $0</button></div></div>
        <div class="hold"><svg viewBox="0 0 130 130"><circle cx="65" cy="65" r="60" fill="none" stroke="#D4ECEC" stroke-width="9"/><circle data-ring cx="65" cy="65" r="60" fill="none" stroke="#4E90AA" stroke-width="9" stroke-linecap="round" stroke-dasharray="377" stroke-dashoffset="377" transform="rotate(-90 65 65)"/></svg><button data-hold>Hold<small>to add</small></button></div></div>
      ${tot(s.v)}<div class="twin"><button data-pay0>Pay without tip · ${money(PRICE)}</button><button data-pay1 class="${s.v ? 'on' : ''}" ${s.v ? '' : 'disabled'}>Pay with tip · ${money(PRICE + s.v)}</button></div>`,
    bind: (r, s, re, paid) => {
      const set = v => { s.v = Math.max(0, Math.min(10, v)); re(); };
      $('[data-m]', r).onclick = () => set(s.v - .5); $('[data-p]', r).onclick = () => set(s.v + .5); $('[data-z]', r).onclick = () => set(0);
      const ring = $('[data-ring]', r), h = $('[data-hold]', r); let raf, t0;
      const tick = now => { const k = (now - t0) / 1000; ring.setAttribute('stroke-dashoffset', 377 * (1 - (k % 1))); const add = Math.floor(k) * .5;
        $('[data-amt]', r).textContent = money(Math.min(10, s.v + add)); raf = requestAnimationFrame(tick); h._add = add; };
      h.onpointerdown = e => { h.setPointerCapture(e.pointerId); t0 = performance.now(); h._add = 0; raf = requestAnimationFrame(tick); };
      h.onpointerup = h.onpointercancel = () => { cancelAnimationFrame(raf); ring.setAttribute('stroke-dashoffset', 377); set(s.v + (h._add || 0)); };
      $('[data-pay0]', r).onclick = () => paid(0); $('[data-pay1]', r).onclick = () => s.v && paid(s.v);
    }
  }
];
const screenStatic = n => { const sc = SCREENS[n - 1], s = sc.st(); return `<div class="s${sc.dark ? ' dark-s' : ''}" style="background:${sc.dark ? '#202020' : n === 3 ? '#F4F5F7' : '#fff'}">${sc.html(s)}</div>`; };

const CZ = .92; // gallery cards are drawn at 92%
P.screens = {
  bg: '#FAFAF4', tall: 2900, step: 'YOUR TURN', html: () => {
    const done = Object.keys(S.rated).length;
    return `<div class="ghead">${chrome('YOUR TURN')}
      <h1 class="abs gtitle" aria-label="Try all fair screens">${D('gallery', { left: 48, base: 64 + 1.193 * 96, color: '#4E90AA' })}</h1>
      <div class="abs count">${done} / 8 RATED</div><div class="abs cbar"><b style="width:${done / 8 * 100}%"></b></div>
      <a class="abs mono-link" href="#your-move" style="right:48px;top:158px;font-size:10px">I'm done → your move</a></div>
      <div class="cards">${NAMES.map((n, i) => `<a class="card" href="#screen-${i + 1}" style="left:${[48, 1392 - 664 * CZ][i % 2] / CZ}px;top:${(64 + Math.floor(i / 2) * (582 * CZ + 112)) / CZ}px" aria-label="Try ${n}">
        <div class="thumb"><div class="in">${screenStatic(i + 1)}</div></div>
        ${D('card-' + (i + 1), { left: 18, base: 514, color: '#202020', cls: 'name' })}
        <span class="foot${S.rated[i + 1] ? ' rated' : ''}">${S.rated[i + 1] ? '✓ RATED' : 'TRY IT →'}</span></a>`).join('')}</div>`;
  },
  bind() {
    let cur = document.querySelector('.cursor');
    if (!cur) { cur = document.createElement('div'); cur.className = 'cursor'; cur.textContent = 'TRY IT →'; document.body.append(cur); }
    $$('.card').forEach(c => {
      c.onpointerenter = () => { cur.textContent = c.querySelector('.foot').classList.contains('rated') ? 'TRY AGAIN →' : 'TRY IT →'; cur.classList.add('on'); };
      c.onpointerleave = () => cur.classList.remove('on');
      c.onpointermove = e => { cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px'; };
    });
  }
};

const RATE_WORDS = { fair: ['Pressured', 'A bit pushed', 'In between', 'Pretty free', 'Totally free'], easy: ['Confusing', 'Took effort', 'Okay', 'Easy', 'Effortless'] };
// a 1-5 meter: bars get taller to the right; hovering previews, tapping fills up to your answer
const meter = (q, label, words, top) => `<div class="meter" style="top:${top}px" data-q="${q}">
  <div class="mq-h"><h5 id="mh-${q}">${label}</h5><span class="word" aria-live="polite"></span></div>
  <div class="bars" role="radiogroup" aria-labelledby="mh-${q}">${words.map((w, i) => `<button role="radio" aria-checked="false" aria-label="${i + 1} of 5, ${w}" data-v="${i + 1}" tabindex="${i ? -1 : 0}" style="height:${44 + i * 14}px"><i>${i + 1}</i></button>`).join('')}</div>
  <div class="rends"><span>${words[0]}</span><span>${words[4]}</span></div></div>`;
function screenPage(n) {
  const name = NAMES[n - 1].toUpperCase();
  return {
    bg: '#FAFAF4', step: 'YOUR TURN', html: () => `
      <a class="abs mono-link" href="#screens" style="left:48px;top:76px;text-decoration:none">← All 8 screens</a>
      ${D('title-' + n, { left: 48, base: fy(102, 40) - 2, color: '#4E90AA' })}
      <div class="tablet" style="left:48px;top:180px;width:843px;height:631px">
        <div class="depth" style="left:16px;top:16px;width:843px;height:631px;background:#B5B5AF;border-radius:44px"></div>
        <div class="frame" style="border-radius:44px"></div>
        <div class="scr" id="scr" style="left:28px;top:28px;width:787px;height:575px;border-radius:22px;background:#fff"></div></div>
      <div class="rcard" id="rc">
        <div class="rk">YOUR TAKE · 2 TAPS</div>
        ${meter('fair', 'Did it feel fair?', RATE_WORDS.fair, 60)}
        ${meter('easy', 'Was it easy to use?', RATE_WORDS.easy, 248)}
        <button class="tbtn" id="saveNext" style="left:27px;top:440px" disabled>Save &amp; next screen →</button></div>`,
    bind() {
      const sc = SCREENS[n - 1], box = $('#scr');
      let s = sc.st(), root;
      const paid = (tip, after) => {
        root.insertAdjacentHTML('beforeend', `<div class="done"><div class="tick"></div><h4>${after ? (tip ? 'Tip added' : 'All set') : 'Paid ' + money(PRICE + tip)}</h4><p>${tip ? 'Tip ' + money(tip) : 'No tip'} · nobody was watching</p><p style="font-size:14px">Now rate it on the right →</p><button class="again">TRY IT AGAIN</button></div>`);
        $('.again', root).onclick = () => { s = sc.st(); draw(); };
        $('#rc').classList.remove('nudge'); void $('#rc').offsetWidth; $('#rc').classList.add('nudge');
      };
      const draw = () => {
        box.innerHTML = `<div class="s${sc.dark ? ' dark-s' : ''}" style="background:${sc.dark ? '#202020' : n === 3 ? '#F4F5F7' : '#fff'}">${sc.html(s)}</div>`;
        root = box.firstChild; sc.bind(root, s, draw, paid);
      };
      draw();
      keyHandler = e => root._key && root._key(e);
      const r = S.rated[n] ? { ...S.rated[n] } : {};
      const btn = $('#saveNext');
      const next = () => { for (let k = 1; k <= 8; k++) { const m = (n - 1 + k) % 8 + 1; if (!S.rated[m] && m !== n) return m; } return null; };
      const paint = (m, v, cls) => $$('.bars button', m).forEach(x => x.classList.toggle(cls, +x.dataset.v <= v));
      const sync = () => {
        $$('.meter').forEach(m => { const q = m.dataset.q, v = r[q] || 0;
          paint(m, v, 'on');
          $$('.bars button', m).forEach(x => { x.setAttribute('aria-checked', +x.dataset.v === v); x.tabIndex = (v ? +x.dataset.v === v : x.dataset.v === '1') ? 0 : -1; });
          $('.word', m).textContent = v ? RATE_WORDS[q][v - 1] : ''; m.classList.toggle('set', !!v); });
        const was = btn.disabled; btn.disabled = !(r.fair && r.easy);
        if (was && !btn.disabled) btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06) rotate(-1deg)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' });
        btn.innerHTML = next() ? 'Save &amp; next screen →' : 'Save &amp; see all 8 →';
      };
      $$('.meter').forEach(m => {
        const q = m.dataset.q, bs = $$('.bars button', m);
        const pick = v => { r[q] = v; sync(); const b = bs[v - 1]; b.focus({ preventScroll: true });
          b.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-8px)' }, { transform: 'translateY(0)' }], { duration: 300, easing: 'cubic-bezier(.3,1.6,.5,1)' }); };
        bs.forEach(b => {
          b.onclick = () => pick(+b.dataset.v);
          b.onpointerenter = () => { paint(m, +b.dataset.v, 'pre'); $('.word', m).textContent = RATE_WORDS[q][b.dataset.v - 1]; };
          b.onkeydown = e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
            if (d) { e.preventDefault(); e.stopPropagation(); pick(Math.max(1, Math.min(5, (r[q] || 0) + d))); } };
        });
        $('.bars', m).onpointerleave = () => { paint(m, 0, 'pre'); $('.word', m).textContent = r[q] ? RATE_WORDS[q][r[q] - 1] : ''; };
      });
      btn.onclick = () => { S.rated[n] = r; save(); const m = next(); go(m ? 'screen-' + m : 'screens'); };
      sync();
    }
  };
}
for (let n = 1; n <= 8; n++) P['screen-' + n] = screenPage(n);

P['your-move'] = {
  bg: '#FAFAF4', step: 'YOUR MOVE', html: () => `
    <h1 class="abs mtitle" aria-label="Design the difference">${[...'DESIGN THE DIFFERENCE'].map((c, i) => c === ' ' ? ' ' : `<span class="lt${c === 'I' ? ' tapeI tr' : ''}" aria-hidden="true">${c}</span>`).join('')}</h1>
    <div class="mcard" style="left:48px">${D('share', { left: 39, base: 128, color: '#202020' })}
      <p>Send it to a friend before their next coffee</p>
      <button class="abs mono-link" id="copy" style="left:39px;top:360px;height:22px;line-height:22px;font-size:15px;text-transform:uppercase">Copy link →</button></div>
    <div class="mcard" style="left:732px">${D('challenge', { left: 39, base: 128, color: '#202020' })}
      <p>Redesign your own fair tip screen</p>
      ${tbtn('Join the challenge →', 39, 322, 'join', 296)}</div>
    <a class="abs mono-link" href="#landing" style="left:48px;top:836px;font-size:10px">↺ Start over</a>
    <a class="abs mono-link" href="${LINKS.dp}" target="_blank" rel="noopener" style="right:48px;top:836px;font-size:10px">deceptive.design ↗</a>`,
  bind() {
    liftLetters($('.mtitle'), $$('.mtitle .lt'), 18);
    $('#copy').onclick = async () => { const url = location.href.split('#')[0] + '#landing';
      try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { toast(url); } };
    $('#join').onclick = () => LINKS.challenge ? open(LINKS.challenge, '_blank') : toast('Challenge link coming soon');
  }
};

/* ---------- intro (type-only motion, 14.6 s) played over the guilt screen ---------- */
function playIntro(opts) {
  const total = 14.6;
  const term = $('#term');
  if (!RM) K(term, total, [[12.7, { opacity: 0, transform: 'scale(.96)' }, 'cubic-bezier(.2,0,.2,1)'], [13.0, { opacity: 1, transform: 'scale(.98)' }], [13.4, { opacity: 1, transform: 'scale(1)' }]]);
  K($('.caption'), total, [[12.7, { opacity: 0 }], [13.2, { opacity: 1 }]]);
  const ov = overlay(false, total, ov => {
    ov.insertAdjacentHTML('beforeend', `<a class="home" href="#landing">No tricks, just tips</a><button class="skip" id="skip">SKIP →</button>`);
    const add = h => { ov.insertAdjacentHTML('beforeend', h); return ov.lastElementChild; };
    const rise = (el, a, b, c, d) => K(el, total, [[a, { opacity: 0, transform: 'translateY(24px)' }, 'cubic-bezier(.2,0,.2,1)'], [b, { opacity: 1, transform: 'translateY(0)' }], [c, { opacity: 1, transform: 'translateY(0)' }, 'cubic-bezier(.6,0,.8,.4)'], [d, { opacity: 0, transform: 'translateY(-24px)' }]]);
    const cream = '#FAFAF4', yel = '#F3D250';
    [[.2, .5], [2.25, .5], [5.9, .6], [9.1, .9]].forEach(([t, d]) => SFX.at(t, () => SFX.whoosh(d)));
    [4.3, 4.55, 4.8, 5.05, 5.3].forEach(t => SFX.at(t, SFX.tick));            // price rolls up
    [7.5, 8.2, 8.7].forEach(t => SFX.at(t, SFX.thump));                       // 1 person, 2, 4
    SFX.at(7.7, () => SFX.murmur(2.4));                                       // the line behind you
    SFX.at(10.6, SFX.pop);                                                    // Add a tip?
    rise(add(D('walk', { cx: 720, base: 478, color: cream })), .2, .7, 1.95, 2.25);
    rise(add(D('order', { cx: 720, base: 478, color: cream })), 2.25, 2.75, 4.0, 4.3);
    const price = add(`<div class="abs" style="left:482px;top:335px;width:478px;height:230px;overflow:hidden"><div class="abs" style="left:0;top:-920px;width:478px;height:1150px"></div></div>`);
    ['$0.00', '$1.29', '$2.99', '$4.79', '$6.49'].forEach((v, i) => price.firstChild.insertAdjacentHTML('beforeend', D('price' + v, { cx: 239, base: i * 230 + 189, color: yel })));
    K(price, total, [[4.3, { opacity: 0 }], [4.5, { opacity: 1 }], [5.7, { opacity: 1 }], [5.9, { opacity: 0 }]]);
    K(price.firstChild, total, [[4.3, { transform: 'translateY(920px)' }, 'cubic-bezier(.3,0,.2,1)'], [5.3, { transform: 'translateY(0)' }]]);
    const turn = add(`<div class="abs" style="left:0;top:0;width:1440px;height:900px;perspective:900px"><div style="position:absolute;inset:0">${D('turns1', { cx: 720, base: 444, color: cream })}${D('turns2', { cx: 720, base: 535, color: cream })}</div></div>`);
    K(turn, total, [[5.9, { opacity: 0 }], [6.1, { opacity: 1 }], [7.2, { opacity: 1 }], [7.5, { opacity: 0 }]]);
    K(turn.firstChild, total, [[5.9, { transform: 'rotateY(85deg)' }, 'cubic-bezier(.2,0,.2,1)'], [6.8, { transform: 'rotateY(0deg)' }]]);
    [['p1', 7.5, 7.65, 8.2], ['p2', 8.2, 8.21, 8.7], ['p4', 8.7, 8.71, 9.1]].forEach(([k, a, b, c]) =>
      K(add(D(k, { cx: 720, base: 478, color: yel })), total, [[a, { opacity: 0 }], [b, { opacity: 1 }], [c, { opacity: 0 }]]));
    const crowd = add('<div class="abs" style="inset:0"></div>');
    [['behindyou', 44, 69, 110, 7.7, 155.8, 89], ['waiting', 60, 1045, 120, 7.86, -116.3, 84], ['inline', 52, 100, 690, 8.02, 156.1, -74.5], ['behindyou', 40, 1007, 700, 8.18, -104.7, -75.6],
     ['waiting', 32, 422, 40, 8.34, 69.7, 110.3], ['inline', 34, 766, 800, 8.5, -24.5, -102.8], ['behindyou', 36, 46, 400, 8.66, 166.7, 9], ['waiting', 46, 1153, 420, 8.82, -141, 2]]
      .forEach(([w, sz, x, y, t0, dx, dy]) => {
        crowd.insertAdjacentHTML('beforeend', D(`crowd-${w}-${sz}`, { left: x, base: fy(y, sz), color: '#8A8A84' }));
        K(crowd.lastElementChild, total, [[t0, { opacity: 0, transform: 'translate(0,0)' }], [t0 + .3, { opacity: .75 }], [10.3, { opacity: .75, transform: `translate(${dx}px,${dy}px)` }]]);
      });
    K(crowd, total, [[7.7, { opacity: 1 }], [10.3, { opacity: 1 }], [10.31, { opacity: 0 }]]);
    const every = add(D('everyone', { cx: 720, base: 472, color: cream }));
    every.style.transformOrigin = '50% 60%';
    K(every, total, [[9.1, { opacity: 0, transform: 'scale(1)' }], [9.25, { opacity: 1 }], [10.3, { opacity: 1, transform: 'scale(1.3)' }], [10.31, { opacity: 0, transform: 'scale(1.3)' }]]);
    const ask = add(`<div class="abs" style="left:0;top:402px;width:1440px;text-align:center;font:600 96px/1 var(--sans);color:${cream}">Add a tip?</div>`);
    K(ask, total, [[10.6, { opacity: 0 }], [10.61, { opacity: 1 }], [12.35, { opacity: 1 }], [12.36, { opacity: 0 }]]);
    K($('.bg', ov), total, [[12.7, { opacity: 1 }], [12.71, { opacity: 0 }]]);
    $$('.home,.skip', ov).forEach(el => K(el, total, [[12.7, { opacity: 1 }], [12.71, { opacity: 0 }]]));
    tapeRoll(ov, total, { x0: Math.min(-258, -bleed() - 70), x1: Math.max(1722, 1440 + bleed() + 70), ...TAPE, t: [11.4, 12.7, 13.1, 14.4] });
    $('#skip', ov).onclick = () => { clearTimeout(ov._t); SFX.clear(); ov.remove(); stage.getAnimations({ subtree: true }).forEach(a => { try { a.finish(); } catch (e) {} }); finish(); };
  }, () => finish());
  function finish() { history.replaceState(null, '', '#guilt'); current = 'guilt'; }
  return ov;
}
/* bridge (rate -> fair) and spot (rate2 -> compare): words, tape, then the page shows through */
function playBridge(kind) {
  const spot = kind === 'spot', total = spot ? 4.2 : 6;
  overlay(spot ? 'COMPARE' : 'TRY FAIR', total, ov => {
    const add = h => { ov.insertAdjacentHTML('beforeend', h); return ov.lastElementChild; };
    const inOut = (el, a, b, c, d, hard) => K(el, total, [[a, { opacity: 0, transform: 'translateY(24px)' }, 'cubic-bezier(.2,0,.2,1)'], [b, { opacity: 1, transform: 'translateY(0)' }], [c, { opacity: 1, transform: 'translateY(0)' }, hard ? 'steps(1,end)' : 'cubic-bezier(.6,0,.8,.4)'], [d, hard ? { opacity: 0, transform: 'translateY(0)' } : { opacity: 0, transform: 'translateY(-24px)' }]]);
    (spot ? [.35] : [.2, .65, 2.15]).forEach(t => SFX.at(t, () => SFX.whoosh(.45)));
    if (spot) inOut(add(D('spot', { cx: 720, base: 477, color: '#F3D250' })), .35, .7, 1.85, 1.86, true);
    else {
      inOut(add(D('same-cafe', { left: 316, base: 477, color: '#FAFAF4' })), .2, .6, 1.8, 2.05);
      inOut(add(D('same-coffee', { left: 707, base: 477, color: '#FAFAF4' })), .65, 1.05, 1.85, 2.1);
      inOut(add(D('different', { cx: 720, base: 477, color: '#F3D250' })), 2.15, 2.5, 3.65, 3.66, true);
    }
    const t = spot ? [1.05, 2.35, 2.7, 4.0] : [2.85, 4.15, 4.5, 5.8];
    K($('.bg', ov), total, [[t[1], { opacity: 1 }, 'cubic-bezier(.2,0,.2,1)'], [t[1] + .3, { opacity: 0 }]]);
    $$('.home,.step,.skip', ov).forEach(el => K(el, total, [[t[1], { opacity: .4 }], [t[1] + .3, { opacity: 0 }]]));
    tapeRoll(ov, total, { x0: Math.min(-258, -bleed() - 70), x1: Math.max(1722, 1440 + bleed() + 70), ...TAPE, t });
    setPage('#333532'); const back = current; ov._bg = setTimeout(() => current === back && setPage(P[back].bg), RM ? 0 : t[1] * 1000 + 150);
  });
  if (spot) P.compare._delay = total * 1000 + 200;
}

/* ---------- router ---------- */
let current = null, pending = null, keyHandler = null;
function go(name, trans) { pending = trans || null; if (location.hash === '#' + name) render(name); else location.hash = name; }
function fit() {
  const p = P[current] || P.landing;
  const W = document.documentElement.clientWidth, H = document.documentElement.clientHeight;
  const z = p.tall ? W / 1440 : Math.min(W / 1440, H / 900);
  stage.style.zoom = z;
  stage.style.setProperty('--bl', Math.min(bleed(), 48) + 'px'); // landing corners drift out toward the window edge
  fitTitle();
  $$('.lt').forEach(l => l._cx = null);
}
// landing headline: N lines up with the DP logo's left edge, S with the right edge of the JUMP TO stickers
function fitTitle() {
  const w = $('.hwrap'), lts = $$('.ttl .lt'); if (!w || !lts.length) return;
  w.style.transform = 'none';
  const z = parseFloat(stage.style.zoom) || 1, sl = stage.getBoundingClientRect().left, bl = Math.min(bleed(), 48);
  let a = Infinity, b = -Infinity;
  lts.forEach(l => { const r = l.getBoundingClientRect(); a = Math.min(a, (r.left - sl) / z); b = Math.max(b, (r.right - sl) / z); });
  const L = 41 - bl, R = 1384 + bl, k = (R - L) / (b - a);
  w.style.transform = `translate(${L - a * k}px, ${405 - 405 * k}px) scale(${k})`;
  stage.style.setProperty('--hk', k);
}
function render(name) {
  if (name === 'intro') { const o = { intro: true }; build('guilt', o); playIntro(o); current = 'intro'; return; }
  if (!P[name]) name = 'landing';
  build(name, {});
  const t = pending; pending = null;
  if (t) playBridge(t);
  P.compare._delay = 0;
}
function build(name, opts) {
  const p = P[name];
  current = name; keyHandler = null; SFX.clear();
  stage.getAnimations({ subtree: true }).forEach(a => a.cancel());
  document.querySelector('.cursor')?.classList.remove('on');
  document.documentElement.style.setProperty('--page', p.bg);
  view.classList.toggle('tall', !!p.tall);
  stage.style.height = (p.tall || 900) + 'px';
  stage.className = p.ui || '';
  stage.innerHTML = (p.tall || p.noChrome ? '' : chrome(p.step)) + p.html();
  fit(); scrollTo(0, 0);
  p.bind(opts);
  document.title = 'No Tricks, Just Tips · ' + ({ landing: 'Start', guilt: 'Try it', rate: 'How much pressure?', fair: 'Try fair', 'rate-fair': 'How much pressure?', compare: 'See the difference', screens: 'Try all fair screens', 'your-move': 'Your move' }[name] || NAMES[+name.split('-')[1] - 1]);
}
{ const b = document.createElement('button'); b.id = 'snd';
  const lab = () => { b.textContent = SFX.isOn() ? 'SOUND ON' : 'SOUND OFF'; b.setAttribute('aria-pressed', SFX.isOn()); };
  lab(); b.onclick = () => { SFX.toggle(); lab(); SFX.click(); }; document.body.append(b); }
addEventListener('hashchange', () => render(location.hash.slice(1) || 'landing'));
addEventListener('resize', fit);
addEventListener('keydown', e => keyHandler && keyHandler(e));
render(location.hash.slice(1) || 'landing');
}
