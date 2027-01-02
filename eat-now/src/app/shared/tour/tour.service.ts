import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Router } from '@angular/router';
import { LoginService } from '../../auth/login.service';

export interface TourStep { selector?: string; title: string; text: string; }
interface ScreenTour { id: string; url: RegExp; tenant: boolean; steps: TourStep[]; }

const TITLE = '.app-title, h1';
/** One short tour per screen and role. A step whose target is not on the page is skipped. */
const SCREEN_TOURS: ScreenTour[] = [
  // Tenant screens
  { id: 't-home', url: /\/core\/tenant\/home/, tenant: true, steps: [
    { title: 'Your home screen', text: 'Everything you need day to day is on this page.' },
    { selector: '.rent-due-card', title: 'Rent due', text: 'Your next rent amount and due date. Tap it to pay.' },
    { selector: '.quick-action', title: 'Quick actions', text: 'Shortcuts to the things tenants use most: complaints, meals, visitors and more.' } ] },
  { id: 't-menu', url: /\/core\/tenant\/menu/, tenant: true, steps: [
    { title: 'Food menu', text: 'See what the mess is serving.' },
    { selector: '.view-mode-tabs', title: 'Today or the week', text: 'Switch between today\'s menu and the whole week.' },
    { selector: '.type-filters', title: 'Filter', text: 'Show only the food types you eat, for example vegetarian.' } ] },
  { id: 't-mess', url: /\/core\/tenant\/mess/, tenant: true, steps: [
    { selector: TITLE, title: 'My meals', text: 'Tell the kitchen which meals you will eat, so food is not wasted and you are not charged for skipped meals where your hostel allows it.' } ] },
  { id: 't-pay', url: /\/core\/tenant\/pay-rent/, tenant: true, steps: [
    { title: 'Pay rent', text: 'Your rent, dues and receipts are here.' },
    { selector: '.summary-card', title: 'Summary', text: 'What you owe this month and what you have already paid.' },
    { selector: '.btn-primary-mobile', title: 'Pay now', text: 'Start a payment. You get a receipt when it succeeds.' },
    { selector: '.receipt-row', title: 'Receipts', text: 'Past payments, with receipts you can keep.' } ] },
  { id: 't-complaints', url: /\/core\/tenant\/complaints/, tenant: true, steps: [
    { title: 'Complaints', text: 'Report a problem such as water, electricity or cleaning, then follow it until it is fixed.' },
    { selector: '.status-summary-row', title: 'Status', text: 'How many complaints are open and how many are resolved.' } ] },
  { id: 't-visitors', url: /\/core\/tenant\/visitors/, tenant: true, steps: [
    { selector: TITLE, title: 'Visitors', text: 'Add a visitor before they arrive. The gate sees your pass and lets them in.' } ] },
  { id: 't-room-change', url: /\/core\/tenant\/room-change/, tenant: true, steps: [
    { selector: TITLE, title: 'Room change', text: 'Ask for a different room or bed. Your hostel approves or declines the request.' } ] },
  { id: 't-agreements', url: /\/core\/tenant\/agreements/, tenant: true, steps: [
    { selector: TITLE, title: 'Rent agreement', text: 'Read the terms your hostel sent, then sign with your finger. A signed copy is kept for you.' } ] },
  { id: 't-feedback', url: /\/core\/tenant\/feedback/, tenant: true, steps: [
    { selector: TITLE, title: 'Feedback', text: 'Rate your stay and tell the hostel what to improve.' } ] },
  { id: 't-announcements', url: /\/core\/tenant\/announcements/, tenant: true, steps: [
    { selector: TITLE, title: 'Announcements', text: 'Notices from your hostel. Urgent ones are marked.' } ] },
  { id: 't-profile', url: /\/core\/tenant\/profile/, tenant: true, steps: [
    { title: 'Your profile', text: 'Your room, stay details and links to agreements, visitors, room change and feedback. Use "Take a tour" here to replay the app tour.' } ] },
  // Owner, staff and CEO screens
  { id: 'o-dashboard', url: /\/core\/dashboard/, tenant: false, steps: [
    { title: 'Dashboard', text: 'Your hostel at a glance: occupancy, rent collected, dues and recent payments.' },
    { selector: '.stat-value', title: 'Key numbers', text: 'Click a card to open the page behind it.' } ] },
  { id: 'o-rooms', url: /\/core\/rooms/, tenant: false, steps: [
    { title: 'Rooms', text: 'Every room and bed, and who is staying in it.' },
    { selector: '.summary-tile', title: 'Totals', text: 'Beds in total, occupied and vacant.' },
    { selector: '.state-tab', title: 'Filter by state', text: 'Show only vacant, occupied or reserved beds.' },
    { selector: '.search-input-wrapper', title: 'Search', text: 'Find a room or tenant by name or number.' },
    { title: 'Add a tenant', text: 'Open a vacant bed to onboard a tenant there. The tenant gets a login by email.' } ] },
  { id: 'o-tenants', url: /\/core\/tenant\/management/, tenant: false, steps: [
    { title: 'Tenants', text: 'Everyone staying with you, with rent status, ID proof and deposit.' },
    { selector: '.tenant-stat-card', title: 'Overview', text: 'Active, paid and overdue tenants at a glance.' } ] },
  { id: 'o-complaints', url: /\/core\/operations\/complaints/, tenant: false, steps: [
    { title: 'Complaints', text: 'Tenant complaints land here. Open one to reply and change its status; the tenant is notified.' } ] },
  { id: 'o-announcements', url: /\/core\/operations\/announcements/, tenant: false, steps: [
    { title: 'Announcements', text: 'Post a notice to all tenants or a group. It appears in their app.' } ] },
  { id: 'o-payments', url: /\/core\/finance\/payments/, tenant: false, steps: [
    { title: 'Transactions', text: 'All rent and deposit payments. Use "Record payment" for cash or bank transfers.' } ] },
  { id: 'o-ledger', url: /\/core\/finance\/fee-ledger/, tenant: false, steps: [
    { title: 'Fee ledger', text: 'Charges and payments for one tenant. Pick a tenant to see their balance.' } ] },
  { id: 'o-expenses', url: /\/core\/finance\/expenses/, tenant: false, steps: [
    { title: 'Expenses', text: 'Record what the hostel spends, so profit is calculated correctly.' } ] },
  { id: 'o-agreements', url: /\/core\/agreements/, tenant: false, steps: [
    { title: 'Rent agreements', text: 'Create an agreement, send it to the tenant, and see when it is signed.' } ] },
  { id: 'o-visitors', url: /\/core\/visitors/, tenant: false, steps: [
    { title: 'Visitors', text: 'Passes created by tenants, and who has checked in or out.' } ] },
  { id: 'o-housekeeping', url: /\/core\/housekeeping/, tenant: false, steps: [
    { title: 'Housekeeping', text: 'Cleaning and repair tasks for rooms and common areas.' } ] },
  { id: 'o-reports', url: /\/core\/reports/, tenant: false, steps: [
    { title: 'Reports', text: 'Pick a report type, review the table, then download it or schedule it by email.' } ] },
  { id: 'o-features', url: /\/core\/hostel-features/, tenant: false, steps: [
    { title: 'Hostel features', text: 'Turn modules on or off, for example mess, visitors or agreements. Tenants only see what is on.' } ] }
];

