import test from 'node:test';
import assert from 'node:assert/strict';
import { createDocument, getDocument, listDocuments } from './document.controller.js';
import Document from '../models/Document.js';
import User from '../models/User.js';

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

function query(results, calls) {
  return {
    populate(value) { calls.populate = value; return this; },
    sort(value) { calls.sort = value; return this; },
    skip(value) { calls.skip = value; return this; },
    limit(value) { calls.limit = value; return this; },
    then(resolve, reject) { return Promise.resolve(results).then(resolve, reject); }
  };
}

function mockDocumentQueries(t, { documents = [], total = 0, users = [] } = {}) {
  const originalFind = Document.find;
  const originalCountDocuments = Document.countDocuments;
  const originalUserFind = User.find;
  const calls = {};

  Document.find = (filter) => {
    calls.filter = filter;
    return query(documents, calls);
  };
  Document.countDocuments = async (filter) => {
    calls.countFilter = filter;
    return total;
  };
  User.find = (filter) => {
    calls.userFilter = filter;
    return {
      select(value) { calls.userSelect = value; return this; },
      lean: async () => users
    };
  };

  t.after(() => {
    Document.find = originalFind;
    Document.countDocuments = originalCountDocuments;
    User.find = originalUserFind;
  });

  return calls;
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

test('listing documents applies safe defaults and returns pagination metadata', async (t) => {
  const documents = [{ _id: 'doc-1' }];
  const calls = mockDocumentQueries(t, { documents, total: 23 });
  const res = response();

  await listDocuments({ query: {} }, res);

  assert.deepEqual(calls.filter, { status: 'approved' });
  assert.deepEqual(calls.sort, { createdAt: -1 });
  assert.equal(calls.skip, 0);
  assert.equal(calls.limit, 10);
  assert.deepEqual(calls.countFilter, calls.filter);
  assert.deepEqual(res.body, {
    documents,
    pagination: { page: 1, limit: 10, total: 23, pages: 3 }
  });
});

test('listing documents caps page size and clamps invalid pages', async (t) => {
  const calls = mockDocumentQueries(t, { total: 0 });
  const res = response();

  await listDocuments({ query: { page: '-2', limit: '5000' } }, res);

  assert.equal(calls.skip, 0);
  assert.equal(calls.limit, 1000);
  assert.deepEqual(res.body.pagination, { page: 1, limit: 1000, total: 0, pages: 0 });
});

test('listing documents combines category filters and file-format MIME types', async (t) => {
  const calls = mockDocumentQueries(t);
  const res = response();

  await listDocuments({
    query: {
      subject: 'Toán, Vật lý',
      major: 'Công nghệ thông tin',
      faculty: 'Kỹ thuật',
      university: 'Đại học A',
      type: 'Giáo trình',
      fileFormat: 'word'
    }
  }, res);

  assert.deepEqual(calls.filter, {
    status: 'approved',
    subject: { $in: ['Toán', 'Vật lý'] },
    major: 'Công nghệ thông tin',
    faculty: 'Kỹ thuật',
    university: 'Đại học A',
    documentType: 'Giáo trình',
    mimeType: {
      $in: [
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ]
    }
  });
});

test('Vietnamese uploader searches also match documents owned by the uploader', async (t) => {
  const users = [
    { _id: 'user-nguyen', name: 'Nguyễn Quốc Thành' },
    { _id: 'user-other', name: 'Trần Văn A' }
  ];
  const calls = mockDocumentQueries(t, { users });
  const res = response();

  await listDocuments({ query: { q: 'NGUYEN' } }, res);

  assert.equal(calls.userSelect, '_id name');
  assert.ok(calls.filter.$and[0].$or.some((clause) =>
    clause.owner?.$in?.includes('user-nguyen')
  ));
  assert.deepEqual(calls.countFilter, calls.filter);
});

test('owner-only filtering returns an empty owner set when no user matches', async (t) => {
  const calls = mockDocumentQueries(t);
  const res = response();

  await listDocuments({ query: { owner: 'No Such User' } }, res);

  assert.deepEqual(calls.filter.owner, { $in: [] });
  assert.equal(calls.filter.$and, undefined);
});

test('document date ranges use inclusive local start and exclusive next-day end', async (t) => {
  const calls = mockDocumentQueries(t);
  const res = response();

  await listDocuments({
    query: { dateFrom: '2026-03-03', dateTo: '2026-03-03' }
  }, res);

  assert.deepEqual(calls.filter.createdAt, {
    $gte: new Date('2026-03-02T17:00:00.000Z'),
    $lt: new Date('2026-03-03T17:00:00.000Z')
  });
});

test('reversed document date ranges return a client error without querying documents', async (t) => {
  const calls = mockDocumentQueries(t);
  const res = response();

  await listDocuments({
    query: { dateFrom: '2026-03-04', dateTo: '2026-03-03' }
  }, res);

  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { message: 'Ngày bắt đầu không được lớn hơn ngày kết thúc' });
  assert.equal(calls.filter, undefined);
});

test('rated sorting uses rating values and requested page offset', async (t) => {
  const calls = mockDocumentQueries(t, { total: 31 });
  const res = response();

  await listDocuments({ query: { sort: 'rated', page: '3', limit: '15' } }, res);

  assert.deepEqual(calls.sort, { averageRating: -1, ratingCount: -1 });
  assert.equal(calls.skip, 30);
  assert.equal(calls.limit, 15);
});

test('getting an unavailable document returns 404 without loading related records', async (t) => {
  const originalFindOne = Document.findOne;
  Document.findOne = () => ({ populate: async () => null });
  t.after(() => { Document.findOne = originalFindOne; });
  const res = response();

  await getDocument({ params: { id: 'missing' } }, res);

  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { message: 'Không tìm thấy tài liệu' });
});
