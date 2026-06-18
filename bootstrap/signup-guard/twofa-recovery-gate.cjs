'use strict';
// twofa-recovery-gate.cjs — CỔNG CỨNG về bảo mật 2 lớp (2FA).
// Buộc người dùng XÁC NHẬN đã LƯU mã khôi phục (recovery codes) an toàn,
// và phải GÕ LẠI 1 mã khôi phục mới (định dạng hợp lệ) thì mới cho qua.
// Mục tiêu: tránh mất tài khoản nếu mất điện thoại. Trả về {ok, skipped, message}.

const log = require('../lib/log.cjs');
const ui = require('../lib/ui.cjs');

// Định dạng mã khôi phục GitHub thường là 5+5 ký tự chữ-số, ngăn bởi dấu gạch (vd: a1b2c-3d4e5).
// Cho phép cả dạng liền 10 ký tự để linh hoạt.
function looksLikeRecoveryCode(s) {
  const v = String(s || '').trim().toLowerCase();
  return /^[a-z0-9]{5}-?[a-z0-9]{5}$/.test(v);
}

async function run() {
  log.step('Cổng bảo mật: Bảo vệ tài khoản bằng xác thực 2 lớp (2FA)...');
  log.plain('Vì sao quan trọng: nếu chỉ có mật khẩu, kẻ xấu đoán được là mất tài khoản.');
  log.plain('2FA + mã khôi phục giúp bạn KHÔNG mất tài khoản kể cả khi mất điện thoại.');
  log.plain('');
  log.plain('Việc cần làm trên GitHub (Settings → Password and authentication):');
  log.plain('1) Bật "Two-factor authentication" (qua app như Google Authenticator).');
  log.plain('2) GitHub hiện một danh sách "recovery codes" → LƯU lại nơi an toàn');
  log.plain('   (in ra giấy, hoặc lưu vào trình quản lý mật khẩu). ĐỪNG chỉ chụp màn hình tạm.');
  log.plain('');

  // Cổng 1: xác nhận đã bật 2FA và đã lưu mã.
  const saved = await ui.gate(
    'XÁC NHẬN BẮT BUỘC: Bạn ĐÃ bật 2FA và ĐÃ lưu mã khôi phục ở nơi an toàn.',
    'đã lưu',
    3,
  );
  if (!saved) {
    return {
      ok: false,
      skipped: false,
      message: 'Chưa thể tiếp tục vì chưa xác nhận lưu mã khôi phục. Hãy bật 2FA, lưu mã rồi chạy lại — đây là bước bảo vệ tài khoản, không thể bỏ qua.',
    };
  }

  // Cổng 2: gõ lại 1 mã khôi phục để chắc chắn người dùng thật sự đang cầm danh sách.
  log.plain('Bước cuối: hãy gõ lại MỘT mã khôi phục bất kỳ trong danh sách của bạn.');
  log.plain('(Mã này dùng một lần; gõ lại chỉ để xác nhận bạn đang giữ danh sách trong tay.)');
  for (let i = 1; i <= 3; i++) {
    const code = await ui.ask('Nhập một mã khôi phục (vd a1b2c-3d4e5), lần ' + i + '/3:');
    if (looksLikeRecoveryCode(code)) {
      log.ok('Đã xác nhận bạn đang giữ mã khôi phục. Tài khoản của bạn an toàn hơn nhiều rồi!');
      return { ok: true, skipped: false, message: 'Đã qua cổng bảo mật 2FA & mã khôi phục.' };
    }
    log.warn('Định dạng mã chưa đúng (cần 10 ký tự chữ-số, có thể có dấu gạch giữa). Thử lại.');
  }

  return {
    ok: false,
    skipped: false,
    message: 'Chưa xác nhận được mã khôi phục hợp lệ. Hãy mở lại danh sách mã khôi phục của bạn và chạy lại bước này.',
  };
}

module.exports = { run };
