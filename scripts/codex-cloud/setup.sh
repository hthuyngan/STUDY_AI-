#!/usr/bin/env bash
set -Eeuo pipefail

# Codex Cloud setup for STUDY_AI. Installs user-local tools only; never touches databases.
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
REPO_ROOT="$(cd -- "$SCRIPT_DIR/../.." && pwd -P)"
TOOL_HOME="${CODEX_TOOL_HOME:-/workspace/.codex-toolcache}"
DOTNET_DIR="${DOTNET_INSTALL_DIR:-$TOOL_HOME/dotnet}"
BUN_DIR="${BUN_INSTALL:-$TOOL_HOME/bun}"
export BUN_INSTALL="$BUN_DIR"
mkdir -p "$TOOL_HOME" "$TOOL_HOME/node" "$DOTNET_DIR" "$BUN_DIR/bin"
export DOTNET_ROOT="$DOTNET_DIR" DOTNET_CLI_HOME="$TOOL_HOME/dotnet-cli" XDG_DATA_HOME="$TOOL_HOME/dotnet-cli"
export NUGET_PACKAGES="$TOOL_HOME/nuget" DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_SKIP_FIRST_TIME_EXPERIENCE=1 DOTNET_GENERATE_ASPNET_CERTIFICATE=false
mkdir -p "$DOTNET_CLI_HOME" "$NUGET_PACKAGES"
export PATH="$DOTNET_DIR:$DOTNET_DIR/tools:$BUN_DIR/bin:$TOOL_HOME/node/bin:$HOME/.local/bin:$PATH"

die() { printf 'setup: %s\n' "$*" >&2; exit 1; }
need_cmd() { command -v "$1" >/dev/null 2>&1 || die "required command missing: $1"; }
need_cmd curl; need_cmd tar; need_cmd uname; need_cmd awk; need_cmd sed

# Read project requirements without changing them.
SDK_CHANNEL=10.0
SDK_VERSION="${DOTNET_SDK_VERSION:-10.0.404}"
if [[ -f "$REPO_ROOT/global.json" ]]; then
  SDK_VERSION="$(sed -nE 's/.*"version"[[:space:]]*:[[:space:]]*"([0-9.]+)".*/\1/p' "$REPO_ROOT/global.json" | head -n1)"
  [[ -z "$SDK_VERSION" ]] || SDK_CHANNEL="${SDK_VERSION%.*}"
fi
mapfile -t CSPROJ_FILES < <(find "$REPO_ROOT/backend" -name '*.csproj' -type f -not -path '*/obj/*' -not -path '*/bin/*' | sort)
[[ ${#CSPROJ_FILES[@]} -gt 0 ]] || die 'no Backend csproj found under backend/'
EF_VERSION=""
for project in "${CSPROJ_FILES[@]}"; do
  if grep -q '<TargetFramework>net10\.0</TargetFramework>' "$project"; then SDK_CHANNEL=10.0; fi
  if [[ -z "$EF_VERSION" ]]; then EF_VERSION="$(sed -nE 's/.*PackageReference Include="Microsoft.EntityFrameworkCore.Design" Version="([0-9.]+)".*/\1/p' "$project" | head -n1)"; fi
done
[[ "$SDK_CHANNEL" == 10.0 ]] || die "unsupported SDK requirement from global.json: $SDK_CHANNEL (project targets .NET 10)"

# Official .NET installer, user-local. Pin a servicing SDK to avoid CI feed discovery;
# global.json, when present, always takes precedence.
if [[ -f "$REPO_ROOT/global.json" && -n "$(sed -nE 's/.*"version"[[:space:]]*:[[:space:]]*"([0-9.]+)".*/\1/p' "$REPO_ROOT/global.json" | head -n1)" ]]; then
  SDK_VERSION="$(sed -nE 's/.*"version"[[:space:]]*:[[:space:]]*"([0-9.]+)".*/\1/p' "$REPO_ROOT/global.json" | head -n1)"
fi
if ! "$DOTNET_DIR/dotnet" --list-sdks 2>/dev/null | awk '{print $1}' | grep -Fxq "$SDK_VERSION"; then
  curl -fsSL https://dot.net/v1/dotnet-install.sh -o "$TOOL_HOME/dotnet-install.sh"
  bash "$TOOL_HOME/dotnet-install.sh" --version "$SDK_VERSION" --install-dir "$DOTNET_DIR" --no-path --azure-feed https://builds.dotnet.microsoft.com/dotnet
fi

# Install Bun from its official installer. The repository has bun.lock (lockfile v2),
# but no pinned Bun runtime version; stable is used without rewriting the lock.
if ! command -v npm >/dev/null 2>&1; then
  os="$(uname -s)"; arch="$(uname -m)"
  [[ "$os" == Linux ]] || die "Node/npm bootstrap supports Linux only (found $os)"
  case "$arch" in x86_64|amd64) node_arch=x64;; aarch64|arm64) node_arch=arm64;; *) die "unsupported Node architecture: $arch";; esac
  node_version="${NODE_VERSION:-v22.14.0}"
  archive="node-${node_version}-linux-${node_arch}.tar.xz"
  curl -fsSL "https://nodejs.org/dist/${node_version}/${archive}" -o "$TOOL_HOME/$archive"
  tar -xJf "$TOOL_HOME/$archive" -C "$TOOL_HOME/node" --strip-components=1
  export PATH="$TOOL_HOME/node/bin:$PATH"
