# Eventora Design Decisions

| Decision | Rationale and trade-off |
|---|---|
| Use a custom Django user with unique, normalized email login. | Email identity and is_staff are explicit requirements. The custom model and AUTH_USER_MODEL were established in the test-first authentication phase before initial migrations. |
| Store data in PostgreSQL. | It is the approved persistent database and provides row-level locks needed for inventory safety. SQLite is not an implementation/test substitute for PostgreSQL concurrency behavior. |
| Use UUID primary keys for Event and Booking. | Stable identifiers avoid exposing sequential domain identifiers. Django's built-in user primary key remains conventional. |
| Use decimal money, INR display, and price snapshots. | Decimal arithmetic avoids floating point currency errors. Snapshotting unit and total price keeps a booking's agreed cost stable when event pricing changes. INR is an approved project assumption. |
| Store timestamps as timezone-aware UTC values. | UTC storage keeps comparisons consistent across clients and event locations; the frontend formats values for display. |
| Protect every event and booking endpoint with JWT. | Event endpoints are explicitly grouped as protected. Public authentication endpoints are registration, login, and token refresh. |
| Require is_staff for admin APIs. | Server-side authorization remains effective even if a client hides admin controls incorrectly. Public registration never sets staff or superuser privileges. |
| Normalize event codes by trimming whitespace and uppercasing, with a database Lower(event_code) uniqueness constraint. | Normalization gives clients a consistent code while the expression constraint independently protects against case-variant duplicates and concurrent writes. Existing events may retain their own code during a full update. |
| Constrain event prices and seat counts at both API and database boundaries. | Prices and seats are nonnegative; zero is valid for free and sold-out events. API validation provides field errors, while database checks protect writes outside the API. Boolean and fractional seat values are not integers for this contract and must be rejected. |
| Keep historical Event records valid, but show only events whose starts_at is strictly after the current time in discovery. | The requirements exclude past events from listing/search and prohibit booking them; they do not prohibit administrators from creating or maintaining historical records. |
| Interpret search date parameters as offset-aware ISO-8601 timestamps. | Explicit offsets make inclusive boundaries unambiguous; naive timestamps are rejected. Results combine supplied filters with AND and order by starts_at then event_code for deterministic output. |
| Defer the booking-history event deletion guard until Booking is implemented. | The policy remains to preserve referenced booking history, but introducing a premature Booking model is outside Event RED/GREEN scope. |
| Reject privilege fields on public registration. | If a registration payload contains is_staff, is_superuser, groups, or user_permissions, return HTTP 400 regardless of the supplied value, including false or empty values. This keeps privilege assignment exclusively under trusted administrative code and avoids silently ignoring attempted privilege assignment. |
| Return registration data under separate user, access, and refresh keys. | The user representation contains only id, email, first name, last name, and is_staff; tokens remain top-level. This gives the frontend a stable response shape while excluding passwords and permission internals. |
| Use SimpleJWT defaults for refresh rotation and revocation. | Access tokens last 15 minutes and refresh tokens last 24 hours. Refresh rotation and blacklist-after-rotation are disabled, and the blacklist app is not installed; refresh tokens remain reusable until expiry and are not individually revocable. Client-side logout does not revoke tokens. SimpleJWT checks that the token's user is active before issuing a refreshed access token. |
| Lock event rows inside transactions for inventory changes. | Serializes competing bookings and seat changes. Cancellation also locks the booking and rechecks its current status, owner, and start time before restoring seats. |
| Reject event deletion when booking records exist (planned). | Preserves booking history and referential integrity. Implementation and integration tests are deferred until the Booking model exists. |
| Return HTTP 409 for stale state transitions. | Insufficient inventory, started events, and ineligible/repeated cancellations are state conflicts; malformed quantities and ranges remain HTTP 400 validation errors. |
| Configure explicit localhost CORS origins. | Allows the development SPA origins without permitting arbitrary origins. Production origins must be configured deliberately. |
| Use .env only for local configuration and commit a placeholder example. | Keeps local credentials out of source control. Django settings read backend/.env; no real database credentials were available during Phase 0. |
| Keep application behavior out of Phase 0. | Infrastructure can be verified without creating a misleading, post-implementation test history. Each product feature begins with its own RED tests in later phases. |
| Keep the frontend feature-oriented and use Vite, React Router, Axios, and Tailwind. | Matches the approved stack while keeping the initial shell small. Lucide React is omitted until icons are useful, avoiding an unused dependency. |

## Verified environment details and remaining work

- PostgreSQL 17.6 serves the configured application connection on localhost port 5432; PostgreSQL 16 is configured on port 5433. The dedicated `eventora_db` database is owned by `eventora_user`, which has `CREATEDB` and is not a superuser. Local credentials are stored in ignored environment files and are not part of the repository.
- Django connected successfully using the project configuration, and the application role successfully created, connected to, and dropped a temporary test database. No initial Django migrations have been applied.
- The custom user model and initial database migrations remain pending. Do not run migrations until Phase 1 establishes `AUTH_USER_MODEL` test-first.
- The Codex native JSONL session location is verified for the active conversation. Copy the original record after the conversation closes; do not create an edited transcript in its place. Review permitted sensitive values before committing a copy.
