import test from 'node:test';
import assert from 'node:assert/strict';
import { createDocument } from './document.controller.js';

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('creating a document requires a non-empty subject', async () => {
  for (const subject of [undefined, '', '   ']) {
    const res = response();
    await createDocument({
      file: {},
      body: { title: 'Tài liệu mẫu', subject }
    }, res);

    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, { message: 'Bạn vui lòng chọn hoặc nhập môn học.' });
  }
});
