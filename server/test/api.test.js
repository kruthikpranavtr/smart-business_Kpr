// Starts the real server on a copy of the data. Runs on the JSON files, and also on MongoDB when TEST_MONGODB_URI is set.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const stores = [['JSON files', 'mongodb://127.0.0.1:1/none', 5871]];
if (process.env.TEST_MONGODB_URI) stores.push(['MongoDB', process.env.TEST_MONGODB_URI, 5872]);

for (const [name, uri, port] of stores) {
  describe(name, () => {
    let server;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartora-'));
    const api = async (method, url, { token, body } = {}) => {
      const res = await fetch(`http://127.0.0.1:${port}/api${url}`, {
        method, body: body && JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }
      });
      return { ...(await res.json()), status: res.status };
    };
    const login = async (userId, password = 'admin') => (await api('POST', '/auth/login', { body: { userId, password } })).token;

    before(async () => {
      fs.cpSync(path.join(root, 'server', 'data'), dir, { recursive: true, filter: f => !f.endsWith('.session_secret') });
      server = spawn(process.execPath, ['server/index.js'], {
        cwd: root, stdio: ['ignore', 'ignore', 'inherit'],
        env: { ...process.env, PORT: port, MONGODB_URI: uri, SMARTORA_DATA_DIR: dir, SMARTORA_UPLOADS_DIR: path.join(dir, 'uploads'), DEMO_LOGIN: 'on' }
      });
      for (let i = 0; i < 100; i += 1) {
        try { if ((await api('GET', '/health')).status === 200) return; } catch { /* not up yet */ }
        await new Promise(r => setTimeout(r, 150));
      }
      throw new Error('The server did not start');
    });
    after(() => { server.kill(); fs.rmSync(dir, { recursive: true, force: true }); });

    test('uses the expected store', async () => {
      assert.equal((await api('GET', '/health')).database.connected, name === 'MongoDB');
    });

    test('a user id is not a password', async () => {
      for (const token of ['kruthikpranavtr', 'smartora_kruthikpranavtr_1', 'kruthikpranavtr:x']) {
        assert.equal((await api('GET', '/auth/me', { token })).status, 401);
      }
      assert.equal((await api('GET', '/audit-logs')).status, 401);
      const token = await login('STF-001');
      const forged = `${Buffer.from(JSON.stringify({ u: 'kruthikpranavtr', e: Date.now() + 1e6 })).toString('base64url')}.${token.split('.')[1]}`;
      assert.equal((await api('GET', '/auth/me', { token: forged })).status, 401);
    });

    test('wrong logins fail and special characters are plain text', async () => {
      for (const body of [{ userId: 'STF-001', password: 'x' }, { userId: '.*', password: 'admin' }, { userId: '(', password: 'admin' }]) {
        assert.equal((await api('POST', '/auth/login', { body })).status, 401);
      }
    });

    test('changing the profile does not lock the user out or hide other users', async () => {
      const token = await login('ADM-CMP-0001');
      const changed = await api('PUT', '/profile', { token, body: { phone: '+91 90000 11111' } });
      assert.equal(changed.user.phone, '+91 90000 11111');
      const again = await login('ADM-CMP-0001');
      assert.equal((await api('GET', '/auth/me', { token: again })).user.role, 'COMPANY_ADMIN');
      assert.ok(await login('STF-001'));
    });

    test('a new transaction is added to the old ones', async () => {
      const token = await login('ADM-CMP-0001');
      const before = await api('GET', '/finance/summary', { token });
      const made = await api('POST', '/finance/transactions', { token, body: { transactionType: 'income', amount: 1000, category: 'Sales', description: 'Test sale' } });
      assert.equal(made.status, 201);
      const after = await api('GET', '/finance/summary', { token });
      assert.equal(after.summary.totalIncome, before.summary.totalIncome + 1000);
      assert.equal(after.summary.totalTransactions, before.summary.totalTransactions + 1);
      const voided = await api('PUT', `/finance/transactions/${made.transaction.transactionId}/status`, { token, body: { status: 'VOID' } });
      assert.equal(voided.transaction.status, 'VOID');
      assert.equal((await api('GET', '/finance/summary', { token })).summary.totalIncome, before.summary.totalIncome);
      assert.equal((await api('POST', '/finance/transactions', { token, body: { transactionType: 'income', amount: -5, category: 'Sales', description: 'x' } })).status, 400);
    });

    test('an employee can be added, can log in, and loses access when deactivated', async () => {
      const token = await login('ADM-CMP-0001');
      const count = (await api('GET', '/employees', { token })).count;
      const made = await api('POST', '/employees', { token, body: { name: 'Asha Devi', email: `asha${Date.now()}@test.in`, department: 'Sales', role: 'STAFF' } });
      assert.equal(made.status, 201, made.message);
      assert.equal((await api('GET', '/employees', { token })).count, count + 1);
      const own = await login(made.employeeId, made.tempPassword);
      assert.ok(own);
      const changed = await api('POST', '/auth/change-password', { token: own, body: { currentPassword: made.tempPassword, newPassword: 'better-pass-1' } });
      assert.equal(changed.success, true);
      assert.equal((await api('GET', '/auth/me', { token: own })).status, 401);
      assert.equal((await api('GET', '/auth/me', { token: changed.token })).status, 200);
      assert.equal(await login(made.employeeId, 'admin'), undefined);
      await api('PUT', `/employees/${made.employeeId}/status`, { token, body: { status: 'Suspended' } });
      assert.equal((await api('GET', '/auth/me', { token: changed.token })).status, 403);
      const gone = await api('DELETE', `/employees/${made.employeeId}?permanent=true`, { token });
      assert.equal(gone.success, true);
      assert.equal((await api('GET', '/employees', { token })).count, count);
    });

    test('roles and companies are kept apart', async () => {
      const [staff, client, admin] = [await login('STF-001'), await login('usr-client-001'), await login('ADM-CMP-0001')];
      assert.equal((await api('GET', '/finance/summary', { token: staff })).status, 403);
      assert.equal((await api('GET', '/employees', { token: client })).status, 403);
      assert.ok((await api('GET', '/employees', { token: staff })).employees.every(e => !('salary' in e)));
      assert.equal((await api('PUT', '/employees/STF-001', { token: staff, body: { salary: '₹9,00,000/mo' } })).status, 403);
      assert.equal((await api('PUT', '/companies/SMR-CMP-0001', { token: client, body: { name: 'Mine' } })).status, 403);
      assert.equal((await api('PUT', '/companies/SMR-CMP-0002', { token: admin, body: { name: 'Mine' } })).status, 403);
      const company = await api('PUT', '/companies/SMR-CMP-0001', { token: admin, body: { phone: '123', verification_status: 'HACKED' } });
      assert.notEqual(company.company.verification_status, 'HACKED');
      assert.equal((await api('GET', '/companies', { token: await login('kruthikpranavtr') })).companies.length > 1, true);
      assert.ok((await api('GET', '/audit-logs', { token: admin })).logs.every(l => l.organizationId === 'SMR-CMP-0001'));
    });

    test('college and hotel pages', async () => {
      const token = await login('ADM-CMP-0003');
      const count = (await api('GET', '/academic/students', { token })).students.length;
      const made = await api('POST', '/academic/students', { token, body: { name: 'Kavya R' } });
      assert.equal(made.status, 201, made.message);
      assert.equal((await api('GET', '/academic/students', { token })).students.length, count + 1);
      const student = await login(made.studentId, made.tempPassword);
      assert.equal((await api('GET', '/academic/results', { token: student })).results.length, 0);
      for (const page of ['courses', 'subjects', 'exams', 'notices']) assert.equal((await api('GET', `/academic/${page}`, { token })).success, true);
      const hotel = await login('ADM-CMP-0002');
      for (const page of ['rooms', 'reservations', 'guests', 'housekeeping']) assert.equal((await api('GET', `/hospitality/${page}`, { token: hotel })).success, true);
    });

    test('only pictures are accepted as a photo', async () => {
      const token = await login('STF-001');
      const send = (type, data) => api('POST', '/profile/photo', { token, body: { photoData: `data:${type};base64,${Buffer.from(data).toString('base64')}` } });
      assert.equal((await send('image/svg+xml', '<svg onload="alert(1)"/>')).status, 400);
      const ok = await send('image/png', 'png');
      assert.match(ok.photo.url, /\.png$/);
    });
  });
}
