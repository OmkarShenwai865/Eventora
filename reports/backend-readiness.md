# Backend Readiness Verification

## Commit and repository

Phase 4 GREEN commit: `b2be994e5dafdaced0806fb83d3530d0d697a4ac` (`feat(bookings): add personal history, cancellation, and seat addition`). Phase 4 RED remains `f04dee17490df58313b664fd678581dde1b025c8`. This report and generated readiness artifacts are uncommitted; no push or history rewrite occurred.

## Automated tests and coverage

The complete PostgreSQL-backed backend suite passed:

```text
175 passed in 341.74s
```

JUnit XML records 175 tests, 0 failures, 0 errors, and 0 skipped. The coverage run included the runtime modules, URL/view/service/serializer/model/manager modules, management seed command, and migration packages for accounts, events, and bookings. It used branch measurement and did not include test modules in the coverage source.

- Line coverage: **95.56%** (`line-rate=0.9556` in XML)
- Branch coverage: **82.98%** (`branch-rate=0.8298` in XML)
- Coverage.py combined total: **94%** (541 statements, 24 missed, 94 branches, 10 partial)
- Terminal details and missing lines: `reports/backend-coverage-summary.txt`
- Machine-readable coverage: `reports/backend-coverage.xml`
- Test execution: `reports/backend-junit.xml`
- HTML report: `reports/backend-coverage-html/index.html`

The most significant uncovered production path is duplicate Event-code `IntegrityError` recovery in `events/services.py` (lines 24–33, 41–42, and 57–60), including translation of a concurrent database uniqueness collision into a field validation response. The PostgreSQL unique index still prevents duplicate data, but the friendly error-mapping race path lacks a direct concurrency test. Registration's analogous concurrent email-conflict recovery (`accounts/views.py:33`) is also uncovered. No defect was observed in either path during this work. Other misses are lower-risk manager guards, password-validator failure handling and defensive seed-command errors, plus model string representations and a strict serializer type branch. Booking transactions, cancellation, seat addition, authentication/permissions, database constraints, and migration execution are covered by the passing suite.

## Development database and migrations

Before migration, configuration was confirmed as database `eventora_db`, role `eventora_user`, PostgreSQL 17.6 on the local instance. The inspected migration plan included Django system migrations and the project migrations. `python manage.py migrate --noinput` completed successfully. `showmigrations` marks `accounts.0001_initial`, `events.0001_initial`, and `bookings.0001_initial` applied; `manage.py check` found no issues; `makemigrations --check --dry-run` reported no changes.

Database inspection confirmed the custom user's case-insensitive email unique index, Event's case-insensitive event-code unique index and nonnegative price/seat checks, and Booking's positive ticket, nonnegative monetary-value, and supported-status checks. No database was dropped or recreated. Test execution used the temporary pytest database; it was absent after the run.

## Demo data

`python manage.py seed_demo_data` created 3 demo users, 12 Events, and 2 sample bookings in `eventora_db`. The data includes Indian venues, INR prices, varied upcoming dates/categories/availability, a sold-out upcoming Event, a past Event, and one confirmed plus one cancelled Booking. The confirmed two-ticket sample is reflected in the Mumbai Event's 98 remaining seats from its 100-seat initial inventory.

Two seed-command tests passed. They verify repeat execution does not duplicate records, reset Event inventory, or overwrite passwords, and that missing local password configuration leaves no partial data. The three strong demo account passwords are held only in ignored `backend/.env`; neither values nor database credentials were printed or included in reports.

## HTTP smoke testing

The Django development server was started on `127.0.0.1:8000` and stopped after the smoke run. HTTP checks against the migrated development database verified:

- Anonymous event listing returns 401; a regular user cannot create Events or add seats (403).
- Demo admin login and JWT refresh return 200. Registration returns 201, login accepts normalized email, and the response omits passwords.
- Vite-origin CORS preflight returns 200 with the configured allowed origin.
- Admin Event create/update/delete return 201/200/204; protected listing/search return 200; deletion of an Event with booking history returns 409.
- Staff seat addition returns 200 and increments availability; booking returns 201 and deducts seats.
- Personal history is scoped to the caller; a second customer sees an empty array and receives 404 when cancelling the first customer's booking.
- Owner cancellation returns 200, restores inventory and retains price snapshots; a repeated cancellation returns 409.

The smoke script removed only its uniquely identified test users, bookings, and Events. Development database totals afterward remained 3 users, 12 Events, and 2 demo bookings.

## Frontend integration readiness

`docs/frontend-integration.md` documents the actual base URL, token shapes and expiry/rotation behavior, Event and Booking response shapes, search parameters, admin contracts, error statuses, CORS, timezone, and INR formatting. All 11 mandatory endpoint/method routes were checked with Django's resolver. Backend API readiness is complete; React feature flows, browser-level integration, and screenshots remain pending.

Coverage gaps above are test opportunities, not known production defects. Coverage is measured; no 100% target was pursued. No frontend features or optional backend functionality were introduced.
