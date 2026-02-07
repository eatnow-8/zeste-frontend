# Parent-Child Hostel Hierarchy Implementation Guide

## Overview
This document outlines the implementation of parent-child hostel hierarchy functionality in the Zeste Enterprise frontend application. The feature allows for multi-branch hostel management with proper authentication, token handling, and preference-based data filtering.

## Implementation Summary

### 1. **Token Enhancement** ✅
Updated authentication models to support parent-child hierarchy:

#### Files Modified:
- `eat-now/src/app/auth/models/auth.models.ts`
  - Added `childId?: string` to `DecodedToken` interface
  - Added `childId?: string` to `UserSession` interface

- `eat-now/src/app/auth/login.service.ts`
  - Added `CHILD_ID_KEY` storage constant
  - Updated `handleSuccessfulLogin()` to extract and store `childId` from token
  - Updated `logout()` to clear `childId` from storage

### 2. **Preference Service** ✅
Created new service to handle preference logic based on user role and token values.

#### File Created:
- `eat-now/src/app/common-library/services/preference.service.ts`

#### Features:
- **Preference Types**: `ALL` (all branches) or `YOURS` (specific branch)
- **Smart Logic**:
  - SUPER_ADMIN + clientId + NO childId → Show dropdown (ALL/YOURS)
  - SUPER_ADMIN + clientId + HAS childId → Only YOURS (no dropdown)
  - Other roles + clientId + NO childId → Only YOURS
  
#### Key Methods:
- `getPreferenceConfig()`: Returns preference configuration based on token
- `getPreferenceValue()`: Gets current preference value for API calls
- `shouldShowDropdown()`: Determines if dropdown should be visible
- `savePreference()`: Persists user's preference selection
- `isParentAccount()`: Checks if user is a parent account
- `hasBranches()`: Checks if user has child hostels

### 3. **Preference Dropdown Component** ✅
Created reusable dropdown component for preference selection.

#### Files Created:
- `eat-now/src/app/common-library/preference-dropdown/preference-dropdown.component.ts`
- `eat-now/src/app/common-library/preference-dropdown/preference-dropdown.component.html`
- `eat-now/src/app/common-library/preference-dropdown/preference-dropdown.component.scss`

#### Features:
- Standalone Angular component
- Material UI integration
- Emits `preferenceChange` event when selection changes
- Automatically shows/hides based on user role
- Responsive design

### 4. **Branch Management Models** ✅
Created comprehensive models for branch/child hostel operations.

#### File Created:
- `eat-now/src/app/common-library/models/branch.models.ts`

#### Interfaces:
- `BranchOnboardingRequest`: Create new branch
- `BranchOnboardingResponse`: Branch creation response
- `ClientConfiguration`: Client branch settings
- `UpdateClientConfigRequest`: Update branch configuration
- `GetAllBranchesRequest/Response`: List all branches
- `BranchData`: Individual branch information

### 5. **Branch Service** ✅
Created service for all branch-related API operations.

#### File Created:
- `eat-now/src/app/common-library/services/branch.service.ts`

#### Methods:
- `submitBranchOnboarding()`: Create new child hostel
- `updateClientBranchConfig()`: Update client's branch configuration
- `getClientConfig()`: Fetch client configuration
- `getAllBranches()`: Get paginated list of branches

### 6. **Branch Onboarding Component** ✅
Created component for adding child/branch hostels.

#### Files Created:
- `eat-now/src/app/core/branch-onboarding/branch-onboarding.component.ts`
- `eat-now/src/app/core/branch-onboarding/branch-onboarding.component.html`
- `eat-now/src/app/core/branch-onboarding/branch-onboarding.component.scss`

#### Features:
- Form sections: Hostel Details, Address Details, Manager Details
- Validation using existing validation patterns
- Permission checks (parent account only)
- Skip option for later setup
- Responsive design
- Loading states and error handling

### 7. **Client Onboarding Updates** ✅
Enhanced client onboarding to capture branch configuration.

#### Files Modified:
- `eat-now/src/app/core/outlet-onboarding/models/onboarding.models.ts`
  - Added `hasBranches?: boolean` to `ClientOnboardingRequest`

- `eat-now/src/app/core/outlet-onboarding/outlet-onboarding.component.html`
  - Added "Do you have branches?" toggle in Step 2 (Hostel Details)

- `eat-now/src/app/core/outlet-onboarding/outlet-onboarding.component.ts`
  - Added `hasBranches` field to hostelForm

- `eat-now/src/app/core/outlet-onboarding/services/client-onboarding.service.ts`
  - Updated `buildOnboardingRequest()` to include `hasBranches`

## Usage Guide

### For Developers

#### 1. Using Preference Service in Components

```typescript
import { PreferenceService, PreferenceType } from '@app/common-library/services/preference.service';

export class YourComponent implements OnInit {
  constructor(private preferenceService: PreferenceService) {}

  ngOnInit(): void {
    // Get current preference
    const preference = this.preferenceService.getPreferenceValue();
    
    // Use in API calls
    this.fetchData(preference);
  }

  fetchData(preference: PreferenceType): void {
    // Send preference to backend
    const requestBody = {
      preference: preference, // 'ALL' or 'YOURS'
      // ... other fields
    };
  }
}
```

#### 2. Adding Preference Dropdown to a Screen

```html
<!-- In your component template -->
<app-preference-dropdown 
  (preferenceChange)="onPreferenceChange($event)">
</app-preference-dropdown>
```

```typescript
// In your component class
onPreferenceChange(preference: PreferenceType): void {
  // Reload data with new preference
  this.loadData();
}
```

#### 3. Checking User Permissions

