/* =========================================================
   KHÁM PHÁ VIỆT NAM – Lõi ứng dụng
   (giọng đọc, bản đồ, hành trình 7 bước, sao vàng, hộ chiếu, huy hiệu,
    bằng khen, bưu thiếp gửi ông bà)
   ========================================================= */
(function () {
  const KP = window.KP = window.KP || {};
  const STOPS = window.STOPS, CHANG = window.CHANG, M = window.MAPDATA, PH = KP.PH;
  const N_STOPS = STOPS.length;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rand = n => Math.floor(Math.random() * n);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[rand(a.length)];
  KP.$ = $; KP.esc = esc; KP.rand = rand; KP.shuffle = shuffle;
  /* Song ngữ (js/song-ngu.js): T(vi, en) theo TTV.ngonNgu(); câu chữ bài học giữ tiếng Việt (lang="vi") */
  const T = (vi, en) => KP.T ? KP.T(vi, en) : vi;
  const EN = () => !!(KP.en && KP.en());
  const PHX = k => (EN() && KP.PE && KP.PE[k] != null) ? KP.PE[k] : PH[k];   // chữ hiện của câu cố định
  const viS = h => `<span lang="vi">${h}</span>`;
  const tenChang = c => EN() && KP.CHANG_EN ? KP.CHANG_EN[c.id] : c.name;

  /* Ảnh Trâu Con & logo chính thức: lấy từ bộ mẫu chung (mau.cvcec.org/assets). */
  const ASSET = {
    mascot: ['https://mau.cvcec.org/assets/trau-wave.png'],
    logo: ['https://mau.cvcec.org/assets/logo.png']
  };
  KP.img = { mascot: '', logo: '', mascotLocal: false };
  function resolveImg(key) {
    return new Promise(res => {
      const list = ASSET[key].slice();
      const tryNext = () => {
        if (!list.length) return res('');
        const src = list.shift(), im = new Image();
        im.onload = () => res(src); im.onerror = tryNext; im.src = src;
      };
      tryNext();
    });
  }

  /* ---------------- Lưu tiến trình (trên máy này) ---------------- */
  const KEY = 'kpvn-tien-trinh-v1';
  let memState = null;
  function fresh() { return { v: 1, stars: {}, manual: 0, name: '', sound: true, seen: false }; }
  function load() {
    try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.v === 1 && v.stars) return Object.assign(fresh(), v); } catch (e) { }
    return memState || fresh();
  }
  const state = KP.state = load();
  function save() { memState = state; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { } }
  KP.save = save;
  const starCount = () => STOPS.filter(s => state.stars[s.id]).length;
  function unlockedIdx() { let i = 0; while (i < N_STOPS - 1 && state.stars[STOPS[i].id]) i++; return Math.max(i, state.manual || 0); }
  const isUnlocked = i => i <= unlockedIdx();
  function currentIdx() { for (let i = 0; i < N_STOPS; i++) if (!state.stars[STOPS[i].id]) return i; return N_STOPS - 1; }

  /* ---------------- Âm thanh hiệu ứng ---------------- */
  const Snd = KP.Snd = {
    ctx: null,
    get() {
      if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) this.ctx = new C(); }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone(freqs, dur, type, gap, vol) {
      if (!state.sound) return; const c = this.get(); if (!c) return;
      const t0 = c.currentTime;
      freqs.forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain(), t = t0 + i * (gap || .09);
        o.type = type || 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol || .16, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + (dur || .15));
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + (dur || .15) + .05);
      });
    },
    ok() { this.tone([660, 880], .18, 'triangle', .1); },
    no() { this.tone([240, 190], .22, 'sine', .12, .12); },
    pop() { this.tone([520], .08, 'triangle'); },
    star() { this.tone([523, 659, 784, 1047, 1319], .32, 'triangle', .09, .14); },
    gong(f) {
      if (!state.sound) return; const c = this.get(); if (!c) return; const t = c.currentTime;
      [1, 2.01, 2.76, 4.1].forEach((m, i) => {
        const o = c.createOscillator(), g = c.createGain(), v = [.3, .12, .08, .04][i];
        o.type = 'sine'; o.frequency.value = f * m;
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6 / (i + 1));
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 1.8);
      });
    }
  };

  /* ---------------- Giọng đọc ----------------
     Mỗi câu nói là một danh sách "mảnh". Mảnh nào đã có file giọng Trâu Con (Kore)
     (js/audio-manifest.js) thì phát file; mảnh nào chưa có thì đọc bằng giọng
     máy của thiết bị QUA BỘ MẪU (TTV.phat({ chu }), quy tắc 7 từ 17-11-2026),
     chia thành từng câu ngắn để không bị ngắt giữa chừng. Lời đọc không gọi
     speechSynthesis trực tiếp; bộ mẫu tự mở khoá giọng máy ở lần chạm đầu. */
  const ttvPhat = () => { const T = window.TTV; return T ? (T.phat || (T.giong && T.giong.phat) || null) : null; };
  const ttvDung = () => { const T = window.TTV; try { if (T && T.giong && T.giong.dung) T.giong.dung(); } catch (e) { } };
  const Voice = KP.Voice = {
    token: 0, vi: null, hasVi: false, audio: null, ttsOn: false,
    stat: { ok: 0, fail: 0, last: '' }, warned: 0, log: [],
    init() {
      /* Máy có giọng tiếng Việt không (chỉ để báo trong Cài đặt); bộ mẫu tự chọn giọng */
      try { const T = window.TTV; if (T && T.giong && T.giong.coGiongViet) T.giong.coGiongViet().then(c => { this.hasVi = !!c; }); } catch (e) { }
      /* Mở khoá giọng máy trên iPad ở lần chạm đầu: bộ mẫu chung tự làm (TTV.giong.moKhoa). */
    },
    /* Máy không đọc được: báo một lần, phụ đề vẫn chạy theo nhịp đọc */
    fail(code) {
      this.stat.fail++; this.stat.last = code;
      if (code === 'nostart') {
        if (this.jamWarned) return; this.jamWarned = true;
        if (typeof toast === 'function') toast(T('🔇 Bộ đọc giọng của máy đang bị kẹt nên Trâu Con chưa nói được. Bạn hãy thoát hẳn trình duyệt (trên Mac bấm ⌘Q) rồi mở lại. Phụ đề vẫn chạy để bé đọc theo.', '🔇 The device’s speech engine is stuck, so Trâu Con cannot talk yet. Please quit the browser completely (on a Mac press ⌘Q) and open it again. Subtitles keep running so you can read along.'), 9000);
        return;
      }
      if (this.warned >= 2 || (this.warned && this.stat.ok)) return;
      this.warned++;
      const msg = this.warned === 1
        ? T('🔇 Máy chưa phát được giọng đọc. Bạn bấm nút 🔊 hoặc ▶ để nghe lại nhé.', '🔇 The device could not play the voice. Tap 🔊 or ▶ to listen again.')
        : T('🔇 Trình duyệt này đang chặn giọng đọc. Hãy mở trang vietnam.cvcec.org bằng Chrome, Safari hoặc Edge (không mở trong khung xem trước), và kiểm tra loa của máy.', '🔇 This browser is blocking the voice. Please open vietnam.cvcec.org in Chrome, Safari or Edge (not in a preview frame) and check the speaker.');
      if (typeof toast === 'function') toast(msg, 6000);
    },
    /* Tìm file giọng thu sẵn của một mảnh câu.
       AUDIO_FILES[mã] = [nhóm, giây bắt đầu, độ dài]  (gói giọng theo từng trạm)
                       hoặc 'audio/ten-file.mp3'        (file lẻ)            */
    file(t, lang) { const k = KP.speechKey(t, lang); return window.AUDIO_FILES ? window.AUDIO_FILES[k] || null : null; },
    bufs: {},
    loadGroup(g) {
      if (this.bufs[g]) return this.bufs[g];
      const url = window.AUDIO_SPRITES && window.AUDIO_SPRITES[g];
      const ctx = Snd.get();
      if (!url || !ctx) return Promise.reject(new Error('no audio'));
      const p = fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(ab => new Promise((ok, err) => ctx.decodeAudioData(ab, ok, err)));
      p.catch(() => { delete this.bufs[g]; });
      return (this.bufs[g] = p);
    },
    preload(groups) { if (!window.AUDIO_SPRITES || !state.sound) return; groups.forEach(g => { if (window.AUDIO_SPRITES[g]) this.loadGroup(g).catch(() => { }); }); },
    playSprite(entry, done, fail) {
      const my = this.token, [g, start, dur] = entry;
      this.loadGroup(g).then(buf => {
        if (my !== this.token) return;
        const ctx = Snd.get(), src = ctx.createBufferSource();
        if (ctx.state === 'suspended') ctx.resume();
        src.buffer = buf; src.connect(ctx.destination);
        src.onended = () => { if (this.src === src) this.src = null; done(); };
        this.src = src; src.start(0, start, dur); this.stat.ok++;
      }).catch(() => { if (my === this.token) fail(); });
    },
    busy() {
      return !!(this.src || this.audio || this.ttsOn);
    },
    say(parts, opts) {
      opts = opts || {};
      const wasBusy = this.busy();
      this.stop();
      this.cur = opts;
      const my = this.token, lang = opts.lang || 'vi';
      const list = (Array.isArray(parts) ? parts : [parts]).filter(x => x != null && String(x).trim()).map(String);
      if (!state.sound || !list.length) { if (opts.onend) setTimeout(opts.onend, 0); return; }
      let i = 0;
      const next = () => {
        if (my !== this.token) return;
        if (i >= list.length) { if (this.cur === opts) this.cur = null; if (opts.onend) opts.onend(); return; }
        const idx = i++, t = list[idx];
        if (opts.onpart) opts.onpart(idx);
        const f = this.file(t, lang), fb = () => this.tts(t, lang, next, my);
        if (Array.isArray(f)) this.playSprite(f, next, fb);
        else if (typeof f === 'string') this.playFile(f, next, fb);
        else fb();
      };
      /* Vừa dừng câu cũ thì chờ một chút rồi mới đọc (tránh lỗi mất tiếng của Chrome) */
      setTimeout(next, wasBusy ? 150 : 30);
    },
    playFile(src, done, fail) {
      let ok = false;
      const a = new Audio(src); this.audio = a;
      a.onended = () => { ok = true; done(); };
      a.onerror = () => { if (!ok) fail(); };
      const p = a.play(); if (p && p.then) p.then(() => { this.stat.ok++; }, () => fail());
    },
    pace(t) { return 600 + String(t).length * 75; },
    tts(t, lang, done, my) {
      const phat = ttvPhat();
      if (!phat) { this.fail('none'); setTimeout(() => { if (my === this.token) done(); }, this.pace(t)); return; }
      const chunks = [];
      KP.splitSentences(t).forEach(c => {
        if (c.length <= 160) return chunks.push(c);
        c.split(/(?<=[,;:–])\s+/).forEach(x => chunks.push(x));
      });
      let j = 0;
      const one = () => {
        if (my !== this.token) return;
        if (j >= chunks.length) { done(); return; }
        const text = chunks[j++];
        let fired = false;
        const t0 = Date.now();
        const note = by => { this.log.push({ n: text.length, ms: Date.now() - t0, by }); if (this.log.length > 8) this.log.shift(); };
        /* Đọc xong (hoặc không đọc được): sang câu sau; không có tiếng thì vẫn chờ đúng nhịp đọc */
        const xong = (ok, by) => {
          if (fired) return; fired = true; clearTimeout(guard); this.ttsOn = false; note(by);
          if (my !== this.token) return;
          if (ok) { this.stat.ok++; one(); return; }
          this.fail(by); setTimeout(one, Math.max(0, this.pace(text) - (Date.now() - t0)));
        };
        /* Một số trình duyệt (ví dụ Chrome trên Mac khi trang nằm trong khung) không báo "đọc xong":
           quá thời gian thì coi như xong câu. */
        const guard = setTimeout(() => xong(true, 'guard'), 3000 + text.length * 140);
        this.ttsOn = true;
        try {
          Promise.resolve(phat({ chu: text }, { ngonNgu: lang === 'en' ? 'en' : 'vi', toc: lang === 'en' ? .92 : .88 }))
            .then(ok => xong(!!ok, ok ? 'end' : 'silent'), () => xong(false, 'error'));
        } catch (e) { xong(false, 'exception'); }
      };
      one();
    },
    stop() {
      this.token++;
      /* Báo cho phần đang đọc dở biết là đã bị dừng (ví dụ phim tự chuyển sang "tạm dừng") */
      const c = this.cur; this.cur = null;
      if (c && c.onstop) { try { c.onstop(); } catch (e) { } }
      if (this.ttsOn) { this.ttsOn = false; ttvDung(); }
      if (this.audio) { try { this.audio.pause(); } catch (e) { } this.audio = null; }
      if (this.src) { try { this.src.onended = null; this.src.stop(); } catch (e) { } this.src = null; }
    }
  };
  KP.say = (parts, opts) => Voice.say(parts, opts);
  KP.speak = (parts, key, cb) => Voice.say(parts, { onend: cb });

  /* Nút loa nhỏ */
  KP.speakBtn = (parts, lang) => {
    const b = document.createElement('button');
    b.className = 'speak-btn'; b.type = 'button'; b.setAttribute('aria-label', lang === 'en' || EN() ? 'Listen' : 'Nghe đọc'); b.innerHTML = '<span class="emo">🔊</span>';
    b.onclick = e => { e.stopPropagation(); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); Voice.say(typeof parts === 'function' ? parts() : parts, { lang }); };
    return b;
  };
  /* Nút "EN" – giải thích ngắn bằng tiếng Anh */
  KP.enBtn = (text, opts) => {
    opts = opts || {};
    const w = document.createElement('div'); w.className = 'en-wrap' + (opts.inline ? ' inline' : '');
    if (EN()) {
      /* English: phần giải thích hiện sẵn, kèm nút loa đọc tiếng Anh */
      w.innerHTML = '<div class="en-say"><div class="en-box" lang="en"></div></div>';
      w.querySelector('.en-box').textContent = text;
      w.querySelector('.en-say').insertBefore(KP.speakBtn(text, 'en'), w.querySelector('.en-box'));
      return w;
    }
    w.innerHTML = `<button type="button" class="en-btn" aria-label="Explain in English"><b>EN</b><span>Explain in English</span></button><div class="en-box hidden" lang="en"></div>`;
    const box = w.querySelector('.en-box'); box.textContent = text;
    w.querySelector('.en-btn').onclick = e => {
      e.stopPropagation();
      const open = box.classList.contains('hidden');
      box.classList.toggle('hidden', !open);
      if (open) Voice.say(text, { lang: 'en' }); else Voice.stop();
    };
    return w;
  };
  /* Dòng hướng dẫn có loa */
  function hintLine(text, textEn) {
    const p = document.createElement('div'); p.className = 'hint-line';
    if (EN() && textEn) { p.innerHTML = `<span lang="en">${esc(textEn)}</span>`; p.insertBefore(KP.speakBtn(textEn, 'en'), p.firstChild); return p; }
    p.innerHTML = `<span>${esc(text)}</span>`; p.insertBefore(KP.speakBtn(text), p.firstChild);
    return p;
  }

  /* ---------------- Tiện ích giao diện ---------------- */
  function toast(msg, ms) {
    $$('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), ms || 2600);
  }
  KP.toast = toast;

  function modal(html, opts) {
    opts = opts || {};
    const back = document.createElement('div'); back.className = 'modal-back';
    back.innerHTML = `<div class="modal ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true">${opts.noX ? '' : `<button class="x" data-close aria-label="${T('Đóng', 'Close')}">✕</button>`}${html}</div>`;
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey); if (opts.onclose) opts.onclose(); };
    const onKey = e => { if (e.key === 'Escape' && !opts.noX) close(); };
    back.addEventListener('click', e => { if ((e.target === back && !opts.noX) || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(back);
    back.close = close;
    const f = back.querySelector('input, .btn'); if (f && opts.focus !== false) setTimeout(() => f.focus({ preventScroll: true }), 50);
    return back;
  }
  KP.modal = modal;

  function parentGate(reason, onOk) {
    const a = 6 + rand(4), b = 6 + rand(4);
    const m = modal(`<h2>${T('Dành cho bố mẹ / thầy cô', 'For parents / teachers')}</h2><p>${esc(reason)}</p>
      <div class="field"><label for="pgIn">${T('Hãy tính', 'Please work out')}: ${a} × ${b} = ?</label><input id="pgIn" inputmode="numeric" autocomplete="off" pattern="[0-9]*"></div>
      <p class="g-msg no" id="pgMsg"></p>
      <div class="row"><button class="btn" id="pgOk">${T('Xác nhận', 'Confirm')}</button><button class="btn ghost" data-close>${T('Huỷ', 'Cancel')}</button></div>`);
    const go = () => {
      if (parseInt($('#pgIn', m).value, 10) === a * b) { m.close(); onOk(); }
      else { $('#pgMsg', m).textContent = T('Chưa đúng, thử lại nhé.', 'Not quite, try again.'); $('#pgIn', m).value = ''; }
    };
    $('#pgOk', m).onclick = go;
    $('#pgIn', m).onkeydown = e => { if (e.key === 'Enter') go(); };
  }

  /* ---------------- Bản đồ ---------------- */
  const D2R = Math.PI / 180;
  const merc = lat => Math.log(Math.tan(Math.PI / 4 + lat * D2R / 2));
  const SCALE = M.W / ((M.lon1 - M.lon0) * D2R);
  const MY1 = merc(M.lat1);
  const P = (lon, lat) => [(lon - M.lon0) * D2R * SCALE, (MY1 - merc(lat)) * SCALE];
  KP.project = P;
  KP.unproject = (x, y) => [x / SCALE / D2R + M.lon0, (2 * Math.atan(Math.exp(MY1 - y / SCALE)) - Math.PI / 2) / D2R];
  const mkPos = s => { const p = P(s.pos[0], s.pos[1]); return [p[0] + (s.off ? s.off[0] : 0), p[1] + (s.off ? s.off[1] : 0)]; };
  KP.mkPos = mkPos;

  KP.mapBase = function (opts) {
    opts = opts || {};
    const L = (lon, lat, txt, cls, extra) => { const [x, y] = P(lon, lat); return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" class="m-lbl ${cls}" ${extra || ''}>${txt}</text>`; };
    let s = `<defs>
      <linearGradient id="seaG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#CDEBF3"/><stop offset="1" stop-color="#A9DAE8"/></linearGradient>
      <filter id="mkShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity=".28"/></filter>
      <filter id="landShadow" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#2F6F86" flood-opacity=".25"/></filter>
      <pattern id="wv" width="90" height="60" patternUnits="userSpaceOnUse"><path d="M8 20 q7 -6 14 0 t14 0" stroke="#fff" stroke-width="1.6" fill="none" opacity=".55"/><path d="M52 48 q7 -6 14 0 t14 0" stroke="#fff" stroke-width="1.6" fill="none" opacity=".45"/></pattern>
    </defs>
    <rect width="${M.W}" height="${M.H}" fill="url(#seaG)"/><rect width="${M.W}" height="${M.H}" fill="url(#wv)"/>`;
    for (const k in M.nb) s += `<path class="m-nb" d="${M.nb[k]}"/>`;
    s += `<path class="m-land" d="${M.vn}" filter="url(#landShadow)"/>`;
    if (!opts.simple) {
      M.rivers.forEach(r => { s += `<path class="m-river" d="${r.d}"/>`; });
      const mts = [[104.0, 22.85], [104.65, 22.55], [103.15, 21.75], [104.25, 21.55], [106.3, 22.35], [103.45, 22.65], [102.75, 21.45], [105.5, 19.35], [105.55, 18.45], [106.7, 16.95], [107.55, 15.85], [107.9, 15.0], [108.05, 14.1], [107.9, 13.45], [107.85, 11.85]];
      mts.forEach(([lo, la]) => {
        const [x, y] = P(lo, la);
        s += `<path d="M${(x - 9).toFixed(1)} ${(y + 5).toFixed(1)} l7 -11 l4 5 l3 -4 l7 10Z" fill="#9DBF86" stroke="#6E9A55" stroke-width=".8" opacity=".85"/>`;
      });
      s += L(108.2, 23.85, T('TRUNG QUỐC', 'CHINA'), 'm-country') + L(103.0, 19.0, T('LÀO', 'LAOS'), 'm-country') + L(104.75, 12.85, T('CAMPUCHIA', 'CAMBODIA'), 'm-country') + L(101.85, 15.6, T('THÁI LAN', 'THAILAND'), 'm-country');
      s += L(113.7, 14.3, T('Biển Đông', 'East Sea'), 'm-sea') + L(107.65, 19.55, T('Vịnh Bắc Bộ', 'Gulf of Tonkin'), 'm-sea sm') + L(102.35, 9.35, T('Vịnh Thái Lan', 'Gulf of Thailand'), 'm-sea sm');
      const [cx, cy] = P(115.7, 20.4);
      s += `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" opacity=".85"><circle r="26" fill="#fff" opacity=".7"/><polygon points="0,-24 6,0 0,24 -6,0" fill="#C68B59"/><polygon points="0,-24 6,0 -6,0" fill="#DA251D"/><polygon points="-24,0 0,-5 24,0 0,5" fill="#DDAA55" opacity=".7"/><text y="-30" text-anchor="middle" class="m-lbl" style="font-size:13px;fill:#DA251D">B</text></g>`;
      const [bx, by] = P(110.9, 14.5); s += `<text x="${bx}" y="${by}" font-size="22" class="emo">⛵</text>`;
      const [fx, fy] = P(110.6, 19.0); s += `<text x="${fx}" y="${fy}" font-size="16" class="emo" opacity=".8">🐟</text>`;
    }
    const arch = (lon, lat, rxDeg, ryDeg) => { const [x, y] = P(lon, lat); const rx = rxDeg * D2R * SCALE, ry = ryDeg * D2R * SCALE * 1.04; return `<ellipse class="m-arch" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}"/>`; };
    s += arch(111.98, 16.42, 1.2, 0.95) + arch(113.9, 9.66, 2.35, 2.15);
    M.islands.forEach(([x, y, k]) => { s += `<circle class="m-isl-${k}" cx="${x}" cy="${y}" r="${k === 'vn' ? 2.2 : 2.6}"/>`; });
    if (!opts.simple) {
      s += L(112.05, 17.72, T('Quần đảo Hoàng Sa', 'Hoàng Sa Archipelago'), 'm-arch-lbl') + L(112.05, 17.45, T('(Việt Nam)', '(Vietnam)'), 'm-arch-sub');
      s += L(114.1, 12.25, T('Quần đảo Trường Sa', 'Trường Sa Archipelago'), 'm-arch-lbl') + L(114.1, 11.98, T('(Việt Nam)', '(Vietnam)'), 'm-arch-sub');
    } else if (opts.labels !== false) {
      s += L(112.0, 17.6, 'Hoàng Sa', 'm-arch-lbl') + L(114.1, 12.1, 'Trường Sa', 'm-arch-lbl');
    }
    return s;
  };

  /* Đường hành trình mượt đi qua các trạm và các điểm "via" */
  function routeNodes(pts) {
    const nodes = [], nodeOf = [];
    STOPS.forEach((st, i) => { (st.via || []).forEach(v => nodes.push(P(v[0], v[1]))); nodeOf[i] = nodes.length; nodes.push(pts[i]); });
    return { nodes, nodeOf };
  }
  function segPath(R, i) {
    const N = R.nodes, a = R.nodeOf[i - 1], b = R.nodeOf[i], t = .17;
    const f = v => v.toFixed(1);
    let d = `M${f(N[a][0])} ${f(N[a][1])}`, mid = null;
    for (let j = a + 1; j <= b; j++) {
      const p0 = N[Math.max(0, j - 2)], p1 = N[j - 1], p2 = N[j], p3 = N[Math.min(N.length - 1, j + 1)];
      const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
      const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
      d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
      if (j === a + 1 + Math.floor((b - a - 1) / 2)) mid = [(p1[0] + 3 * c1[0] + 3 * c2[0] + p2[0]) / 8, (p1[1] + 3 * c1[1] + 3 * c2[1] + p2[1]) / 8];
    }
    return { d, mid };
  }

  function markerSVG(s, i, st) {
    const [x, y] = mkPos(s);
    const col = CHANG[s.chang - 1].color;
    let badge;
    if (st.done) badge = `<polygon class="star" points="${KP.starPts(13, -13, 11)}" fill="#F7C531" stroke="#C98400" stroke-width="1.6" stroke-linejoin="round"/>`;
    else if (st.locked) badge = `<circle cx="13" cy="-13" r="8.5" fill="#fff" stroke="#CFC8BB"/><text x="13" y="-12.5" font-size="9.5" text-anchor="middle" dominant-baseline="central" class="emo">🔒</text>`;
    else badge = `<circle class="numbg" cx="13" cy="-13" r="8.5"/><text class="num" x="13" y="-12.6">${i + 1}</text>`;
    const lp = { r: ['22', '4.5', 'start'], l: ['-22', '4.5', 'end'], t: ['0', '-26', 'middle'], b: ['0', '34', 'middle'] }[s.lab || 'r'];
    const label = s.sea ? '' : `<text class="lbl" lang="vi" x="${lp[0]}" y="${lp[1]}" text-anchor="${lp[2]}">${esc(s.mapName || s.name)}</text>`;
    return `<g class="mk ${st.locked ? 'locked' : ''} ${st.done ? 'done' : ''} ${st.current ? 'current' : ''}" data-i="${i}" tabindex="0" role="button"
      aria-label="${T('Trạm', 'Stop')} ${i + 1}: ${esc(s.name)}${st.done ? T(', đã có sao vàng', ', gold star earned') : st.locked ? T(', chưa mở', ', locked') : ''}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
      <circle class="mk-hit" r="22.5"/><circle class="pulse" r="17"/><circle class="disc" r="17" fill="${col}"/>
      ${KP.iconIn(s.icon, -13.5, -13.5, 27, 'ico-svg') || `<text class="ico emo">${s.icon}</text>`}${badge}${label}</g>`;
  }

  let mapZoom = null;
  function renderMap(opts) {
    opts = opts || {};
    const holder = $('#mapScroll');
    const pts = STOPS.map(mkPos);
    const cur = currentIdx();
    let s = `<svg id="mapSvg" viewBox="0 0 ${M.W} ${M.H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${T(`Bản đồ Việt Nam với hành trình ${N_STOPS} trạm từ Lũng Cú đến Cà Mau, có quần đảo Hoàng Sa và Trường Sa`, `Map of Vietnam with the ${N_STOPS}-stop journey from Lũng Cú to Cà Mau, including the Hoàng Sa and Trường Sa archipelagos`)}">`;
    s += KP.mapBase();
    const RN = routeNodes(pts);
    for (let i = 1; i < N_STOPS; i++) {
      const sp = segPath(RN, i), leg = STOPS[i].leg;
      const traveled = !!state.stars[STOPS[i - 1].id] && !(opts.flyFrom === i - 1);
      s += `<path class="m-route ${leg === 'sea' ? 'sea' : leg === 'air' ? 'air' : ''} ${traveled ? 'done' : ''}" d="${sp.d}"/>`;
      if ((leg === 'sea' || leg === 'air') && sp.mid) s += `<text x="${sp.mid[0].toFixed(1)}" y="${sp.mid[1].toFixed(1)}" font-size="15" text-anchor="middle" dominant-baseline="central" class="emo" opacity=".9">${leg === 'air' ? '✈️' : '⛴️'}</text>`;
    }
    STOPS.forEach(st => {
      if (st.off && Math.hypot(st.off[0], st.off[1]) > 9) {
        const [tx, ty] = P(st.pos[0], st.pos[1]), [mx, my] = mkPos(st);
        s += `<line class="mk-leader" x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}"/><circle class="mk-dot" cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="2.2"/>`;
      }
    });
    STOPS.forEach((st, i) => {
      const done = !!state.stars[st.id] && opts.flyFrom !== i;
      s += markerSVG(st, i, { done, locked: !isUnlocked(i), current: i === cur && !state.stars[st.id] });
    });
    const mi = opts.flyFrom != null ? opts.flyFrom : cur;
    const [mx, my] = mkPos(STOPS[mi]);
    if (KP.img.mascot) s += `<g id="mapMascot" style="transform:translate(${mx}px,${my}px)"><image href="${KP.img.mascot}" x="-23" y="-71" width="44" height="51"/></g>`;
    s += `</svg>`;
    holder.innerHTML = s;
    applyZoom(mapZoom == null ? 1 : mapZoom, true);
    renderHeader();
  }

  function baseW() { return Math.max($('#mapScroll').clientWidth, 860); }
  /* Vùng chạm của nút trạm ≥ 44px trên màn (quy tắc 11): vòng tròn trong suốt mk-hit, bán kính theo tỉ lệ bản đồ.
     Giới hạn 28 đơn vị để khi thu nhỏ toàn cảnh các trạm gần nhau không chồng vùng chạm quá nhiều. */
  function datVungCham(tiLe) {
    const r = Math.max(22.5, Math.min(28, 22.5 / (tiLe || 1))).toFixed(1);
    document.querySelectorAll('#mapSvg .mk-hit').forEach(c => c.setAttribute('r', r));
  }
  function fitZoom() { return $('#mapScroll').clientWidth / baseW(); }
  function applyZoom(z, silent) {
    const el = $('#mapScroll'), svg = $('#mapSvg'); if (!svg) return;
    const r0 = svg.getBoundingClientRect(), oldW = r0.width || 1;
    const cxr = (el.scrollLeft + el.clientWidth / 2) / oldW;
    const cyr = (window.innerHeight / 2 - r0.top) / (r0.height || 1);
    mapZoom = Math.min(3, Math.max(fitZoom(), z));
    const w = baseW() * mapZoom;
    svg.style.width = w + 'px'; svg.style.height = (w * M.H / M.W) + 'px';
    datVungCham(w / M.W);
    if (!silent) {
      el.scrollLeft = cxr * w - el.clientWidth / 2;
      const r1 = svg.getBoundingClientRect();
      window.scrollTo(0, window.scrollY + r1.top + cyr * r1.height - window.innerHeight / 2);
    }
  }
  function centerOn(x, y, smooth, chiNgang) {
    const el = $('#mapScroll'), svg = $('#mapSvg'); if (!svg) return;
    const r = svg.getBoundingClientRect(), k = r.width / M.W;
    el.scrollTo({ left: x * k - el.clientWidth / 2, behavior: smooth ? 'smooth' : 'auto' });
    if (chiNgang) return; // lúc mở trang: chỉ cuộn bản đồ sang ngang, giữ trang ở đầu (Tổng quan, Hướng dẫn)
    window.scrollTo({ top: window.scrollY + r.top + y * k - window.innerHeight * .45, behavior: smooth ? 'smooth' : 'auto' });
  }
  KP.centerOnCurrent = (smooth, chiNgang) => { const p = mkPos(STOPS[currentIdx()]); centerOn(p[0], p[1], smooth, chiNgang); };

  function renderHeader() {
    const n = starCount();
    $('#starCount').textContent = `${n}/${N_STOPS}`;
    const cur = currentIdx(), cs = STOPS[cur];
    const h = $('#heroTitle'), p = $('#heroText');
    if (n === 0) { h.textContent = T('Chào các bạn! Mình là Trâu Con.', 'Hello! I am Trâu Con.'); p.textContent = T(`Cùng mình đi dọc chữ S qua ${N_STOPS} trạm, từ Cột cờ Lũng Cú tới Đất Mũi Cà Mau nhé! Mỗi trạm khám phá xong, các bạn nhận được một ngôi sao vàng.`, `Let’s travel along the S-shaped country through ${N_STOPS} stops, from Lũng Cú Flag Tower to Cà Mau Cape! Each stop you explore earns you a gold star.`); }
    else if (n < N_STOPS) { h.textContent = T(`Bạn đã có ${n} ngôi sao vàng!`, `You have ${n} gold star${n === 1 ? '' : 's'}!`); p.textContent = T(`Trạm tiếp theo: ${cs.name} (${cs.place}). Chạm vào trạm có Trâu Con đứng để đi tiếp nhé.`, `Next stop: ${cs.name} (${cs.place}). Tap the stop where Trâu Con is standing to continue.`); }
    else { h.textContent = T(`Hoan hô${state.name ? ' ' + state.name : ''}! Bạn đã đi trọn hành trình chữ S!`, `Hooray${state.name ? ' ' + state.name : ''}! You finished the whole S-shaped journey!`); p.textContent = T('Bạn đã trở thành Nhà thám hiểm nhí Việt Nam. In bằng khen thôi!', 'You are now a Young Explorer of Vietnam. Time to print your certificate!'); }
    $('#changRow').innerHTML = CHANG.map(c => {
      const list = STOPS.filter(s => s.chang === c.id), got = list.filter(s => state.stars[s.id]).length;
      return `<span class="chip ${got === list.length ? 'done' : ''}"><i style="background:${c.color}"></i>${esc(tenChang(c))} · ${got}/${list.length} ⭐</span>`;
    }).join('');
    const nb = $('#nextBtn');
    nb._vi = null; nb.removeAttribute('data-en');
    if (n === N_STOPS) { nb.innerHTML = `<span class="emo">🏅</span> ${T('In bằng khen Nhà thám hiểm nhí', 'Print the Young Explorer certificate')}`; nb.onclick = showCertificate; nb.className = 'btn gold'; }
    else { nb.innerHTML = `<span class="emo">▶</span> ${n ? T('Đi tiếp', 'Continue') : T('Bắt đầu', 'Start')}: ${cur + 1}. ${viS(esc(cs.name))}`; nb.onclick = () => openStop(cur); nb.className = 'btn'; }
  }

  /* ---------- Học thử (khách chưa đăng nhập, mở trong cổng): chỉ Trạm 1 ---------- */
  const TRAM_THU = 'lung-cu';
  const cheDoHoc = () => (window.TTV && TTV.cheDoHoc) ? TTV.cheDoHoc() : null;
  const laThu = () => cheDoHoc() === 'thu';
  const duongDangNhap = ky => (window.TTV && TTV.duongDangNhap) ? TTV.duongDangNhap(ky) : 'https://vietclass.cvcec.org/dang-nhap/?' + (ky ? 'che-do=ky&' : '') + 've=%2F%23vietnam';
  function moiDangNhap(i) {
    const s = STOPS[i];
    const m = modal(`<div class="welcome">${KP.img.mascot ? `<img src="${KP.img.mascot}" alt="" style="width:84px">` : ''}
      <h2 style="margin:6px 0">${T(`${esc(s.name)} đang chờ các bạn!`, `${viS(esc(s.name))} is waiting for you!`)}</h2>
      <p>${T('Trạm 1 Cột cờ Lũng Cú mở cho các bạn học thử. Muốn đi tiếp, các bạn nhờ bố mẹ đăng nhập giúp nhé, mình sẽ mở 30 trạm còn lại và cất sao cho các bạn.', 'Stop 1, Lũng Cú Flag Tower, is open as a free trial. To continue, please sign in (ask a parent if you need help) and I will open the other 30 stops and keep your stars.')}</p>
      <div class="row" style="justify-content:center"><a class="btn" href="${esc(duongDangNhap(false))}" target="_top">${T('Đăng nhập để đi tiếp', 'Sign in to continue')}</a><a class="btn ghost sm" href="${esc(duongDangNhap(true))}" target="_top">${T('Tạo tài khoản', 'Create an account')}</a></div>
      <p style="margin-top:10px"><button type="button" class="btn ghost sm" data-close>${T('Ở lại xem bản đồ', 'Stay on the map')}</button></p></div>`);
    return m;
  }
  function capNhatCheDo() {
    const thu = laThu(), dai = $('#kpMoi');
    if (dai) {
      dai.hidden = !thu;
      const a = dai.querySelector('[data-dang-nhap]'), b = dai.querySelector('[data-dang-ky]');
      if (a) a.href = duongDangNhap(false); if (b) b.href = duongDangNhap(true);
    }
    // Đang mở một trạm khác Trạm 1 (ví dụ vào thẳng bằng #tram-…) thì đóng lại và mời đăng nhập
    if (thu && SV && SV.s.id !== TRAM_THU) { const i = SV.i; closeStop(); moiDangNhap(i); return; }
    // Vào thẳng địa chỉ một trạm khác (#tram-…) khi đang học thử: thay hộp "chưa mở" bằng hộp mời đăng nhập
    const hm = thu && location.hash.match(/^#tram-([\w-]+)/);
    const hi = hm ? STOPS.findIndex(x => x.id === hm[1]) : -1;
    if (hi >= 0 && STOPS[hi].id !== TRAM_THU && !SV) {
      $$('.modal-back').forEach(x => x.close ? x.close() : x.remove());
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
      moiDangNhap(hi);
    }
  }
  document.addEventListener('ttv-che-do', capNhatCheDo);

  function onMapClick(e) {
    const g = e.target.closest('.mk'); if (!g) return;
    const i = +g.dataset.i;
    if (laThu() && STOPS[i].id !== TRAM_THU) { moiDangNhap(i); return; }
    if (isUnlocked(i)) openStop(i); else lockedInfo(i);
  }
  function lockedInfo(i) {
    const s = STOPS[i], cur = STOPS[currentIdx()];
    const m = modal(`<div class="welcome"><div class="emo" style="font-size:56px">🔒</div><h2 style="margin:6px 0">${T(`${esc(s.name)} chưa mở`, `${viS(esc(s.name))} is locked`)}</h2>
      <p>${T(`Trâu Con đang đợi ở <b>${esc(cur.name)}</b>. Hãy hoàn thành các trạm trước để đi tiếp tới đây nhé!`, `Trâu Con is waiting at <b lang="vi">${esc(cur.name)}</b>. Finish the earlier stops to travel here!`)}</p>
      <div class="row" style="justify-content:center"><button class="btn" id="goCur">▶ ${T('Tới trạm', 'Go to stop')} ${currentIdx() + 1}</button><button class="btn ghost sm" id="adultUnlock">${T('Bố mẹ / thầy cô mở khoá', 'Parent / teacher unlock')}</button></div></div>`);
    $('#goCur', m).onclick = () => { m.close(); openStop(currentIdx()); };
    $('#adultUnlock', m).onclick = () => { m.close(); parentGate(T(`Mở khoá đến trạm ${i + 1}: ${s.name}? (Dùng khi bé chuyển sang máy khác hoặc học cùng lớp.)`, `Unlock up to stop ${i + 1}: ${s.name}? (Use this when changing devices or learning with a class.)`), () => { state.manual = Math.max(state.manual || 0, i); save(); renderMap(); toast(T('Đã mở khoá đến trạm ', 'Unlocked up to stop ') + (i + 1)); }); };
  }

  /* ---------------- Màn hình trạm: 7 bước ---------------- */
  /* ts / tsEn: chữ ngắn hiện ở điện thoại (≤ 640px) cạnh biểu tượng */
  const STEPS = [
    { k: 'video', t: 'Phim', ts: 'Phim', tsEn: 'Video', i: '🎬' }, { k: 'keys', t: 'Ghi nhớ', ts: 'Nhớ', tsEn: 'Notes', i: '🔑' }, { k: 'cards', t: 'Thẻ từ', ts: 'Thẻ', tsEn: 'Cards', i: '🃏' },
    { k: 'game', t: 'Trò chơi', ts: 'Chơi', tsEn: 'Game', i: '🎮' }, { k: 'food', t: 'Ăn gì, có gì', ts: 'Ăn gì', tsEn: 'Food', i: '🍜' }, { k: 'quiz', t: 'Đố vui', ts: 'Đố', tsEn: 'Quiz', i: '❓' }, { k: 'star', t: 'Nhận sao', ts: 'Sao', tsEn: 'Star', i: '⭐' }
  ];
  const tenBuoc = st => T(st.t, KP.STEP_EN ? KP.STEP_EN[st.k] : st.t);
  let SV = null;

  function openStop(i) {
    const s = STOPS[i];
    if (laThu() && s.id !== TRAM_THU) { moiDangNhap(i); return; }
    Voice.stop();
    const already = !!state.stars[s.id];
    SV = { i, s, cur: 0, max: already ? STEPS.length - 1 : 0, ok: {}, already, earned: false };
    Voice.preload(['chung', s.id]);
    const ch = CHANG[s.chang - 1];
    const ov = document.createElement('div'); ov.className = 'overlay'; ov.id = 'stopView'; ov.setAttribute('data-ttv-nen', 'don-gian');
    ov.innerHTML = `<div class="ov-top" id="svTop"></div>
      <div class="steps" id="svSteps"></div>
      <div class="ov-body" id="svBody"><div class="ov-inner" id="svInner"></div><div class="copyline">Copyrighted by CVCEC Trường Tiếng Việt Của Em 2026</div></div>
      <div class="ov-foot" id="svFoot"></div>`;
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    veDauTram();
    try { history.replaceState(null, '', '#tram-' + s.id); } catch (e) { }
    goStep(0);
  }

  /* Thanh trên của màn trạm (vẽ lại khi đổi ngôn ngữ) */
  function veDauTram() {
    const s = SV.s, i = SV.i, ch = CHANG[s.chang - 1];
    $('#svTop').innerHTML = `<button class="icon-btn close" id="svClose" aria-label="${T('Về bản đồ', 'Back to the map')}"><span class="emo" aria-hidden="true">🗺️</span><span class="lbl">${T('Bản đồ', 'Map')}</span></button>
      <div class="ov-title"><b>${i + 1}. ${viS(esc(s.name))}</b><span><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${ch.color}"></i> ${T('Chặng', 'Leg')} ${ch.id}: ${esc(tenChang(ch))} · ${viS(esc(s.place))}</span></div>
      <span class="star-pill" title="${T('Ngôi sao vàng đã thu thập', 'Gold stars collected')}">${KP.goldStarSVG(22)}<span>${starCount()}</span></span>`;
    $('#svClose').onclick = closeStop;
  }

  function closeStop() {
    Voice.stop();
    const ov = $('#stopView'); if (!ov) return;
    const earned = SV && SV.earned ? SV.i : null;
    ov.remove(); document.body.style.overflow = '';
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
    SV = null;
    if (earned != null) flyStar(earned); else renderMap();
  }

  function renderSteps() {
    $('#svSteps').innerHTML = STEPS.map((st, k) =>
      `<button type="button" data-k="${k}" class="${k === SV.cur ? 'cur' : ''} ${k < SV.max || SV.already ? 'ok' : ''}" ${k > SV.max ? 'disabled' : ''} aria-label="${tenBuoc(st)}"><span class="emo" aria-hidden="true">${st.i}</span><span class="t">${tenBuoc(st)}</span><span class="ts" aria-hidden="true">${T(st.ts, st.tsEn)}</span></button>`).join('');
    $$('#svSteps button').forEach(b => b.onclick = () => { const k = +b.dataset.k; if (k <= SV.max) goStep(k); });
  }

  function setFoot(html) { $('#svFoot').innerHTML = html; }
  function stepOk() {
    if (!SV) return;
    SV.ok[SV.cur] = true;
    const b = $('#svNext'); if (b) { b.disabled = false; b.classList.add('ready'); }
    const h = $('#svHint'); if (h) h.remove();
  }
  function nextFoot(label, hint) {
    const ready = SV.ok[SV.cur] || SV.already;
    setFoot(`${hint && !ready ? `<span id="svHint" class="hint" style="margin:0;flex:1;text-align:left;font-size:14px">${hint}</span>` : ''}<button class="btn" id="svNext" ${ready ? '' : 'disabled'}>${label || T('Tiếp tục', 'Next')} <span class="emo">▶</span></button>`);
    $('#svNext').onclick = () => { if (!SV.ok[SV.cur] && !SV.already) return; goStep(SV.cur + 1); };
  }

  function goStep(k) {
    Voice.stop();
    SV.cur = k; SV.max = Math.max(SV.max, k);
    renderSteps();
    const box = $('#svInner'), s = SV.s;
    $('#svBody').scrollTop = 0;
    box.innerHTML = '';
    ({ video: stepVideo, keys: stepKeys, cards: stepCards, game: stepGame, food: stepFood, quiz: stepQuiz, star: stepStar })[STEPS[k].k](box, s);
  }
  KP._dbg = { goStep: k => goStep(k), sv: () => SV, renderMap: () => renderMap() };

  /* --- Bước 1: Phim giới thiệu ---
     Có file video MP4 (js/video-manifest.js) thì phát video; chưa có thì chiếu
     phim hoạt hình: các cảnh minh hoạ + lời Trâu Con + phụ đề, cuối phim là
     các từ khoá cần nhớ. */
  function stepVideo(box, s) {
    box.innerHTML = `<div class="step-h"><h2>🎬 ${T('Phim', 'Video')}: ${viS(esc(s.name))}</h2></div>`;
    const vf = window.VIDEO_FILES && window.VIDEO_FILES[s.id];
    if (vf) {
      /* Video MP4 (phim Trâu Con 3D). Phim chỉ có hình và phụ đề; Trâu Con đọc từng câu
         đúng lúc phụ đề hiện ra (giọng Trâu Con nếu đã có tệp, chưa có thì giọng máy).
         Nếu đọc chưa xong mà phim đã tới câu sau, phim tạm chờ đọc xong rồi chạy tiếp. */
      const src = typeof vf === 'string' ? vf : vf.src, cues = (typeof vf === 'object' && vf.cues) || [];
      const v = document.createElement('video');
      v.className = 'vfile'; v.controls = true; v.playsInline = true; v.muted = true; v.preload = 'auto'; v.src = src;
      if (vf.poster) v.poster = vf.poster;
      v.setAttribute('playsinline', '');
      v.setAttribute('controlsList', 'nodownload noremoteplayback'); v.disablePictureInPicture = true;
      const vw = document.createElement('div'); vw.className = 'vwrap';
      vw.appendChild(v);
      vw.insertAdjacentHTML('beforeend', '<div class="wm" aria-hidden="true"><span>© CVCEC · Trường Tiếng Việt Của Em · ' + T('Chỉ xem, không sao chép', 'View only, do not copy') + '</span></div>');
      box.appendChild(vw);
      const wait = document.createElement('div'); wait.className = 'vwait hidden'; wait.textContent = T('🗣️ Trâu Con đang đọc, phim chờ một chút nhé…', '🗣️ Trâu Con is reading, the video will wait a moment…');
      box.appendChild(wait);
      box.appendChild(KP.enBtn(s.en.story));
      let k = 0, speaking = -1, hold = false, selfStop = false, extPause = false, holdResume = false, raf = 0;
      const resync = () => {
        const t = v.currentTime; let i = -1;
        cues.forEach((c, n) => { if (c.t <= t + 0.05) i = n; });
        k = (i >= 0 && t < cues[i].t + cues[i].d - 0.3) ? i : i + 1;
      };
      const sayCue = i => {
        speaking = i; selfStop = true;
        Voice.say(cues[i].say || cues[i].sub, {
          onend: () => { speaking = -1; if (hold) { hold = false; wait.classList.add('hidden'); holdResume = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => { }); } },
          onstop: () => { if (selfStop) return; speaking = -1; hold = false; wait.classList.add('hidden'); if (!v.paused) { extPause = true; v.pause(); } }
        });
        selfStop = false;
      };
      const tick = () => {
        if (!v.isConnected) { cancelAnimationFrame(raf); return; }
        raf = requestAnimationFrame(tick);
        if (!cues.length || !state.sound || v.paused || k >= cues.length) return;
        const t = v.currentTime;
        if (t < cues[k].t) return;
        if (speaking >= 0) { hold = true; extPause = true; v.pause(); wait.classList.remove('hidden'); return; }
        sayCue(k++);
      };
      v.addEventListener('play', () => { if (holdResume) { holdResume = false; return; } resync(); });
      v.addEventListener('pause', () => { if (hold || extPause) { extPause = false; return; } selfStop = true; Voice.stop(); selfStop = false; speaking = -1; });
      v.addEventListener('seeked', () => { if (v.paused) return; selfStop = true; Voice.stop(); selfStop = false; speaking = -1; hold = false; wait.classList.add('hidden'); resync(); });
      v.addEventListener('ended', () => { stepOk(); });
      raf = requestAnimationFrame(tick);
      const pr = v.play(); if (pr && pr.catch) pr.catch(() => { });
      nextFoot(tenBuoc(STEPS[1]), T('Xem hết phim để đi tiếp nhé!', 'Watch the whole video to continue!'));
      setTimeout(() => { if (SV && SV.s === s) stepOk(); }, 40000);
      return;
    }
    const lines = [{ parts: [s.travel.text], scene: 'travel', sub: s.travel.text }]
      .concat(KP.splitSentences(s.story).map(t => ({ parts: [t], scene: 'post', sub: t })))
      .concat([{ parts: [PH.recap].concat(s.keys.map(k => k.vi)), scene: 'keys', sub: PH.recap }]);
    const pl = document.createElement('div'); pl.className = 'vplayer';
    pl.innerHTML = `<div class="vstage"><div class="vscene"></div>${KP.img.mascot ? `<img class="vmascot" src="${KP.img.mascot}" alt="">` : ''}
      <button class="vbig hidden" type="button" aria-label="${T('Xem lại', 'Watch again')}">↻</button></div>
      <div class="vsub" aria-live="polite" lang="vi"></div>
      <div class="vctrl"><button type="button" class="vbtn" data-a="prev" aria-label="${T('Cảnh trước', 'Previous scene')}">⏮</button><button type="button" class="vbtn main" data-a="play" aria-label="${T('Phát / tạm dừng', 'Play / pause')}">⏸</button><button type="button" class="vbtn" data-a="next" aria-label="${T('Cảnh sau', 'Next scene')}">⏭</button>
      <div class="vdots">${lines.map(() => '<i></i>').join('')}</div></div>`;
    box.appendChild(pl);
    box.appendChild(KP.enBtn(s.en.story));
    const scene = $('.vscene', pl), sub = $('.vsub', pl), big = $('.vbig', pl), playB = $('[data-a="play"]', pl);
    let idx = 0, playing = false, timer = null, shown = -1, selfStop = false;
    const draw = i => {
      const L = lines[i];
      if (shown !== i) {
        if (L.scene === 'travel') {
          scene.innerHTML = `<div class="travel-road ${s.leg === 'sea' ? 'sea' : ''}" style="height:100%;margin:0;border:0;border-radius:0"><span class="cloud" style="left:20%;top:8%">☁️</span><span class="cloud" style="left:58%;top:4%;animation-delay:-4s">☁️</span><div class="path"></div><span class="veh emo">${s.travel.icon}</span>${KP.icon(s.icon, 'dest')}</div>`;
        } else if (L.scene === 'post') {
          scene.innerHTML = `<div class="kb kb${i % 3}">${KP.sceneSVG(s)}</div><div class="vplace" lang="vi">📍 ${esc(s.name)}</div>`;
        } else {
          scene.innerHTML = `<div class="board" lang="vi"><b>Các bạn hãy nhớ nhé!</b><ol>${s.keys.map(k => `<li>${KP.icon(k.i)}<span>${esc(k.vi)}</span></li>`).join('')}</ol></div>`;
        }
        shown = i;
      }
      sub.textContent = L.sub;
      $$('.vdots i', pl).forEach((d, k) => { d.className = k < i ? 'ok' : k === i ? 'cur' : ''; });
    };
    const after = () => { if (!playing) return; if (idx < lines.length - 1) { idx++; run(); } else finish(); };
    const run = () => {
      clearTimeout(timer); draw(idx); big.classList.add('hidden');
      const L = lines[idx];
      if (!state.sound) { timer = setTimeout(after, 1400 + L.parts.join(' ').length * 55); return; }
      selfStop = true;
      Voice.say(L.parts, {
        onstop: () => { if (!selfStop && playing) pause(true); },
        onpart: p => { if (L.scene === 'keys') { $$('.board li', pl).forEach((li, k) => li.classList.toggle('on', k === p - 1)); sub.textContent = p === 0 ? PH.recap : s.keys[p - 1].vi; } },
        onend: () => { timer = setTimeout(after, 500); }
      });
      selfStop = false;
    };
    const finish = () => { playing = false; playB.textContent = '▶'; big.classList.remove('hidden'); stepOk(); $$('.vdots i', pl).forEach(d => d.className = 'ok'); };
    const play = () => { playing = true; playB.textContent = '⏸'; run(); };
    const pause = quiet => { playing = false; playB.textContent = '▶'; clearTimeout(timer); if (!quiet) { selfStop = true; Voice.stop(); selfStop = false; } };
    pl.querySelector('.vctrl').onclick = e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      const act = a.dataset.a;
      if (act === 'play') { if (playing) pause(); else { if (!big.classList.contains('hidden')) idx = 0; play(); } }
      else if (act === 'prev') { idx = Math.max(0, idx - 1); playing ? run() : draw(idx); }
      else { if (idx < lines.length - 1) { idx++; playing ? run() : draw(idx); } else finish(); }
    };
    big.onclick = () => { idx = 0; play(); };
    nextFoot(tenBuoc(STEPS[1]), T('Xem hết phim để đi tiếp nhé!', 'Watch the whole video to continue!'));
    play();
  }

  /* --- Bước 2: Ghi nhớ (từ khoá chính, câu đố sẽ hỏi lại) --- */
  function stepKeys(box, s) {
    box.innerHTML = `<div class="step-h"><h2>🔑 ${tenBuoc(STEPS[1])}</h2></div>`;
    box.appendChild(hintLine(PH.keysHint, KP.PE && KP.PE.keysHint));
    const list = document.createElement('div'); list.className = 'keys';
    box.appendChild(list);
    const heard = new Set();
    s.keys.forEach((k, n) => {
      const c = document.createElement('div'); c.className = 'keycard'; c.tabIndex = 0; c.setAttribute('role', 'button');
      c.innerHTML = `<div class="kic">${KP.icon(k.i)}</div><div class="ktx"><b lang="vi">${esc(k.vi)}</b></div>`;
      c.querySelector('.ktx').appendChild(KP.enBtn(k.en, { inline: true }));
      const hear = () => { Snd.pop(); Voice.say(k.vi); c.classList.add('heard'); heard.add(n); if (heard.size === s.keys.length) stepOk(); };
      c.onclick = e => { if (e.target.closest('.en-wrap')) return; hear(); };
      c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hear(); } };
      list.appendChild(c);
    });
    const all = document.createElement('button'); all.className = 'btn ghost sm'; all.type = 'button'; all.innerHTML = T('🔊 Nghe tất cả', '🔊 Listen to all');
    all.onclick = () => {
      const cards = $$('.keycard', list);
      Voice.say(s.keys.map(k => k.vi), { onpart: p => { cards.forEach((c, n) => c.classList.toggle('on', n === p)); cards[p].classList.add('heard'); heard.add(p); }, onend: () => { cards.forEach(c => c.classList.remove('on')); if (heard.size === s.keys.length) stepOk(); } });
    };
    const row = document.createElement('div'); row.className = 'row'; row.style.justifyContent = 'center'; row.appendChild(all); box.appendChild(row);
    nextFoot(tenBuoc(STEPS[2]), T('Nghe hết các thẻ ghi nhớ nhé!', 'Listen to all the cards to continue!'));
    Voice.say([PH.keysHint].concat(s.keys.map(k => k.vi)), { onpart: p => { const cards = $$('.keycard', list); cards.forEach((c, n) => c.classList.toggle('on', n === p - 1)); if (p > 0) { cards[p - 1].classList.add('heard'); heard.add(p - 1); } }, onend: () => { $$('.keycard', list).forEach(c => c.classList.remove('on')); if (heard.size === s.keys.length) stepOk(); } });
  }

  /* --- Bước 3: Thẻ từ (flashcards) --- */
  function stepCards(box, s) {
    box.innerHTML = `<div class="step-h"><h2>🃏 ${tenBuoc(STEPS[2])}</h2></div>`;
    box.appendChild(hintLine(PH.cardsHint, KP.PE && KP.PE.cardsHint));
    const grid = document.createElement('div'); grid.className = 'word-grid'; box.appendChild(grid);
    const seen = new Set();
    s.words.forEach((w, k) => {
      const c = document.createElement('div'); c.className = 'flash'; c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', w.w);
      c.innerHTML = `<div class="fi"><div class="ff">${KP.icon(w.i)}<b lang="vi">${esc(w.w)}</b><small>${T('Chạm để lật', 'Tap to flip')}</small></div>
        <div class="fb"><b lang="vi">${esc(w.w)}</b><p lang="vi">${esc(w.ex)}</p><div class="fen" lang="en"><span>EN</span>${esc(w.en)}</div></div></div>`;
      const fen = c.querySelector('.fen');
      fen.onclick = e => { e.stopPropagation(); Voice.say(w.en, { lang: 'en' }); };
      const flip = () => {
        const toBack = !c.classList.contains('flipped');
        c.classList.toggle('flipped', toBack);
        Snd.pop(); Voice.say(toBack ? [w.w, w.ex] : [w.w]);
        seen.add(k); if (seen.size === s.words.length) stepOk();
      };
      c.onclick = flip;
      c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } };
      grid.appendChild(c);
    });
    nextFoot(T('Chơi trò chơi', 'Play the game'), T('Lật đủ các thẻ từ nhé!', 'Flip all the word cards to continue!'));
    Voice.say(PH.cardsHint);
  }

  /* --- Bước 4: Trò chơi --- */
  /* Ghi kết quả lên cổng (TTV.ghiKetQua, từ 17-11-2026). Mỗi trạm có 2 bước tính kết quả:
     trò chơi của trạm ("tro-choi") và đố vui ("do-vui"). bai = mã trạm (ví dụ "lung-cu").
     Không tạo khoá localStorage mới; tiến trình vẫn nằm ở kpvn-tien-trinh-v1. */
  const HD_TRAM = ['tro-choi', 'do-vui'];
  function ghiKetQua(s, hoatDong, diem, diemToiDa, t0, xong) {
    try {
      if (!window.TTV || !window.TTV.ghiKetQua) return;
      const tl = diemToiDa ? diem / diemToiDa : 1;
      window.TTV.ghiKetQua({ bai: s.id, hoatDong, soTroChoi: HD_TRAM.length, diem, diemToiDa,
        sao: tl >= 0.9 ? 3 : tl >= 0.6 ? 2 : tl > 0 ? 1 : 0, thoiGianGiay: Math.round((Date.now() - t0) / 1000), xong: xong !== false });
    } catch (e) { }
  }

  function stepGame(box, s) {
    const g = s.game, t0 = Date.now(); let daGhi = false;
    const gEn = (KP.GAME_EN && KP.GAME_EN[s.id]) || [];
    box.innerHTML = `<div class="step-h"><h2>🎮 ${EN() && gEn[0] ? esc(gEn[0]) : esc(g.title)}</h2></div>`;
    /* English: lời giới thiệu trò chơi là phần giải thích tiếng Anh của trạm (s.en.game) */
    box.appendChild(hintLine(g.intro, s.en.game));
    if (!EN()) box.appendChild(KP.enBtn(s.en.game));
    const root = document.createElement('div'); root.id = 'gameRoot'; root.lang = 'vi'; box.appendChild(root);  /* từ cần học trong trò chơi là tiếng Việt; lời nhắc/phản hồi tự đặt lang */
    const api = {
      say: (parts, opts) => Voice.say(parts, opts), speak: (parts, k, cb) => Voice.say(parts, { onend: cb }), stop: () => Voice.stop(),
      sfx: Snd, shuffle, rand, icon: KP.icon, esc, toast, PH,
      done() {
        if (!SV || SV.s !== s) return;
        Snd.star();
        const d = document.createElement('div'); d.className = 'g-done';
        d.innerHTML = `<span class="emo">🎉</span><b>${esc(EN() ? (gEn[1] || 'Game complete!') : (g.doneMsg || 'Hoàn thành trò chơi!'))}</b>`;
        root.appendChild(d); stepOk(); setTimeout(() => d.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200);
        if (!daGhi) { daGhi = true; ghiKetQua(s, 'tro-choi', 1, 1, t0); }
        Voice.say(g.doneMsg || pick(PH.praise));
      },
      alive: () => !!(SV && SV.s === s && SV.cur === 3 && document.body.contains(root))
    };
    const fn = KP.GAMES && KP.GAMES[g.type];
    nextFoot(tenBuoc(STEPS[4]), T('Hoàn thành trò chơi để đi tiếp nhé!', 'Finish the game to continue!'));
    if (fn) fn(root, g, api, s); else { root.innerHTML = `<p>${T('Trò chơi đang được chuẩn bị.', 'This game is being prepared.')}</p>`; stepOk(); }
  }

  /* --- Bước 5: Ăn gì, có gì --- */
  function stepFood(box, s) {
    box.innerHTML = `<div class="step-h"><h2>🍜 ${T(`Ăn gì, có gì ở ${esc(s.mapName || s.name)}?`, `Food and more in ${viS(esc(s.mapName || s.name))}`)}</h2></div>
      <div class="food"><div class="card fcard"><div class="big">${KP.icon(s.food.i)}</div><h3 lang="vi">${esc(s.food.title)}</h3><p lang="vi">${esc(s.food.text)}</p><div class="crow"></div></div>
      <div class="card flip" id="factCard" role="button" tabindex="0"><div class="q emo">💡</div><h3>${T('Bạn có biết?', 'Did you know?')}</h3><p style="text-align:center">${T('Chạm vào đây để mở bí mật nhé!', 'Tap here to open the secret!')}</p></div></div>`;
    const crow = $('.fcard .crow', box);
    crow.appendChild(KP.speakBtn([s.food.title, s.food.text]));
    crow.appendChild(KP.enBtn(s.en.food, { inline: true }));
    const open = () => {
      const f = $('#factCard'); if (f.classList.contains('open')) return;
      f.classList.add('open'); f.innerHTML = `<div class="q emo">💡</div><h3>${T('Bạn có biết?', 'Did you know?')}</h3><p lang="vi">${esc(s.fact)}</p><div class="crow"></div>`;
      const r = $('.crow', f); r.appendChild(KP.speakBtn(s.fact)); r.appendChild(KP.enBtn(s.en.fact, { inline: true }));
      Snd.ok(); Voice.say(s.fact); stepOk();
    };
    $('#factCard').onclick = e => { if (e.target.closest('.crow')) return; open(); };
    $('#factCard').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') open(); };
    nextFoot(tenBuoc(STEPS[5]), T('Mở thẻ "Bạn có biết?" nhé!', 'Open the “Did you know?” card!'));
    Voice.say([s.food.title, s.food.text, PH.factHint]);
  }

  /* --- Bước 6: Đố vui (có gợi ý và giải thích) --- */
  function stepQuiz(box, s) {
    const qs = s.quiz; let qi = 0; const res = []; let t0 = Date.now();
    const draw = () => {
      const q = qs[qi], key = s.keys[q.k];
      const order = shuffle(q.o.map((t, k) => ({ t, k })));
      box.innerHTML = `<div class="step-h"><h2>❓ ${tenBuoc(STEPS[5])}</h2></div>
        <div class="qprog">${qs.map((_, k) => `<i class="${res[k] === true ? 'ok' : res[k] === false ? 'no' : k === qi ? 'cur' : ''}"></i>`).join('')}</div>
        <div class="card"><div class="qhead"><div class="quiz-q">${T('Câu', 'Question')} ${qi + 1}: ${viS(esc(q.q))}</div></div>
        <div class="qtools"></div>
        <div class="qhint hidden"></div>
        <div class="opts">${order.map((o, n) => `<button class="opt" data-k="${o.k}"><span class="k">${'ABC'[n]}</span><span lang="vi">${esc(o.t)}</span></button>`).join('')}</div>
        <div class="qwhy hidden"></div></div>`;
      $('.qhead', box).appendChild(KP.speakBtn(q.q));
      const tools = $('.qtools', box);
      const listen = document.createElement('button'); listen.type = 'button'; listen.className = 'chipbtn'; listen.innerHTML = T('🔊 Nghe đáp án', '🔊 Hear the answers');
      listen.onclick = () => { const btns = $$('.opt', box); Voice.say(order.map(o => o.t), { onpart: p => btns.forEach((b, n) => b.classList.toggle('reading', n === p)), onend: () => btns.forEach(b => b.classList.remove('reading')) }); };
      const hintB = document.createElement('button'); hintB.type = 'button'; hintB.className = 'chipbtn'; hintB.innerHTML = T('💡 Gợi ý', '💡 Hint');
      hintB.onclick = () => { const h = $('.qhint', box); h.classList.remove('hidden'); h.innerHTML = `${KP.icon(key.i)}<span><b>${T('Ghi nhớ', 'Remember')}:</b> ${viS(esc(key.vi))}</span>`; Voice.say([PH.hintIs, key.vi]); };
      tools.appendChild(listen); tools.appendChild(hintB); tools.appendChild(KP.enBtn(q.en, { inline: true }));
      Voice.say(q.q);
      $$('.opt', box).forEach(b => b.onclick = () => {
        const right = +b.dataset.k === q.a;
        $$('.opt', box).forEach(x => { x.disabled = true; if (+x.dataset.k === q.a) x.classList.add('right'); });
        if (!right) b.classList.add('wrong');
        res[qi] = right;
        right ? Snd.ok() : Snd.no();
        const pi = rand(PH.praise.length), p = PH.praise[pi], pHien = PHX('praise')[pi];
        const w = $('.qwhy', box); w.classList.remove('hidden');
        w.className = 'qwhy ' + (right ? 'ok' : 'no');
        w.innerHTML = `<b>${right ? '✅ ' + esc(pHien) : '💡 ' + esc(PHX('answerIs')) + ' ' + viS(esc(q.o[q.a]))}</b><p lang="vi">${esc(q.why)}</p><div class="crow"></div>`;
        $('.crow', w).appendChild(KP.speakBtn(q.why));
        const nb = document.createElement('button'); nb.className = 'btn sm'; nb.type = 'button';
        nb.innerHTML = qi < qs.length - 1 ? T('Câu tiếp theo ▶', 'Next question ▶') : T('Xem kết quả ▶', 'See results ▶');
        nb.onclick = () => { qi++; if (qi < qs.length) draw(); else finish(); };
        $('.crow', w).appendChild(nb);
        Voice.say(right ? [p, q.why] : [PH.answerIs, q.o[q.a], q.why]);
        setTimeout(() => w.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
      });
    };
    const finish = () => {
      const n = res.filter(Boolean).length, pass = n >= 2;
      ghiKetQua(s, 'do-vui', n, qs.length, t0, pass);
      box.innerHTML = `<div class="step-h"><h2>❓ ${tenBuoc(STEPS[5])}</h2></div><div class="card g-done"><span class="emo">${pass ? '🏆' : '💪'}</span>
        <b>${T(`Bạn trả lời đúng ${n}/${qs.length} câu!`, `You got ${n}/${qs.length} right!`)}</b><p style="font-size:18px;font-weight:700">${pass ? esc(PHX('quizPass')) : T('Gần được rồi! Cần đúng ít nhất 2 câu. Mình xem lại phần Ghi nhớ rồi chơi lại nhé!', 'Almost! You need at least 2 correct answers. Let’s look at “Remember” again and play once more!')}</p>
        ${pass ? '' : `<div class="row" style="justify-content:center"><button class="btn ghost sm" id="qKeys">${T('🔑 Xem lại Ghi nhớ', '🔑 Review “Remember”')}</button><button class="btn peach" id="qAgain">${T('↻ Chơi lại', '↻ Play again')}</button></div>`}</div>`;
      if (pass) { stepOk(); Snd.star(); Voice.say(PH.quizPass); }
      else {
        Voice.say(PH.quizFail);
        $('#qAgain').onclick = () => { qi = 0; res.length = 0; t0 = Date.now(); draw(); };
        $('#qKeys').onclick = () => goStep(1);
      }
    };
    draw();
    nextFoot(T('Nhận sao vàng', 'Get the gold star'), T('Đúng ít nhất 2 câu để nhận sao nhé!', 'Get at least 2 right to earn the star!'));
  }

  /* --- Bước 7: Nhận sao --- */
  function stepStar(box, s) {
    const first = !state.stars[s.id];
    let newBadges = [];
    if (first) {
      const before = earnedBadges().map(b => b.id);
      state.stars[s.id] = Date.now(); save();
      SV.earned = true;
      newBadges = earnedBadges().filter(b => before.indexOf(b.id) < 0);
    }
    const n = starCount();
    const pill = $('#stopView .star-pill span:last-child'); if (pill) pill.textContent = n;
    box.innerHTML = `<div class="reward">${KP.goldStarSVG(180, 'class="bigstar"')}
      <h2>${first ? T('Hoan hô!', 'Hooray!') : T('Giỏi lắm!', 'Well done!')}</h2><p>${first ? T(`Bạn nhận được ngôi sao vàng thứ ${n}!`, `You earned gold star number ${n}!`) : esc(PHX('starAgain'))}</p>
      <p style="font-size:16px;color:var(--ink-2)">${T('Trạm', 'Stop')} ${SV.i + 1}: ${viS(esc(s.name))} · ${n}/${N_STOPS} ${T('ngôi sao', 'stars')}</p>
      <div>${newBadges.map(b => `<span class="badge-new"><span class="emo">${b.icon}</span>${T('Huy hiệu mới', 'New badge')}: ${esc(b.name)}</span>`).join('')}</div>
      <div class="acts"><button class="btn peach sm" id="pcBtn"><span class="emo">📮</span> ${T('Gửi bưu thiếp cho ông bà', 'Send a postcard to your grandparents')}</button>
      <button class="btn ghost sm" id="passBtn2"><span class="emo">📘</span> ${T('Xem hộ chiếu', 'See passport')}</button></div></div>`;
    Snd.star();
    Voice.say(first ? (newBadges.length ? [PH.starNew, PH.newBadge] : [PH.starNew]) : [PH.starAgain]);
    $('#pcBtn').onclick = () => showPostcard(s);
    $('#passBtn2').onclick = showPassport;
    SV.ok[SV.cur] = true;
    const next = STOPS[SV.i + 1];
    setFoot(`<button class="btn gold" id="svBack"><span class="emo">🗺️</span> ${next && !state.stars[next.id] ? T('Về bản đồ, đi tiếp tới ', 'Back to the map, on to ') + viS(esc(next.name)) : T('Về bản đồ', 'Back to the map')}</button>`);
    $('#svBack').onclick = closeStop;
  }

  /* Sao bay về bản đồ, Trâu Con đi sang trạm tiếp theo */
  function flyStar(i) {
    renderMap({ flyFrom: i });
    const p = mkPos(STOPS[i]);
    centerOn(p[0], p[1], false);
    setTimeout(() => {
      const mk = $(`.mk[data-i="${i}"]`); if (!mk) return renderMap();
      const r = mk.getBoundingClientRect();
      const st = document.createElement('div'); st.className = 'flystar'; st.innerHTML = KP.goldStarSVG(70);
      st.style.left = (window.innerWidth / 2 - 35) + 'px'; st.style.top = (window.innerHeight / 2 - 35) + 'px';
      document.body.appendChild(st);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        st.style.transform = `translate(${r.left + r.width / 2 - window.innerWidth / 2 + 12}px, ${r.top + r.height / 2 - window.innerHeight / 2 - 12}px) scale(.35)`;
        st.style.opacity = '0';
      }));
      Snd.star();
      setTimeout(() => {
        st.remove();
        renderMap();
        const m2 = $(`.mk[data-i="${i}"]`); if (m2) m2.classList.add('justdone');
        const mm = $('#mapMascot');
        if (mm && i + 1 < N_STOPS) {
          const a = mkPos(STOPS[i]), b = mkPos(STOPS[currentIdx()]);
          mm.style.transition = 'none'; mm.style.transform = `translate(${a[0]}px,${a[1]}px)`;
          requestAnimationFrame(() => requestAnimationFrame(() => { mm.style.transition = ''; mm.style.transform = `translate(${b[0]}px,${b[1]}px)`; }));
          setTimeout(() => KP.centerOnCurrent(true), 700);
        }
        if (starCount() === N_STOPS) setTimeout(showFinale, 900);
      }, 1150);
    }, 350);
  }

  /* ---------------- Huy hiệu ---------------- */
  function allBadges() {
    const list = CHANG.map(c => ({ id: 'chang' + c.id, name: T('Chặng ', 'Leg ') + c.id + ': ' + tenChang(c), icon: c.badge, color: c.color, stops: STOPS.filter(s => s.chang === c.id).map(s => s.id), desc: T('Hoàn thành chặng ', 'Finish the leg: ') + tenChang(c) }));
    window.SPECIAL_BADGES.forEach(b => { const e = EN() && KP.BADGE_EN && KP.BADGE_EN[b.id]; list.push(Object.assign({ color: b.id === 'cuc' ? '#F4B89A' : b.id === 'hoc' ? '#B48EAD' : '#5FA8C2' }, b, e ? { name: e[0], desc: e[1] } : {})); });
    list.push({ id: 'all', name: T('Nhà thám hiểm nhí', 'Young Explorer'), icon: '🏅', color: '#F7C531', stops: STOPS.map(s => s.id), desc: T(`Đủ ${N_STOPS} ngôi sao vàng`, `All ${N_STOPS} gold stars`) });
    return list;
  }
  function earnedBadges() { return allBadges().filter(b => b.stops.every(id => state.stars[id])); }

  function showBadges() {
    const got = earnedBadges().map(b => b.id);
    const m = modal(`<h2>${T('Huy hiệu của bạn', 'Your badges')}</h2><p>${T('Hoàn thành mỗi chặng, đủ 4 điểm cực, thăm Hoàng Sa và Trường Sa, hay học ở Văn Miếu để nhận huy hiệu nhé!', 'Finish each leg, reach all 4 extreme points, visit Hoàng Sa and Trường Sa, or study at Văn Miếu to earn badges!')}</p>
      <div class="badges">${allBadges().map(b => {
      const n = b.stops.filter(id => state.stars[id]).length;
      return `<div class="badge ${got.indexOf(b.id) >= 0 ? 'got' : 'no'}"><div class="md emo" style="background:${b.color}">${b.icon}</div><b>${esc(b.name)}</b><small>${esc(b.desc)} · ${n}/${b.stops.length}</small></div>`;
    }).join('')}</div>
      <div class="row" style="justify-content:center"><button class="btn gold" id="certBtn">${T('🏅 Bằng khen Nhà thám hiểm nhí', '🏅 Young Explorer certificate')}</button></div>`, { wide: true });
    $('#certBtn', m).onclick = () => { m.close(); showCertificate(); };
  }

  function fmtDate(t) { const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; }
  function showPassport() {
    modal(`<h2>${T('📘 Hộ chiếu Trâu Con', '📘 Trâu Con passport')}</h2><p>${T('Mỗi trạm hoàn thành được đóng một con dấu và ghi lại những chữ bạn đã học.', 'Each finished stop gets a stamp and a list of the words you learned.')}</p>
      <div class="pass-grid">${STOPS.map((s, i) => state.stars[s.id]
      ? `<div class="stamp got" style="border-color:${CHANG[s.chang - 1].color}"><div class="ic">${KP.icon(s.icon)}</div><b>${i + 1}. ${viS(esc(s.name))}</b><small>⭐ ${fmtDate(state.stars[s.id])}</small><div class="w" lang="vi">${s.words.map(w => esc(w.w)).join(' · ')}</div></div>`
      : `<div class="stamp no"><div class="ic">${KP.icon(s.icon)}</div><b>${i + 1}. ${viS(esc(s.name))}</b><small>${T('Chưa tới', 'Not yet')}</small></div>`).join('')}</div>`, { wide: true });
  }

  /* ---------------- Bằng khen ---------------- */
  function miniMapStars() {
    let s = `<svg viewBox="0 0 ${M.W} ${M.H}" xmlns="http://www.w3.org/2000/svg">${KP.mapBase({ simple: true })}`;
    STOPS.forEach(st => { const [x, y] = mkPos(st); s += `<polygon points="${KP.starPts(x, y, 15)}" fill="${state.stars[st.id] ? '#F7C531' : '#D8D1C3'}" stroke="#C98400" stroke-width="2"/>`; });
    return s + '</svg>';
  }
  function certHTML(name) {
    const today = fmtDate(Date.now());
    return `<div class="cert">${KP.img.logo ? `<img class="logo" src="${KP.img.logo}" alt="Trường Tiếng Việt Của Em">` : '<b>Trường Tiếng Việt Của Em</b>'}
      <h1>${T('BẰNG KHEN', 'CERTIFICATE')}</h1><p style="font-size:20px;font-weight:900;color:var(--green-d);margin:0">${T('NHÀ THÁM HIỂM NHÍ VIỆT NAM', 'YOUNG EXPLORER OF VIETNAM')}</p>
      <p>${T('Trao tặng bạn', 'Awarded to')}</p><div class="nm">${esc(name || '……………………')}</div>
      <div style="display:flex;gap:16px;align-items:center;justify-content:center;flex-wrap:wrap">
      <div class="mini">${miniMapStars()}</div>
      <div style="max-width:420px;text-align:left"><p>${T(`Đã cùng Trâu Con đi trọn hành trình <b>${N_STOPS} trạm</b> dọc dải đất chữ S, từ <b>Cột cờ Lũng Cú</b> tới <b>Đất Mũi Cà Mau</b>, ghé thăm <b>quần đảo Hoàng Sa</b> và <b>quần đảo Trường Sa</b>, thu thập đủ <b>${N_STOPS} ngôi sao vàng</b>.`, `for travelling with Trâu Con through all <b>${N_STOPS} stops</b> of the S-shaped country, from <b>Lũng Cú Flag Tower</b> to <b>Cà Mau Cape</b>, visiting the <b>Hoàng Sa</b> and <b>Trường Sa</b> archipelagos and collecting all <b>${N_STOPS} gold stars</b>.`)}</p>
      <p style="font-size:15px;color:var(--ink-2)">${T('Ngày', 'Date:')} ${today}</p></div></div>
      <div class="sig"><span>Trường Tiếng Việt Của Em · CVCEC</span>${KP.img.mascot ? `<img src="${KP.img.mascot}" alt="Trâu Con">` : ''}</div>
      <div class="copyline">Copyrighted by CVCEC Trường Tiếng Việt Của Em 2026</div></div>`;
  }
  function showCertificate() {
    const n = starCount();
    if (n < N_STOPS) {
      modal(`<div class="welcome"><div class="emo" style="font-size:60px">🏅</div><h2 style="margin:6px 0">${T('Bằng khen Nhà thám hiểm nhí', 'Young Explorer certificate')}</h2>
        <p>${T(`Bạn đã có <b>${n}/${N_STOPS}</b> ngôi sao vàng. Thu thập đủ ${N_STOPS} ngôi sao để nhận bằng khen nhé!`, `You have <b>${n}/${N_STOPS}</b> gold stars. Collect all ${N_STOPS} stars to get your certificate!`)}</p>
        <div style="max-width:320px;margin:0 auto">${miniMapStars()}</div></div>`);
      return;
    }
    const m = modal(`<h2>${T('🏅 Bằng khen của bạn', '🏅 Your certificate')}</h2><div class="field"><label for="certName">${T('Tên ghi trên bằng khen', 'Name on the certificate')}</label><input id="certName" value="${esc(state.name)}" maxlength="40" placeholder="${T('Ví dụ: Bảo An', 'For example: Bảo An')}"></div>
      <div id="certPrev">${certHTML(state.name)}</div><div class="row" style="justify-content:center"><button class="btn gold" id="printBtn">${T('🖨️ In / Lưu PDF', '🖨️ Print / Save PDF')}</button></div>`, { wide: true, focus: false });
    $('#certName', m).oninput = e => { state.name = e.target.value.trim(); save(); $('#certPrev', m).innerHTML = certHTML(state.name); };
    $('#printBtn', m).onclick = () => { $('#printArea').innerHTML = certHTML(state.name); document.body.classList.add('cert-print'); window.print(); setTimeout(() => document.body.classList.remove('cert-print'), 1500); };
  }
  function showFinale() {
    const m = modal(`<div class="welcome">${KP.img.mascot ? `<img src="${KP.img.mascot}" alt="Trâu Con">` : ''}<div class="emo" style="font-size:44px">🎉⭐🎉</div>
      <h2 style="margin:6px 0">${T('Hoan hô', 'Hooray')}${state.name ? ' ' + esc(state.name) : ''}!</h2><p>${T(`Bạn đã đi trọn hành trình từ Lũng Cú tới Cà Mau và thu thập đủ ${N_STOPS} ngôi sao vàng. Cả dải đất chữ S và hai quần đảo Hoàng Sa, Trường Sa đều đã sáng rực!`, `You travelled all the way from Lũng Cú to Cà Mau and collected all ${N_STOPS} gold stars. The whole S-shaped country and the Hoàng Sa and Trường Sa archipelagos are shining bright!`)}</p>
      <button class="btn gold" id="finCert">${T('🏅 Nhận bằng khen', '🏅 Get your certificate')}</button></div>`);
    Snd.star(); Voice.say(PH.finale);
    $('#finCert', m).onclick = () => { m.close(); showCertificate(); };
  }

  /* ---------------- Bưu thiếp gửi ông bà ---------------- */
  function wrapText(ctx, text, x, y, maxW, lh) {
    const words = text.split(' '); let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; } else line = t;
    }
    if (line) ctx.fillText(line, x, y);
    return y + lh;
  }
  /* Màu chặng khi dùng làm CHỮ trên bưu thiếp (nền kem): đậm hơn để đạt 4,5:1.
     Màu chặng trên bản đồ giữ nguyên. */
  const CHANG_CHU = { '#7FB069': '#527A40', '#E8956B': '#B9511D', '#B48EAD': '#926189', '#5FA8C2': '#377991', '#C68B59': '#9B6435', '#DDAA55': '#936519' };
  function drawPostcard(s, plain) {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 800;
    const x = c.getContext('2d'), ch = CHANG[s.chang - 1];
    const F = '"Nunito", "Segoe UI", sans-serif', E = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    x.fillStyle = '#FFF8EC'; x.fillRect(0, 0, 1200, 800);
    x.fillStyle = ch.color; x.fillRect(0, 0, 1200, 120);
    x.fillStyle = '#fff'; x.font = `900 52px ${F}`; x.textBaseline = 'middle'; x.fillText('Bưu thiếp từ ' + s.name, 40, 62);
    x.fillStyle = '#FFFDF8'; x.beginPath(); x.arc(250, 400, 190, 0, Math.PI * 2); x.fill();
    x.lineWidth = 10; x.strokeStyle = ch.color; x.stroke();
    /* Biểu tượng vẽ riêng (SVG) thì vẽ bằng ảnh; nếu ảnh chưa sẵn sàng thì dùng ngôi sao */
    let usedImg = false;
    const pic = (ic, cx, cy, size) => {
      const im = !plain && KP.iconImg(ic);
      if (im) { if (im.complete && im.naturalWidth) { x.drawImage(im, cx - size / 2, cy - size / 2, size, size); usedImg = true; } else x.fillText('⭐', cx, cy + size * .05); }
      else if (KP.isSvgIcon(ic)) x.fillText('⭐', cx, cy + size * .05);
      else x.fillText(ic, cx, cy + size * .05);
    };
    x.textAlign = 'center';
    x.font = `200px ${E}`; pic(s.icon, 250, 400, 250);
    x.font = `70px ${E}`; pic(s.food.i, 120, 585, 90); pic(s.words[1].i, 380, 585, 90);
    x.save(); x.translate(1080, 210); x.rotate(.08);
    x.fillStyle = '#fff'; x.fillRect(-80, -70, 160, 140); x.setLineDash([8, 6]); x.strokeStyle = '#C68B59'; x.lineWidth = 4; x.strokeRect(-80, -70, 160, 140);
    x.setLineDash([]); x.fillStyle = '#F7C531'; x.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 22 : 52; x.lineTo(r * Math.cos(a), r * Math.sin(a) - 4); }
    x.closePath(); x.fill(); x.strokeStyle = '#C98400'; x.lineWidth = 3; x.stroke();
    x.fillStyle = '#003060'; x.font = `800 18px ${F}`; x.fillText('Việt Nam', 0, 56); x.restore();
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#003060';
    x.font = `900 54px ${F}`; x.fillText('Con chào ông bà!', 480, 250);
    x.font = `700 34px ${F}`;
    let y = wrapText(x, `Hôm nay con cùng Trâu Con đến ${s.name} (${s.place}).`, 480, 320, 640, 46);
    y = wrapText(x, `Con đã học được: ${s.words.map(w => w.w).join(', ')}.`, 480, y + 10, 640, 46);
    x.font = `800 34px ${F}`; x.fillStyle = CHANG_CHU[ch.color] || '#003060';
    x.fillText(`Con nhớ ông bà nhiều!${state.name ? ' – ' + state.name : ''}`, 480, y + 30);
    if (KP.img.mascotLocal && KP._mascotImg) { try { x.drawImage(KP._mascotImg, 1000, 560, 168, 194); } catch (e) { } }
    x.fillStyle = '#5F6670'; x.font = `700 22px ${F}`; x.fillText('Trường Tiếng Việt Của Em · Khám phá Việt Nam · vietnam.cvcec.org', 40, 770);
    if (usedImg) { try { x.getImageData(0, 0, 1, 1); } catch (e) { return drawPostcard(s, true); } }
    return c;
  }
  function showPostcard(s) {
    const m = modal(`<h2>${T('📮 Gửi bưu thiếp cho ông bà', '📮 Send a postcard to your grandparents')}</h2>
      <p>${T(`Đây là bưu thiếp từ <b>${esc(s.name)}</b>. Bạn có thể ghi âm một lời chào bằng tiếng Việt, rồi nhờ bố mẹ gửi cho ông bà qua Zalo, Messenger…`, `This is a postcard from <b lang="vi">${esc(s.name)}</b>, written in Vietnamese. You can record a greeting in Vietnamese, then ask a parent to send it to your grandparents by Zalo, Messenger…`)}</p>
      <div class="field"><label for="pcName">${T('Tên của bạn', 'Your name')}</label><input id="pcName" value="${esc(state.name)}" maxlength="40" placeholder="${T('Ví dụ: Bảo An', 'For example: Bảo An')}"></div>
      <div id="pcWrap" lang="vi"></div>
      <div class="card" style="margin-top:12px"><b>${T('🎙️ Ghi âm lời chào', '🎙️ Record a greeting')}</b><p style="margin:4px 0 10px;font-size:15px">${T('Gợi ý', 'Idea')}: <span lang="vi">"Con chào ông bà! Hôm nay con đến ${esc(s.name)}."</span></p>
      <div class="row" style="margin:0;align-items:center"><button class="btn peach sm" id="recBtn">${T('⏺ Bắt đầu ghi âm', '⏺ Start recording')}</button><audio id="recAudio" controls class="hidden"></audio></div>
      <p id="recNote" style="font-size:13px;color:var(--ink-2);margin:8px 0 0">${T('Ghi âm chỉ nằm trên máy này, không được tải lên đâu cả. Bố mẹ tự chọn gửi cho ai.', 'The recording stays on this device and is never uploaded. Parents choose who to send it to.')}</p></div>
      <div class="row" style="justify-content:center"><button class="btn" id="shareBtn">${T('📤 Gửi bưu thiếp', '📤 Send postcard')}</button><button class="btn ghost sm" id="dlBtn">${T('⬇️ Tải về máy', '⬇️ Save to device')}</button></div>`, { focus: false });
    let canvas, audioBlob = null, rec = null;
    const redraw = () => { canvas = drawPostcard(s); canvas.className = 'pc-canvas'; const w = $('#pcWrap', m); w.innerHTML = ''; w.appendChild(canvas); };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(redraw);
    $('#pcName', m).oninput = e => { state.name = e.target.value.trim(); save(); redraw(); };
    const recBtn = $('#recBtn', m);
    const recFail = msg => { $('#recNote', m).innerHTML = '⚠️ ' + esc(msg); toast(msg, 4000); };
    recBtn.onclick = async () => {
      if (rec && rec.state === 'recording') { rec.stop(); return; }
      if (!window.isSecureContext) return recFail(T('Ghi âm chỉ chạy trên trang có https (ví dụ https://vietnam.cvcec.org).', 'Recording only works on an https page (for example https://vietnam.cvcec.org).'));
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) return recFail(T('Trình duyệt hoặc khung xem này chưa cho phép ghi âm. Hãy mở trang vietnam.cvcec.org trên Chrome hoặc Safari.', 'This browser or frame does not allow recording. Please open vietnam.cvcec.org in Chrome or Safari.'));
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const chunks = []; rec = new MediaRecorder(stream);
        rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        rec.onstop = () => {
          stream.getTracks().forEach(t => t.stop());
          audioBlob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          const a = $('#recAudio', m); a.src = URL.createObjectURL(audioBlob); a.classList.remove('hidden');
          recBtn.textContent = T('⏺ Ghi âm lại', '⏺ Record again');
        };
        rec.start(); recBtn.textContent = T('⏹ Dừng ghi âm', '⏹ Stop recording');
        setTimeout(() => { if (rec && rec.state === 'recording') rec.stop(); }, 20000);
      } catch (e) { recFail(T('Chưa mở được micro. Bố mẹ hãy bấm "Cho phép" (Allow) khi trình duyệt hỏi dùng micro nhé.', 'Could not open the microphone. Please tap “Allow” when the browser asks to use the microphone.')); }
    };
    const files = () => new Promise(res => canvas.toBlob(b => {
      const out = [new File([b], `buu-thiep-${s.id}.png`, { type: 'image/png' })];
      if (audioBlob) { const ext = /mp4|aac|m4a/.test(audioBlob.type) ? '.m4a' : /ogg/.test(audioBlob.type) ? '.ogg' : '.webm'; out.push(new File([audioBlob], `loi-chao-${s.id}${ext}`, { type: audioBlob.type })); }
      res(out);
    }, 'image/png'));
    const download = fs => fs.forEach(f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 100); });
    $('#shareBtn', m).onclick = async () => {
      const fs = await files();
      const data = { files: fs, title: 'Bưu thiếp từ ' + s.name, text: 'Con chào ông bà! Bưu thiếp từ ' + s.name + ' – Trường Tiếng Việt Của Em' };
      try {
        if (navigator.canShare && navigator.canShare({ files: fs })) return await navigator.share(data);
        if (navigator.canShare && navigator.canShare({ files: [fs[0]] })) { await navigator.share(Object.assign(data, { files: [fs[0]] })); if (fs[1]) toast(T('Lời chào ghi âm chưa gửi kèm được, hãy bấm "Tải về máy".', 'The recorded greeting could not be attached; please tap “Save to device”.')); return; }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      download(fs); toast(T('Đã tải bưu thiếp về máy. Bố mẹ có thể gửi qua Zalo, Messenger…', 'The postcard is saved on this device. Parents can send it by Zalo, Messenger…'));
    };
    $('#dlBtn', m).onclick = async () => download(await files());
  }

  /* ---------------- Cài đặt ---------------- */
  function voiceStatus() {
    const all = KP.allSpeech ? KP.allSpeech() : [];
    const have = all.filter(x => window.AUDIO_FILES && window.AUDIO_FILES[x.key]).length;
    if (have) return T(`🗣️ Giọng Trâu Con đã có ${have}/${all.length} câu. Những câu chưa có sẽ đọc bằng giọng máy của thiết bị.`, `🗣️ Trâu Con’s voice is ready for ${have}/${all.length} sentences. The rest are read by the device’s voice.`);
    return Voice.hasVi ? T('🗣️ Đang dùng giọng đọc máy tiếng Việt của thiết bị (tạm thời, sẽ thay bằng giọng Trâu Con).', '🗣️ Using the device’s Vietnamese voice for now (it will be replaced by Trâu Con’s voice).') : T('🗣️ Thiết bị này chưa có giọng đọc tiếng Việt, nên có thể không nghe được lời đọc. Chữ vẫn hiện đầy đủ trên màn hình.', '🗣️ This device has no Vietnamese voice, so you may not hear the reading. All the text is still shown on screen.');
  }
  function showSettings() {
    const amThanh = on => on ? T('🔊 Âm thanh: Bật', '🔊 Sound: On') : T('🔇 Âm thanh: Tắt', '🔇 Sound: Off');
    const m = modal(`<h2>${T('⚙️ Cài đặt', '⚙️ Settings')}</h2>
      <div class="field"><label for="setName">${T('Tên của bé (ghi trên bưu thiếp và bằng khen)', 'Learner’s name (shown on the postcard and certificate)')}</label><input id="setName" value="${esc(state.name)}" maxlength="40"></div>
      <div class="row"><button class="btn ${state.sound ? '' : 'ghost'} sm" id="sndBtn">${amThanh(state.sound)}</button><button class="btn ghost sm" id="testVoice">${T('▶ Nghe thử giọng', '▶ Test the voice')}</button></div>
      <p style="font-size:15px;color:var(--ink-2)">${voiceStatus()}</p>
      <p id="voiceCheck" style="font-size:14px;color:var(--ink-2);margin-top:-4px">${Voice.log.length ? T('Lần đọc gần đây: ', 'Recent readings: ') + Voice.log.slice(-5).map(x => T(`${x.n} ký tự ${(x.ms / 1000).toFixed(1)} giây (${x.by})`, `${x.n} characters ${(x.ms / 1000).toFixed(1)} s (${x.by})`)).join(' · ') : ''}</p>
      <h3 style="margin:16px 0 4px">${T('Dành cho bố mẹ / thầy cô', 'For parents / teachers')}</h3>
      <div class="row"><button class="btn ghost sm" id="unlockAll">${T('🔓 Mở khoá tất cả trạm', '🔓 Unlock all stops')}</button><button class="btn ghost sm" id="resetAll">${T('↺ Bắt đầu lại hành trình', '↺ Restart the journey')}</button></div>
      <p style="font-size:14px;color:var(--ink-2)">${T('Tiến trình và sao vàng được lưu trên trình duyệt của máy này. Đổi máy thì bố mẹ dùng nút "Mở khoá" để bé học tiếp.', 'Progress and gold stars are saved in this device’s browser. On a new device, parents can use “Unlock” to continue.')}</p>
      <p class="lk-cham"><a href="https://vietclass.cvcec.org" target="_top" style="font-weight:800;color:var(--green-d)">${T('← Về Trường Tiếng Việt Của Em', '← Back to Trường Tiếng Việt Của Em')}</a> · <button type="button" class="linkbtn" id="termsBtn2" style="font-weight:700">Lưu ý về sử dụng tài liệu · Terms of use</button></p>`);
    $('#termsBtn2', m).onclick = () => { m.close(); showTerms(); };
    $('#setName', m).oninput = e => { state.name = e.target.value.trim(); save(); };
    $('#sndBtn', m).onclick = e => { state.sound = !state.sound; save(); if (!state.sound) Voice.stop(); e.target.textContent = amThanh(state.sound); e.target.classList.toggle('ghost', !state.sound); };
    $('#testVoice', m).onclick = () => {
      const out = $('#voiceCheck', m), v = Voice.vi;
      Voice.stat = { ok: 0, fail: 0, last: '' };
      out.textContent = T('… Đang thử đọc', '… Testing the voice') + (v ? T(' bằng giọng ', ' with ') + v.name : '');
      Voice.say(PH.welcome, { onend: () => {
        out.textContent = Voice.stat.ok && !Voice.stat.fail
          ? T('✅ Máy đọc được', '✅ The device can read aloud') + (v ? ' (' + T('giọng ', 'voice ') + v.name + ')' : '') + T('. Nếu vẫn không nghe thấy, hãy kiểm tra âm lượng của máy.', '. If you still hear nothing, check the volume.')
          : Voice.stat.last === 'nostart'
            ? T('⚠️ Bộ đọc giọng của máy đang bị kẹt: máy nhận câu nhưng không đọc. Hãy thoát hẳn trình duyệt (trên Mac bấm ⌘Q) rồi mở lại; nếu vẫn vậy, hãy khởi động lại máy.', '⚠️ The speech engine is stuck: it accepts sentences but does not read. Quit the browser completely (⌘Q on a Mac) and open it again; if it still fails, restart the device.')
            : T('⚠️ Máy chưa đọc được (mã lỗi: ', '⚠️ The device could not read (error code: ') + (Voice.stat.last || T('không rõ', 'unknown')) + T('). Hãy mở trang trực tiếp bằng Chrome, Safari hoặc Edge, không mở trong khung xem trước.', '). Open the page directly in Chrome, Safari or Edge, not in a preview frame.');
        const lg = Voice.log.slice(-4).map(x => T(`${x.n} ký tự: ${(x.ms / 1000).toFixed(1)} giây (${x.by})`, `${x.n} characters: ${(x.ms / 1000).toFixed(1)} s (${x.by})`)).join(' · ');
        if (lg) out.textContent += ' [' + lg + ']';
      } });
    };
    $('#unlockAll', m).onclick = () => { m.close(); parentGate(T(`Mở khoá tất cả ${N_STOPS} trạm? (Sao vàng vẫn phải tự học để nhận.)`, `Unlock all ${N_STOPS} stops? (Gold stars still have to be earned by learning.)`), () => { state.manual = N_STOPS - 1; save(); renderMap(); toast(T('Đã mở khoá tất cả trạm', 'All stops unlocked')); }); };
    $('#resetAll', m).onclick = () => { m.close(); parentGate(T('Xoá toàn bộ sao vàng và bắt đầu lại từ Cột cờ Lũng Cú?', 'Delete all gold stars and start again from Lũng Cú Flag Tower?'), () => { const nm = state.name; Object.assign(state, fresh(), { name: nm, seen: true }); save(); renderMap(); KP.centerOnCurrent(true); toast(T('Đã bắt đầu lại hành trình', 'The journey has restarted')); }); };
  }

  function showWelcome() {
    const m = modal(`<div class="welcome">${KP.img.mascot ? `<img src="${KP.img.mascot}" alt="Trâu Con vẫy tay chào">` : ''}
      <h2 style="margin:6px 0">${T('Chào các bạn! Mình là Trâu Con.', 'Hello! I am Trâu Con.')}</h2>
      <p>${T(`Cùng mình đi dọc dải đất hình chữ S qua ${N_STOPS} trạm – từ Cột cờ Lũng Cú ở địa đầu Tổ quốc tới Đất Mũi Cà Mau, ghé thăm cả quần đảo Hoàng Sa và Trường Sa. Mỗi trạm khám phá xong, các bạn nhận được một <b>ngôi sao vàng</b>!`, `Travel with me along the S-shaped country through ${N_STOPS} stops – from Lũng Cú Flag Tower at the northern tip to Cà Mau Cape, visiting the Hoàng Sa and Trường Sa archipelagos too. Each stop you explore earns you a <b>gold star</b>!`)}</p>
      <div class="field" style="text-align:left"><label for="wName">${T('Tên của bạn là gì? (không bắt buộc)', 'What is your name? (optional)')}</label><input id="wName" maxlength="40" placeholder="${T('Ví dụ: Bảo An', 'For example: Bảo An')}" value="${esc(state.name)}"></div>
      <button class="btn gold" id="wGo">${T('▶ Bắt đầu hành trình', '▶ Start the journey')}</button></div>`, { noX: true });
    $('#wGo', m).onclick = () => {
      state.name = $('#wName', m).value.trim(); state.seen = true; save(); m.close(); Snd.get();
      Voice.say(PH.welcome);
      KP.centerOnCurrent(true);
    };
  }

  /* ---------------- Khởi động ---------------- */
  /* ---------- Lưu ý về sử dụng tài liệu ---------- */
  const TERMS_MAIL = 'contact@cvcec.org';
  function showTerms() {
    modal(`<div class="terms${EN() ? ' en-truoc' : ''}"><h2>Lưu ý về sử dụng tài liệu · Terms of use</h2>
      <p>Các phim, tranh minh hoạ, bài học và bản ghi âm trên trang Khám phá Việt Nam được đăng tải để các bạn nhỏ học và xem trực tuyến, và có thể được dùng cho nghiên cứu về tiếng Việt như một ngoại ngữ. Các nhà nghiên cứu ngôn ngữ muốn tìm hiểu thêm xin liên hệ <a class="mail" href="mailto:${TERMS_MAIL}">${TERMS_MAIL}</a>.</p>
      <p>Trang hoàn toàn phi lợi nhuận. Tài liệu không được sử dụng vào mục đích thương mại, và không được sao chép, tải xuống hay chia sẻ lại dưới bất kỳ hình thức nào khi chưa có sự đồng ý bằng văn bản của CVCEC.</p>
      <h3 lang="en">English</h3>
      <p lang="en">The videos, illustrations, lessons and recordings on Khám phá Việt Nam are published for children to learn from and view online, and may be used for research on Vietnamese as a foreign language. Language researchers who would like more information may contact <a class="mail" href="mailto:${TERMS_MAIL}">${TERMS_MAIL}</a>.</p>
      <p lang="en">This site is entirely non-profit. The materials may not be used for any commercial purpose, and may not be copied, downloaded or shared in any form without written permission from CVCEC.</p>
      <p style="font-size:13px;color:var(--ink-2)">© CVCEC – Canada Vietnam Cultural &amp; Educational Council · Trường Tiếng Việt Của Em</p></div>`, { wide: true, focus: false });
  }
  KP.showTerms = showTerms;
  /* Chặn chuột phải / nhấn giữ, kéo thả ảnh và phim, phím Ctrl/Cmd+S và Ctrl/Cmd+P */
  function protectContent() {
    const field = el => el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]');
    const msg = () => toast('🔒 Trang chỉ để xem trực tuyến · Online viewing only', 2500);
    document.addEventListener('contextmenu', e => { if (!field(e.target)) e.preventDefault(); });
    document.addEventListener('dragstart', e => { if (e.target && e.target.closest && e.target.closest('img, video, svg, canvas')) e.preventDefault(); });
    document.addEventListener('keydown', e => {
      const k = (e.key || '').toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === 's' || k === 'p')) { e.preventDefault(); msg(); }
    }, true);
  }

  async function init() {
    protectContent();
    Voice.init();
    STOPS.forEach(st => [st.icon].concat(st.words.map(w => w.i)).forEach(ic => KP.iconImg(ic)));
    const [mascot, logo] = await Promise.all([resolveImg('mascot'), resolveImg('logo')]);
    KP.img.mascot = mascot; KP.img.logo = logo;
    KP.img.mascotLocal = mascot === ASSET.mascot[0];
    if (KP.img.mascotLocal) { KP._mascotImg = new Image(); KP._mascotImg.src = mascot; }
    $$('img[data-asset]').forEach(im => { const v = KP.img[im.dataset.asset]; if (v) { im.src = v; im.classList.remove('hidden'); } else im.remove(); });
    renderMap();
    capNhatCheDo();
    $('#mapScroll').addEventListener('click', onMapClick);
    $('#mapScroll').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.mk')) { e.preventDefault(); onMapClick(e); } });
    $('#zIn').onclick = () => applyZoom(mapZoom * 1.35);
    $('#zOut').onclick = () => applyZoom(mapZoom / 1.35);
    $('#zFit').onclick = () => applyZoom(Math.abs(mapZoom - fitZoom()) < .01 ? 1 : fitZoom());
    $('#zMe').onclick = () => KP.centerOnCurrent(true);
    $('#passBtn').onclick = showPassport;
    $('#badgeBtn').onclick = showBadges;
    $('#setBtn').onclick = showSettings;
    if ($('#termsBtn')) $('#termsBtn').onclick = showTerms;
    /* Song ngữ: vẽ lại khi đổi ngôn ngữ (bản đồ, lời chào, chặng, màn trạm đang mở) */
    if (KP.quetTinh) KP.quetTinh();
    if (KP.theoNgonNgu) KP.theoNgonNgu(() => {
      KP.quetTinh(); renderMap();
      if (SV && $('#stopView')) { veDauTram(); goStep(SV.cur); }
    });
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => applyZoom(mapZoom, true), 150); });
    const hm = location.hash.match(/^#tram-([\w-]+)/);
    const hi = hm ? STOPS.findIndex(s => s.id === hm[1]) : -1;
    if (hi >= 0) { if (isUnlocked(hi)) openStop(hi); else lockedInfo(hi); }
    // Bỏ hộp chào hỏi tên (16-11-2026): tên không cần thu thập. Tổng quan và Hướng dẫn ở Sổ tay hướng dẫn của cổng (30-11-2026)
    else if (!state.seen) { state.seen = true; save(); setTimeout(() => KP.centerOnCurrent(false, true), 50); }
    else setTimeout(() => KP.centerOnCurrent(false, true), 50);
  }
  KP.openStop = openStop;
  document.addEventListener('DOMContentLoaded', init);
})();
