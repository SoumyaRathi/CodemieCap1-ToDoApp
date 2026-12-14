const request = require('supertest');
const app = require('../../todoServer');
const { dayOffset, newUser, cleanupDataDir } = require('./helpers');

const DUE_DATE_ERROR = 'Invalid dueDate. Expected YYYY-MM-DD.';
const DEFAULT_N = 7;

afterAll(cleanupDataDir);

describe('CAP-17 AC1: due date field', () => {
  test('create todo with dueDate returns 201 and persists it', async () => {
    const u = await newUser(app);
    const due = dayOffset(5);
    const res = await u.create({ title: 'with due', dueDate: due }).expect(201);
    expect(res.body.dueDate).toBe(due);

    const list = (await u.list().expect(200)).body;
    const found = list.find((t) => t.id === res.body.id);
    expect(found.dueDate).toBe(due);

    const single = await request(app).get(`/todos/${res.body.id}`).set('Authorization', u.token).expect(200);
    expect(single.body.dueDate).toBe(due);
  });

  test('create todo without dueDate stores no due date', async () => {
    const u = await newUser(app);
    const res = await u.create({ title: 'no due' }).expect(201);
    expect(res.body.dueDate == null).toBe(true);
    const list = (await u.list().expect(200)).body;
    expect(list.find((t) => t.id === res.body.id).dueDate == null).toBe(true);
  });

  test('create todo with null or empty dueDate is treated as no due date', async () => {
    const u = await newUser(app);
    const a = await u.create({ title: 'null due', dueDate: null }).expect(201);
    const b = await u.create({ title: 'empty due', dueDate: '' }).expect(201);
    expect(a.body.dueDate == null).toBe(true);
    expect(b.body.dueDate == null).toBe(true);
  });

  test('update dueDate via PUT changes and persists it', async () => {
    const u = await newUser(app);
    const created = await u.create({ title: 'to update', dueDate: dayOffset(2) }).expect(201);
    const newDue = dayOffset(9);
    const res = await u.update(created.body.id, { title: 'to update', dueDate: newDue }).expect(200);
    expect(res.body.dueDate).toBe(newDue);
    const list = (await u.list().expect(200)).body;
    expect(list.find((t) => t.id === created.body.id).dueDate).toBe(newDue);
  });

  test('set dueDate on a todo that had none via PUT', async () => {
    const u = await newUser(app);
    const created = await u.create({ title: 'add later' }).expect(201);
    const due = dayOffset(1);
    const res = await u.update(created.body.id, { title: 'add later', dueDate: due }).expect(200);
    expect(res.body.dueDate).toBe(due);
  });

  test('clear dueDate via PUT with null removes it and persists', async () => {
    const u = await newUser(app);
    const created = await u.create({ title: 'to clear', dueDate: dayOffset(3) }).expect(201);
    const res = await u.update(created.body.id, { title: 'to clear', dueDate: null }).expect(200);
    expect(res.body.dueDate == null).toBe(true);
    const list = (await u.list().expect(200)).body;
    expect(list.find((t) => t.id === created.body.id).dueDate == null).toBe(true);
  });

  test('clear dueDate via PUT with empty string removes it', async () => {
    const u = await newUser(app);
    const created = await u.create({ title: 'to clear 2', dueDate: dayOffset(3) }).expect(201);
    const res = await u.update(created.body.id, { title: 'to clear 2', dueDate: '' }).expect(200);
    expect(res.body.dueDate == null).toBe(true);
  });

  test('cleared dueDate todo no longer appears in due-based filters', async () => {
    const u = await newUser(app);
    const created = await u.create({ title: 'cleared', dueDate: dayOffset(-2) }).expect(201);
    expect(await u.titles('?filter=overdue')).toEqual(['cleared']);
    await u.update(created.body.id, { title: 'cleared', dueDate: null }).expect(200);
    expect(await u.titles('?filter=overdue')).toEqual([]);
    expect(await u.titles('?filter=dueSoon')).toEqual([]);
  });

  test('PUT without dueDate field leaves the existing due date unchanged', async () => {
    const u = await newUser(app);
    const due = dayOffset(4);
    const created = await u.create({ title: 'keep', dueDate: due }).expect(201);
    const res = await u.update(created.body.id, { title: 'keep renamed' }).expect(200);
    expect(res.body.dueDate).toBe(due);
  });
});

