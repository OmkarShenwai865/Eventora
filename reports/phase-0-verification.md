# Phase 0 Infrastructure Verification

Date: 2026-12-12 (project client timezone)

This report covers infrastructure only. No authentication, event, booking, or inventory behavior is implemented. The backend has no application tests yet; zero collected tests is not a passing product test suite.

## Environment observed

- Python: 3.12.0; project virtual-environment pip: 23.2.1.
- Django: 5.2.20; Django REST Framework: 3.18.3; SimpleJWT: 5.5.1; psycopg: 3.3.10.
- pytest: 9.2.0; pytest-django: 4.14.0; pytest-cov: 7.1.0.
- Node.js: 26.13.0; npm: 11.20.0.
- Vite: 8.4.2; React/React DOM: 19.3.1; Tailwind CSS and Vite plugin: 4.3.5; React Router DOM: 7.18.7; Axios: 1.22.0; Vitest: 5.1.2; React Testing Library: 16.3.3; user-event: 14.6.15; jest-dom: 8.0.0; jsdom: 31.2.0.
- PostgreSQL 17.6 is serving the target connection on port 5432. PostgreSQL 16 is also installed/running and configured for port 5433. The psql client binary is 16.11.

Node.js 26 is an even-numbered release and was classified as LTS on 2026-10-28. Vite's warning about odd-numbered, non-LTS releases does not apply to this installed version. The installed version has passed the local frontend test and production build checks.

## Commands and results

| Command/check | Result |
|---|---|
| Project virtual-environment package installation from backend/requirements.txt | Passed; all pinned direct packages installed |
| python -m pip check (inside backend virtual environment) | Passed: no broken requirements |
| python manage.py check | Passed: no issues identified |
| python manage.py check --database default | Passed with a live PostgreSQL connection |
| Django connection query through configured settings | Passed: postgresql, eventora_db, eventora_user, PostgreSQL 17.6 |
| Database ownership/role check | Passed: eventora_user owns eventora_db; CREATEDB is true; SUPERUSER is false |
| Temporary test-database permission probe | Passed: app role created, connected to, and dropped an isolated temporary database |
| Migration-state query | Passed: public schema has zero tables and no django_migrations table |
| python -m pytest --collect-only | Configuration loaded; 0 items collected, exit status 1 because no tests exist |
| python -m pytest | 0 tests ran, exit status 1 because no tests exist |
| npm list --depth=0 | Passed; installed direct package tree matches pinned frontend dependencies |
| npm test -- --run | Passed: 1 test file, 1 infrastructure-shell test |
| npm run build | Passed: Vite production build completed |

The initial Vitest fork-pool attempt failed because the sandbox denied child-process creation (EPERM). Vitest was configured to use one thread worker; the same shell smoke test then passed. This is an environment-specific test-runner configuration.

## PostgreSQL and migrations

The PostgreSQL 17 service is configured on port 5432; PostgreSQL 16 is configured on 5433. pg_isready reported that port 5432 accepts connections, and Django connected to the target as eventora_user. The target eventora_db was created with eventora_user as owner. The role has CREATEDB for pytest-django and SUPERUSER is false. A separate temporary database probe verified create, connect, and drop permissions and was removed.

The application password was generated locally with Python's secrets module and written directly to ignored backend/.env; a Django secret key was also generated because no prior backend/.env existed. The file values were not printed. frontend/.env contains the local API base URL. The administrative credentials file backend/.env.postgres-admin was removed after setup. Both real .env files and local virtual environment/build artifacts are Git-ignored; the example env files contain placeholders only.

No initial migrations were run. A database query confirmed the public schema has zero tables and django_migrations is absent. The custom user model and AUTH_USER_MODEL remain pending Phase 1.

## Scope and limitations

- The pytest suite is intentionally empty during Phase 0; authentication and domain tests begin test-first in later phases.
- The single frontend test checks only the Eventora infrastructure placeholder.
- No coverage percentage, application behavior verification, browser manual review, screenshot, or deployment is claimed.
- The active Codex session remains accessible in the native JSONL session store and has not yet been copied into prompts/. Because a credential was entered in chat, do not commit an unredacted copy; after the session closes, add a JSONL copy with that credential redacted as permitted, leaving the original native record untouched.
- No Git commit or push was performed during Phase 0.
- reports/phase-0-verification.md is not excluded by .gitignore.
- A direct Django connection probe was first launched from the repository root and failed to import config; rerunning it from backend/ succeeded. No application code change was needed.
