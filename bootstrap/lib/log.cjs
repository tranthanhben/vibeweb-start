'use strict';
// log.cjs — Ghi log ra màn hình + file, LUÔN che (mask) mọi bí mật nhạy cảm.
// Bất kỳ chuỗi nào trông giống token GitHub / private key sẽ bị thay bằng ***ĐÃ-ẨN***.

const fs = require('fs');
const os = require('os');
const path = require('path');

// Thư mục trạng thái của funfun nằm trong home của người dùng.
const FUNFUN_DIR = path.join(os.homedir(), '.funfun');
const LOG_FILE = path.join(FUNFUN_DIR, 'bootstrap.log');

// Các mẫu bí mật cần che: token gh (ghp_/ghs_/gho_/ghu_/ghr_), PAT mịn, khối private key.
// CHÚ Ý: chỉ che mẫu RẤT ĐẶC TRƯNG để tránh che nhầm SHA/hash/base64 thường trong log kỹ thuật.
const SECRET_PATTERNS = [
  /gh[pousr]_[A-Za-z0-9]{20,}/g,             // ghp_… ghs_… gho_… ghu_… ghr_…
  /github_pat_[A-Za-z0-9_]{20,}/g,           // PAT fine-grained
  /-----BEGIN[^-]*PRIVATE KEY-----[\s\S]*?-----END[^-]*PRIVATE KEY-----/g,
];

// Che mọi bí mật trong một chuỗi bất kỳ trước khi in/ghi.
function maskSecrets(input) {
  let text = String(input == null ? '' : input);
  for (const re of SECRET_PATTERNS) {
    text = text.replace(re, '***ĐÃ-ẨN***');
  }
  return text;
}

// Bảo đảm thư mục ~/.funfun tồn tại để ghi log.
function ensureDir() {
  try {
    if (!fs.existsSync(FUNFUN_DIR)) fs.mkdirSync(FUNFUN_DIR, { recursive: true });
  } catch (_) { /* không chặn luồng chính nếu không ghi được log */ }
}

// Ghi một dòng vào file log (đã che bí mật).
function writeFile(line) {
  try {
    ensureDir();
    fs.appendFileSync(LOG_FILE, line + os.EOL, 'utf8');
  } catch (_) { /* bỏ qua lỗi ghi file để không làm hỏng onboarding */ }
}

// In ra màn hình + ghi file, kèm nhãn cấp độ. Tất cả đều được che bí mật.
function emit(level, prefix, msg) {
  const safe = maskSecrets(msg);
  const stamp = new Date().toISOString();
  if (level === 'error') process.stderr.write(prefix + ' ' + safe + os.EOL);
  else process.stdout.write(prefix + ' ' + safe + os.EOL);
  writeFile('[' + stamp + '] ' + level.toUpperCase() + ' ' + safe);
}

// Các hàm log tiện dụng với biểu tượng thân thiện cho người không rành kỹ thuật.
const log = {
  maskSecrets,
  logFile: LOG_FILE,
  info: (m) => emit('info', 'ℹ️ ', m),
  ok: (m) => emit('info', '✅', m),
  warn: (m) => emit('warn', '⚠️ ', m),
  error: (m) => emit('error', '❌', m),
  step: (m) => emit('info', '👉', m),
  plain: (m) => emit('info', '  ', m),
};

module.exports = log;
