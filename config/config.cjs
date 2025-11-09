require('dotenv').config();

const { DATABASE_URL } = process.env;

const fallbackUrl = 'mysql://root:password@localhost:3306/benefit_illustration';

if (!DATABASE_URL) {
  console.warn('DATABASE_URL is not set. Falling back to local connection for CLI commands.');
}

const baseConfig = {
  url: DATABASE_URL || fallbackUrl,
  dialect: 'mysql'
};

module.exports = {
  development: baseConfig,
  test: baseConfig,
  production: baseConfig
};
