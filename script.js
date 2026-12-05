(() => {
'use strict';
const $ = id => document.getElementById(id), D = 30000, CELL = 12;
const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d', { alpha: false });
const pal = [];
for (let r = 0; r < 6; r++) for (let g = 0; g < 6; g++) for (let b = 0; b < 6; b++) pal.push(`rgb(${r * 51},${g * 51},${b * 51})`);
let seed = 2463534242;
const rnd = () => (seed ^= seed << 13, seed ^= seed >>> 17, seed ^= seed << 5, seed >>> 0);
const G = [[850, 'S', 'Cực mạnh 🔥'], [650, 'A', 'Rất mạnh 🚀'], [450, 'B', 'Khá tốt 👍'], [250, 'C', 'Trung bình 🙂'], [0, 'D', 'Yếu 🐢']];
let cols = 1, rows = 1, cells = 1, run = false, paused = false, raf = 0, st = null, lastFS = true, R = null, items = [], ti = 0, res = [];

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
  if (run && ti) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height); } else fillAll();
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
const T = [{ name: 'Pixel Screen Test', icon: '🎨', w: 1 }, { name: 'Circle Test FPS', icon: '⚪', w: 4 }, { fixed: true, name: 'UFO Motion Test FPS', icon: '🛸', w: 3 }, { fixed: true, kpf: 500, name: 'Typing Speed Test', icon: '⌨️', w: 1, k: 12, unit: ' WPM' }, { fixed: true, name: 'Animation Test', icon: '📱', w: 30, unit: ' cửa sổ' }, { fixed: true, name: 'Scrolling Screen Test', icon: '📜', w: 1, unit: ' px/s' }];
const CC = ['#ff0000', '#0000ff', '#ffa500', '#ff00ff', '#4b0082', '#adff2f', '#00ff00', '#00bfff', '#7b68ee', '#ffffff', '#7fffd4', '#8b0000', '#ff4500', '#800080'];
const rf = () => rnd() / 4294967296;
let cx, cy, vx, vy, cr, cc, cap = 0;
// Circle Test: mở rộng mảng hình tròn khi số lượng nhân đôi (không giới hạn)
function ensure(n) {
  if (n <= cap) return;
  const m = Math.max(n, cap * 2, 1024), W = cv.width, H = cv.height;
  const F = a => { const b = new Float32Array(m); if (cap) b.set(a); return b; };
  cx = F(cx); cy = F(cy); vx = F(vx); vy = F(vy); cr = F(cr);
  const c2 = new Uint8Array(m); if (cap) c2.set(cc); cc = c2;
  for (let i = cap; i < m; i++) {
    const a = rf() * 6.2832, v = 40 + rf() * 200;
    cr[i] = 4 + rf() ** 2 * 34; cx[i] = cr[i] + rf() * Math.max(1, W - 2 * cr[i]); cy[i] = cr[i] + rf() * Math.max(1, H - 2 * cr[i]);
    vx[i] = Math.cos(a) * v; vy[i] = Math.sin(a) * v; cc[i] = rnd() % 14;
  }
  cap = m;
}
function drawC(n, dt) {
  ensure(n);
  const W = cv.width, H = cv.height, s = dt / 1000;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < n; i++) {
    const r = cr[i]; let x = cx[i] + vx[i] * s, y = cy[i] + vy[i] * s;
    if (x < r || x > W - r) { vx[i] = -vx[i]; x = Math.min(W - r, Math.max(r, x)); }
    if (y < r || y > H - r) { vy[i] = -vy[i]; y = Math.min(H - r, Math.max(r, y)); }
    cx[i] = x; cy[i] = y;
    ctx.fillStyle = CC[cc[i]]; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  }
}
// UFO Motion Test: 4 làn chạy ở 1/2/3/4 tốc độ cập nhật (như ảnh) + nhiều UFO phụ nhân đôi liên tục
let uW = 0, uH = 0, uLH = 0, uGap = 0, uTop = [], uBG, uSp, uBo = 0, uT = 0, ux = [], ul = [], uk = [], hx = [0, 0, 0, 0];
function initU(W, H) {
  uW = W; uH = H; uGap = Math.max(4, Math.round(H * .025)); uLH = Math.floor((H - 5 * uGap) / 4);
  uTop = [0, 1, 2, 3].map(l => uGap + l * (uLH + uGap));
  uBG = document.createElement('canvas'); uBG.width = W; uBG.height = uLH;
  const g = uBG.getContext('2d'), SC = ['#ffffff', '#9ec0ff', '#4f7dff', '#ffb36b', '#ff6b6b', '#fff2b0'];
  g.fillStyle = '#060a2a'; g.fillRect(0, 0, W, uLH);
  for (let i = 0, k = W * uLH / 110 | 0; i < k; i++) {
    const x = rf() * W, y = rf() * uLH, r = .5 + rf() ** 3 * 3;
    g.fillStyle = SC[rnd() % 6]; g.globalAlpha = .25; g.beginPath(); g.arc(x, y, r * 2.2, 0, 6.2832); g.fill();
    g.globalAlpha = 1; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
  }
  const sz = Math.max(24, Math.min(70, Math.floor(uLH * .85)));
  uSp = document.createElement('canvas'); uSp.width = sz; uSp.height = sz;
  const p = uSp.getContext('2d'); p.scale(sz / 64, sz / 64);
  p.fillStyle = 'rgba(120,220,255,.35)'; p.strokeStyle = '#f2e84a'; p.lineWidth = 3;
  p.beginPath(); p.ellipse(32, 38, 17, 26, 0, Math.PI, 0); p.closePath(); p.fill(); p.stroke();
  p.fillStyle = '#2f6bff'; p.fillRect(27, 28, 10, 14);
  p.fillStyle = '#6fe03a'; p.beginPath(); p.arc(32, 22, 9, 0, 6.2832); p.fill();
  p.fillStyle = '#000'; p.beginPath(); p.arc(28.5, 21, 2, 0, 6.2832); p.arc(35.5, 21, 2, 0, 6.2832); p.fill();
  p.fillStyle = '#e02828'; p.strokeStyle = '#8a0f0f'; p.lineWidth = 2;
  p.fillRect(18, 54, 6, 8); p.fillRect(40, 54, 6, 8);
  p.beginPath(); p.ellipse(32, 46, 29, 10, 0, 0, 6.2832); p.fill(); p.stroke();
  p.fillStyle = '#fff'; [14, 23, 32, 41, 50].forEach(x => { p.beginPath(); p.arc(x, 47, 2.2, 0, 6.2832); p.fill(); });
}
function drawU(n, dt, fr) {
  const W = cv.width, H = cv.height;
  if (uW !== W || uH !== H) initU(W, H);
  if (fr === 1) { ux = []; ul = []; uk = []; hx = [0, 0, 0, 0]; uBo = 0; uT = 0; }
  const s = dt / 1000, v = Math.max(300, W * .45), sw = uSp.width, sh = uSp.height, o = uBo | 0, dy = (uLH - sh) / 2;
  uBo = (uBo + 90 * s) % W; uT += s;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  for (let l = 0; l < 4; l++) {
    ctx.drawImage(uBG, o, 0, W - o, uLH, 0, uTop[l], W - o, uLH);
    if (o) ctx.drawImage(uBG, 0, 0, o, uLH, W - o, uTop[l], o, uLH);
  }
  for (let i = 0, m = n - 4; i < m; i++) {
    if (i >= ux.length) { ux.push(rf() * W); ul.push(rnd() % 4); uk.push(.4 + rf() * 1.6); }
    let x = ux[i] + v * uk[i] * s; if (x > W) x = -sw; ux[i] = x;
    ctx.drawImage(uSp, x, uTop[ul[i]] + dy);
  }
  const hp = (uT * v) % (W + sw) - sw;
  ctx.font = '11px system-ui,sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let l = 0; l < 4; l++) {
    if (fr % (l + 1) === 0) hx[l] = hp;           // làn l chỉ cập nhật vị trí mỗi (l+1) khung hình
    ctx.drawImage(uSp, hx[l], uTop[l] + dy);
    ctx.fillText(Math.round(st.refresh / (l + 1)) + ' FPS · ' + (1000 * (l + 1) / st.refresh).toFixed(1) + ' ms', 6, uTop[l] + 13);
  }
}
// Typing Speed Test: máy tự "gõ" n ký tự/giây, mỗi ký tự là một phần tử DOM (n nhân đôi liên tục). WPM = ký tự/giây × 12
const tb = $('tb'), TXT = 'Thiết bị mạnh gõ chữ nhanh như chớp. The quick brown fox jumps over the lazy dog 0123456789. Pixel · Circle · UFO · Typing Speed Test — kiểm tra tốc độ đánh chữ tự động. ';
let tp = 0, tacc = 0, tmax = 100, tW = 0, tH = 0;
function drawT(n, dt, fr) {
  if (fr === 1 || tW !== cv.width || tH !== cv.height) {
    if (fr === 1) { tb.textContent = ''; tp = 0; tacc = 0; }
    tW = cv.width; tH = cv.height;
    const r = tb.getBoundingClientRect(); tmax = Math.max(100, ((r.width / 8.4 | 0) * (r.height / 20 | 0) * .9) | 0);
  }
  const k = n;                                  // 500 ký tự mỗi khung hình => WPM = ký tự × FPS × 12
  const f = document.createDocumentFragment();
  for (let i = 0; i < k; i++) { const e = document.createElement('i'); e.textContent = TXT[tp++ % TXT.length]; e.className = 'c' + (tp & 3); f.appendChild(e); }
  tb.appendChild(f);
  for (let x = tb.childNodes.length - tmax; x > 0; x--) tb.removeChild(tb.firstChild);
}
// Animation Test: 4 ứng dụng (Cài đặt, Ghi chú, Đồng hồ, Lịch) từ icon mở rộng thành cửa sổ rồi thu về icon, nối tiếp và chồng lên nhau như video ColorOS 16
const ab = $('ab'), AP = [.16, .38, .60, .82];
let aw = [], aW = 0, aH = 0, aG = {}, aT = 0;
function drawA(n, dt, fr) {
  const W = cv.width, H = cv.height;
  if (fr === 1) {
    aT = 0; aW = 0; aw = []; ab.textContent = '';
    for (let i = 0; i < 4; i++) {
      const e = document.createElement('div'); e.className = 'aw k' + i;
      e.innerHTML = '<div class="ct"><div class="ah"></div>' + '<div class="ar"></div>'.repeat(6) + '</div><div class="ic"></div>';
      ab.appendChild(e); aw.push({ e, ct: e.firstChild, ic: e.lastChild });
    }
  }
  if (aW !== W || aH !== H) {
    aW = W; aH = H;
    let h2 = H * .66, w2 = h2 * .56; if (w2 > W * .7) { w2 = W * .7; h2 = w2 / .56; }
    aG = { cw: w2, ch: h2, I: Math.max(40, Math.min(56, H * .12)) };
    ab.parentNode.style.setProperty('--I', aG.I + 'px');
  }
  aT += dt / 1000;
  const cw = aG.cw, ch = aG.ch, I = aG.I;
  for (let i = 0; i < 4; i++) {
    const u = ((aT - i * .6) % 2.4 + 2.4) % 2.4, o = aw[i], s = o.e.style;   // mỗi cửa sổ sống 1,6s, lệch nhau 0,6s
    if (u >= 1.6) { s.visibility = 'hidden'; continue; }
    const f = u / 1.6, p = f < .3 ? 1 - (1 - f / .3) ** 3 : f < .55 ? 1 : 1 - ((f - .55) / .45) ** 3;   // mở / giữ / đóng
    const w = I + (cw - I) * p, h = I + (ch - I) * p, x = W * AP[i], y = H * .58;
    const cx = x + (W / 2 - x) * p, cy = y + (H * .5 - y) * p;
    s.cssText = `left:${(cx - w / 2).toFixed(1)}px;top:${(cy - h / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;border-radius:${(14 + 8 * p).toFixed(1)}px`;
    o.ic.style.opacity = Math.max(0, Math.min(1, (.6 - p) / .3)).toFixed(2);   // icon mờ dần
    o.ct.style.opacity = Math.max(0, Math.min(1, (p - .35) / .3)).toFixed(2);  // nội dung hiện dần
  }
}
// Scrolling Screen Test: feed ảnh 2 cột cuộn dọc liên tục (như video), tốc độ cuộn n (px/s) nhân đôi liên tục
const sf = $('sf'), sTpl = document.createElement('div');
sTpl.className = 'fc'; sTpl.innerHTML = '<div class="th"></div><b></b><small></small>';
const STT = ['Scrolling Glitching Color Bar Test', 'Scroll Test for HW Smoothness', 'How to Take a Scrolling Screenshot', 'Phone Screen Test Pattern', 'LCD Scroll Test Demo', 'Jelly Scrolling Checker', 'Memory Test – Moving Shapes', 'Auto Scroll Timer Tool'];
const SSR = ['Shutterstock', 'GitHub', 'TikTok', 'Instagram', 'Motion Array', 'Facebook', 'XDA Developers', 'Digital Trends'];
let sy = 0, sq = [], sb = [10, 10], sCW = 100;
function drawS(n, dt, fr) {
  const W = cv.width, H = cv.height;
  if (fr === 1) { sf.textContent = ''; sq = []; sy = 0; sb = [10, 10]; }
  sCW = (W - 30) / 2;
  sy += n * dt / 1000;
  while (Math.min(sb[0], sb[1]) < sy + H + 300) {          // sinh thêm thẻ khi cuộn tới
    const c = sb[0] <= sb[1] ? 0 : 1, th = Math.round(sCW * (.5 + rf() * .9)), h = th + 58;
    const e = sTpl.cloneNode(true), t = e.firstChild;
    e.style.cssText = `left:${10 + c * (sCW + 10)}px;top:${sb[c]}px;width:${sCW}px;height:${h}px`;
    t.className = 'th t' + (rnd() % 5); t.style.height = th + 'px';
    e.children[1].textContent = STT[rnd() % 8]; e.children[2].textContent = SSR[rnd() % 8];
    sf.appendChild(e); sq.push({ e, b: sb[c] + h }); sb[c] += h + 10;
  }
  while (sq.length && sq[0].b < sy - 300) sf.removeChild(sq.shift().e);   // thu hồi thẻ đã cuộn qua
  sf.style.transform = `translate3d(0,${-sy.toFixed(1)}px,0)`;
}
const newState = () => ({ t: 0, last: 0, frames: 0, n: [500, 100, 4, 500, 4, 30000][ti], grow: 2, sumN: 0, nf: 0, maxN: 0, wF: 0, wT: 0, fps: [], all: [], dts: [], refresh: 60 });

