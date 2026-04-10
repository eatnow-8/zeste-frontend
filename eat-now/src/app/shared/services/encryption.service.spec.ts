import { TestBed } from '@angular/core/testing';
import { EncryptionService } from './encryption.service';

describe('EncryptionService', () => {
  let service: EncryptionService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(EncryptionService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('encrypt() should return a non-empty string for valid input', () => {
    const result = service.encrypt('hello world');
    expect(result).toBeTruthy();
    expect(typeof result).toBe('string');
  });

  it('encrypt() result should differ from the original text', () => {
    const plainText = 'secretPassword123';
    const encrypted = service.encrypt(plainText);
    expect(encrypted).not.toBe(plainText);
  });

  it('decrypt() should recover the original plaintext', () => {
    const original = 'TestPassword@2024';
    const encrypted = service.encrypt(original);
    expect(encrypted).toBeTruthy();
    const decrypted = service.decrypt(encrypted!);
    expect(decrypted).toBe(original);
  });

  it('encrypt() then decrypt() should be symmetric for multiple strings', () => {
    const inputs = ['admin@123', 'hostelKey!', 'user123', 'P@ssw0rd'];
    for (const input of inputs) {
      const encrypted = service.encrypt(input);
      expect(encrypted).toBeTruthy();
      const decrypted = service.decrypt(encrypted!);
      expect(decrypted).toBe(input);
    }
  });

  it('two encryptions of the same text should produce the same ciphertext (ECB mode)', () => {
    const text = 'consistentInput';
    const enc1 = service.encrypt(text);
    const enc2 = service.encrypt(text);
    expect(enc1).toBe(enc2);
  });

  it('encrypt() should return a base64-like string', () => {
    const result = service.encrypt('test');
    expect(result).toMatch(/^[A-Za-z0-9+/=]+$/);
  });

  it('different inputs should produce different ciphertexts', () => {
    const enc1 = service.encrypt('password1');
    const enc2 = service.encrypt('password2');
    expect(enc1).not.toBe(enc2);
  });
});
