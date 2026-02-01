---
name: api-generator
description: Skill for generating API services and models based on backend contracts.
---

# API Generator Skill

Use this skill when integrating new backend endpoints.

## Instructions

1.  **Define Model**: Create an interface in `src/app/core/models/` or within the feature folder.
2.  **Register Path**: Add the new endpoint to `APIPath` enum in `src/app/common-library/api-enum.ts`.
3.  **Generate Service**: Create/Update the service to include methods for the new API.
4.  **Use ApiService**: Always inject and use the base `ApiService` from `src/app/common-library/services/api.service.ts` to ensure headers and error handling are consistent.

## Example Service Method
```typescript
getData(id: string): Observable<MyModel> {
  return this.apiService.get<MyModel>(`${APIPath.MY_ENDPOINT}/${id}`);
}
```
