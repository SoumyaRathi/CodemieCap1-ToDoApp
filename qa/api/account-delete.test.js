const fs = require('fs');
const request = require('supertest');
const app = require('../../todoServer');
const { newUser, cleanupDataDir } = require('./helpers');

afterAll(cleanupDataDir);

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

async function signupAndLogin(email) {
  await request(app).post('/signup').send({ name: 'Del User', email, password: 'Passw0rd!' }).expect(201);
  const res = await request(app).post('/login').send({ email, password: 'Passw0rd!' }).expect(200);
  return res.body.token;
}

describe('CAP-20: DELETE /account', () => {
  test('rejects unauthenticated requests with 401', async () => {
    await request(app).delete('/account').expect(401);
    await request(app).delete('/account').set('Authorization', 'bogus-token').expect(401);
  });

  test('deletes user, their todos and all their sessions; other users untouched', async () => {
    const email = `del-${Date.now()}@example.com`;
    const token = await signupAndLogin(email);
    const secondToken = (await request(app).post('/login').send({ email, password: 'Passw0rd!' }).expect(200)).body.token;
    await request(app).post('/todos').set('Authorization', token).send({ title: 'a', description: 'd', completed: false }).expect(201);
    await request(app).post('/todos').set('Authorization', token).send({ title: 'b', description: 'd', completed: false }).expect(201);

    const other = await newUser(app);
    await other.create({ title: 'keep me' }).expect(201);

    const res = await request(app).delete('/account').set('Authorization', token).expect(200);
    expect(res.body.message).toBe('Account deleted.');
    expect(res.body.deletedTodosCount).toBe(3); // welcome todo + 2
    expect(res.body.revokedSessionsCount).toBe(2);

    const users = readJson(process.env.USERS_FILE);
    expect(users.some((u) => u.email === email)).toBe(false);
    expect(users.length).toBeGreaterThan(0);

    const sessions = readJson(process.env.SESSIONS_FILE);
    expect(sessions[token]).toBeUndefined();
    expect(sessions[secondToken]).toBeUndefined();
    expect(sessions[other.token]).toBeDefined();

    expect(await other.titles()).toContain('keep me');
  });

  test('revoked token gets 401 on /todos and repeat delete; login fails afterwards', async () => {
    const email = `del2-${Date.now()}@example.com`;
    const token = await signupAndLogin(email);

    await request(app).delete('/account').set('Authorization', token).expect(200);
    await request(app).get('/todos').set('Authorization', token).expect(401);
    await request(app).delete('/account').set('Authorization', token).expect(401);
    await request(app).post('/login').send({ email, password: 'Passw0rd!' }).expect(401);
  });

  test('token whose user no longer exists gets 401 and the token is revoked', async () => {
    const email = `orphan-${Date.now()}@example.com`;
    const token = await signupAndLogin(email);
    const users = readJson(process.env.USERS_FILE).filter((u) => u.email !== email);
    fs.writeFileSync(process.env.USERS_FILE, JSON.stringify(users, null, 2));
    expect(readJson(process.env.SESSIONS_FILE)[token]).toBeDefined();

    await request(app).get('/todos').set('Authorization', token).expect(401);
    expect(readJson(process.env.SESSIONS_FILE)[token]).toBeUndefined();
    await request(app).delete('/account').set('Authorization', token).expect(401);
  });

  test('leaves no temp files behind', async () => {
    const token = await signupAndLogin(`del3-${Date.now()}@example.com`);
    await request(app).delete('/account').set('Authorization', token).expect(200);
    expect(fs.readdirSync(process.env.QA_DATA_DIR).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });
});