describe('CAP-17 AC1: dueDate validation', () => {
  const invalid = [
    ['malformed text', 'not-a-date'],
    ['wrong separator / order', '12/25/2026'],
    ['missing zero padding', '2026-1-1'],
    ['impossible date 2026-02-30', '2026-02-30'],
    ['non-leap Feb 29', '2026-02-29'],
    ['day 31 in 30-day month', '2026-04-31'],
    ['month 13', '2026-13-01'],
    ['month 00', '2026-00-10'],
    ['day 00', '2026-01-00'],
    ['datetime string', '2026-12-31T10:00:00Z'],
    ['number', 20261231],
    ['boolean', true],
    ['object', { a: 1 }],
  ];

  test.each(invalid)('POST rejects invalid dueDate (%s) with 400 and clear message', async (_name, value) => {
    const u = await newUser(app);
    const res = await u.create({ title: 'bad due', dueDate: value }).expect(400);
    expect(res.body.error).toBe(DUE_DATE_ERROR);
    expect(await u.titles()).not.toContain('bad due');
  });

  test('PUT rejects invalid dueDate with 400 and leaves the todo unchanged', async () => {
    const u = await newUser(app);
    const due = dayOffset(6);
    const created = await u.create({ title: 'stable', dueDate: due }).expect(201);
    const res = await u.update(created.body.id, { title: 'changed', dueDate: '2026-02-30' }).expect(400);
    expect(res.body.error).toBe(DUE_DATE_ERROR);
    const list = (await u.list().expect(200)).body;
    const t = list.find((x) => x.id === created.body.id);
    expect(t.title).toBe('stable');
    expect(t.dueDate).toBe(due);
  });

  test('valid edge dates are accepted (leap day, year end)', async () => {
    const u = await newUser(app);
    await u.create({ title: 'leap', dueDate: '2028-02-29' }).expect(201);
    await u.create({ title: 'year end', dueDate: '2026-12-31' }).expect(201);
  });

  test('missing title still returns generic 400 (existing validation unchanged)', async () => {
    const u = await newUser(app);
    const res = await u.create({ title: '' }).expect(400);
    expect(res.body.error).toBe('Invalid input');
  });
});

describe('CAP-17 AC2: Overdue filter', () => {
  test('overdue returns only todos strictly before today; excludes today, tomorrow and no-due-date', async () => {
    const u = await newUser(app);
    await u.create({ title: 'yesterday', dueDate: dayOffset(-1) }).expect(201);
    await u.create({ title: 'long ago', dueDate: dayOffset(-30) }).expect(201);
    await u.create({ title: 'today', dueDate: dayOffset(0) }).expect(201);
    await u.create({ title: 'tomorrow', dueDate: dayOffset(1) }).expect(201);
    await u.create({ title: 'no due' }).expect(201);
    expect(await u.titles('?filter=overdue')).toEqual(['long ago', 'yesterday']);
  });

  test('overdue excludes the default welcome todo that has no due date', async () => {
    const u = await newUser(app);
    expect(await u.titles('?filter=overdue')).toEqual([]);
    expect(await u.titles()).toContain('Welcome to your To-Do List!');
  });
});

describe('CAP-17 AC2: Due soon filter (default N = 7)', () => {
  test('due soon includes today through today+7 inclusive and excludes beyond the window', async () => {
    const u = await newUser(app);
    await u.create({ title: 'yesterday', dueDate: dayOffset(-1) }).expect(201);
    await u.create({ title: 'today', dueDate: dayOffset(0) }).expect(201);
    await u.create({ title: 'tomorrow', dueDate: dayOffset(1) }).expect(201);
    await u.create({ title: 'edge N', dueDate: dayOffset(DEFAULT_N) }).expect(201);
    await u.create({ title: 'edge N+1', dueDate: dayOffset(DEFAULT_N + 1) }).expect(201);
    await u.create({ title: 'far future', dueDate: dayOffset(60) }).expect(201);
    await u.create({ title: 'no due' }).expect(201);
    expect(await u.titles('?filter=dueSoon')).toEqual(['edge N', 'today', 'tomorrow']);
  });

  test('due soon and overdue never overlap', async () => {
    const u = await newUser(app);
    for (const n of [-2, -1, 0, 1, 7, 8]) await u.create({ title: `d${n}`, dueDate: dayOffset(n) }).expect(201);
    const soon = await u.titles('?filter=dueSoon');
    const over = await u.titles('?filter=overdue');
    expect(soon.filter((t) => over.includes(t))).toEqual([]);
    expect(soon).toEqual(['d0', 'd1', 'd7']);
    expect(over).toEqual(['d-1', 'd-2']);
  });
});

