import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatCheckboxChange } from '@angular/material/checkbox';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { UamService } from '../services/uam.service';
import { UamUser, UamRole } from '../models/uam.models';




@Component({
  selector: 'app-user-details',
  templateUrl: './user-details.component.html',
  styleUrls: ['./user-details.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UserDetailsComponent implements OnInit {
  userForm!: FormGroup;
  loading = false;
  submitted = false;
  isEditMode = false;
  currentUsername: string | null = null;
  currentUserId: string | null = null;

  roles: (UamRole & { selected?: boolean })[] = [];
  roleDisplayedColumns: string[] = ['select', 'roleName', 'description'];
  private userRoleNames: string[] = [];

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
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.initForm();
    this.checkEditMode();
    this.loadRoles();
  }

  initForm(): void {
    this.userForm = this.fb.group({
      username: ['', [Validators.required, Validators.maxLength(50)]],
      email: ['', [Validators.required, Validators.email]],
      active: [true],
      clientId: ['CLI-ac8eded9-3173-4427-9165-8ea59b63387d'] // Default as per user request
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

          // Pre-select roles
          this.userRoleNames = user.roleNames; // Store the user's role names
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
    this.uamService.getAllRoles(0, 100).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.roles = res.data.content.map(r => ({ ...r, selected: false }));

          // If user details were already loaded, sync the roles now that roles are available
          if (this.isEditMode && this.userRoleNames.length > 0) {
            this.syncSelectedRoles(this.userRoleNames);
          }
          this.cdr.markForCheck();
        }
      }
    });
  }

  private syncSelectedRoles(roleNames: string[]): void {
    if (!roleNames) return;
    this.roles.forEach(role => {
      role.selected = roleNames.includes(role.roleName);
    });
  }

  toggleRole(role: any, event: MatCheckboxChange): void {
    role.selected = event.checked;
    this.updatePermissions();
  }

  onRowClick(role: any): void {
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
    this.router.navigate(['/uam/users']);
  }

  onSaveUser(): void {
    this.submitted = true;
    if (this.userForm.invalid) return;

    const selectedRoles = this.roles.filter(r => r.selected).map(r => r.roleName);
    if (selectedRoles.length === 0) {
      this.snackBar.open('Please select at least one role', 'Close', { duration: 3000 });
      return;
    }

    const payload: UamUser = {
      ...this.userForm.value,
      id: this.currentUserId || undefined,
      roleNames: selectedRoles
    };

    this.loading = true;
    const request = this.isEditMode ? this.uamService.updateUser(payload) : this.uamService.createUser(payload);

    request.pipe(
      finalize(() => this.loading = false)
    ).subscribe({
      next: (res) => {
        if (res.success) {
          this.snackBar.open(res.message || 'User saved successfully', 'Close', { duration: 3000 });
          this.router.navigate(['/uam/users']);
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
    this.router.navigate(['/uam/role-details']);
  }
}
