import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { ThemeService } from '../../shared/services/theme.service';

@Component({
  selector: 'app-landing-page',
  templateUrl: './landing-page.component.html',
  styleUrls: ['./landing-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingPageComponent {
  mobileMenuOpen = false;

  constructor(private router: Router, public theme: ThemeService) {}

  toggleTheme(): void {
    this.theme.toggleMode();
  }

  navigateToLogin(): void {
    this.router.navigate(['/auth/login']);
  }
}