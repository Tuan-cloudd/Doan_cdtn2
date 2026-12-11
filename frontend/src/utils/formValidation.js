function getFieldLabel(field) {
  const label = field.labels?.[0]?.querySelector('.label')?.textContent
    ?.replace(/[＊*]/g, '')
    .trim();
  if (label) return label.charAt(0).toLocaleLowerCase('vi') + label.slice(1);

  const labelsByName = {
    bio: 'phần giới thiệu',
    confirmPassword: 'mật khẩu xác nhận',
    currentPassword: 'mật khẩu hiện tại',
    dateFrom: 'ngày bắt đầu',
    dateTo: 'ngày kết thúc',
    email: 'địa chỉ email',
    file: 'tệp tài liệu',
    name: 'họ tên',
    newPassword: 'mật khẩu mới',
    password: 'mật khẩu',
    q: 'từ khóa',
    reason: 'lý do báo cáo',
    subject: 'môn học',
    text: 'nội dung'
  };
  return labelsByName[field.name] || '';
}

export function getVietnameseValidationMessage(field) {
  const validity = field.validity;
  if (!validity || validity.valid) return '';

  if (validity.valueMissing) {
    if (field.type === 'checkbox') return 'Bạn nhớ đánh dấu vào ô này nhé!';
    if (field.type === 'radio') return 'Bạn chọn một phương án phù hợp nhé!';
    if (field.type === 'file') return 'Bạn chưa chọn tệp tài liệu. Chọn tệp để tải lên nhé!';
    const label = getFieldLabel(field);
    if (field.tagName === 'SELECT') {
      return label ? `Bạn chưa chọn ${label}. Hãy chọn một mục phù hợp nhé!` : 'Bạn chưa chọn mục nào. Hãy chọn một mục phù hợp nhé!';
    }
    return label ? `Bạn chưa nhập ${label}. Bổ sung thông tin này nhé!` : 'Mục này còn trống. Bạn bổ sung nhé!';
  }
  if (validity.typeMismatch) {
    if (field.type === 'email') return 'Địa chỉ email chưa đúng định dạng. Bạn kiểm tra lại nhé!';
    if (field.type === 'url') return 'Đường dẫn trang web chưa đúng định dạng. Bạn kiểm tra lại nhé!';
    return 'Thông tin này chưa đúng định dạng. Bạn kiểm tra lại nhé!';
  }
  const label = getFieldLabel(field) || 'Thông tin này';
  if (validity.tooShort) return `${label} cần ít nhất ${field.minLength} ký tự. Bạn nhập thêm nhé!`;
  if (validity.tooLong) return `${label} chỉ nên dài tối đa ${field.maxLength} ký tự. Bạn rút gọn lại nhé!`;
  if (validity.patternMismatch) return `${label} chưa đúng định dạng. Bạn kiểm tra lại nhé!`;
  if (validity.rangeUnderflow && validity.rangeOverflow) {
    return `Bạn nhập giá trị từ ${field.min} đến ${field.max} nhé!`;
  }
  if (validity.rangeUnderflow) return `Giá trị cần từ ${field.min} trở lên nhé!`;
  if (validity.rangeOverflow) return `Giá trị cần từ ${field.max} trở xuống nhé!`;
  if (validity.stepMismatch) return 'Giá trị này chưa phù hợp. Bạn điều chỉnh lại nhé!';
  if (validity.badInput) return 'Giá trị này chưa hợp lệ. Bạn kiểm tra lại nhé!';
  return 'Thông tin này có vẻ chưa đúng. Bạn kiểm tra lại nhé!';
}
