require('dotenv').config();

const {
  DATABASE_URL,
  DB_HOST = '127.0.0.1',
  DB_PORT = '3306',
  DB_NAME = 'benefit_illustration',
  DB_USER = 'root',
  DB_PASS = ''
} = process.env;

const buildMysqlUrl = () => {
  const user = encodeURIComponent(DB_USER);
  const password = DB_PASS ? `:${encodeURIComponent(DB_PASS)}` : '';
  return `mysql://${user}${password}@${DB_HOST}:${DB_PORT}/${DB_NAME}`;
};

const connectionUrl = DATABASE_URL || buildMysqlUrl();

if (!DATABASE_URL) {
  const redacted = connectionUrl.replace(/(mysql:\/\/[^:]+:)[^@]+(@)/, '$1****$2');
  console.warn(`DATABASE_URL is not set. Falling back to derived connection for CLI commands: ${redacted}`);
}

const baseConfig = {
  url: connectionUrl,
  dialect: 'mysql'
};

module.exports = {
  development: baseConfig,
  test: baseConfig,
  production: baseConfig
};
