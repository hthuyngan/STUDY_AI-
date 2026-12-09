$ErrorActionPreference = 'Stop'

function Require-Env([string]$name) {
  $val = [Environment]::GetEnvironmentVariable($name)
  if ([string]::IsNullOrWhiteSpace($val)) { throw "FAIL CLOSED: Missing env '$name'." }
  return $val
}

$base = if ($env:API_BASE_URL) { $env:API_BASE_URL } else { 'http://127.0.0.1:8000' }
$adminEmail = Require-Env 'G01_ADMIN_EMAIL'
$adminPass  = Require-Env 'G01_ADMIN_PASS'
$contentEmail = Require-Env 'G01_CONTENT_EMAIL'
$contentPass  = Require-Env 'G01_CONTENT_PASS'
$teacherEmail = Require-Env 'G01_TEACHER_EMAIL'
$teacherPass  = Require-Env 'G01_TEACHER_PASS'
$learner1Email = Require-Env 'G01_LEARNER1_EMAIL'
$learner1Pass  = Require-Env 'G01_LEARNER1_PASS'
$learner2Email = Require-Env 'G01_LEARNER2_EMAIL'
$learner2Pass  = Require-Env 'G01_LEARNER2_PASS'

function Invoke-Api([string]$Method, [string]$Path, [hashtable]$Headers = @{}, [string]$Body = $null) {
  try {
    $params = @{ Method = $Method; Uri = "$base$Path"; Headers = $Headers; UseBasicParsing = $true }
    if (-not [string]::IsNullOrEmpty($Body)) { $params.ContentType = 'application/json'; $params.Body = $Body }
    $res = Invoke-WebRequest @params
    $json = if ($res.Content) { $res.Content | ConvertFrom-Json } else { $null }
    return @{ Status = [int]$res.StatusCode; Body = $json; Raw = $res.Content; Headers = $res.Headers }
  } catch [System.Net.WebException] {
    $resp = $_.Exception.Response
    if ($null -eq $resp) { throw }
    $raw = ''
    try { $raw = ([System.IO.StreamReader]::new($resp.GetResponseStream())).ReadToEnd() } catch {}
    $json = $null
    try { if ($raw) { $json = $raw | ConvertFrom-Json } } catch {}
    return @{ Status = [int]$resp.StatusCode; Body = $json; Raw = $raw; Headers = $resp.Headers }
  }
}

function Assert-Status([string]$label, [int]$actual, [int]$expected) {
  if ($actual -ne $expected) { throw "[FAIL] ${label}: expected HTTP $expected, got HTTP $actual" }
  Write-Output "[PASS] $label -> HTTP $actual"
}

function Assert-True([string]$label, [bool]$cond) {
  if (-not $cond) { throw "[FAIL] $label" }
  Write-Output "[PASS] $label"
}

# G01.02 Authentication
$badLogin = Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $learner1Email; password = 'WrongPassword!123' } | ConvertTo-Json)
Assert-Status 'G01.02 Wrong password login' $badLogin.Status 401

$dupReg = Invoke-Api POST '/api/v1/auth/register' @{} (@{ email = $learner1Email; password = $learner1Pass; displayName = 'Dup'; role = 'admin' } | ConvertTo-Json)
Assert-True 'G01.02 Duplicate email / role-escalation register rejected (400 or 409)' ($dupReg.Status -in @(400, 409))
Write-Output "[PASS] G01.02 Duplicate register -> HTTP $($dupReg.Status)"

$regOkEmail = "g01-reg-$(Get-Random)@studyai.internal"
$regOk = Invoke-Api POST '/api/v1/auth/register' @{} (@{ email = $regOkEmail; password = $learner1Pass; displayName = 'Reg User'; role = 'admin' } | ConvertTo-Json)
Assert-Status 'G01.02 Public register (ignores role=admin)' $regOk.Status 201
$regLogin = Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $regOkEmail; password = $learner1Pass } | ConvertTo-Json)
Assert-Status 'G01.02 Registered user login' $regLogin.Status 200
Assert-True 'G01.06 Registered user role is forced to learner' ($regLogin.Body.user.role -eq 'learner')

