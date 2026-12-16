const express = require("express");
const bodyParser = require("body-parser");
const fs = require("fs");
const cors = require("cors");
const path = require("path");
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static('public'));
app.use(bodyParser.json());
app.use(cors());

const TODOS_FILE = process.env.TODOS_FILE || path.join(__dirname, 'todos.json');
const USERS_FILE = process.env.USERS_FILE || path.join(__dirname, 'users.json');
const SESSIONS_FILE = process.env.SESSIONS_FILE || path.join(__dirname, 'sessions.json');

function readTodos() {
  try {
    const data = fs.readFileSync(TODOS_FILE, "utf8");
    return JSON.parse(data);
  } catch (err) {
    return [];
  }
}

function writeTodos(todos, res = null) {
  try {
    fs.writeFileSync(TODOS_FILE, JSON.stringify(todos, null, 2));
    return true;
  } catch (err) {
    console.error('Failed to write todos.json:', err);
    if (res) res.status(500).json({ error: 'Failed to write todos file.' });
    return false;
  }
}

function readUsers() {
  try {
    const data = fs.readFileSync(USERS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    return [];
  }
}
function writeUsers(users) {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
    return true;
  } catch (err) {
    console.error('Failed to write users.json:', err);
    return false;
  }
}
function readSessions() {
  try {
    const data = fs.readFileSync(SESSIONS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    return {};
  }
}
function writeSessions(sessions) {
  try {
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessions, null, 2));
    return true;
  } catch (err) {
    console.error('Failed to write sessions.json:', err);
    return false;
  }
}
// Stage every file as <file>.tmp first, then rename into place, so a failed write never leaves truncated JSON
function writeJsonFilesAtomically(entries) {
  const staged = [];
  try {
    for (const { file, data } of entries) {
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
      staged.push({ file, tmp });
    }
    for (const { file, tmp } of staged) fs.renameSync(tmp, file);
    return true;
  } catch (err) {
    console.error('Failed to write JSON files atomically:', err);
    for (const { tmp } of staged) {
      try { fs.unlinkSync(tmp); } catch (e) { /* already renamed or missing */ }
    }
    return false;
  }
}
function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}
function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}
function getUserIdFromToken(req) {
  const auth = req.headers['authorization'];
  if (!auth) return null;
  const sessions = readSessions();
  return sessions[auth] || null;
}

const DUE_DATE_ERROR = 'Invalid dueDate. Expected YYYY-MM-DD.';
const DEFAULT_DUE_SOON_DAYS = 7;

// N for "Due soon": DUE_SOON_DAYS env var when it is a non-negative integer, otherwise 7 (no other config exists)
function resolveDueSoonDays(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) return DEFAULT_DUE_SOON_DAYS;
  const n = Number(raw.trim());
  return Number.isSafeInteger(n) && n <= 3650 ? n : DEFAULT_DUE_SOON_DAYS;
}
const DUE_SOON_DAYS = resolveDueSoonDays(process.env.DUE_SOON_DAYS);

function isBlankDueDate(dueDate) {
  return dueDate === undefined || dueDate === null || dueDate === '';
}

