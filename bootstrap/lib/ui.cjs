'use strict';
// ui.cjs — Tương tác với người dùng bằng TIẾNG VIỆT qua readline.
// Cung cấp: hỏi tự do, hỏi Có/Không, và "gate" (cổng xác nhận) buộc gõ đúng từ khoá.

const readline = require('readline');
const log = require('./log.cjs');

// Tạo một giao diện readline dùng một lần rồi đóng (an toàn kể cả khi fn ném lỗi đồng bộ).
function withRl(fn) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return Promise.resolve()
    .then(() => fn(rl))
    .finally(() => rl.close());
}

// Hỏi một câu, trả về chuỗi người dùng nhập (đã trim).
function ask(question) {
  return withRl((rl) => new Promise((resolve) => {
    rl.question(question + ' ', (answer) => resolve(String(answer || '').trim()));
  }));
}

// Hỏi Có/Không. Mặc định trả về true nếu người dùng gõ c/co/có/y/yes.
async function confirm(question, defaultYes) {
  const hint = defaultYes ? '[Có/không]' : '[có/Không]';
  const raw = (await ask(question + ' ' + hint)).toLowerCase();
  if (raw === '') return !!defaultYes;
  return ['c', 'co', 'có', 'y', 'yes', 'ok', 'đồng ý', 'dong y'].includes(raw);
}

// GATE: cổng xác nhận an toàn. Người dùng phải gõ ĐÚNG chuỗi `keyword`
// (không phân biệt hoa thường) thì mới được đi tiếp. Lặp tối đa `maxTry` lần.
async function gate(message, keyword, maxTry) {
  const limit = maxTry || 3;
  log.warn(message);
  for (let i = 1; i <= limit; i++) {
    const raw = (await ask('Gõ chính xác "' + keyword + '" để xác nhận (lần ' + i + '/' + limit + '):')).toLowerCase();
    if (raw === String(keyword).toLowerCase()) {
      log.ok('Đã xác nhận. Tiếp tục.');
      return true;
    }
    log.warn('Chưa đúng. Vui lòng gõ đúng từ khoá để chắc chắn bạn đã đọc kỹ.');
  }
  return false;
}

// Tạm dừng, chờ người dùng nhấn Enter (dùng sau khi hiển thị hướng dẫn thủ công).
async function pause(message) {
  await ask((message || 'Khi nào xong, nhấn Enter để tiếp tục...'));
}

module.exports = { ask, confirm, gate, pause };
