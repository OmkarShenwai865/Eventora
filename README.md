# Eventora — Event Ticket Booking System

Eventora is a full-stack event ticket booking and management platform. Customers can discover upcoming events, reserve tickets, review booking history, and cancel eligible reservations. Staff can manage upcoming events and add ticket inventory.

## Features

- Email-based registration and login with JWT access and refresh tokens.
- Authenticated event discovery and combined name, venue, category, date, and price filters.
- Staff-only event creation, editing, deletion, and seat additions.
- Transactional ticket booking with availability protection, historical price snapshots, and owner-only cancellation.
- Responsive customer and administrator experiences with loading, empty, validation, success, and error states.

## Development Workflow

Application work followed Test-Driven Development: write focused failing tests (RED), implement only the required behavior (GREEN), then refactor without changing behavior. The repository history records RED and GREEN commits for authentication, Events, bookings, and the customer/administrator interfaces. Meaningful verification results are kept in `reports/`; the commit history was not rewritten to manufacture a TDD sequence.

## Technology Stack

Versions below are pinned in project manifests or were observed in the local verification environment.

| Area | Technology |
|---|---|
| Backend | Python 3.12.0; Django 5.2.20; Django REST Framework 3.18.3; SimpleJWT 5.5.1 |
| Database | PostgreSQL 17.6 (verified local instance); psycopg 3.3.10 |
| Frontend | React 19.3.1; Vite 8.4.2; Tailwind CSS 4.3.5; React Router 7.18.7; Axios 1.22.0 |
| Backend tests | pytest 9.2.0; pytest-django 4.14.0; pytest-cov 7.1.0; DRF APIClient |
| Frontend tests | Vitest 5.1.2; React Testing Library 16.3.3; user-event 14.6.15; jest-dom 8.0.0 |
| Browser verification | Playwright 1.40.0 in the verification environment; Microsoft Edge 159.0.4402.55 |
| Local JS runtime | Node.js 26.13.0; npm 11.20.0 |

The frontend and backend dependency versions are recorded in `frontend/package.json`, `frontend/package-lock.json`, and `backend/requirements.txt`. Playwright was an environment-level verification utility and is not a production dependency or included in the application manifests.

## Architecture

The Django backend is split into `accounts`, `events`, and `bookings` apps. Models and migrations define persisted data and database constraints; serializers validate API representations; views and permissions handle HTTP and authorization; services hold transactional business operations. A custom email-based user model was configured before the first migrations. PostgreSQL is the persistent database.

Ticket booking, cancellation, seat addition, and related event inventory operations use `transaction.atomic()` and a consistent Event-first row lock. Cancellation re-reads the booking under lock and revalidates owner, state, event time, and inventory bounds before changing either record. This prevents overbooking, double restoration, and partial inventory updates. Booking records retain unit-price and total-price snapshots.

The React app uses feature folders for authentication, events, bookings, and administration. A shared Axios client attaches access tokens and coordinates refresh; React Router guards improve navigation but do not replace backend authorization. Customer and staff UI use the same navy/violet design system. The admin collection is deliberately labelled **Upcoming Events**, as the current list and search APIs do not include past events.

See [architecture](docs/architecture.md), [design decisions](docs/design-decisions.md), and the [frontend/API integration reference](docs/frontend-integration.md) for more detail.

## API Reference

All paths include the `/api` prefix. Access refers to backend enforcement; the frontend is not the security boundary.

| Method and endpoint | Access | Purpose |
|---|---|---|
| `POST /api/auth/register` | Public | Create a regular account; returns user, access, and refresh tokens |
| `POST /api/auth/login` | Public | Authenticate by email/password; returns user and JWT pair |
| `POST /api/token/refresh` | Public with refresh token | Return a new access token |
| `POST /api/events` | Staff | Create an Event |
| `GET /api/events` | Authenticated | List upcoming Events |
| `GET /api/events/search` | Authenticated | Search/filter upcoming Events |
| `PUT /api/events/:id` | Staff | Fully replace writable Event fields, including absolute seat availability |
| `DELETE /api/events/:id` | Staff | Delete an Event without booking history; otherwise return conflict |
| `POST /api/events/:id/book` | Authenticated | Reserve `{"tickets": <positive integer>}` |
| `POST /api/events/:id/add-seats` | Staff | Add `{"seats": <positive integer>}` atomically |
| `GET /api/bookings/me` | Authenticated | List only the caller's confirmed and cancelled bookings |
| `POST /api/bookings/:id/cancel` | Booking owner | Cancel an eligible booking and restore its seats once |

The refresh route is additional to the 11 required application endpoints. Request/response formats, status codes, filtering parameters, and token behavior are documented in [frontend-integration.md](docs/frontend-integration.md).

## Business Rules and Design Decisions

