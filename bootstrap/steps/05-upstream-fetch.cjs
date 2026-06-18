'use strict';
// 05-upstream-fetch.cjs — Bảo đảm có remote "upstream" trỏ về repo gốc (repo2)
// và tải toàn bộ nhánh + tag (git fetch --tags). Idempotent.
// (gh repo fork --remote có thể đã thêm upstream; ở đây kiểm tra để KHÔNG add trùng.)
// Trả về {ok, skipped, message}.

const fs = require('fs');
const { execFileSync, spawnSync } = require('child_process');
const log = require('../lib/log.cjs');

// Liệt kê tên các remote hiện có trong repo tại `cwd`.
function listRemotes(cwd) {
  try {
    return String(execFileSync('git', ['-C', cwd, 'remote'], { encoding: 'utf8' }))
      .split('\n').map((s) => s.trim()).filter(Boolean);
  } catch (_) { return []; }
}

async function run(state) {
  log.step('Bước 5/6: Kết nối tới dự án gốc và tải bản cập nhật mới nhất...');
  const cwd = state && state.cwd;
  const repo2 = state && state.config && state.config.repo2;

  if (!cwd || !fs.existsSync(cwd)) {
    return { ok: false, skipped: false, message: 'Chưa tìm thấy thư mục dự án. Hãy chạy lại bước tải dự án (bước 4).' };
  }
  if (!repo2) {
    return { ok: false, skipped: false, message: 'Chưa cấu hình địa chỉ dự án (repo2).' };
  }

  const remotes = listRemotes(cwd);
  let added = false;
  if (!remotes.includes('upstream')) {
    // Dùng URL HTTPS để tận dụng xác thực qua gh (không cần SSH/token).
    const url = 'https://github.com/' + repo2 + '.git';
    const res = spawnSync('git', ['-C', cwd, 'remote', 'add', 'upstream', url], { stdio: 'ignore' });
    if (res.status !== 0) {
      return { ok: false, skipped: false, message: 'Không thêm được kết nối tới dự án gốc. Hãy thử chạy lại.' };
    }
    added = true;
    log.ok('Đã thêm kết nối "upstream" tới dự án gốc.');
  } else {
    log.plain('Kết nối "upstream" đã tồn tại.');
  }

  log.info('Đang tải các nhánh và phiên bản (tags) mới nhất...');
  const fetch = spawnSync('git', ['-C', cwd, 'fetch', 'upstream', '--tags'], { stdio: 'inherit' });
  if (fetch.status !== 0) {
    return { ok: false, skipped: false, message: 'Không tải được bản cập nhật từ dự án gốc. Kiểm tra mạng/quyền truy cập rồi chạy lại.' };
  }

  log.ok('Đã tải xong bản cập nhật và các phiên bản đánh dấu.');
  return {
    ok: true,
    skipped: !added,
    message: added ? 'Đã kết nối upstream và tải cập nhật.' : 'Upstream đã sẵn có; đã làm mới cập nhật.',
  };
}

module.exports = { run };
