'use strict';
(() => {
  const DURATION = 30;      // giây cho mỗi bài
  const COUNTDOWN = 3;      // giây đếm ngược (cũng dùng để đo tần số quét)
  const ORDER = ['pixel', 'ufo', 'typing', 'scroll', 'circle', 'anim'];
  const AUTO_CPS = 20;      // số ký tự mỗi giây khi tự động gõ

  const TESTS = {
    pixel:  { name: 'Pixel Screen Test', sub: 'Kiểm tra điểm ảnh màn hình', icon: 'i-pixel', color: '#22d3ee', weight: 15,
              help: 'Quan sát điểm chết hoặc kẹt màu. Chạm màn hình để hiện nút, chạm tiếp để đổi mẫu. Nếu thấy lỗi, bấm “Thấy điểm lỗi”.' },
    ufo:    { name: 'UFO Motion Test FPS', sub: 'Đo FPS, Hz và độ nhòe chuyển động', icon: 'i-ufo', color: '#a855f7', weight: 20,
              help: 'Nhìn theo 3 đĩa bay: toàn tần số, 1/2 và 1/4. Đĩa bay càng liền mạch, càng ít nhòe thì càng tốt.' },
    typing: { name: 'Typing Speed Test', sub: 'Tự động gõ chữ, hoặc bạn tự gõ để đo tốc độ', icon: 'i-key', color: '#34d399', weight: 10,
              help: 'Chữ được gõ tự động để đo độ mượt hiển thị. Muốn đo tốc độ tay của bạn, bấm “Tôi tự gõ” khi bài đã chạy.' },
    scroll: { name: 'Scrolling Screen Test', sub: 'Kiểm tra độ mượt khi cuộn màn hình', icon: 'i-scroll', color: '#facc15', weight: 15,
              help: 'Trang tự cuộn lên xuống. Bạn cũng có thể vuốt hoặc lăn chuột để tự kiểm tra.' },
    circle: { name: 'Circle Test FPS', sub: 'Kiểm tra FPS qua chuyển động hình tròn', icon: 'i-circle', color: '#ec4899', weight: 20,
              help: 'Số hình tròn tăng dần từ 150 đến 3000 để thử sức chịu tải của thiết bị.' },
    anim:   { name: 'Animation Test', sub: 'Hiệu ứng đóng, mở ứng dụng theo 3 kiểu', icon: 'i-anim', color: '#f97316', weight: 20,
              help: 'Ba điện thoại mô phỏng tự đóng, mở ứng dụng: xoay theo chiều ngang, mở rộng song song và nghiêng theo vị trí app. Hãy quan sát độ mượt.' }
  };

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const fmt = (v, d = 1) => (v == null || !Number.isFinite(v)) ? '—' : v.toFixed(d);
  const icon = (id) => `<svg class="ic" aria-hidden="true"><use href="#${id}"/></svg>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const stage = $('stage');
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const view = { w: 1, h: 1, dpr: 1 };

  const state = {
    phase: 'home', queue: [], index: 0, paused: false, results: [], module: null, rec: null,
    elapsed: 0, countdown: 0, raf: 0, last: 0, skip: 0, calib: [], homeHz: null, runHz: null,
    wallStart: 0, wallTime: 0, needsResize: true, hudFrames: 0, hudTime: 0, wake: null,
    summary: null, reportBlob: null, reportUrl: null, osName: null
  };

  /* ================= Thống kê ================= */
  const createRecorder = () => ({ dts: [], windows: [], wf: 0, wt: 0 });

  function record(r, dt) {
    r.dts.push(dt);
    r.wf++;
    r.wt += dt;
    if (r.wt >= 500) {
      const fps = r.wf * 1000 / r.wt;
      r.windows.push(fps);
      r.wf = 0;
      r.wt = 0;
      return fps;
    }
    return null;
  }

  function computeStats(r) {
    const dts = r.dts;
    if (!dts.length) return null;
    const windows = r.windows.slice();
    if (r.wf && (r.wt >= 250 || !windows.length)) windows.push(r.wf * 1000 / r.wt);
    const time = dts.reduce((a, b) => a + b, 0);
    const sorted = dts.slice().sort((a, b) => a - b);
    const median = sorted[sorted.length >> 1];
    const tol = Math.max(median * 0.2, 1.5);
    let steady = 0;
    let jank = 0;
    for (const d of dts) {
      if (Math.abs(d - median) <= tol) steady++;
      if (d > median * 1.5 + 1) jank++;
    }
    const n = Math.max(1, Math.floor(sorted.length * 0.01));
    const worst = sorted.slice(-n).reduce((a, b) => a + b, 0) / n;
    return {
      frames: dts.length, time, windows, jank,
      avg: dts.length * 1000 / time,
      min: Math.min(...windows),
      max: Math.max(...windows),
      ft: time / dts.length,
      stability: steady / dts.length * 100,
      low1: 1000 / worst
    };
  }

  const COMMON_HZ = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 200, 240, 280, 360, 480];
  function estimateHz(dts) {
    if (dts.length < 20) return null;
    const s = dts.slice().sort((a, b) => a - b);
    const med = s[s.length >> 1];
    const core = s.filter((d) => Math.abs(d - med) <= Math.max(med * 0.15, 1.2));
    const hz = 1000 / (core.reduce((a, b) => a + b, 0) / core.length);
    const near = COMMON_HZ.reduce((a, b) => Math.abs(b - hz) < Math.abs(a - hz) ? b : a);
    return Math.abs(near - hz) / near < 0.04 ? near : Math.round(hz);
  }

  const refHz = () => Math.max(state.homeHz || 0, state.runHz || 0) || null;
  const targetFps = () => clamp(refHz() || 60, 60, 120);

  function fpsScore(s) {
    const target = targetFps();
    return Math.round(clamp(
      55 * Math.min(s.avg / target, 1) +
      20 * (s.stability / 100) +
      15 * Math.min(s.min / target, 1) +
      10 * Math.min(s.avg / 120, 1), 0, 100));
  }

  /* ================= Nhiễu điểm ảnh nhiều màu ================= */
  const PALETTE = ['#0818c8', '#c80010', '#18e830', '#10f0f0', '#e828d8', '#f8f020', '#f08018', '#ffffff',
                   '#101018', '#7818c0', '#108020', '#88f8f8', '#f0a0e0', '#600008', '#1060f0', '#d0f870'];
  const PALETTE32 = PALETTE.map((h) => {
    const n = parseInt(h.slice(1), 16);
    return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
  });

  function createNoise() {
    const c = document.createElement('canvas');
    const x = c.getContext('2d');
    let img = null;
    let px = null;
    return {
      canvas: c,
      update(cols, rows, share = 1) {
        const resized = !img || c.width !== cols || c.height !== rows;
        if (resized) {
          c.width = cols;
          c.height = rows;
          img = x.createImageData(cols, rows);
          px = new Uint32Array(img.data.buffer);
        }
        for (let i = 0; i < px.length; i++) {
          if (resized || share >= 1 || Math.random() < share) px[i] = PALETTE32[(Math.random() * PALETTE32.length) | 0];
        }
        x.putImageData(img, 0, 0);
      }
    };
  }

  /* ================= Bài 1: Pixel ================= */
  const pixel = {
    dprCap: 4,
    noise: createNoise(),
    patterns: [
      ['Đỏ', '#ff0000'], ['Xanh lá', '#00ff00'], ['Xanh dương', '#0000ff'], ['Trắng', '#ffffff'], ['Đen', '#000000'],
      ['Vàng', '#ffff00'], ['Lục lam', '#00ffff'], ['Hồng tím', '#ff00ff'], ['Xám 50%', '#808080'],
      ['Dải chuyển màu', 'gradient'], ['Bàn cờ 1 điểm ảnh', 'checker'], ['Lưới căn chỉnh', 'grid'], ['Nhiễu điểm ảnh nhiều màu', 'noise']
    ],
    enter() {
      this.i = 0;
      this.t = 0;
      this.noiseAge = Infinity;
      this.flags = new Set();
      this.seen = new Set([0]);
      $('pixelBar').hidden = false;
      this.label();
    },
    leave() { $('pixelBar').hidden = true; },
    go(step) {
      const n = this.patterns.length;
      this.i = (this.i + step + n) % n;
      this.t = 0;
      this.noiseAge = Infinity;
      this.seen.add(this.i);
      this.label();
    },
    label() {
      $('pixelName').textContent = `${this.i + 1}/${this.patterns.length} · ${this.patterns[this.i][0]}`;
      $('pixelFlag').classList.toggle('on', this.flags.has(this.i));
    },
    flag() {
      if (this.flags.has(this.i)) this.flags.delete(this.i);
      else {
        this.flags.add(this.i);
        toast(`Đã ghi nhận lỗi ở mẫu “${this.patterns[this.i][0]}”`);
      }
      this.label();
    },
    frame(dt) {
      this.t += dt;
      this.noiseAge += dt;
      const sec = this.patterns[this.i][1] === 'noise' ? 6 : 2;
      if (this.t >= sec * 1000) this.go(1);
      this.draw();
    },
    draw() {
      const { w, h } = view;
      const type = this.patterns[this.i][1];
      if (type[0] === '#') {
        ctx.fillStyle = type;
        ctx.fillRect(0, 0, w, h);
      } else if (type === 'gradient') {
        ['#fff', '#f00', '#0f0', '#00f'].forEach((color, k) => {
          const g = ctx.createLinearGradient(0, 0, w, 0);
          g.addColorStop(0, '#000');
          g.addColorStop(1, color);
          ctx.fillStyle = g;
          ctx.fillRect(0, k * h / 4, w, h / 4 + 1);
        });
      } else if (type === 'checker') {
        if (!this.checker) {
          const c = document.createElement('canvas');
          c.width = c.height = 2;
          const x = c.getContext('2d');
          x.fillStyle = '#fff';
          x.fillRect(0, 0, 2, 2);
          x.fillStyle = '#000';
          x.fillRect(0, 0, 1, 1);
          x.fillRect(1, 1, 1, 1);
          this.checker = ctx.createPattern(c, 'repeat');
        }
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = this.checker;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      } else if (type === 'grid') {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fff';
        for (let x = 0; x < w; x += 40) ctx.fillRect(x, 0, 1, h);
        for (let y = 0; y < h; y += 40) ctx.fillRect(0, y, w, 1);
        ctx.strokeStyle = '#0f0';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, w - 2, h - 2);
      } else {
        const cell = Math.max(6, Math.ceil(Math.max(w, h) / 128));
        const cols = Math.ceil(w / cell);
        const rows = Math.ceil(h / cell);
        if (this.noiseAge >= 100 || this.noise.canvas.width !== cols || this.noise.canvas.height !== rows) {
          this.noise.update(cols, rows);
          this.noiseAge = 0;
        }
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.noise.canvas, 0, 0, cols * cell, rows * cell);
      }
    },
    result(stats) {
      const bad = [...this.flags].map((i) => this.patterns[i][0]);
      return {
        score: stats ? Math.max(0, fpsScore(stats) - Math.min(bad.length * 15, 60)) : null,
        extra: [['Mẫu đã xem', `${this.seen.size}/${this.patterns.length}`], ['Lỗi bạn báo', bad.length ? bad.join(', ') : 'Không']]
      };
    }
  };

  /* ================= Bài 2: UFO ================= */
  function drawUfo(x, y, w) {
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y - w * 0.04, w * 0.22, w * 0.2, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + w * 0.03, w / 2, w * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x + w * (0.18 + i * 0.16), y + w * 0.05, w * 0.032, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const ufo = {
    dprCap: 2,
    speed: 960,
    enter() {
      this.count = 0;
      this.pos = [0, 0, 0];
      this.fps = 0;
    },
    leave() {},
    onWindow(fps) { this.fps = fps; },
    frame(dt, t) {
      const { w, h } = view;
      const lane = h / 3;
      const size = clamp(Math.min(w * 0.22, lane * 0.9), 36, 150);
      ctx.fillStyle = '#070a18';
      ctx.fillRect(0, 0, w, h);
      const x = (t * this.speed / 1000) % (w + size) - size;
      [1, 2, 4].forEach((div, k) => {
        if (this.count % div === 0) this.pos[k] = x;
        const top = k * lane;
        const p = this.pos[k];
        ctx.fillStyle = k % 2 ? '#0e1430' : '#0a0f24';
        ctx.fillRect(0, top, w, lane);
        drawUfo(p, top + lane * 0.55, size);
        const offset = ((p % 32) + 32) % 32 - 32;
        ctx.fillStyle = '#e2e8f0';
        for (let sx = offset; sx < w; sx += 32) ctx.fillRect(sx, top + lane - 14, 16, 10);
        ctx.fillStyle = '#fff';
        ctx.font = '600 13px system-ui, sans-serif';
        const name = ['Toàn tần số', '1/2 tần số', '1/4 tần số'][k];
        ctx.fillText(`${name} · ${this.fps ? Math.round(this.fps / div) : '…'} FPS`, 10, top + 20);
      });
      if (this.fps && lane > 70) {
        ctx.fillStyle = '#facc15';
        ctx.fillText(`Hz ≈ ${refHz() || '…'} · Nhòe ước tính ≈ ${(this.speed / this.fps).toFixed(1)} px`, 10, 38);
      }
      this.count++;
    },
    result(stats) {
      return {
        score: stats ? fpsScore(stats) : null,
        extra: [
          ['Tần số quét ước tính', refHz() ? `${refHz()} Hz` : '—'],
          ['Độ nhòe ước tính', stats ? `${(this.speed / stats.avg).toFixed(1)} px` : '—'],
          ['Tốc độ đĩa bay', `${this.speed} px/s`]
        ]
      };
    }
  };

  /* ================= Bài 3: Gõ phím ================= */
  const VI = [
    'Buổi sáng trời trong xanh và gió thổi rất nhẹ qua hàng cây trước nhà.',
    'Chiếc điện thoại mạnh giúp bạn mở ứng dụng nhanh và chơi game mượt hơn.',
    'Hãy ngồi thẳng lưng, đặt tay đúng vị trí và gõ thật bình tĩnh.',
    'Màn hình có tần số quét cao làm cho chuyển động trông rõ và êm mắt.',
    'Mỗi ngày luyện tập một chút, tốc độ đánh máy của bạn sẽ tăng dần.',
    'Cơn mưa chiều làm con phố nhỏ trở nên mát mẻ và yên tĩnh.',
    'Người bán hàng vui vẻ mời khách thử một ly trà nóng thơm ngon.',
    'Máy tính cũ vẫn có thể chạy tốt nếu được dọn dẹp và chăm sóc đều đặn.'
  ];
  const EN = [
    'The morning sky was clear and a gentle breeze moved through the trees.',
    'A fast phone opens apps quickly and keeps every animation smooth.',
    'Sit up straight, place your fingers well and type at a steady pace.',
    'A high refresh rate screen makes motion look sharp and easy to follow.',
    'Practice a little every day and your typing speed will slowly improve.',
    'The afternoon rain left the small street cool and very quiet.'
  ];
  const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

  const typing = {
    dprCap: 1,
    lang: 'vi',
    auto: true,
    input: $('typeInput'),
    box: $('typeText'),
    enter() {
      this.started = false;
      this.waited = 0;
      this.uiAge = 0;
      this.offset = 0;
      this.count = 0;
      this.input.value = '';
      this.input.readOnly = this.auto;
      $('typing').classList.toggle('auto', this.auto);
      $('modeSeg').querySelectorAll('button').forEach((b) => {
        const on = (b.dataset.mode === 'auto') === this.auto;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
      this.setSeg(false);
      this.build();
      $('typeHint').textContent = this.auto ? 'Đang tự động gõ…' : '';
      this.showStats(this.measure());
    },
    leave() {
      this.input.blur();
      $('typeHint').textContent = '';
    },
    begin() {
      if (this.auto) this.input.blur();
      else this.input.focus({ preventScroll: true });
    },
    setMode(auto) {
      if (state.module !== this || state.phase !== 'running' || state.paused || auto === this.auto) return;
      this.auto = auto;
      resetRun();
      this.enter();
      this.begin();
    },
    setSeg(locked) {
      $('langSeg').querySelectorAll('button').forEach((b) => {
        b.classList.toggle('on', b.dataset.lang === this.lang);
        b.disabled = locked;
      });
    },
    setLang(lang) {
      if (this.started || state.paused) return;
      this.lang = lang;
      this.input.value = '';
      this.setSeg(false);
      this.build();
      this.offset = state.elapsed;
      if (!this.auto) this.input.focus({ preventScroll: true });
    },
    build() {
      const bank = (this.lang === 'en' ? EN : VI).slice();
      for (let i = bank.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [bank[i], bank[j]] = [bank[j], bank[i]];
      }
      let text = bank.join(' ');
      if (this.lang === 'plain') text = strip(text);
      const base = text.normalize('NFC').split(/\s+/);
      this.words = [];
      while (this.words.length < 240) this.words.push(...base);
      this.box.innerHTML = this.words.map((w) => `<span>${esc(w)}</span>`).join('');
      this.spans = this.box.children;
      this.marked = 0;
      this.spans[0].className = 'cur';
      this.box.scrollTop = 0;
    },
    waiting(dt) {
      if (this.auto || this.started) return false;
      this.waited += dt;
      if (this.waited >= 15000) {
        this.started = true;
        this.setSeg(true);
        $('typeHint').textContent = 'Đang tính giờ — hãy bắt đầu gõ!';
        return false;
      }
      $('typeHint').textContent = `Chạm vào ô bên dưới và gõ để bắt đầu (tự chạy sau ${Math.ceil((15000 - this.waited) / 1000)}s)`;
      return true;
    },
    autoType() {
      const n = Math.floor((state.elapsed - this.offset) * AUTO_CPS / 1000);
      const text = this.words.join(' ');
      const value = text.slice(0, n);
      if (value === this.input.value) return;
      this.count += Math.max(0, value.length - this.input.value.length);
      this.input.value = value;
      this.input.scrollTop = this.input.scrollHeight;
      const m = this.measure();
      this.mark(m);
      this.showStats(m);
    },
    onInput() {
      if (this.auto || state.module !== this || state.phase !== 'running' || state.paused) return;
      if (!this.started && this.input.value) {
        this.started = true;
        this.setSeg(true);
      }
      $('typeHint').textContent = '';
      const m = this.measure();
      this.mark(m);
      this.showStats(m);
    },
    measure() {
      const raw = this.input.value.normalize('NFC');
      const parts = raw.split(/\s+/).filter(Boolean);
      const open = parts.length > 0 && !/\s$/.test(raw);
      let correct = 0;
      let total = 0;
      let good = 0;
      let words = 0;
      parts.forEach((typed, i) => {
        const target = this.words[i] || '';
        const isOpen = open && i === parts.length - 1;
        for (let j = 0; j < typed.length; j++) if (typed[j] === target[j]) correct++;
        total += isOpen ? typed.length : Math.max(typed.length, target.length);
        if (isOpen) {
          if (target.startsWith(typed)) good += typed.length;
        } else {
          total++;
          correct++;
          if (typed === target) {
            good += target.length + 1;
            words++;
          }
        }
      });
      return { parts, open, correct, total, good, words };
    },
    mark(m) {
      const cur = Math.min(m.open ? m.parts.length - 1 : m.parts.length, this.words.length - 1);
      const last = Math.min(Math.max(this.marked, cur), this.words.length - 1);
      for (let i = 0; i <= last; i++) {
        let cls = '';
        if (i < cur) cls = m.parts[i] === this.words[i] ? 'ok' : 'bad';
        else if (i === cur) cls = m.open && !this.words[i].startsWith(m.parts[i]) ? 'cur warn' : 'cur';
        if (this.spans[i].className !== cls) this.spans[i].className = cls;
      }
      this.marked = cur;
      const el = this.spans[cur];
      this.box.scrollTop = Math.max(0, el.offsetTop - 12);
    },
    wpm(m) { return m.good / 5 / (Math.max(state.elapsed - this.offset, 3000) / 60000); },
    showStats(m) {
      $('tWpm').textContent = state.phase === 'running' ? Math.round(this.wpm(m)) : 0;
      $('tAcc').textContent = m.total ? `${Math.round(m.correct / m.total * 100)}%` : '100%';
      $('tWords').textContent = m.words;
    },
    frame(dt) {
      if (this.auto) return this.autoType();
      this.uiAge += dt;
      if (this.uiAge >= 250) {
        this.uiAge = 0;
        this.showStats(this.measure());
      }
    },
    result(stats) {
      if (this.auto) {
        return {
          auto: true,
          score: stats ? fpsScore(stats) : null,
          extra: [['Chế độ', 'Tự động gõ'], ['Ký tự đã gõ', String(this.count)], ['Điểm tính theo', 'Độ mượt']]
        };
      }
      const m = this.measure();
      if (!m.total) return { score: null, note: 'Chưa gõ chữ nào nên không tính điểm', extra: [['Chế độ', 'Bạn tự gõ'], ['WPM', '—']] };
      const wpm = this.wpm(m);
      const acc = m.correct / m.total * 100;
      return {
        score: Math.round(Math.min(wpm / 50, 1) * acc),
        extra: [['Chế độ', 'Bạn tự gõ'], ['Tốc độ', `${Math.round(wpm)} WPM`], ['Độ chính xác', `${acc.toFixed(1)}%`], ['Từ đúng', String(m.words)]]
      };
    }
  };

  /* ================= Bài 4: Cuộn ================= */
  const scroll = {
    dprCap: 1,
    el: $('scroller'),
    speed: 900,
    userUntil: 0,
    touching: false,
    build() {
      if (this.el.children.length) return;
      const icons = ['i-pixel', 'i-ufo', 'i-key', 'i-chip', 'i-circle', 'i-bolt', 'i-monitor', 'i-trophy'];
      let html = '';
      for (let i = 1; i <= 160; i++) {
        html += `<div class="s-item" style="--h:${(i * 37) % 360}"><span class="s-icon">${icon(icons[i % icons.length])}</span>` +
          `<div><b>Khối nội dung #${i}</b><p>Chữ, biểu tượng, dải màu và ô điểm ảnh để thử độ mượt khi cuộn.</p></div><span class="s-pixels"></span></div>`;
      }
      this.el.innerHTML = html;
    },
    enter() {
      this.build();
      this.el.scrollTop = 0;
      this.pos = 0;
      this.dir = 1;
      this.dist = 0;
      this.max = null;
      this.userUntil = 0;
      this.touching = false;
    },
    leave() {},
    resize() { this.max = null; },
    frame(dt) {
      if (this.max == null) this.max = Math.max(0, this.el.scrollHeight - this.el.clientHeight);
      if (this.touching || performance.now() < this.userUntil) {
        const p = this.el.scrollTop;
        this.dist += Math.abs(p - this.pos);
        this.pos = p;
        return;
      }
      let next = this.pos + this.dir * this.speed * dt / 1000;
      if (next >= this.max) { next = this.max; this.dir = -1; }
      else if (next <= 0) { next = 0; this.dir = 1; }
      this.dist += Math.abs(next - this.pos);
      this.pos = next;
      this.el.scrollTop = next;
    },
    result(stats) {
      return {
        score: stats ? fpsScore(stats) : null,
        extra: [['Quãng đường cuộn', `${Math.round(this.dist).toLocaleString('vi-VN')} px`], ['Khung hình giật', stats ? String(stats.jank) : '—']]
      };
    }
  };

  /* ================= Bài 5: Hình tròn ================= */
  const circle = {
    dprCap: 2,
    colors: ['#22d3ee', '#a855f7', '#ec4899', '#facc15', '#34d399', '#f97316', '#60a5fa', '#f43f5e'],
    dots: Array.from({ length: 3000 }, (_, i) => ({
      r: Math.sqrt(Math.random()), a: Math.random() * Math.PI * 2,
      v: (0.2 + Math.random() * 1.1) * (i % 2 ? 1 : -1), s: 2 + Math.random() * 5
    })),
    enter() {
      this.count = 150;
      this.smooth = 0;
      this.fps = 0;
    },
    leave() {},
    onWindow(fps) {
      this.fps = fps;
      if (fps >= targetFps() * 0.9) this.smooth = Math.max(this.smooth, this.count);
    },
    frame(dt, t) {
      const { w, h } = view;
      const cx = w / 2;
      const cy = h / 2;
      this.count = Math.round(150 + Math.min(t / (DURATION * 900), 1) * 2850);
      ctx.fillStyle = '#070a18';
      ctx.fillRect(0, 0, w, h);
      const sec = t / 1000;
      ctx.globalAlpha = 0.8;
      for (let i = 0; i < this.count; i++) {
        const d = this.dots[i];
        const a = d.a + sec * d.v;
        ctx.fillStyle = this.colors[i % 8];
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * d.r * w * 0.48, cy + Math.sin(a) * d.r * h * 0.48, d.s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const R = Math.min(w, h) * 0.33;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 11; k >= 0; k--) {
        const a = sec * Math.PI - k * 0.12;
        ctx.globalAlpha = 1 - k / 13;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, Math.max(5, R * 0.09), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0,0,0,.75)';
      ctx.fillRect(8, 8, 220, 30);
      ctx.fillStyle = '#fff';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText(`${this.count} hình · ${this.fps ? Math.round(this.fps) : '…'} FPS`, 18, 28);
    },
    result(stats) {
      return {
        score: stats ? fpsScore(stats) : null,
        extra: [['Số hình đã đạt', String(this.count)], ['Giữ mượt tới', this.smooth ? `${this.smooth} hình` : 'Chưa đạt ≥ 90%']]
      };
    }
  };

  /* ================= Bài 6: Hiệu ứng đóng, mở ứng dụng ================= */
  const APPS = [
    ['Cài đặt', 'i-gear', '#6b7280'], ['Lịch', 'i-calendar', '#ef4444'], ['Ghi chú', 'i-note', '#f59e0b'], ['Nhạc', 'i-music', '#ec4899'],
    ['Máy ảnh', 'i-camera', '#334155'], ['Trò chuyện', 'i-chat', '#22c55e'], ['Trò chơi', 'i-game', '#7c3aed'], ['Thư', 'i-mail', '#0ea5e9'],
    ['Đồng hồ', 'i-clock', '#111827'], ['Mạng', 'i-globe', '#2563eb'], ['Đo FPS', 'i-gauge', '#0d9488'], ['Phần cứng', 'i-chip', '#b45309']
  ];
  const OPEN_ORDER = [8, 0, 11, 2, 5, 1, 10, 3, 4, 7, 9, 6];   // thứ tự mở, trải đều trái/phải, trên/dưới
  const STYLES = [
    { id: 'spin', name: 'Kiểu HyperOS', desc: 'Xoay theo chiều ngang', windows: 1 },
    { id: 'parallel', name: 'Kiểu ColorOS', desc: 'Mở rộng song song', windows: 2 },
    { id: 'tilt', name: 'Kiểu iOS', desc: 'Nghiêng theo vị trí app', windows: 1 }
  ];
  const CYCLE = 1600;   // ms cho một lần mở rồi đóng
  const lerp = (a, b, p) => a + (b - a) * p;
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

  // độ mở của cửa sổ (0 = là icon, 1 = toàn màn hình) theo vị trí trong chu kỳ
  function openAmount(u) {
    if (u < 0.34) return easeOut(u / 0.34);
    if (u < 0.5) return 1;
    if (u < 0.84) return 1 - easeOut((u - 0.5) / 0.34);
    return 0;
  }

  const anim = {
    dprCap: 1,
    el: $('anim'),
    phones: null,
    build() {
      if (this.phones) return;
      const app = ([, ic, color]) => `<span class="app" style="--c:${color}">${icon(ic)}</span>`;
      const page = ([name, ic]) => `<div class="page"><b>${name}</b><div class="search"></div>` +
        Array.from({ length: 7 }, (_, i) => `<div class="row"><i style="--c:${APPS[(i * 5 + 1) % APPS.length][2]}">${icon(ic)}</i><u style="width:${38 + (i * 17) % 34}%"></u></div>`).join('') + '</div>';
      const win = () => `<div class="win">${APPS.map((a) => `<div class="view" hidden>${page(a)}<div class="face" style="--c:${a[2]}">${icon(a[1])}</div></div>`).join('')}</div>`;
      this.el.innerHTML = '<h4>Animation đóng, mở ứng dụng</h4><div class="phones">' + STYLES.map((s) =>
        `<div class="phone-col"><div class="phone"><div class="home"><div class="widgets"><span><b>12:00</b></span><span>${icon('i-calendar')}</span></div>` +
        `<div class="grid">${APPS.map(app).join('')}</div><div class="dock">${[5, 7, 4, 3].map((i) => app(APPS[i])).join('')}</div></div>` +
        Array.from({ length: s.windows }, win).join('') + `</div><b>${s.name}</b><small>${s.desc}</small></div>`).join('') + '</div>' +
        '<small class="anim-note">Mô phỏng minh họa, không phải hiệu ứng chính thức của hãng.</small>';
      this.phones = [...this.el.querySelectorAll('.phone')].map((el, i) => ({
        el,
        style: STYLES[i].id,
        home: el.querySelector('.home'),
        icons: [...el.querySelectorAll('.grid .app')],
        wins: [...el.querySelectorAll('.win')].map((w) => ({
          el: w, views: [...w.children], faces: [...w.querySelectorAll('.face')], pages: [...w.querySelectorAll('.page')], app: -1, open: false
        })),
        rects: [], w: 1, h: 1, blur: -1
      }));
    },
    enter() {
      this.build();
      this.count = 0;
      this.phones.forEach((ph) => {
        ph.icons.forEach((i) => { i.style.visibility = ''; });
        ph.home.style.filter = '';
        ph.home.style.transform = '';
        ph.blur = -1;
        ph.wins.forEach((w) => { w.open = false; w.el.style.display = 'none'; });
      });
    },
    leave() {},
    resize() {
      const box = this.el.getBoundingClientRect();
      if (!box.width || !this.phones) return;
      const gap = clamp(box.width * 0.015, 6, 40);
      const pw0 = Math.floor((box.width - 16 - gap * 2) / 3);
      const set = (pw, ph) => {
        this.el.style.setProperty('--pw', `${pw}px`);
        this.el.style.setProperty('--ph', `${ph}px`);
        this.el.style.setProperty('--gap', `${gap}px`);
      };
      set(pw0, pw0 * 2);
      // phần chữ chiếm bao nhiêu thì phần còn lại dành cho điện thoại
      const extra = this.el.querySelector('.phones').offsetHeight - pw0 * 2;
      const texts = [...this.el.children].filter((c) => !c.classList.contains('phones')).reduce((a, c) => a + c.offsetHeight, 0);
      const maxH = Math.max(60, box.height - extra - texts - 32);
      const pw = Math.max(40, Math.floor(Math.min(pw0, maxH / 1.9)));
      set(pw, Math.floor(Math.min(maxH, pw * 2.2)));
      this.phones.forEach((ph) => {
        ph.w = ph.el.clientWidth;
        ph.h = ph.el.clientHeight;
        ph.rects = ph.icons.map((i) => ({ x: i.offsetLeft, y: i.offsetTop, w: i.offsetWidth, h: i.offsetHeight }));
        ph.wins.forEach((w) => { w.app = -1; });
      });
    },
    // đặt một cửa sổ ứng dụng tại độ mở p
    place(ph, w, app, p) {
      if (p <= 0.002) {
        if (w.open) {
          w.open = false;
          w.el.style.display = 'none';
        }
        return;
      }
      if (!w.open) {
        w.open = true;
        w.el.style.display = 'block';
        this.count++;
      }
      if (w.app !== app) {
        w.views.forEach((v, i) => { v.hidden = i !== app; });
        w.app = app;
      }
      const r = ph.rects[app];
      const W = ph.w;
      const H = ph.h;
      const sx = lerp(r.w / W, 1, p);
      const sy = lerp(r.h / H, 1, p);
      const x = lerp(r.x + r.w / 2 - W / 2, 0, p);
      const y = lerp(r.y + r.h / 2 - H / 2, 0, p);
      const dx = clamp((r.x + r.w / 2 - W / 2) / (W / 2), -1, 1);
      const dy = clamp((r.y + r.h / 2 - H / 2) / (H / 2), -1, 1);
      let extra = '';
      if (ph.style === 'spin') {
        const side = dx < 0 ? -1 : 1;
        extra = `perspective(${W * 4}px) rotateY(${side * 35 * (1 - p)}deg) rotate(${side * 80 * (1 - p)}deg) `;
      } else if (ph.style === 'tilt') {
        const k = Math.sin(Math.PI * p);   // méo nhiều nhất ở giữa đường
        const tx = Math.sign(dx) * Math.sqrt(Math.abs(dx));
        const ty = Math.sign(dy) * Math.sqrt(Math.abs(dy));
        extra = `perspective(${H * 0.9}px) rotateX(${-ty * 48 * k}deg) rotateY(${tx * 32 * k}deg) rotate(${-tx * ty * 8 * k}deg) `;
      }
      w.el.style.transform = `translate(${x}px, ${y}px) ${extra}scale(${sx}, ${sy})`;
      const radius = lerp(r.w * 0.26, W * 0.12, p);
      w.el.style.borderRadius = `${radius / sx}px / ${radius / sy}px`;
      w.el.style.opacity = Math.min(1, p * 12);
      const face = w.faces[app];
      const faceAlpha = clamp(1 - (p - 0.2) / 0.4, 0, 1);
      face.style.opacity = faceAlpha;
      w.pages[app].style.opacity = 1 - faceAlpha;
      const glyph = face.firstElementChild;
      const size = Math.min(W * sx, H * sy) * 0.6 / r.w;
      glyph.style.width = glyph.style.height = `${r.w}px`;
      glyph.style.transform = `translate(-50%, -50%) scale(${size / sx}, ${size / sy})`;
    },
    frame(dt, t) {
      const n = OPEN_ORDER.length;
      this.phones.forEach((ph) => {
        if (!ph.rects.length) return;
        let most = 0;
        const hidden = new Set();
        ph.wins.forEach((w, k) => {
          // cửa sổ thứ hai lệch nửa chu kỳ: cái này đóng thì cái kia mở
          const time = t - k * CYCLE / 2;
          if (time < 0) return;
          const turn = Math.floor(time / CYCLE);
          const app = OPEN_ORDER[(turn * ph.wins.length + k) % n];
          const p = openAmount((time % CYCLE) / CYCLE);
          this.place(ph, w, app, p);
          if (w.open) hidden.add(app);
          most = Math.max(most, p);
        });
        ph.icons.forEach((el, i) => {
          const v = hidden.has(i) ? 'hidden' : '';
          if (el.style.visibility !== v) el.style.visibility = v;
        });
        const blur = Math.round(most * ph.w * 0.05 * 2) / 2;
        if (blur !== ph.blur) {
          ph.blur = blur;
          ph.home.style.filter = blur ? `blur(${blur}px) brightness(${1 - most * 0.15})` : '';
        }
        ph.home.style.transform = `scale(${1 - most * 0.07})`;
      });
    },
    result(stats) {
      return {
        score: stats ? fpsScore(stats) : null,
        extra: [['Lượt mở ứng dụng', String(this.count)], ['Kiểu hiệu ứng', '3'], ['Khung hình giật', stats ? String(stats.jank) : '—']]
      };
    }
  };

  const MODULES = { pixel, ufo, typing, scroll, circle, anim };

  /* ================= Điều khiển chung ================= */
  let toastTimer = 0;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;

  function enterFs() {
    if (fsElement()) return;
    const el = document.documentElement;
    const request = el.requestFullscreen || el.webkitRequestFullscreen;
    const fail = () => toast('Trình duyệt không cho toàn màn hình thật. Bài test vẫn phủ kín trang.');
    if (!request) return fail();
    try {
      const p = request.call(el);
      if (p && p.catch) p.catch(fail);
    } catch (e) {
      fail();
    }
  }

  function exitFs() {
    if (!fsElement()) return;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    const p = exit.call(document);
    if (p && p.catch) p.catch(() => {});
  }

  function updateFsUi() {
    const on = !!fsElement();
    $('fsText').textContent = on ? 'Thoát toàn màn hình' : 'Toàn màn hình';
    $('fsIcon').setAttribute('href', on ? '#i-exit' : '#i-full');
    $('btnFs').setAttribute('aria-label', $('fsText').textContent);
    $('fsFloat').hidden = !on || !stage.hidden;
    state.needsResize = true;
    state.skip = Math.max(state.skip, 3);
  }

  const isTesting = () => state.phase === 'countdown' || state.phase === 'running';

  async function requestWake() {
    try {
      if (!navigator.wakeLock) return;
      const lock = await navigator.wakeLock.request('screen');
      if (!isTesting()) await lock.release();
      else {
        releaseWake();
        state.wake = lock;
      }
    } catch (e) { /* không hỗ trợ: bỏ qua */ }
  }

  function releaseWake() {
    if (state.wake) state.wake.release().catch(() => {});
    state.wake = null;
  }

  let hudTimer = 0;
  function showHud() {
    stage.classList.remove('hud-hidden');
    clearTimeout(hudTimer);
    if (!stage.classList.contains('immersive')) return;
    hudTimer = setTimeout(() => {
      if (state.phase === 'running' && !state.paused && state.module === pixel) stage.classList.add('hud-hidden');
    }, 3000);
  }

  function setPaused(paused) {
    state.paused = paused;
    state.last = 0;
    $('pausedOverlay').hidden = !paused;
    $('pauseText').textContent = paused ? 'Tiếp tục' : 'Tạm dừng';
    $('pauseIcon').setAttribute('href', paused ? '#i-play' : '#i-pause');
    $('btnPause').setAttribute('aria-label', $('pauseText').textContent);
    typing.input.readOnly = paused || typing.auto;
    showHud();
  }

  function stopLoop() {
    cancelAnimationFrame(state.raf);
    state.raf = 0;
  }

  function leaveModule() {
    if (state.module) state.module.leave();
    state.module = null;
    clearTimeout(hudTimer);
    stage.classList.remove('hud-hidden');
  }

  function showScreen(name) {
    $('home').hidden = name !== 'home';
    stage.hidden = name !== 'stage';
    $('results').hidden = name !== 'results';
    document.body.classList.toggle('testing', name === 'stage');
    $('fsFloat').hidden = !fsElement() || name === 'stage';
  }

  function startRun(queue) {
    stopLoop();
    leaveModule();
    stopHomeLoop();
    stopConfetti();
    state.queue = queue.slice();
    state.index = 0;
    state.results = [];
    state.runHz = null;
    state.wallStart = performance.now();
    state.phase = 'countdown';
    showScreen('stage');
    applyViewport();
    requestWake();
    prepareTest();
    state.raf = requestAnimationFrame(loop);
  }

  function prepareTest() {
    const id = state.queue[state.index];
    const t = TESTS[id];
    state.module = MODULES[id];
    state.phase = 'countdown';
    state.countdown = COUNTDOWN * 1000;
    state.elapsed = 0;
    state.rec = createRecorder();
    state.calib = [];
    state.skip = 0;
    state.hudFrames = 0;
    state.hudTime = 0;

    stage.classList.toggle('immersive', id === 'pixel');
    $('hudIcon').setAttribute('href', `#${t.icon}`);
    $('hudName').textContent = t.name;
    $('hudStep').textContent = `Bài ${state.index + 1}/${state.queue.length}`;
    $('hudFps').textContent = '—';
    $('hudMs').textContent = '—';
    updateHudTime();

    $('cdIcon').setAttribute('href', `#${t.icon}`);
    $('cdName').textContent = t.name;
    $('cdHelp').textContent = t.help;
    $('cdNum').textContent = COUNTDOWN;
    $('countdown').hidden = false;

    canvas.hidden = id === 'typing' || id === 'scroll' || id === 'anim';
    $('typing').hidden = id !== 'typing';
    $('scroller').hidden = id !== 'scroll';
    $('anim').hidden = id !== 'anim';

    setPaused(false);
    state.module.enter();
    state.needsResize = true;
  }

  function beginTest() {
    state.runHz = Math.max(state.runHz || 0, estimateHz(state.calib) || 0) || null;
    state.phase = 'running';
    state.last = 0;
    $('countdown').hidden = true;
    state.needsResize = true;
    if (state.module.begin) state.module.begin();
    showHud();
  }

  function resizeStage() {
    state.needsResize = false;
    const rect = $('play').getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, state.module ? state.module.dprCap : 2);
    view.w = Math.max(1, rect.width);
    view.h = Math.max(1, rect.height);
    view.dpr = dpr;
    const pw = Math.round(view.w * dpr);
    const ph = Math.round(view.h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
      state.skip = Math.max(state.skip, 2);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stage.style.setProperty('--bottom-h', `${stage.querySelector('.hud-bottom').offsetHeight}px`);
    if (state.module && state.module.resize) state.module.resize();
  }

  function updateHudTime() {
    const left = Math.max(0, Math.ceil((DURATION * 1000 - state.elapsed) / 1000));
    $('hudTime').textContent = `${left}s`;
    $('hudProgress').style.transform = `scaleX(${clamp(state.elapsed / (DURATION * 1000), 0, 1)})`;
  }

  function loop(now) {
    state.raf = requestAnimationFrame(loop);
    const dt = state.last ? Math.max(0, now - state.last) : 0;
    state.last = now;
    if (state.paused) { state.last = 0; return; }
    if (state.needsResize) resizeStage();

    if (state.phase === 'countdown') {
      if (dt) {
        state.calib.push(dt);
        state.countdown -= dt;
      }
      const n = String(Math.max(1, Math.ceil(state.countdown / 1000)));
      const el = $('cdNum');
      if (el.textContent !== n) {
        el.textContent = n;
        el.classList.remove('pop');
        void el.offsetWidth;
        el.classList.add('pop');
      }
      if (state.countdown <= 0) beginTest();
      return;
    }
    if (state.phase !== 'running') return;

    const m = state.module;
    if (m.waiting && m.waiting(dt)) return;

    if (dt) {
      state.elapsed += dt;
      if (state.skip > 0) state.skip--;
      else {
        const win = record(state.rec, dt);
        if (win != null && m.onWindow) m.onWindow(win);
        state.hudFrames++;
        state.hudTime += dt;
      }
    }
    m.frame(dt, state.elapsed);

    if (state.hudTime >= 250) {
      $('hudFps').textContent = Math.round(state.hudFrames * 1000 / state.hudTime);
      $('hudMs').textContent = (state.hudTime / state.hudFrames).toFixed(1);
      state.hudFrames = 0;
      state.hudTime = 0;
      updateHudTime();
    }
    if (state.elapsed >= DURATION * 1000) finishTest('done');
  }

  function resetRun() {
    state.elapsed = 0;
    state.rec = createRecorder();
    state.last = 0;
    state.hudFrames = 0;
    state.hudTime = 0;
    $('hudFps').textContent = '—';
    $('hudMs').textContent = '—';
    updateHudTime();
  }

  function collectResult(status) {
    const id = state.queue[state.index];
    const stats = computeStats(state.rec);
    const r = state.module.result(stats);
    let note = r.note || '';
    if (status === 'skipped') note = 'Đã bỏ qua nên không tính điểm';
    if (status === 'stopped') note = 'Dừng giữa chừng nên không tính điểm';
    state.results.push({
      id, stats, status, note, extra: r.extra, auto: !!r.auto,
      score: status === 'done' ? r.score : null,
      duration: state.elapsed
    });
  }

  function finishTest(status) {
    collectResult(status);
    leaveModule();
    state.index++;
    if (state.index < state.queue.length) prepareTest();
    else showResults();
  }

  function stopAll() {
    if (!isTesting()) return;
    if (state.phase === 'running' && state.elapsed >= 1000) collectResult('stopped');
    if (state.results.length) {
      showResults();
      toast('Đã dừng tất cả bài kiểm tra');
    } else {
      goHome();
      toast('Đã dừng. Chưa có số liệu để hiển thị.');
    }
  }

  function goHome() {
    stopLoop();
    leaveModule();
    releaseWake();
    stopConfetti();
    state.phase = 'home';
    showScreen('home');
    window.scrollTo(0, 0);
    startHomeLoop();
  }

  /* ================= Thông tin môi trường ================= */
  function browserName() {
    const ua = navigator.userAgent;
    const list = [
      [/Zalo[^\d]*([\d.]+)/i, 'Zalo (trong ứng dụng)'], [/FBAV\/([\d.]+)/, 'Facebook (trong ứng dụng)'],
      [/Instagram ([\d.]+)/, 'Instagram (trong ứng dụng)'], [/coc_coc_browser\/([\d.]+)/, 'Cốc Cốc'],
      [/Edg(?:e|A|iOS)?\/([\d.]+)/, 'Microsoft Edge'], [/OPR\/([\d.]+)/, 'Opera'], [/SamsungBrowser\/([\d.]+)/, 'Samsung Internet'],
      [/(?:Firefox|FxiOS)\/([\d.]+)/, 'Firefox'], [/(?:Chrome|CriOS)\/([\d.]+)/, 'Chrome'], [/Version\/([\d.]+).*Safari/, 'Safari']
    ];
    for (const [re, name] of list) {
      const m = ua.match(re);
      if (m) return `${name} ${m[1].split('.')[0]}`;
    }
    return 'Không xác định';
  }

  const isIpad = () => /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  function osName() {
    if (state.osName) return state.osName;
    const ua = navigator.userAgent;
    let m;
    if (isIpad()) return 'iPadOS';
    if ((m = ua.match(/iPhone OS (\d+[_\d]*)/))) return `iOS ${m[1].replace(/_/g, '.')}`;
    if (/Android/.test(ua)) return 'Android';
    if (/Windows/.test(ua)) return 'Windows';
    if (/CrOS/.test(ua)) return 'ChromeOS';
    if (/Mac OS X/.test(ua)) return 'macOS';
    if (/Linux/.test(ua)) return 'Linux';
    return 'Không xác định';
  }

  async function detectOs() {
    try {
      const d = navigator.userAgentData;
      if (!d) return;
      const v = await d.getHighEntropyValues(['platformVersion']);
      const major = parseInt(v.platformVersion, 10);
      if (d.platform === 'Windows') state.osName = major >= 13 ? 'Windows 11' : 'Windows 10 hoặc cũ hơn';
      else if (d.platform === 'Android' && major) state.osName = `Android ${major}`;
      else if (d.platform) state.osName = `${d.platform} ${v.platformVersion || ''}`.trim();
      if (state.phase === 'home') renderEnv($('envHome'));
    } catch (e) { /* giữ kết quả từ user agent */ }
  }

  let gpuCache = null;
  function gpuName() {
    if (gpuCache) return gpuCache;
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return (gpuCache = 'Không có WebGL');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpuCache = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    } catch (e) {
      gpuCache = 'Không đọc được';
    }
    return gpuCache;
  }

  function envList() {
    const mq = (q) => window.matchMedia && window.matchMedia(q).matches;
    const dpr = window.devicePixelRatio || 1;
    const ua = navigator.userAgent;
    const touch = navigator.maxTouchPoints || 0;
    const device = isIpad() || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'Máy tính bảng' : /Mobi|iPhone/.test(ua) ? 'Điện thoại' : 'Máy tính';
    const gamut = mq('(color-gamut: rec2020)') ? 'Rec.2020' : mq('(color-gamut: p3)') ? 'Display P3' : 'sRGB';
    const conn = navigator.connection && navigator.connection.effectiveType;
    const fsOk = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    return [
      ['Trình duyệt', browserName(), 'i-globe'],
      ['Hệ điều hành', osName(), 'i-chip'],
      ['Loại thiết bị', device, 'i-monitor'],
      ['Màn hình (CSS px)', `${screen.width} × ${screen.height}`, 'i-monitor'],
      ['Điểm ảnh ước tính', `${Math.round(screen.width * dpr)} × ${Math.round(screen.height * dpr)}`, 'i-pixel'],
      ['Khung hiển thị', `${window.innerWidth} × ${window.innerHeight}`, 'i-full'],
      ['Tỉ lệ điểm ảnh (DPR)', dpr.toFixed(2), 'i-pixel'],
      ['Tần số quét ước tính', refHz() ? `${refHz()} Hz` : 'Đang đo…', 'i-gauge'],
      ['Độ sâu màu', `${screen.colorDepth} bit`, 'i-circle'],
      ['Dải màu / HDR', `${gamut} / ${mq('(dynamic-range: high)') ? 'Có HDR' : 'Không HDR'}`, 'i-bolt'],
      ['Số luồng CPU', navigator.hardwareConcurrency ? String(navigator.hardwareConcurrency) : 'Trình duyệt ẩn', 'i-chip'],
      ['RAM (làm tròn)', navigator.deviceMemory ? `Khoảng ${navigator.deviceMemory} GB` : 'Trình duyệt ẩn', 'i-chip'],
      ['Cảm ứng', touch ? `Có (${touch} điểm)` : 'Không', 'i-circle'],
      ['Toàn màn hình', fsOk ? 'Hỗ trợ' : 'Không hỗ trợ', 'i-full'],
      ['Ngôn ngữ / Múi giờ', `${navigator.language} / ${Intl.DateTimeFormat().resolvedOptions().timeZone || '—'}`, 'i-clock'],
      ['Mạng', `${navigator.onLine ? 'Trực tuyến' : 'Ngoại tuyến'}${conn ? ` (${conn.toUpperCase()})` : ''}`, 'i-globe'],
      ['GPU (WebGL)', gpuName(), 'i-chip', true],
      ['User Agent', ua, 'i-info', true]
    ];
  }

  function renderEnv(el, list = envList()) {
    el.innerHTML = list.map(([k, v, i, wide]) =>
      `<div class="info${wide ? ' wide' : ''}">${icon(i)}<div><small>${esc(k)}</small><b>${esc(v)}</b></div></div>`).join('');
  }

  /* ================= Kết quả ================= */
  function summarize() {
    const results = state.results;
    const measured = results.filter((r) => r.stats);
    const frames = measured.reduce((a, r) => a + r.stats.frames, 0);
    const time = measured.reduce((a, r) => a + r.stats.time, 0);
    const scored = results.filter((r) => r.score != null);
    const weight = scored.reduce((a, r) => a + TESTS[r.id].weight, 0);
    const total = weight ? Math.round(scored.reduce((a, r) => a + r.score * TESTS[r.id].weight, 0) / weight) : null;
    return {
      results, total,
      done: results.filter((r) => r.status === 'done').length,
      planned: state.queue.length,
      onlyTyping: scored.length > 0 && scored.every((r) => r.id === 'typing' && !r.auto),
      partial: scored.length < ORDER.length,
      testTime: results.reduce((a, r) => a + r.duration, 0),
      wallTime: state.wallTime,
      avg: time ? frames * 1000 / time : null,
      min: measured.length ? Math.min(...measured.map((r) => r.stats.min)) : null,
      max: measured.length ? Math.max(...measured.map((r) => r.stats.max)) : null,
      ft: frames ? time / frames : null,
      stability: frames ? measured.reduce((a, r) => a + r.stats.stability * r.stats.frames, 0) / frames : null,
      low1: measured.length ? Math.min(...measured.map((r) => r.stats.low1)) : null,
      hz: refHz(),
      scoredCount: scored.length,
      date: new Date().toLocaleString('vi-VN'),
      env: envList()
    };
  }

  function rankOf(s) {
    if (s.total == null) return { grade: '—', label: 'Chưa đủ dữ liệu', desc: 'Hãy chạy trọn ít nhất một bài kiểm tra.', color: '#a3aed0' };
    const table = [
      [90, 'S', '🚀 Rất mạnh', 'Khung hình cao và đều trong các bài đã đo.', '#34d399'],
      [75, 'A', '💪 Mạnh', 'Thiết bị chạy mượt, đáp ứng tốt đa số nhu cầu.', '#22d3ee'],
      [60, 'B', '👍 Khá', 'Dùng ổn, đôi lúc có thể giảm khung hình khi tải nặng.', '#a855f7'],
      [45, 'C', '🙂 Trung bình', 'Nên đóng bớt ứng dụng, tắt tiết kiệm pin rồi đo lại.', '#facc15'],
      [0, 'D', '🐢 Yếu', 'Khung hình thấp hoặc không đều khi kiểm tra.', '#f43f5e']
    ];
    const [, grade, label, desc, color] = table.find((r) => s.total >= r[0]);
    if (s.onlyTyping) return { grade, label: `Kỹ năng gõ: hạng ${grade}`, desc: 'Điểm này phản ánh tay gõ, không đánh giá sức mạnh thiết bị.', color };
    return {
      grade, color,
      label: `${label} (hạng ${grade})`,
      desc: s.partial ? `${desc} Xếp loại tạm tính vì chỉ có ${s.scoredCount}/${ORDER.length} bài được chấm.` : desc
    };
  }

  const duration = (ms) => {
    const s = Math.round(ms / 1000);
    return s >= 60 ? `${Math.floor(s / 60)} phút ${s % 60} giây` : `${s} giây`;
  };

  function summaryTiles(s) {
    return [
      ['Bài hoàn thành × thời lượng', `${s.done}/${s.planned} × ${DURATION}s`, 'i-trophy'],
      ['Thời gian đo', duration(s.testTime), 'i-clock'],
      ['Tổng thời gian', duration(s.wallTime), 'i-clock'],
      ['FPS trung bình', fmt(s.avg), 'i-gauge'],
      ['FPS thấp nhất', fmt(s.min), 'i-down'],
      ['FPS cao nhất', fmt(s.max), 'i-up'],
      ['Thời gian khung hình TB', s.ft == null ? '—' : `${fmt(s.ft, 2)} ms`, 'i-bolt'],
      ['Độ ổn định FPS', s.stability == null ? '—' : `${fmt(s.stability)}%`, 'i-pulse'],
      ['FPS 1% thấp', fmt(s.low1), 'i-alert'],
      ['Tần số quét ước tính', s.hz ? `${s.hz} Hz` : '—', 'i-monitor']
    ];
  }

  const statRows = (r) => r.stats ? [
    ['FPS TB', fmt(r.stats.avg)], ['Thấp / Cao', `${fmt(r.stats.min)} / ${fmt(r.stats.max)}`],
    ['Khung hình', `${fmt(r.stats.ft, 2)} ms`], ['Ổn định', `${fmt(r.stats.stability)}%`]
  ] : [];

  function showResults() {
    stopLoop();
    leaveModule();
    releaseWake();
    state.phase = 'results';
    state.wallTime = performance.now() - state.wallStart;
    const s = summarize();
    state.summary = s;
    const rank = rankOf(s);
    showScreen('results');
    window.scrollTo(0, 0);

    $('rankTitle').textContent = rank.label;
    $('rankDesc').textContent = rank.desc;

    const ring = $('ringFg');
    ring.style.strokeDashoffset = '326.73';
    ring.style.stroke = rank.color;
    void ring.getBoundingClientRect();
    ring.style.strokeDashoffset = String(326.73 * (1 - (s.total || 0) / 100));
    countUp($('totalScore'), s.total);

    $('summary').innerHTML = summaryTiles(s).map(([k, v, i]) => `<div class="tile">${icon(i)}<small>${k}</small><b>${esc(v)}</b></div>`).join('');

    $('testResults').innerHTML = s.results.map((r) => {
      const t = TESTS[r.id];
      const rows = statRows(r).concat(r.extra).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
      return `<article class="card" style="--c:${t.color}"><span class="card-icon">${icon(t.icon)}</span><h3>${t.name}</h3>` +
        `<div class="score">${r.score == null ? '—' : r.score}<small>/100</small></div><div class="bar"><i style="width:${r.score || 0}%"></i></div>` +
        (r.note ? `<p>${esc(r.note)}</p>` : '') + `<dl>${rows}</dl></article>`;
    }).join('');

    $('legend').innerHTML = s.results.map((r) => `<span style="--c:${TESTS[r.id].color}">${TESTS[r.id].name}</span>`).join('');
    renderEnv($('envResult'), s.env);
    drawChart();
    makeReport(s, rank);
    if (s.total != null && s.total >= 60) startConfetti();
  }

  let countRaf = 0;
  function countUp(el, target) {
    cancelAnimationFrame(countRaf);
    if (target == null) { el.textContent = '—'; return; }
    const start = performance.now();
    const step = (now) => {
      const p = clamp((now - start) / 1200, 0, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) countRaf = requestAnimationFrame(step);
    };
    el.textContent = '0';
    countRaf = requestAnimationFrame(step);
  }

  function drawChart() {
    const c = $('chart');
    const rect = c.getBoundingClientRect();
    if (!rect.width || !state.summary) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(rect.width * dpr);
    c.height = Math.round(rect.height * dpr);
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintChart(x, 0, 0, rect.width, rect.height, state.summary);
  }

  function paintChart(x, left, top, w, h, s) {
    const points = [];
    s.results.forEach((r) => { if (r.stats) r.stats.windows.forEach((v) => points.push([v, TESTS[r.id].color])); });
    x.font = '12px system-ui, sans-serif';
    x.fillStyle = '#a3aed0';
    if (!points.length) { x.fillText('Chưa có dữ liệu', left + 10, top + 20); return; }
    const peak = Math.ceil(Math.max(60, ...points.map((p) => p[0])) / 30) * 30;
    const gx = left + 34;
    const gw = w - 38;
    const gy = top + 10;
    const gh = h - 20;
    for (let i = 0; i <= 4; i++) {
      const y = gy + gh * i / 4;
      x.fillStyle = '#2c3763';
      x.fillRect(gx, y, gw, 1);
      x.fillStyle = '#a3aed0';
      x.fillText(String(Math.round(peak * (1 - i / 4))), left + 4, y + 4);
    }
    const bw = gw / points.length;
    points.forEach(([v, color], i) => {
      const bh = gh * Math.min(v / peak, 1);
      x.fillStyle = color;
      x.fillRect(gx + i * bw, gy + gh - bh, Math.max(1, bw - (bw > 4 ? 1 : 0)), bh);
    });
  }

  /* ================= Ảnh kết quả ================= */
  function wrapText(x, text, max) {
    const lines = [];
    let line = '';
    for (const ch of String(text)) {
      if (x.measureText(line + ch).width > max && line) {
        const cut = line.lastIndexOf(' ');
        if (cut > line.length * 0.5) {
          lines.push(line.slice(0, cut));
          line = line.slice(cut + 1) + ch;
        } else {
          lines.push(line);
          line = ch;
        }
      } else line += ch;
    }
    if (line) lines.push(line);
    return lines;
  }

  function makeReport(s, rank) {
    const W = 1080;
    const font = (size, weight = 400) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = 10;
    let x = c.getContext('2d');
    x.font = font(24);
    const env = s.env.map(([k, v]) => ({ k, lines: wrapText(x, v, 660) }));
    const envHeight = env.reduce((a, e) => a + e.lines.length * 32 + 8, 0);
    const tiles = summaryTiles(s);
    const testsTop = 540 + Math.ceil(tiles.length / 2) * 104 + 20;
    const chartTop = testsTop + 60 + s.results.length * 150;
    const envTop = chartTop + 380;
    c.height = envTop + 60 + envHeight + 80;
    x = c.getContext('2d');

    const text = (t, px, py, size, color = '#eef2ff', weight = 400, align = 'left') => {
      x.font = font(size, weight);
      x.fillStyle = color;
      x.textAlign = align;
      x.fillText(t, px, py);
      x.textAlign = 'left';
    };
    const box = (px, py, w, h) => {
      x.fillStyle = '#141a33';
      x.fillRect(px, py, w, h);
    };

    x.fillStyle = '#0a0e1f';
    x.fillRect(0, 0, W, c.height);
    for (let i = 0; i < W / 12; i++) {
      for (let j = 0; j < 4; j++) {
        x.fillStyle = PALETTE[(Math.random() * PALETTE.length) | 0];
        x.fillRect(i * 12, j * 12, 12, 12);
      }
    }
    text('KIỂM TRA THIẾT BỊ MẠNH HAY YẾU', W / 2, 120, 42, '#eef2ff', 800, 'center');
    text(s.date, W / 2, 162, 24, '#a3aed0', 400, 'center');

    x.lineWidth = 22;
    x.strokeStyle = '#2c3763';
    x.beginPath();
    x.arc(W / 2, 310, 108, 0, Math.PI * 2);
    x.stroke();
    if (s.total) {
      x.strokeStyle = rank.color;
      x.lineCap = 'round';
      x.beginPath();
      x.arc(W / 2, 310, 108, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.total / 100);
      x.stroke();
    }
    text(s.total == null ? '—' : String(s.total), W / 2, 325, 76, '#eef2ff', 800, 'center');
    text('/ 100 điểm', W / 2, 362, 22, '#a3aed0', 400, 'center');
    text(rank.label, W / 2, 482, 40, rank.color, 800, 'center');
    if (s.partial) text(`Số bài được chấm: ${s.scoredCount}/${ORDER.length}`, W / 2, 520, 22, '#facc15', 400, 'center');

    tiles.forEach(([k, v], i) => {
      const px = 40 + (i % 2) * 505;
      const py = 540 + Math.floor(i / 2) * 104;
      box(px, py, 495, 94);
      text(k, px + 20, py + 34, 22, '#a3aed0');
      text(v, px + 20, py + 75, 32, '#eef2ff', 700);
    });

    text('ĐIỂM TỪNG BÀI', 40, testsTop + 36, 30, '#22d3ee', 800);
    s.results.forEach((r, i) => {
      const t = TESTS[r.id];
      const py = testsTop + 60 + i * 150;
      box(40, py, 1000, 138);
      x.fillStyle = t.color;
      x.fillRect(40, py, 8, 138);
      text(t.name, 68, py + 38, 28, '#eef2ff', 700);
      text(r.score == null ? '—' : `${r.score}/100`, 1018, py + 40, 34, t.color, 800, 'right');
      const first = statRows(r).map(([k, v]) => `${k} ${v}`).join('  ·  ');
      const second = r.note || r.extra.map(([k, v]) => `${k}: ${v}`).join('  ·  ');
      x.font = font(21);
      text(wrapText(x, first || 'Không có số liệu FPS', 950)[0], 68, py + 78, 21, '#a3aed0');
      x.font = font(21);
      const lines = wrapText(x, second, 950).slice(0, 2);
      lines.forEach((line, n) => text(line, 68, py + 106 + n * 26, 21, '#a3aed0'));
    });

    text('BIỂU ĐỒ FPS', 40, chartTop + 40, 30, '#22d3ee', 800);
    box(40, chartTop + 60, 1000, 290);
    paintChart(x, 52, chartTop + 70, 976, 270, s);

    text('TRÌNH DUYỆT VÀ MÔI TRƯỜNG HIỂN THỊ', 40, envTop + 30, 30, '#22d3ee', 800);
    let y = envTop + 80;
    env.forEach((e) => {
      text(e.k, 40, y, 24, '#a3aed0');
      e.lines.forEach((line, n) => text(line, 380, y + n * 32, 24));
      y += e.lines.length * 32 + 8;
    });
    text('Số đo thực tế trên trình duyệt, chỉ mang tính tham khảo.', W / 2, c.height - 30, 20, '#a3aed0', 400, 'center');

    state.reportBlob = null;
    $('reportImg').removeAttribute('src');
    c.toBlob((blob) => {
      if (!blob || state.summary !== s) return;
      state.reportBlob = blob;
      if (state.reportUrl) URL.revokeObjectURL(state.reportUrl);
      state.reportUrl = URL.createObjectURL(blob);
      $('reportImg').src = state.reportUrl;
    }, 'image/png');
  }

  function downloadReport() {
    if (!state.reportBlob) return toast('Ảnh đang được tạo, hãy thử lại sau 1 giây');
    const a = document.createElement('a');
    a.href = state.reportUrl;
    a.download = 'ket-qua-thiet-bi.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('Đang tải ảnh. Nếu không thấy, nhấn giữ ảnh bên dưới để lưu.');
  }

  function copyText(text) {
    const legacy = () => {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      area.remove();
      toast(ok ? 'Đã sao chép kết quả' : 'Không chia sẻ được, hãy dùng nút Tải ảnh');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast('Đã sao chép kết quả'), legacy);
    } else legacy();
  }

  async function shareReport() {
    const s = state.summary;
    if (!s) return;
    const rank = rankOf(s);
    const url = location.protocol.startsWith('http') ? location.href : '';
    const text = `Kiểm tra thiết bị: ${s.total == null ? '—' : s.total}/100 điểm — ${rank.label}. FPS trung bình ${fmt(s.avg)}, ổn định ${fmt(s.stability)}%.`;
    const full = url ? `${text}\n${url}` : text;
    if (!navigator.share) return copyText(full);
    try {
      const file = state.reportBlob && window.File ? new File([state.reportBlob], 'ket-qua-thiet-bi.png', { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], text: full });
      else await navigator.share(url ? { title: 'Kết quả kiểm tra thiết bị', text, url } : { title: 'Kết quả kiểm tra thiết bị', text });
    } catch (e) {
      if (e.name !== 'AbortError') copyText(full);
    }
  }

  /* ================= Pháo giấy ================= */
  let confettiRaf = 0;
  function stopConfetti() {
    cancelAnimationFrame(confettiRaf);
    const c = $('confetti');
    c.width = 1;
    c.height = 1;
  }

  function startConfetti() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    stopConfetti();
    const c = $('confetti');
    const w = c.width = window.innerWidth;
    const h = c.height = window.innerHeight;
    const x = c.getContext('2d');
    const bits = Array.from({ length: 160 }, () => ({
      x: Math.random() * w, y: -Math.random() * h * 0.6, vx: Math.random() * 80 - 40, vy: 160 + Math.random() * 240,
      s: 5 + Math.random() * 7, c: PALETTE[(Math.random() * 7) | 0]
    }));
    const start = performance.now();
    const step = (now) => {
      const t = Math.max(0, (now - start) / 1000);
      if (t > 3.5) return stopConfetti();
      x.clearRect(0, 0, w, h);
      x.globalAlpha = Math.min(1, 3.5 - t);
      bits.forEach((b) => {
        x.fillStyle = b.c;
        x.fillRect(b.x + b.vx * t + Math.sin(t * 5 + b.s) * 12, b.y + b.vy * t, b.s, b.s * 0.6);
      });
      confettiRaf = requestAnimationFrame(step);
    };
    confettiRaf = requestAnimationFrame(step);
  }

  /* ================= Trang chủ ================= */
  const home = { raf: 0, last: 0, samples: [], frames: 0, time: 0, noiseAge: Infinity, noise: createNoise() };

  function drawHero() {
    const hero = $('heroNoise');
    const cols = Math.max(1, Math.ceil(hero.clientWidth / 14));
    const rows = Math.max(1, Math.ceil(hero.clientHeight / 14));
    home.noise.update(cols, rows, 0.08);
    if (hero.width !== cols || hero.height !== rows) {
      hero.width = cols;
      hero.height = rows;
    }
    hero.getContext('2d').drawImage(home.noise.canvas, 0, 0);
  }

  function homeLoop(now) {
    home.raf = requestAnimationFrame(homeLoop);
    const dt = home.last ? now - home.last : 0;
    home.last = now;
    if (!dt || dt > 500) return;
    home.frames++;
    home.time += dt;
    home.noiseAge += dt;
    home.samples.push(dt);
    if (home.noiseAge >= 200) {
      const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!still || home.noiseAge === Infinity) drawHero();
      home.noiseAge = 0;
    }
    if (home.time >= 500) {
      $('homeFps').textContent = Math.round(home.frames * 1000 / home.time);
      home.frames = 0;
      home.time = 0;
    }
    if (home.samples.length >= 90) {
      const first = !state.homeHz;
      state.homeHz = Math.max(state.homeHz || 0, estimateHz(home.samples) || 0) || null;
      home.samples = [];
      $('homeHz').textContent = state.homeHz ? `${state.homeHz} Hz` : '—';
      if (first) renderEnv($('envHome'));
    }
  }

  function startHomeLoop() {
    stopHomeLoop();
    home.last = 0;
    home.samples = [];
    home.frames = 0;
    home.time = 0;
    home.noiseAge = Infinity;
    renderEnv($('envHome'));
    drawHero();
    home.raf = requestAnimationFrame(homeLoop);
  }

  function stopHomeLoop() { cancelAnimationFrame(home.raf); }

  /* ================= Khung nhìn và sự kiện ================= */
  function applyViewport() {
    const vv = window.visualViewport;
    const useVv = vv && Math.abs(vv.scale - 1) < 0.01;
    const h = useVv ? vv.height : window.innerHeight;
    const top = useVv ? vv.offsetTop : 0;
    document.documentElement.style.setProperty('--app-h', `${h}px`);
    document.documentElement.style.setProperty('--app-top', `${top}px`);
    stage.classList.toggle('compact', h < 600);
    state.needsResize = true;
  }

  function runFull(queue) {
    enterFs();
    startRun(queue);
  }

  function init() {
    $('cards').innerHTML = ORDER.map((id, i) => {
      const t = TESTS[id];
      return `<article class="card" style="--c:${t.color};animation-delay:${i * 0.08}s"><span class="card-icon">${icon(t.icon)}</span>` +
        `<h3>${i + 1}. ${t.name}</h3><p>${t.sub}</p><button type="button" class="btn" data-test="${id}">${icon('i-play')} Chạy bài này (30s)</button></article>`;
    }).join('');

    $('cards').addEventListener('click', (e) => {
      const b = e.target.closest('[data-test]');
      if (!b) return;
      typing.auto = true;
      runFull([b.dataset.test]);
    });
    $('btnAuto').addEventListener('click', () => {
      typing.auto = true;
      runFull(ORDER);
    });
    $('btnPause').addEventListener('click', () => setPaused(!state.paused));
    $('btnResume').addEventListener('click', () => {
      setPaused(false);
      if (state.module === typing && state.phase === 'running') typing.begin();
    });
    $('btnRestart').addEventListener('click', () => {
      startRun(state.queue);
      toast('Làm lại từ đầu');
    });
    $('btnSkip').addEventListener('click', () => { if (isTesting()) finishTest('skipped'); });
    $('btnStop').addEventListener('click', stopAll);
    $('btnFs').addEventListener('click', () => {
      if (fsElement()) exitFs();
      else enterFs();
      showHud();
    });
    $('fsFloat').addEventListener('click', exitFs);
    $('btnDownload').addEventListener('click', downloadReport);
    $('btnShare').addEventListener('click', shareReport);
    $('btnAgain').addEventListener('click', () => runFull(state.queue));
    $('btnHome').addEventListener('click', goHome);

    $('pixelPrev').addEventListener('click', () => { if (state.module === pixel) { pixel.go(-1); showHud(); } });
    $('pixelNext').addEventListener('click', () => { if (state.module === pixel) { pixel.go(1); showHud(); } });
    $('pixelFlag').addEventListener('click', () => { if (state.module === pixel) { pixel.flag(); showHud(); } });
    canvas.addEventListener('click', () => {
      if (state.module !== pixel || state.phase !== 'running') return;
      if (!stage.classList.contains('hud-hidden')) pixel.go(1);
      showHud();
    });
    stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') showHud(); });
    document.addEventListener('keydown', (e) => { if (isTesting() && e.key === 'Tab') showHud(); });

    $('modeSeg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (b) typing.setMode(b.dataset.mode === 'auto');
    });
    $('langSeg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-lang]');
      if (b) typing.setLang(b.dataset.lang);
    });
    typing.input.addEventListener('input', () => typing.onInput());
    typing.input.addEventListener('paste', (e) => e.preventDefault());
    typing.input.addEventListener('drop', (e) => e.preventDefault());

    const el = scroll.el;
    const userScroll = (ms) => { scroll.userUntil = performance.now() + ms; };
    el.addEventListener('touchstart', () => { scroll.touching = true; }, { passive: true });
    ['touchend', 'touchcancel'].forEach((type) => el.addEventListener(type, () => {
      scroll.touching = false;
      userScroll(1000);
    }, { passive: true }));
    el.addEventListener('wheel', () => userScroll(1000), { passive: true });
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') userScroll(1500); });
    el.addEventListener('scroll', () => {
      const now = performance.now();
      if (now < scroll.userUntil) scroll.userUntil = Math.max(scroll.userUntil, now + 250);
    }, { passive: true });

    document.addEventListener('fullscreenchange', updateFsUi);
    document.addEventListener('webkitfullscreenchange', updateFsUi);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (isTesting() && !state.paused) setPaused(true);
      } else {
        home.last = 0;
        if (isTesting()) requestWake();
      }
    });

    let resizeTimer = 0;
    const onResize = () => {
      applyViewport();
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (state.phase === 'results') drawChart(); }, 150);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', applyViewport);
      window.visualViewport.addEventListener('scroll', applyViewport);
    }
    if (window.ResizeObserver) new ResizeObserver(() => { state.needsResize = true; }).observe($('play'));

    applyViewport();
    updateFsUi();
    startHomeLoop();
    detectOs();
  }

  init();
})();
