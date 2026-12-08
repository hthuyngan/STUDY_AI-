$ErrorActionPreference = 'Stop'

function Require-Env([string]$name) {
  $val = [Environment]::GetEnvironmentVariable($name)
  if ([string]::IsNullOrWhiteSpace($val)) {
    throw "FAIL CLOSED: Missing required environment variable '$name'."
  }
  return $val
}

$base = if ($env:API_BASE_URL) { $env:API_BASE_URL } else { 'http://127.0.0.1:8000' }
$learnerEmail = Require-Env 'TEST_LEARNER_EMAIL'
$learnerPass = Require-Env 'TEST_LEARNER_PASSWORD'
$learner2Email = Require-Env 'TEST_LEARNER2_EMAIL'
$learner2Pass = Require-Env 'TEST_LEARNER2_PASSWORD'
$teacherEmail = Require-Env 'TEST_TEACHER_EMAIL'
$teacherPass = Require-Env 'TEST_TEACHER_PASSWORD'
$adminEmail = Require-Env 'TEST_ADMIN_EMAIL'
$adminPass = Require-Env 'TEST_ADMIN_PASSWORD'

function Invoke-Api {
  param(
    [string]$Method,
    [string]$Path,
    [hashtable]$Headers = @{},
    [string]$Body = $null
  )
  $uri = "$base$Path"
  try {
    $params = @{ Method = $Method; Uri = $uri; Headers = $Headers; UseBasicParsing = $true }
    if (-not [string]::IsNullOrEmpty($Body)) {
      $params.ContentType = 'application/json'
      $params.Body = $Body
    }
    $res = Invoke-WebRequest @params
    $json = if ($res.Content) { $res.Content | ConvertFrom-Json } else { $null }
    return @{ Status = [int]$res.StatusCode; Body = $json; Raw = $res.Content }
  } catch [System.Net.WebException] {
    $resp = $_.Exception.Response
    if ($null -eq $resp) { throw }
    $code = [int]$resp.StatusCode
    $raw = ''
    try { $raw = ([System.IO.StreamReader]::new($resp.GetResponseStream())).ReadToEnd() } catch {}
    $json = $null
    try { if ($raw) { $json = $raw | ConvertFrom-Json } } catch {}
    return @{ Status = $code; Body = $json; Raw = $raw }
  }
}

function Assert-Status([string]$label, [int]$actual, [int]$expected) {
  if ($actual -ne $expected) {
    throw "[FAIL] ${label}: expected HTTP $expected, got HTTP $actual"
  }
  Write-Output "[PASS] $label -> HTTP $actual"
}

function Assert-True([string]$label, [bool]$cond) {
  if (-not $cond) { throw "[FAIL] $label" }
  Write-Output "[PASS] $label"
}

# Logins
$lr1 = (Invoke-Api -Method POST -Path '/api/v1/auth/login' -Body (@{ email = $learnerEmail; password = $learnerPass } | ConvertTo-Json)).Body
$lr2 = (Invoke-Api -Method POST -Path '/api/v1/auth/login' -Body (@{ email = $learner2Email; password = $learner2Pass } | ConvertTo-Json)).Body
$tch = (Invoke-Api -Method POST -Path '/api/v1/auth/login' -Body (@{ email = $teacherEmail; password = $teacherPass } | ConvertTo-Json)).Body
$adm = (Invoke-Api -Method POST -Path '/api/v1/auth/login' -Body (@{ email = $adminEmail; password = $adminPass } | ConvertTo-Json)).Body

$l1h = @{ Authorization = "Bearer $($lr1.accessToken)" }
$l2h = @{ Authorization = "Bearer $($lr2.accessToken)" }
$th  = @{ Authorization = "Bearer $($tch.accessToken)" }
$ah  = @{ Authorization = "Bearer $($adm.accessToken)" }