describe('CAP-17 AC2: Due soon window uses configured N when present', () => {
  const originalEnv = process.env.DUE_SOON_DAYS;
  afterEach(() => {
    if (originalEnv === undefined) delete process.env.DUE_SOON_DAYS;
    else process.env.DUE_SOON_DAYS = originalEnv;
    jest.resetModules();
  });

  function loadAppWith(value) {
    jest.resetModules();
    if (value === undefined) delete process.env.DUE_SOON_DAYS;
    else process.env.DUE_SOON_DAYS = value;
    return require('../../todoServer');
  }

  test('DUE_SOON_DAYS=3 makes the window today..today+3 inclusive', async () => {
    const cfgApp = loadAppWith('3');
    const u = await newUser(cfgApp);
    await u.create({ title: 'N edge', dueDate: dayOffset(3) }).expect(201);
    await u.create({ title: 'N+1', dueDate: dayOffset(4) }).expect(201);
    await u.create({ title: 'today', dueDate: dayOffset(0) }).expect(201);
    expect(await u.titles('?filter=dueSoon')).toEqual(['N edge', 'today']);
  });

  test.each([['abc'], ['-2'], ['2.5'], ['']])('invalid DUE_SOON_DAYS=%j falls back to 7', async (value) => {
    const cfgApp = loadAppWith(value);
    const u = await newUser(cfgApp);
    await u.create({ title: 'N edge', dueDate: dayOffset(7) }).expect(201);
    await u.create({ title: 'N+1', dueDate: dayOffset(8) }).expect(201);
    expect(await u.titles('?filter=dueSoon')).toEqual(['N edge']);
  });
});

describe('CAP-17 AC2: completed todos in due-based filters (consistent with existing behavior)', () => {
  test('completed overdue todo is still listed by overdue, same as it is listed by the All view', async () => {
    const u = await newUser(app);
    const created = await u.create({ title: 'done but late', dueDate: dayOffset(-3) }).expect(201);
    await u.toggle(created.body.id).expect(200);
    expect(await u.titles()).toContain('done but late');
    expect(await u.titles('?filter=overdue')).toContain('done but late');
  });

  test('completed due-soon todo is still listed by due soon', async () => {
    const u = await newUser(app);
    const created = await u.create({ title: 'done soon', dueDate: dayOffset(2) }).expect(201);
    await u.toggle(created.body.id).expect(200);
    expect(await u.titles('?filter=dueSoon')).toContain('done soon');
  });
});

describe('CAP-17: regression of existing behavior', () => {
  test('filter=active and filter=completed still work when some todos have a dueDate', async () => {
    const u = await newUser(app);
    const a = await u.create({ title: 'active due', dueDate: dayOffset(1) }).expect(201);
    const c = await u.create({ title: 'completed due', dueDate: dayOffset(-1) }).expect(201);
    await u.create({ title: 'active plain' }).expect(201);
    await u.toggle(c.body.id).expect(200);
    expect(a.body.completed).toBe(false);

    const active = await u.titles('?filter=active');
    const completed = await u.titles('?filter=completed');
    expect(active).toEqual(expect.arrayContaining(['active due', 'active plain']));
    expect(active).not.toContain('completed due');
    expect(completed).toEqual(['completed due']);
  });

  test('empty filter value and filter=all return every todo', async () => {
    const u = await newUser(app);
    await u.create({ title: 'one', dueDate: dayOffset(1) }).expect(201);
    await u.create({ title: 'two' }).expect(201);
    const expected = ['Welcome to your To-Do List!', 'one', 'two'].sort();
    expect(await u.titles('?filter=')).toEqual(expected);
    expect(await u.titles('?filter=all')).toEqual(expected);
  });

  test('search and sort still work together with due-based filters', async () => {
    const u = await newUser(app);
    await u.create({ title: 'beta report', dueDate: dayOffset(1) }).expect(201);
    await u.create({ title: 'alpha report', dueDate: dayOffset(2) }).expect(201);
    await u.create({ title: 'gamma other', dueDate: dayOffset(3) }).expect(201);
    const res = await u.list('?filter=dueSoon&search=report&sort=title').expect(200);
    expect(res.body.map((t) => t.title)).toEqual(['alpha report', 'beta report']);
  });

  test('CRUD cycle: create, toggle, delete still works with dueDate present', async () => {
    const u = await newUser(app);
    const created = await u.create({ title: 'cycle', dueDate: dayOffset(1) }).expect(201);
    const toggled = await u.toggle(created.body.id).expect(200);
    expect(toggled.body.completed).toBe(true);
    expect(toggled.body.dueDate).toBe(dayOffset(1));
    await u.remove(created.body.id).expect(200);
    expect(await u.titles()).not.toContain('cycle');
  });

  test('due-based filters only return the requesting user\'s todos', async () => {
    const a = await newUser(app);
    const b = await newUser(app);
    await a.create({ title: 'a overdue', dueDate: dayOffset(-1) }).expect(201);
    await b.create({ title: 'b overdue', dueDate: dayOffset(-1) }).expect(201);
    expect(await a.titles('?filter=overdue')).toEqual(['a overdue']);
    expect(await b.titles('?filter=overdue')).toEqual(['b overdue']);
  });

  test('due-based filters require authentication', async () => {
    await request(app).get('/todos?filter=overdue').expect(401);
    await request(app).get('/todos?filter=dueSoon').expect(401);
  });
});
