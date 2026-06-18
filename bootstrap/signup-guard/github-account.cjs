'use strict';
// github-account.cjs — Hỏi người dùng "đã có tài khoản GitHub chưa".
// Nếu CHƯA: mở github.com/signup (KHÔNG tự điền/tự gửi form) và hướng dẫn từng bước.
// KHÔNG thu thập mật khẩu. Trả về {ok, skipped, message}.

const { spawnSync } = require('child_process');
const log = require('../lib/log.cjs');
const ui = require('../lib/ui.cjs');

// Mở một URL bằng trình duyệt mặc định theo từng hệ điều hành (KHÔNG tự điền gì).
function openBrowser(url) {
  const plt = process.platform;
  try {
    if (plt === 'darwin') spawnSync('open', [url], { stdio: 'ignore' });
    else if (plt === 'win32') spawnSync('cmd', ['/c', 'start', '', url], { stdio: 'ignore' });
    else spawnSync('xdg-open', [url], { stdio: 'ignore' });
    return true;
  } catch (_) { return false; }
}

async function run() {
  log.step('Kiểm tra tài khoản GitHub của bạn...');
  const has = await ui.confirm('Bạn đã có tài khoản GitHub chưa?', false);

  if (has) {
    log.ok('Tốt! Chúng ta sẽ dùng tài khoản sẵn có của bạn.');
    return { ok: true, skipped: true, message: 'Người dùng đã có tài khoản GitHub.' };
  }

  log.info('Không sao, tạo tài khoản rất nhanh và MIỄN PHÍ. Mình mở trang đăng ký giúp bạn.');
  const url = 'https://github.com/signup';
  if (!openBrowser(url)) {
    log.warn('Không tự mở được trình duyệt. Bạn hãy tự mở địa chỉ: ' + url);
  }

  log.plain('Hướng dẫn nhanh (bạn tự nhập, hệ thống KHÔNG tự điền giúp để bảo mật):');
  log.plain('1) Nhập email của bạn → bấm Continue.');
  log.plain('2) Tạo mật khẩu mạnh (dài, có chữ + số) → ghi nhớ kỹ.');
  log.plain('3) Đặt tên đăng nhập (username) → bấm Continue.');
  log.plain('4) Xác minh "không phải robot" và nhập mã GitHub gửi về email.');
  log.plain('5) Hoàn tất → bạn sẽ có tài khoản GitHub.');

  await ui.pause('Khi đã tạo xong tài khoản và đăng nhập được, nhấn Enter để tiếp tục...');
  log.ok('Tuyệt vời! Tiếp tục thiết lập bảo mật cho tài khoản.');
  return { ok: true, skipped: false, message: 'Đã hướng dẫn người dùng tạo tài khoản GitHub.' };
}

module.exports = { run };
