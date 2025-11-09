import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit IV recommended for GCM

const resolveKey = () => {
  const secret = process.env.ENCRYPTION_KEY;

  if (!secret) {
    throw new Error('ENCRYPTION_KEY is not configured');
  }

  return createHash('sha256').update(secret).digest();
};

export const encrypt = (plainText) => {
  if (plainText === undefined || plainText === null) {
    throw new Error('No plain text provided for encryption');
  }

  const key = resolveKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(String(plainText), 'utf8'),
    cipher.final()
  ]);

  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
};

export const decrypt = (cipherText) => {
  if (!cipherText) {
    throw new Error('No cipher text provided for decryption');
  }

  const [ivHex, authTagHex, dataHex] = cipherText.split(':');

  if (!ivHex || !authTagHex || !dataHex) {
    throw new Error('Invalid cipher text format');
  }

  const key = resolveKey();
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final()
  ]);

  return decrypted.toString('utf8');
};

export const maskMobile = (mobile) => {
  if (!mobile) {
    return '';
  }

  const digitsOnly = mobile.replace(/\D/g, '');

  if (digitsOnly.length <= 4) {
    return digitsOnly;
  }

  const maskedSection = '*'.repeat(digitsOnly.length - 4);
  const visibleSection = digitsOnly.slice(-4);

  return `${maskedSection}${visibleSection}`;
};

export default {
  encrypt,
  decrypt,
  maskMobile
};
