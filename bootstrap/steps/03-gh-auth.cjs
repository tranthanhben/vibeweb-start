'use strict';
// 03-gh-auth.cjs — CỔNG đăng nhập GitHub. TUYỆT ĐỐI không dùng SSH key / PAT.
// Nếu chưa đăng nhập: hướng dẫn → chạy `gh auth login --web --clipboard`,
// chờ (poll) tới khi `gh auth status` báo thành công → rồi `gh auth setup-git`.
// Trả về {ok, skipped, message}.

const { spawnSync, execFileSync } = require('child_process');
const log = require('../lib/log.cjs');
const ui = require('../lib/ui.cjs');

// Kiểm tra hiện đã đăng nhập gh hay chưa.
function isAuthed() {
  try {
    execFileSync('gh', ['auth', 'status'], { stdio: 'ignore' });
    return true;
  } catch (_) {
    return false;
  }
}

// Bật setup-git để Git dùng gh làm cầu nối xác thực HTTPS (không cần token thủ công).
function setupGit() {
  try {
    execFileSync('gh', ['auth', 'setup-git'], { stdio: 'ignore' });
    return true;
  } catch (_) {
    return false;
  }
}

// Ngủ đồng bộ `ms` mili-giây mà KHÔNG chiếm CPU và KHÔNG spawn process.
// Atomics.wait trên SharedArrayBuffer là cách ngủ đồng bộ chuẩn của Node.
function sleepSync(ms) {
  const sab = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(sab, 0, 0, ms);
}

// Chờ tối đa `timeoutMs`, cứ mỗi `everyMs` lại kiểm tra trạng thái đăng nhập.
function waitAuthed(timeoutMs, everyMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (isAuthed()) return true;
    sleepSync(everyMs);
  }
  return isAuthed(); // kiểm tra lần chót để tránh báo thất bại oan đúng nhịp hết giờ
}

async function run() {
  log.step('Bước 3/6: Đăng nhập GitHub (an toàn, qua trình duyệt)...');

  if (isAuthed()) {
    setupGit();
    log.ok('Bạn đã đăng nhập GitHub từ trước.');
    return { ok: true, skipped: true, message: 'GitHub đã được đăng nhập sẵn.' };
  }

  log.plain('Cách đăng nhập an toàn — KHÔNG cần nhập mật khẩu hay mã token thủ công:');
  log.plain('1) Lệnh sẽ hiện một MÃ ngắn và TỰ ĐỘNG sao chép vào clipboard.');
  log.plain('2) Trình duyệt mở github.com/login/device → bạn DÁN mã đó vào.');
  log.plain('3) Bấm "Authorize" để cho phép. Xong là quay lại đây.');
  await ui.pause('Sẵn sàng chưa? Nhấn Enter để mở trình duyệt đăng nhập...');

  // Chạy gh auth login tương tác (stdio inherit để người dùng thấy mã & thao tác).
  const res = spawnSync('gh', ['auth', 'login', '--web', '--clipboard', '--git-protocol', 'https'], { stdio: 'inherit' });
  if (res.error) {
    return { ok: false, skipped: false, message: 'Không mở được trình đăng nhập GitHub. Hãy kiểm tra GitHub CLI (gh) đã cài đúng chưa.' };
  }

  log.info('Đang chờ xác nhận đăng nhập từ GitHub...');
  if (!waitAuthed(180000, 3000)) {
    return { ok: false, skipped: false, message: 'Chưa thấy đăng nhập thành công sau 3 phút. Hãy chạy lại và hoàn tất bước cho phép (Authorize) trên trình duyệt.' };
  }

  if (!setupGit()) {
    return { ok: false, skipped: false, message: 'Đăng nhập xong nhưng chưa kết nối được Git với GitHub. Thử chạy lại lệnh cài đặt.' };
  }

  log.ok('Đăng nhập GitHub thành công và đã kết nối với Git.');
  return { ok: true, skipped: false, message: 'Đã đăng nhập GitHub an toàn.' };
}

module.exports = { run };
