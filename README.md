
# Eventora – An Event Ticket Booking System

Eventora is a full-stack event ticket booking and management platform designed to simplify event discovery, ticket reservations, booking management, and administrative operations.

The application is being developed with a focus on clean architecture, secure authentication, reliable business logic, responsive user interfaces, and Test-Driven Development (TDD).

## Product Scope

### User Features
- Secure user registration and login
- JWT-based authentication
- Browse upcoming events
- Search and filter events by name, venue, category, date, and price
- Book multiple tickets based on seat availability
- View personal booking history
- Cancel eligible bookings

### Admin Features
- Role-based access control
- Create, update, and delete events
- Manage event details and ticket pricing
- Manage seat availability
- Add additional seats to existing events

### Technical Features
- RESTful API architecture
- Transactional booking and cancellation
- Concurrency-safe seat management
- Database-level constraints and validations
- Responsive and modern user interface
- Automated backend and frontend testing

## Technology Stack

### Backend
- Python
- Django
- Django REST Framework (DRF)
- SimpleJWT
- django-cors-headers
- psycopg (PostgreSQL driver)

### Frontend
- React.js
- Vite
- Tailwind CSS
- React Router
- Axios
- HTML5
- CSS3
- JavaScript

### Database
- PostgreSQL

### Testing
- pytest
- pytest-django
- pytest-cov
- Vitest
- React Testing Library
- Testing Library User Event
- jest-dom

### Development Tools
- Git
- GitHub
- Visual Studio Code
- Codex

## Development Approach

Eventora follows Test-Driven Development (TDD) using the Red-Green-Refactor cycle:

1. **Red:** Write automated tests that define the expected behaviour.
2. **Green:** Implement the minimum functionality required to pass the tests.
3. **Refactor:** Improve code quality and maintainability without changing the verified behaviour.

The project emphasizes:

- Clean and maintainable code
- SOLID principles
- Separation of concerns
- Modular architecture
- Secure authentication and authorization
- Data integrity and consistency
- Meaningful automated test coverage
- Incremental development and version control

## Project Status

Backend APIs and automated backend tests are implemented. Frontend feature development, application screenshots, deployment readiness, and end-to-end user flows remain future work.

## Local Development

### Requirements

- Python 3.12
- Node.js 26 and npm 11 (or compatible versions meeting the Vite requirements)
- PostgreSQL 16 or newer

### Backend

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
Copy-Item .env.example .env
python -m pip install -r requirements.txt
```

Create the dedicated role and database using your PostgreSQL administrator. Connect to the maintenance database without putting the password in the command line:

```powershell
psql -h 127.0.0.1 -p 5432 -U ADMIN_USER -d postgres -W
```

At the `psql` prompt, create a non-superuser application role with the database-creation privilege required by pytest-django, set its password through psql's hidden prompt, and make it the database owner:

```text
CREATE ROLE eventora_user LOGIN CREATEDB;
\password eventora_user
CREATE DATABASE eventora_db OWNER eventora_user;
```

Set `DJANGO_SECRET_KEY`, `DB_NAME=eventora_db`, `DB_USER=eventora_user`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT` in `backend/.env`. The project reads that ignored local file; never commit it. The application role needs `CREATEDB` so pytest-django can create and remove its temporary test database. It does not need superuser privileges. The custom email-based user model and its initial migration were established before domain migrations. The development database has intentionally not been migrated during the TDD feature phases; pytest creates and removes an isolated test database.

For this local Phase 0 setup, PostgreSQL 17.6 is listening on 127.0.0.1:5432. The dedicated `eventora_db` database is owned by `eventora_user`; that role has `CREATEDB` and is not a superuser. A generated local application password and Django secret key are stored only in the ignored `backend/.env` file.

The implemented backend includes registration, login and JWT refresh; Event CRUD and protected listing/search; authenticated ticket booking; personal booking history; owner-only cancellation; and staff-only seat addition. The 11 mandatory backend endpoints are implemented. Event list and search return unpaginated arrays. Booking history returns only the authenticated user's confirmed and cancelled bookings. Booking and cancellation responses include event details, historical prices, status, timestamps, dynamically calculated `can_cancel`, and remaining availability. Inventory changes use PostgreSQL transactions and Event-first row locking.

Run the Django system check and complete backend test suite with:

