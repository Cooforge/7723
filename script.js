(() => {
'use strict';
const $ = id => document.getElementById(id), D = 30000, CELL = 12;
const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d', { alpha: false });
const pal = [];
for (let r = 0; r < 6; r++) for (let g = 0; g < 6; g++) for (let b = 0; b < 6; b++) pal.push(`rgb(${r * 51},${g * 51},${b * 51})`);
let seed = 2463534242;
const rnd = () => (seed ^= seed << 13, seed ^= seed >>> 17, seed ^= seed << 5, seed >>> 0);
const G = [[850, 'S', 'Cực mạnh 🔥'], [650, 'A', 'Rất mạnh 🚀'], [450, 'B', 'Khá tốt 👍'], [250, 'C', 'Trung bình 🙂'], [0, 'D', 'Yếu 🐢']];
let cols = 1, rows = 1, cells = 1, run = false, paused = false, raf = 0, st = null, lastFS = true, R = null, items = [];

const fmt = n => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : Math.round(n) + '';
const isFS = () => !!(document.fullscreenElement || document.webkitFullscreenElement) || stage.classList.contains('pfs');
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.k); toast.k = setTimeout(() => t.classList.remove('show'), 2400); }

function fillAll() {
  for (let i = 0; i < cells; i++) { ctx.fillStyle = pal[rnd() % 216]; ctx.fillRect((i % cols) * CELL, ((i / cols) | 0) * CELL, CELL, CELL); }
}
function resize() {
  const r = cv.parentElement.getBoundingClientRect();
  cv.width = Math.max(1, Math.round(r.width)); cv.height = Math.max(1, Math.round(r.height));
  cols = Math.ceil(cv.width / CELL); rows = Math.ceil(cv.height / CELL); cells = cols * rows;
  stage.classList.toggle('fs', isFS() && !stage.classList.contains('pfs'));
  fillAll();
}
let rt; const rs = () => { clearTimeout(rt); rt = setTimeout(resize, 120); };
addEventListener('resize', rs);
document.addEventListener('fullscreenchange', rs);
document.addEventListener('webkitfullscreenchange', rs);

async function enterFS() {
  try { const f = stage.requestFullscreen || stage.webkitRequestFullscreen; if (!f) throw 0; await f.call(stage); }
  catch (e) { stage.classList.add('pfs'); }
  setTimeout(resize, 150);
}
function exitFS() {
  stage.classList.remove('pfs');
  const d = document;
  try { if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); } catch (e) {}
  setTimeout(resize, 150);
}

// Mỗi khung hình vẽ n ô màu ngẫu nhiên – n càng lớn máy càng phải làm nhiều việc
function draw(n) {
  const w = cols, c = cells;
  for (let i = 0; i < n; i++) {
    const r = rnd(), p = r % c;
    ctx.fillStyle = pal[(r >>> 16) % 216];
    ctx.fillRect((p % w) * CELL, ((p / w) | 0) * CELL, CELL, CELL);
  }
}
const newState = () => ({ t: 0, last: 0, frames: 0, n: 500, grow: 2, sumN: 0, nf: 0, maxN: 0, wF: 0, wT: 0, fps: [], all: [], dts: [], refresh: 60 });

function adapt(fps) {
  const r = st.refresh;
  if (fps >= r * .9) st.n = Math.ceil(st.n * st.grow);                       // tăng nhanh (x2)
  else if (fps < r * .75) {                                                   // giảm từ từ
    st.n = Math.max(100, Math.floor(st.n * (fps < r * .4 ? .8 : .92)));
    st.grow = 1.08;                                                           // sau lần quá tải đầu: tinh chỉnh mịn
  }
}
function hud(fps, ms) {
  $('sMax').textContent = fmt(st.maxN || st.n);
  $('sAvg').textContent = fmt(st.nf ? st.sumN / st.nf : st.n);
  $('sCur').textContent = fmt(st.n);
  $('sFps').textContent = fps.toFixed(0);
  $('sMs').textContent = ms.toFixed(1);
  $('prog').style.width = Math.min(100, st.t / D * 100) + '%';
  $('tm').textContent = (Math.min(st.t, D) / 1000).toFixed(1) + ' / 30s';
}
function loop(ts) {
  if (!run || paused) return;
  if (!st.last) { st.last = ts; raf = requestAnimationFrame(loop); return; }
  let dt = Math.min(1000, ts - st.last); st.last = ts;
  st.t += dt; st.frames++; st.wF++; st.wT += dt;
  if (st.frames <= 30) {                       // khởi động: ước lượng tần số quét màn hình
    st.dts.push(dt);
    if (st.frames === 30) st.refresh = Math.min(360, Math.max(30, 1000 / st.dts.slice().sort((a, b) => a - b)[15]));
  } else { st.sumN += st.n; st.nf++; st.maxN = Math.max(st.maxN, st.n); }
  draw(st.n);
  if (st.wT >= 250) {
    const fps = st.wF * 1000 / st.wT, ms = st.wT / st.wF; st.wF = 0; st.wT = 0;
    if (st.frames > 30) { st.all.push(fps); if (st.grow < 2) st.fps.push(fps); adapt(fps); }
    hud(fps, ms);
  }
  if (st.t >= D) return finish();
  raf = requestAnimationFrame(loop);
}

