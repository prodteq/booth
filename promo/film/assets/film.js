/* Booth's own records and covers, the same code as booth.html, so every song looks the same as in the app */
const PAL = [['#c9301c', '#fff', '#ffc94a', '#1d2a5e', '#b52814', '#ffc94a'], ['#1f3fd1', '#fff', '#ff8ac6', '#ffd21c', '#1f3fd1', '#ff8ac6'],
  ['#f2b705', '#1c1630', '#d93a22', '#1e6b5a', '#14503f', '#f2b705'], ['#0f5a43', '#fff', '#ff8f5a', '#f6c7dd', '#0b4634', '#ff8f5a'],
  ['#ff9ac6', '#2a0f2c', '#d92b1c', '#1c4fd8', '#1b3fbf', '#ff9ac6'], ['#43175c', '#fff', '#ff6a45', '#3ad0b1', '#43175c', '#ff6a45'],
  ['#8fd0f5', '#10233f', '#f0492b', '#ffe14d', '#10233f', '#8fd0f5'], ['#c5dc3c', '#1b2a12', '#1f3fd1', '#ff6a45', '#1f3fd1', '#c5dc3c']];
const look = id => { let h = 2166136261; for (const c of String(id || '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h >>>= 0; return {c: PAL[h % 8], k: (h >>> 8) % 6}; };
const LABELS = [
  (p, q) => { const at = n => `${(100 + 60 * Math.cos(n * Math.PI / 8)).toFixed(1)} ${(100 + 60 * Math.sin(n * Math.PI / 8)).toFixed(1)}`; let g = ''; for (let n = 0; n < 16; n += 2) g += `<path d="M100 100L${at(n)}L${at(n + 1)}z" fill="${p}"/>`; return g; },
  (p, q, f) => `<circle cx="100" cy="100" r="32" fill="${p}"/><circle cx="100" cy="100" r="22" fill="${f}"/><circle cx="100" cy="100" r="12" fill="${q}"/>`,
  (p, q) => `<path d="M56 100h88v44H56z" fill="${p}"/><circle cx="100" cy="100" r="20" fill="${q}"/>`,
  (p, q) => { let g = ''; for (let n = 0; n < 16; n++) if ((n + (n >> 2)) % 2) g += `<path d="M${56 + n % 4 * 22} ${56 + (n >> 2) * 22}h22v22h-22z" fill="${p}"/>`; return g; },
  (p, q) => { let g = ''; for (let n = 0; n < 16; n++) g += `<circle cx="${67 + n % 4 * 22}" cy="${67 + (n >> 2) * 22}" r="7" fill="${(n + (n >> 2)) % 2 ? p : q}"/>`; return g; },
  (p, q) => { let g = ''; for (let n = 0; n < 6; n++) g += `<ellipse cx="100" cy="77" rx="9" ry="18" fill="${n % 2 ? p : q}" transform="rotate(${n * 60} 100 100)"/>`; return g; }
];
const rec = id => { const {c, k} = look(id), ring = n => `<circle cx="100" cy="100" r="${n}"/>`; return `<svg class="rec" viewBox="0 0 200 200" aria-hidden="true"><g class="lb"><path d="M54 54h92v92H54z" fill="${c[0]}"/>${LABELS[k](c[2], c[3], c[0])}</g><circle cx="100" cy="100" r="70.5" fill="none" stroke="#121214" stroke-width="57"/><circle cx="100" cy="100" r="98" fill="none" stroke="#ffffff24" stroke-width="1.5"/><g fill="none" stroke="#2c2c30" stroke-width="1.2">${[92, 83, 74, 65, 56].map(ring).join('')}</g><path d="M31 62a79 79 0 0 1 37-35M169 138a79 79 0 0 1-37 35" stroke="#ffffff26" stroke-width="9" fill="none"/><circle cx="100" cy="100" r="4" fill="#f4f4f3"/></svg>`; };
const art = id => { const {c, k} = look(id); return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="${c[0]}"/><g transform="translate(-140 -140) scale(2.4)">${LABELS[k](c[2], c[3], c[0])}</g><circle cx="100" cy="100" r="150" fill="none" stroke="${c[3]}" stroke-width="2" opacity=".35"/></svg>`); };
const S = {neon: ['bthNeonMon3', 'Neon Monsoon', 'Kavya & The Tides'], sat: ['bthSatSate0', 'Saturday Satellite', 'Lumen Park'], dil: ['bthDilDisc2', 'Dil Disco Dil', 'Arjun Kaze'],
  dil2: ['bthDilDisc3', 'Dil Disco Dil (Night Version)', 'Arjun Kaze'], disco: ['bthDisDild0', 'Disco Dildaar', 'The Rangeela Club'], dhad: ['bthDhadke00', 'Dil Dhadke Disco', 'Meher & Co.'],
  gully: ['bthGullyDi5', 'Gully Disco', 'DJ Rasa'], chai: ['bthChaiMid1', 'Chai at Midnight', 'Mira Sol'], mango: ['bthMangoMo0', 'Mango Moonlight', 'Tara Vale']};
const $ = s => document.querySelector(s);
/* one script for both formats: 16:9 (index.html) and 9:16 (vertical.html) */
const ROOT = document.getElementById('root'), FW = +ROOT.dataset.width, FH = +ROOT.dataset.height, V = FH > FW;
const pick = (h, v) => V ? v : h;

/* screens: the real Booth pages in a browser preview (?iframes), still pictures of them in the render */
const LIVE = new URLSearchParams(location.search).has('iframes');
for (const el of document.querySelectorAll('.screen[data-png]')) {
  const w = parseInt(el.style.width), h = parseInt(el.style.height);
  const m = document.createElement(LIVE ? 'iframe' : 'img');
  m.src = LIVE ? el.dataset.src : el.dataset.png; m.style.width = w + 'px'; m.style.height = h + 'px'; m.alt = ''; m.setAttribute('aria-hidden', 'true'); if (LIVE) m.setAttribute('tabindex', '-1');
  el.inert = true;
  el.append(m);
}

/* built parts */
$('#mark').innerHTML = rec(S.neon[0]); $('#g4rec').innerHTML = rec(S.neon[0]);
const songRow = (s, dur) => `<li class="row" style="grid-template-columns:64px minmax(0,1fr) auto"><img class="th" src="${art(s[0])}" alt=""><div class="meta"><b>${s[1]}</b><span>${s[2]} · ${dur}</span></div><div class="acts"><span class="btn sm go" style="min-height:36px">Add</span></div></li>`;
$('#r4').innerHTML = [[S.dil, '3:28'], [S.dil2, '4:14'], [S.disco, '3:16'], [S.dhad, '3:31']].map(([s, d]) => songRow(s, d)).join('');
const qRow = (s, sub, more = '') => `<li class="row" style="position:absolute;left:0;right:0;--hf:${look(s[0]).c[0]};--hi:${look(s[0]).c[1]}" ${more}>${rec(s[0])}<div class="meta"><b>${sub.nx ? '<span class="nx">Next</span>' : ''}${s[1]}</b><span>${sub.ap ? '<span class="ap">Auto</span>' : ''}${sub.t}</span></div><div class="acts"></div></li>`;
$('#r6').innerHTML = qRow(S.dil, {nx: 1, t: 'for Priya · Arjun Kaze'}, 'id="q6a" style="top:0"') + qRow(S.chai, {t: 'Mira Sol'}, 'id="q6b" style="top:58px"') + qRow(S.mango, {nx: 1, ap: 1, t: 'Tara Vale'}, 'id="q6c" style="top:0"');
for (const r of document.querySelectorAll('#r6 .row')) r.style.cssText += ';position:absolute;left:0;right:0';
$('#q6a').style.top = '0'; $('#q6b').style.top = '58px'; $('#q6c').style.top = '0';
const STY = [['Blend', 'Smooth fade'], ['Layer', 'Next song starts first'], ['Quick', '2-second swap'], ['Cut', 'Instant'], ['Drop', 'Fade, then slam'], ['Slow-mo', 'Wind it down']];
$('#ch5').innerHTML = STY.map(([b, s], i) => `<div class="chip" id="c5${i}"><b>${b}</b><small>${s}</small></div>`).join('');
$('#aA').style.backgroundImage = `url("${art(S.neon[0])}")`; $('#nA').textContent = S.neon[1]; $('#rA').textContent = S.neon[2];
$('#aB').style.backgroundImage = `url("${art(S.sat[0])}")`; $('#nB').textContent = S.sat[1]; $('#rB').textContent = S.sat[2];
/* reactions and phone lights on the TV: fixed paths, no randomness */
/* the six reaction pads, cut from the real phone capture, so no emoji font is needed */
let fx = '';
for (let i = 0; i < 18; i++) { const x = pick(140 + ((i * 397) % 1500), 60 + ((i * 397) % 860)), d = (i * 0.21) % 1.9, w = 96 + (i % 3) * 22; fx += `<img class="reac" id="rx${i}" data-d="${d.toFixed(2)}" src="assets/pads/pad${(i * 5) % 6}.png" style="left:${x}px;top:${FH + 40}px;width:${w}px">`; }
$('#fx7').innerHTML = fx;

/* 3D beams between two points */
function beam(el, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  const ry = -Math.atan2(dz, dx) * 180 / Math.PI, rz = Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI;
  el.style.width = L + 'px'; el.style.transform = `translate3d(${a[0]}px,${a[1]}px,${a[2]}px) rotateY(${ry}deg) rotateZ(${rz}deg)`;
}
if (V) { beam($('#bm1'), [0, 330, 330], [40, 200, 0]); beam($('#bm2'), [0, -300, 0], [-110, -560, -700]); }
else { beam($('#bm1'), [430, 100, 330], [330, 120, 0]); beam($('#bm2'), [-300, -380, 0], [-260, -620, -700]); }

/* ---------- the timeline: 120 BPM, a beat is 0.5 s, a bar is 2 s ---------- */
const BEAT = 0.5, bar = n => n * 4 * BEAT;
const tl = gsap.timeline({paused: true});
/* three panels are scaled up; GSAP owns their transform, so their x and y moves still play */
gsap.set("#p4", {scale: pick(1.85, 1.92)}); gsap.set("#mix5", {scale: pick(2, 1.24)}); gsap.set("#p6", {scale: pick(1.85, 2.1)});
const words = (sel, at, gap = 0.067) => tl.fromTo(`${sel} .w`, {opacity: 0, filter: 'blur(10px)'}, {opacity: 1, filter: 'blur(0px)', duration: 0.18, stagger: gap, ease: 'power2.out'}, at);
const out = (sel, at) => tl.to(sel, {opacity: 0, filter: 'blur(8px)', duration: 0.2, ease: 'power2.in'}, at);

/* 1 · cold open */
gsap.set('#keywrap', {scale: .9, opacity: 0});
tl.to('#keywrap', {opacity: 1, scale: 1, duration: 1.2, ease: 'power3.out'}, 0.2);
words('#hook', 0.6, 0.12);
out('#hook', 2.85);
tl.to('#keylight', {opacity: .55, duration: .5, ease: 'power2.out'}, 3.0);
tl.to('#keyon', {opacity: 1, duration: .25, ease: 'power2.out'}, 3.0);
tl.to('#keywrap', {y: 7, scale: .985, duration: .12, ease: 'power2.in'}, 3.38);
tl.to('#keywrap', {y: 0, scale: 1, duration: .25, ease: 'power3.out'}, 3.5);
tl.to('#burst', {opacity: 1, duration: .05}, 3.72);
tl.to('#burst', {scale: 460, duration: .26, ease: 'power3.in'}, 3.74);
tl.to('#keylight', {opacity: 0, duration: .3}, 4.1);

/* 2 · reveal the host screen out of the light, then pull back into three layers */
const ZV = pick(0, -1100);
gsap.set('#w2', {z: pick(900, -600), rotateX: 0, rotateY: 0});
gsap.set(['#l-tv', '#l-ph'], {opacity: 0});
gsap.set('#l-tv', {z: -10, scale: .99}); gsap.set('#l-ph', {z: 10});
gsap.set(['#bm1', '#bm2'], {opacity: 0});
tl.fromTo('#s2 .stage3d', {opacity: 0}, {opacity: 1, duration: .35, ease: 'power2.out'}, 4.0);
tl.to('#burst', {opacity: 0, duration: .4, ease: 'power2.out'}, 4.02);
tl.to('#w2', {z: -380 + ZV, rotateX: 16, rotateY: pick(-28, -18), rotateZ: 3, duration: 2.6, ease: 'power3.inOut'}, 4.2);
tl.to('#l-tv', {opacity: 1, duration: .4}, 5.3);
tl.to('#l-tv', {z: -700, x: pick(-160, -130), y: pick(-640, -700), duration: 2.2, ease: 'expo.out'}, 5.4);
tl.set('#l-ph', {opacity: 1}, 5.9);
tl.fromTo('#l-ph', {z: 330, x: pick(1700, 60), y: pick(100, 1900)}, {z: 330, x: pick(640, 60), y: pick(100, 560), duration: 1.4, ease: 'expo.out'}, 5.9);
tl.to(['#bm1', '#bm2'], {opacity: 1, duration: .3, stagger: .25}, 7.0);
tl.fromTo(['#bm1', '#bm2'], {backgroundPosition: '-60% 0'}, {backgroundPosition: '160% 0', duration: 1, ease: 'none', repeat: 2}, 7.0);
tl.to('#wash1', {opacity: .55, duration: 1.4, ease: 'power2.inOut'}, 4.4);
tl.to('#wash2', {opacity: .28, duration: 1.4, ease: 'power2.inOut'}, 4.6);
words('#t2a', 7.0); words('#t2b', 7.5);
tl.to('#w2', {rotateY: pick(-24, -15), z: -330 + ZV, duration: 2.9, ease: 'none'}, 6.8);
out(['#t2a', '#t2b'], 9.6);
tl.to('#w2', {z: 600, rotateX: 4, rotateY: -6, duration: .6, ease: 'power3.in'}, 9.7);
tl.to('#s2 .stage3d', {opacity: 0, filter: 'blur(14px)', duration: .25, ease: 'power2.in'}, 9.9);

/* 3 · scan: the TV shows the code, the phone reads it, the party opens on the phone */
gsap.set('#ph3', {y: 1000, rotate: 4});
tl.fromTo('#tv3wrap', {scale: 1.12, filter: 'blur(12px)', opacity: 0}, {scale: 1, filter: 'blur(0px)', opacity: 1, duration: .5, ease: 'expo.out'}, 10.0);
tl.to('#tv3wrap', {scale: 1.06, duration: 5.5, ease: 'none'}, 10.5);
tl.to('#ph3', {y: 0, rotate: -3, duration: .9, ease: 'expo.out'}, 10.9);
tl.fromTo('#scan', {opacity: 0}, {opacity: 1, duration: .15}, 11.9);
tl.to('#scan', {y: 150, duration: .7, ease: 'sine.inOut', yoyo: true, repeat: 1}, 11.95);
tl.to('#scan', {opacity: 0, duration: .15}, 13.3);
tl.fromTo('#ray', {opacity: 0, scaleX: 0}, {opacity: 1, scaleX: 1, duration: .35, ease: 'power2.out'}, 12.2);
tl.to('#ray', {opacity: 0, duration: .3}, 13.3);
tl.to('#ph3cam', {opacity: 0, duration: .35, ease: 'power2.out'}, 13.5);
tl.fromTo('#ph3', {scale: 1}, {scale: 1.04, duration: .2, yoyo: true, repeat: 1, ease: 'power2.out'}, 13.5);
words('#t3', 12.0, .25);
tl.fromTo('#t3s', {opacity: 0}, {opacity: 1, duration: .3}, 13.6);
tl.to('#wash1', {opacity: .35, duration: 1}, 11);
out(['#t3', '#t3s'], 15.7);
tl.to('#ph3', {x: pick(-300, 0), y: pick(0, 1200), scale: 1.2, opacity: 0, filter: 'blur(10px)', duration: .4, ease: 'power3.in'}, 15.65);
tl.to('#tv3wrap', {opacity: 0, filter: 'blur(14px)', duration: .3}, 15.8);

/* 4 · search by name, then the song is in */
tl.fromTo('#p4', {opacity: 0, x: 80, filter: 'blur(10px)'}, {opacity: 1, x: 0, filter: 'blur(0px)', duration: .45, ease: 'expo.out'}, 16.0);
const typed = 'dil dis';
for (let i = 1; i <= typed.length; i++) tl.set('#q4t', {textContent: typed.slice(0, i)}, 16.35 + i * 0.09);
tl.set('#q4t', {textContent: ''}, 16.0);
tl.fromTo('#r4 .row', {opacity: 0, y: 14}, {opacity: 1, y: 0, duration: .35, stagger: .06, ease: 'expo.out'}, 17.1);
tl.to('#r4 .row:first-child .btn', {scale: .92, duration: .1, ease: 'power2.in'}, 18.25);
tl.to('#r4 .row:first-child .btn', {scale: 1, duration: .2, ease: 'power3.out'}, 18.35);
tl.to('#r4 .row:first-child', {background: '#ffd21c22', duration: .2}, 18.3);
words('#t4', 16.5, .12);
out('#t4', 19.8);
tl.to('#p4', {opacity: 0, filter: 'blur(12px)', x: -60, duration: .3, ease: 'power3.in'}, 19.9);

/* 5 · the mix: the fader crosses on the beat, the six ways light up one by one */
tl.fromTo('#mix5', {opacity: 0, y: 40, filter: 'blur(12px)'}, {opacity: 1, y: 0, filter: 'blur(0px)', duration: .5, ease: 'expo.out'}, 20.0);
gsap.set('#c50', {className: 'chip on'});
for (let i = 0; i < 6; i++) tl.set('#ch5 .chip', {className: 'chip'}, 21.0 + i * BEAT).set(`#c5${i}`, {className: 'chip on'}, 21.0 + i * BEAT);
tl.set('#ch5 .chip', {className: 'chip'}, 24.0).set('#c50', {className: 'chip on'}, 24.0);
tl.fromTo('#knob', {x: 0}, {x: 176, duration: 3.6, ease: 'sine.inOut'}, 21.0);
tl.set('#pA', {textContent: 'Going out'}, 21.0).set('#pB', {textContent: 'Coming in'}, 21.0);
tl.set('#pA', {textContent: 'Done'}, 24.6).set('#pB', {textContent: 'Live'}, 24.6);
tl.to('#dA', {boxShadow: 'inset 0 0 0 1px #ffffff17, 0 0 60px #ff5b1f30', duration: .3}, 20.4);
tl.to('#dA', {opacity: .45, boxShadow: 'inset 0 0 0 1px #ffffff17', duration: 1.8, ease: 'sine.in'}, 22.6);
tl.to('#dB', {boxShadow: 'inset 0 0 0 1px #3a66ff, 0 0 80px #3a66ff60', duration: 2.4, ease: 'sine.inOut'}, 22.0);
tl.to('#wash1', {background: 'radial-gradient(#1f3fd1,#1f3fd100 70%)', opacity: .6, duration: 3.6, ease: 'sine.inOut'}, 21.0);
tl.to('#wash2', {background: 'radial-gradient(#ff8ac6,#ff8ac600 70%)', opacity: .3, duration: 3.6, ease: 'sine.inOut'}, 21.0);
words('#t5', 20.6, .1);
out('#t5', 25.7);
tl.to('#mix5', {opacity: 0, y: -40, filter: 'blur(12px)', duration: .3, ease: 'power3.in'}, 25.8);

/* 6 · never silent */
tl.fromTo('#p6', {opacity: 0, y: 40, filter: 'blur(10px)'}, {opacity: 1, y: 0, filter: 'blur(0px)', duration: .45, ease: 'expo.out'}, 26.0);
gsap.set('#q6c', {opacity: 0, x: 60});
tl.to('#q6b', {opacity: 0, x: 40, duration: .25, ease: 'power2.in'}, 26.9);
tl.set('#q6n', {textContent: '1'}, 27.0);
tl.to('#q6a', {opacity: 0, x: 40, duration: .25, ease: 'power2.in'}, 27.4);
tl.set('#q6n', {textContent: '0'}, 27.5);
tl.to('#q6c', {opacity: 1, x: 0, duration: .5, ease: 'expo.out'}, 28.0);
tl.fromTo('#q6c', {background: '#ffd21c30'}, {background: '#ffd21c00', duration: 1.2, ease: 'power2.out'}, 28.3);
tl.set('#q6n', {textContent: '1'}, 28.0);
words('#t6', 28.0, .2);
out('#t6', 29.8);
tl.to('#p6', {opacity: 0, filter: 'blur(12px)', duration: .3, ease: 'power3.in'}, 29.9);
tl.to('#wash1', {background: 'radial-gradient(#43175c,#43175c00 70%)', opacity: .5, duration: 1, ease: 'sine.inOut'}, 29.5);
tl.to('#wash2', {background: 'radial-gradient(#ff6a45,#ff6a4500 70%)', opacity: .25, duration: 1, ease: 'sine.inOut'}, 29.5);

/* 7 · the room: votes on the TV, then the wall turns to Cinema, with every phone a light */
tl.fromTo('#tv7', {opacity: 0, scale: 1.08}, {opacity: 1, scale: 1, duration: .5, ease: 'expo.out'}, 30.0);
tl.to('#tv7', {scale: 1.05, duration: 2.0, ease: 'none'}, 30.5);
tl.to('#flash7', {opacity: .85, duration: .08, ease: 'power2.in'}, 32.42);
tl.set('#cine7', {opacity: 1}, 32.5);
tl.set('#tv7', {opacity: 0}, 32.5);
tl.to('#flash7', {opacity: 0, duration: .35, ease: 'power2.out'}, 32.5);
tl.fromTo('#cine7', {scale: 1.12}, {scale: 1.02, duration: 3.5, ease: 'power2.out'}, 32.5);
for (let i = 0; i < 18; i++) { const el = document.getElementById('rx' + i), d = +el.dataset.d, t = 30.6 + d; tl.fromTo(el, {y: 0, scale: .5, rotate: 0}, {y: pick(-900, -1500) - (i % 4) * 60, scale: 1.1, rotate: (i % 2 ? 1 : -1) * (8 + i % 5 * 4), duration: 2.6, ease: 'power1.out'}, t); tl.fromTo(el, {opacity: 0}, {opacity: 1, duration: .3}, t); tl.to(el, {opacity: 0, duration: .5}, 32.7 + d); }
tl.fromTo('#dim7', {opacity: 0}, {opacity: 1, duration: .5, ease: 'power2.out'}, 33.0);
words('#t7', 33.2, .14);
out('#t7', 35.8);
tl.to('#cine7', {opacity: 0, filter: 'blur(12px)', duration: .35, ease: 'power3.in'}, 35.9);

/* 8 · fold back into the key */
gsap.set('#w8', {z: -380 + ZV, rotateX: 16, rotateY: pick(-24, -15), rotateZ: 3});
gsap.set('#m-tv', {z: -700, x: pick(-160, -130), y: pick(-640, -700)}); gsap.set('#m-ph', {z: 330, x: pick(640, 60), y: pick(100, 560)});
tl.fromTo('#s8 .stage3d', {opacity: 0}, {opacity: 1, duration: .4}, 36.0);
tl.to(['#m-tv', '#m-ph'], {z: 0, x: 0, y: 0, duration: 1.4, ease: 'power3.inOut'}, 36.8);
tl.to(['#m-tv', '#m-ph'], {opacity: 0, duration: .3}, 38.0);
tl.to('#w8', {rotateX: 0, rotateY: 0, rotateZ: 0, z: -1400 + ZV, duration: 1.6, ease: 'power3.inOut'}, 37.6);
tl.to('#s8 .stage3d', {opacity: 0, duration: .4}, 39.4);
tl.to(['#wash1', '#wash2'], {opacity: 0, duration: 1.2}, 38.6);

/* 9 · end card */
words('#t9', 40.0, .12);
tl.to('#keylight', {opacity: .25, duration: 1}, 40);
tl.fromTo('#t9', {y: 0}, {y: -40, duration: .6, ease: 'power3.inOut'}, 42.2);
tl.fromTo('#mark', {scale: 0, rotate: -120}, {scale: 1, rotate: 0, duration: .8, ease: 'expo.out'}, 42.4);
tl.fromTo('#lock .word', {opacity: 0, clipPath: 'inset(0 100% 0 0)'}, {opacity: 1, clipPath: 'inset(0 0% 0 0)', duration: .6, ease: 'power3.out'}, 42.7);
tl.fromTo('#url', {opacity: 0, filter: 'blur(8px)'}, {opacity: 1, filter: 'blur(0px)', duration: .3}, 43.4);
tl.fromTo('#by', {opacity: 0}, {opacity: 1, duration: .3}, 43.8);
tl.to('#mark .lb', {rotate: 360, duration: 3.6, ease: 'none', svgOrigin: '100 100'}, 42.4);

window.__timelines = window.__timelines || {};
window.__timelines.main = tl;

/* a browser preview outside HyperFrames: ?t=12.5 shows that moment, ?play runs it */
(() => {
  const q = new URLSearchParams(location.search);
  if (!q.has('t') && !q.has('play')) return;
  const clips = [...document.querySelectorAll('.clip')];
  const show = t => { for (const c of clips) { const s = +c.dataset.start, d = +c.dataset.duration; c.style.visibility = t >= s && t < s + d ? 'visible' : 'hidden'; } };
  const fit = () => { const k = Math.min(innerWidth / FW, innerHeight / FH); $('#root').style.transform = `scale(${k})`; };
  fit(); addEventListener('resize', fit);
  tl.eventCallback('onUpdate', () => show(tl.time()));
  document.fonts.ready.then(() => setTimeout(() => { if (q.has('play')) tl.play(+q.get('play') || 0); else { tl.seek(+q.get('t')); show(+q.get('t')); } }, q.has('iframes') ? 2500 : 200));
})();
