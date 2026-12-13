# Eventora Architecture

## Scope

Eventora is a full-stack event ticket booking and management platform. The backend is a Django REST Framework API backed by PostgreSQL. The frontend is a React single-page application built with Vite and Tailwind CSS. Phase 0 infrastructure, all mandatory backend functionality, and the Phase 5 customer interface are implemented. The Phase 6 administrator interface remains pending.

## Backend boundaries

- accounts: custom email-based Django user model and authentication in Phase 1.
- events: event persistence, validation, event discovery/search, and admin event actions.
- bookings: booking persistence, personal booking history, cancellation, and transactional inventory changes.
- Models own persistent fields and database constraints. Serializers validate and shape API data. Views map HTTP requests to business services. Permissions enforce access. Event write services own transactional create/update/delete/add-seats operations, with inventory writes locking the Event row. Booking services own transactional creation and cancellation. Tests exercise each layer and public API behavior.

Configure AUTH_USER_MODEL before initial migrations. Do not run initial migrations until the custom user exists. All event endpoints, including list/search, and all booking endpoints require JWT authentication. Admin operations additionally require is_staff; frontend route checks are only a user-experience aid.

## Frontend boundaries

Organize React code by feature (`auth`, `events`, `bookings`, `admin`), with shared components, API client, app setup, hooks, and routes kept separate as they are introduced. Axios calls the backend using `VITE_API_BASE_URL`. A single authentication context owns the returned user and access/refresh token pair in session storage; the centralized Axios client adds the access token, shares refresh work across concurrent 401 responses, retries a failed request at most once, and clears the local session if refresh fails. This supports reloads within a browser tab without persisting a session after it closes; browser storage remains readable by same-origin JavaScript, so it is not a substitute for backend authorization or XSS defenses. React Router protects navigation for user experience, while API permissions remain authoritative. Tailwind styles the responsive UI. Vitest and React Testing Library cover user-visible behavior and API contract handling.

The customer routes are `/login`, `/register`, `/events`, and `/bookings`, with `/` redirecting to login or the protected event discovery page based on session state. The staff-only `/admin/events` route and Admin navigation link are available only to staff users. Client guards support usability; backend staff permissions remain authoritative, including when the API returns 403. The admin collection uses `GET /events` and `/events/search`, which intentionally return upcoming Events only; it is labelled Upcoming Events and is not represented as historical/all Events. Event creation, full replacement update, deletion, and additive seat changes use the existing backend routes. PUT replaces `available_seats` absolutely; seat addition increments it from locked server state, so a displayed inventory value can become stale before an edit is saved. Shared design tokens use Midnight Navy `#101A32`, Electric Violet `#7050D5`, page background `#F6F7FB`, white cards, soft violet `#EDE9FE`, primary text `#17213A`, secondary text `#687287`, and borders `#E6E8F0`, with semantic success, warning, and error colors. The shared shell uses reusable dark navigation and a light content workspace, restrained gradients, clear focus states, and shared button, form, loading/empty/error, and accessible dialog components. Event and booking pages consume backend data rather than embedded demo records; monetary display uses INR and historical booking snapshot prices. Mobile navigation, adaptive event grids, touch-friendly controls, and small-screen dialogs are part of the responsive contract. Edge/Playwright customer and administrator flow checks and desktop/mobile screenshots are recorded in `reports/phase-6-green-verification.md`.

## Persistence model

User (Django user, conventional primary key) has many Bookings. Each Booking belongs to exactly one User and one Event. Each Event can have many Bookings.

User fields include normalized unique email and is_staff. Passwords use Django password hashing.
Event fields: UUID primary key, normalized event code, name, venue, category, starts-at timestamp, decimal ticket price, nonnegative available-seat count, creation timestamp, and modification timestamp. The event code is unique case-insensitively at the database level. Price and seat checks also belong at the database level.
Booking fields: UUID primary key, user foreign key, protected event foreign key, positive ticket count, nonnegative unit-price and total-price snapshots, booking timestamp, confirmed/cancelled status, optional cancellation timestamp. A booking belongs to the authenticated user and one Event; both User and Event may have multiple bookings.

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
| DELETE /api/events/{id} | is_staff | No body | 204; 404 if absent; 409 when booking history references the event |
| POST /api/events/{id}/book | Authenticated | {"tickets":2} | 201 flat booking representation plus `available_seats` remaining; 400 invalid quantity; 409 started event or insufficient inventory; 404 absent event |
| POST /api/events/{id}/add-seats | is_staff | {"seats":50} | 200 with updated Event; 400 invalid quantity; 409 resulting availability would overflow; 404 absent Event |
| GET /api/bookings/me | Authenticated | No body | 200 with an unpaginated array of only caller's bookings, newest first |
| POST /api/bookings/{id}/cancel | Booking owner | No body | 200 with updated flat booking representation and remaining `available_seats`; 404 absent/non-owned; 409 already cancelled, started, or inventory overflow |

