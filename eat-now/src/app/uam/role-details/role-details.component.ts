import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { OPSMenu } from '../../shared/en-common-table/en-common-table.component';
import { UamService } from '../services/uam.service';
import { UamRole, UamPrivilege } from '../models/uam.models';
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

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private uamService: UamService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.initForm();
    this.checkEditMode();
    this.loadPrivileges();
  }

  private initForm(): void {
    this.form = this.fb.group({
      roleName: ['', [Validators.required, Validators.maxLength(60)]],
      description: ['', [Validators.maxLength(160)]]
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
      { name: 'IAM', link: '/uam/dashboard' } as any,
      { name: 'Roles', link: '/uam/roles' } as any,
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

  private loadPrivileges(): void {
    this.uamService.getAllPrivileges(0, 100).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.allPrivileges = res.data.content;
          this.groupPrivileges();
          this.cdr.markForCheck();
        }
      }
    });
  }

  private groupPrivileges(): void {
    const groups: { [key: string]: UamPrivilege[] } = {};

    this.allPrivileges.forEach(p => {
      // Logic to group privileges: Extract module name from code like PRIV_POST_ZESTECORE_ROOMS_SEARCH
      // Module = ZESTECORE_ROOMS
      const parts = p.code.split('_');
      let moduleName = 'General';

      if (parts.length >= 4) {
        // e.g. PRIV_POST_ZESTECORE_ONBOARDING_GET -> ONEHOSTEL CORE ONBOARDING
        moduleName = parts.slice(2, -1).join(' ').replace(/_/g, ' ')
          .replace(/ZESTECORE/gi, 'OneHostel Core')
          .replace(/ZESTE/gi, 'OneHostel');
      }

      if (!groups[moduleName]) groups[moduleName] = [];
      groups[moduleName].push(p);
    });

    this.groupedPrivileges = Object.keys(groups).map(key => ({
      module: key,
      privileges: groups[key]
    }));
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
    return group.privileges.every(p => this.permissionsSelection.has(p.privilegeId));
  }

  isIndeterminate(moduleName: string): boolean {
    const group = this.groupedPrivileges.find(g => g.module === moduleName);
    if (!group || group.privileges.length === 0) return false;
    const selectedCount = group.privileges.filter(p => this.permissionsSelection.has(p.privilegeId)).length;
    return selectedCount > 0 && selectedCount < group.privileges.length;
  }

  toggleSelectAll(moduleName: string, checked: boolean): void {
    const group = this.groupedPrivileges.find(g => g.module === moduleName);
    if (!group) return;

    group.privileges.forEach(p => {
      if (checked) {
        this.permissionsSelection.add(p.privilegeId);
      } else {
        this.permissionsSelection.delete(p.privilegeId);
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

    const payload: UamRole = {
      id: this.currentRoleId || undefined,
      roleName: this.form.value.roleName?.trim(),
      description: this.form.value.description?.trim(),
      privilegeIds: Array.from(this.permissionsSelection),
      clientId: this.currentRole?.clientId,
      childClientId: this.currentRole?.childClientId
    };

    this.loading = true;
    const request = this.isEditMode ? this.uamService.updateRole(payload) : this.uamService.createRole(payload);

    request.pipe(
      finalize(() => this.loading = false)
    ).subscribe({
      next: (res) => {
        if (res.success) {
          this.snackBar.open(res.message || 'Role saved successfully', 'Close', { duration: 3000 });
          this.router.navigate(['/uam/roles']);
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
    this.router.navigate(['/uam/roles']);
  }

  // trackBys
  trackByModule = (_: number, item: GroupedPrivilege) => item.module;
  trackByPrivilege = (_: number, item: UamPrivilege) => item.privilegeId;
  trackByCrumb = (_: number, item: OPSMenu) => (item as any)?.name;
}