# Database Lifecycle Rules

1. `StudyAIDb` and all non-Clean databases are protected from automated tests, migrations, fixture setup, and cleanup.
2. Automated SQL tests must use an explicit `StudyAIDb_Clean_{32-hex-GUID}` target. Startup fails closed when a required connection is absent or unsafe.
3. A caller-supplied clean DB belongs to the caller; fixtures reuse it and do not delete it. Provisioning owner must arrange cleanup with manifest and ownership token.
4. A fixture may create at most one database per fixture lifetime (currently one per test class where `IClassFixture` is used), never per test case. Test parallelization remains disabled. Suite-level sharing may be introduced only where isolation remains intact.
5. An internally created test DB must have a per-run manifest and SQL extended-property ownership token. Cleanup must verify exact DB name, run ID, token, Clean GUID format and no active sessions. Never force single-user mode to make cleanup succeed.
6. Dispose host/contexts and clear connection pools before guarded cleanup. Cleanup runs in `finally` after test success or failure. If ownership/session checks fail, retain the DB and report the reason.
7. Crash recovery may remove only DBs whose manifest proves ownership, process identity is confirmed dead (including PID reuse protection), SQL token matches, and no active sessions exist. Recovery is explicit, scoped, logged, and dry-run reviewed. Do not sweep historical manifests automatically.
8. QA/demo startup reuses an explicit existing Clean target. It must not generate a new name on restart. Never set or disable `DatabaseSafetyGuard` to bypass protections.
9. Catalog and session inventory may read SQL metadata only. Do not inspect business rows in the protected primary.
10. Any cleanup proposal must list exact database names, evidence and impact and receive user approval before deletion.
