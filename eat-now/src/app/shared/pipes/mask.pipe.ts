import { Pipe, PipeTransform } from '@angular/core';

/**
 * Mask Pipe
 * Masks sensitive information like Email, Phone, Aadhar, and PAN
 * Usage: {{ value | mask: 'email' }}
 */
@Pipe({
  name: 'mask',
  standalone: true
})
export class MaskPipe implements PipeTransform {
  transform(value: any, type: 'email' | 'phone' | 'aadhar' | 'pan'): string {
    if (!value) return '';
    const strValue = String(value);

    switch (type) {
      case 'email':
        const [user, domain] = strValue.split('@');
        if (!domain) return strValue;
        if (user.length <= 2) return `${user[0]}***@${domain}`;
        return `${user[0]}${'*'.repeat(user.length - 2)}${user[user.length - 1]}@${domain}`;

      case 'phone':
        const cleanPhone = strValue.replace(/\D/g, '');
        if (cleanPhone.length < 10) return strValue;
        return `${cleanPhone.slice(0, 2)}******${cleanPhone.slice(-2)}`;

      case 'aadhar':
        const cleanAadhar = strValue.replace(/\D/g, '');
        if (cleanAadhar.length < 12) return strValue;
        return `XXXX XXXX ${cleanAadhar.slice(-4)}`;

      case 'pan':
        if (strValue.length < 10) return strValue;
        return `XXXXX${strValue.slice(5, 9)}${strValue.slice(-1)}`;

      default:
        return strValue;
    }
  }
}
