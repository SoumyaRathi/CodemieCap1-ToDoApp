const { defineConfig, devices } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 3101;
const dataDir = path.join(os.tmpdir(), 'cap17-e2e-data');
fs.mkdirSync(dataDir, { recursive: true });

module.exports = defineConfig({
  testDir: './qa/e2e',
  testMatch: '**/*.spec.js',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30000,
  reporter: [['list'], ['html', { outputFolder: 'qa/playwright-report', open: 'never' }], ['json', { outputFile: 'qa/playwright-results.json' }]],
  globalTeardown: require.resolve('./qa/e2e/global-teardown.js'),
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node todoServer.js',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 30000,
    env: {
      PORT: String(PORT),
      TODOS_FILE: path.join(dataDir, 'todos.json'),
      USERS_FILE: path.join(dataDir, 'users.json'),
      SESSIONS_FILE: path.join(dataDir, 'sessions.json'),
    },
  },
});
