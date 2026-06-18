#!/usr/bin/env bash
# ============================================================================
# sign-mac.sh — Ký + notarize + staple app macOS (SCAFFOLD chạy có điều kiện)
# ----------------------------------------------------------------------------
# Mục đích: thực hiện 3 bước chuẩn của Apple cho 1 app/.pkg:
#   1) codesign --deep --options runtime  (ký với hardened runtime)
#   2) xcrun notarytool submit --wait     (gửi Apple kiểm duyệt)
#   3) xcrun stapler staple               (đóng dấu ticket vào app)
#
# YÊU CẦU THẬT (TODO(cert)):
#   - Apple Developer ID Application certificate đã nạp vào keychain.
#   - Secrets qua biến môi trường:
#       DEVELOPER_ID  = "Developer ID Application: Cremi AI (TEAMID)"
#       APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID
#   - Chạy trên macOS có Xcode command line tools (xcrun).
#
# Dùng: bash scripts/sign-mac.sh /đường/dẫn/FunFun.app
# Ghi chú: chạy notarize THẬT cần >= 48h trước ngày phát hành công khai.
# ============================================================================

set -euo pipefail

TARGET="${1:-}"
if [[ -z "$TARGET" ]]; then
  echo "Cách dùng: bash scripts/sign-mac.sh <đường-dẫn-app-hoặc-pkg>" >&2
  exit 1
fi

# --- Kiểm tra secrets; nếu thiếu thì thoát sạch (scaffold không chặn build local).
: "${DEVELOPER_ID:?TODO(cert): set DEVELOPER_ID (Developer ID Application: ...)}"
: "${APPLE_ID:?TODO(cert): set APPLE_ID (email Apple Developer)}"
: "${APPLE_APP_SPECIFIC_PASSWORD:?TODO(cert): set APPLE_APP_SPECIFIC_PASSWORD}"
: "${APPLE_TEAM_ID:?TODO(cert): set APPLE_TEAM_ID}"

ENTITLEMENTS="$(cd "$(dirname "$0")/.." && pwd)/installer/build/entitlements.mac.plist"

echo "==> [1/3] codesign (hardened runtime) cho: $TARGET"
# --deep ký mọi binary lồng bên trong; --options runtime bật hardened runtime.
codesign --force --deep --timestamp \
  --options runtime \
  --entitlements "$ENTITLEMENTS" \
  --sign "$DEVELOPER_ID" \
  "$TARGET"

echo "==> Kiểm tra chữ ký"
codesign --verify --deep --strict --verbose=2 "$TARGET"

echo "==> [2/3] notarytool submit (chờ Apple kiểm duyệt, có thể vài phút)"
# Lưu ý: KHÔNG in mật khẩu ra log. notarytool không echo secret.
xcrun notarytool submit "$TARGET" \
  --apple-id "$APPLE_ID" \
  --password "$APPLE_APP_SPECIFIC_PASSWORD" \
  --team-id "$APPLE_TEAM_ID" \
  --wait

echo "==> [3/3] stapler staple (đóng dấu ticket vào app)"
xcrun stapler staple "$TARGET"
xcrun stapler validate "$TARGET"

echo "==> HOÀN TẤT ký + notarize: $TARGET"