# Logins for 4 roles + Learner B
$adm = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $adminEmail; password = $adminPass } | ConvertTo-Json)).Body
$cnt = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $contentEmail; password = $contentPass } | ConvertTo-Json)).Body
$tch = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $teacherEmail; password = $teacherPass } | ConvertTo-Json)).Body
$lr1 = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $learner1Email; password = $learner1Pass } | ConvertTo-Json)).Body
$lr2 = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $learner2Email; password = $learner2Pass } | ConvertTo-Json)).Body

$ah  = @{ Authorization = "Bearer $($adm.accessToken)" }
$ch  = @{ Authorization = "Bearer $($cnt.accessToken)" }
$th  = @{ Authorization = "Bearer $($tch.accessToken)" }
$l1h = @{ Authorization = "Bearer $($lr1.accessToken)" }
$l2h = @{ Authorization = "Bearer $($lr2.accessToken)" }

# G01.06 No passwordHash in /me
$me = Invoke-Api GET '/api/v1/auth/me' $l1h
Assert-Status 'G01.02 GET /api/v1/auth/me' $me.Status 200
Assert-True 'G01.06 /auth/me does not leak passwordHash' (-not $me.Raw.Contains('passwordHash'))

# G01.03 RBAC Matrix (Unauthenticated, Invalid token, Positive & Negative controls for all 4 roles)
Assert-Status 'G01.03 Unauthenticated /auth/me' (Invoke-Api GET '/api/v1/auth/me').Status 401
Assert-Status 'G01.03 Invalid token /auth/me' (Invoke-Api GET '/api/v1/auth/me' @{ Authorization = 'Bearer invalid.jwt.token' }).Status 401

Assert-Status 'G01.03 Admin -> /api/v1/admin/users (positive)' (Invoke-Api GET '/api/v1/admin/users' $ah).Status 200
Assert-Status 'G01.03 Admin -> /api/v1/teacher/courses (negative)' (Invoke-Api GET '/api/v1/teacher/courses' $ah).Status 403

Assert-Status 'G01.03 Content -> /api/v1/content/chapters (positive)' (Invoke-Api GET '/api/v1/content/chapters' $ch).Status 200
Assert-Status 'G01.03 Content -> /api/v1/admin/users (negative)' (Invoke-Api GET '/api/v1/admin/users' $ch).Status 403

Assert-Status 'G01.03 Teacher -> /api/v1/teacher/courses (positive)' (Invoke-Api GET '/api/v1/teacher/courses' $th).Status 200
Assert-Status 'G01.03 Teacher -> /api/v1/admin/users (negative)' (Invoke-Api GET '/api/v1/admin/users' $th).Status 403

Assert-Status 'G01.03 Learner -> /api/v1/curriculum/subjects?grade=12 (positive)' (Invoke-Api GET '/api/v1/curriculum/subjects?grade=12' $l1h).Status 200
Assert-Status 'G01.03 Learner -> /api/v1/teacher/courses (negative)' (Invoke-Api GET '/api/v1/teacher/courses' $l1h).Status 403
Assert-Status 'G01.03 Learner -> /api/v1/admin/users (negative)' (Invoke-Api GET '/api/v1/admin/users' $l1h).Status 403

# G01.04 Ownership & IDOR
$aiC = Invoke-Api POST '/api/v1/ai/conversations' $l1h '{"title":"G01 IDOR","subjectId":"sub_math12"}'
Assert-Status 'G01.04 Learner A create AI conversation' $aiC.Status 201
$aiIdor = Invoke-Api GET "/api/v1/ai/conversations/$($aiC.Body.id)" $l2h
Assert-True 'G01.04 Learner B IDOR AI conversation (403 or 404)' ($aiIdor.Status -in @(403, 404))
Write-Output "[PASS] G01.04 Learner B IDOR AI conversation -> HTTP $($aiIdor.Status)"

@{
  rolesVerified = @('admin', 'content', 'teacher', 'learner')
  registeredRoleForcedTo = $regLogin.Body.user.role
  noPasswordHashLeak = (-not $me.Raw.Contains('passwordHash'))
  aiIdorStatus = $aiIdor.Status
} | ConvertTo-Json -Depth 4 | Set-Content -Path 'docs/reviews/global-integration/evidence/g01/g01_auth_rbac_summary.json' -Encoding UTF8
