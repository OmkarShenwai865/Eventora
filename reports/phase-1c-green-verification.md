# Phase 1C GREEN Verification

Date: 2026-12-12 (project client timezone)

## Implementation

- `LoginSerializer` validates email/password input, normalizes email with the custom User manager, and authenticates through Django's configured authentication backends. Missing or malformed fields are serializer errors (HTTP 400); unknown, incorrect, and inactive credentials return the same generic HTTP 401 message.
- `LoginView` explicitly permits anonymous access and issues SimpleJWT tokens only after Django authentication succeeds. It reuses the registration user serializer, so password and password hash are not returned and `is_staff` reflects the authenticated user.
- `/api/token/refresh` routes directly to SimpleJWT's `TokenRefreshView`. With the current settings it returns only a new access token. SimpleJWT rejects invalid, expired, wrong-type, and inactive-user refreshes.
- The global DRF configuration continues to use `JWTAuthentication` and `IsAuthenticated`; the test-only probe views exercise `IsAuthenticated` and `IsAdminUser` without adding production endpoints.

## Token behavior and security limits

Access tokens last 15 minutes; refresh tokens last 24 hours. Rotation and blacklist-after-rotation are disabled, and the blacklist app is not installed. Refresh tokens are reusable until expiry. Client-side logout discards local tokens but does not revoke tokens already issued. Deactivating an account prevents refresh and protected requests under the current SimpleJWT active-user checks.

## Verification results

| Command/check | Result |
|---|---|
| `python -m pytest accounts/tests/test_login_api.py accounts/tests/test_token_refresh_api.py accounts/tests/test_jwt_authorization.py -q` | Passed: 21 tests |
| `python -m pytest accounts/tests/test_user_model.py accounts/tests/test_registration_api.py -q` | Passed: 31 tests |
| `python -m pytest -q` | Passed: all 52 backend tests |
| `python manage.py check --database default` | Passed: no issues identified |
| `python manage.py makemigrations --check --dry-run` | Passed: no changes detected |
| SimpleJWT inactive-refresh probe on isolated PostgreSQL test database | Passed: inactive user refresh rejected |
| Development database migration-state query | Passed: zero applied migrations; no `django_migrations` table |
| Test database cleanup check | Passed: temporary test database removed |
| `git diff --check` | Passed |

Coverage was not measured. No Event or Booking models/endpoints or frontend features were added. No development database migrations were applied. No separate refactoring was necessary.
