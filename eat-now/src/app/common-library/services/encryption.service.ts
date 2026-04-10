import { Injectable } from '@angular/core';
import * as CryptoJS from 'crypto-js';

/**
 * EncryptionService
 *
 * Cross-cutting infrastructure service for AES encryption/decryption.
 * Lives in common-library because it is consumed by auth, core, and feature
 * modules alike — it has no dependency on any feature-specific code.
 *
 * SECURITY NOTE: The secret key below is a placeholder. In production,
 * retrieve the encryption key from a backend endpoint or environment variable
 * that is NOT bundled into the client JS. Hardcoded keys are an OWASP finding.
 *
 * TODO (Security): Replace hardcoded key with a runtime key fetched from
 * /api/crypto/key (protected by the auth token) before any encryption call.
 */
@Injectable({
  providedIn: 'root'
})
export class EncryptionService {

  /**
   * TODO: Move this key to environment configuration or a secure key-management
   * service. Do NOT commit real production keys to source control.
   */
  private readonly secretKey = 'TOUISS#$f5345c8c9fd30cb9CHK3097#';

  encrypt(text: string): string | null {
    try {
      const key = CryptoJS.enc.Utf8.parse(this.secretKey);
      const encrypted = CryptoJS.AES.encrypt(text, key, {
        mode: CryptoJS.mode.ECB,
        padding: CryptoJS.pad.Pkcs7
      });
      return encrypted.toString();
    } catch (e) {
      console.error('EncryptionService: Error while encrypting:', e);
      return null;
    }
  }

  decrypt(ciphertext: string): string | null {
    try {
      const key = CryptoJS.enc.Utf8.parse(this.secretKey);
      const decrypted = CryptoJS.AES.decrypt(ciphertext, key, {
        mode: CryptoJS.mode.ECB,
        padding: CryptoJS.pad.Pkcs7
      });
      return decrypted.toString(CryptoJS.enc.Utf8);
    } catch (e) {
      console.error('EncryptionService: Error while decrypting:', e);
      return null;
    }
  }
}
