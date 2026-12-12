import test from 'node:test';
import assert from 'node:assert/strict';
import { getVietnameseValidationMessage } from './formValidation.js';

test('required fields receive friendly Vietnamese messages by field type', () => {
  const validity = { valueMissing: true };

  assert.equal(getVietnameseValidationMessage({ validity, type: 'text' }), 'Mục này còn trống. Bạn bổ sung nhé!');
  assert.equal(getVietnameseValidationMessage({ validity, type: 'file' }), 'Bạn chưa chọn tệp tài liệu. Chọn tệp để tải lên nhé!');
  assert.equal(getVietnameseValidationMessage({ validity, tagName: 'SELECT' }), 'Bạn chưa chọn mục nào. Hãy chọn một mục phù hợp nhé!');
});

test('email and length constraints receive specific Vietnamese messages', () => {
  assert.equal(
    getVietnameseValidationMessage({ validity: { typeMismatch: true }, type: 'email' }),
    'Địa chỉ email chưa đúng định dạng. Bạn kiểm tra lại nhé!'
  );
  assert.equal(
    getVietnameseValidationMessage({ validity: { tooShort: true }, minLength: 8 }),
    'Thông tin này cần ít nhất 8 ký tự. Bạn nhập thêm nhé!'
  );
});

test('required field messages use the visible label when available', () => {
  const field = {
    validity: { valueMissing: true },
    labels: [{
      querySelector: () => ({ textContent: 'Mật khẩu hiện tại *' })
    }]
  };

  assert.equal(
    getVietnameseValidationMessage(field),
    'Bạn chưa nhập mật khẩu hiện tại. Bổ sung thông tin này nhé!'
  );
});

test('valid fields do not receive a custom validation message', () => {
  assert.equal(getVietnameseValidationMessage({ validity: { valid: true } }), '');
});

test('required checkbox, radio, and labeled select fields get context-aware messages', () => {
  const validity = { valueMissing: true };

  assert.equal(
    getVietnameseValidationMessage({ validity, type: 'checkbox' }),
    'Bạn nhớ đánh dấu vào ô này nhé!'
  );
  assert.equal(
    getVietnameseValidationMessage({ validity, type: 'radio' }),
    'Bạn chọn một phương án phù hợp nhé!'
  );
  assert.equal(
    getVietnameseValidationMessage({
      validity,
      tagName: 'SELECT',
      labels: [{ querySelector: () => ({ textContent: 'Môn học *' }) }]
    }),
    'Bạn chưa chọn môn học. Hãy chọn một mục phù hợp nhé!'
  );
});

test('required messages map known field names and fall back for unknown names', () => {
  assert.equal(
    getVietnameseValidationMessage({ validity: { valueMissing: true }, name: 'dateFrom' }),
    'Bạn chưa nhập ngày bắt đầu. Bổ sung thông tin này nhé!'
  );
  assert.equal(
    getVietnameseValidationMessage({ validity: { valueMissing: true }, name: 'customField' }),
    'Mục này còn trống. Bạn bổ sung nhé!'
  );
});

test('URL and unknown type mismatches have localized format messages', () => {
  assert.equal(
    getVietnameseValidationMessage({ validity: { typeMismatch: true }, type: 'url' }),
    'Đường dẫn trang web chưa đúng định dạng. Bạn kiểm tra lại nhé!'
  );
  assert.equal(
    getVietnameseValidationMessage({ validity: { typeMismatch: true }, type: 'text' }),
    'Thông tin này chưa đúng định dạng. Bạn kiểm tra lại nhé!'
  );
});

test('maximum length and pattern constraints include the field label', () => {
  const field = {
    name: 'name',
    validity: { tooLong: true },
    maxLength: 80
  };
  assert.equal(
    getVietnameseValidationMessage(field),
    'họ tên chỉ nên dài tối đa 80 ký tự. Bạn rút gọn lại nhé!'
  );
  assert.equal(
    getVietnameseValidationMessage({ name: 'email', validity: { patternMismatch: true } }),
    'địa chỉ email chưa đúng định dạng. Bạn kiểm tra lại nhé!'
  );
});

test('number range, step, bad-input, and fallback errors are explained', () => {
  assert.equal(
    getVietnameseValidationMessage({
      min: '1',
      max: '5',
      validity: { rangeUnderflow: true, rangeOverflow: true }
    }),
    'Bạn nhập giá trị từ 1 đến 5 nhé!'
  );
  assert.equal(
    getVietnameseValidationMessage({ min: '1', validity: { rangeUnderflow: true } }),
    'Giá trị cần từ 1 trở lên nhé!'
  );
  assert.equal(
    getVietnameseValidationMessage({ max: '5', validity: { rangeOverflow: true } }),
    'Giá trị cần từ 5 trở xuống nhé!'
  );
  assert.equal(
    getVietnameseValidationMessage({ validity: { stepMismatch: true } }),
    'Giá trị này chưa phù hợp. Bạn điều chỉnh lại nhé!'
  );
  assert.equal(
    getVietnameseValidationMessage({ validity: { badInput: true } }),
    'Giá trị này chưa hợp lệ. Bạn kiểm tra lại nhé!'
  );
  assert.equal(
    getVietnameseValidationMessage({ validity: { customError: true } }),
    'Thông tin này có vẻ chưa đúng. Bạn kiểm tra lại nhé!'
  );
});
