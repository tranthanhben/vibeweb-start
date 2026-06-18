'use strict';
// 06-tag-genesis.cjs — Đánh dấu "điểm khởi đầu" (genesis) cho hành trình học của người dùng.
// Tạo tag genesis tại genesisRef (mặc định HEAD) nếu CHƯA có, rồi đẩy (push) lên fork.
// Idempotent: nếu tag đã tồn tại → bỏ qua. Trả về {ok, skipped, message}.

const fs = require('fs');
const { execFileSync, spawnSync } = require('child_process');
const log = require('../lib/log.cjs');

// Tên tag genesis cố định cho toàn bộ kit.
const GENESIS_TAG = 'funfun-genesis';

// Kiểm tra tag đã tồn tại CỤC BỘ trong repo tại `cwd` chưa.
function tagExistsLocal(cwd, tag) {
  try {
    const out = String(execFileSync('git', ['-C', cwd, 'tag', '--list', tag], { encoding: 'utf8' })).trim();
    return out === tag;
  } catch (_) { return false; }
}

// Kiểm tra tag đã có TRÊN remote `origin` chưa (tránh push thừa, nhưng vẫn push nếu thiếu).
function tagOnOrigin(cwd, tag) {
  try {
    const out = String(execFileSync('git', ['-C', cwd, 'ls-remote', '--tags', 'origin', tag], { encoding: 'utf8' })).trim();
    return out.length > 0;
  } catch (_) { return false; }
}

async function run(state) {
  log.step('Bước 6/6: Đánh dấu điểm khởi đầu cho hành trình của bạn...');
  const cwd = state && state.cwd;
  const ref = (state && state.config && state.config.genesisRef) || 'HEAD';

  if (!cwd || !fs.existsSync(cwd)) {
    return { ok: false, skipped: false, message: 'Chưa tìm thấy thư mục dự án. Hãy chạy lại bước tải dự án (bước 4).' };
  }

  // Tạo tag cục bộ nếu chưa có (idempotent).
  let created = false;
  if (!tagExistsLocal(cwd, GENESIS_TAG)) {
    const tagRes = spawnSync('git', ['-C', cwd, 'tag', '-a', GENESIS_TAG, ref, '-m', 'funfun: điểm khởi đầu hành trình học'], { stdio: 'ignore' });
    if (tagRes.status !== 0) {
      return { ok: false, skipped: false, message: 'Không tạo được dấu điểm khởi đầu. Hãy thử chạy lại.' };
    }
    created = true;
    log.ok('Đã tạo dấu điểm khởi đầu (' + GENESIS_TAG + ').');
  } else {
    log.plain('Dấu điểm khởi đầu đã có sẵn trên máy.');
  }

  // Nếu remote đã có tag rồi thì coi như hoàn tất (idempotent, không push lại).
  if (tagOnOrigin(cwd, GENESIS_TAG)) {
    log.ok('Điểm khởi đầu đã được lưu lên kho của bạn từ trước.');
    return { ok: true, skipped: !created, message: 'Tag genesis đã sẵn sàng trên kho của bạn.' };
  }

  // Đẩy tag lên fork của người dùng (remote "origin"). Lỗi mạng → chặn để chạy lại đẩy tiếp.
  log.info('Đang lưu dấu điểm khởi đầu lên kho của bạn...');
  const pushRes = spawnSync('git', ['-C', cwd, 'push', 'origin', GENESIS_TAG], { stdio: 'inherit' });
  if (pushRes.status !== 0) {
    return {
      ok: false,
      skipped: false,
      message: 'Đã tạo dấu điểm khởi đầu nhưng chưa lưu lên mạng được. Kiểm tra kết nối rồi chạy lại; dữ liệu trên máy vẫn an toàn.',
    };
  }

  log.ok('Đã lưu dấu điểm khởi đầu lên kho của bạn.');
  return { ok: true, skipped: false, message: 'Đã tạo và đẩy tag genesis thành công.' };
}

module.exports = { run };
