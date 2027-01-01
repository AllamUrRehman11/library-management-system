# Library Management System

CS-414 Software Design and Architecture project. A frontend-only Library Management System built with Next.js 15 (App Router), React 19 and JavaScript. There is no backend: data lives in JSON seed files and browser localStorage.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm test           # unit tests (vitest)
```

## Demo accounts

| Portal | Username | Password |
|---|---|---|
| Admin | admin | admin123 |
| Librarian | librarian | lib123 |
| Member (Student) | member | member123 |
| Acquisitions Officer | acquisitions | acq123 |

New members can create an account from the sign-in page ("New member? Create an account").

Known limitation: passwords are stored in plain text in `data/seed/users.json` and localStorage. This is acceptable for a coursework demo and is not production practice.

## Architecture

Style: layered architecture with a thin Repository/Adapter persistence boundary. The UI never touches storage.

```
Presentation   app/, components/          React pages and components. Calls services only.
     |
Business       lib/services/              Use-case services (circulation, fines, acquisitions, ...)
     |         lib/domain/                 Pure rules: state tables, fine strategies, charges, issue chain, factories
     |         lib/commands/               Undoable circulation commands
     |         lib/security/, lib/guards/  Role checks (service level and route level)
     |
Persistence    lib/repositories/          One repository per collection (BaseRepository subclasses)
     |
Database       lib/storage/               LocalStorageAdapter (storage boundary)
               data/seed/*.json           Seed data (14 collections)
```

Cross-cutting: `lib/events/event-bus.js` (Observer over BroadcastChannel, so open tabs sync), `lib/services/clock-service.js` (demo clock that drives due dates), `lib/services/circulation-tick.js` (reacts to clock changes).

## Design patterns

| Pattern | Family | Where | Requirement it serves | What would go wrong without it |
|---|---|---|---|---|
| State | Behavioural | `lib/domain/state-machine.js` | Loan, copy, reservation, acquisition and waiver lifecycles | Any code could move a lost book back to "active"; invalid transitions spread across services |
| Strategy | Behavioural | `lib/domain/fine-strategies.js`, `lib/domain/ranking-strategies.js` | Fine per member type (A3), popularity and category ranking (S9) | Each new member type or fine rule would need an `if` in the loan service |
| Observer | Behavioural | `lib/events/event-bus.js` | Open tabs sync, clock changes trigger reservation expiry and notices | Tabs show stale data; the loan service would call reservation and notice code directly |
| Chain of Responsibility | Behavioural | `lib/domain/issue-checks.js` | Issue rules: active member, loan limit, unpaid fines, copy available, reservation priority | One long function with mixed checks; hard to test each rule alone |
| Command | Behavioural | `lib/domain/command.js`, `lib/commands/circulation-commands.js` | Undo the last issue, return or renewal (librarian desk) | No safe undo; snapshots would be ad hoc |
| Decorator | Structural | `lib/domain/charges.js` | Lost book = price + processing fee (L9) | Lost-charge code would branch on fee options |
| Facade | Structural | `lib/services/circulation-service.js` and other services | One call for issue/return/renew | Screens would coordinate many services and repeat the rules |
| Repository | Structural | `lib/repositories/` | Data access for all collections; UI never touches storage | Storage details leak into services and UI |
| Adapter | Structural | `lib/storage/storage.js` | localStorage behind one interface | Repositories would call `window.localStorage` directly (and could not be tested in Node) |
| Factory | Creational | `lib/domain/factories.js` | Create accounts with validation; create print or digital titles | Validation duplicated in every form and import |
| Singleton | Creational | `eventBus`, `clockService`, `commandHistory` | One event bus, one clock, one undo history | Two clocks or two undo stacks would disagree |

Patterns from at least two families are used (behavioural, structural, creational). Design choices are also explained in `docs/` where relevant.

## SOLID

- **S:** each service owns one area (fines, accounts, acquisitions). Each repository owns one collection.
- **O:** new fine rules and ranking rules are new strategy objects; existing services are not edited.
- **L:** repositories share the `BaseRepository` contract; subclasses do not change its behaviour.
- **I:** small, focused service interfaces; screens import only the service they use.
- **D:** `BaseRepository` takes its store as a parameter; `createReservationService(deps)` takes its dependencies.

## Business rules (where they live)

- Issue limits by member type, unpaid fine threshold, active reservations: `lib/domain/issue-checks.js`
- Fine = max(0, daysLate − graceDays) × member type rate, capped: `lib/domain/fine-strategies.js`
- Renewal blocked when reserved or renewal limit reached: `lib/services/circulation-service.js`
- Reserved copy held for N days then passed on: `lib/services/reservation-service.js`
- Lost copy = book price + processing fee, leaves stock: `lib/domain/charges.js`
- Waivers above the set amount need admin approval and are audited: `lib/services/fine-service.js`

Rule values live in `data/seed/rules.json` (member types, grace days, caps, fees, thresholds).

## Tests

`tests/domain.test.js` (State, Strategy, Decorator, Factory, ISBN, CSV), `tests/circulation.test.js` (issue chain, returns and fines, renewals, lost books, undo, payments, waivers), `tests/acquisitions.test.js` (suggestions, orders and approval, late flags, e-book slots, ratings).

## Team

- Mehak Butt
- Abdul Aleem Qasim
- Allam Ur Rehman Khan