// dueDate is optional; when present must be a real calendar date in YYYY-MM-DD form
function isValidDueDate(dueDate) {
  if (isBlankDueDate(dueDate)) return true;
  if (typeof dueDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return false;
  const [y, m, d] = dueDate.split('-').map(Number);
  const local = new Date(y, m - 1, d);
  local.setFullYear(y); // years 0-99 would otherwise map to 1900-1999
  return local.getFullYear() === y && local.getMonth() === m - 1 && local.getDate() === d;
}

function formatLocalDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function validateTodoInput(todo) {
  if (!todo.title || typeof todo.title !== 'string' || todo.title.trim() === '') return false;
  if (!todo.description || typeof todo.description !== 'string') return false;
  if (typeof todo.completed !== 'boolean') return false;
  if (!isValidDueDate(todo.dueDate)) return false;
  return true;
}

// Signup
app.post('/signup', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email, and password required.' });
  const users = readUsers();
  if (users.find(u => u.email === email)) return res.status(409).json({ error: 'Email already exists.' });
  const user = { id: users.length > 0 ? users[users.length-1].id + 1 : 1, name, email, password: hashPassword(password) };
  users.push(user);
  writeUsers(users);
  // Add default todo for new user
  const todos = readTodos();
  if (!todos.some(t => t.userId === user.id)) {
    todos.push({
      id: todos.length > 0 ? todos[todos.length - 1].id + 1 : 1,
      userId: user.id,
      title: 'Welcome to your To-Do List!',
      description: 'This is your first todo. You can edit or delete it.',
      completed: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    writeTodos(todos);
  }
  res.status(201).json({ message: 'Signup successful.' });
});
// Login
app.post('/login', (req, res) => {
  const { email, password } = req.body;
  const users = readUsers();
  const user = users.find(u => u.email === email && u.password === hashPassword(password));
  if (!user) return res.status(401).json({ error: 'Invalid credentials.' });
  const token = generateToken();
  const sessions = readSessions();
  sessions[token] = user.id;
  writeSessions(sessions);
  res.status(200).json({ token, name: user.name, email: user.email });
});
// Logout
app.post('/logout', (req, res) => {
  const auth = req.headers['authorization'];
  if (!auth) return res.status(400).json({ error: 'No token provided.' });
  const sessions = readSessions();
  delete sessions[auth];
  writeSessions(sessions);
  res.status(200).json({ message: 'Logged out.' });
});

// Middleware for auth
function requireAuth(req, res, next) {
  const userId = getUserIdFromToken(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  if (!readUsers().some(u => u.id === userId)) {
    const sessions = readSessions();
    delete sessions[req.headers['authorization']];
    writeSessions(sessions);
    return res.status(401).json({ error: 'Unauthorized' });
  }
  req.userId = userId;
  next();
}

// DELETE /account - Delete the authenticated user, their todos, and all their sessions
app.delete('/account', requireAuth, (req, res) => {
  const users = readUsers();
  const todos = readTodos();
  const sessions = readSessions();

  const newUsers = users.filter(u => u.id !== req.userId);
  const newTodos = todos.filter(t => t.userId !== req.userId);
  const newSessions = {};
  for (const [token, userId] of Object.entries(sessions)) {
    if (userId !== req.userId) newSessions[token] = userId;
  }

  const userExisted = newUsers.length !== users.length;
  const deletedTodosCount = todos.length - newTodos.length;
  const revokedSessionsCount = Object.keys(sessions).length - Object.keys(newSessions).length;

  // Sessions first, users last: a partial failure leaves a logged-out user who can simply retry
  const ok = writeJsonFilesAtomically([
    { file: SESSIONS_FILE, data: newSessions },
    { file: TODOS_FILE, data: newTodos },
    { file: USERS_FILE, data: newUsers },
  ]);
  if (!ok) return res.status(500).json({ error: 'Failed to delete account.' });

  res.status(200).json({
    message: userExisted ? 'Account deleted.' : 'Account already deleted.',
    deletedTodosCount,
    revokedSessionsCount,
  });
});

// GET /todos - Retrieve all todo items, with optional search/filter/sort
app.get('/todos', requireAuth, (req, res) => {
  let todos = readTodos().filter(t => t.userId === req.userId);
  const { search, filter, sort } = req.query;
  if (search) {
    const s = search.toLowerCase();
    todos = todos.filter(t => t.title.toLowerCase().includes(s) || t.description.toLowerCase().includes(s));
  }
  if (filter === 'completed') todos = todos.filter(t => t.completed);
  if (filter === 'active') todos = todos.filter(t => !t.completed);
  if (filter === 'overdue' || filter === 'dueSoon') {
    // Stored dueDate is a local calendar day (YYYY-MM-DD); compare as strings against local-day boundaries
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = formatLocalDate(today);
    const windowEnd = new Date(today);
    windowEnd.setDate(windowEnd.getDate() + DUE_SOON_DAYS);
    const windowEndStr = formatLocalDate(windowEnd);
    todos = todos.filter(t => {
      if (typeof t.dueDate !== 'string' || !t.dueDate) return false;
      return filter === 'overdue'
        ? t.dueDate < todayStr
        : t.dueDate >= todayStr && t.dueDate <= windowEndStr;
    });
  }
  if (sort === 'title') todos = todos.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === 'createdAt') todos = todos.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (sort === 'updatedAt') todos = todos.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  res.status(200).json(todos);
});

// GET /todos/:id - Retrieve a specific todo item by ID
app.get('/todos/:id', requireAuth, (req, res) => {
  const todoID = parseInt(req.params.id);
  const todos = readTodos();
  const todo = todos.find((x) => x.id === todoID && x.userId === req.userId);
  if (todo) {
    res.status(200).json(todo);
  } else {
    res.status(404).send({ error: 'Record Not Found!' });
  }
});

// POST /todos - Create a new todo item
app.post('/todos', requireAuth, (req, res) => {
  const todos = readTodos();
  const { title, description, completed, dueDate } = req.body;
  if (!isValidDueDate(dueDate)) {
    return res.status(400).json({ error: DUE_DATE_ERROR });
  }
  const newTodo = {
    id: todos.length > 0 ? todos[todos.length - 1].id + 1 : 1,
    userId: req.userId,
    title,
    description,
    completed: !!completed,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  if (!isBlankDueDate(dueDate)) newTodo.dueDate = dueDate;
  if (!validateTodoInput(newTodo)) {
    return res.status(400).json({ error: 'Invalid input' });
  }
  todos.push(newTodo);
  if (!writeTodos(todos, res)) return;
  res.status(201).json(newTodo);
});

// PUT /todos/:id - Update an existing todo item by ID
app.put('/todos/:id', requireAuth, (req, res) => {
  const todos = readTodos();
  const todoIndex = todos.findIndex((data) => data.id == req.params.id && data.userId === req.userId);
  if (todoIndex !== -1) {
    const { title, description, completed, dueDate } = req.body;
    if (!isValidDueDate(dueDate)) {
      return res.status(400).json({ error: DUE_DATE_ERROR });
    }
    const updatedTodo = {
      ...todos[todoIndex],
      title,
      description,
      completed: !!completed,
      updatedAt: new Date().toISOString(),
    };
    // null/'' clears the due date; undefined leaves it unchanged
    if (dueDate === null || dueDate === '') {
      delete updatedTodo.dueDate;
    } else if (dueDate !== undefined) {
      updatedTodo.dueDate = dueDate;
    }
    if (!validateTodoInput(updatedTodo)) {
      return res.status(400).json({ error: 'Invalid input' });
    }
    todos[todoIndex] = updatedTodo;
    if (!writeTodos(todos, res)) return;
    res.status(200).json(updatedTodo);
  } else {
    res.status(404).json({ error: 'Record not found...' });
  }
});

// PATCH /todos/:id/toggle - Toggle completion status
app.patch('/todos/:id/toggle', requireAuth, (req, res) => {
  const todos = readTodos();
  const todoIndex = todos.findIndex((data) => data.id == req.params.id && data.userId === req.userId);
  if (todoIndex !== -1) {
    todos[todoIndex].completed = !todos[todoIndex].completed;
    todos[todoIndex].updatedAt = new Date().toISOString();
    if (!writeTodos(todos, res)) return;
    res.status(200).json(todos[todoIndex]);
  } else {
    res.status(404).json({ error: 'Record not found...' });
  }
});

// DELETE /todos/:id - Delete a todo item by ID
app.delete('/todos/:id', requireAuth, (req, res) => {
  const todos = readTodos();
  const index = todos.findIndex((x) => x.id == req.params.id && x.userId === req.userId);
  if (index !== -1) {
    const deleted = todos.splice(index, 1);
    if (!writeTodos(todos, res)) return;
    res.status(200).json(deleted[0]);
  } else {
    res.status(404).json({ error: 'Record Not Found' });
  }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`App is listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
