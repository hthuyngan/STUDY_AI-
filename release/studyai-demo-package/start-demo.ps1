$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; `$env:ASPNETCORE_ENVIRONMENT='Demo'; `$env:ASPNETCORE_URLS='http://127.0.0.1:8012'; dotnet run --project backend/src/StudyAI.Api --no-launch-profile"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; `$env:AI_TUTOR_API_ORIGIN='http://127.0.0.1:8012'; bun run --cwd frontend dev -- --port 5175 --host 127.0.0.1"

Write-Host "Demo Frontend: http://127.0.0.1:5175/"
Write-Host "Demo Backend:  http://127.0.0.1:8012/"