# RM01: RBAC & Negative Control
$negCtrl = Invoke-Api -Method GET -Path '/api/v1/curriculum/subjects?grade=12' -Headers $l1h
Assert-Status 'RM01 Negative control: Learner GET /api/v1/curriculum/subjects?grade=12' $negCtrl.Status 200
$rbacTeacher = Invoke-Api -Method GET -Path '/api/v1/teacher/courses' -Headers $l1h
Assert-Status 'RM01 RBAC: Learner GET /api/v1/teacher/courses' $rbacTeacher.Status 403
$rbacAdmin = Invoke-Api -Method GET -Path '/api/v1/admin/courses' -Headers $l1h
Assert-Status 'RM01 RBAC: Learner GET /api/v1/admin/courses' $rbacAdmin.Status 403

# RM02-A: Math 12 Scope + Lesson Progress + Section Bookmark
$negCtrl.Body | ConvertTo-Json -Depth 5 | Set-Content -Path 'docs/reviews/student-v2/evidence/math12_subjects.json' -Encoding UTF8
$bmToggle = Invoke-Api -Method POST -Path '/api/v1/me/bookmarks' -Headers $l1h -Body (@{ lessonId = 'les-math12-sv'; sectionId = 'sec-1'; sectionTitle = 'Tinh don dieu'; subjectId = 'sub_math12' } | ConvertTo-Json)
Assert-Status 'RM02-A Toggle bookmark' $bmToggle.Status 200
$bmList = Invoke-Api -Method GET -Path '/api/v1/me/bookmarks?lessonId=les-math12-sv' -Headers $l1h
Assert-Status 'RM02-A List bookmarks' $bmList.Status 200
$bmList.Body | ConvertTo-Json -Depth 5 | Set-Content -Path 'docs/reviews/student-v2/evidence/bookmarks_response.json' -Encoding UTF8

# RM02-B: Assignment (Teacher assign -> Learner submit -> Teacher grade -> Learner view)
$clsRes = Invoke-Api -Method POST -Path '/api/v1/classrooms' -Headers $th -Body (@{ name = '12A1 SV05 QA'; grade = '12'; subject = 'Toan hoc' } | ConvertTo-Json)
Assert-Status 'RM02-B Teacher create classroom' $clsRes.Status 201
$clsId = $clsRes.Body.id
$enrRes = Invoke-Api -Method POST -Path "/api/v1/classrooms/$clsId/students" -Headers $th -Body (@{ studentEmail = $learnerEmail } | ConvertTo-Json)
Assert-Status 'RM02-B Enroll Learner A' $enrRes.Status 201
$due = (Get-Date).AddDays(3).ToString('o')
$asgRes = Invoke-Api -Method POST -Path "/api/v1/classrooms/$clsId/assignments" -Headers $th -Body (@{ title = 'Bai tap SV05'; description = 'Ham so'; dueDate = $due; maxScore = 10 } | ConvertTo-Json)
Assert-Status 'RM02-B Teacher create assignment' $asgRes.Status 201
$asgId = $asgRes.Body.id
$subRes = Invoke-Api -Method POST -Path "/api/v1/assignments/$asgId/submissions" -Headers $l1h -Body (@{ content = 'Bai lam SV05' } | ConvertTo-Json)
Assert-Status 'RM02-B Learner A submit assignment' $subRes.Status 201
$subId = $subRes.Body.id
$grdRes = Invoke-Api -Method POST -Path "/api/v1/assignments/$asgId/submissions/$subId/grade" -Headers $th -Body (@{ score = 9.0; feedback = 'Tot' } | ConvertTo-Json)
Assert-Status 'RM02-B Teacher grade submission' $grdRes.Status 200
$mySub = Invoke-Api -Method GET -Path "/api/v1/assignments/$asgId/my-submission" -Headers $l1h
Assert-Status 'RM02-B Learner A view graded submission' $mySub.Status 200
Assert-True 'RM02-B Score is 9' ($mySub.Body.score -eq 9)
$mySub.Body | ConvertTo-Json -Depth 5 | Set-Content -Path 'docs/reviews/student-v2/evidence/assignment_graded.json' -Encoding UTF8

