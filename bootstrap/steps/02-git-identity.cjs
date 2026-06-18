'use strict';
// 02-git-identity.cjs — Đặt tên & email cho Git nếu chưa có (idempotent).
// Nếu đã có sẵn → bỏ qua. Nếu trống → hỏi người dùng bằng tiếng Việt rồi lưu.
// Trả về {ok, skipped, message}.

const { execFileSync } = require('child_process');
const log = require('../lib/log.cjs');
const ui = require('../lib/ui.cjs');

// Đọc một khoá cấu hình git toàn cục; trả chuỗi hoặc '' nếu chưa đặt.
function getConfig(key) {
  try {
    return String(execFileSync('git', ['config', '--global', key], { encoding: 'utf8' })).trim();
  } catch (_) {
    return '';
  }
}

// Ghi một khoá cấu hình git toàn cục.
function setConfig(key, value) {
  execFileSync('git', ['config', '--global', key, value], { stdio: 'ignore' });
}

// Kiểm tra email hợp lệ ở mức tối thiểu (có @ và dấu chấm sau đó).
function looksLikeEmail(s) {
  return /.+@.+\..+/.test(s);
}

async function run() {
  log.step('Bước 2/6: Thiết lập danh tính Git (tên & email)...');
  const curName = getConfig('user.name');
  const curEmail = getConfig('user.email');

  if (curName && curEmail) {
    log.ok('Đã có sẵn: ' + curName + ' <' + curEmail + '>');
    return { ok: true, skipped: true, message: 'Danh tính Git đã được thiết lập từ trước.' };
  }

  let name = curName;
  if (!name) {
    while (!name) {
      name = await ui.ask('Nhập TÊN hiển thị của bạn (vd: Nguyen Van A):');
      if (!name) log.warn('Tên không được để trống.');
    }
    setConfig('user.name', name);
  }

  let email = curEmail;
  if (!email) {
    while (!looksLikeEmail(email)) {
      email = await ui.ask('Nhập EMAIL của bạn (nên trùng email tài khoản GitHub):');
      if (!looksLikeEmail(email)) log.warn('Email chưa hợp lệ, vui lòng nhập lại.');
    }
    setConfig('user.email', email);
  }

  log.ok('Đã lưu danh tính Git: ' + name + ' <' + email + '>');
  return { ok: true, skipped: false, message: 'Đã thiết lập danh tính Git thành công.' };
}

module.exports = { run };
