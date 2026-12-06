'use strict';
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d', { alpha: false });
const off = document.createElement('canvas'), octx = off.getContext('2d');
const stage = $('stage');
const DUR = 60000, CMAX = 40; // 60 giây; ô pixel lớn nhất 40px
// Bảng màu (ABGR): đen, trắng, đỏ, lục, lam, vàng, hồng, cyan, xám
const PAL = new Uint32Array([0xFF000000,0xFFFFFFFF,0xFF0000FF,0xFF00FF00,0xFFFF0000,0xFF00FFFF,0xFFFF00FF,0xFFFFFF00,0xFFD0D0D0]);
let W = 2, H = 2, buf, u32, st = 'idle', el = 0, last = 0, raf = 0, tm = 0, seed = 2463534242 | 0, S, D;

const fresh = () => { S = { fr:0, tm:0, wf:0, wt:0, fps:[], cur:0, min:Infinity, max:0, px:0, mx:0 }; D = { c:0, a:0, x:0, m:0 }; };
// 0→30s: tăng dần số pixel; 30→60s: giảm dần
const prog = t => { t /= 1000; return t < 30 ? t / 30 : Math.max(0, (60 - t) / 30); };
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n);
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const isFs = () => !!fsEl() || stage.classList.contains('fake');

function size() {
  const d = window.devicePixelRatio || 1, r = cv.getBoundingClientRect();
  W = cv.width = Math.max(2, Math.round(r.width * d));
  H = cv.height = Math.max(2, Math.round(r.height * d));
  off.width = W; off.height = H;
  buf = new Uint8ClampedArray(W * H * 4); u32 = new Uint32Array(buf.buffer);
  if (st !== 'run') draw(st === 'idle' ? .6 : prog(el));
}

function draw(p) {
  const c = Math.pow(CMAX, 1 - p), cols = Math.ceil(W / c), rows = Math.ceil(H / c), n = cols * rows;
  let s = seed;
  for (let i = 0; i < n; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; u32[i] = PAL[(s >>> 0) % 9]; }
  seed = s;
  octx.putImageData(new ImageData(buf.subarray(0, n * 4), cols, rows), 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, cols, rows, 0, 0, W, H);
  return n;
}

function loop(now) {
  if (st !== 'run') return;
  raf = requestAnimationFrame(loop);
  let dt = now - last; last = now;
  if (dt <= 0) return;
  dt = Math.min(dt, 250);
  el = Math.min(DUR, el + dt);
  S.px = draw(prog(el));
  if (S.px > S.mx) S.mx = S.px;
  S.fr++; S.tm += dt; S.wf++; S.wt += dt;
  if (S.wt >= 250) { // lấy mẫu FPS mỗi 250ms
    S.cur = S.wf * 1000 / S.wt; S.fps.push(S.cur);
    if (S.cur < S.min) S.min = S.cur;
    if (S.cur > S.max) S.max = S.cur;
    S.wf = 0; S.wt = 0;
  }
  if (el >= DUR) finish();
}

function hud() {
  const T = { c: S.cur, a: S.fr ? S.fr * 1000 / S.tm : 0, x: S.max, m: S.fr ? S.tm / S.fr : 0 };
  for (const k in T) D[k] += (T[k] - D[k]) * .35; // nhảy số mượt
  $('hCur').textContent = Math.round(D.c);
  $('hAvg').textContent = Math.round(D.a);
  $('hMax').textContent = Math.round(D.x);
  $('hMs').textContent = D.m.toFixed(1);
  $('hPx').textContent = fmt(S.px);
  $('bar').style.width = el / DUR * 100 + '%';
  $('tTime').textContent = (el / 1000).toFixed(1) + ' / 60 s';
}

