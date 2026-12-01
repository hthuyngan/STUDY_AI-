$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

if (-not $env:Llm__ApiKey -and -not $env:STUDY_AI_LLM_API_KEY) {
    $sec = Read-Host "Nhap Gemini API key (bo trong de chay che do mo phong)" -AsSecureString
    if ($sec.Length -gt 0) {
        $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
        $env:Llm__ApiKey = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
        $env:Llm__Provider = "gemini"
        $env:Llm__Model = "gemini-3.5-flash-lite"
    }
}

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; `$env:ASPNETCORE_ENVIRONMENT='Demo'; `$env:ASPNETCORE_URLS='http://127.0.0.1:8012'; dotnet run --project backend/src/StudyAI.Api --no-launch-profile"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; `$env:AI_TUTOR_API_ORIGIN='http://127.0.0.1:8012'; bun run --cwd frontend dev -- --port 5175 --host 127.0.0.1"

Write-Host "Demo Frontend: http://127.0.0.1:5175/"
Write-Host "Demo Backend:  http://127.0.0.1:8012/"
