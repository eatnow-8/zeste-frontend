import { AfterViewInit, DestroyRef, Directive, ElementRef, HostListener, Input, OnInit, Optional, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgControl } from '@angular/forms';

/**
 * Mask Input Directive
 * Masks input value on blur and shows real value on focus
 * Usage: <input matInput [appMaskInput]="'email'" formControlName="email">
 */
@Directive({
  selector: '[appMaskInput]',
  standalone: true
})
export class MaskInputDirective implements OnInit, AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);
  @Input('appMaskInput') maskType: 'email' | 'phone' | 'aadhar' | 'pan' = 'email';

  constructor(
    private el: ElementRef<HTMLInputElement>,
    @Optional() private control: NgControl
  ) {}

  ngOnInit() {
    // Initial mask after a short delay to ensure value is loaded
    setTimeout(() => this.applyMask(), 100);
  }

  ngAfterViewInit() {
    // A value set from code (load, cancel, save) is shown raw until re-masked.
    this.control?.valueChanges?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (document.activeElement !== this.el.nativeElement) this.applyMask();
    });
  }

  @HostListener('focus') onFocus() {
    // Show original value from form control
    if (this.control) {
      this.el.nativeElement.value = this.control.value || '';
    }
  }

  @HostListener('blur') onBlur() {
    this.applyMask();
  }

  private applyMask() {
    const value = this.control ? this.control.value : this.el.nativeElement.value;
    if (!value) return;

    let masked = String(value);
    switch (this.maskType) {
      case 'email':
        const [user, domain] = masked.split('@');
        if (domain) {
          masked = user.length <= 2 
            ? `${user[0]}***@${domain}` 
            : `${user[0]}${'*'.repeat(user.length - 2)}${user[user.length - 1]}@${domain}`;
        }
        break;
      case 'phone':
        const cleanPhone = masked.replace(/\D/g, '');
        masked = cleanPhone.length >= 10 
          ? `${cleanPhone.slice(0, 2)}******${cleanPhone.slice(-2)}` 
          : masked;
        break;
      case 'aadhar':
        const cleanAadhar = masked.replace(/\D/g, '');
        masked = cleanAadhar.length >= 12 
          ? `XXXX XXXX ${cleanAadhar.slice(-4)}` 
          : masked;
        break;
      case 'pan':
        masked = masked.length >= 10 
          ? `XXXXX${masked.slice(5, 9)}${masked.slice(-1)}` 
          : masked;
        break;
    }
    this.el.nativeElement.value = masked;
  }
}
