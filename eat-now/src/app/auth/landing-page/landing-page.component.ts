import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { ThemeService } from '../../shared/services/theme.service';

@Component({
  selector: 'app-landing-page',
  templateUrl: './landing-page.component.html',
  styleUrls: ['./landing-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingPageComponent implements AfterViewInit, OnDestroy {
  mobileMenuOpen = false;
  private observer?: IntersectionObserver;

  constructor(private router: Router, public theme: ThemeService, private host: ElementRef<HTMLElement>) {}

  ngAfterViewInit(): void {
    const items = this.host.nativeElement.querySelectorAll<HTMLElement>('.reveal');
    // Without IntersectionObserver (or with reduced motion) show everything straight away.
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      items.forEach(el => el.classList.add('in-view'));
      return;
    }
    this.observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in-view');
        this.observer?.unobserve(entry.target);
      });
    }, { threshold: 0.15 });
    items.forEach(el => this.observer?.observe(el));
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  toggleTheme(): void {
    this.theme.toggleMode();
  }

  /** Smooth-scrolls to a section; the section's scroll-margin keeps it clear of the sticky header. */
  scrollTo(id: string, event: Event): void {
    event.preventDefault();
    this.host.nativeElement.querySelector(`#${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  navigateToLogin(): void {
    this.router.navigate(['/auth/login']);
  }

  /** Owners sign up from the website; the sign-in page also links there. */
  navigateToRegister(): void {
    this.router.navigate(['/auth/register']);
  }
}
