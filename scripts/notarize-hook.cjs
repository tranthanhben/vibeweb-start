#!/usr/bin/env node
// ============================================================================
// notarize-hook.cjs — afterSign hook cho electron-builder (macOS notarize)
// ----------------------------------------------------------------------------
// Mục đích: sau khi electron-builder ký app, gọi quy trình notarize THẬT bằng
//   cách uỷ quyền cho scripts/sign-mac.sh (codesign verify + notarytool + staple).
//
// AN TOÀN: hook tự NO-OP (không lỗi) nếu:
//   - không phải macOS, hoặc
//   - thiếu secrets Apple (APPLE_ID / APPLE_APP_SPECIFIC_PASSWORD / APPLE_TEAM_ID).
//   -> cho phép build local chưa có cert vẫn chạy trơn tru.
//
// TODO(cert): cung cấp 3 biến môi trường trên (từ CI secrets) để bật notarize.
// ============================================================================

'use strict';

const { execFileSync } = require('child_process');
const path = require('path');

// electron-builder gọi với context { appOutDir, electronPlatformName, ... }.
module.exports = async function notarizeHook(context) {
  const { electronPlatformName, appOutDir } = context;

  if (electronPlatformName !== 'darwin') {
    console.log('[notarize-hook] Bỏ qua: không phải macOS.');
    return;
  }

  const { APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID } = process.env;
  if (!APPLE_ID || !APPLE_APP_SPECIFIC_PASSWORD || !APPLE_TEAM_ID) {
    console.warn('[notarize-hook] Bỏ qua notarize: thiếu secrets Apple (TODO(cert)).');
    return;
  }

  // Tên app .app trong thư mục output.
  const appName = context.packager.appInfo.productFilename;
  const appPath = path.join(appOutDir, `${appName}.app`);
  const signScript = path.resolve(__dirname, 'sign-mac.sh');

  console.log(`[notarize-hook] Notarize: ${appPath}`);
  try {
    // sign-mac.sh đọc secrets từ env; mask không cần ở đây vì không in mật khẩu.
    execFileSync('bash', [signScript, appPath], { stdio: 'inherit' });
    console.log('[notarize-hook] Notarize hoàn tất.');
  } catch (err) {
    // Ném lỗi để CI dừng — KHÔNG nuốt lỗi notarize trong build phát hành.
    throw new Error(`[notarize-hook] Notarize thất bại: ${err.message}`);
  }
};
