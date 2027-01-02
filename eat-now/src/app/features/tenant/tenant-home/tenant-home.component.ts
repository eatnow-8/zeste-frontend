import { ThemeService } from '../../../shared/services/theme.service';
import { Component, OnInit, OnDestroy, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, takeUntil, firstValueFrom } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { LedgerService } from '../../../shared/services/ledger.service';
import { UtilityService } from '../../../shared/services/utility.service';
import { TenantFeeLedger, isPayableRentLedger } from '../../../shared/models/ledger.model';
import { AnnouncementsService } from '../../../shared/services/announcements.service';
import { HostelMenuService } from '../../../core/menu/services/hostel-menu.service';
import { MealTypeService } from '../../../core/menu/services/meal-type.service';
import { MenuItemService } from '../../../core/menu/services/menu-item.service';
import { menusForDate } from '../../../core/menu/menus-for-date';
import { NotificationService } from '../../../shared/services/notification.service';
import { LoginService } from '../../../auth/login.service';
import { FeatureService } from '../../../shared/services/feature.service';
import { MessAttendanceService, MyMeal } from '../../../shared/services/mess-attendance.service';
import { TenantService } from '../../../shared/services/tenant.service';

import { trackRow } from '../../../common-library/utils/track-by';
interface TodayMeal {
  mealType: string;
  serveFrom?: string;
  serveTo?: string;
  timingStatus: 'upcoming' | 'serving' | 'completed';
  items: string[];
}

interface HomeAnnouncement {
  id: string;
  title: string;
  message: string;
  priority: string;
  createdAt: Date;
}

/** Whole calendar days from today to a yyyy-MM-dd due date; negative once it is past. */
export function calendarDaysUntil(dueDate: string | Date, today = new Date()): number {
  const due = typeof dueDate === 'string' ? new Date(`${dueDate.slice(0, 10)}T00:00:00`) : dueDate;
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((midnight(due) - midnight(today)) / 86_400_000);
}

@Component({
  selector: 'app-tenant-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tenant-home.component.html',
  styleUrls: ['./tenant-home.component.scss']
})
export class TenantHomeComponent implements OnInit, OnDestroy {
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

  private destroy$ = new Subject<void>();

  userName = 'there';
  hostelLabel = '';
  roomNumber: string | null = null;

  ledger: TenantFeeLedger | null = null;
  /** Electricity / water bills still unpaid (separate from the rent) and what is left on them. */
  billsDue = 0;
  billsDueAmount = 0;
  daysUntilDue: number | null = null;
  dueMonthLabel = '';
  isLoadingLedger = false;

  todayMeals: TodayMeal[] = [];
  isLoadingMeals = false;
  mealsFailed = false;

  /** Today's meals the resident can mark, shown only when the owner switched on mess attendance. */
  myMeals: MyMeal[] = [];
  mealBusy = '';

  unreadCount = 0;

  announcements: HomeAnnouncement[] = [];
  isLoadingAnnouncements = false;

  toggleTheme(): void {
    this.theme.toggleMode();
    this.cdr.markForCheck();
  }

