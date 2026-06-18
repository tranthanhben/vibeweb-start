'use strict';
// platform.cjs — Nhận diện hệ điều hành/shell và GHI PATH một cách idempotent.
// macOS: thêm vào ~/.zshrc và ~/.bash_profile (chỉ thêm 1 lần, nhờ marker).
// Windows: ghi vào registry HKCU\Environment (chỉ thêm 1 lần, kiểm tra trước).

const os = require('os');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const log = require('./log.cjs');

// Marker duy nhất để nhận biết block do funfun thêm, tránh ghi trùng.
const MARKER = '# >>> funfun PATH (đừng sửa dòng marker này) >>>';
const MARKER_END = '# <<< funfun PATH <<<';

// Trả về thông tin nền tảng: os ('mac'|'win'|'linux'), shell, home.
function detect() {
  const platform = process.platform;
  const osName = platform === 'darwin' ? 'mac' : platform === 'win32' ? 'win' : 'linux';
  const shell = process.env.SHELL || process.env.ComSpec || '';
  return { osName, shell, home: os.homedir(), platform };
}

// Ghi PATH cho macOS/Linux vào một file rc cụ thể, idempotent nhờ marker.
function appendUnixRc(rcPath, dir) {
  let content = '';
  try { content = fs.existsSync(rcPath) ? fs.readFileSync(rcPath, 'utf8') : ''; } catch (_) { content = ''; }
  if (content.includes(MARKER)) return false; // đã thêm rồi → bỏ qua
  const block = [
    '', MARKER,
    'export PATH="' + dir + ':$PATH"',
    MARKER_END, '',
  ].join('\n');
  try {
    fs.appendFileSync(rcPath, block, 'utf8');
    return true;
  } catch (_) {
    return false;
  }
}

// Ghi PATH cho Windows vào HKCU\Environment, idempotent (kiểm tra giá trị hiện có).
function appendWindowsPath(dir) {
  try {
    const current = execFileSync('reg', ['query', 'HKCU\\Environment', '/v', 'Path'], { encoding: 'utf8' });
    if (current.toLowerCase().includes(String(dir).toLowerCase())) return false; // đã có
    const match = current.match(/Path\s+REG[^\s]*\s+(.*)/i);
    const existing = match ? match[1].trim() : '';
    const next = existing ? existing + ';' + dir : dir;
    execFileSync('reg', ['add', 'HKCU\\Environment', '/v', 'Path', '/t', 'REG_EXPAND_SZ', '/d', next, '/f'], { stdio: 'ignore' });
    return true;
  } catch (_) {
    return false;
  }
}

// Hàm chính: thêm `dir` vào PATH cho người dùng, tuỳ nền tảng. Trả {changed, files}.
function ensurePath(dir) {
  const { osName, home } = detect();
  const touched = [];
  if (osName === 'win') {
    if (appendWindowsPath(dir)) touched.push('HKCU\\Environment');
  } else {
    const rcs = osName === 'mac'
      ? [path.join(home, '.zshrc'), path.join(home, '.bash_profile')]
      : [path.join(home, '.bashrc')];
    for (const rc of rcs) {
      if (appendUnixRc(rc, dir)) touched.push(rc);
    }
  }
  if (touched.length) {
    log.ok('Đã thêm đường dẫn vào hệ thống: ' + touched.join(', '));
    log.plain('Mở lại cửa sổ dòng lệnh để áp dụng (hoặc khởi động lại máy).');
  }
  return { changed: touched.length > 0, files: touched };
}

module.exports = { detect, ensurePath, MARKER };
