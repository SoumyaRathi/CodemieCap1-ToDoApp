// Point the app at throw-away data files so real users/todos/sessions JSON is never touched.
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cap17-api-'));
process.env.QA_DATA_DIR = dir;
process.env.TODOS_FILE = path.join(dir, 'todos.json');
process.env.USERS_FILE = path.join(dir, 'users.json');
process.env.SESSIONS_FILE = path.join(dir, 'sessions.json');
delete process.env.DUE_SOON_DAYS;