function adapt(fps) {
  if (ti === 2 || ti === 3 || ti === 4 || ti === 5) return;                       // UFO: cố định 4 UFO, không nhân đôi
  const r = st.refresh;
  if (fps >= r * .9) st.n = Math.ceil(st.n * st.grow);                       // tăng nhanh (x2)
  else if (fps < r * .75) {                                                   // giảm từ từ
    st.n = Math.max(20, Math.floor(st.n * (fps < r * .4 ? .8 : .92)));
    st.grow = 1.08;                                                           // sau lần quá tải đầu: tinh chỉnh mịn
  }
}
function hud(fps, ms) {
  $('sMax').textContent = fmt((ti === 3 ? 12 : 1) * (st.maxN || st.n));
  $('sAvg').textContent = fmt((ti === 3 ? 12 : 1) * (st.nf ? st.sumN / st.nf : st.n));
  $('sCur').textContent = fmt((ti === 3 ? 12 : 1) * st.n);
  $('sFps').textContent = fps.toFixed(0);
  $('sMs').textContent = ms.toFixed(1);
  $('sWpm').textContent = ti === 3 ? fmt(T[3].kpf * fps * 12) : '0';
  $('prog').style.width = (ti * D + Math.min(st.t, D)) / (T.length * D) * 100 + '%';
  $('tm').textContent = `Bài ${ti + 1}/${T.length} · ${T[ti].name} · ${(Math.min(st.t, D) / 1000).toFixed(1)} / 30s`;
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
  ti === 5 ? drawS(st.n, dt, st.frames) : ti === 4 ? drawA(st.n, dt, st.frames) : ti === 3 ? drawT(st.n, dt, st.frames) : ti === 2 ? drawU(st.n, dt, st.frames) : ti ? drawC(st.n, dt) : draw(st.n);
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
  lastFS = fs; stage.classList.remove('uf', 'ty', 'an', 'sr'); ti = 0; res = []; cap = 0; st = newState(); run = true; paused = false;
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
  stage.classList.remove('on', 'uf', 'ty', 'an', 'sr'); exitFS();
  $('bPause').textContent = '⏸️ Tạm dừng'; $('prog').style.width = '0'; $('tm').textContent = '0.0 / 30s';
  ['sMax', 'sAvg', 'sCur', 'sFps', 'sMs', 'sWpm'].forEach(i => $(i).textContent = '0');
  toast('⏹️ Đã dừng tất cả');
}
function calc(s, q) {
  const f = s.fps.length > 3 ? s.fps : s.all, n = Math.max(1, f.length), mean = f.reduce((a, b) => a + b, 0) / n || 0;
  const sd = Math.sqrt(f.reduce((a, b) => a + (b - mean) ** 2, 0) / n), avgN = s.sumN / Math.max(1, s.nf);
  const stab = mean ? Math.max(0, Math.min(100, 100 - sd / mean * 100)) : 0;
  return { kpf: q.kpf, k: q.k || 1, unit: q.unit || '', fixed: q.fixed, ms: s.t / s.frames, name: q.name, icon: q.icon, t: s.t / 1000, frames: s.frames, af: s.frames * 1000 / s.t, min: f.length ? Math.min(...f) : 0, max: f.length ? Math.max(...f) : 0, stab, avgN, maxN: s.maxN, score: Math.round(q.fixed ? 1000 * Math.min(1, s.frames * 1000 / s.t / s.refresh) * (.7 + .3 * stab / 100) : 100 * Math.log2(1 + avgN * q.w / 1000) * (.7 + .3 * stab / 100)) };
}
function finish() {
  res.push(calc(st, T[ti]));
  if (ti < T.length - 1) {                     // chuyển sang bài tiếp theo, giữ nguyên toàn màn hình
    ti++; cap = 0; st = newState(); stage.classList.toggle('uf', ti >= 2 && ti !== 4 || ti === 4); stage.classList.toggle('ty', ti === 3); stage.classList.toggle('an', ti === 4); stage.classList.toggle('sr', ti === 5); resize();
    toast(`${T[ti].icon} Bài ${ti + 1}/${T.length}: ${T[ti].name}`);
    raf = requestAnimationFrame(loop); return;
  }
  run = false; cancelAnimationFrame(raf); stage.classList.remove('on', 'uf', 'ty', 'an', 'sr'); exitFS(); report();
}

