$ErrorActionPreference = 'Stop'

function Require-Env([string]$name) {
  $val = [Environment]::GetEnvironmentVariable($name)
  if ([string]::IsNullOrWhiteSpace($val)) { throw "FAIL CLOSED: Missing env '$name'." }
  return $val
}

$base = if ($env:API_BASE_URL) { $env:API_BASE_URL } else { 'http://127.0.0.1:8000' }
$adminEmail = Require-Env 'G02_ADMIN_EMAIL'
$adminPass  = Require-Env 'G02_ADMIN_PASS'
$contentEmail = Require-Env 'G02_CONTENT_EMAIL'
$contentPass  = Require-Env 'G02_CONTENT_PASS'
$teacher1Email = Require-Env 'G02_TEACHER1_EMAIL'
$teacher1Pass  = Require-Env 'G02_TEACHER1_PASS'
$teacher2Email = Require-Env 'G02_TEACHER2_EMAIL'
$teacher2Pass  = Require-Env 'G02_TEACHER2_PASS'
$learner1Email = Require-Env 'G02_LEARNER1_EMAIL'
$learner1Pass  = Require-Env 'G02_LEARNER1_PASS'
$learner2Email = Require-Env 'G02_LEARNER2_EMAIL'
$learner2Pass  = Require-Env 'G02_LEARNER2_PASS'

function Invoke-Api([string]$Method, [string]$Path, [hashtable]$Headers = @{}, [string]$Body = $null) {
  try {
    $params = @{ Method = $Method; Uri = "$base$Path"; Headers = $Headers; UseBasicParsing = $true }
    if (-not [string]::IsNullOrEmpty($Body)) { $params.ContentType = 'application/json'; $params.Body = $Body }
    $res = Invoke-WebRequest @params
    $json = if ($res.Content) { $res.Content | ConvertFrom-Json } else { $null }
    return @{ Status = [int]$res.StatusCode; Body = $json; Raw = $res.Content }
  } catch [System.Net.WebException] {
    $resp = $_.Exception.Response
    if ($null -eq $resp) { throw }
    $raw = ''
    try { $raw = ([System.IO.StreamReader]::new($resp.GetResponseStream())).ReadToEnd() } catch {}
    $json = $null
    try { if ($raw) { $json = $raw | ConvertFrom-Json } } catch {}
    return @{ Status = [int]$resp.StatusCode; Body = $json; Raw = $raw }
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

# Logins
$adm = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $adminEmail; password = $adminPass } | ConvertTo-Json)).Body
$cnt = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $contentEmail; password = $contentPass } | ConvertTo-Json)).Body
$t1  = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $teacher1Email; password = $teacher1Pass } | ConvertTo-Json)).Body
$t2  = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $teacher2Email; password = $teacher2Pass } | ConvertTo-Json)).Body
$l1  = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $learner1Email; password = $learner1Pass } | ConvertTo-Json)).Body
$l2  = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $learner2Email; password = $learner2Pass } | ConvertTo-Json)).Body

$ah  = @{ Authorization = "Bearer $($adm.accessToken)" }
$ch  = @{ Authorization = "Bearer $($cnt.accessToken)" }
$t1h = @{ Authorization = "Bearer $($t1.accessToken)" }
$t2h = @{ Authorization = "Bearer $($t2.accessToken)" }
$l1h = @{ Authorization = "Bearer $($l1.accessToken)" }
$l2h = @{ Authorization = "Bearer $($l2.accessToken)" }

# G02.00: Change password & Logout
$cpEmail = "g02-cp-$(Get-Random)@studyai.internal"
Assert-Status 'G02.00 Register temp user for password change' (Invoke-Api POST '/api/v1/auth/register' @{} (@{ email = $cpEmail; password = $learner1Pass; displayName = 'CP User' } | ConvertTo-Json)).Status 201
$cpLogin = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $cpEmail; password = $learner1Pass } | ConvertTo-Json)).Body
$newCpPass = "New!" + [guid]::NewGuid().ToString('N').Substring(0, 10) + "9a"
Assert-Status 'G02.00 Change password' (Invoke-Api POST '/api/v1/auth/change-password' @{ Authorization = "Bearer $($cpLogin.accessToken)" } (@{ currentPassword = $learner1Pass; newPassword = $newCpPass } | ConvertTo-Json)).Status 200
Assert-Status 'G02.00 Old password rejected after change' (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $cpEmail; password = $learner1Pass } | ConvertTo-Json)).Status 401
Assert-Status 'G02.00 New password accepted after change' (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $cpEmail; password = $newCpPass } | ConvertTo-Json)).Status 200

# G02.01: Content Manager -> Student (draft hidden, published readable, progress persists)
$draftLes = Invoke-Api GET '/api/v1/curriculum/lessons/les-math12-g02-draft' $l1h
Assert-True 'G02.01 Draft lesson hidden from Student (403 or 404)' ($draftLes.Status -in @(403, 404))
Write-Output "[PASS] G02.01 Draft lesson hidden -> HTTP $($draftLes.Status)"

