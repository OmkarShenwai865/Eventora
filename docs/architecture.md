# Eventora Architecture

## Scope

Eventora is a full-stack event ticket booking and management platform. The backend is a Django REST Framework API backed by PostgreSQL. The frontend is a React single-page application built with Vite and Tailwind CSS. Phase 0 establishes infrastructure only; application behavior remains pending.

## Backend boundaries

- accounts: custom email-based Django user model and authentication in Phase 1.
- events: event persistence, validation, event discovery/search, and admin event actions.
- bookings: booking persistence, inventory changes, user booking history, cancellation, and seat additions.
- Models own persistent fields and database constraints. Serializers validate and shape API data. Views map HTTP requests to business services. Permissions enforce access. Event write services own transactional create/update/delete operations, with updates and deletes locking the Event row. Booking services will own inventory-changing transactions. Tests exercise each layer and public API behavior.

Configure AUTH_USER_MODEL before initial migrations. Do not run initial migrations until the custom user exists. All event endpoints, including list/search, and all booking endpoints require JWT authentication. Admin operations additionally require is_staff; frontend route checks are only a user-experience aid.

## Frontend boundaries

Organize React code by feature (auth, events, bookings, admin), with shared components, API client, app setup, hooks, and routes kept separate as they are introduced. Axios calls the backend using VITE_API_BASE_URL. React Router protects navigation for user experience, while API permissions remain authoritative. Tailwind styles the responsive UI. Vitest and React Testing Library cover user-visible behavior.

## Persistence model

User (Django user, conventional primary key) has many Bookings. Each Booking belongs to exactly one User and one Event. Each Event can have many Bookings.

User fields include normalized unique email and is_staff. Passwords use Django password hashing.
Event fields: UUID primary key, normalized event code, name, venue, category, starts-at timestamp, decimal ticket price, nonnegative available-seat count, creation timestamp, and modification timestamp. The event code is unique case-insensitively at the database level. Price and seat checks also belong at the database level.
Booking fields: UUID primary key, user foreign key, event foreign key, positive ticket count, unit-price snapshot, total-price snapshot, booking timestamp, confirmed/cancelled status, optional cancellation timestamp.

Available seats and ticket price are nonnegative. Booking ticket quantity is positive; monetary snapshots are nonnegative. Prices and totals use DecimalField. Booking stores the unit price at booking time and the calculated total. Event deletion is rejected when bookings refer to it.

## API conventions

All endpoints are under /api; JSON request/response bodies use ISO-8601 timestamps and decimal currency values as strings. Protected endpoints use Authorization: Bearer <access-token>. API errors use {"detail":"..."} for general errors and field-keyed messages for validation errors. 401 means unauthenticated, 403 means authenticated but not authorized, 404 hides absent or non-owned booking identifiers, 400 means invalid input, and 409 means the requested state transition conflicts with current event/booking state.

| Endpoint | Access | Request | Success |
|---|---|---|---|
| POST /api/auth/register | Public | email, password, optional first_name and last_name | 201: {"user":{"id","email","first_name","last_name","is_staff"},"access":"…","refresh":"…"}; 400 for invalid data or any supplied is_staff, is_superuser, groups, or user_permissions field |
| POST /api/auth/login | Public | email, password | 200: same user/access/refresh response as registration; 401 for invalid credentials or inactive users; 400 for missing fields |
| POST /api/token/refresh | Public | refresh | 200: {"access":"…"}; 401 for invalid, expired, or wrong-type tokens; 400 when refresh is missing |
| GET /api/events | Authenticated | Optional pagination | 200 with upcoming events, ordered by starts_at then event_code |
| GET /api/events/search | Authenticated | name, venue, category, date_from, date_to, min_price, max_price query keys | 200 with matching upcoming events; 400 for malformed or inverted bounds |
| POST /api/events | is_staff | event_code, name, venue, category, starts_at, ticket_price, available_seats | 201 with event; 400 for invalid fields or duplicate code |
| PUT /api/events/{id} | is_staff | Complete editable event representation | 200 with updated event; 400 for invalid fields or duplicate code; 404 if absent |
| DELETE /api/events/{id} | is_staff | No body | 204; 404 if absent; booking-history restriction is deferred until Booking exists |
| POST /api/events/{id}/book | Authenticated | {"tickets":2} | 201 with booking, event start, cancel eligibility, and remaining seats |
| POST /api/events/{id}/add-seats | is_staff | {"seats":50} | 200 with event and updated availability |
| GET /api/bookings/me | Authenticated | Optional pagination | 200 with only caller's bookings |
| POST /api/bookings/{id}/cancel | Booking owner | No body | 200 with cancelled booking |

An event representation includes id, event_code, name, venue, category, starts_at, ticket_price, available_seats, created_at, and updated_at. A booking representation includes id, event_id, event_name, tickets, unit_price, total_price, booked_at, event_starts_at, status, cancelled_at, and server-calculated can_cancel.

Event search filters combine with AND semantics. Name and venue are case-insensitive partial matches; category is a case-insensitive exact match. Date bounds accept ISO-8601 timestamps with an explicit UTC marker or numeric offset, are inclusive, and reject naive, malformed, or reversed values. Price bounds are inclusive decimal values and reject malformed or inverted ranges. Search excludes events that have started, like the event list. Both use deterministic starts_at then event_code ordering; pagination is optional and no paginated envelope is currently required.

SimpleJWT currently issues access tokens valid for 15 minutes and refresh tokens valid for 24 hours. Refresh rotation and blacklist-after-rotation are disabled, and the token blacklist app is not installed; refresh tokens are reusable until expiration and are not individually revocable. Client-side logout only discards the client's tokens and does not revoke them. SimpleJWT checks the current user's active status during refresh and JWT authentication checks it for protected requests.

## Inventory concurrency

Booking creation and cancellation run in transaction.atomic() and lock rows with PostgreSQL select_for_update(). The event row is locked before availability is checked or changed. Cancellation also locks the booking and then its event in the same order used by other inventory-changing paths; ownership, status, and event-start rules are rechecked under lock. Availability changes only on successful state transitions, and the confirmed-to-cancelled transition restores seats exactly once.

## Phase 0 configuration

The local Django settings read .env through python-dotenv, use PostgreSQL connection environment variables, explicitly allow the local Vite origins for CORS, configure JWT authentication and authenticated-by-default DRF permissions, and use UTC. Vite reads VITE_API_BASE_URL. The custom user model, domain models, endpoint URLs, and business behavior are deliberately not present in Phase 0.