/** Role-based first-login tour. A step whose target is not on screen is skipped, so one list serves phone and desktop. */
@Injectable({ providedIn: 'root' })
export class TourService {
  readonly steps$ = new BehaviorSubject<TourStep[] | null>(null);

  constructor(private login: LoginService, private router: Router) {}

  private key(id: string): string { return `oh-tour-done:${this.login.getUsername() ?? ''}:${id}`; }
  private get isTenant(): boolean { return this.login.hasRole('TENANT') || this.login.hasRole('ROLE_TENANT'); }
  private done(id: string): boolean { try { return !!localStorage.getItem(this.key(id)); } catch { return false; } }

  /** App tour, once per user and browser; `force` replays it. */
  start(force = false): void {
    if (!force && this.done('app')) return;
    this.show('app', this.stepsFor(this.isTenant), 2);
  }

  /** Tour of the screen the user is on, if it has one and they have not seen it. Returns whether one exists. */
  startScreen(force = false): boolean {
    const t = SCREEN_TOURS.find(x => x.tenant === this.isTenant && x.url.test(this.router.url));
    if (!t) return false;
    if (force || !this.done(t.id)) this.show(t.id, t.steps, 1);
    return true;
  }

  /** On opening a screen: the app tour first, then that screen's tour. */
  auto(): void {
    if (this.steps$.value) return;
    if (!this.done('app')) this.start(); else this.startScreen();
  }