- Event codes and user emails are normalized and protected by database uniqueness constraints, including case-insensitive uniqueness.
- Ticket quantities must be positive whole numbers no greater than current availability. Zero availability and zero-priced Events are allowed.
- Started Events cannot be booked; cancellation is restricted to the booking owner before the Event starts.
- Booking stores the original quantity, unit price, total price, timestamp, and status. Cancellation preserves that history.
- Event deletion is rejected while any booking history references the Event.
- Administrative Event `PUT` replaces `available_seats` with the submitted value. The dedicated Add Seats endpoint increments from locked server state; the displayed value in an edit form can become stale before save.
- JWT access lifetime is 15 minutes and refresh lifetime is 24 hours. Refresh rotation and blacklist/revocation support are disabled. Client-side logout removes the session from this browser but does not revoke an already-issued refresh token.
- INR is the display currency assumption. Django timestamps are timezone-aware and stored/configured in UTC.

## Local Setup

### Prerequisites

- Python 3.12 (3.12.0 was used for verification).
- PostgreSQL 16 or newer; PostgreSQL 17.6 was used locally.
- Node.js compatible with Vite 8 (Node 26.13.0 and npm 11.20.0 were verified).
- Git.

### Clone and configure PostgreSQL

```powershell
git clone <Eventora-repository-url> Eventora
cd Eventora
```

Create a dedicated, non-superuser application role and database. Connect to your PostgreSQL maintenance database; `-W` prompts for the administrator password without putting it in command history:

```powershell
psql -h 127.0.0.1 -p 5432 -U POSTGRES_ADMIN -d postgres -W
```

At the `psql` prompt, if these names do not already exist:

```sql
CREATE ROLE eventora_user LOGIN CREATEDB;
\password eventora_user
CREATE DATABASE eventora_db OWNER eventora_user;
```

`CREATEDB` is needed by pytest-django for its isolated temporary test database. The application role does not need superuser rights. If the role or database already exists, inspect it and avoid replacing unrelated data.

### Backend

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set these variables in the ignored `backend/.env` using private local values:

```dotenv
DJANGO_SECRET_KEY=replace-with-a-long-random-local-key
DJANGO_DEBUG=true
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost
DB_NAME=eventora_db
DB_USER=eventora_user
DB_PASSWORD=replace-with-your-local-database-password
DB_HOST=127.0.0.1
DB_PORT=5432
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
EVENTORA_DEMO_ADMIN_PASSWORD=choose-a-strong-local-password
EVENTORA_DEMO_CUSTOMER_ONE_PASSWORD=choose-a-strong-local-password
EVENTORA_DEMO_CUSTOMER_TWO_PASSWORD=choose-a-strong-local-password
```

Never commit `.env` or put passwords in command arguments, screenshots, or reports. Run migrations and create repeatable demo records:

```powershell
python manage.py migrate
python manage.py check
python manage.py seed_demo_data
```

The seed command creates `admin@eventora.demo`, `customer1@eventora.demo`, `customer2@eventora.demo`, 12 Events, and two sample bookings. It uses the three password variables above, does not print their values, and can be rerun without resetting passwords or inventory. For a separate administrator, use `python manage.py createsuperuser`.

Run the backend in this terminal:

```powershell
python manage.py runserver
```

Run tests from `backend/`:

```powershell
pytest
pytest --cov=accounts --cov=events --cov=bookings --cov-branch --cov-report=term-missing --cov-report=xml:../reports/backend-coverage.xml --cov-report=html:../reports/backend-coverage-html --junitxml=../reports/backend-junit.xml
```

### Frontend

In another terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

`frontend/.env` uses `VITE_API_BASE_URL=http://localhost:8000/api` by default. Run frontend verification/build with:

```powershell
npm test -- --run
npm run build
```

Do not set production secrets in Vite variables; values with the `VITE_` prefix are available to the browser.

## Testing and Verification

Recorded results, not projections:

- Backend: **175 passed** in the complete PostgreSQL-backed suite.
- Backend line coverage: **95.56%**; branch coverage: **82.98%**. Coverage is measured for accounts, events, and bookings production modules. The combined coverage.py total is 94%; it is not the line-coverage figure.
- Frontend: **54 passed** across four test files.
- Browser: **25 workflow checks** passed in Phase 6 and **21 final visual/access checks** passed using Edge/Playwright. The latter checked 375px, 768px, and 1440px layouts and the customer/admin dialogs. One non-application browser warning remains: the default `/favicon.ico` request returns 404; no application JavaScript errors were observed.
- Frontend production build: **passed** with Vite 8.4.2.

