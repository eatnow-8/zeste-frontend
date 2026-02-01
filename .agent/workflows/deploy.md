---
description: Steps to build and prepare the application for deployment
---

# Build and Deploy Workflow

1.  **Check Dependencies**: Ensure all packages are installed with `npm install`.
2.  **Run Tests**: Execute `npm run test` to ensure all unit tests pass before building.
3.  **Choose Environment**: Identify the target environment (Dev, QA, UAT, Prod).
4.  **Execute Build**:
    - For Production: `npm run build:prod`
    - For QA: `npm run build:qa`
    - For UAT: `npm run build:uat`
5.  **Verify Output**: Check the `dist/eat-now` directory for the generated build files.
6.  **Deployment**:
    - If using Vercel: `vercel --prod`
    - If using Docker: `docker build -t zeste-frontend .`
    - If using Jenkins: Push to branch to trigger `Jenkinsfile`.
7.  **Smoke Test**: After deployment, verify the application loads correctly in the target environment.