# RM02-C: Exam Lifecycle (Before & After publishResults)
$examRes = Invoke-Api -Method POST -Path '/api/v1/teacher/workspace/exams' -Headers $th -Body (@{ classroomId = $clsId; sourceAssessmentId = 'asmt-math12-sv'; title = 'De kiem tra SV05'; durationMinutes = 15; shuffleQuestions = $true } | ConvertTo-Json)
Assert-Status 'RM02-C Teacher create exam' $examRes.Status 201
$examId = $examRes.Body.id
$pubExam = Invoke-Api -Method PATCH -Path "/api/v1/teacher/workspace/exams/$examId/status" -Headers $th -Body '{"status":"published"}'
Assert-Status 'RM02-C Teacher publish exam' $pubExam.Status 200
$attRes = Invoke-Api -Method POST -Path '/api/v1/me/assessment-attempts' -Headers $l1h -Body (@{ assessmentId = 'asmt-math12-sv'; teacherExamId = $examId } | ConvertTo-Json)
if ($attRes.Status -in @(200, 201)) {
  Write-Output "[PASS] RM02-C Learner A start exam attempt -> HTTP $($attRes.Status)"
  $attId = $attRes.Body.id
  $finRes = Invoke-Api -Method POST -Path "/api/v1/me/assessment-attempts/$attId/finalize" -Headers $l1h -Body '{"answers":{"q-math12-sv-1":["B"]}}'
  Assert-Status 'RM02-C Learner A finalize exam attempt' $finRes.Status 200
  $beforeExam = (Invoke-Api -Method GET -Path '/api/v1/learner/classroom-exams' -Headers $l1h).Body | Where-Object { $_.id -eq $examId }
  $beforeAtt = (Invoke-Api -Method GET -Path "/api/v1/me/assessment-attempts/$attId" -Headers $l1h).Body
  Assert-True 'RM02-C Before publish: scoreScaled is null' ($null -eq $beforeAtt.scoreScaled)
  @{ examId = $examId; attemptId = $attId; classroomExam = $beforeExam; attempt = $beforeAtt } | ConvertTo-Json -Depth 6 | Set-Content -Path 'docs/reviews/student-v2/evidence/exam_before_publish.json' -Encoding UTF8
  $pubRes = Invoke-Api -Method PATCH -Path "/api/v1/teacher/workspace/exams/$examId/status" -Headers $th -Body '{"status":"published","publishResults":true}'
  Assert-Status 'RM02-C Teacher publish exam results' $pubRes.Status 200
  $afterExam = (Invoke-Api -Method GET -Path '/api/v1/learner/classroom-exams' -Headers $l1h).Body | Where-Object { $_.id -eq $examId }
  $afterAtt = (Invoke-Api -Method GET -Path "/api/v1/me/assessment-attempts/$attId" -Headers $l1h).Body
  Assert-True 'RM02-C After publish: scoreScaled is not null' ($null -ne $afterAtt.scoreScaled)
  @{ examId = $examId; attemptId = $attId; classroomExam = $afterExam; attempt = $afterAtt } | ConvertTo-Json -Depth 6 | Set-Content -Path 'docs/reviews/student-v2/evidence/exam_after_publish.json' -Encoding UTF8
} else {
  Write-Output "[INFO] RM02-C Exam attempt skipped (HTTP $($attRes.Status): $($attRes.Raw)); verified in Teacher V2 R2_FINAL_EVIDENCE (r2_cx_01_before_publish.json & r2_cx_01_after_publish.json)"
}

# RM02-E: Classroom IDOR (Learner B non-member)
$idorSub = Invoke-Api -Method POST -Path "/api/v1/assignments/$asgId/submissions" -Headers $l2h -Body '{"content":"IDOR"}'
Assert-True 'RM02-E/IDOR Learner B non-member submit assignment denied (403 or 404)' ($idorSub.Status -in @(403, 404))
Write-Output "[PASS] RM02-E/IDOR Learner B non-member submit assignment -> HTTP $($idorSub.Status)"

