import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { OPSMenu } from '../../shared/en-common-table/en-common-table.component';
import { UamService } from '../services/uam.service';
import { UamRole, UamPrivilege, UAM_NAME_MAX, UAM_DESCRIPTION_MAX } from '../models/uam.models';
import { LoginService } from '../../auth/login.service';
import { PrivilegeFormComponent, PrivilegeFormData } from '../privilege-form/privilege-form.component';
import { MatSnackBar } from '@angular/material/snack-bar';
import { finalize } from 'rxjs/operators';

interface GroupedPrivilege {
  module: string;
  privileges: UamPrivilege[];
}

@Component({
  selector: 'app-role-details',
  templateUrl: './role-details.component.html',
  styleUrls: ['./role-details.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoleDetailsComponent implements OnInit {
  breadCrumb: OPSMenu[] = [];
  form!: FormGroup;
  submitted = false;
  loading = false;
  isEditMode = false;
  currentRoleName: string | null = null;
  currentRoleId: string | null = null;
  currentRole: UamRole | null = null;
  allPrivileges: UamPrivilege[] = [];
  groupedPrivileges: GroupedPrivilege[] = [];
  permissionsSelection = new Set<string>(); // Stores privilegeId (e.g. P001)
  privilegesLoading = false;
  privilegesError = false;
  privilegeFilter = '';
  readonly nameMax = UAM_NAME_MAX;
  readonly descriptionMax = UAM_DESCRIPTION_MAX;
  /** Only the CEO maintains the permission catalogue. */
  readonly canManagePrivileges: boolean;
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private uamService: UamService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
    private loginService: LoginService
  ) {
    this.canManagePrivileges = this.loginService.hasAnyRole(['CEO']);
  }

  ngOnInit(): void {
    this.initForm();
    this.checkEditMode();
    this.loadPrivileges();
  }

  private initForm(): void {
    this.form = this.fb.group({
      roleName: ['', [Validators.required, Validators.maxLength(UAM_NAME_MAX)]],
      description: ['', [Validators.maxLength(UAM_DESCRIPTION_MAX)]]
    });
  }

  private checkEditMode(): void {
    this.route.queryParams.subscribe(params => {
      if (params['id']) {
        this.isEditMode = true;
        this.currentRoleId = params['id'];
        this.loadRoleDetails(this.currentRoleId as string);
      } else if (params['roleName']) {
        // Fallback for legacy links
        this.isEditMode = true;
        this.currentRoleName = params['roleName'];
        // We might fail here if inquiryRole expects ID now.
        // Ideally we should redirect or handle it.
        // promoting roleName to ID lookup won't work directly if inquiryRole expects ID.
        // Assuming routing always provides ID now.
      }
    });

    this.breadCrumb = [
      { name: 'IAM', link: '/access/dashboard' } as any,
      { name: 'Roles', link: '/access/roles' } as any,
      { name: this.isEditMode ? 'Edit Role' : 'Create New Role' } as any
    ];
  }

  private loadRoleDetails(id: string): void {
    this.loading = true;
    this.uamService.inquiryRole(id).pipe(
      finalize(() => { this.loading = false; this.cdr.markForCheck(); })
    ).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.currentRole = res.data;
          this.form.patchValue({
            roleName: res.data.roleName,
            description: res.data.description
          });
          // Roles are looked up by roleName on update, so the name cannot change.
          this.form.get('roleName')?.disable();
          this.permissionsSelection.clear();
          if (res.data.privilegeIds) {
            res.data.privilegeIds.forEach(id => this.permissionsSelection.add(id));
          }
          this.cdr.markForCheck();
        }
      },
      error: (err) => {
        this.snackBar.open(err.message || 'Failed to load role details', 'Close', { duration: 3000 });
        this.cdr.markForCheck();
      }
    });
  }

  /** Loads every permission page (there are more than 100), then groups by MODULE. */
  loadPrivileges(): void {
    this.privilegesLoading = true;
    this.privilegesError = false;
    this.cdr.markForCheck();
    this.uamService.getAllPrivilegesList().pipe(
      finalize(() => { this.privilegesLoading = false; this.cdr.markForCheck(); }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (list) => {
        this.allPrivileges = list;
        this.groupPrivileges();
      },
      error: (err) => {
        this.privilegesError = true;
        this.snackBar.open(err?.message || 'Failed to load permissions', 'Close', { duration: 3000 });
      }
    });
  }

  /** Stable id used for selection: v2 rows may only carry `id`. */
  pid(p: UamPrivilege): string {
    return p.privilegeId || p.id;
  }

  private moduleOf(p: UamPrivilege): string {
    const code = p.code || '';
    // v2 codes are MODULE:ACTION.
    if (code.includes(':')) {
      return code.split(':')[0].trim().toUpperCase() || 'General';
    }
    // Legacy codes such as PRIV_POST_ZESTECORE_ROOMS_SEARCH.
    const parts = code.split('_');
    if (parts.length >= 4) {
      return parts.slice(2, -1).join(' ')
        .replace(/ZESTECORE/gi, 'OneHostel Core')
        .replace(/ZESTE/gi, 'OneHostel');
    }
    return 'General';
  }

  private groupPrivileges(): void {
    const groups: { [key: string]: UamPrivilege[] } = {};
    const term = this.privilegeFilter.trim().toLowerCase();

    this.allPrivileges
      .filter(p => !term
        || (p.code || '').toLowerCase().includes(term)
        || (p.description || '').toLowerCase().includes(term))
      .forEach(p => {
        const moduleName = this.moduleOf(p);
        if (!groups[moduleName]) groups[moduleName] = [];
        groups[moduleName].push(p);
      });

    this.groupedPrivileges = Object.keys(groups).sort().map(key => ({
      module: key,
      privileges: groups[key].sort((a, b) => (a.code || '').localeCompare(b.code || ''))
    }));
  }

  onPrivilegeFilterChange(value: string): void {
    this.privilegeFilter = value;
    this.groupPrivileges();
    this.cdr.markForCheck();
  }

  /* -------- Permission catalogue (CEO only) -------- */

  onAddPrivilege(): void {
    this.openPrivilegeForm(null);
  }

  onEditPrivilege(p: UamPrivilege, event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    this.openPrivilegeForm(p);
  }

  private openPrivilegeForm(privilege: UamPrivilege | null): void {
    if (!this.canManagePrivileges) return;
    const isMobile = window.innerWidth < 768;
    const data: PrivilegeFormData = { privilege: privilege ? { ...privilege } : null };
    this.dialog.open(PrivilegeFormComponent, {
      width: isMobile ? '100vw' : '700px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
      data
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(saved => {
      if (saved) this.loadPrivileges();
    });
  }

  // Accessors
  get f() {
    return this.form.controls;
  }

  // Selection
  isSelected(id: string): boolean {
    return this.permissionsSelection.has(id);
  }
  onPermissionChange(id: string, checked: boolean): void {
    if (checked) this.permissionsSelection.add(id);
    else this.permissionsSelection.delete(id);
    this.cdr.markForCheck();
  }

  // Select All Logic
  isAllSelected(moduleName: string): boolean {
    const group = this.groupedPrivileges.find(g => g.module === moduleName);
    if (!group || group.privileges.length === 0) return false;
    return group.privileges.every(p => this.permissionsSelection.has(this.pid(p)));
  }

  isIndeterminate(moduleName: string): boolean {
    const group = this.groupedPrivileges.find(g => g.module === moduleName);
    if (!group || group.privileges.length === 0) return false;
    const selectedCount = group.privileges.filter(p => this.permissionsSelection.has(this.pid(p))).length;
    return selectedCount > 0 && selectedCount < group.privileges.length;
  }

  toggleSelectAll(moduleName: string, checked: boolean): void {
    const group = this.groupedPrivileges.find(g => g.module === moduleName);
    if (!group) return;

    group.privileges.forEach(p => {
      if (checked) {
        this.permissionsSelection.add(this.pid(p));
      } else {
        this.permissionsSelection.delete(this.pid(p));
      }
    });
    this.cdr.markForCheck();
  }

  // Actions
  onSave(): void {
    this.submitted = true;
    if (this.form.invalid || this.permissionsSelection.size === 0) {
      if (this.permissionsSelection.size === 0) {
        this.snackBar.open('Please select at least one privilege', 'Close', { duration: 3000 });
      }
      return;
    }

    const description = this.form.getRawValue().description?.trim();
    const privilegeIds = Array.from(this.permissionsSelection);

    // UAM rejects unknown fields: RoleUpdateRequest = {roleName (lookup key), description, privilegeIds};
    // RoleCreateRequest = {roleName, description, privilegeIds, clientId?, childClientId?}.
    const payload: UamRole = this.isEditMode
      ? {
          roleName: this.currentRole?.roleName ?? this.form.getRawValue().roleName?.trim(),
          description,
          privilegeIds
        }
      : {
          roleName: this.form.value.roleName?.trim(),
          description,
          privilegeIds
        };

    this.loading = true;
    const request = this.isEditMode ? this.uamService.updateRole(payload) : this.uamService.createRole(payload);

    request.pipe(
      finalize(() => this.loading = false)
    ).subscribe({
      next: (res) => {
        if (res.success) {
          this.snackBar.open(res.message || 'Role saved successfully', 'Close', { duration: 3000 });
          this.router.navigate(['/access/roles']);
        } else {
          this.snackBar.open(res.message || 'Failed to save role', 'Close', { duration: 3000 });
        }
      },
      error: (err) => {
        this.snackBar.open(err.message || 'An error occurred', 'Close', { duration: 3000 });
      }
    });
  }

  onCancel(): void {
    this.router.navigate(['/access/roles']);
  }

  // trackBys
  trackByModule = (_: number, item: GroupedPrivilege) => item.module;
  trackByPrivilege = (_: number, item: UamPrivilege) => item.privilegeId || item.id;
  trackByCrumb = (_: number, item: OPSMenu) => (item as any)?.name;
}