fi
if ! "$BUN_DIR/bin/bun" --version >/dev/null 2>&1; then
  mkdir -p "$TOOL_HOME/bun"
  npm install --prefix "$TOOL_HOME/bun" --cache "$TOOL_HOME/npm-cache" --no-audit --no-fund --ignore-scripts @oven/bun-linux-x64@1.4.2
  ln -sf "$TOOL_HOME/bun/node_modules/@oven/bun-linux-x64/bin/bun" "$BUN_DIR/bin/bun"
fi

# Vite 7 requires a modern Node runtime. Install official Node 22 LTS only when needed.
node_ok=false
if command -v node >/dev/null 2>&1; then
  node_major="$(node -p 'process.versions.node.split(".")[0]')"
  node_minor="$(node -p 'process.versions.node.split(".")[1]')"
  if (( node_major > 22 || (node_major == 22 && node_minor >= 12) || (node_major == 20 && node_minor >= 19) )); then node_ok=true; fi
fi
if [[ "$node_ok" != true ]]; then
  os="$(uname -s)"; arch="$(uname -m)"
  [[ "$os" == Linux ]] || die "official Node binary installer supports this setup on Linux only (found $os)"
  case "$arch" in x86_64|amd64) node_arch=x64;; aarch64|arm64) node_arch=arm64;; *) die "unsupported Node architecture: $arch";; esac
  node_version="$(curl -fsSL https://nodejs.org/dist/index.json | sed -nE 's/.*"version":"(v22\.[0-9]+\.[0-9]+)".*"lts":"Jod".*/\1/p' | head -n1)"
  [[ -n "$node_version" ]] || node_version="v22.14.0"
  archive="node-${node_version}-linux-${node_arch}.tar.xz"
  curl -fsSL "https://nodejs.org/dist/${node_version}/${archive}" -o "$TOOL_HOME/$archive"
  tar -xJf "$TOOL_HOME/$archive" -C "$TOOL_HOME/node" --strip-components=1
fi

# Make paths available to later agent shells without requiring administrator access.
PATH_LINE="export PATH=\"$DOTNET_DIR:$DOTNET_DIR/tools:$BUN_DIR/bin:$TOOL_HOME/node/bin:\$HOME/.local/bin:\$PATH\""
PROFILE="$TOOL_HOME/path.sh"
printf '%s\n' "$PATH_LINE" > "$PROFILE"
if [[ -w "$HOME" ]]; then
  for rc in "$HOME/.bashrc" "$HOME/.profile"; do
    touch "$rc"
    grep -Fq "$PROFILE" "$rc" || printf '\n[ -f "%s" ] && . "%s"\n' "$PROFILE" "$PROFILE" >> "$rc"
  done
fi
export PATH="$DOTNET_DIR:$DOTNET_DIR/tools:$BUN_DIR/bin:$TOOL_HOME/node/bin:$HOME/.local/bin:$PATH"

cd "$REPO_ROOT"
if [[ -f backend/.config/dotnet-tools.json ]]; then
  dotnet tool restore --tool-manifest backend/.config/dotnet-tools.json
elif [[ -f .config/dotnet-tools.json ]]; then
  dotnet tool restore
fi
if ! dotnet tool list --global 2>/dev/null | grep -q '^dotnet-ef '; then
  [[ -n "$EF_VERSION" ]] || die 'EF Design package version not found; cannot select matching dotnet-ef version'
  dotnet tool install --global dotnet-ef --version "$EF_VERSION"
fi
dotnet restore backend/StudyAI.sln

if [[ -f frontend/bun.lock ]]; then
  (cd frontend && bun install --frozen-lockfile)
elif [[ -f frontend/package-lock.json ]]; then
  (cd frontend && npm ci)
elif [[ -f frontend/pnpm-lock.yaml ]]; then
  (cd frontend && corepack pnpm install --frozen-lockfile)
elif [[ -f frontend/yarn.lock ]]; then
  (cd frontend && corepack yarn install --immutable)
else
  die 'frontend lockfile not found; refusing a non-reproducible dependency install'
fi

printf '\nTool versions:\n'
dotnet --version
bun --version
node --version
npm --version
printf 'Repository: %s\n' "$REPO_ROOT"
printf 'Setup complete. No migration, database, or test suite was run.\n'
