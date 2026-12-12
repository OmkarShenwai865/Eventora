# Phase 2 — Event Management and Discovery GREEN

## Implementation

The `events` Django app now provides an Event model with UUID key, required event fields, UTC-aware timestamps, DecimalField price, integer availability, and automatic created/updated timestamps. Event codes are trimmed and uppercased by the model write path and serializer. PostgreSQL constraints enforce `Lower(event_code)` uniqueness and nonnegative ticket price and seats. Zero price and zero seats are valid.

The initial migration is `backend/events/migrations/0001_initial.py`. It creates the model and all three constraints. The migration was generated and applied only to pytest-django's temporary test database during tests; it was not applied to the development database.

`EventSerializer` handles API validation and representation; `EventSearchSerializer` validates query parameters; `views.py` handles HTTP and built-in `IsAuthenticated`/`IsAdminUser` permissions; `services.py` owns transactional writes. Create/update convert a concurrent duplicate-code constraint violation into a field validation error. PUT locks the Event row with `select_for_update()` while it validates and saves. Delete also locks the Event row. This establishes a consistent Event-first lock point for future booking/inventory operations.

The collection and search endpoints return an unpaginated JSON array, matching the approved RED test contract; pagination remains optional. Search uses AND semantics, case-insensitive partial name/venue matches, case-insensitive exact category, offset-aware ISO-8601 dates, inclusive date and price bounds, strict future-event filtering, and deterministic `starts_at`, `event_code` ordering.

## Verification

- Event tests: **58 passed** (`python -m pytest events/tests -q --tb=short`). All prior 45 setup errors were resolved; the tests executed against the temporary PostgreSQL database.
- Existing authentication regression tests: **52 passed** (`python -m pytest accounts/tests -q --tb=short`).
- Complete backend suite after final implementation changes: **110 passed** (`python -m pytest -q --tb=short`).
- The Event model tests insert duplicate codes and negative values directly through the ORM inside transactions; PostgreSQL rejected them through the database constraints independently of serializer validation.
- Django system check: **no issues**.
- Migration consistency: `makemigrations --check --dry-run` reported **No changes detected**.
- PostgreSQL development connection: `eventora_db`, PostgreSQL 17.6, user `eventora_user`. The development database has no `django_migrations` table. pytest's temporary database was removed after tests.

The initial GREEN run found two API failures because negative ticket prices reached PostgreSQL and surfaced as `IntegrityError`. Serializer-level nonnegative validation was added, preserving the database constraint as independent protection. The affected tests then passed; no tests were modified.

## Limitations and pending work

- Booking-history deletion protection and its integration tests are deferred until the Booking model exists. Do not consider event deletion policy complete until that phase.
- Pagination is not implemented; endpoints return a JSON array as asserted by the approved tests.
- Booking, cancellation, seat addition, and frontend features remain out of scope.
- No separate refactor is needed; the service boundary was introduced for the transactional write and locking responsibilities.
