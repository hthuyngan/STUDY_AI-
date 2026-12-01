# STUDY_AI Codex Cloud setup

## Environment configuration

Repository: `hthuyngan/STUDY_AI-`, branch `feature/student-role-vibe-redesign`.

In Codex Cloud Environment settings, set the Setup Script to:

```bash
bash scripts/codex-cloud/setup.sh
```

No secret values, SQL Server connection strings, or local machine configuration are required. Keep the existing GitHub and NuGet network presets; the script obtains .NET from Microsoft, Bun from the official `@oven/bun-linux-x64` npm package, and dependencies through NuGet and the frontend lockfile. No Docker, SQL Server, migrations, or test suites are used by setup.

Tools and package caches are stored under `/workspace/.codex-toolcache` so a read-only `$HOME` is supported. The script adds a PATH profile there and, when `$HOME` is writable, sources it from `.bashrc` and `.profile`. Setup is safe to rerun. Set `CODEX_TOOL_HOME` to change the cache location or `DOTNET_SDK_VERSION` to select a compatible SDK; a repository `global.json` takes precedence.

## Local setup

The script detects the repository root from its own location, reads the backend project target and optional `global.json`, selects the matching EF Core CLI version from `Microsoft.EntityFrameworkCore.Design`, restores the solution and lockfile-backed frontend packages, and reports tool versions.

Run:

```bash
bash scripts/codex-cloud/setup.sh
```

If PATH is not inherited into a later shell, source the generated profile:

```bash
source /workspace/.codex-toolcache/path.sh
```

## Build commands

```bash
dotnet build backend/StudyAI.sln --no-restore
cd frontend && bun run build
```

The frontend production build runs TypeScript checking before Vite. Setup does not execute builds or tests. SQL Server is not installed or assumed; do not configure Local database credentials in Codex Cloud.

## Maintenance

Rerun the setup script after changing `global.json`, project SDK/package versions, `frontend/package.json`, or `frontend/bun.lock`. It does not apply migrations. To inspect EF migration changes locally, use `dotnet ef migrations list --project backend/src/StudyAI.Api/StudyAI.Api.csproj --startup-project backend/src/StudyAI.Api/StudyAI.Api.csproj`; do not invoke `database update` in Cloud.

## Current environment validation

The setup script ran far enough to install Bun 1.4.2 and extract the .NET SDK under `/workspace/.codex-toolcache`, but dotnet's first-run NuGet migration attempted to create a shared-memory path under the Cloud's read-only `/home/agent` and failed. Dependency restore and tool verification therefore remain pending. The environment configuration draft was saved with the setup script and start instructions; it requires review and publication in Environment settings. After publication, rerun Setup. If the platform still exposes a read-only home to the dotnet CLI, its first-run configuration must be made writable by the environment before build/restore can work. Then continue P05C from the latest branch commit without resetting prior work.
