# FunFun — Bộ cài & khởi tạo (repo-1, công khai)

Bộ công cụ giúp **người KHÔNG biết lập trình** bắt đầu "vibe-coding" cùng AI.
Đây là kho **công khai** chứa bộ cài (installer) + đoạn mã khởi tạo (bootstrap).
Quá trình làm quen có **người hỗ trợ đồng hành** (mô hình "sàn"), không để bạn tự xoay xở.

> Runtime: **Claude Code (bản desktop)** + **Claude trong Chrome**.
> Trang đích được deploy qua **GitHub Pages**.

---

## Tổng quan

Bộ cài sẽ chuẩn bị máy của bạn rồi tự động:

1. Đăng nhập GitHub an toàn ngay trong trình duyệt (`gh auth login --web`).
2. Thiết lập Git dùng chung tài khoản GitHub đó (`gh auth setup-git`).
3. Sao chép (fork + clone) dự án mẫu về máy bạn (`gh repo fork --clone`).

**Tuyệt đối KHÔNG** dùng SSH key, KHÔNG dán token (PAT) thủ công, KHÔNG lưu mật khẩu
trong mã. Mọi việc đăng nhập diễn ra qua cửa sổ trình duyệt chính thức của GitHub.
Bootstrap **chạy lại được nhiều lần** (idempotent) và **che giấu token** trong nhật ký (log).

---

## Cách cài

### Bước 1 — Tải bộ cài
- **macOS:** tải bản `.dmg`.
- **Windows:** tải bản `.exe`.

(Liên kết tải do người hỗ trợ gửi. Xem thêm trang `landing/index.html` để biết chi tiết.)

### Bước 2 — Đăng ký tài khoản đúng thứ tự
1. Tài khoản **Claude** (trợ lý AI).
2. Tài khoản **GitHub** (nơi lưu dự án).
3. Mở bộ cài và làm theo hướng dẫn trên màn hình.

### Bước 3 — Để bộ cài chạy bootstrap
Bộ cài gọi đoạn mã Node khởi tạo. Bạn chỉ cần làm theo lời nhắc.

---

## Xử lý cảnh báo của hệ điều hành

### macOS — "không mở được vì chưa xác minh nhà phát triển" (Gatekeeper)
1. Đóng thông báo.
2. Vào **Cài đặt hệ thống → Quyền riêng tư & Bảo mật**.
3. Tìm dòng nhắc về FunFun, bấm **"Vẫn mở" (Open Anyway)**.
4. Mở lại bộ cài và bấm **"Mở"**.

### Windows — "Windows đã bảo vệ máy của bạn" (SmartScreen)
1. Bấm **"Thông tin thêm (More info)"**.
2. Bấm **"Vẫn chạy (Run anyway)"**.

> Các cảnh báo này xuất hiện vì bộ cài còn mới / chưa ký chứng chỉ.
> Việc ký số (code signing / notarize) sẽ được bổ sung sau — xem `# TODO(cert)` trong mã.

---

## ⚠️ Bước cuối KHÔNG được bỏ qua

Ở cuối quá trình, máy sẽ mở trình duyệt để bạn **đăng nhập GitHub** (`gh auth login`).
**Hãy hoàn tất bước này.** Nếu bỏ qua, dự án của bạn không thể lưu lên GitHub và
các bước sau sẽ thất bại. Nếu thấy khó, hãy nhờ người hỗ trợ làm cùng.

---

## Cấu hình (tham số hóa)

Kho dự án mẫu **riêng tư (repo-2)** chưa được hardcode. Bootstrap đọc cấu hình từ:

1. Biến môi trường: `FUNFUN_REPO2`, `FUNFUN_GENESIS_REF`, hoặc
2. File `funfun.config.json` ở gốc repo (xem `funfun.config.json.example`).

```json
{ "repo2": "owner/repo-2", "genesisRef": "HEAD" }
```

---

## Lưu ý onboarding-có-người

Đây là chương trình **có người hỗ trợ**. Bạn không cần hiểu thuật ngữ kỹ thuật —
mọi thông báo cho người dùng đều bằng **tiếng Việt phi-kỹ-thuật**. Khi gặp bất kỳ
bước nào gây bối rối (cảnh báo bảo mật, 2FA, mã khôi phục), hãy nhắn người đồng hành.

---

## Trạng thái build hiện tại

- ✅ Mã bootstrap Node (`.cjs`) chạy thật.
- ✅ Trang đích (`landing/`) + tài liệu.
- 🛠️ Bộ cài đã-ký + binary nhà cung cấp: **scaffold**, đánh dấu `# TODO(cert)` / `# TODO(CI)`.