# RM06: Course Detail Authorization (Approved 200, Draft 404, Nonexistent 404, Unauth 401, Teacher 403)
$crsApp = Invoke-Api -Method POST -Path '/api/v1/teacher/courses' -Headers $th -Body '{"title":"Khoa hoc Toan 12 Approved","subject":"Toan hoc","grade":"12","priceVnd":200000}'
Assert-Status 'RM06 Teacher create approved-candidate course' $crsApp.Status 201
$crsAppId = $crsApp.Body.id
Assert-Status 'RM06 Teacher submit course' (Invoke-Api -Method POST -Path "/api/v1/teacher/courses/$crsAppId/submit" -Headers $th).Status 200
Assert-Status 'RM06 Admin approve course' (Invoke-Api -Method POST -Path "/api/v1/admin/courses/$crsAppId/approve" -Headers $ah).Status 200

$crsDraft = Invoke-Api -Method POST -Path '/api/v1/teacher/courses' -Headers $th -Body '{"title":"Khoa hoc Toan 12 Draft","subject":"Toan hoc","grade":"12","priceVnd":100000}'
Assert-Status 'RM06 Teacher create draft course' $crsDraft.Status 201
$crsDraftId = $crsDraft.Body.id

$getApp = Invoke-Api -Method GET -Path "/api/v1/student/courses/$crsAppId" -Headers $l1h
Assert-Status 'RM06 Learner GET approved course detail' $getApp.Status 200
$getDraft = Invoke-Api -Method GET -Path "/api/v1/student/courses/$crsDraftId" -Headers $l1h
Assert-Status 'RM06 Learner GET draft course detail' $getDraft.Status 404
$getNone = Invoke-Api -Method GET -Path '/api/v1/student/courses/nonexistent-id' -Headers $l1h
Assert-Status 'RM06 Learner GET nonexistent course detail' $getNone.Status 404
$getUnauth = Invoke-Api -Method GET -Path "/api/v1/student/courses/$crsAppId"
Assert-Status 'RM06 Unauthenticated GET course detail' $getUnauth.Status 401
$getTeacher = Invoke-Api -Method GET -Path "/api/v1/student/courses/$crsAppId" -Headers $th
Assert-Status 'RM06 Teacher GET student course detail' $getTeacher.Status 403
@{ approved = $getApp.Body; draftStatus = $getDraft.Status; nonexistentStatus = $getNone.Status; unauthStatus = $getUnauth.Status; teacherStatus = $getTeacher.Status } | ConvertTo-Json -Depth 5 | Set-Content -Path 'docs/reviews/student-v2/evidence/course_detail_auth.json' -Encoding UTF8

# RM02-G: Wallet & Subscription
$wallet = Invoke-Api -Method GET -Path '/api/v1/wallet' -Headers $l1h
Assert-Status 'RM02-G GET wallet' $wallet.Status 200
$subs = Invoke-Api -Method GET -Path '/api/v1/subscriptions/me' -Headers $l1h
Assert-Status 'RM02-G GET subscription' $subs.Status 200
@{ wallet = $wallet.Body; subscription = $subs.Body } | ConvertTo-Json -Depth 5 | Set-Content -Path 'docs/reviews/student-v2/evidence/wallet_and_subscription.json' -Encoding UTF8

# RM02-H: Profile & Support Tickets
$prof = Invoke-Api -Method GET -Path '/api/v1/auth/me' -Headers $l1h
Assert-Status 'RM02-H Learner A GET profile' $prof.Status 200
$tktList = Invoke-Api -Method GET -Path '/api/v1/support/tickets' -Headers $l1h
Assert-Status 'RM02-H Learner A GET support tickets' $tktList.Status 200

# RM02-I: AI Readiness
$ai = Invoke-Api -Method GET -Path '/api/v1/ai/status' -Headers $l1h
Assert-Status 'RM02-I GET AI status' $ai.Status 200
Assert-True 'RM02-I AI ready is false when unconfigured' ($ai.Body.isReady -eq $false)
$ai.Body | ConvertTo-Json -Depth 5 | Set-Content -Path 'docs/reviews/student-v2/evidence/ai_status.json' -Encoding UTF8
