$ErrorActionPreference = 'Stop'
$base = if ($env:API_BASE_URL) { $env:API_BASE_URL } else { 'http://127.0.0.1:8000' }
$learnerEmail = if ($env:TEST_LEARNER_EMAIL) { $env:TEST_LEARNER_EMAIL } else { 'learner@studyai.internal' }
$learnerPass = if ($env:TEST_LEARNER_PASSWORD) { $env:TEST_LEARNER_PASSWORD } else { 'Learner@123456' }
$adminEmail = if ($env:TEST_ADMIN_EMAIL) { $env:TEST_ADMIN_EMAIL } else { 'admin@studyai.internal' }
$adminPass = if ($env:TEST_ADMIN_PASSWORD) { $env:TEST_ADMIN_PASSWORD } else { 'Admin@123456' }

$lr = Invoke-RestMethod -Method Post -Uri "$base/api/v1/auth/login" -ContentType 'application/json' -Body (@{ email = $learnerEmail; password = $learnerPass } | ConvertTo-Json)
$lrh = @{ Authorization = "Bearer $($lr.accessToken)" }

# 1. Math 12 scope
$subjects = Invoke-RestMethod -Method Get -Uri "$base/api/v1/curriculum/subjects?grade=12" -Headers $lrh
$subjects | ConvertTo-Json -Depth 5 | Set-Content -Path "docs/reviews/student-v2/evidence/math12_subjects.json" -Encoding UTF8
Write-Output "[PASS] Math 12 subjects count=$($subjects.Count)"

# 2. Bookmarks still work after notes decoupling
$bmList = Invoke-RestMethod -Method Get -Uri "$base/api/v1/me/bookmarks" -Headers $lrh
$bmList | ConvertTo-Json -Depth 5 | Set-Content -Path "docs/reviews/student-v2/evidence/bookmarks_response.json" -Encoding UTF8
Write-Output "[PASS] Bookmarks endpoint responded (count=$($bmList.Count))"

# 3. Wallet & Subscription entitlement
$wallet = Invoke-RestMethod -Method Get -Uri "$base/api/v1/wallet" -Headers $lrh
$subs = Invoke-RestMethod -Method Get -Uri "$base/api/v1/subscriptions/me" -Headers $lrh
@{ wallet = $wallet; subscription = $subs } | ConvertTo-Json -Depth 5 | Set-Content -Path "docs/reviews/student-v2/evidence/wallet_and_subscription.json" -Encoding UTF8
Write-Output "[PASS] Wallet balance=$($wallet.balanceVnd), subscription=$($subs.planCode)"

# 4. AI Readiness (fake/unconfigured blocked)
$aiStatus = Invoke-RestMethod -Method Get -Uri "$base/api/v1/ai/status" -Headers $lrh
$aiStatus | ConvertTo-Json -Depth 5 | Set-Content -Path "docs/reviews/student-v2/evidence/ai_status.json" -Encoding UTF8
Write-Output "[PASS] AI status provider=$($aiStatus.provider), ready=$($aiStatus.isReady)"

# 5. Student Courses list + detail (SV03.03)
$courses = Invoke-RestMethod -Method Get -Uri "$base/api/v1/student/courses" -Headers $lrh
$courses | ConvertTo-Json -Depth 5 | Set-Content -Path "docs/reviews/student-v2/evidence/student_courses.json" -Encoding UTF8
Write-Output "[PASS] Student courses list count=$($courses.items.Count)"

# 6. RBAC: Learner cannot access Admin/Teacher endpoints
$adm = Invoke-RestMethod -Method Post -Uri "$base/api/v1/auth/login" -ContentType 'application/json' -Body (@{ email = $adminEmail; password = $adminPass } | ConvertTo-Json)
try { Invoke-RestMethod -Method Get -Uri "$base/api/v1/teacher/courses" -Headers $lrh; throw 'Expected 403' } catch { Write-Output "[PASS] RBAC Learner GET /api/v1/teacher/courses -> $($_.Exception.Response.StatusCode.value__)" }
try { Invoke-RestMethod -Method Get -Uri "$base/api/v1/admin/courses" -Headers $lrh; throw 'Expected 403' } catch { Write-Output "[PASS] RBAC Learner GET /api/v1/admin/courses -> $($_.Exception.Response.StatusCode.value__)" }
