# Phase 1A GREEN Verification

Date: 2026-12-12 (project client timezone)

## Scope

Implemented the custom email-based Django User model and manager only. Registration, login, JWT issuance, Event, Booking, and frontend behavior remain pending. The development database was not migrated.

## Implementation

- `accounts.User` subclasses Django's `AbstractUser`, removes `username`, uses email as `USERNAME_FIELD`, and retains Django's first name, last name, active/staff/superuser flags, `date_joined`, password hashing, groups, and permissions support.
- `UserManager` subclasses `BaseUserManager`, trims and case-folds normalized email addresses, rejects a missing/blank email, hashes passwords through `set_password`, and validates superuser flags.
- Email is declared `unique=True` to satisfy Django's `auth.E003` system check. A separate `UniqueConstraint(Lower("email"))` enforces case-insensitive uniqueness at the database level, including writes that bypass the manager.
- The accounts app is installed and `AUTH_USER_MODEL = "accounts.User"` is configured before any development database migrations.
- Generated `accounts/migrations/0001_initial.py` includes the custom User fields, inherited groups and user permissions, exact email uniqueness, and the lowercased email unique constraint. Its dependency is Django auth migration `0012_alter_user_first_name_max_length`.

## Test assertion correction

The original metadata assertion assumed the `Lower` expression itself exposes the field name:

```python
type(expression).__name__ == "Lower"
and getattr(expression, "name", None) == "email"
```

Django 5.2 resolves `Lower("email")` to `Lower(F(email))`; the `Lower` expression's `.name` is `None`. The email field is represented by its child `F` expression. With approval, only this assertion was corrected to inspect the expression tree:

```python
isinstance(constraint, UniqueConstraint)
and constraint.fields == ()
and any(
    isinstance(expression, Lower)
    and len(expression.get_source_expressions()) == 1
    and isinstance(expression.get_source_expressions()[0], F)
    and expression.get_source_expressions()[0].name == "email"
    for expression in constraint.expressions
)
```

This continues to require a database uniqueness constraint applying `Lower` to the email field. Both original exact-duplicate and case-insensitive-duplicate behavior tests were retained unchanged.

## Verification results

| Command/check | Result |
|---|---|
| `python -m pytest accounts/tests/test_user_model.py -q` | Passed: 13 tests |
| `python -m pytest -q` | Passed: 13 tests; this is the complete backend suite currently present |
| `python manage.py check --database default` | Passed: no issues identified |
| `python manage.py makemigrations --check --dry-run` | Passed: no changes detected |
| Isolated PostgreSQL test-database probe using `bulk_create` with mixed-case duplicates | Passed: second insert rejected by the database constraint without manager normalization |
| Development database migration-state query | Passed: zero applied migrations; no `django_migrations` table |
| Test database cleanup check | Passed: temporary test database removed |
| `git diff --check` | Passed |

pytest-django applied the generated migrations only to its isolated test database. The separate direct-constraint probe used Django's test-database setup and tore that database down afterward. No migrations were applied to `eventora_db`.

The initial system check reported Django `auth.E003` because `USERNAME_FIELD` must refer to a unique field. The model now declares email unique and also retains the functional lowercased unique constraint required for case-insensitive protection.

Coverage was not measured. No registration/login APIs, JWT endpoints, domain models, frontend features, or application migrations to the development database were added.
