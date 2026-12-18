import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatCheckboxChange } from '@angular/material/checkbox';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { UamService } from '../services/uam.service';
import { UamRole, UamUserCreateRequest, UamUserUpdateRequest, UAM_NAME_MAX, UAM_EMAIL_MAX } from '../models/uam.models';
import { LoginService } from '../../auth/login.service';
import { UserRole } from '../../common-library/constants/user-role.enum';




@Component({
  selector: 'app-user-details',
  templateUrl: './user-details.component.html',
  styleUrls: ['./user-details.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UserDetailsComponent implements OnInit {
  userForm!: FormGroup;
  loading = false;
  rolesLoading = false;
  submitted = false;
  isEditMode = false;
  currentUsername: string | null = null;
  currentUserId: string | null = null;
  /** True when editing the logged-in user: own roles and active flag cannot be changed. */
  isSelf = false;
  readonly nameMax = UAM_NAME_MAX;
  readonly emailMax = UAM_EMAIL_MAX;

  roles: (UamRole & { selected?: boolean })[] = [];
  roleDisplayedColumns: string[] = ['select', 'roleName', 'description'];
  private userRoleNames: string[] = [];
  private apiRoles: UamRole[] | null = null;

  permissions: any[] = [
    { function: 'User', create: false, edit: false },
    { function: 'Role', create: false, edit: false },
    { function: 'Operator', create: false, edit: false },
    { function: 'Connector', create: false, edit: false },
    { function: 'Workflow', create: false, edit: false },
    { function: 'Analytics', create: false, edit: false }
  ];
  permissionDisplayedColumns: string[] = ['function', 'create', 'edit'];

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private uamService: UamService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef,
    private loginService: LoginService
  ) { }

  ngOnInit(): void {
    this.initForm();
    this.checkEditMode();
    this.loadRoles();
  }

  initForm(): void {
    this.userForm = this.fb.group({
      username: ['', [Validators.required, Validators.maxLength(UAM_NAME_MAX)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(UAM_EMAIL_MAX)]],
      active: [true],
      // Only honoured by UAM for platform callers (CEO/ADMIN); owners create users in their own hostel.
      clientId: ['']
    });
  }

  private checkEditMode(): void {
    this.route.queryParams.subscribe(params => {
      if (params['id']) {
        this.isEditMode = true;
        this.currentUserId = params['id'];
        this.loadUserDetails(this.currentUserId as string);
      } else if (params['username']) {
        // Fallback or legacy support if needed, but inquiryUser now requires ID
        // Assuming we navigate with ID now
      }
    });
  }

  private loadUserDetails(id: string): void {
    this.loading = true;
    this.uamService.inquiryUser(id).pipe(
      finalize(() => { this.loading = false; this.cdr.markForCheck(); })
    ).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          const user = res.data;
          this.userForm.patchValue({
            username: user.username,
            email: user.email,
            active: user.active,
            clientId: user.clientId
          });
          // UAM refuses username/email changes on update and has no clientId on UserUpdateRequest.
          this.userForm.get('username')?.disable();
          this.userForm.get('email')?.disable();
          this.userForm.get('clientId')?.disable();

          // Users cannot change their own roles or deactivate themselves.
          const me = (this.loginService.getUsername() || '').trim().toLowerCase();
          this.isSelf = !!me && (
            (user.username || '').trim().toLowerCase() === me ||
            (user.email || '').trim().toLowerCase() === me
          );
          if (this.isSelf) {
            this.userForm.get('active')?.disable();
          }

          // Pre-select roles
          this.userRoleNames = user.roleNames || []; // Store the user's role names
          if (this.apiRoles) {
            // Rebuild so roles the user already holds are listed even if the caller cannot assign them.
            this.roles = this.buildAssignableRoles(this.apiRoles);
          }
          this.syncSelectedRoles(this.userRoleNames); // Attempt to sync (roles might not be loaded yet)
          this.cdr.markForCheck();
        }
      },
      error: (err) => {
        this.snackBar.open(err.message || 'Failed to load user details', 'Close', { duration: 3000 });
        this.cdr.markForCheck();
      }
    });
  }

  private loadRoles(): void {
    this.rolesLoading = true;
    this.uamService.getAllRoles(0, 100).pipe(
      finalize(() => { this.rolesLoading = false; this.cdr.markForCheck(); })
    ).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.apiRoles = res.data.content || [];
          this.roles = this.buildAssignableRoles(this.apiRoles);

          // If user details were already loaded, sync the roles now that roles are available
          if (this.isEditMode && this.userRoleNames.length > 0) {
            this.syncSelectedRoles(this.userRoleNames);
          }
          this.cdr.markForCheck();
        }
      }
    });
  }

  /**
   * Built-in role codes plus the custom roles returned by UAM, minus the ones the caller may not
   * assign (UserService.validateRoles): only the CEO hands out CEO/ADMIN, and only a SUPER_ADMIN
   * (or a platform user) hands out SUPER_ADMIN. Roles the edited user already holds stay visible.
   */
  private buildAssignableRoles(apiRoles: UamRole[]): (UamRole & { selected?: boolean })[] {
    const merged: UamRole[] = [...apiRoles];
    Object.values(UserRole).forEach(code => {
      if (!merged.some(r => r.roleName === code)) {
        merged.push({ roleName: code, description: 'Built-in role', privilegeIds: [] });
      }
    });

    const isCeo = this.loginService.hasAnyRole([UserRole.CEO]);
    const canAssignOwner = this.loginService.hasAnyRole([UserRole.CEO, UserRole.ADMIN, UserRole.SUPER_ADMIN]);
    const held = this.userRoleNames || [];

    return merged
      .filter(r => {
        if (held.includes(r.roleName)) return true;
        if ((r.roleName === UserRole.CEO || r.roleName === UserRole.ADMIN) && !isCeo) return false;
        if (r.roleName === UserRole.SUPER_ADMIN && !canAssignOwner) return false;
        return true;
      })
      .map(r => ({ ...r, selected: false }));
  }

  private syncSelectedRoles(roleNames: string[]): void {
    if (!roleNames) return;
    this.roles.forEach(role => {
      role.selected = roleNames.includes(role.roleName);
    });
  }

  toggleRole(role: any, event: MatCheckboxChange): void {
    if (this.isSelf) {
      event.source.checked = !!role.selected;
      return;
    }
    role.selected = event.checked;
    this.updatePermissions();
  }

  onRowClick(role: any): void {
    if (this.isSelf) return;
    role.selected = !role.selected;
    this.updatePermissions();
  }

  private updatePermissions(): void {
    const selectedRoles = this.roles.filter(r => r.selected);

    // reset
    this.permissions.forEach(p => {
      p.create = false;
      p.edit = false;
    });

    if (selectedRoles.length > 0) {
      // Logic to simulate aggregated permissions based on selected roles
      // In a real app, this would be based on the privilegeIds of the roles
      selectedRoles.forEach(role => {
        if (role.roleName.toLowerCase().includes('admin')) {
          this.permissions.forEach(p => { p.create = true; p.edit = true; });
        } else if (role.roleName.toLowerCase().includes('operator')) {
          const p = this.permissions.find(perm => perm.function === 'Operator');
          if (p) { p.create = true; p.edit = true; }
        }
        // ... more mapping logic as needed
      });
    }
  }

  get hasSelectedRoles(): boolean {
    return this.roles.some(r => r.selected);
  }

  onCancel(): void {
    this.router.navigate(['/access/users']);
  }

  onSaveUser(): void {
    if (this.isSelf) {
      this.snackBar.open('You cannot change your own roles or deactivate yourself.', 'Close', { duration: 3000 });
      return;
    }
    this.submitted = true;
    if (this.userForm.invalid) return;

    const selectedRoles = this.roles.filter(r => r.selected).map(r => r.roleName);
    if (selectedRoles.length === 0) {
      this.snackBar.open('Please select at least one role', 'Close', { duration: 3000 });
      return;
    }

    // UAM rejects unknown fields, so send exactly the DTO fields.
    let request;
    if (this.isEditMode) {
      // UserUpdateRequest: id, roleNames, active (username/email must not be sent).
      const updatePayload: UamUserUpdateRequest = {
        id: this.currentUserId as string,
        roleNames: selectedRoles,
        active: !!this.userForm.getRawValue().active
      };
      request = this.uamService.updateUser(updatePayload);
    } else {
      // UserCreateRequest: username, email, roleNames, clientId? (platform callers only).
      const { username, email, clientId } = this.userForm.value;
      const createPayload: UamUserCreateRequest = {
        username: (username || '').trim(),
        email: (email || '').trim(),
        roleNames: selectedRoles
      };
      if (clientId && String(clientId).trim()) {
        createPayload.clientId = String(clientId).trim();
      }
      request = this.uamService.createUser(createPayload);
    }

    this.loading = true;

    request.pipe(
      finalize(() => { this.loading = false; this.cdr.markForCheck(); })
    ).subscribe({
      next: (res) => {
        if (res.success) {
          this.snackBar.open(res.message || 'User saved successfully', 'Close', { duration: 3000 });
          this.router.navigate(['/access/users']);
        } else {
          this.snackBar.open(res.message || 'Failed to save user', 'Close', { duration: 3000 });
        }
      },
      error: (err) => {
        this.snackBar.open(err.message || 'An error occurred', 'Close', { duration: 3000 });
      }
    });
  }

  onAddNewRole(): void {
    this.router.navigate(['/access/role-details']);
  }
}
