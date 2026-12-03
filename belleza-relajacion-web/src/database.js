const fs = require('fs');
const path = require('path');

async function initializeDatabase(pool) {
  const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  await pool.query(schema);
}

module.exports = { initializeDatabase };