  constructor(
    private breadcrumbService: BreadcrumbService,
    private ledgerService: LedgerService,
    private utilityService: UtilityService,
    private announcementsService: AnnouncementsService,
    private hostelMenuService: HostelMenuService,
    private mealTypeService: MealTypeService,
    private menuItemService: MenuItemService,
    private notificationService: NotificationService,
    private loginService: LoginService,
    private tenantService: TenantService,
    private features: FeatureService,
    private mess: MessAttendanceService,
    private router: Router,
    public theme: ThemeService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/tenant/home' }
    ]);

    this.initializeUser();
    this.notificationService.unreadCount$.pipe(takeUntil(this.destroy$)).subscribe(n => {
      this.unreadCount = n;
      this.cdr.markForCheck();
    });
    this.notificationService.loadUnreadCount();
    // The owner's module switches decide which options the home screen offers.
    this.features.load().pipe(takeUntil(this.destroy$)).subscribe({
      next: () => { this.loadMyMeals(); this.cdr.markForCheck(); },
      error: () => undefined
    });
    this.loadLedger();
    this.loadBills();
    this.loadTodayMeals();
    this.loadAnnouncements();
  }

  has(key: string): boolean { return this.features.isEnabled(key); }

  private loadMyMeals(): void {
    if (!this.has('MESS_ATTENDANCE')) { this.myMeals = []; return; }
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    this.mess.myList().pipe(takeUntil(this.destroy$)).subscribe({
      next: res => { this.myMeals = (res.data ?? []).filter(m => m.date === today); this.cdr.markForCheck(); },
      error: () => { this.myMeals = []; this.cdr.markForCheck(); }
    });
  }

  /** Eating <-> skipping today's meal. A meal the hostel already marked (ate / skipped) is locked. */
  toggleMeal(m: MyMeal): void {
    this.mealBusy = m.date + m.meal;
    this.mess.mySave(m.date, m.meal, m.status !== 'OPTED_OUT').pipe(takeUntil(this.destroy$)).subscribe({
      next: () => { this.mealBusy = ''; this.loadMyMeals(); },
      error: () => { this.mealBusy = ''; this.cdr.markForCheck(); }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initializeUser(): void {
    const session = this.loginService.getUserSession();
    if (session?.username) {
      const fullName = this.formatUserName(session.username);
      this.userName = fullName.split(' ')[0] || fullName;
    }

    // Hostel name and city come with the resident's own profile (residents cannot list branches).
    this.tenantService.getMyProfile().pipe(takeUntil(this.destroy$)).subscribe({
      next: profile => {
        if (profile?.fullName) this.userName = profile.fullName.split(' ')[0];
        const label = [profile?.hostelName, profile?.hostelCity].filter(Boolean).join(' - ');
        if (label) {
          this.hostelLabel = label;
        }
        if (!this.roomNumber && profile?.roomDetails?.roomNumber) {
          this.roomNumber = profile.roomDetails.roomNumber;
        }
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  private formatUserName(email: string): string {
    if (!email) return '';
    const namePart = email.split('@')[0];
    return namePart
      .replace(/[._]/g, ' ')
      .split(' ')
      .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  loadLedger(): void {
    this.isLoadingLedger = true;
    // /all is unsorted and mixes deposit and carried-forward ledgers: pick the latest open rent ledger.
    this.ledgerService.getLedgerAll(0, 100, true).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.isLoadingLedger = false;
        const open: TenantFeeLedger[] = (res?.success && res.data?.records ? res.data.records as TenantFeeLedger[] : [])
          .filter(l => isPayableRentLedger(l))
          .sort((a, b) => new Date(b.dueDate as string).getTime() - new Date(a.dueDate as string).getTime());
        this.ledger = open.length ? open[0] : null;
        if (this.ledger) {
          this.roomNumber = this.ledger?.roomNumber || null;
          if (this.ledger) {
            const due = new Date(this.ledger.dueDate);
            this.daysUntilDue = calendarDaysUntil(this.ledger.dueDate);
            this.dueMonthLabel = due.toLocaleString('en-US', { month: 'long' });
          }
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingLedger = false;
        this.cdr.markForCheck();
      }
    });
  }

  async loadTodayMeals(): Promise<void> {
    this.isLoadingMeals = true;
    this.mealsFailed = false;
    try {
      const [menuRes, mealTypeRes, itemRes]: any = await Promise.all([
        firstValueFrom(this.hostelMenuService.listAllMenus(true)),
        firstValueFrom(this.mealTypeService.listMealType(0, 100, true)),
        firstValueFrom(this.menuItemService.listMenuItem(0, 500))
      ]);
      if (!menuRes?.success) throw new Error(menuRes?.message);

      const allMealTypes = mealTypeRes?.data?.records || [];
      const itemNames = new Map<string, string>((itemRes?.data?.records || [])
        .filter((i: any) => i.active !== false && i.available !== false)
        .map((i: any) => [i.id, i.itemNameEn]));
      const today = new Date();
      // Only what is planned for today, resolved like the owner's planner.
      const todays = menusForDate<any>(menuRes.data?.records || [], today);

      const nowMinutes = today.getHours() * 60 + today.getMinutes();
      this.todayMeals = todays
        .map((rec: any) => {
          const serveFrom = rec.fromTime?.substring(0, 5);
          const serveTo = rec.tillTime?.substring(0, 5);
          let timingStatus: 'upcoming' | 'serving' | 'completed' = 'upcoming';
          if (serveFrom && serveTo) {
            const [fh, fm] = serveFrom.split(':').map(Number);
            const [th, tm] = serveTo.split(':').map(Number);
            const fromMinutes = fh * 60 + fm;
            const toMinutes = th * 60 + tm;
            if (nowMinutes < fromMinutes) timingStatus = 'upcoming';
            else if (nowMinutes <= toMinutes) timingStatus = 'serving';
            else timingStatus = 'completed';
          }
          return {
            mealType: allMealTypes.find((t: any) => t.id === rec.mealTypeId)?.name || 'Meal',
            serveFrom,
            serveTo,
            timingStatus,
            items: (rec.itemIds || []).map((id: string) => itemNames.get(id)).filter(Boolean)
          } as TodayMeal;
        })
        .filter((m: TodayMeal) => m.items.length)
        .sort((a: TodayMeal, b: TodayMeal) => (a.serveFrom || '').localeCompare(b.serveFrom || ''));
    } catch (e) {
      console.error('Failed to load today meals:', e);
      this.mealsFailed = true;
    } finally {
      this.isLoadingMeals = false;
      this.cdr.markForCheck();
    }
  }

  loadAnnouncements(): void {
    this.isLoadingAnnouncements = true;
    this.announcementsService.getAllAnnouncements(0, 3, true).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.isLoadingAnnouncements = false;
        if (res.success && res.data?.records) {
          this.announcements = res.data.records.filter((item: any) => item.status !== 'CANCELLED').map((item: any) => ({
            id: item.id,
            title: item.title,
            message: item.message,
            priority: (item.priority || 'normal').toLowerCase(),
            createdAt: item.createdAt ? new Date(item.createdAt) : new Date()
          }));
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingAnnouncements = false;
        this.cdr.markForCheck();
      }
    });
  }

  /** "3 days", "today" or "2 days overdue". */
  get dueText(): string {
    const days = this.daysUntilDue ?? 0;
    if (days === 0) return 'today';
    const count = `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'}`;
    return days < 0 ? `${count} overdue` : count;
  }

  getMealIcon(mealType: string): string {
    const icons: any = {
      Breakfast: 'bi-sunrise',
      Lunch: 'bi-sun',
      Dinner: 'bi-moon-stars',
      Snacks: 'bi-cup-hot'
    };
    return icons[mealType] || 'bi-egg-fried';
  }

  getAnnouncementIcon(priority: string): string {
    return priority === 'urgent' ? 'bi-exclamation-triangle' : 'bi-megaphone';
  }

  /** Tap on the bell is a user gesture: ask for OS notification permission here (browsers block it otherwise). */
  openNotifications(): void {
    this.notificationService.requestSystemPermission();
    this.router.navigate(['/core/tenant/notifications']);
  }

  navigateTo(path: string): void {
    this.router.navigate([path]);
  }

  /** Electricity / water bills still unpaid; silent, so a hostel without the module just shows nothing. */
  loadBills(): void {
    this.utilityService.myBills().pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        const open = res?.success ? (res.data ?? []).filter(b => b.dueAmount > 0) : [];
        this.billsDue = open.length;
        this.billsDueAmount = open.reduce((n, b) => n + b.dueAmount, 0);
        this.cdr.markForCheck();
      },
      error: () => undefined
    });
  }

  refresh(): void {
    this.loadLedger();
    this.loadBills();
    this.loadTodayMeals();
    this.loadAnnouncements();
  }
}
