param(
    [string]$Server = ".\SQLEXPRESS",
    [string]$DatabaseName = "",
    [int]$ApiPort = 8000,
    [int]$FrontendPort = 5173
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($DatabaseName)) {
    $DatabaseName = "StudyAIDb_Clean_" + [guid]::NewGuid().ToString("N")
}

if ($DatabaseName -ieq "StudyAIDb" -or -not ($DatabaseName -match '^StudyAIDb_Clean_[0-9a-fA-F]{32}$')) {
    throw "DATABASE SAFETY GUARD: Demo startup requires an isolated 'StudyAIDb_Clean_<32-hex-GUID>' database. Refusing '$DatabaseName'."
}

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
$env:ASPNETCORE_ENVIRONMENT = "Testing"
$env:ASPNETCORE_URLS = "http://127.0.0.1:$ApiPort"
$env:ConnectionStrings__DefaultConnection = "Server=$Server;Database=$DatabaseName;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true"
$env:Database__MigrateOnStartup = "true"
$env:BootstrapTestAccounts = "true"

Write-Host "Starting AITutor V4 Demo API on http://127.0.0.1:$ApiPort (DB: $DatabaseName)..."
$apiProc = Start-Process -FilePath "dotnet" -ArgumentList @("run", "--project", "$root\backend\src\StudyAI.Api\StudyAI.Api.csproj", "--no-launch-profile") -PassThru -NoNewWindow

$apiHealthy = $false
for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 2
    try {
        $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$ApiPort/api/v1/health" -UseBasicParsing -TimeoutSec 3
        if ($resp.StatusCode -eq 200) {
            $apiHealthy = $true
            break
        }
    } catch { }
}
if (-not $apiHealthy) {
    Stop-Process -Id $apiProc.Id -Force -ErrorAction SilentlyContinue
    throw "API health check failed at http://127.0.0.1:$ApiPort/api/v1/health"
}
Write-Host "API healthy at http://127.0.0.1:$ApiPort/api/v1/health"

Write-Host "Starting AITutor V4 Frontend on http://127.0.0.1:$FrontendPort..."
$feProc = Start-Process -FilePath "npm.cmd" -ArgumentList @("run", "dev", "--", "--host", "127.0.0.1", "--port", "$FrontendPort") -WorkingDirectory "$root\frontend" -PassThru -NoNewWindow

$feHealthy = $false
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Seconds 1
    try {
        $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$FrontendPort/" -UseBasicParsing -TimeoutSec 3
        if ($resp.StatusCode -eq 200) {
            $feHealthy = $true
            break
        }
    } catch { }
}
if (-not $feHealthy) {
    Stop-Process -Id $apiProc.Id -Force -ErrorAction SilentlyContinue
    Stop-Process -Id $feProc.Id -Force -ErrorAction SilentlyContinue
    throw "Frontend health check failed at http://127.0.0.1:$FrontendPort/"
}
Write-Host "Frontend healthy at http://127.0.0.1:$FrontendPort/"
Write-Host "Demo ready! Press Ctrl+C or stop PIDs $($apiProc.Id), $($feProc.Id) when done."
