#!/usr/bin/env node
/* Phân giọng cho robot VieNeu (CVCEC 13-12-2026): ghi giong-ai/giong.tsv.
   Đi lại đúng các câu như KP.allSpeech (js/phrases.js), gắn vai cho từng nơi dùng câu:
   - Hải Đăng (lời Trâu Con): câu cố định của Trâu Con (KP.PH: chào, hướng dẫn, khen, động viên, lời nhắc ghép),
     lời kể của trạm (story – Trâu Con nói với các bạn), lời Trâu Con trong phim của trạm (VIDEO_FILES cues),
     lời giới thiệu/nhắc/kết của trò chơi (intro, prompt, doneMsg, rounds.say, meaningResult), câu hỏi '"X" nghĩa là gì?'.
   - Ngọc Huyền (bài): đường đi (travel), Ghi nhớ, thẻ từ và câu ví dụ, món ăn, Bạn có biết, câu đố và đáp án,
     lựa chọn, đồ vật, màu, câu xếp chữ, ca dao, "X nghĩa là Y.", số đếm, hướng, tên phố, giá tiền.
   rounds.say chỉ là chữ cần chọn (có trong options) → Ngọc Huyền. Câu vừa trong phim vừa là thẻ từ/Ghi nhớ → Ngọc Huyền.
   Câu dùng ở cả hai vai khác → Ngọc Huyền, ly_do "nghi-ngo". Câu tiếng Anh (cach en) không đọc bằng VieNeu (BO_CACH=en).
   Chạy: node tools/phan-giong.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const ctx = { window: {}, console, localStorage: { getItem: () => null },
  document: { documentElement: { setAttribute() { } }, addEventListener() { }, querySelectorAll: () => [] } };
ctx.window.window = ctx.window; vm.createContext(ctx);
for (const f of ['js/stops.js', 'js/video-manifest.js', 'js/phrases.js', 'js/song-ngu.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^﻿/, ''), ctx, { filename: f });
const W = ctx.window, KP = W.KP, PH = KP.PH;
const STOPS = W.STOPS || ctx.STOPS || [];
const VF = W.VIDEO_FILES || ctx.VIDEO_FILES || {};

const vai = new Map(); // khoá → { hd:Set nơi, nh:Set nơi }
const HD = 'hai-dang', NH = 'ngoc-huyen';
function add(t, giong, noi) {
  if (t == null) return;
  if (Array.isArray(t)) { t.forEach(x => add(x, giong, noi)); return; }
  t = String(t).trim();
  if (!t || !/[a-zà-ỹđ0-9]/i.test(t)) return;
  const k = KP.speechKey(t, 'vi');
  if (!vai.has(k)) vai.set(k, { [HD]: new Set(), [NH]: new Set() });
  vai.get(k)[giong].add(noi);
}
const PH_BAI = new Set(['num', 'dir', 'street', 'sells', 'price']);
Object.keys(PH).forEach(k => { const v = PH[k]; add(typeof v === 'object' && !Array.isArray(v) ? Object.values(v) : v, PH_BAI.has(k) ? NH : HD, 'PH.' + k); });
STOPS.forEach(s => {
  add(s.travel.text, NH, 'travel'); add(KP.splitSentences(s.story), HD, 'story');
  s.keys.forEach(k => add(k.vi, NH, 'keys'));
  const vf = VF[s.id];
  if (vf && vf.cues) vf.cues.forEach(c => add(c.say || c.sub, HD, 'phim'));
  s.words.forEach(x => { add(x.w, NH, 'words'); add(x.ex, NH, 'words.ex'); });
  add(s.food.title, NH, 'food'); add(s.food.text, NH, 'food'); add(s.fact, NH, 'fact');
  s.quiz.forEach(q => { add(q.q, NH, 'quiz'); add(q.o, NH, 'quiz.o'); add(q.why, NH, 'quiz.why'); });
  const g = s.game;
  add([g.intro, g.prompt, g.doneMsg], HD, 'game');
  (g.rounds || []).forEach(r => { add(r.say, (r.options || []).includes(r.say) ? NH : HD, 'rounds.say'); add(r.options, NH, 'rounds.options'); });
  (g.items || []).forEach(it => { add(it.t, NH, 'items'); add(it.w, NH, 'items'); add(it.note, NH, 'items.note'); if (it.price) add(KP.priceWords(it.price), NH, 'price'); });
  (g.pairs || []).forEach(p => { add(PH.street + ' ' + p.a, NH, 'pairs'); add(p.b, NH, 'pairs'); });
  (g.colors || []).forEach(c => add(c.w, NH, 'colors'));
  (g.sentences || []).forEach(sn => { add(sn, NH, 'sentences'); add(sn.join(' ') + '!', NH, 'sentences'); });
  if (g.verse) { add(g.verse, NH, 'verse'); add(g.verse.join(' '), NH, 'verse'); add(g.verse2, NH, 'verse'); }
  (g.meaning || []).forEach(m => { add('"' + m[0] + '" ' + PH.meaningQ, HD, 'meaning.hoi'); add(m[0] + ' ' + PH.meaningIs + ' ' + m[1] + '.', NH, 'meaning'); });
  if (g.meaningResult) add(g.meaningResult, HD, 'meaningResult');
  (g.bills || []).forEach(b => add(KP.priceWords(b), NH, 'price'));
});

const dong = fs.readFileSync(path.join(ROOT, 'giong-ai/can-doc.tsv'), 'utf8').split('\n').slice(1).filter(Boolean);
const ra = ['tep\tgiong\tly_do'], dem = { [HD]: 0, [NH]: 0, nghi: 0, khong: 0, en: 0 };
for (const l of dong) {
  const [tep, , , cach] = l.split('\t');
  if (cach === 'en') { dem.en++; continue; }
  const k = path.basename(tep, '.mp3'), v = vai.get(k);
  if (!v) { // câu cũ trang không còn dùng (giữ trong danh sách cho đủ tệp)
    const chu = l.split('\t')[1] || '', g = /(^|\s)mình\s|^(Giỏi quá|Tuyệt vời|Chính xác|Hay lắm)!$/.test(chu) ? HD : NH;
    ra.push(`${tep}\t${g}\tcâu cũ, trang không còn dùng`); dem.khong++; dem[g]++; continue;
  }
  const hd = [...v[HD]], nh = [...v[NH]];
  if (hd.length && nh.length && hd.every(x => x === 'phim')) { ra.push(`${tep}\t${NH}\tbài (${nh.join(',')}; cũng có trong phim)`); dem[NH]++; }
  else if (hd.length && nh.length) { ra.push(`${tep}\t${NH}\tnghi-ngo: Trâu Con (${hd.join(',')}) và bài (${nh.join(',')})`); dem.nghi++; dem[NH]++; }
  else if (hd.length) { ra.push(`${tep}\t${HD}\tlời Trâu Con (${hd.join(',')})`); dem[HD]++; }
  else { ra.push(`${tep}\t${NH}\tbài (${nh.join(',')})`); dem[NH]++; }
}
fs.writeFileSync(path.join(ROOT, 'giong-ai/giong.tsv'), ra.join('\n') + '\n');
console.log(`giong.tsv: Hải Đăng ${dem[HD]} · Ngọc Huyền ${dem[NH]} (nghi ngờ ${dem.nghi}, không tìm thấy ${dem.khong}) · tiếng Anh bỏ qua ${dem.en}`);
