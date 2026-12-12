# Phase 2 — Event Management and Discovery RED

## Scope and contract decisions

The planned `Event` has a UUID primary key; required event code, name, venue, category, and timezone-aware start; nonnegative decimal ticket price; nonnegative integer availability; and creation/update timestamps. Codes are trimmed and uppercased, with a database `Lower(event_code)` uniqueness constraint. Zero price and seats are valid. Event creation and maintenance may use historical start times; list and search only include events with `starts_at` strictly after the current server time.

Staff-only endpoints are `POST /api/events`, `PUT /api/events/{id}`, and `DELETE /api/events/{id}`. Authenticated users may call `GET /api/events` and `GET /api/events/search`. Mutations return 400 for invalid data or duplicate codes, updates/deletes return 404 for unknown IDs, and successful delete returns 204. Full-update PUT may retain that event's code. The booking-history delete guard is deferred until Booking exists.

Search combines supplied filters with AND semantics. Name and venue are case-insensitive partial matches; category is case-insensitive exact. `date_from` and `date_to` use offset-aware ISO-8601 timestamps (UTC `Z` or numeric offset); naive timestamps are invalid. Date and decimal price bounds are inclusive, malformed or inverted ranges return 400, and events already started are excluded. Results order by `starts_at`, then `event_code`. Pagination remains optional, as in the existing API contract; no paginated envelope is required.

## Tests added

- `backend/events/tests/test_event_model.py`: model registry, fields/types, UUID, expression uniqueness constraint, database duplicate/negative checks, valid zero values, timestamps and timezone awareness.
- `backend/events/tests/test_event_admin_api.py`: create/update/delete, staff authorization, required fields, code normalization and duplicate handling, price/seat/time validation, unchanged state after invalid input, unknown IDs.
- `backend/events/tests/test_event_discovery_api.py`: authenticated listing/search, future boundary, sold-out visibility, ordering, text/category matching, inclusive date and price ranges, AND filters, invalid/inverted ranges, empty results and exclusion of started events.

The test fixture resolves `events.Event` at runtime. No Event model, app registration, production endpoint, or domain implementation was added to make collection succeed.

## Verification performed

- `backend/.venv/Scripts/python.exe -m pytest events/tests -q --tb=no`: **11 failed, 2 passed, 45 errors** (58 collected). The 45 setup errors consistently report that `events.Event` is not registered, so model-dependent API and database assertions cannot run before implementation. Of the 11 failures, 10 receive Django's 404 for missing event routes instead of the specified authentication or invalid-filter responses; the model registry test fails because the model is absent. Two unknown-ID tests pass only because the missing routes themselves return 404; this is not evidence that the event contract is implemented.
- `backend/.venv/Scripts/python.exe -m pytest accounts/tests -q --tb=short`: **52 passed**; authentication regression behavior remains intact.
- The focused search test expectation was corrected before final verification: its fixture intentionally creates two events matching name and venue, so it now compares both returned IDs rather than expecting one ID twice. No product behavior expectation was relaxed.

RED failures/errors are expected missing Event app/model/routes. No unrelated collection, import, dependency, or database error was observed. Existing backend regressions use the isolated PostgreSQL test database. Development database migration status is verified separately before completion of this report.

Implementation and verification status for all Event requirements remains **Pending** until GREEN.
