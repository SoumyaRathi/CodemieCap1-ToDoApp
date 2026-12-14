const fs = require('fs');
const os = require('os');
const path = require('path');

module.exports = async () => {
  fs.rmSync(path.join(os.tmpdir(), 'cap17-e2e-data'), { recursive: true, force: true });
};
