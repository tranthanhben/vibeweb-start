# ============================================================================
# sign-win.ps1 — Ký installer Windows bằng signtool (SCAFFOLD có điều kiện)
# ----------------------------------------------------------------------------
# Mục đích: ký file .exe/.msi với SHA-256 + đóng dấu thời gian (timestamp) để
#   Windows SmartScreen tin tưởng, người dùng cuối không thấy cảnh báo "không rõ
#   nhà phát hành".
#
# YÊU CẦU THẬT (TODO(cert)):
#   - OV (Organization Validation) hoặc EV code-signing certificate.
#     EV thường nằm trên token phần cứng -> ký trên máy build có gắn token,
#     hoặc dùng cloud signing (Azure Trusted Signing). OV có thể là file .pfx.
#   - signtool.exe (đi kèm Windows SDK).
#   - Secrets qua biến môi trường (KHÔNG hardcode):
#       WIN_CERT_FILE      = đường dẫn .pfx (nếu dùng OV file-based)
#       WIN_CERT_PASSWORD  = mật khẩu .pfx
#     (Với EV/token: bỏ /f /p, dùng /n "Tên tổ chức" hoặc /sha1 thumbprint.)
#
# Dùng: powershell -File scripts/sign-win.ps1 -Target "dist\FunFun Setup.exe"
# ============================================================================

param(
    # Đường dẫn file cần ký (.exe hoặc .msi).
    [Parameter(Mandatory = $true)]
    [string]$Target
)

$ErrorActionPreference = "Stop"

# Máy chủ đóng dấu thời gian RFC-3161 (timestamp giúp chữ ký vẫn hợp lệ sau khi
# cert hết hạn). DigiCert là lựa chọn ổn định, có thể đổi sang nhà cung cấp khác.
$TimestampUrl = "http://timestamp.digicert.com"

if (-not (Test-Path $Target)) {
    Write-Error "Không tìm thấy file cần ký: $Target"
    exit 1
}

# --- Kiểm tra secrets (TODO(cert)). Thiếu -> dừng có thông báo, không ký bừa.
$certFile = $env:WIN_CERT_FILE
$certPass = $env:WIN_CERT_PASSWORD
if ([string]::IsNullOrEmpty($certFile) -or [string]::IsNullOrEmpty($certPass)) {
    Write-Error "TODO(cert): thiếu WIN_CERT_FILE / WIN_CERT_PASSWORD. Bỏ qua ký Windows."
    exit 1
}

# Tìm signtool.exe trong Windows SDK (đường dẫn có thể khác theo phiên bản SDK).
$signtool = (Get-Command signtool.exe -ErrorAction SilentlyContinue)?.Source
if (-not $signtool) {
    Write-Error "Không tìm thấy signtool.exe. Cài Windows SDK rồi thêm vào PATH."
    exit 1
}

Write-Host "==> Ký SHA-256 + timestamp cho: $Target"
# /fd SHA256  : thuật toán digest của file.
# /tr <url>   : timestamp server RFC-3161.  /td SHA256 : digest cho timestamp.
# /f /p       : file cert + mật khẩu (OV). EV/token thì thay bằng /n hoặc /sha1.
# LƯU Ý: KHÔNG in $certPass ra log.
& $signtool sign `
    /fd SHA256 `
    /tr $TimestampUrl `
    /td SHA256 `
    /f $certFile `
    /p $certPass `
    $Target

Write-Host "==> Xác minh chữ ký"
& $signtool verify /pa /v $Target

Write-Host "==> HOÀN TẤT ký Windows: $Target"
