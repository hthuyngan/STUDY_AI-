$ErrorActionPreference = 'Stop'
$guid = [guid]::NewGuid().ToString('N')
$db = "StudyAIDb_Clean_$guid"
$outDir = 'docs/reviews/global-integration/evidence/g05-remediation'
$sha = (git rev-parse HEAD).Trim()

$env:DOTNET_ROOT = 'C:\Program Files\dotnet'
$env:ASPNETCORE_ENVIRONMENT = 'Testing'
$env:ConnectionStrings__DefaultConnection = "Server=.\SQLEXPRESS;Database=$db;Trusted_Connection=True;MultipleActiveResultSets=true;TrustServerCertificate=True"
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
  $feProc = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c npx vite --host 127.0.0.1 --port 5173' -WorkingDirectory 'd:\TN\frontend' -PassThru -WindowStyle Hidden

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
  foreach ($p in @($feProc, $apiProc, $mockProc)) {
    if ($p -and -not $p.HasExited) {
      Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
    }
  }
  # Also clean up any child node/vite processes listening on 5173/8011/2525
  Get-NetTCPConnection -LocalPort 5173,8000,8011,2525 -ErrorAction SilentlyContinue | ForEach-Object {
    Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
  }
  try {
    sqlcmd -S ".\SQLEXPRESS" -C -Q "IF DB_ID('$db') IS NOT NULL BEGIN ALTER DATABASE [$db] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [$db]; END" | Out-Null
  } catch {}
}
