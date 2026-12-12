# Phase 3 — Transactional Ticket Booking RED

## RED contract decisions

### Booking model

`Booking` will have a UUID primary key; foreign keys to the configured custom User and Event; positive ticket quantity; nonnegative DecimalField unit and total price snapshots; a timezone-aware creation timestamp; `confirmed`/`cancelled` status; and nullable cancellation timestamp. New records default to confirmed with no cancellation timestamp. Multiple bookings for one user and event are allowed. A protected Event foreign key and a status database check preserve booking history and supported state values.

### Booking endpoint

`POST /api/events/{id}/book` requires authentication and accepts `{"tickets": 2}`. Success is 201 with a flat object containing `id`, `event_id`, `event_name`, `event_starts_at`, `tickets`, `unit_price`, `total_price`, `booked_at`, `status`, `cancelled_at`, `can_cancel`, and top-level `available_seats` for remaining inventory. Monetary values are decimal strings. Client-supplied owner, state, or monetary values are rejected.

Missing, null, zero, negative, fractional, boolean, and malformed-string quantities return 400. Digit-only strings follow the existing Event `StrictIntegerField` convention and are accepted. Insufficient or sold-out inventory and an event that has started return 409; an absent event returns 404; anonymous requests return 401. Invalid/conflicting attempts must leave Booking records and Event seats unchanged.

The booking service will lock Event first within `transaction.atomic()`, then evaluate start time and availability, calculate snapshots from the locked current price, create Booking, and decrement availability in the same transaction. Event deletion will return 409 when confirmed or cancelled booking history exists; deletion without booking history remains supported.

## Tests added

- `backend/bookings/tests/test_booking_model.py`: runtime model/field/relationship/constraint contract, confirmed defaults, timestamps, multiple bookings, direct database constraint writes, and protected Event history.
- `backend/bookings/tests/test_booking_api.py`: single/multiple/exact-inventory and free bookings, numeric string convention, server ownership and controlled-field rejection, invalid quantities, sold-out/insufficient/past conflicts, authentication, unknown events, price snapshots, transaction rollback injection, PostgreSQL concurrent booking, and Event deletion with/without booking history.
- `backend/bookings/tests/conftest.py`: test-only Event/User/API client factories. No Booking app or production implementation was added.

## Verification performed

- `backend/.venv/Scripts/python.exe -m pytest bookings/tests -q --tb=line`: **27 failed, 2 passed, 0 errors** (29 collected). Failures are expected RED evidence: API cases receive 404 because the booking route is absent, and model-dependent tests explicitly fail because `bookings.Booking` is not registered. There were no test collection, import, dependency, or setup errors.
- The two passing tests are: (1) an unknown Event path returns Django's 404 because the booking route is unregistered, which is incidental and does not verify the endpoint; (2) existing Event deletion still succeeds when there is no booking history.
- The two-worker concurrency test ran both workers against distinct PostgreSQL backend PIDs and both requests returned 404. This does not verify booking concurrency or row locking. The transaction rollback test's deterministic SQL failure injection did not trigger because the missing route performed no booking writes; rollback behavior remains unverified until GREEN.
- Existing regression suite: `backend/.venv/Scripts/python.exe -m pytest accounts/tests events/tests -q --tb=short`: **110 passed**.

Phase 3 implementation and verification status remains **Pending**. Do not treat missing-model failures as completed database assertions or claim that concurrency/rollback behavior is verified.
