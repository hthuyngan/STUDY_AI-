$ErrorActionPreference = 'Stop'
foreach ($port in @(5173,8000,8011,2525)) {
  if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Required port $port is already in use." }
}
$guid = [guid]::NewGuid().ToString('N')
$db = "StudyAIDb_Clean_$guid"
$outDir = 'docs/reviews/global-integration/evidence/g05-remediation'
$sha = (git rev-parse HEAD).Trim()

$env:DOTNET_ROOT = 'C:\Program Files\dotnet'
$env:ASPNETCORE_ENVIRONMENT = 'Testing'
$env:ConnectionStrings__DefaultConnection = "Server=.\SQLEXPRESS;Database=$db;Trusted_Connection=True;MultipleActiveResultSets=true;TrustServerCertificate=True"
$env:G04_EXPECTED_DB = $db
$env:ADMIN_BOOTSTRAP_EMAIL = "qa-$guid@studyai.internal"
$env:ADMIN_BOOTSTRAP_PASSWORD = "Qa!$([guid]::NewGuid().ToString('N'))9"
$env:Jwt__SecretKey = "$([guid]::NewGuid().ToString('N'))$([guid]::NewGuid().ToString('N'))"
$env:AiProviders__MockBaseUrl = 'http://127.0.0.1:8011'
$env:Email__SmtpHost = '127.0.0.1'
$env:Email__SmtpPort = '2525'
$env:Email__EnableSsl = 'false'
$env:Email__FromAddress = 'noreply@studyai.local'
$env:AI_TUTOR_API_ORIGIN = 'http://127.0.0.1:8000'
$env:FE_BASE_URL = 'http://127.0.0.1:5173'

$mockProc = $null
$apiProc = $null
$feProc = $null

try {
  $mockProc = Start-Process -FilePath 'node' -ArgumentList 'docs/reviews/global-integration/evidence/g04/g04_mock_services.mjs' -PassThru -WindowStyle Hidden
  $apiProc = Start-Process -FilePath 'dotnet' -ArgumentList 'run --project backend/src/StudyAI.Api/StudyAI.Api.csproj --no-build --no-launch-profile --urls http://127.0.0.1:8000' -PassThru -WindowStyle Hidden -RedirectStandardOutput "$outDir/g05_api_stdout.log" -RedirectStandardError "$outDir/g05_api_stderr.log"
  $feProc = Start-Process -FilePath 'node' -ArgumentList 'node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173' -WorkingDirectory 'd:\TN\frontend' -PassThru -WindowStyle Hidden

  $ready = $false
  for ($i = 0; $i -lt 45; $i++) {
    try {
      $h = Invoke-WebRequest -Uri 'http://127.0.0.1:8000/health/db' -UseBasicParsing -TimeoutSec 2
      $f = Invoke-WebRequest -Uri 'http://127.0.0.1:5173/' -UseBasicParsing -TimeoutSec 2
      if ($h.StatusCode -eq 200 -and $f.StatusCode -eq 200) { $ready = $true; break }
    } catch {}
    Start-Sleep -Seconds 1
  }
  if (-not $ready) { throw 'Isolated Testing API/FE servers failed to become ready in 45s.' }

  # Startup migration and test fixtures run under the server's Testing/Clean GUID guard.
  # CLI bootstrap applies the same guard before creating this run's random admin.
  & dotnet 'backend/src/StudyAI.Api/bin/Debug/net10.0/StudyAI.Api.dll' --bootstrap-admin | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Guarded QA admin bootstrap failed.' }
  $loginBody = @{ email = $env:ADMIN_BOOTSTRAP_EMAIL; password = $env:ADMIN_BOOTSTRAP_PASSWORD } | ConvertTo-Json -Compress
  $login = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/v1/auth/login' -Method Post -ContentType 'application/json' -Body $loginBody -MaximumRedirection 0
  if ([string]::IsNullOrWhiteSpace($login.accessToken)) { throw 'QA admin login did not return a token.' }
  $env:G04_ADMIN_TOKEN = $login.accessToken
  $verified = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/v1/admin/system/testing-runtime-verification' -Headers @{ Authorization = "Bearer $($env:G04_ADMIN_TOKEN)" } -MaximumRedirection 0
  if ($verified.isTesting -ne $true -or $verified.environment -ne 'Testing' -or $verified.isIsolatedCleanDatabase -ne $true -or $verified.databaseName -cne $db) { throw 'Runtime target does not match the prepared isolated database.' }

  $ErrorActionPreference = 'Continue'
  $seedOut = (& node docs/reviews/global-integration/evidence/g04/g04_seed.mjs 2>&1 | Out-String)
  $seedEc = $LASTEXITCODE
  Set-Content -Path "$outDir/g05_seed.log" -Value "DB=$db`nCommit=$sha`nExitCode=$seedEc`n$seedOut" -Encoding utf8
  if ($seedEc -ne 0) { throw "g04_seed.mjs failed with $seedEc" }

  $e2eOut = (& node docs/reviews/global-integration/evidence/g04/g04_business_e2e.mjs 2>&1 | Out-String)
  $e2eEc = $LASTEXITCODE
  Set-Content -Path "$outDir/g05_business_e2e.log" -Value "DB=$db`nCommit=$sha`nExitCode=$e2eEc`n$e2eOut" -Encoding utf8

  $routeOut = (& node docs/reviews/global-integration/evidence/g04/g04_browser_routes_responsive.mjs 2>&1 | Out-String)
  $routeEc = $LASTEXITCODE
  Set-Content -Path "$outDir/g05_browser_routes_responsive.log" -Value "DB=$db`nCommit=$sha`nExitCode=$routeEc`n$routeOut" -Encoding utf8

  Copy-Item 'docs/reviews/global-integration/evidence/g04/g04_business_e2e.json' "$outDir/g05_business_e2e.json" -Force
  Copy-Item 'docs/reviews/global-integration/evidence/g04/g04_routes_responsive.json' "$outDir/g05_routes_responsive.json" -Force
  Copy-Item 'docs/reviews/global-integration/evidence/g04/g04_mock_services.json' "$outDir/g05_mock_services.json" -Force
  Copy-Item 'docs/reviews/global-integration/evidence/g04/g04_seed_manifest.json' "$outDir/g05_seed_manifest.json" -Force

  Write-Output "SEED_EC=$seedEc E2E_EC=$e2eEc ROUTE_EC=$routeEc DB=$db"
  if ($e2eEc -ne 0 -or $routeEc -ne 0) { exit 1 }
} finally {
  Remove-Item Env:ADMIN_BOOTSTRAP_EMAIL,Env:ADMIN_BOOTSTRAP_PASSWORD,Env:G04_ADMIN_TOKEN,Env:Jwt__SecretKey -ErrorAction SilentlyContinue
  foreach ($p in @($feProc, $apiProc, $mockProc)) {
    if ($p -and -not $p.HasExited) {
      Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
    }
  }
  # Preserve the isolated database and do not terminate processes we did not start.
}