function ui() {
  const run = st === 'run';
  $('bStart').disabled = run;
  $('bPause').disabled = !(run || st === 'pause');
  $('bPause').innerHTML = st === 'pause' ? '<i class="fa-solid fa-play"></i> Tiếp tục' : '<i class="fa-solid fa-pause"></i> Tạm dừng';
  $('bExit').disabled = !isFs();
  $('msg').hidden = st !== 'idle';
  $('tState').textContent = { idle:'Sẵn sàng', run:'Đang chạy…', pause:'Đã tạm dừng', done:'Hoàn tất' }[st];
}

async function enterFs() {
  try {
    if (stage.requestFullscreen) await stage.requestFullscreen();
    else if (stage.webkitRequestFullscreen) stage.webkitRequestFullscreen();
    else stage.classList.add('fake');
  } catch (e) { stage.classList.add('fake'); }
}
function leaveFs() {
  stage.classList.remove('fake');
  if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
}

function pause(on) {
  if (on && st === 'run') { st = 'pause'; cancelAnimationFrame(raf); clearInterval(tm); }
  else if (!on && st === 'pause') { st = 'run'; last = performance.now(); raf = requestAnimationFrame(loop); tm = setInterval(hud, 100); }
  ui();
}

function reset(keepFs) {
  cancelAnimationFrame(raf); clearInterval(tm);
  st = 'idle'; el = 0; fresh();
  if (!keepFs) leaveFs();
  $('res').classList.remove('show');
  hud(); draw(.6); ui();
}

async function start() {
  reset(true);
  if (!isFs()) await enterFs();
  await new Promise(r => setTimeout(r, 150)); // chờ bố cục toàn màn hình ổn định
  st = 'run'; last = performance.now();
  raf = requestAnimationFrame(loop); tm = setInterval(hud, 100); ui();
}

function finish() {
  st = 'done'; cancelAnimationFrame(raf); clearInterval(tm);
  for (let i = 0; i < 14; i++) hud();
  leaveFs(); ui(); showResult();
}

function showResult() {
  const f = S.fps, n = f.length || 1, avg = S.fr * 1000 / S.tm;
  const mean = f.reduce((a, b) => a + b, 0) / n || 1;
  const sd = Math.sqrt(f.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  const stab = Math.max(0, Math.min(100, 100 - sd / mean * 100));
  const mn = S.min === Infinity ? 0 : S.min;
  const score = Math.min(1000, Math.round(avg * 8 + mn * 4 + stab * 3));
  const rate = score >= 850 ? 'Rất mạnh' : score >= 650 ? 'Mạnh' : score >= 400 ? 'Trung bình' : 'Yếu';
  const items = [
    ['fa-clock', 'Tổng thời gian', (S.tm / 1000).toFixed(1) + ' giây'],
    ['fa-gauge-high', 'FPS trung bình', avg.toFixed(1)],
    ['fa-arrow-down', 'FPS thấp nhất', mn.toFixed(1)],
    ['fa-arrow-up', 'FPS cao nhất', S.max.toFixed(1)],
    ['fa-stopwatch', 'Khung hình trung bình', (S.tm / S.fr).toFixed(2) + ' ms'],
    ['fa-wave-square', 'Độ ổn định FPS', stab.toFixed(1) + ' %'],
    ['fa-border-all', 'Pixel tối đa', S.mx.toLocaleString('vi-VN')]
  ];
  $('grid').innerHTML = items.map(([ic, lb, v]) => `<div class="card"><i class="fa-solid ${ic}"></i><small>${lb}</small><b>${v}</b></div>`).join('');
  $('score').textContent = score; $('rate').textContent = rate;
  $('res').classList.add('show');
  $('res').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('bStart').onclick = start;
$('bPause').onclick = () => pause(st === 'run');
$('bExit').onclick = () => { pause(true); leaveFs(); ui(); };
$('bReset').onclick = () => reset(false);
['fullscreenchange', 'webkitfullscreenchange'].forEach(e => document.addEventListener(e, () => { if (!fsEl() && st === 'run') pause(true); ui(); }));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

fresh(); size();
new ResizeObserver(size).observe(cv);
reset(true);
