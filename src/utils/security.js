import { createCipheriv, createDecipheriv, randomBytes, createHash, createHmac } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96 bits for AES-GCM

const requireEnv = (name) => {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is not configured in the environment.`);
  }

  return value;
};

const deriveKey = (secret) => createHash('sha256').update(secret, 'utf8').digest();

export const encryptAES = (plainText) => {
  if (plainText === undefined || plainText === null) {
    throw new Error('Plain text is required for encryption.');
  }

  const secret = requireEnv('ENCRYPTION_KEY');
  const key = deriveKey(secret);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(String(plainText), 'utf8'),
    cipher.final()
  ]);

  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
};

export const decryptAES = (cipherText) => {
  if (!cipherText) {
    throw new Error('Cipher text is required for decryption.');
  }

  const parts = cipherText.split(':');

  if (parts.length !== 3) {
    throw new Error('Cipher text format is invalid.');
  }

  const [ivHex, authTagHex, dataHex] = parts;
  const secret = requireEnv('ENCRYPTION_KEY');
  const key = deriveKey(secret);
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));

  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final()
  ]);

  return decrypted.toString('utf8');
};

export const hashValue = (value) => {
  if (value === undefined || value === null) {
    throw new Error('Value is required for hashing.');
  }

  const secret = process.env.HASH_KEY || process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('No hashing secret configured (set HASH_KEY or JWT_SECRET).');
  }

  return createHmac('sha256', secret).update(String(value), 'utf8').digest('hex');
};

const sanitizeDigits = (input) => (input || '').replace(/\D/g, '');

const extractCountryCode = (input) => {
  if (!input) {
    return '';
  }

  const trimmed = input.trim();
  const match = trimmed.match(/^\+(\d{1,3})/);
  return match ? `+${match[1]}` : '';
};

export const maskMobile = (mobile) => {
  if (!mobile) {
    return '';
  }

  const countryCode = extractCountryCode(mobile);
  const digits = sanitizeDigits(mobile);
  const countryDigitsLength = sanitizeDigits(countryCode).length;
  const localDigits = digits.slice(countryDigitsLength);

  if (localDigits.length === 0) {
    return countryCode || digits;
  }

  if (localDigits.length <= 4) {
    return `${countryCode}${countryCode && localDigits ? ' ' : ''}${localDigits}`.trim();
  }

  const maskedSection = '*'.repeat(localDigits.length - 4);
  const visibleSection = localDigits.slice(-4);
  const maskedLocal = `${maskedSection}${visibleSection}`;

  return `${countryCode}${countryCode ? ' ' : ''}${maskedLocal}`.trim();
};

export default {
  encryptAES,
  decryptAES,
  hashValue,
  maskMobile
};