```typescript
// Check if user is parent account
if (this.preferenceService.isParentAccount()) {
  // Show branch management options
}

// Check if user has branches
if (this.preferenceService.hasBranches()) {
  // Enable multi-branch features
}
```

### For API Integration

#### Backend Expected Behavior:

1. **Token Structure**:
```json
{
  "sub": "username",
  "roles": ["SUPER_ADMIN"],
  "clientId": "client123",
  "childId": "child456",  // Optional, for branch users
  "iat": 1234567890,
  "exp": 1234567890
}
```

2. **API Requests with Preference**:
```json
{
  "requestObject": {
    "preference": "ALL",  // or "YOURS"
    // ... other fields
  }
}
```

3. **Backend Logic**:
   - When `preference = "ALL"`: Return data for all child hostels under the parent
   - When `preference = "YOURS"`: Return data only for the specific hostel

## Screens to Update

The preference dropdown should be added to the following screens (based on your requirement):

1. **Dashboard** - Show analytics based on preference
2. **Inventory Management** - Filter inventory by branch
3. **Tenant Management** - Show tenants by branch
4. **Finance/Billing** - Show billing data by branch
5. **Reports** - Generate reports based on preference
6. **Room Management** - Show rooms by branch

### Example Implementation:

```typescript
// In any screen component
import { PreferenceDropdownComponent } from '@app/common-library/preference-dropdown/preference-dropdown.component';

@Component({
  // ...
  imports: [
    // ... other imports
    PreferenceDropdownComponent
  ]
})
export class YourScreenComponent {
  constructor(private preferenceService: PreferenceService) {}

  loadData(): void {
    const preference = this.preferenceService.getPreferenceValue();
    
    this.apiService.getData({
      preference: preference,
      // ... other params
    }).subscribe(data => {
      // Handle data
    });
  }
}
```

## User Flow

### Scenario 1: Parent Account (SUPER_ADMIN with branches)
1. Client onboards and selects "Yes" for "Do you have branches?"
2. Backend sets `hasBranches = true` in client configuration
3. Client logs in → Token has `clientId` but NO `childId`
4. Preference dropdown shows on screens with options: "All Branches" or "Your Branch"
5. User can switch between viewing all branches or specific branch
6. After login, user is shown branch onboarding screen to add child hostels

### Scenario 2: Branch Manager (SUPER_ADMIN of a branch)
1. Parent adds a child hostel and creates a branch manager
2. Branch manager logs in → Token has both `clientId` AND `childId`
3. Preference is fixed to "YOURS" (no dropdown shown)
4. Can only see data for their specific branch

### Scenario 3: Single Hostel (No branches)
1. Client onboards and selects "No" for "Do you have branches?"
2. Client logs in → Token has `clientId` but NO `childId`
3. If SUPER_ADMIN: Preference is fixed to "YOURS" (no dropdown)
4. If other roles: Preference is fixed to "YOURS" (no dropdown)

## Next Steps

### Required Backend Implementation:
1. Update JWT token generation to include `childId` when applicable
2. Add `hasBranches` field to client configuration table
3. Implement branch creation API endpoint
4. Update existing APIs to handle `preference` parameter
5. Add branch listing API endpoint

### Frontend Next Steps:
1. Add routing for branch onboarding component
2. Update existing screens to include preference dropdown
3. Modify API services to send preference in requests
4. Create branch listing/management screen
5. Add branch onboarding flow after client login (if `hasBranches = true`)
6. Test all scenarios thoroughly

### Recommended Routes to Add:
```typescript
// In core-routing.module.ts
{
  path: 'branch-onboarding',
  component: BranchOnboardingComponent,
  canActivate: [AuthGuard],
  data: { roles: ['SUPER_ADMIN'] }
},
{
  path: 'branches',
  component: BranchListComponent,
  canActivate: [AuthGuard],
  data: { roles: ['SUPER_ADMIN'] }
}
```

## Testing Checklist

- [ ] SUPER_ADMIN with no branches - no dropdown shown
- [ ] SUPER_ADMIN with branches - dropdown shown with ALL/YOURS options
- [ ] Branch manager - no dropdown, fixed to YOURS
- [ ] Other roles - no dropdown, fixed to YOURS
- [ ] Preference persists across page navigation
- [ ] Preference clears on logout
- [ ] Token decoding works correctly
- [ ] Client onboarding captures hasBranches
- [ ] Branch onboarding form validation works
- [ ] API calls include preference parameter
- [ ] Responsive design works on mobile

## Files Created/Modified Summary

### Created Files (11):
1. `preference.service.ts` - Preference logic service
2. `preference-dropdown.component.ts` - Dropdown component
3. `preference-dropdown.component.html` - Dropdown template
4. `preference-dropdown.component.scss` - Dropdown styles
5. `branch.models.ts` - Branch data models
6. `branch.service.ts` - Branch API service
7. `branch-onboarding.component.ts` - Branch onboarding component
8. `branch-onboarding.component.html` - Branch onboarding template
9. `branch-onboarding.component.scss` - Branch onboarding styles

### Modified Files (5):
1. `auth.models.ts` - Added childId to token/session
2. `login.service.ts` - Store/retrieve childId
3. `onboarding.models.ts` - Added hasBranches field
4. `outlet-onboarding.component.html` - Added branches toggle
5. `outlet-onboarding.component.ts` - Added hasBranches to form
6. `client-onboarding.service.ts` - Include hasBranches in request

## Support & Questions

For questions or issues, please refer to:
- Angular documentation: https://angular.io/docs
- Material UI: https://material.angular.io/
- RxJS documentation: https://rxjs.dev/

---

**Implementation Date**: February 6, 2026
**Version**: 1.0.0
**Status**: ✅ Complete - Ready for Backend Integration