An event representation includes id, event_code, name, venue, category, starts_at, ticket_price, available_seats, created_at, and updated_at. A booking response is a flat object with `id`, `event_id`, `event_name`, `event_starts_at`, `tickets`, `unit_price`, `total_price`, `booked_at`, `status`, `cancelled_at`, `can_cancel`, and `available_seats`. The final field reports remaining event inventory. Price values are JSON decimal strings. Event list and search return unpaginated JSON arrays.

Event search filters combine with AND semantics. Name and venue are case-insensitive partial matches; category is a case-insensitive exact match. Date bounds accept ISO-8601 timestamps with an explicit UTC marker or numeric offset, are inclusive, and reject naive, malformed, or reversed values. Price bounds are inclusive decimal values and reject malformed or inverted ranges. Search excludes events that have started, like the event list. Both use deterministic starts_at then event_code ordering; pagination is optional and no paginated envelope is currently required.

Booking accepts a positive whole-ticket quantity up to the PositiveIntegerField maximum. Malformed values, booleans, fractions, values outside that integer range, missing and null values return 400. Digit-only string quantities follow the existing strict Event integer-field convention and are accepted. Insufficient inventory and events that have started return 409; unknown events return 404. The transaction locks the Event row before checking start time and availability, snapshots the locked price, creates the Booking, and deducts seats atomically. Event deletion returns 409 when either confirmed or cancelled booking history references the Event.

Personal booking history uses the same flat booking fields plus remaining `available_seats`, includes both statuses, and is scoped to `request.user` (including for staff). It returns an unpaginated array ordered by `booked_at` descending then `id` ascending. Cancellation retains the same representation, restores the original ticket quantity once, and sets `can_cancel` false. Only the owner may cancel; other users, including staff, receive 404. Started/equal-time, repeated cancellation, or unrepresentable restored inventory returns 409.

Seat addition accepts a positive whole integer using the existing digit-string convention and returns the updated Event representation. Its service adds to current locked availability rather than replacing it. An invalid quantity returns 400; if resulting availability exceeds the positive integer field's maximum, the operation returns 409 without changing inventory. Event PUT retains its approved full replacement semantics: `available_seats` is the absolute value supplied by the administrator. Row locking serializes the update, but does not detect a stale client snapshot; use add-seats for an additive inventory change.

SimpleJWT currently issues access tokens valid for 15 minutes and refresh tokens valid for 24 hours. Refresh rotation and blacklist-after-rotation are disabled, and the token blacklist app is not installed; refresh tokens are reusable until expiration and are not individually revocable. Client-side logout only discards the client's tokens and does not revoke them. SimpleJWT checks the current user's active status during refresh and JWT authentication checks it for protected requests.

## Inventory concurrency

Booking creation and cancellation, seat addition, and Event updates/deletion use transaction.atomic() and PostgreSQL select_for_update() on the Event row first. Cancellation then locks and re-reads the Booking before ownership/status/time checks. Booking creation, price snapshots, cancellation state, and all inventory writes commit or roll back together. PostgreSQL tests with separate connections verified exactly-once cancellation, concurrent booking/cancellation, concurrent seat additions, and rollback after an injected write failure. Event PUT keeps its absolute availability replacement semantics; add-seats increments the currently locked value.

## Phase 0 configuration

The local Django settings read .env through python-dotenv, use PostgreSQL connection environment variables, explicitly allow the local Vite origins for CORS, configure JWT authentication and authenticated-by-default DRF permissions, and use UTC. Vite reads VITE_API_BASE_URL. The custom user model, domain models, endpoint URLs, and business behavior are deliberately not present in Phase 0.
