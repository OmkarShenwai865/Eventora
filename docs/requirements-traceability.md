# Requirements Traceability

Status meanings: Pending = not implemented; Verification = not yet verified. Phase 0 infrastructure checks do not verify product behavior. File locations are planned module locations and may become more specific as tests drive implementation.

| ID | Requirement | Planned implementation location | Planned automated tests | Implementation status | Verification status |
|---|---|---|---|---|---|
| AUTH-01 | Register with email and password; normalize and uniquely constrain email | backend/accounts/models.py, managers.py, serializers.py, views.py | `backend/accounts/tests/test_user_model.py`; `backend/accounts/tests/test_registration_api.py`: success, normalization, validation, duplicate email, tokens, and safe response | Implemented | Verified: all 18 registration tests and 13 User model tests passed; full backend suite 31 passed |
| AUTH-02 | Registration cannot grant staff/superuser privileges | backend/accounts/managers.py, serializers.py, permissions.py | `backend/accounts/tests/test_user_model.py`: manager privilege rules; `backend/accounts/tests/test_registration_api.py`: rejects is_staff, is_superuser, groups, and user_permissions payload fields | Implemented | Verified: privilege field rejection cases passed; full backend suite 31 passed |
| AUTH-03 | Login issues JWT access and refresh tokens using email/password; inactive users cannot log in | backend/accounts/serializers.py, views.py | `backend/accounts/tests/test_login_api.py`: valid/normalized credentials, invalid and unknown credentials, required fields, inactive users, staff representation, safe response | Pending; login tests added first | RED: 6 expected 404 failures because `/api/auth/login` is not routed; login implementation pending |
| AUTH-04 | Refresh an access token from a valid refresh token | backend/config/urls.py, SimpleJWT TokenRefreshView | `backend/accounts/tests/test_token_refresh_api.py`: success, invalid/expired/wrong-type and missing tokens | Pending; refresh tests added first | RED: 5 expected 404 failures because `/api/token/refresh` is not routed; refresh implementation pending |
| AUTH-05 | Authenticated user representation includes is_staff | backend/accounts/serializers.py | User representation tests for staff/non-staff | Pending | Pending |
| AUTH-06 | Backend authorization is independent of UI guards | backend app permissions and endpoint views | `backend/accounts/tests/test_jwt_authorization.py`: protected JWT access, inactive account, IsAdminUser access, and request-supplied role rejection | Pending; isolated DRF view tests added | 10 tests passed using configured JWTAuthentication, IsAuthenticated, and IsAdminUser; endpoint-specific permissions remain pending |
| EVT-01 | Persist required event identity, code, name, venue, category, time, price, and availability | backend/events/models.py | Model and serializer field tests | Pending | Pending |
| EVT-02 | Use UUID event primary key and unique event code | backend/events/models.py | UUID and database uniqueness tests | Pending | Pending |
| EVT-03 | Event price and available seats cannot be negative | backend/events/models.py, serializers.py | Database constraint and API validation tests | Pending | Pending |
| EVT-04 | Create, update, delete events for staff only | backend/events/views.py, permissions.py, services.py | CRUD and role permission API tests | Pending | Pending |
| EVT-05 | Deletion is rejected if bookings reference the event | backend/events/services.py, views.py | Delete with/without booking history tests | Pending | Pending |
| EVT-06 | Authenticated event list contains upcoming events | backend/events/views.py, services.py | JWT permission and time-boundary API tests | Pending | Pending |
| EVT-07 | Authenticated event search filters name, venue, category, date range, and price range | backend/events/serializers.py, services.py, views.py | Individual/combined filter, bounds, invalid/reversed range tests | Pending | Pending |
| EVT-08 | Adding seats is staff-only and requires a positive integer | backend/events/serializers.py, services.py, views.py | Permission and zero/negative/fraction/bool/null/missing/string API tests | Pending | Pending |
| BKG-01 | Book a whole ticket quantity of at least one and within availability | backend/bookings/serializers.py, services.py | Positive, zero, negative, fraction, bool, null, missing, string, insufficient-seat tests | Pending | Pending |
| BKG-02 | Started/past event cannot be booked and failure does not alter seats | backend/bookings/services.py | Start-time boundary and unchanged inventory API tests | Pending | Pending |
| BKG-03 | Booking stores owner, event, positive ticket count, unit/total price snapshots, timestamp, and status | backend/bookings/models.py, services.py | Booking persistence and price snapshot tests | Pending | Pending |
| BKG-04 | Booking uses UUID and nonnegative money database constraints | backend/bookings/models.py | Database constraint tests | Pending | Pending |
| BKG-05 | Booking and seat updates are transactional and concurrency-safe | backend/bookings/services.py, backend/events/services.py | PostgreSQL concurrent booking/add-seat tests and rollback tests | Pending | Pending |
| BKG-06 | User sees only their personal booking history | backend/bookings/views.py, permissions.py | Ownership-scoped list tests | Pending | Pending |
| BKG-07 | Booking response includes event start and server-calculated can_cancel | backend/bookings/serializers.py | Serialization and time-boundary tests | Pending | Pending |
| BKG-08 | Owner may cancel only before event start; repeat/other-owner cancellation rejected | backend/bookings/services.py, permissions.py, views.py | Owner, pre/post-start, repeat, concurrent cancel tests | Pending | Pending |
| BKG-09 | Cancellation rechecks rules under lock and restores seats exactly once | backend/bookings/services.py | Transactional exactly-once inventory tests on PostgreSQL | Pending | Pending |
| UI-01 | Registration and login forms | frontend/src/features/auth/, pages/ | Vitest/RTL interaction, validation, and API tests | Pending | Pending |
| UI-02 | Protected upcoming event dashboard and search/filter UI | frontend/src/features/events/, routes/ | Auth navigation and filter interaction tests | Pending | Pending |
| UI-03 | Booking quantity control disables when sold out or event has started | frontend/src/features/events/ | RTL disabled-state and boundary tests | Pending | Pending |
| UI-04 | Personal booking list and eligible cancellation controls | frontend/src/features/bookings/ | RTL ownership-list and cancellation tests | Pending | Pending |
| UI-05 | Admin UI for event CRUD and seat additions | frontend/src/features/admin/ | RTL role-sensitive form and error tests | Pending | Pending |
| UI-06 | Responsive, accessible forms and meaningful loading/empty/success/error states | frontend/src/components/, feature pages | RTL accessible labels, responsive class/state, status feedback tests | Pending | Pending |
| DOC-01 | README explains project, setup, features, screenshots, tests, and exact My AI Usage section | README.md | Manual completeness review | Pending | Pending |
| DOC-02 | Preserve each AI conversation in native format in prompts/ | prompts/ | File integrity and sensitive-content review before commit | Pending | Pending |
| DOC-03 | Provide actual test report, no fabricated results/coverage | reports/ | Generate report from real backend/frontend commands | Pending | Pending |
| DOC-04 | Preserve repository history; no automatic commits/pushes | Git repository | Review status and history at phase boundaries | In progress | Initial, Phase 0, Phase 1A RED/GREEN, and Phase 1B RED commits verified |
