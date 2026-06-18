'use strict';
// bootstrap.cjs — Bộ điều phối (orchestrator) chạy tuần tự toàn bộ quá trình onboarding.
// Thứ tự: 2 cổng bảo vệ tài khoản (signup-guard) → 6 bước cài đặt (01..06).
// Lưu trạng thái vào ~/.funfun/bootstrap-state.json để IDEMPOTENT và RESUME được.
// Mỗi bước trả {ok, skipped, message}. Mọi lỗi hiển thị tiếng Việt, KHÔNG stacktrace trần.

const fs = require('fs');
const os = require('os');
const path = require('path');
const log = require('./lib/log.cjs');

const FUNFUN_DIR = path.join(os.homedir(), '.funfun');
const STATE_FILE = path.join(FUNFUN_DIR, 'bootstrap-state.json');

// Danh sách bước theo thứ tự; mỗi bước có id (để lưu trạng thái) và module thực thi.
const PIPELINE = [
  { id: 'guard-github-account', mod: './signup-guard/github-account.cjs', label: 'Tài khoản GitHub' },
  { id: 'guard-2fa-recovery', mod: './signup-guard/twofa-recovery-gate.cjs', label: 'Bảo mật 2 lớp' },
  { id: '01-preflight', mod: './steps/01-preflight.cjs', label: 'Kiểm tra công cụ' },
  { id: '02-git-identity', mod: './steps/02-git-identity.cjs', label: 'Danh tính Git' },
  { id: '03-gh-auth', mod: './steps/03-gh-auth.cjs', label: 'Đăng nhập GitHub' },
  { id: '04-fork-clone', mod: './steps/04-fork-clone.cjs', label: 'Tải dự án về máy' },
  { id: '05-upstream-fetch', mod: './steps/05-upstream-fetch.cjs', label: 'Kết nối dự án gốc' },
  { id: '06-tag-genesis', mod: './steps/06-tag-genesis.cjs', label: 'Đánh dấu khởi đầu' },
];

// Bảo đảm thư mục ~/.funfun tồn tại.
function ensureDir() {
  if (!fs.existsSync(FUNFUN_DIR)) fs.mkdirSync(FUNFUN_DIR, { recursive: true });
}

// Đọc trạng thái đã lưu (hoặc trả về khung mặc định nếu chưa có).
function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch (_) { log.warn('Tệp trạng thái cũ bị lỗi, sẽ tạo mới.'); }
  return { version: 1, done: {}, cwd: null, config: null };
}

// Ghi trạng thái xuống đĩa (an toàn, có che bí mật nhờ JSON không chứa token).
function saveState(state) {
  try {
    ensureDir();
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch (_) { log.warn('Không lưu được trạng thái; lần sau có thể phải làm lại từ đầu.'); }
}

// Nạp cấu hình: ưu tiên biến môi trường, sau đó tới funfun.config.json ở GỐC repo-1.
function loadConfig() {
  const cfg = {
    repo2: process.env.FUNFUN_REPO2 || '',
    genesisRef: process.env.FUNFUN_GENESIS_REF || 'HEAD',
  };
  const file = path.join(__dirname, '..', 'funfun.config.json');
  try {
    if (fs.existsSync(file)) {
      const j = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!cfg.repo2 && j.repo2) cfg.repo2 = j.repo2;
      if (j.genesisRef && !process.env.FUNFUN_GENESIS_REF) cfg.genesisRef = j.genesisRef;
    }
  } catch (_) { log.warn('Không đọc được funfun.config.json (sai định dạng?). Dùng biến môi trường nếu có.'); }
  return cfg;
}

// Chạy một bước an toàn: bắt mọi lỗi, không để lộ stacktrace cho người dùng cuối.
async function runStep(step, state) {
  let mod;
  try {
    mod = require(step.mod);
  } catch (e) {
    log.error('Không nạp được phần "' + step.label + '". Hãy báo người hỗ trợ (sàn).');
    log.info('Chi tiết kỹ thuật đã ghi vào nhật ký: ' + log.logFile);
    log.maskSecrets(String((e && e.stack) || e)); // chỉ ghi log (đã che), không in ra
    return { ok: false, skipped: false, message: 'Lỗi nội bộ khi nạp bước.' };
  }
  try {
    return await mod.run(state);
  } catch (e) {
    log.error('Có trục trặc ở phần "' + step.label + '". Bạn có thể chạy lại để thử tiếp.');
    log.info('Chi tiết kỹ thuật đã ghi vào nhật ký: ' + log.logFile);
    log.maskSecrets(String((e && e.stack) || e));
    return { ok: false, skipped: false, message: 'Đã xảy ra lỗi ngoài dự kiến ở bước này.' };
  }
}

// Vòng đời chính.
async function main() {
  ensureDir();
  log.info('===== FUNFUN — Trợ lý cài đặt thân thiện =====');
  log.plain('Mình sẽ dẫn bạn qua từng bước. Cứ làm theo hướng dẫn nhé!');

  const state = loadState();
  state.config = loadConfig();
  saveState(state);

  for (const step of PIPELINE) {
    // Bỏ qua bước đã hoàn tất trước đó (resume) — trừ khi muốn buộc chạy lại.
    if (state.done[step.id]) {
      log.plain('• Đã hoàn tất trước đó: ' + step.label + ' (bỏ qua).');
      continue;
    }

    const result = await runStep(step, state);
    const tag = result.skipped ? '⏭️  (bỏ qua)' : (result.ok ? '✅' : '❌');
    log.plain(tag + ' ' + step.label + ' — ' + (result.message || ''));

    if (!result.ok) {
      log.warn('Dừng tại đây. Khắc phục theo gợi ý trên rồi chạy lại — mình sẽ tiếp tục đúng chỗ đang dở.');
      saveState(state);
      process.exitCode = 1;
      return;
    }

    // Lưu cwd (thư mục dự án) để các bước sau dùng tiếp.
    if (result.cwd) state.cwd = result.cwd;
    state.done[step.id] = { at: new Date().toISOString(), skipped: !!result.skipped };
    saveState(state);
  }

  log.ok('🎉 Hoàn tất! Mọi thứ đã sẵn sàng để bạn bắt đầu hành trình vibe-coding.');
  log.plain('Thư mục dự án của bạn: ' + (state.cwd || '(xem ở bước tải dự án)'));
}

// Điểm vào: bắt mọi lỗi cấp cao nhất để không bao giờ lộ stacktrace trần.
main().catch((e) => {
  log.error('Gặp sự cố không mong muốn. Hãy chạy lại hoặc liên hệ người hỗ trợ (sàn).');
  log.maskSecrets(String((e && e.stack) || e));
  process.exitCode = 1;
});
