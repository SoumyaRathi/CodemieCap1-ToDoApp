const fs = require('fs');
const request = require('supertest');
const app = require('../../todoServer');
const { cleanupDataDir } = require('./helpers');

afterAll(cleanupDataDir);

const PASSWORD = 'Passw0rd!';
let counter = 0;
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

async function signup() {
  const email = `cap20-${Date.now()}-${++counter}-${Math.random().toString(36).slice(2, 7)}@example.com`;
  await request(app).post('/signup').send({ name: 'CAP20 User', email, password: PASSWORD }).expect(201);
  return email;
}
const login = (email) => request(app).post('/login').send({ email, password: PASSWORD });
const addTodo = (token, title) =>
  request(app).post('/todos').set('Authorization', token).send({ title, description: 'd', completed: false });

describe('CAP-20 Scenario 1: delete account removes user and owned todos', () => {
  test('DELETE /account succeeds, user can no longer log in, user/todos/sessions removed from storage', async () => {
    const email = await signup();
    const token = (await login(email).expect(200)).body.token;
    await addTodo(token, 'owned 1').expect(201);
    await addTodo(token, 'owned 2').expect(201);

    // bystander whose data must survive
    const otherEmail = await signup();
    const otherToken = (await login(otherEmail).expect(200)).body.token;
    await addTodo(otherToken, 'bystander todo').expect(201);

    const userId = readJson(process.env.USERS_FILE).find((u) => u.email === email).id;
    expect(readJson(process.env.TODOS_FILE).filter((t) => t.userId === userId).length).toBe(3); // welcome + 2

    // LLD/plan define success as 200 with a JSON body (not 204)
    const res = await request(app).delete('/account').set('Authorization', token).expect(200);
    expect(res.body.deletedTodosCount).toBe(3);

    await login(email).expect(401);

    expect(readJson(process.env.USERS_FILE).some((u) => u.email === email)).toBe(false);
    expect(readJson(process.env.TODOS_FILE).filter((t) => t.userId === userId)).toEqual([]);
    expect(Object.values(readJson(process.env.SESSIONS_FILE))).not.toContain(userId);

    const bystanderTodos = (await request(app).get('/todos').set('Authorization', otherToken).expect(200)).body;
    expect(bystanderTodos.map((t) => t.title)).toContain('bystander todo');
  });
});

describe('CAP-20 Scenario 3: unauthenticated delete is rejected', () => {
  test('DELETE /account without Authorization returns 401 and deletes nothing', async () => {
    const email = await signup();
    const token = (await login(email).expect(200)).body.token;
    await addTodo(token, 'must survive').expect(201);
    const usersBefore = readJson(process.env.USERS_FILE).length;

    await request(app).delete('/account').expect(401);
    await request(app).delete('/account').set('Authorization', 'not-a-real-token').expect(401);

    expect(readJson(process.env.USERS_FILE).length).toBe(usersBefore);
    const list = (await request(app).get('/todos').set('Authorization', token).expect(200)).body;
    expect(list.map((t) => t.title)).toContain('must survive');
    await login(email).expect(200);
  });
});

describe('CAP-20 Scenarios 5 and 10: all sessions revoked, old tokens cannot reach protected endpoints', () => {
  test('second-device token and the deleting token both get 401 on protected endpoints', async () => {
    const email = await signup();
    const device1 = (await login(email).expect(200)).body.token;
    const device2 = (await login(email).expect(200)).body.token;
    expect(device1).not.toBe(device2);
    await request(app).get('/todos').set('Authorization', device2).expect(200);

    const res = await request(app).delete('/account').set('Authorization', device1).expect(200);
    expect(res.body.revokedSessionsCount).toBe(2);

    await request(app).get('/todos').set('Authorization', device2).expect(401);
    await request(app).get('/todos').set('Authorization', device1).expect(401);
    await addTodo(device2, 'ghost').expect(401);
    await request(app).delete('/account').set('Authorization', device2).expect(401);
  });
});

describe('CAP-20 Scenario 6: deleted user cannot log in again', () => {
  test('login after deletion returns 401, issues no token and creates no session', async () => {
    const email = await signup();
    const token = (await login(email).expect(200)).body.token;
    await request(app).delete('/account').set('Authorization', token).expect(200);
    const sessionsBefore = Object.keys(readJson(process.env.SESSIONS_FILE)).length;

    const res = await login(email).expect(401);
    expect(res.body.token).toBeUndefined();
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(Object.keys(readJson(process.env.SESSIONS_FILE)).length).toBe(sessionsBefore);
  });
});

describe('CAP-20 Scenario 8: repeated deletion is safe', () => {
  test('second DELETE /account with the revoked token returns 401 and leaks no personal data', async () => {
    const email = await signup();
    const token = (await login(email).expect(200)).body.token;
    await request(app).delete('/account').set('Authorization', token).expect(200);

    const res = await request(app).delete('/account').set('Authorization', token).expect(401);
    expect(res.body).toEqual({ error: 'Unauthorized' });
    expect(JSON.stringify(res.body)).not.toContain(email);
  });
});
