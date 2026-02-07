# Backend Support Status - Parent-Child Hierarchy

## Current Status: ⚠️ Partial Implementation

The frontend implementation for parent-child hostel hierarchy is **complete**, but certain features require backend API updates before they can be fully functional.

## ✅ Working Features (No Backend Changes Required)

### 1. Token Enhancement
- **Status**: ✅ Ready
- **Frontend**: Fully implemented to decode `childId` from JWT token
- **Backend Required**: Update JWT token generation to include `childId` field when user belongs to a child hostel

**Example Token Structure Needed:**
```json
{
  "sub": "username",
  "roles": ["SUPER_ADMIN"],
  "clientId": "client123",
  "childId": "child456",  // Add this for branch managers
  "iat": 1234567890,
  "exp": 1234567890
}
```

### 2. Preference Service
- **Status**: ✅ Fully Working
- **Frontend**: Complete logic implementation
- **Backend Required**: No changes needed (clientside logic only)

### 3. Preference Dropdown Component
- **Status**: ✅ Fully Working
- **Frontend**: Ready to use in any screen
- **Backend Required**: APIs must accept `preference` parameter

## ⚠️ Features Requiring Backend Updates

### 1. hasBranches Field in Client Onboarding
- **Status**: ⚠️ **Currently Commented Out**
- **Frontend**: Toggle is visible in UI, value stored in sessionStorage
- **Backend Required**: Add `hasBranches` field to `ClientOnboardingRequest` DTO

**Current Error:**
```json
{
  "success": false,
  "message": "Unrecognized field \"hasBranches\"...",
  "status": 400
}
```

**Fix Required in Backend:**
```java
// In ClientOnboardingRequest.java
public class ClientOnboardingRequest {
    // ... existing fields ...
    
    private Boolean hasBranches;  // Add this field
    
    // Add getter/setter
    public Boolean getHasBranches() {
        return hasBranches;
    }
    
    public void setHasBranches(Boolean hasBranches) {
        this.hasBranches = hasBranches;
    }
}
```

**Frontend Code (Currently Commented):**
```typescript
// In client-onboarding.service.ts line 301
// hasBranches: hostelData.hasBranches || false,
// ⬆️ This is commented out until backend supports it
```

**Workaround in Place:**
- The UI toggle is still visible and functional
- Value is stored in `sessionStorage` as `zeste_has_branches`
- Can be retrieved later when backend is ready

### 2. Branch Creation API
- **Status**: ⚠️ Waiting for Backend
- **Frontend**: Service and component ready
- **Endpoint Needed**: `POST /zestecore/branches/create`

**Expected Request:**
```json
{
  "requestObject": {
    "parentClientId": "client123",
    "hostelName": "Branch Name",
    "hostelType": "BOYS",
    "addressLine1": "Address",
    "city": "City",
    "state": "State",
    "pincode": "123456",
    "contactEmail": "branch@email.com",
    "managerName": "Manager Name",
    "managerPhone": "9876543210",
    "managerEmail": "manager@email.com"
  }
}
```

**Expected Response:**
```json
{
  "success": true,
  "data": {
    "childId": "child789",
    "hostelName": "Branch Name",
    "message": "Branch created successfully"
  },
  "message": "Success",
  "status": 200
}
```

### 3. Preference Parameter in Existing APIs
- **Status**: ⚠️ Needs Backend Updates
- **Frontend**: Service ready to send preference
- **APIs to Update**: All listing/data fetch APIs

**Expected Request Format:**
```json
{
  "requestObject": {
    "preference": "ALL",  // or "YOURS"
    "page": 0,
    "size": 10
    // ... other existing fields
  }
}
```

**Backend Logic Required:**
```java
if ("ALL".equals(preference)) {
    // Return data for all child hostels under parentClientId
} else if ("YOURS".equals(preference)) {
    // Return data only for current hostel (childId or clientId)
}
```

### 4. Branch Listing API
- **Status**: ⚠️ Waiting for Backend
- **Frontend**: Service ready
- **Endpoint Needed**: `POST /zestecore/branches/all`

**Expected Request:**
```json
{
  "requestObject": {
    "parentClientId": "client123",
    "page": 0,
    "size": 10
  }
}
```

### 5. Client Configuration APIs
- **Status**: ⚠️ Waiting for Backend
- **Endpoints Needed**:
  - `POST /zestecore/client-config/update`
  - `POST /zestecore/client-config/get`

## 🔧 Quick Fix Guide

### To Enable hasBranches Field Immediately:

**Step 1: Update Backend DTO**
```java
// ClientOnboardingRequest.java
@JsonProperty("hasBranches")
private Boolean hasBranches = false;
```

**Step 2: Uncomment Frontend Code**
```typescript
// In client-onboarding.service.ts, line 301, uncomment:
hasBranches: hostelData.hasBranches || false,
```

**Step 3: Test**
- Submit hostel onboarding with toggle ON
- Verify backend receives and stores the value

## 📋 Implementation Priority

### High Priority (Required for Basic Function)
1. ✅ Add `hasBranches` field to `ClientOnboardingRequest` DTO
2. ✅ Update JWT token to include `childId`
3. ✅ Implement preference parameter in listing APIs

### Medium Priority (Enhanced Features)
4. Branch creation API endpoint
5. Branch listing API endpoint
6. Client configuration APIs

### Low Priority (Future Enhancements)
7. Branch update API
8. Branch deletion/deactivation
9. Branch manager assignment
10. Branch analytics

## 🧪 Testing Scenarios

### Once Backend is Updated:

1. **Test hasBranches Toggle**
   - Create hostel with toggle ON
   - Verify `hasBranches: true` saved in database
   - Create hostel with toggle OFF
   - Verify `hasBranches: false` or null in database

2. **Test Token with childId**
   - Create branch manager user
   - Login as branch manager
   - Verify token contains `childId`
   - Verify preference dropdown NOT shown
   - Verify preference fixed to "YOURS"

3. **Test Parent Account**
   - Login as parent (has branches, no childId)
   - Verify preference dropdown IS shown
   - Switch between ALL and YOURS
   - Verify API calls include correct preference
   - Verify data changes based on preference

## 📞 Contact

For backend implementation questions, refer to:
- **API Spec**: (Add your API documentation link)
- **Backend Team**: (Add contact info)
- **Frontend Lead**: (Add contact info)

---

**Last Updated**: February 6, 2026
**Status**: Frontend Complete, Awaiting Backend Support
