'use strict';
// 01-preflight.cjs — Kiểm tra các công cụ cần thiết trước khi bắt đầu.
// Cần: git, gh (GitHub CLI), node. Đồng thời xem thử đã đăng nhập gh chưa.
// Trả về {ok, skipped, message}. KHÔNG in stacktrace; chỉ thông điệp tiếng Việt.

const { execFileSync } = require('child_process');
const log = require('../lib/log.cjs');

// Chạy lệnh lấy version; trả chuỗi version hoặc null nếu không có công cụ.
function tryVersion(cmd, args) {
  try {
    return String(execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).trim();
  } catch (_) {
    return null;
  }
}

// Hướng dẫn cài đặt thân thiện theo từng công cụ thiếu.
const INSTALL_HINT = {
  git: 'Cài Git: macOS chạy "xcode-select --install"; Windows tải tại https://git-scm.com.',
  gh: 'Cài GitHub CLI: macOS "brew install gh"; Windows "winget install GitHub.cli". Xem https://cli.github.com.',
  node: 'Cài Node.js bản LTS tại https://nodejs.org rồi mở lại cửa sổ dòng lệnh.',
};

async function run() {
  log.step('Bước 1/6: Kiểm tra công cụ trên máy của bạn...');
  const checks = [
    { name: 'git', ver: tryVersion('git', ['--version']) },
    { name: 'gh', ver: tryVersion('gh', ['--version']) },
    { name: 'node', ver: tryVersion('node', ['--version']) },
  ];

  const missing = [];
  for (const c of checks) {
    if (c.ver) log.ok(c.name + ': ' + c.ver.split('\n')[0]);
    else { log.error('Thiếu ' + c.name); missing.push(c.name); }
  }

  if (missing.length) {
    for (const m of missing) log.plain('• ' + INSTALL_HINT[m]);
    return {
      ok: false,
      skipped: false,
      message: 'Thiếu công cụ: ' + missing.join(', ') + '. Hãy cài rồi chạy lại.',
    };
  }

  // Xem trạng thái đăng nhập gh (không bắt buộc ở bước này — bước 3 sẽ xử lý).
  const authed = (() => {
    try {
      execFileSync('gh', ['auth', 'status'], { stdio: 'ignore' });
      return true;
    } catch (_) { return false; }
  })();
  log.plain(authed ? 'GitHub: đã đăng nhập sẵn.' : 'GitHub: chưa đăng nhập (sẽ làm ở bước 3).');

  return { ok: true, skipped: false, message: 'Mọi công cụ cần thiết đã sẵn sàng.' };
}

module.exports = { run };
