#!/usr/bin/env node
/* Thêm các câu TIẾNG ANH mà trang đọc thành tiếng vào giong-ai/can-doc.tsv (cột cach = "en"),
   (từ 13-12-2026 robot VieNeu bỏ qua các câu này – BO_CACH=en – nên trang đọc bằng giọng máy; giữ danh sách để người thu sau này).
   Câu tiếng Anh = phần giải thích EN của mỗi trạm (story, food, fact, game), thẻ Ghi nhớ (keys.en),
   nghĩa thẻ từ (words.en), câu đố (quiz.en) và hai dòng hướng dẫn có loa (KP.PE.keysHint, cardsHint),
   lấy đúng như trang tạo khoá (KP.allSpeech, KP.speechKey trong js/phrases.js).
   Chạy: node tools/tao_can_doc_en.js        (chỉ thêm câu còn thiếu, không đổi dòng tiếng Việt)
         node tools/tao_can_doc_en.js --kiem (chỉ báo, không ghi) */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const TSV = path.join(ROOT, 'giong-ai/can-doc.tsv');
const ctx = { window: {}, console, localStorage: { getItem: () => null },
  document: { documentElement: { setAttribute() { } }, addEventListener() { }, querySelectorAll: () => [] } };
ctx.window.window = ctx.window; vm.createContext(ctx);
for (const f of ['js/stops.js', 'js/video-manifest.js', 'js/phrases.js', 'js/song-ngu.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^﻿/, ''), ctx, { filename: f });
// stops.js/video-manifest.js gán window.X; phrases.js, song-ngu.js dùng window.KP
const KP = ctx.window.KP;
ctx.window.STOPS = ctx.window.STOPS || ctx.STOPS;
const all = KP.allSpeech().filter(x => x.lang === 'en');
const dong = fs.readFileSync(TSV, 'utf8').split('\n');
const coSan = new Set(dong.slice(1).map(l => l.split('\t')[0]).filter(Boolean));
const them = all.filter(x => !coSan.has('audio/kore/' + x.key + '.mp3'))
  .map(x => ['audio/kore/' + x.key + '.mp3', x.t.replace(/\t/g, ' ').replace(/\n/g, '\\n'), x.g, 'en'].join('\t'));
console.log('Câu tiếng Anh trang đọc:', all.length, '· đã có trong can-doc.tsv:', all.length - them.length, '· thêm:', them.length);
if (!process.argv.includes('--kiem') && them.length) {
  let s = dong.join('\n'); if (!s.endsWith('\n')) s += '\n';
  fs.writeFileSync(TSV, s + them.join('\n') + '\n');
}
