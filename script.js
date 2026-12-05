const $ = id => document.getElementById(id);
const app = $('app'), cv = $('cv'), ctx = cv.getContext('2d');
const CELL = 8, DUR = 60000;
const COLORS = ['#000', '#fff', '#f00', '#0f0', '#00f', '#ff0', '#0ff', '#f0f', '#ccc'];
const fmt = n => Math.round(n).toLocaleString('vi-VN');
let S, raf = 0, running = false, paused = false, last = 0, cols = 1, rows = 1;

function init() {
  S = { n: 0, shown: 0, sum: 0, frames: 0, max: 0, time: 0, base: 1e9, ema: 16.7,
        winT: 0, winF: 0, fps: 0, fpsMin: 1e9, fpsMax: 0, arr: [] };
}

function resize() {
  const r = cv.getBoundingClientRect();
  cv.width = Math.max(1, r.width | 0);
  cv.height = Math.max(1, r.height | 0);
  cols = Math.ceil(cv.width / CELL);
  rows = Math.ceil(cv.height / CELL);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, cv.width, cv.height);
}
new ResizeObserver(resize).observe($('stage'));

// Vẽ n ô ngẫu nhiên (không giới hạn số lượng – vẽ chồng nếu vượt số ô trên màn hình)
function draw(n) {
  const k = Math.floor(n / COLORS.length), rem = n % COLORS.length;
  COLORS.forEach((c, j) => {
    const cnt = k + (j < rem ? 1 : 0);
    if (!cnt) return;
    ctx.fillStyle = c;
    ctx.beginPath();
    for (let i = 0; i < cnt; i++)
      ctx.rect(((Math.random() * cols) | 0) * CELL, ((Math.random() * rows) | 0) * CELL, CELL, CELL);
    ctx.fill();
  });
}

function ui() {
  const avg = S.frames ? S.sum / S.frames : 0;
  $('bigNum').textContent = fmt(S.shown);
  $('sCur').textContent = fmt(S.shown);
  $('sMax').textContent = fmt(S.max);
  $('sAvg').textContent = fmt(avg);
  $('sFps').textContent = S.fps.toFixed(0);
  $('sMs').textContent = S.frames ? S.ema.toFixed(1) : '0';
  $('sTime').textContent = (S.time / 1000).toFixed(1) + ' / 60 s';
  $('barFill').style.width = Math.min(100, S.time / DUR * 100) + '%';
}

function status(t) { $('status').textContent = t; }
function buttons() {
  $('btnPause').disabled = !running;
  $('btnPause').innerHTML = paused
    ? '<i class="fa-solid fa-play"></i> Tiếp tục'
    : '<i class="fa-solid fa-pause"></i> Tạm dừng';
}

function loop(t) {
  if (!running) return;
  raf = requestAnimationFrame(loop);
  if (paused) { last = 0; return; }
  if (!last) { last = t; return; }
  const dt = t - last; last = t;
  if (dt > 1000) return;                       // bỏ qua khi tab bị ẩn
  S.time += dt; S.frames++;
  S.ema += (dt - S.ema) * 0.1;                 // ms/khung làm mượt
  if (S.frames < 60 && dt > 4) S.base = Math.min(S.base, dt); // ước lượng tần số quét
  const target = (S.base < 1e8 ? S.base : 16.7) * 1.15;
  // Tăng từ từ khi máy còn dư sức, giảm từ từ khi bắt đầu quá tải
  S.n = S.ema < target ? S.n + Math.max(30, S.n * 0.02) : S.n * 0.97;
  draw(S.n | 0);
  S.sum += S.n; if (S.n > S.max) S.max = S.n;
  S.shown += (S.n - S.shown) * 0.2;            // số nhảy mượt
  S.winT += dt; S.winF++;
  if (S.winT >= 250) {
    S.fps = S.winF * 1000 / S.winT;
    S.arr.push(S.fps);
    S.fpsMin = Math.min(S.fpsMin, S.fps); S.fpsMax = Math.max(S.fpsMax, S.fps);
    S.winT = S.winF = 0;
  }
  ui();
  if (S.time >= DUR) finish();
}

function finish() {
  running = false; cancelAnimationFrame(raf); status('Hoàn thành'); buttons();
  const avgFps = S.frames * 1000 / S.time, avgMs = S.time / S.frames;
  const mean = S.arr.reduce((a, b) => a + b, 0) / (S.arr.length || 1);
  const sd = Math.sqrt(S.arr.reduce((a, b) => a + (b - mean) ** 2, 0) / (S.arr.length || 1));
  const stab = Math.max(0, Math.min(100, 100 - sd / (mean || 1) * 100));
  const score = Math.round(S.sum / S.frames * (avgFps / 60) * (stab / 100) / 10);
  $('rTime').textContent = (S.time / 1000).toFixed(1) + ' giây';
  $('rAvg').textContent = avgFps.toFixed(1);
  $('rMin').textContent = S.fpsMin.toFixed(1);
  $('rMax').textContent = S.fpsMax.toFixed(1);
  $('rMs').textContent = avgMs.toFixed(2) + ' ms';
  $('rStab').textContent = stab.toFixed(1) + ' %';
  $('rScore').textContent = fmt(score);
  $('rLevel').textContent = score < 2000 ? '📉 Thiết bị YẾU' : score < 8000 ? '👍 Thiết bị TRUNG BÌNH'
    : score < 20000 ? '💪 Thiết bị MẠNH' : '🚀 Thiết bị RẤT MẠNH';
  $('result').hidden = false;
}

function start() {
  if (running) return;
  running = true; paused = false; last = 0;
  status('Đang chạy'); buttons();
  raf = requestAnimationFrame(loop);
}
function reset() {
  cancelAnimationFrame(raf); running = paused = false; last = 0;
  init(); resize(); ui(); status('Sẵn sàng'); buttons(); $('result').hidden = true;
}

const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
function enterFS() {
  const f = app.requestFullscreen || app.webkitRequestFullscreen;
  if (!f) return app.classList.add('fs');      // iPhone Safari: giả lập toàn màn hình
  try { const p = f.call(app); if (p && p.catch) p.catch(() => app.classList.add('fs')); }
  catch (e) { app.classList.add('fs'); }
}
function exitFS() {
  app.classList.remove('fs');
  if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
}

$('btnAuto').onclick = () => { reset(); enterFS(); start(); };
$('btnStart').onclick = () => { reset(); start(); };
$('btnPause').onclick = () => {
  if (!running) return;
  paused = !paused; last = 0; status(paused ? 'Tạm dừng' : 'Đang chạy'); buttons();
};
$('btnRedo').onclick = () => { reset(); start(); };
$('btnStop').onclick = () => {
  cancelAnimationFrame(raf); running = paused = false;
  exitFS(); status('Đã dừng'); buttons();
};
$('btnExit').onclick = exitFS;
$('btnReset').onclick = reset;
$('rRedo').onclick = () => { reset(); start(); };
$('rClose').onclick = () => { $('result').hidden = true; };
document.addEventListener('visibilitychange', () => { last = 0; });

init(); resize(); ui(); buttons();
