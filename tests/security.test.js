import { encryptAES, decryptAES, hashValue, maskMobile } from '../src/utils/security.js';

describe('security utilities', () => {
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef';
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'unit-test-secret';
  });

  test('encryptAES and decryptAES round trip the original plain text', () => {
    const plainText = 'Sensitive Value 123!';
    const cipherText = encryptAES(plainText);

    expect(cipherText).not.toEqual(plainText);

    const decrypted = decryptAES(cipherText);
    expect(decrypted).toEqual(plainText);
  });

  test('hashValue produces deterministic SHA-256 HMAC', () => {
    const value = 'lookup-key';
    const firstHash = hashValue(value);
    const secondHash = hashValue(value);

    expect(firstHash).toEqual(secondHash);

    const differentHash = hashValue('lookup-key-2');
    expect(differentHash).not.toEqual(firstHash);
  });

  test('maskMobile preserves country code and last four digits', () => {
    expect(maskMobile('+1 (555) 123-4567')).toEqual('+1 ******4567');
    expect(maskMobile('9876543210')).toEqual('******3210');
  expect(maskMobile('+44 7700 900123')).toEqual('+44 ******0123');
    expect(maskMobile('1234')).toEqual('1234');
  });
});
