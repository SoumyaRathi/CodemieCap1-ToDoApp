const fs = require('fs');
const request = require('supertest');

const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Local calendar date n days from today as YYYY-MM-DD
function dayOffset(n) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return fmt(d);
}

let counter = 0;

// Real signup + login; every call yields a brand-new user
async function newUser(app) {
  const email = `qa${Date.now()}-${++counter}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  await request(app).post('/signup').send({ name: 'QA User', email, password: 'Passw0rd!' }).expect(201);
  const res = await request(app).post('/login').send({ email, password: 'Passw0rd!' }).expect(200);
  const token = res.body.token;
  const api = {
    token,
    create: (body) => request(app).post('/todos').set('Authorization', token).send({ description: 'desc', completed: false, ...body }),
    update: (id, body) => request(app).put(`/todos/${id}`).set('Authorization', token).send({ description: 'desc', completed: false, ...body }),
    list: (query = '') => request(app).get(`/todos${query}`).set('Authorization', token),
    toggle: (id) => request(app).patch(`/todos/${id}/toggle`).set('Authorization', token),
    remove: (id) => request(app).delete(`/todos/${id}`).set('Authorization', token),
    titles: async (query) => (await api.list(query).expect(200)).body.map((t) => t.title).sort(),
  };
  return api;
}

function cleanupDataDir() {
  if (process.env.QA_DATA_DIR) fs.rmSync(process.env.QA_DATA_DIR, { recursive: true, force: true });
}

module.exports = { dayOffset, newUser, cleanupDataDir };