function report() {
  const rt = res.find(r => r.kpf), L = res.length, tt = res.reduce((a, r) => a + r.t, 0), fr = res.reduce((a, r) => a + r.frames, 0);
  const total = res.reduce((a, r) => a + r.score, 0), g = G.find(x => total / L >= x[0]);
  R = { t: tt, af: fr / tt, min: Math.min(...res.map(r => r.min)), max: Math.max(...res.map(r => r.max)), ms: tt * 1000 / fr, stab: res.reduce((a, r) => a + r.stab, 0) / L, score: total, grade: g[1], label: g[2] };
  items = [['⏱️', 'Tổng thời gian', R.t.toFixed(1) + ' s'], ['📊', 'FPS trung bình', R.af.toFixed(1)], ['📉', 'FPS thấp nhất', R.min.toFixed(1)],
    ['📈', 'FPS cao nhất', R.max.toFixed(1)], ['🎞️', 'Khung hình TB', R.ms.toFixed(2) + ' ms'], ['🎯', 'Độ ổn định FPS', R.stab.toFixed(1) + '%'],
    ...res.map(r => [r.icon, r.name, r.score + ' điểm', r.fixed ? `FPS ${r.af.toFixed(1)} · ${r.ms.toFixed(1)} ms${r.kpf ? ` · ${fmt(r.kpf * r.af * 12)} WPM` : ''}` : `FPS ${r.af.toFixed(1)} · TB ${fmt(r.avgN * r.k)}${r.unit} · Tối đa ${fmt(r.maxN * r.k)}${r.unit}`]),
    ['🏅', 'Tổng điểm', total + ' điểm']];
  if (rt) items.splice(items.length - 1, 0, ['⌨️', 'Tốc độ gõ (WPM)', fmt(rt.kpf * rt.af * 12) + ' WPM', `Thấp nhất ${fmt(rt.kpf * rt.min * 12)} · Cao nhất ${fmt(rt.kpf * rt.max * 12)}`]);
  $('grid').innerHTML = items.map(([i, l, v, d], k) => `<div class="card" style="--i:${k}"><span>${i}</span><small>${l}</small><b>${v}</b>${d ? `<small>${d}</small>` : ''}</div>`).join('');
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
  x.font = 'bold ' + F(58); x.fillText('🖥️ Kiểm tra hiệu năng', 540, 130);
  x.font = '900 ' + F(300); x.fillText(R.grade, 540, 470);
  x.font = 'bold ' + F(56); x.fillText(R.label, 540, 570);
  x.font = F(48); x.fillText('Tổng điểm: ' + R.score, 540, 660);
  x.font = F(34);
  items.forEach(([i, l, v], k) => {
    const y = 712 + k * 42;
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
  const text = `Thiết bị của mình đạt ${R.score} điểm, xếp loại ${R.grade} (${R.label.replace(/\s\S+$/, '')}) trong bài kiểm tra hiệu năng!`;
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
