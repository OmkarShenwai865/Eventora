# Phase 6 RED Verification

## Scope

Defined staff-only administrator navigation and `/admin/events` behavior for the upcoming Event collection, search, create, full Event update, delete confirmation, and additive seat management. Tests use the existing Event API contracts and mocked Axios boundary. No administrator production code or backend changes were added.

## API and design contracts

- Staff users may use `/admin/events`; anonymous users go to login and regular users return to customer discovery. Staff retain customer Event and booking navigation. Backend 403 remains an authorization failure; the route guard does not replace server permissions.
- The dashboard displays the result of `GET /events`, labeled as **upcoming Events**. Search uses `GET /events/search` with documented parameters. These APIs do not expose historical Events; the dashboard must not imply a complete historical inventory.
- Create uses `POST /events` with all writable Event fields and an offset-aware ISO-8601 `starts_at`. Edit uses full `PUT /events/{id}` including `available_seats` as an absolute replacement. Seat addition uses `POST /events/{id}/add-seats` with only `{"seats": <positive integer>}` and treats the server response as authoritative.
- Delete requires confirmation and handles HTTP 409 booking-history protection without removing the Event from the UI. Forms must show validation, pending, and API error states and prevent repeat submissions.
- The existing customer navy/violet tokens and responsive navigation/workspace are to be reused. Actual visual checks remain pending.

## Tests and actual RED result

Command: `npm test -- --run --reporter=dot` from `frontend/`.

- **54 tests collected across 4 files: 26 passed, 28 failed.**
- The 26 passes are the existing customer behaviors unrelated to the staff-navigation contract. The updated Phase 5 staff-navigation test fails because the Admin link is absent.
- The 27 newly added parameter-expanded admin tests fail because `/admin/events` has no implementation and renders the existing generic 404 page. They cover routing/role behavior, collection states and fields, search, create validation/payload/pending/error handling, edit prefill/full payload and stale-record handling, delete confirmation/conflict/not-found, and seat addition validation/conflict/pending handling.
- There were **no collection or setup errors**. No production administrator functionality was implemented. The final `git diff --check` passed.

The expected failures identify missing interface behavior; they do not verify administrator business behavior yet. The existing regular customer flows remain green.

## Browser availability

Microsoft Edge `159.0.4402.55` is installed at `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`. No Playwright, Puppeteer, or Selenium package is installed in the frontend project. No browser flow or screenshot is claimed for this RED phase.

Manual browser acceptance checklist for later GREEN/final review:

1. As anonymous, open `/admin/events` and confirm login redirection; as a regular user, confirm staff dashboard denial; as staff, confirm the Admin link and page.
2. At roughly 360, 768, 1280, and 1440 px widths, check navigation, table/card layout, modal fit, focus visibility, and horizontal overflow.
3. Load upcoming Events, search, create, edit, add seats, cancel a delete, confirm a delete, and verify validation, pending, success, and 403/409 error states.
4. Verify customer navigation remains available and backend permissions remain authoritative.

## Files changed

- `frontend/src/features/admin/AdminManagement.phase6.test.jsx` (new).
- `frontend/src/App.phase5.test.jsx` (staff navigation contract evolves now that Phase 6 introduces the destination).
- `docs/architecture.md`, `docs/requirements-traceability.md`, `README.md`.
- This verification report.

## Suggested RED commit message

```text
test(frontend): define Phase 6 administrator management contracts

RED: cover staff routing, upcoming Event management, full update, deletion confirmation, and seat addition.

Co-authored-by: Codex <AI@users.noreply.github.com>
```

Phase 6 GREEN scope is limited to satisfying these contracts with the existing frontend stack and backend APIs. Do not add an all/historical Events endpoint unless separately approved.