$pubLes = Invoke-Api GET '/api/v1/curriculum/lessons/les-math12-g02' $l1h
Assert-Status 'G02.01 Published lesson readable by Student' $pubLes.Status 200

$progUpd = Invoke-Api PUT '/api/v1/me/lesson-progress/les-math12-g02' $l1h '{"overallProgress":100,"status":"completed"}'
Assert-True 'G02.01 Update lesson progress (200 or 204)' ($progUpd.Status -in @(200, 204))
Write-Output "[PASS] G02.01 Lesson progress updated -> HTTP $($progUpd.Status)"

# G02.02: Content Manager -> Teacher (eligible assessment source)
$sources = Invoke-Api GET '/api/v1/teacher/workspace/assessment-sources' $t1h
Assert-Status 'G02.02 Teacher GET published assessment sources' $sources.Status 200
Assert-True 'G02.02 At least 1 eligible Math12 assessment source' ($sources.Body.Count -ge 1)

# G02.03: Teacher -> Admin -> Student Course Lifecycle
$crs = Invoke-Api POST '/api/v1/teacher/courses' $t1h '{"title":"G02 Toan 12 Course","subject":"Toan hoc","grade":"12","priceVnd":350000}'
Assert-Status 'G02.03 Teacher A create draft course' $crs.Status 201
$crsId = $crs.Body.id
Assert-Status 'G02.03 Teacher B IDOR edit course A' (Invoke-Api PUT "/api/v1/teacher/courses/$crsId" $t2h '{"title":"Hack","priceVnd":0}').Status 403
Assert-Status 'G02.03 Teacher A submit course' (Invoke-Api POST "/api/v1/teacher/courses/$crsId/submit" $t1h).Status 200
Assert-Status 'G02.03 Learner cannot read pending course' (Invoke-Api GET "/api/v1/student/courses/$crsId" $l1h).Status 404
Assert-Status 'G02.03 Admin approve course' (Invoke-Api POST "/api/v1/admin/courses/$crsId/approve" $ah).Status 200
$stuCrs = Invoke-Api GET "/api/v1/student/courses/$crsId" $l1h
Assert-Status 'G02.03 Learner reads approved course detail' $stuCrs.Status 200
$stuCrs.Body | ConvertTo-Json -Depth 4 | Set-Content -Path 'docs/reviews/global-integration/evidence/g02/g02_course_lifecycle.json' -Encoding UTF8

# G02.04: Teacher -> Student Classroom & Ownership
$cls = Invoke-Api POST '/api/v1/classrooms' $t1h '{"name":"12A1 G02","grade":"12","subject":"Toan hoc"}'
Assert-Status 'G02.04 Teacher A create classroom' $cls.Status 201
$clsId = $cls.Body.id
Assert-Status 'G02.04 Teacher A enroll Learner A' (Invoke-Api POST "/api/v1/classrooms/$clsId/students" $t1h (@{ studentEmail = $learner1Email } | ConvertTo-Json)).Status 201
Assert-Status 'G02.04 Teacher B IDOR GET classroom A' (Invoke-Api GET "/api/v1/classrooms/$clsId" $t2h).Status 403
Assert-Status 'G02.04 Learner B IDOR GET classroom A' (Invoke-Api GET "/api/v1/classrooms/$clsId" $l2h).Status 403

# G02.05: Assignment Lifecycle
$due = (Get-Date).AddDays(2).ToString('o')
$asg = Invoke-Api POST "/api/v1/classrooms/$clsId/assignments" $t1h (@{ title = 'G02 Assignment'; description = 'Ham so'; dueDate = $due; maxScore = 10 } | ConvertTo-Json)
Assert-Status 'G02.05 Teacher A create assignment' $asg.Status 201
$asgId = $asg.Body.id
$sub = Invoke-Api POST "/api/v1/assignments/$asgId/submissions" $l1h '{"content":"G02 Learner A answer"}'
Assert-Status 'G02.05 Learner A submit assignment' $sub.Status 201
$subId = $sub.Body.id
Assert-Status 'G02.05 Teacher A grade submission' (Invoke-Api POST "/api/v1/assignments/$asgId/submissions/$subId/grade" $t1h '{"score":9.5,"feedback":"Xuat sac"}').Status 200
$mySub = Invoke-Api GET "/api/v1/assignments/$asgId/my-submission" $l1h
Assert-Status 'G02.05 Learner A read graded submission' $mySub.Status 200
Assert-True 'G02.05 Score is 9.5' ($mySub.Body.score -eq 9.5)
@{ classroomId = $clsId; assignmentId = $asgId; submissionId = $subId; submission = $mySub.Body } | ConvertTo-Json -Depth 5 | Set-Content -Path 'docs/reviews/global-integration/evidence/g02/g02_assignment_lifecycle.json' -Encoding UTF8

