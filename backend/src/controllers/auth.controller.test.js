import test from 'node:test';
import assert from 'node:assert/strict';
import User from '../models/User.js';
import { forgotPassword, getCurrentUser, login, register, resetPassword } from './auth.controller.js';

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

function queryResult(value) {
  return {
    select() { return this; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); }
  };
}

test('registration rejects malformed required fields before checking the database', async (context) => {
  const cases = [
    { name: '', email: 'person@example.com', password: 'password123' },
    { name: '   ', email: 'person@example.com', password: 'password123' },
    { name: 'Nguyen Van A', email: 'not-an-email', password: 'password123' },
    { name: 'Nguyen Van A', email: 'person@example.com', password: 'short' },
    { name: 'Nguyen Van A', email: undefined, password: 'password123' },
    { name: 'Nguyen Van A', email: 'person@example.com', password: undefined }
  ];
  const originalExists = User.exists;
  let databaseChecked = false;
  User.exists = async () => { databaseChecked = true; return false; };
  context.after(() => { User.exists = originalExists; });

  for (const [index, body] of cases.entries()) {
    await context.test(`invalid registration case ${index + 1}`, async () => {
      databaseChecked = false;
      const res = response();

      await register({ body }, res);

      assert.equal(res.statusCode, 400);
      assert.equal(databaseChecked, false);
      assert.match(res.body.message, /mật khẩu tối thiểu 8 ký tự/i);
    });
  }
});

test('registration normalizes email before checking for duplicate accounts', async (context) => {
  const originalExists = User.exists;
  const originalCreate = User.create;
  let checkedEmail;
  let createCalled = false;
  User.exists = async (filter) => { checkedEmail = filter.email; return true; };
  User.create = async () => { createCalled = true; };
  context.after(() => {
    User.exists = originalExists;
    User.create = originalCreate;
  });
  const res = response();

  await register({
    body: { name: '  Nguyen Van A  ', email: 'Person@Example.com', password: 'password123' }
  }, res);

  assert.equal(checkedEmail, 'person@example.com');
  assert.equal(res.statusCode, 409);
  assert.equal(createCalled, false);
});

test('login uses one generic unauthorized response for missing or inactive accounts', async (context) => {
  const originalFindOne = User.findOne;
  const scenarios = [
    { user: null, email: 'missing@example.com' },
    {
      user: { isActive: false, passwordHash: 'not-used' },
      email: 'inactive@example.com'
    }
  ];
  let lookupFilter;
  User.findOne = (filter) => {
    lookupFilter = filter;
    const scenario = scenarios.find((item) => item.email === filter.email);
    return queryResult(scenario?.user ?? null);
  };
  context.after(() => { User.findOne = originalFindOne; });

  for (const scenario of scenarios) {
    const res = response();
    await login({ body: { email: scenario.email.toUpperCase(), password: 'wrong-password' } }, res);
    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, { message: 'Email hoặc mật khẩu không chính xác' });
    assert.equal(lookupFilter.email, scenario.email);
  }
});

test('current-user response only contains public profile fields', () => {
  const res = response();
  getCurrentUser({
    user: {
      _id: 'user-1',
      name: 'Nguyen Van A',
      email: 'person@example.com',
      role: 'user',
      bio: 'Hello',
      university: 'University',
      createdAt: '2026-01-01',
      passwordHash: 'must-not-leak'
    }
  }, res);

  assert.deepEqual(res.body, {
    user: {
      id: 'user-1',
      name: 'Nguyen Van A',
      email: 'person@example.com',
      role: 'user',
      bio: 'Hello',
      university: 'University',
      createdAt: '2026-01-01'
    }
  });
});

test('forgot-password response does not reveal whether an account exists', async (context) => {
  const originalFindOne = User.findOne;
  let lookupFilter;
  User.findOne = (filter) => {
    lookupFilter = filter;
    return queryResult(null);
  };
  context.after(() => { User.findOne = originalFindOne; });
  const res = response();

  await forgotPassword({ body: { email: '  Person@Example.com ' } }, res);

  assert.equal(lookupFilter.email, 'person@example.com');
  assert.deepEqual(res.body, {
    message: 'Nếu email tồn tại trong hệ thống, liên kết đặt lại mật khẩu sẽ được gửi.'
  });
});

test('password reset rejects malformed input before looking up a reset token', async (context) => {
  const originalFindOne = User.findOne;
  let lookupCalled = false;
  User.findOne = () => {
    lookupCalled = true;
    return queryResult(null);
  };
  context.after(() => { User.findOne = originalFindOne; });

  for (const body of [
    { token: '', password: 'password123' },
    { token: '   ', password: 'password123' },
    { token: 'valid-token', password: 'short' },
    { token: 123, password: 'password123' }
  ]) {
    lookupCalled = false;
    const res = response();
    await resetPassword({ body }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(lookupCalled, false);
  }
});
