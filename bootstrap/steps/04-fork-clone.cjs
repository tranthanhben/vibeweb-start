'use strict';
// 04-fork-clone.cjs — Fork repo-2 (PRIVATE) về tài khoản người dùng và clone về máy.
// Dùng `gh repo fork <repo2> --clone --remote`. Bỏ qua nếu đã clone sẵn.
// repo2 được THAM SỐ HOÁ qua state.config (không hardcode).
// Trả về {ok, skipped, message, cwd?}.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');
const log = require('../lib/log.cjs');

// Lấy "owner/name" → trả về tên repo (phần sau dấu /).
function repoName(slug) {
  const parts = String(slug || '').split('/');
  return parts[parts.length - 1] || '';
}

// Thư mục làm việc nơi sẽ clone: ~/funfun-workspace/<repo-name>.
function targetDir(slug) {
  return path.join(os.homedir(), 'funfun-workspace', repoName(slug));
}

// Kiểm tra một thư mục có phải repo git đã clone hay chưa.
function isGitRepo(dir) {
  try {
    return fs.existsSync(path.join(dir, '.git'));
  } catch (_) { return false; }
}

// Kiểm tra dạng slug "owner/name" hợp lệ (không phải URL, không khoảng trắng).
function looksLikeSlug(s) {
  return /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(String(s || '').trim());
}

async function run(state) {
  log.step('Bước 4/6: Tạo bản sao dự án về tài khoản của bạn...');
  const repo2 = state && state.config && state.config.repo2;
  if (!repo2) {
    return { ok: false, skipped: false, message: 'Chưa cấu hình địa chỉ dự án (repo2). Hãy đặt trong funfun.config.json hoặc biến môi trường FUNFUN_REPO2.' };
  }
  if (!looksLikeSlug(repo2)) {
    return { ok: false, skipped: false, message: 'Địa chỉ dự án (repo2) sai định dạng. Cần dạng "owner/ten-du-an", ví dụ "funfun-org/repo-2".' };
  }

  const dest = targetDir(repo2);
  if (isGitRepo(dest)) {
    log.ok('Dự án đã có sẵn trên máy: ' + dest);
    return { ok: true, skipped: true, message: 'Đã có bản sao dự án từ trước.', cwd: dest };
  }

  // Bảo đảm thư mục cha tồn tại.
  try { fs.mkdirSync(path.dirname(dest), { recursive: true }); } catch (_) {}

  log.info('Đang sao chép (fork) và tải dự án về: ' + dest);
  // gh repo fork tạo fork trên tài khoản người dùng, --clone tải về, --remote thêm upstream.
  // Sau `--` là cờ truyền cho git clone; <dest> là thư mục đích của git clone.
  const res = spawnSync('gh', ['repo', 'fork', repo2, '--clone', '--remote', '--', dest], { stdio: 'inherit' });

  if (res.status !== 0 || !isGitRepo(dest)) {
    return {
      ok: false,
      skipped: false,
      message: 'Không tải được dự án. Thường do bạn chưa được cấp quyền truy cập dự án riêng tư này — hãy báo người hỗ trợ (sàn) cấp quyền cho tài khoản GitHub của bạn rồi chạy lại.',
    };
  }

  // Xác nhận remote đã có để các bước sau hoạt động.
  try {
    const remotes = String(execFileSync('git', ['-C', dest, 'remote'], { encoding: 'utf8' }));
    log.plain('Các kết nối từ xa: ' + remotes.trim().split('\n').join(', '));
  } catch (_) {}

  log.ok('Đã tạo bản sao và tải dự án về máy.');
  return { ok: true, skipped: false, message: 'Đã fork & clone dự án thành công.', cwd: dest };
}

module.exports = { run };
