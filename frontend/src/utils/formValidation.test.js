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