```powershell
python manage.py check
pytest
```

The current backend suite contains 175 passing tests (verified with pytest against an isolated PostgreSQL test database). Measured coverage across the accounts, events, and bookings production modules is 95.56% line coverage and 82.98% branch coverage. Run the Django development server with `python manage.py runserver`.

The dedicated local development database `eventora_db` has the checked-in migrations applied. For a fresh local database, run `python manage.py migrate` before starting the API. Pytest uses a separate temporary database and does not use or reset the development data.

To seed repeatable local demonstration data after migrating, set strong, unique values for `EVENTORA_DEMO_ADMIN_PASSWORD`, `EVENTORA_DEMO_CUSTOMER_ONE_PASSWORD`, and `EVENTORA_DEMO_CUSTOMER_TWO_PASSWORD` in the ignored `backend/.env`, then run:

```powershell
python manage.py seed_demo_data
```

The command creates `admin@eventora.demo`, `customer1@eventora.demo`, `customer2@eventora.demo`, 12 Events, and confirmed/cancelled sample bookings. It does not display passwords; keep the values only in the local ignored environment file. Rerunning it does not duplicate records or reset current inventory or existing account passwords. Customers can also register through `POST /api/auth/register`; create a separate local administrator with `python manage.py createsuperuser`.

### Frontend

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

The frontend uses `VITE_API_BASE_URL` from `frontend/.env` when API integration is introduced. Run `npm run build` for a production build and `npm test -- --run` for a one-shot test run.

### Project notes

- `docs/architecture.md` describes the approved system boundaries and API conventions, including the Event array response.
- `docs/design-decisions.md` records the current decisions and assumptions.
- `docs/frontend-integration.md` documents the actual backend routes, payloads, permissions, and response formats for the future SPA.
- `docs/requirements-traceability.md` maps requirements to code and tests; pending means the behavior has not been implemented or verified.
- `reports/phase-0-verification.md` records actual infrastructure checks; it does not represent feature-complete application testing.
- `reports/phase-3-green-verification.md` records the actual Booking, concurrency, rollback, and backend test results.
- `reports/phase-4-green-verification.md` records the actual history, cancellation, seat-addition, concurrency, rollback, and backend test results.
- `reports/backend-readiness.md` records the current test, coverage, migration, demo-data, and HTTP smoke verification results.
- `reports/backend-coverage.xml` and `reports/backend-junit.xml` provide machine-readable coverage and test reports; `reports/backend-coverage-html/index.html` opens the HTML coverage report.
- No application screenshot has been captured yet. Add screenshots after real user-facing flows are available.

## My AI Usage

Codex assisted with requirements analysis, architecture and database planning, repository inspection, Phase 0 infrastructure setup, automated test generation, edge-case identification, backend implementation, debugging, PostgreSQL transaction/concurrency verification, and technical documentation through Phase 4. The owner provided project requirements and design decisions, initialized the repository, reviewed test contracts and implementation reports, and approved phase transitions and specified commits. The owner also reviewed and approved the narrow test setup correction in Phase 4; test assertions and production behavior were retained.

AI suggestions are treated as proposals and checked against the approved requirements, actual environment, dependency compatibility, Django checks, and automated tests. The backend's reported test results come from pytest output. Coverage was measured across accounts, events, and bookings, including branch coverage; the XML and HTML reports show exact included modules and uncovered lines. This session identified and corrected a type-only test setup defect after owner approval. During Phase 5 RED, Codex helped draft frontend behavior tests and document the planned routes, session handling, API integration, and design system; no frontend feature implementation was done in RED. AI assistance accelerated test drafting and implementation, while the review process caught assumptions and required database-level verification; AI output still requires human review and executable evidence.

The owner reviewed the proposed contracts, RED failures, and Phase 4 GREEN report; approved the narrow Phase 4 test setup correction and GREEN implementation; and authorized the RED and GREEN commits. No claim is made that the owner independently ran or manually verified tests beyond the recorded approvals.

Original Codex conversation records are stored by the installed tool in its native JSONL session format. The active session is still in progress and has not yet been copied into `prompts/`; after it closes, its original record will be copied there without editing. Later sessions will be preserved the same way. Review the records for credentials and permitted personal information before including them in a commit.

## Author

**Omkar Shenwai**

- GitHub: https://github.com/OmkarShenwai865
