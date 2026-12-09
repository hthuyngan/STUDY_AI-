#Requires -Version 5.1
<#
.SYNOPSIS
  Starts the isolated STUDY_AI UAT Demo environment (AI/SMTP local mock, Backend API in Testing, Frontend Vite).
  Enforces DatabaseSafetyGuard rules: never touches StudyAIDb, never deletes the demo database, and never kills unrelated processes.
#>
$ErrorActionPreference = 'Stop'

$DemoDb = 'StudyAIDb_Clean_de002026120900000000000000000001'
$Environment = 'Testing'

# 1. DatabaseSafetyGuard pre-flight validation
if ($Environment -ne 'Testing') {
    throw "SAFETY BLOCK: Environment must be 'Testing', got '$Environment'."
}
if ($DemoDb -ieq 'StudyAIDb' -or $DemoDb -notmatch '^StudyAIDb_Clean_[0-9a-fA-F]{32}$') {
    throw "DATABASE SAFETY GUARD: '$DemoDb' is not an authorized StudyAIDb_Clean_{GUID} database."
}

$env:DOTNET_ROOT = 'C:\Program Files\dotnet'
$env:ASPNETCORE_ENVIRONMENT = $Environment
$env:ConnectionStrings__DefaultConnection = "Server=.\SQLEXPRESS;Database=$DemoDb;Trusted_Connection=True;MultipleActiveResultSets=true;TrustServerCertificate=True"
$env:AiProviders__MockBaseUrl = 'http://127.0.0.1:8011'
$env:Email__SmtpHost = '127.0.0.1'
$env:Email__SmtpPort = '2525'
$env:Email__EnableSsl = 'false'
$env:Email__FromAddress = 'noreply@studyai.local'
$env:G04_MOCK_LOG = 'output/uat/mock_services.json'

New-Item -ItemType Directory -Force -Path 'output/uat' | Out-Null

Write-Host "[START_UAT_DEMO] Verified Environment=$Environment, Database=$DemoDb" -ForegroundColor Green

$mockProc = Start-Process -FilePath 'node' -ArgumentList 'docs/reviews/global-integration/evidence/g04/g04_mock_services.mjs' -WorkingDirectory $PSScriptRoot -PassThru
$apiProc  = Start-Process -FilePath 'dotnet' -ArgumentList 'run --project backend/src/StudyAI.Api/StudyAI.Api.csproj --no-launch-profile --urls http://127.0.0.1:8000' -WorkingDirectory $PSScriptRoot -PassThru
$feProc   = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c npx vite --host 127.0.0.1 --port 5173' -WorkingDirectory (Join-Path $PSScriptRoot 'frontend') -PassThru

Write-Host "[START_UAT_DEMO] Started Mock PID=$($mockProc.Id), API PID=$($apiProc.Id), Frontend PID=$($feProc.Id)"

$ready = $false
for ($i = 0; $i -lt 45; $i++) {
    try {
        $health = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/health/db' -TimeoutSec 2
        $fe = Invoke-WebRequest -Uri 'http://127.0.0.1:5173/' -UseBasicParsing -TimeoutSec 2
        if ($health.status -eq 'ok' -and $health.environment -eq 'Testing' -and $health.databaseName -eq $DemoDb -and $fe.StatusCode -eq 200) {
            $ready = $true
            break
        }
    } catch {}
    Start-Sleep -Seconds 1
}

if (-not $ready) {
    Write-Warning '[START_UAT_DEMO] Servers did not verify ready within 45s. Check child console windows.'
    exit 1
}

Write-Host "[START_UAT_DEMO] READY! Website: http://127.0.0.1:5173 | API: http://127.0.0.1:8000 | DB: $DemoDb" -ForegroundColor Cyan
Write-Host "[START_UAT_DEMO] Demo database will NOT be deleted. Press Enter to stop only the 3 processes started by this script, or close this window to keep them running."
Read-Host | Out-Null

foreach ($p in @($feProc, $apiProc, $mockProc)) {
    if ($p -and -not $p.HasExited) {
        Stop-Process -Id $p.Id -ErrorAction SilentlyContinue
    }
}
