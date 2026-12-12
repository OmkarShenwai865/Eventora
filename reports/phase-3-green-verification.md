# Phase 3 — Transactional Ticket Booking GREEN

## Booking model and migration

`Booking` uses a UUID key and foreign keys to `settings.AUTH_USER_MODEL` and `Event`. The Event relationship uses `on_delete=PROTECT`; the user relationship uses Django's conventional cascade. New records default to confirmed status, `booked_at` is recorded automatically, and `cancelled_at` is nullable and starts unset. There is no uniqueness constraint on user/event, so repeat bookings are allowed.

The model and `backend/bookings/migrations/0001_initial.py` enforce tickets >= 1, nonnegative unit and total prices, and only confirmed/cancelled statuses. `unit_price` uses DecimalField(10,2), matching Event's maximum ticket price. `total_price` uses DecimalField(20,2): the maximum Event price `99,999,999.99` multiplied by the PositiveIntegerField maximum `2,147,483,647` is `214,748,364,678,525,163.53`, which fits 18 integer and 2 decimal places.

The migration depends on the Event initial migration and the swappable configured user model. Pytest applied it only to its temporary PostgreSQL test database. No development database migration was applied.

## API and transaction behavior

`POST /api/events/{id}/book` requires `IsAuthenticated`. The request serializer accepts only `tickets`, applies the existing strict integer convention (digit-only strings accepted; booleans, floats, malformed strings, zero, negatives, and values above 2,147,483,647 rejected), and rejects client-supplied user/status/price fields.

The booking service runs in `transaction.atomic()`, locks the Event row first with `select_for_update()`, then checks start time and current availability. It copies the locked Event price, calculates the total with Decimal arithmetic, creates the Booking, and deducts seats before commit. Started events and insufficient inventory return 409; missing Events return 404; invalid requests return 400. The response is the documented flat Booking representation plus remaining `available_seats`; monetary values are decimal strings. `can_cancel` is true only for a confirmed booking before its event starts.

The Event delete service retains the Event-first lock and translates Django's `ProtectedError` into a clear 409. Confirmed and cancelled booking history both prevent deletion; Event deletion without booking history remains available to staff.

## Verification results

- Booking tests: **30 passed** (`python -m pytest bookings/tests -q --tb=short`). The test count increased from 29 RED tests with one additional over-range ticket case; the model test also asserts snapshot precision. These were added test-first before the corresponding implementation and the over-range case was run RED against the absent route.
- Existing authentication and Event regression tests: **110 passed** (`python -m pytest accounts/tests events/tests -q --tb=short`).
- Complete backend suite: **140 passed** (`python -m pytest -q --tb=short`). The total is 140 because of the added over-range parameter case.
- PostgreSQL concurrency test: two worker threads rendezvous before the requests and use distinct `pg_backend_pid()` connections. Observed response statuses were one 201 and one 409; exactly one Booking for four tickets persisted and final Event availability was one. No worker exception occurred. This verifies the tested simultaneous request race and inventory outcome; it does not separately sample `pg_stat_activity` to log the precise lock-wait interval.
- Rollback test: the deterministic SQL wrapper allowed the Booking insert and raised during the following Event inventory update. The exception propagated, the transaction rolled back, Event availability remained at 10, and no Booking persisted.
- Event history deletion tests: both confirmed and cancelled bookings return 409 and retain Event/Booking rows; an Event without bookings still deletes successfully.
- Django system check: **no issues**.
- `manage.py makemigrations --check --dry-run`: **No changes detected**.
- PostgreSQL development database is still `eventora_db` on PostgreSQL 17.6, user `eventora_user`; it has no `django_migrations` table. The temporary test database was removed.
- `git diff --check`: passed.

## Remaining scope

Cancellation, personal booking history, and the dedicated admin seat-addition endpoint remain pending Phase 4. Event-first locking is now used for booking, Event update, and Event deletion; future cancellation and seat-addition paths must preserve that order. No separate refactor is needed; the Booking service and serializers provide the required boundaries.