function start(fs) {
  cancelAnimationFrame(raf);
  lastFS = fs; st = newState(); run = true; paused = false;
  $('result').hidden = true; $('bPause').textContent = '⏸️ Tạm dừng';
  stage.classList.add('on');
  if (fs && !isFS()) enterFS();
  setTimeout(() => { resize(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }, fs ? 250 : 30);
}
function pause() {
  if (!run) return;
  paused = !paused;
  if (paused) cancelAnimationFrame(raf); else { st.last = 0; raf = requestAnimationFrame(loop); }
  $('bPause').textContent = paused ? '▶️ Tiếp tục' : '⏸️ Tạm dừng';
}
function stop() {
  run = false; paused = false; cancelAnimationFrame(raf);
  stage.classList.remove('on'); exitFS();
  $('bPause').textContent = '⏸️ Tạm dừng'; $('prog').style.width = '0'; $('tm').textContent = '0.0 / 30s';
  ['sMax', 'sAvg', 'sCur', 'sFps', 'sMs'].forEach(i => $(i).textContent = '0');
  toast('⏹️ Đã dừng tất cả');
}
function finish() {
  run = false; cancelAnimationFrame(raf); hud(st.frames * 1000 / st.t, st.t / st.frames);
  stage.classList.remove('on'); exitFS(); report();
}

function report() {
  const f = st.fps.length > 3 ? st.fps : st.all, n = Math.max(1, f.length);
  const mean = f.reduce((a, b) => a + b, 0) / n || 0;
  const sd = Math.sqrt(f.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  const stab = mean ? Math.max(0, Math.min(100, 100 - sd / mean * 100)) : 0;
  const avgN = st.sumN / Math.max(1, st.nf);
  const score = Math.round(100 * Math.log2(1 + avgN / 1000) * (.7 + .3 * stab / 100));
  const g = G.find(x => score >= x[0]);
  R = { t: st.t / 1000, af: st.frames * 1000 / st.t, min: f.length ? Math.min(...f) : 0, max: f.length ? Math.max(...f) : 0, ms: st.t / st.frames, stab, avgN, maxN: st.maxN, score, grade: g[1], label: g[2] };
  items = [['⏱️', 'Tổng thời gian', R.t.toFixed(1) + ' s'], ['📊', 'FPS trung bình', R.af.toFixed(1)], ['📉', 'FPS thấp nhất', R.min.toFixed(1)],
    ['📈', 'FPS cao nhất', R.max.toFixed(1)], ['🎞️', 'Khung hình TB', R.ms.toFixed(2) + ' ms'], ['🎯', 'Độ ổn định FPS', R.stab.toFixed(1) + '%'],
    ['🚀', 'Pixel tối đa', fmt(R.maxN)], ['🧮', 'Pixel trung bình', fmt(R.avgN)], ['🖥️', 'Điểm Pixel Screen Test', R.score + ' điểm']];
  $('grid').innerHTML = items.map(([i, l, v], k) => `<div class="card" style="--i:${k}"><span>${i}</span><small>${l}</small><b>${v}</b></div>`).join('');
  $('grade').textContent = R.grade; $('label').textContent = 'Xếp loại: ' + R.label;
  const el = $('score'), t0 = performance.now();
  (function up(t) { const p = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(R.score * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(up); })(t0);
  $('result').hidden = false;
  setTimeout(() => $('result').scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
}

function card() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 1080, 1350);
  g.addColorStop(0, '#1b1464'); g.addColorStop(1, '#7c4dff'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
  for (let i = 0; i < 700; i++) { x.fillStyle = pal[rnd() % 216]; x.globalAlpha = .12; x.fillRect((rnd() % 90) * 12, (rnd() % 112) * 12, 12, 12); }
  x.globalAlpha = 1; x.fillStyle = '#fff'; x.textAlign = 'center';
  const F = s => `${s}px system-ui,"Segoe UI",sans-serif`;
  x.font = 'bold ' + F(58); x.fillText('🖥️ Pixel Screen Test', 540, 130);
  x.font = '900 ' + F(300); x.fillText(R.grade, 540, 470);
  x.font = 'bold ' + F(56); x.fillText(R.label, 540, 570);
  x.font = F(48); x.fillText('Tổng điểm: ' + R.score, 540, 660);
  x.font = F(40);
  items.forEach(([i, l, v], k) => {
    const y = 770 + k * 58;
    x.textAlign = 'left'; x.fillText(i + ' ' + l, 110, y); x.textAlign = 'right'; x.fillText(v, 970, y);
  });
  x.textAlign = 'center'; x.globalAlpha = .6; x.font = F(30); x.fillText(location.host || 'Pixel Screen Test', 540, 1310);
  return c;
}
function download() {
  if (!R) return;
  const a = document.createElement('a'); a.href = card().toDataURL('image/png'); a.download = 'pixel-screen-test.png'; a.click();
  toast('🖼️ Đã tải xuống hình ảnh');
}
async function share() {
  if (!R) return;
  const text = `Thiết bị của mình đạt ${R.score} điểm, xếp loại ${R.grade} (${R.label.replace(/\s\S+$/, '')}) trong Pixel Screen Test!`;
  try {
    const blob = await new Promise(r => card().toBlob(r, 'image/png'));
    const file = new File([blob], 'pixel-screen-test.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], text, title: 'Pixel Screen Test' });
    else if (navigator.share) await navigator.share({ text, url: location.href });
    else { await navigator.clipboard.writeText(text + ' ' + location.href); toast('📋 Đã sao chép kết quả'); }
  } catch (e) { if (e && e.name !== 'AbortError') { download(); toast('Không chia sẻ trực tiếp được, đã tải ảnh xuống'); } }
}

const on = (id, f) => $(id).addEventListener('click', f);
on('bAuto', () => start(true)); on('bStart', () => start(false)); on('bPause', pause);
on('bRe', () => start(lastFS)); on('bRe2', () => start(lastFS)); on('bStop', stop);
on('bExit', exitFS); on('bDl', download); on('bSh', share);
addEventListener('keydown', e => { if (e.key === 'Escape' && stage.classList.contains('pfs')) exitFS(); });
resize();
})();
