
# Eventora – An Event Ticket Booking System

Eventora is a full-stack event ticket booking and management platform designed to simplify event discovery, ticket reservations, booking management, and administrative operations.

The application is being developed with a focus on clean architecture, secure authentication, reliable business logic, responsive user interfaces, and Test-Driven Development (TDD).

## Planned Features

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

Currently under active development.

Features, setup instructions, API documentation, application screenshots, and test reports will be added progressively as development advances.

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

Set `DJANGO_SECRET_KEY`, `DB_NAME=eventora_db`, `DB_USER=eventora_user`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT` in `backend/.env`. The project reads that ignored local file; never commit it. The application role needs `CREATEDB` so pytest-django can create and remove its temporary test database. It does not need superuser privileges. Phase 0 does not apply migrations; the custom email-based user model must be introduced before the first migration in Phase 1.

For this local Phase 0 setup, PostgreSQL 17.6 is listening on 127.0.0.1:5432. The dedicated `eventora_db` database is owned by `eventora_user`; that role has `CREATEDB` and is not a superuser. A generated local application password and Django secret key are stored only in the ignored `backend/.env` file.

The implemented backend includes registration/login/JWT refresh, Event CRUD, protected event listing/search, and authenticated ticket booking. Event list and search responses are unpaginated JSON arrays; individual Event objects include `id`, `event_code`, `name`, `venue`, `category`, `starts_at`, `ticket_price`, `available_seats`, `created_at`, and `updated_at`. A successful booking returns a flat booking object with `id`, `event_id`, `event_name`, `event_starts_at`, `tickets`, `unit_price`, `total_price`, `booked_at`, `status`, `cancelled_at`, `can_cancel`, and remaining `available_seats`. Cancellation, booking history, seat addition, and frontend flows remain pending.

Run the Django system check and complete backend test suite with:

```powershell
python manage.py check
pytest
```

The current backend suite contains 140 passing tests. Run the Django development server with `python manage.py runserver`.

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
- `docs/requirements-traceability.md` maps requirements to planned code and tests; pending means the behavior has not been implemented or verified.
- `reports/phase-0-verification.md` records actual infrastructure checks; it does not represent feature-complete application testing.
- `reports/phase-3-green-verification.md` records the actual Booking, concurrency, rollback, and backend test results.
- No application screenshot has been captured yet. Add screenshots after real user-facing flows are available.

## My AI Usage

Codex is the AI tool used so far. It assisted with requirements analysis, architecture and database planning, repository inspection, Phase 0 infrastructure setup, and technical documentation. The project owner reviewed the proposed architecture, corrected access-control assumptions, selected the final design constraints, and authorized Phase 0. No application business functionality has been implemented in Phase 0.

AI suggestions are treated as proposals and checked against the approved requirements, actual environment, dependency compatibility, Django checks, frontend build, and automated tests as those checks become available. AI-generated test results, coverage, manual review, or human contributions are not claimed unless they actually occurred. The workflow has helped organize the setup and surface decisions early; its limitations include potentially stale version advice and incorrect assumptions, which require independent verification.

Potential assistance in later phases includes pair programming, test case drafting, implementation and refactoring, debugging, code review, and documentation. These are planned uses, not claims that those activities have already happened. The project owner reviews and approves each phase; verified behavior is supported by actual automated test output.

Original Codex conversation records are stored by the installed tool in its native JSONL session format. The active session is still in progress and has not yet been copied into `prompts/`; after it closes, its original record will be copied there without editing. Later sessions will be preserved the same way. Review the records for credentials and permitted personal information before including them in a commit.

## Author

**Omkar Shenwai**

- GitHub: https://github.com/OmkarShenwai865
