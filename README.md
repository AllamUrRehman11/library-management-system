# Library Management System

A university library app with four portals (Admin, Librarian, Member, Acquisitions Officer). It is **frontend only**: data starts as JSON seed files and every change is kept in browser storage (`localStorage`). There is no database and no backend server.

Course: CS-414 Software Design and Architecture (Fall 2026).

## Status

### Day 1: Foundation
- Next.js (App Router) project setup
- JSON seed data for users and library rules
- Storage adapter over `localStorage`
- Base repository and user repository
- Auth service (login, logout, session)
- Role guard so each portal only opens for its own role
- Login page with demo accounts

## Run it locally

Requirements: Node.js 18.18 or newer (Node 20 LTS recommended).

```bash
npm install
npm run dev
```

Open http://localhost:3000. You will be sent to the login page.

To build for production:

```bash
npm run build
npm start
```

## Demo accounts

These accounts exist only for testing. Passwords are stored in plain text in `data/seed/users.json` on purpose, because this is a frontend-only demo. Do not use real passwords here.

| Username     | Password   | Portal                      |
|--------------|------------|-----------------------------|
| admin        | admin123   | Admin (`/portal/admin`)     |
| librarian    | lib123     | Librarian (`/portal/librarian`) |
| member       | member123  | Member (`/portal/member`)   |
| acquisitions | acq123     | Acquisitions (`/portal/acquisitions`) |

## Folder structure

```
app/                     UI only: pages and layouts (no storage access here)
  login/                 Login page
  portal/[role]/         One route for all portals, protected by RoleGuard
lib/
  guards/                RoleGuard component (blocks pages of other portals)
  services/              Business logic and rules (auth now, more on later days)
  repositories/          Data access. Hides JSON and storage from the services
  storage/               Thin wrapper over localStorage
  utils/                 Shared errors and helpers
data/seed/               JSON seed files, loaded on first launch
```

## Architecture (Day 1 view)

```
UI (app/)  ->  Services (lib/services/)  ->  Repositories (lib/repositories/)  ->  Storage (lib/storage/)
                                                    |
                                                    +-> JSON seed (data/seed/) on first launch
```

Rule: the UI never reads or writes storage directly. It calls a service, the service calls a repository, and only the repository touches data.

## Design pattern in use (Day 1)

| Pattern     | Where                                  | Problem it solves                                              |
|-------------|----------------------------------------|----------------------------------------------------------------|
| Repository  | `lib/repositories/base-repository.js`  | Services should not know whether data lives in JSON or storage. |

What would go wrong without it: every service would parse `localStorage` and JSON itself. Switching to a real API later would mean editing every service, and bugs in data handling would show up in many places.

## Error handling

Services throw a `ServiceError` with one of these codes: `INVALID_INPUT`, `NOT_ALLOWED`, `NOT_FOUND`, `CONFLICT`, `STORAGE_FAILED`. The UI shows the message to the user.

## Changing the library rules

`data/seed/rules.json` holds the member type limits, loan periods, fine rates and library-wide rules. The values are placeholders and should be confirmed with the instructor before the rules are used in the business logic (Day 3 and later).

## Team

- Abdul Aleem Qasim (F2024-0437)
- Mehak Butt (F2024-0286)
- Allam Ur Rehman Khan (F2024-0307)
