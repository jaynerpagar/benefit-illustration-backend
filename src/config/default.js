import dotenv from 'dotenv';

dotenv.config();

const env = process.env.NODE_ENV || 'development';

const config = {
  env,
  server: {
    port: Number(process.env.PORT) || 3000
  },
  logging: {
    level: process.env.LOG_LEVEL || (env === 'production' ? 'info' : 'debug')
  },
  database: {
    url: process.env.DATABASE_URL,
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    name: process.env.DB_NAME || 'benefit_illustration',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || ''
  },
  security: {
    jwtSecret: process.env.JWT_SECRET,
    encryptionKey: process.env.ENCRYPTION_KEY,
    hashKey: process.env.HASH_KEY || process.env.JWT_SECRET,
    encryptionAlgorithm: 'aes-256-gcm'
  }
};

export default config;