  private current = 'app';
  private show(id: string, all: TourStep[], min: number): void {
    if (!this.login.getUsername()) return; // not signed in yet: the "seen" key would not belong to anyone
    const steps = all.filter(s => !s.selector || this.visible(s.selector));
    if (steps.length < min) return;
    this.current = id;
    // Mark as seen when it opens, not only on Skip/Done: closing the tab or logging out mid-tour must not bring it back.
    try { localStorage.setItem(this.key(id), '1'); } catch { /* ignore */ }
    this.steps$.next(steps);
  }

  /** A screen's help card belongs to that screen: close it when the user leaves (browser Back). */
  leftScreen(url: string): void {
    const t = SCREEN_TOURS.find(x => x.id === this.current);
    if (this.steps$.value && t && !t.url.test(url)) this.steps$.next(null);
  }

  finish(): void {
    try { localStorage.setItem(this.key(this.current), '1'); } catch { /* ignore */ }
    const wasApp = this.current === 'app';
    this.steps$.next(null);
    // After the app tour, show the tour of the screen the user is on.
    if (wasApp) setTimeout(() => this.startScreen(), 400);
  }

  private visible(sel: string): boolean {
    const el = document.querySelector(sel);
    return !!el && (el as HTMLElement).getBoundingClientRect().width > 0;
  }

  private stepsFor(tenant: boolean): TourStep[] {
    const nav = (n: number) => `.mobile-bottom-nav .nav-item:nth-child(${n})`;
    if (tenant) {
      return [
        { title: 'Welcome to OneHostel', text: 'A quick tour of where everything is. It takes less than a minute.' },
        { selector: nav(1), title: 'Home', text: 'Your room, rent status and today\'s updates at a glance.' },
        { selector: nav(2), title: 'Mess', text: 'See today\'s menu and choose which meals you will eat.' },
        { selector: nav(3), title: 'Pay', text: 'Pay your rent and download receipts.' },
        { selector: nav(4), title: 'Help', text: 'Raise a complaint and track it until it is fixed.' },
        { selector: nav(5), title: 'Me', text: 'Your profile, agreements, visitors, room change and feedback.' },
        { selector: '.sidenav .menu-container', title: 'Menu', text: 'Everything you can do is in this menu: rent, meals, complaints, visitors and more.' },
        { title: 'You are all set', text: 'You can replay this tour any time from your profile.' }
      ];
    }
    return [
      { title: 'Welcome to OneHostel', text: 'A quick tour of the main places. It takes less than a minute.' },
      { selector: '.sidenav .dashboard-item', title: 'Dashboard', text: 'Occupancy, rent collected, dues and recent activity in one view.' },
      { selector: '.sidenav .menu-search', title: 'Find any page', text: 'Type here to jump to any screen. Press Enter to open the first match.' },
      { selector: '.sidenav .menu-container', title: 'Your menu', text: 'Rooms, tenants, fees, complaints, meals, staff and reports are grouped here. What you see depends on your role and plan.' },
      { selector: '.favorites-btn', title: 'Favorites', text: 'Star pages in the menu to keep them one click away.' },
      { selector: nav(1), title: 'Home', text: 'Back to your dashboard.' },
      { selector: nav(2), title: 'Tenants', text: 'See and manage everyone staying with you.' },
      { selector: nav(3), title: 'Complaints', text: 'Tenant complaints that need an answer.' },
      { selector: '.notification-btn', title: 'Notifications', text: 'New complaints, payments and reminders show up here.' },
      { selector: '.profile-btn', title: 'Your account', text: 'Profile, password, dark mode, and replaying this tour.' },
      { title: 'You are all set', text: 'You can replay this tour any time from your account menu.' }
    ];
  }
}
