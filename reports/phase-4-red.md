# Phase 4 RED Verification

## Scope and contracts

This RED phase defines, but does not implement, the remaining booking and inventory APIs:

- `GET /api/bookings/me`: JWT required; an unpaginated array containing only the authenticated user's confirmed and cancelled bookings, ordered by `booked_at` descending then UUID ascending. Each entry uses the existing booking representation, historical prices, event details, status, cancellation timestamp, remaining availability, and `can_cancel`. Staff still see only their own bookings.
- `POST /api/bookings/{id}/cancel`: JWT required; only the booking owner may cancel. A successful response is HTTP 200 with the updated flat booking representation and remaining availability. Unknown and non-owned IDs return 404. Repeated, started/equal-time, or inventory-overflow cancellations return 409. Rejections must preserve booking and inventory state.
- `POST /api/events/{id}/add-seats`: staff only; accepts `{"seats": 50}` and returns HTTP 200 with the updated Event. Positive integers and digit-only strings are accepted; missing, null, zero, negative, fractional, boolean, malformed, and out-of-range values return 400. Resulting inventory overflow returns 409 without mutation.

Cancellation and seat addition are specified to use `transaction.atomic()` and lock the Event row first. Cancellation then locks/reloads the Booking, validates owner/status/start time, and changes both records atomically. Both operations must preserve the booking service's Event-first lock ordering. Event PUT's `available_seats` remains an absolute replacement value; the planned add-seats operation is additive. Cancellation inventory restoration overflow must return 409 without partial updates.

## Test coverage and actual RED results

New tests:

- `backend/bookings/tests/test_booking_history_api.py`: authentication, owner-only scope (including staff), statuses, unpaginated response, stable ordering, fields/snapshots, and empty results.
- `backend/bookings/tests/test_booking_cancel_api.py`: successful cancellation contract, authentication/ownership, repeat and time conflicts, overflow, rollback injection, duplicate concurrent cancellation, and concurrent booking/cancellation.
- `backend/events/tests/test_add_seats_api.py`: staff permissions, sold-out/repeated additions, strict quantity validation and digit strings, overflow, booking-history preservation, and concurrent additions.

Executed with the isolated PostgreSQL test database:

```text
pytest bookings/tests/test_booking_history_api.py bookings/tests/test_booking_cancel_api.py events/tests/test_add_seats_api.py -q --tb=short
29 failed, 4 passed in 45.88s
```

All three APIs are absent. Twenty-nine assertions failed on the missing routes, as expected for RED. Four tests passed because unknown IDs or unauthorized calls received the default 404 from the absent routes; these are incidental route-missing responses, not evidence that endpoint behavior is correct. The rollback injection did not reach either database write. Concurrent workers used distinct PostgreSQL backend PIDs, but the duplicate cancellation requests and seat additions returned 404; the book/cancel race returned 201 for the existing booking route and 404 for cancellation. Thus, concurrency and rollback behavior for the new functionality remain unverified.

The unchanged pre-Phase-4 regression selection was run separately:

```text
pytest accounts/tests events/tests/test_event_model.py events/tests/test_event_discovery_api.py events/tests/test_event_admin_api.py bookings/tests/test_booking_model.py bookings/tests/test_booking_api.py -q --tb=short
140 passed in 121.21s
```

`manage.py check` reported no issues. `manage.py makemigrations --check --dry-run` reported no changes. The configured database reported PostgreSQL 17.6, database `eventora_db`, role `eventora_user`, and no `django_migrations` table; the temporary `test_eventora_db` did not remain after test execution. No development migrations were applied. The failed RED tests are confined to absent endpoints, not collection, dependency, or PostgreSQL setup problems.

## Status

Phase 4 functionality remains pending. The tests and documentation define the approved contracts; no production serializers, views, services, permissions, URLs, or migrations were added. RED verification does not yet establish cancellation rollback/concurrency or seat-addition concurrency. Phase 4 GREEN must make those tests execute the actual transactional paths and report their results. No Git commit was created.
