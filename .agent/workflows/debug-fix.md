---
description: Steps to debug and fix an issue in the application
---

# Debug and Fix Workflow

1.  **Reproduce the Issue**: Run the application locally with `npm run start:dev` and identify the steps to trigger the bug.
2.  **Locate the Code**:
    - Use "Inspect Element" to find the component selector.
    - Search for the selector or related text in the codebase.
    - Check the browser console for errors.
3.  **Analyze Data Flow**:
    - Add console logs or use browser debugger to inspect variables.
    - check `ApiService` calls if it's a data-related issue.
    - Check RxJS streams for unexpected behaviors.
4.  **Implement Fix**:
    - Apply changes following `angular-standards.md`.
    - Ensure styling follows `ui-standards.md`.
5.  **Verify**:
    - Test the specific scenario.
    - Check for side effects in related components.
6.  **Commit**: (Optional) Describe the fix clearly.
