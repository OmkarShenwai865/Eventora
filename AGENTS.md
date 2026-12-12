# Eventora Development Rules

## Scope and identity

- Use Eventora consistently in the application, user-facing content, and project documentation.
- Treat the approved product requirements as authoritative. Do not add unapproved product scope.
- Phase 0 is infrastructure only. Do not add authentication endpoints, domain models, business services, or business behavior during this phase.

## Test-driven development

- Follow Red-Green-Refactor for each application behavior.
- RED: add focused tests first, execute them, verify the expected missing-behavior failure, report the result, suggest a RED commit message, then stop for review.
- GREEN: implement only what the existing tests require, run focused and regression tests, report actual results, suggest a GREEN commit message, then stop for review.
- REFACTOR: improve structure without changing behavior, run relevant tests, report actual results, suggest a commit message only when refactoring changed files, then stop for review.
- Never weaken, remove, skip, or alter valid tests to make implementation pass. Never manufacture a TDD history.
- Infrastructure configuration and scaffolding are outside the application feature TDD cycle. Do not claim an empty test suite verifies application behavior.

## Architecture and security constraints

- Keep models, serializers, views, permissions, business services, and tests separately responsible.
- Use PostgreSQL. Configure the custom email-based Django user model and AUTH_USER_MODEL before initial migrations in the first test-first authentication phase. Do not run initial migrations in Phase 0.
- Use JWT authentication and enforce permissions in the backend. Registration must not accept staff or superuser privileges.
- All event and booking API endpoints, including event list and search, require authentication; admin actions require is_staff.
- Normalize email consistently. Use UUID identifiers for Event and Booking, decimal monetary values, UTC-aware timestamps, and INR for display.
- Use database uniqueness/check constraints for identity, codes, and nonnegative/positive values as appropriate.
- Inventory-changing operations must use transactions and a consistent PostgreSQL row-locking order. Revalidate booking/cancellation state inside the transaction.
- Reject event deletion when bookings reference the event so booking history remains intact.
- Do not introduce a generic repository layer, microservices, background queues, cache infrastructure, payments, email verification, or other unapproved complexity.

## Documentation, AI history, and Git

- Keep README setup instructions, requirements traceability, and test results accurate. Mark unimplemented and unverified items as pending.
- Preserve all AI sessions used for the project in prompts/, preferring unmodified native exports. Do not fabricate, summarize, shorten, or silently omit a history. Only redact credentials, personal information, and local file paths when allowed.
- Inspect AI history for sensitive information before it is committed. Do not put real secrets in source control; use local .env files and safe .env.example placeholders.
- Do not commit, push, amend, reset, rebase, or rewrite Git history unless the project owner explicitly authorizes a specific action.
- For Codex-assisted commits, suggest Co-authored-by: Codex <AI@users.noreply.github.com>; attribute other AI tools only if they actually contributed.
