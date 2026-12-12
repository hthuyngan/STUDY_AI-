<#
.SYNOPSIS
  Unified Single Startup Workflow for STUDY_AI- (AI TUTOR - Toán 12).
  Supports Development, QA (isolated StudyAIDb_Clean_{GUID}), and Demo modes.
  Never auto-migrates or auto-seeds StudyAIDb.
#>
[CmdletBinding()]
param(
    [ValidateSet("Development", "QA", "Demo")]
    [string]$Mode = "QA",
    [int]$BackendPort = 8012,
    [int]$FrontendPort = 5175,
    [string]$SqlServer = ".\SQLEXPRESS",
    [string]$QaDatabaseName = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$branch = (& git -C $repoRoot rev-parse --abbrev-ref HEAD 2>$null).Trim()
$sha = (& git -C $repoRoot rev-parse --short HEAD 2>$null).Trim()

Write-Output "=== STUDY_AI- SINGLE STARTUP WORKFLOW ==="
Write-Output "Workspace : $repoRoot"
Write-Output "Branch/SHA: $branch ($sha)"
Write-Output "Mode      : $Mode"

if ($Mode -eq "Development") {
    $envFile = Join-Path $repoRoot "backend\.env"
    if (-not (Test-Path $envFile)) {
        throw "MISSING_CONFIG: backend\.env is required for Development mode. Copy backend\.env.example and configure ConnectionStrings__DefaultConnection."
    }
    $aspEnv = "Development"
    $connStr = ""
    Write-Output "Database  : Persistent StudyAIDb (no auto-migration / no auto-seed)"
} elseif ($Mode -eq "Demo") {
    $aspEnv = "Demo"
    $connStr = "Server=$SqlServer;Database=StudyAIDb_Demo;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true"
    Write-Output "Database  : Persistent StudyAIDb_Demo (fixed Demo DB; no auto-migration / no auto-seed)"
} else {
    if ([string]::IsNullOrWhiteSpace($QaDatabaseName)) {
        $configured = [Environment]::GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
        if ($configured -match '(?i)(?:Database|Initial Catalog)\s*=\s*(StudyAIDb_Clean_[0-9a-f]{32}|StudyAIDb_Clean_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:;|$)') {
            $dbName = $Matches[1]
            $connStr = $configured
        } else {
            throw "QA_DATABASE_REQUIRED: Reuse an existing StudyAIDb_Clean_{GUID} via ConnectionStrings__DefaultConnection or pass -QaDatabaseName. Startup will not generate a new database name."
        }
    } else {
        $dbName = $QaDatabaseName
        if ($dbName -notmatch '(?i)^StudyAIDb_Clean_([0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$') {
            throw "DATABASE SAFETY GUARD: QA requires StudyAIDb_Clean_{GUID}; refusing '$dbName'."
        }
        $connStr = "Server=$SqlServer;Database=$dbName;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true"
    }
    $aspEnv = "Testing"
    Write-Output "Database  : Reusing isolated $dbName (auto-migrate + 4-role test bootstrap)"
}

if ($Mode -eq "QA") {
    $checkBuilder = [System.Data.SqlClient.SqlConnectionStringBuilder]::new($connStr)
    if ([string]::IsNullOrWhiteSpace($checkBuilder.InitialCatalog)) {
        throw "QA_DATABASE_REQUIRED: The configured QA connection must name an existing StudyAIDb_Clean_{GUID} database."
    }
    $requestedDb = $checkBuilder.InitialCatalog
    $checkBuilder["Initial Catalog"] = "master"
    $checkConnection = [System.Data.SqlClient.SqlConnection]::new($checkBuilder.ConnectionString)
    try {
        $checkConnection.Open()
        $checkCommand = $checkConnection.CreateCommand()
        $checkCommand.CommandText = "SELECT CASE WHEN DB_ID(@databaseName) IS NULL THEN 0 ELSE 1 END"
        [void]$checkCommand.Parameters.AddWithValue("@databaseName", $requestedDb)
        if ([int]$checkCommand.ExecuteScalar() -ne 1) {
            throw "QA_DATABASE_NOT_FOUND: Refusing startup because '$requestedDb' does not already exist."
        }
    } finally {
        if ($checkConnection.State -ne [System.Data.ConnectionState]::Closed) { $checkConnection.Close() }
        $checkConnection.Dispose()
    }
}

$backendUrl = "http://127.0.0.1:$BackendPort"
$frontendUrl = "http://127.0.0.1:$FrontendPort"

$env:ASPNETCORE_ENVIRONMENT = $aspEnv
if (-not [string]::IsNullOrWhiteSpace($connStr)) {
    $env:ConnectionStrings__DefaultConnection = $connStr
}
if ($Mode -eq "Demo" -and [string]::IsNullOrWhiteSpace($env:Jwt__SecretKey)) {
    $env:Jwt__SecretKey = -join ((48..57 + 65..90 + 97..122) | Get-Random -Count 48 | ForEach-Object {[char]$_})
}

Write-Output "Starting Backend on $backendUrl ..."
$backendProc = Start-Process -FilePath "dotnet" -ArgumentList @("run", "--project", (Join-Path $repoRoot "backend\src\StudyAI.Api"), "--urls", $backendUrl, "--no-launch-profile") -WorkingDirectory $repoRoot -PassThru

$env:VITE_BACKEND_URL = $backendUrl
$env:VITE_API_BASE_URL = $backendUrl
Write-Output "Starting Frontend on $frontendUrl ..."
$frontendProc = Start-Process -FilePath "bun" -ArgumentList @("run", "dev", "--", "--host", "127.0.0.1", "--port", "$FrontendPort", "--strictPort") -WorkingDirectory (Join-Path $repoRoot "frontend") -PassThru

Write-Output "Backend PID : $($backendProc.Id) | URL: $backendUrl | Health: $backendUrl/health"
Write-Output "Frontend PID: $($frontendProc.Id) | URL: $frontendUrl"