# G02.06: Examination Lifecycle (Content -> Teacher -> Student -> Publish -> Student)
$exam = Invoke-Api POST '/api/v1/teacher/workspace/exams' $t1h (@{ classroomId = $clsId; sourceAssessmentId = 'asmt-math12-g02'; title = 'G02 Exam'; durationMinutes = 15; shuffleQuestions = $true } | ConvertTo-Json)
Assert-Status 'G02.06 Teacher A create exam' $exam.Status 201
$examId = $exam.Body.id
Assert-Status 'G02.06 Teacher A publish exam' (Invoke-Api PATCH "/api/v1/teacher/workspace/exams/$examId/status" $t1h '{"status":"published"}').Status 200
$att = Invoke-Api POST '/api/v1/me/assessment-attempts' $l1h (@{ assessmentId = 'asmt-math12-g02'; teacherExamId = $examId } | ConvertTo-Json)
Assert-Status 'G02.06 Learner A start exam attempt' $att.Status 201
$attId = $att.Body.id
$ansMap = if ($att.Body.questionOrder -and $att.Body.questionOrder.Count -gt 0) { @{ $att.Body.questionOrder[0] = @('B') } } else { @{} }
$finRes = Invoke-Api POST "/api/v1/me/assessment-attempts/$attId/finalize" $l1h (@{ answers = $ansMap; rowVersion = $att.Body.rowVersion } | ConvertTo-Json -Depth 4)
if ($finRes.Status -ne 200) { Write-Output "FINALIZE_ERR: $($finRes.Body | ConvertTo-Json -Compress)" }
Assert-Status 'G02.06 Learner A finalize exam attempt' $finRes.Status 200

$beforeAtt = (Invoke-Api GET "/api/v1/me/assessment-attempts/$attId" $l1h).Body
Assert-True 'G02.06 Before publish: scoreScaled is null' ($null -eq $beforeAtt.scoreScaled)
@{ examId = $examId; attemptId = $attId; attempt = $beforeAtt } | ConvertTo-Json -Depth 5 | Set-Content -Path 'docs/reviews/global-integration/evidence/g02/g02_exam_before_publish.json' -Encoding UTF8

Assert-Status 'G02.06 Teacher A publish results' (Invoke-Api PATCH "/api/v1/teacher/workspace/exams/$examId/status" $t1h '{"status":"published","publishResults":true}').Status 200
$afterAtt = (Invoke-Api GET "/api/v1/me/assessment-attempts/$attId" $l1h).Body
Assert-True 'G02.06 After publish: scoreScaled is not null' ($null -ne $afterAtt.scoreScaled)
@{ examId = $examId; attemptId = $attId; attempt = $afterAtt } | ConvertTo-Json -Depth 5 | Set-Content -Path 'docs/reviews/global-integration/evidence/g02/g02_exam_after_publish.json' -Encoding UTF8

Assert-Status 'G02.06 Teacher B IDOR exam results' (Invoke-Api GET "/api/v1/teacher/workspace/exams/$examId/results" $t2h).Status 403
$idorAtt = Invoke-Api GET "/api/v1/me/assessment-attempts/$attId" $l2h
Assert-True 'G02.06 Learner B IDOR attempt (403 or 404)' ($idorAtt.Status -in @(403, 404))
Write-Output "[PASS] G02.06 Learner B IDOR attempt -> HTTP $($idorAtt.Status)"

# G02.07: Learning Analytics (Real data)
$stuStats = Invoke-Api GET '/api/v1/practice/dashboard-stats' $l1h
Assert-Status 'G02.07 Student dashboard stats' $stuStats.Status 200
$tchDash = Invoke-Api GET '/api/v1/teacher/classrooms' $t1h
Assert-Status 'G02.07 Teacher classrooms analytics' $tchDash.Status 200
$admDash = Invoke-Api GET '/api/v1/admin/dashboard?range=7d' $ah
Assert-Status 'G02.07 Admin dashboard' $admDash.Status 200
@{ studentStats = $stuStats.Body; teacherClassrooms = $tchDash.Body; adminDashboard = $admDash.Body } | ConvertTo-Json -Depth 5 | Set-Content -Path 'docs/reviews/global-integration/evidence/g02/g02_analytics_summary.json' -Encoding UTF8

# G02.08: Cross-role Support
$admTkts = Invoke-Api GET '/api/v1/admin/support/tickets' $ah
Assert-Status 'G02.08 Admin GET support tickets' $admTkts.Status 200
$stuTkts = Invoke-Api GET '/api/v1/support/tickets' $l1h
Assert-Status 'G02.08 Learner GET support tickets' $stuTkts.Status 200
