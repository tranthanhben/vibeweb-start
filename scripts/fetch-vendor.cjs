#!/usr/bin/env node
// ============================================================================
// fetch-vendor.cjs — Tải portable git / gh / node vào installer/vendor/
// ----------------------------------------------------------------------------
// Mục đích: chuẩn bị các binary "đi kèm" để người dùng KHÔNG cần cài sẵn git/gh.
//   Chạy THẬT (không mock): tải file theo OS/arch + verify SHA-256.
//   (Việc giải nén archive do bước đóng gói electron-builder/afterPack xử lý
//    sau — script này chỉ lo tải & xác thực checksum, KHÔNG tự giải nén.)
//
// Nguyên tắc:
//   - KHÔNG commit binary vào repo (vendor/ nằm trong .gitignore).
//   - Idempotent: nếu file đã tải & checksum khớp -> bỏ qua.
//   - Bảng URL/checksum để TRỐNG (TODO) -> điền sau khi chốt phiên bản vendor.
//   - Mọi thông điệp cho người vận hành bằng tiếng Việt.
//
// Dùng: node scripts/fetch-vendor.cjs            (tự dò OS/arch hiện tại)
//       node scripts/fetch-vendor.cjs --os win --arch x64
// ============================================================================

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

// Thư mục đích: installer/vendor/<os>-<arch>/
const VENDOR_ROOT = path.resolve(__dirname, '..', 'installer', 'vendor');

// ----------------------------------------------------------------------------
// BẢNG VENDOR — TODO(cert/vendor): điền url + sha256 sau khi chốt phiên bản.
// Mỗi mục: { url, sha256, file } ; file = tên lưu trong vendor/<os>-<arch>/.
// Để chuỗi rỗng "" nghĩa là CHƯA cấu hình -> script sẽ cảnh báo & bỏ qua mục đó.
// ----------------------------------------------------------------------------
const VENDORS = {
  'darwin-arm64': {
    git: { url: '', sha256: '', file: 'git-portable.tar.gz' },     // TODO: portable git macOS arm64
    gh: { url: '', sha256: '', file: 'gh.tar.gz' },                // TODO: gh CLI macOS arm64
    node: { url: '', sha256: '', file: 'node.tar.gz' },            // TODO: node >=22.12 macOS arm64
  },
  'darwin-x64': {
    git: { url: '', sha256: '', file: 'git-portable.tar.gz' },     // TODO
    gh: { url: '', sha256: '', file: 'gh.tar.gz' },                // TODO
    node: { url: '', sha256: '', file: 'node.tar.gz' },            // TODO
  },
  'win32-x64': {
    git: { url: '', sha256: '', file: 'git-portable.7z.exe' },     // TODO: MinGit/PortableGit
    gh: { url: '', sha256: '', file: 'gh.zip' },                   // TODO: gh CLI windows
    node: { url: '', sha256: '', file: 'node.zip' },               // TODO: node >=22.12 windows
  },
};

// Phân giải OS/arch từ tham số dòng lệnh hoặc môi trường hiện tại.
function resolveTarget(argv) {
  const get = (flag) => {
    const i = argv.indexOf(flag);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : null;
  };
  const osName = get('--os') || os.platform(); // darwin | win32
  const arch = get('--arch') || os.arch();     // arm64 | x64
  return `${osName}-${arch}`;
}

// Tải 1 URL về đích, có theo redirect (gh/git thường redirect qua CDN).
function download(url, dest, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    if (redirectsLeft < 0) return reject(new Error('Quá nhiều redirect'));
    const file = fs.createWriteStream(dest);
    https
      .get(url, (res) => {
        // Theo redirect 3xx.
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          file.close();
          fs.rmSync(dest, { force: true });
          return resolve(download(res.headers.location, dest, redirectsLeft - 1));
        }
        if (res.statusCode !== 200) {
          file.close();
          fs.rmSync(dest, { force: true });
          return reject(new Error(`HTTP ${res.statusCode} khi tải ${url}`));
        }
        res.pipe(file);
        file.on('finish', () => file.close(() => resolve()));
      })
      .on('error', (err) => {
        file.close();
        fs.rmSync(dest, { force: true });
        reject(err);
      });
  });
}

// Tính SHA-256 của file (dạng hex chữ thường).
function sha256OfFile(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

// Xử lý 1 vendor (git|gh|node): tải nếu thiếu, verify checksum.
async function fetchOne(name, spec, outDir) {
  if (!spec.url || !spec.sha256) {
    console.warn(`  [BỎ QUA] ${name}: chưa cấu hình url/sha256 (TODO trong bảng VENDORS).`);
    return;
  }
  const dest = path.join(outDir, spec.file);

  // Idempotent: nếu đã có & checksum khớp thì không tải lại.
  if (fs.existsSync(dest)) {
    const existing = await sha256OfFile(dest);
    if (existing === spec.sha256.toLowerCase()) {
      console.log(`  [OK] ${name}: đã có, checksum khớp -> bỏ qua.`);
      return;
    }
    console.log(`  [LÀM LẠI] ${name}: checksum không khớp, tải lại.`);
    fs.rmSync(dest, { force: true });
  }

  console.log(`  [TẢI] ${name}: ${spec.url}`);
  await download(spec.url, dest);

  const got = await sha256OfFile(dest);
  if (got !== spec.sha256.toLowerCase()) {
    fs.rmSync(dest, { force: true });
    throw new Error(`${name}: checksum SAI. Mong ${spec.sha256}, nhận ${got}.`);
  }
  console.log(`  [XONG] ${name}: checksum hợp lệ.`);
}

async function main() {
  const target = resolveTarget(process.argv.slice(2));
  const table = VENDORS[target];
  if (!table) {
    console.error(`Không hỗ trợ nền tảng "${target}". Hỗ trợ: ${Object.keys(VENDORS).join(', ')}`);
    process.exit(1);
  }

  const outDir = path.join(VENDOR_ROOT, target);
  fs.mkdirSync(outDir, { recursive: true });
  console.log(`Tải vendor cho nền tảng: ${target}`);
  console.log(`Thư mục đích: ${outDir}`);

  let configured = 0;
  for (const [name, spec] of Object.entries(table)) {
    await fetchOne(name, spec, outDir);
    if (spec.url && spec.sha256) configured += 1;
  }

  if (configured === 0) {
    console.warn('\nCHƯA có vendor nào được cấu hình. Hãy điền bảng VENDORS (TODO) rồi chạy lại.');
  } else {
    console.log(`\nHoàn tất: ${configured}/${Object.keys(table).length} vendor đã sẵn sàng.`);
  }
}

main().catch((err) => {
  console.error('LỖI tải vendor:', err.message);
  process.exit(1);
});
