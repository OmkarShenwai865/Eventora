# Frontend and Backend Integration Contract

This reference describes the implemented backend responses for the React client. It does not describe a frontend implementation.

## Base URL and authentication

Set `VITE_API_BASE_URL=http://localhost:8000/api` in `frontend/.env`. Routes below are relative to that base URL and do not require a trailing slash. Protected requests use `Authorization: Bearer <access-token>`; keep the user's role from the returned `is_staff` field only for presentation. The backend remains authoritative for every permission.

`POST auth/register` accepts `email`, `password`, and optional `first_name`/`last_name`. It returns HTTP 201:

```json
{
  "user": {
    "id": 12,
    "email": "person@example.test",
    "first_name": "Sam",
    "last_name": "Patel",
    "is_staff": false
  },
  "access": "<access-token>",
  "refresh": "<refresh-token>"
}
```

`POST auth/login` accepts `email` and `password`, returning HTTP 200 with the same response shape. Public registration rejects privilege fields. Missing/invalid input returns HTTP 400; invalid credentials and inactive accounts return HTTP 401 without distinguishing unknown email from incorrect password.

`POST token/refresh` accepts `{"refresh":"<refresh-token>"}` and returns `{"access":"<new-access-token>"}`. Access tokens last 15 minutes and refresh tokens 24 hours. Refresh rotation and token blacklisting are disabled, so the refresh token is reusable until expiry; client-side logout does not revoke it.

## Events

An Event response has `id` (UUID), `event_code`, `name`, `venue`, `category`, `starts_at`, `ticket_price` (decimal string), `available_seats` (integer), `created_at`, and `updated_at`.

| Route | Access | Contract |
|---|---|---|
| `GET events` | Authenticated | Unpaginated JSON array of upcoming Events ordered by start time then event code. Sold-out upcoming events are included. |
| `GET events/search` | Authenticated | Same array shape; query keys: `name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, `max_price`. Filters combine with AND. |
| `POST events` | Staff | Full Event fields; HTTP 201 with Event. |
| `PUT events/{id}` | Staff | Full writable Event fields; HTTP 200. `available_seats` is an absolute replacement value. |
| `DELETE events/{id}` | Staff | HTTP 204; HTTP 409 when booking history references the Event. |
| `POST events/{id}/add-seats` | Staff | `{"seats": 5}` adds to current availability; HTTP 200 with Event. |

Search date bounds must be ISO-8601 timestamps with `Z` or an explicit numeric UTC offset; bounds are inclusive. Prices are inclusive decimal values. Invalid or inverted bounds return HTTP 400. Event create/update timestamps use the same offset-aware format. Seat addition accepts a positive integer or digit-only string; booleans, fractions, and out-of-range values return 400. Resulting inventory overflow returns HTTP 409.

## Bookings and inventory

`POST events/{id}/book` accepts `{"tickets": 2}` and returns HTTP 201 with a flat booking object containing `id`, `event_id`, `event_name`, `event_starts_at`, `tickets`, `unit_price`, `total_price`, `booked_at`, `status`, `cancelled_at`, `can_cancel`, and remaining `available_seats`.

`GET bookings/me` requires authentication and returns an unpaginated array with that same representation, containing only the caller's confirmed and cancelled bookings. It is owner-scoped for staff as well. Items sort by `booked_at` descending, then UUID ascending.

`POST bookings/{id}/cancel` requires the booking owner. HTTP 200 returns the updated booking representation and restored `available_seats`. A repeated cancellation, started Event, or inventory overflow returns HTTP 409. Unknown and non-owned booking IDs both return HTTP 404.

Booking and cancellation prices are snapshots and remain decimal strings. Client currency presentation should use INR (`₹`) with decimal-safe formatting; do not convert money through binary floating point for calculations. Parse timestamps as instants and format them for the user's locale; the API uses timezone-aware UTC-configured Django timestamps.

## Errors and access

- HTTP 400: invalid request; DRF returns field-keyed validation errors.
- HTTP 401: missing/invalid authentication or credentials.
- HTTP 403: authenticated user lacks staff permission.
- HTTP 404: unknown object; non-owned booking identifiers are deliberately indistinguishable.
- HTTP 409: valid request conflicts with current booking/inventory state.

Development CORS allows `http://localhost:5173` and `http://127.0.0.1:5173` by default. Production origins must be explicitly configured through `CORS_ALLOWED_ORIGINS`.