Reports: [backend readiness and coverage notes](reports/backend-readiness.md), [coverage summary](reports/backend-coverage-summary.txt), [coverage XML](reports/backend-coverage.xml), [backend JUnit XML](reports/backend-junit.xml), [frontend JUnit XML](reports/frontend-junit.xml), [Phase 6 browser/build report](reports/phase-6-green-verification.md), and [final requirements audit](reports/final-requirements-audit.md). HTML coverage is available at `reports/backend-coverage-html/index.html`.

The documented uncovered backend paths are primarily uniqueness-conflict error mapping and defensive seed/manager branches. See the readiness report for exact modules and missed lines; no defect was observed in these paths. No production deployment has been performed. The final audit classifies each mandatory requirement and records remaining owner actions.

### Screenshots

All images below were captured from the running application using local seeded demo records; screenshots contain no passwords or tokens.

| Customer discovery | Responsive customer view |
|---|---|
| ![Eventora customer event discovery](screenshots/eventora-customer-desktop.png) | ![Eventora customer mobile layout](screenshots/eventora-customer-mobile.png) |

| Login | Registration |
|---|---|
| ![Eventora login](screenshots/eventora-login-desktop.png) | ![Eventora registration](screenshots/eventora-register-desktop.png) |

| Booking confirmation | My bookings cancellation confirmation |
|---|---|
| ![Ticket booking dialog](screenshots/eventora-booking-dialog.png) | ![Cancellation confirmation dialog](screenshots/eventora-cancellation-confirmation.png) |

| Administrator Event management | Add Seats dialog |
|---|---|
| ![Eventora administrator dashboard](screenshots/eventora-admin-desktop.png) | ![Add seats dialog](screenshots/eventora-admin-add-seats.png) |

The `screenshots/` directory also includes advanced filters, create/edit forms, delete confirmation, and 768px tablet views.

## Known Limitations

- Customer and admin Event list/search APIs show upcoming Events only; no past-event management list exists.
- Full Event `PUT` uses absolute seat availability and can overwrite a newer displayed count if concurrent administrative changes occur before save. Add Seats is atomic and additive.
- JWT refresh tokens are not rotated or blacklisted; logout is local to the current browser session.
- The frontend stores session data in `sessionStorage`, which is readable by same-origin JavaScript and is not an XSS defense.
- The browser automatically requests `/favicon.ico`, which currently returns 404. No production deployment or production security review is claimed.
- Original conversation submission is incomplete until the active native Codex session is copied after closure and any separate owner-held ChatGPT exports are supplied. See [`prompts/README.md`](prompts/README.md).

## My AI Usage

Codex was the AI tool used in the accessible development sessions. It assisted with requirements analysis, architecture and database planning, focused test drafting, RED/GREEN implementation suggestions, backend and frontend code, debugging, PostgreSQL transaction/concurrency verification, coverage review, Edge/Playwright checks, screenshots, and documentation. No other AI tool contribution is evidenced by the accessible project records; if the owner used separate ChatGPT conversations, those complete exports still need to be added to `prompts/`.

The project owner supplied the product decisions and constraints, initialized Git, reviewed test failures and implementation results, approved phase transitions and specific test corrections, and authorized only the explicitly requested commits. AI-generated code is not represented as independently authored by the owner. Changes were checked against the approved contracts with pytest, Vitest/React Testing Library, Django checks, migration checks, PostgreSQL-backed concurrency/rollback tests, Vite builds, and browser interactions as recorded in the reports.

Specific corrections illustrate AI limitations: an ORM constraint assertion initially treated `Lower(F("email"))` metadata incorrectly; a booking test needed a refreshed persisted snapshot; the frontend tests exposed ambiguous text matching, incorrect staff session setup, ISO timestamp representation differences, and browser number-input normalization. Each correction was reviewed and authorized, and the underlying business requirements were retained. AI accelerated drafting and surfaced edge cases, but its assumptions and assertions still required human review and executable evidence.

The commit audit found two early commits without a canonical Codex co-author trailer: the initial repository commit (`71af2b9`) and Phase 0 commit (`dfb4ee5`) use Markdown-formatted attribution text rather than the required Git trailer. The Phase 4 RED commit (`f04dee1`) does contain the canonical trailer, and the remaining 16 commits are correctly attributed. No commits were amended or rewritten.

Complete Codex JSONL session copies and their redaction/status notes are in [`prompts/`](prompts/). Ten completed histories are present. The active conversation and any separate ChatGPT exports remain pending; this README does not claim otherwise.

## Project Documentation

- [Architecture](docs/architecture.md)
- [Design decisions](docs/design-decisions.md)
- [Requirements traceability](docs/requirements-traceability.md)
- [Backend/frontend API integration](docs/frontend-integration.md)
- [Phase 6 GREEN verification](reports/phase-6-green-verification.md)
- [Final requirements audit](reports/final-requirements-audit.md)

## Author

**Omkar Shenwai**

- GitHub: [OmkarShenwai865](https://github.com/OmkarShenwai865)
