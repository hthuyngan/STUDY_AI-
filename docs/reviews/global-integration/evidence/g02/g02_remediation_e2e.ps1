$ErrorActionPreference = 'Stop'

$reqVars = @(
  'G02_API_BASE',
  'G02_ADMIN_EMAIL','G02_ADMIN_PASS',
  'G02_CONTENT_EMAIL','G02_CONTENT_PASS',
  'G02_CONTENT2_EMAIL','G02_CONTENT2_PASS',
  'G02_TEACHER1_EMAIL','G02_TEACHER1_PASS',
  'G02_TEACHER2_EMAIL','G02_TEACHER2_PASS',
  'G02_LEARNER1_EMAIL','G02_LEARNER1_PASS',
  'G02_LEARNER2_EMAIL','G02_LEARNER2_PASS'
)
foreach ($v in $reqVars) {
  if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($v))) {
    Write-Error "FAIL CLOSED: Missing env '$v'."
    exit 1
  }
}

$base = $env:G02_API_BASE.TrimEnd('/')

function Invoke-Api([string]$Method, [string]$Path, [hashtable]$Headers = @{}, [string]$Body = $null) {
  $uri = "$base$Path"
  try {
    $params = @{ Method = $Method; Uri = $uri; Headers = $Headers; UseBasicParsing = $true; ErrorAction = 'Stop' }
    if (-not [string]::IsNullOrEmpty($Body)) {
      $params.ContentType = 'application/json; charset=utf-8'
      $params.Body = [System.Text.Encoding]::UTF8.GetBytes($Body)
    }
    $r = Invoke-WebRequest @params
    $json = $null
    try { if ($r.Content) { $json = $r.Content | ConvertFrom-Json } } catch {}
    return @{ Status = [int]$r.StatusCode; Body = $json; Raw = $r.Content }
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

function Assert-Status([string]$label, [int]$actual, [int]$expected, [string]$raw = '') {
  if ($actual -ne $expected) { throw "[FAIL] ${label}: expected HTTP $expected, got HTTP $actual. Body: $raw" }
  Write-Output "[PASS] $label -> HTTP $actual"
}

function Assert-True([string]$label, [bool]$cond) {
  if (-not $cond) { throw "[FAIL] $label" }
  Write-Output "[PASS] $label"
}

# Logins
$adm = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $env:G02_ADMIN_EMAIL; password = $env:G02_ADMIN_PASS } | ConvertTo-Json)).Body
$cnt = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $env:G02_CONTENT_EMAIL; password = $env:G02_CONTENT_PASS } | ConvertTo-Json)).Body
$cnt2 = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $env:G02_CONTENT2_EMAIL; password = $env:G02_CONTENT2_PASS } | ConvertTo-Json)).Body
$t1  = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $env:G02_TEACHER1_EMAIL; password = $env:G02_TEACHER1_PASS } | ConvertTo-Json)).Body
$t2  = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $env:G02_TEACHER2_EMAIL; password = $env:G02_TEACHER2_PASS } | ConvertTo-Json)).Body
$l1  = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $env:G02_LEARNER1_EMAIL; password = $env:G02_LEARNER1_PASS } | ConvertTo-Json)).Body
$l2  = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $env:G02_LEARNER2_EMAIL; password = $env:G02_LEARNER2_PASS } | ConvertTo-Json)).Body

$ah  = @{ Authorization = "Bearer $($adm.accessToken)" }
$ch  = @{ Authorization = "Bearer $($cnt.accessToken)" }
$ch2 = @{ Authorization = "Bearer $($cnt2.accessToken)" }
$t1h = @{ Authorization = "Bearer $($t1.accessToken)" }
$t2h = @{ Authorization = "Bearer $($t2.accessToken)" }
$l1h = @{ Authorization = "Bearer $($l1.accessToken)" }
$l2h = @{ Authorization = "Bearer $($l2.accessToken)" }

# Fixture via Content API: Chapter -> Topic -> Published Lesson -> Assessment -> Question -> Published Assessment
$sfx = [guid]::NewGuid().ToString('N').Substring(0, 6)
# Ensure Math 12 Catalog (Grade 12 + Subject MATH12 + Curriculum GDPT 2018 + Edition)
$gradesRes = Invoke-Api GET '/api/v1/content/catalog/grades' $ch
$gItems = if ($gradesRes.Body.items) { $gradesRes.Body.items } else { $gradesRes.Body }
$g12 = $gItems | Where-Object { $_.code -eq '12' } | Select-Object -First 1
if ($null -eq $g12) {
  $g12 = (Invoke-Api POST '/api/v1/content/catalog/grades' $ch '{"code":"12","name":"Lop 12","orderIndex":12}').Body
}
$subCatRes = Invoke-Api GET '/api/v1/content/catalog/subjects' $ch
$sItems = if ($subCatRes.Body.items) { $subCatRes.Body.items } else { $subCatRes.Body }
$subM12 = $sItems | Where-Object { $_.code -eq 'MATH12' } | Select-Object -First 1
if ($null -eq $subM12) {
  $subM12 = (Invoke-Api POST '/api/v1/content/catalog/subjects' $ch '{"code":"MATH12","name":"Toan 12","grade":"12"}').Body
}
$curRes = Invoke-Api GET '/api/v1/content/catalog/curricula' $ch
$cItems = if ($curRes.Body.items) { $curRes.Body.items } else { $curRes.Body }
$cur = $cItems | Where-Object { $_.framework -eq 'GDPT 2018' } | Select-Object -First 1
if ($null -eq $cur) {
  $curPost = Invoke-Api POST '/api/v1/content/catalog/curricula' $ch (@{ code = "CUR_M12_$sfx"; gradeLevelId = $g12.id; subjectId = $subM12.id; name = 'Toan 12 GDPT 2018'; framework = 'GDPT 2018' } | ConvertTo-Json)
  Assert-Status 'Fixture Content create curriculum' $curPost.Status 201 $curPost.Raw
  $cur = $curPost.Body
}
if ($cur.status -ne 'published') {
  $pubCur = Invoke-Api POST "/api/v1/content/catalog/curricula/$($cur.id)/publish" $ah (@{ rowVersion = $cur.rowVersion } | ConvertTo-Json)
  Assert-Status 'Fixture Content publish curriculum' $pubCur.Status 200 $pubCur.Raw
}
$edRes = Invoke-Api GET '/api/v1/content/catalog/editions' $ch
$eItems = if ($edRes.Body.items) { $edRes.Body.items } else { $edRes.Body }
$ed = $eItems | Where-Object { $_.curriculumId -eq $cur.id } | Select-Object -First 1
if ($null -eq $ed) {
  $edPost = Invoke-Api POST '/api/v1/content/catalog/editions' $ch (@{ code = "ED_M12_$sfx"; curriculumId = $cur.id; editionName = 'Bo GDPT 2018'; sourceName = 'SGK GDPT 2018' } | ConvertTo-Json)
  Assert-Status 'Fixture Content create edition' $edPost.Status 201 $edPost.Raw
  $ed = $edPost.Body
}
if ($ed.status -ne 'published') {
  $pubEd = Invoke-Api POST "/api/v1/content/catalog/editions/$($ed.id)/publish" $ah (@{ rowVersion = $ed.rowVersion } | ConvertTo-Json)
  Assert-Status 'Fixture Content publish edition' $pubEd.Status 200 $pubEd.Raw
}
$chRes = Invoke-Api POST '/api/v1/content/chapters' $ch (@{ curriculumEditionId = $ed.id; code = "CH_$sfx"; title = "Chuong G02 RM $sfx"; orderIndex = 99; isActive = $true; sourceName = 'SGK GDPT 2018'; sourceUrl = 'https://studyai.local/math12' } | ConvertTo-Json)
Assert-Status 'Fixture Content create chapter' $chRes.Status 201 $chRes.Raw
$chapId = $chRes.Body.id
$subCh = Invoke-Api POST "/api/v1/content/chapters/$chapId/submit-review" $ch (@{ rowVersion = $chRes.Body.rowVersion } | ConvertTo-Json)
Assert-Status 'Fixture Content submit chapter review' $subCh.Status 200 $subCh.Raw
$appCh = Invoke-Api POST "/api/v1/content/chapters/$chapId/approve" $ah (@{ rowVersion = $subCh.Body.rowVersion } | ConvertTo-Json)
Assert-Status 'Fixture Content approve chapter' $appCh.Status 200 $appCh.Raw
$pubCh = Invoke-Api POST "/api/v1/content/chapters/$chapId/publish" $ah (@{ rowVersion = $appCh.Body.rowVersion } | ConvertTo-Json)
Assert-Status 'Fixture Content publish chapter' $pubCh.Status 200 $pubCh.Raw

$topRes = Invoke-Api POST '/api/v1/content/topics' $ch (@{ chapterId = $chapId; title = "Chu de G02 RM $sfx"; orderIndex = 1; isActive = $true } | ConvertTo-Json)
Assert-Status 'Fixture Content create topic' $topRes.Status 201
$topId = $topRes.Body.id

$lesRes = Invoke-Api POST '/api/v1/content/lessons' $ch (@{
  chapterId = $chapId; topicId = $topId; title = "Bai hoc Toan 12 G02 $sfx"; slug = "bai-hoc-toan-12-g02-$sfx"; orderIndex = 1;
  introduction = 'Khao sat ham so';
  learningObjectives = @('Nam vung dao ham');
  definitions = @(@{ title = 'Dinh nghia'; content = 'Ham so dong bien' });
  summaryPoints = @('Tong ket')
} | ConvertTo-Json -Depth 4)
Assert-Status 'Fixture Content create lesson' $lesRes.Status 201
$lesId = $lesRes.Body.id
$subLes = Invoke-Api POST "/api/v1/content/lessons/$lesId/submit-review" $ch (@{ rowVersion = $lesRes.Body.rowVersion } | ConvertTo-Json)
Assert-Status 'Fixture Content submit lesson review' $subLes.Status 200 $subLes.Raw
$appLes = Invoke-Api POST "/api/v1/content/lessons/$lesId/approve" $ah (@{ rowVersion = $subLes.Body.rowVersion } | ConvertTo-Json)
Assert-Status 'Fixture Content approve lesson (Admin independent reviewer)' $appLes.Status 200 $appLes.Raw
$pubLes = Invoke-Api POST "/api/v1/content/lessons/$lesId/publish" $ah (@{ rowVersion = $appLes.Body.rowVersion } | ConvertTo-Json)
Assert-Status 'Fixture Content publish lesson' $pubLes.Status 200 $pubLes.Raw

$asmtRes = Invoke-Api POST '/api/v1/content/assessments' $ch (@{ lessonId = $lesId; title = "De kiem tra Toan 12 G02 $sfx"; passingScore = 50; durationMinutes = 15 } | ConvertTo-Json)
Assert-Status 'Fixture Content create assessment' $asmtRes.Status 201
$asmtId = $asmtRes.Body.id

$qCreate = Invoke-Api POST '/api/v1/content/questions' $ch (@{
  subjectId = 'sub_math12'
  chapterId = $chapId
  lessonId = $lesId
  grade = '12'
  code = "Q_G02_$sfx"
  prompt = "Dao ham cua ham so y = x^2 ($sfx) la gi?"
  options = @('x', '2x', 'x^2', '2')
  correctAnswer = '2x'
  explanation = 'Ap dung quy tac (x^n)'' = n*x^(n-1).'
  topic = 'Dao ham'
  difficulty = 'medium'
  type = 'multiple-choice'
} | ConvertTo-Json -Depth 5)
Assert-Status 'Fixture Content create question' $qCreate.Status 201 $qCreate.Raw
$qId = $qCreate.Body.id
Assert-True 'Fixture Question ID is non-empty' (-not [string]::IsNullOrWhiteSpace($qId))

$qSub = Invoke-Api POST "/api/v1/content/questions/$qId/submit-review" $ch '{}'
Assert-Status 'Fixture Content submit question review' $qSub.Status 200 $qSub.Raw
$qApp = Invoke-Api POST "/api/v1/content/questions/$qId/approve" $ch2 '{}'
Assert-Status 'Fixture Content approve question (independent Content reviewer)' $qApp.Status 200 $qApp.Raw
$qPub = Invoke-Api POST "/api/v1/content/questions/$qId/publish" $ch2 '{}'
Assert-Status 'Fixture Content publish question' $qPub.Status 200 $qPub.Raw

$composeRes = Invoke-Api PUT "/api/v1/content/assessments/$asmtId/questions" $ch (@{
  items = @(@{ questionId = $qId; orderIndex = 1; points = 1 })
  rowVersion = $asmtRes.Body.rowVersion
} | ConvertTo-Json -Depth 5)
Assert-Status 'Fixture Content compose assessment question' $composeRes.Status 200 $composeRes.Raw

$rdRes = Invoke-Api GET "/api/v1/content/assessments/$asmtId/readiness" $ch
Assert-Status 'Fixture Content check assessment readiness' $rdRes.Status 200
if ($rdRes.Body.isReady -ne $true) { Write-Output "READINESS_RAW: $($rdRes.Raw)" }
Assert-True 'Fixture Assessment readiness isReady=true' ($rdRes.Body.isReady -eq $true)

$asmtDet = Invoke-Api GET "/api/v1/content/assessments/$asmtId" $ch
Assert-Status 'Fixture Content get assessment detail' $asmtDet.Status 200
Assert-True 'Fixture Assessment has >= 1 composed/linked question' ($asmtDet.Body.questionCount -ge 1 -and ($asmtDet.Body.composedQuestions.Count -ge 1 -or $asmtDet.Body.questions.Count -ge 1))

$pubAsmt = Invoke-Api PUT "/api/v1/content/assessments/$asmtId/status" $ch '{"status":"published"}'
Assert-Status 'Fixture Content publish assessment' $pubAsmt.Status 200

# Classroom & Assignment setup (for RM01 + RM02)
$clsRes = Invoke-Api POST '/api/v1/classrooms' $t1h (@{ name = "12A1 G02 RM $sfx"; grade = '12'; subject = 'Toan hoc' } | ConvertTo-Json)
Assert-Status 'Setup Teacher A create classroom' $clsRes.Status 201
$clsId = $clsRes.Body.id
Assert-Status 'Setup Enroll Learner A' (Invoke-Api POST "/api/v1/classrooms/$clsId/students" $t1h (@{ studentEmail = $env:G02_LEARNER1_EMAIL } | ConvertTo-Json)).Status 201

# RM01: Examination Lifecycle
$examRes = Invoke-Api POST '/api/v1/teacher/workspace/exams' $t1h (@{ classroomId = $clsId; sourceAssessmentId = $asmtId; title = "De kiem tra G02 RM $sfx"; durationMinutes = 15; shuffleQuestions = $false } | ConvertTo-Json)
Assert-Status 'RM01 Teacher A create exam' $examRes.Status 201
$examId = $examRes.Body.id
Assert-Status 'RM01 Teacher A publish exam' (Invoke-Api PATCH "/api/v1/teacher/workspace/exams/$examId/status" $t1h '{"status":"published"}').Status 200

$attRes = Invoke-Api POST '/api/v1/me/assessment-attempts' $l1h (@{ assessmentId = $asmtId; teacherExamId = $examId } | ConvertTo-Json)
Assert-Status 'RM01 Learner A start exam attempt' $attRes.Status 201
$attId = $attRes.Body.id
Assert-True 'RM01 Attempt ID is non-empty' (-not [string]::IsNullOrWhiteSpace($attId))

$finRes = Invoke-Api POST "/api/v1/me/assessment-attempts/$attId/finalize" $l1h (@{ answers = @{ $qId = @('2x') }; rowVersion = $attRes.Body.rowVersion } | ConvertTo-Json -Depth 4)
Assert-Status 'RM01 Learner A finalize exam attempt with real answer 2x' $finRes.Status 200 $finRes.Raw

$beforeExamRes = Invoke-Api GET '/api/v1/learner/classroom-exams' $l1h
Assert-Status 'RM01 Before publish: GET classroom-exams' $beforeExamRes.Status 200
$beforeExam = $beforeExamRes.Body | Where-Object { $_.id -eq $examId }
Assert-True 'RM01 Before publish: classroomExam publishResults is false' ($null -ne $beforeExam -and $beforeExam.publishResults -eq $false)

$beforeAttRes = Invoke-Api GET "/api/v1/me/assessment-attempts/$attId" $l1h
Assert-Status 'RM01 Before publish: GET assessment-attempt' $beforeAttRes.Status 200
$beforeAtt = $beforeAttRes.Body
Assert-True 'RM01 Before publish: completionStatus=completed' ($beforeAtt.completionStatus -eq 'completed')
Assert-True 'RM01 Before publish: successStatus=pending_release' ($beforeAtt.successStatus -eq 'pending_release')
Assert-True 'RM01 Before publish: scoreScaled and scoreRaw are null' ($null -eq $beforeAtt.scoreScaled -and $null -eq $beforeAtt.scoreRaw)
@{ examId = $examId; attemptId = $attId; classroomExam = $beforeExam; attempt = $beforeAtt } | ConvertTo-Json -Depth 6 | Set-Content -Path 'docs/reviews/global-integration/evidence/g02/g02_exam_before_publish.json' -Encoding UTF8

Assert-Status 'RM01 Teacher A publish exam results' (Invoke-Api PATCH "/api/v1/teacher/workspace/exams/$examId/status" $t1h '{"status":"published","publishResults":true}').Status 200

$afterExamRes = Invoke-Api GET '/api/v1/learner/classroom-exams' $l1h
Assert-Status 'RM01 After publish: GET classroom-exams' $afterExamRes.Status 200
$afterExam = $afterExamRes.Body | Where-Object { $_.id -eq $examId }
Assert-True 'RM01 After publish: classroomExam publishResults is true' ($null -ne $afterExam -and $afterExam.publishResults -eq $true)

$afterAttRes = Invoke-Api GET "/api/v1/me/assessment-attempts/$attId" $l1h
Assert-Status 'RM01 After publish: GET assessment-attempt' $afterAttRes.Status 200
$afterAtt = $afterAttRes.Body
Assert-True 'RM01 After publish: completionStatus=completed' ($afterAtt.completionStatus -eq 'completed')
Assert-True 'RM01 After publish: successStatus=passed' ($afterAtt.successStatus -eq 'passed')
Assert-True 'RM01 After publish: scoreRaw=1, scoreMax=1, scoreScaled=1' ($afterAtt.scoreRaw -eq 1 -and $afterAtt.scoreMax -eq 1 -and $afterAtt.scoreScaled -eq 1)
$ansObj = $afterAtt.responses.$qId
Assert-True 'RM01 After publish: response recorded 2x and isCorrect=true' ($null -ne $ansObj -and ($ansObj.selectedOptionIds -contains '2x') -and $ansObj.isCorrect -eq $true)
@{ examId = $examId; attemptId = $attId; classroomExam = $afterExam; attempt = $afterAtt } | ConvertTo-Json -Depth 6 | Set-Content -Path 'docs/reviews/global-integration/evidence/g02/g02_exam_after_publish.json' -Encoding UTF8

Assert-Status 'RM01 Teacher B IDOR GET exam results' (Invoke-Api GET "/api/v1/teacher/workspace/exams/$examId/results" $t2h).Status 403
$idorAtt = Invoke-Api GET "/api/v1/me/assessment-attempts/$attId" $l2h
Assert-True 'RM01 Learner B IDOR GET attempt (403 or 404)' ($idorAtt.Status -in @(403, 404))
Write-Output "[PASS] RM01 Learner B IDOR GET attempt -> HTTP $($idorAtt.Status)"

# RM02: Learning Analytics (Lesson Progress + Practice + Assignment + Exam + Classroom)
Assert-Status 'RM02 Update lesson progress' (Invoke-Api PUT "/api/v1/me/lesson-progress/$lesId" $l1h '{"overallProgress":100,"status":"completed"}').Status 200

$pracSess = Invoke-Api POST "/api/v1/practice/sessions/assessments/$asmtId" $l1h '{}'
Assert-Status 'RM02 Create practice session from assessment' $pracSess.Status 200
$sessId = $pracSess.Body.sessionId
Assert-True 'RM02 Practice sessionId non-empty' (-not [string]::IsNullOrWhiteSpace($sessId))
$pracSub = Invoke-Api POST "/api/v1/practice/sessions/$sessId/submit" $l1h (@{ answers = @{ $qId = '2x' }; sessionTimeMs = 1500 } | ConvertTo-Json -Depth 4)
Assert-Status 'RM02 Submit practice session' $pracSub.Status 200

$due = (Get-Date).AddDays(2).ToString('o')
$asgRes = Invoke-Api POST "/api/v1/classrooms/$clsId/assignments" $t1h (@{ title = "G02 RM Assignment $sfx"; description = 'Ham so'; dueDate = $due; maxScore = 10 } | ConvertTo-Json)
Assert-Status 'RM02 Teacher A create assignment' $asgRes.Status 201
$asgId = $asgRes.Body.id
$subRes = Invoke-Api POST "/api/v1/assignments/$asgId/submissions" $l1h '{"content":"G02 RM answer"}'
Assert-Status 'RM02 Learner A submit assignment' $subRes.Status 201
$subId = $subRes.Body.id
Assert-Status 'RM02 Teacher A grade assignment 9.5' (Invoke-Api POST "/api/v1/assignments/$asgId/submissions/$subId/grade" $t1h '{"score":9.5,"feedback":"Tot"}').Status 200

$stuStats = Invoke-Api GET '/api/v1/practice/dashboard-stats' $l1h
Assert-Status 'RM02 Student GET dashboard-stats' $stuStats.Status 200
$tchCls = Invoke-Api GET '/api/v1/teacher/classrooms' $t1h
Assert-Status 'RM02 Teacher GET classrooms' $tchCls.Status 200
$admDash = Invoke-Api GET '/api/v1/admin/dashboard?range=7d' $ah
Assert-Status 'RM02 Admin GET dashboard' $admDash.Status 200
$clsList = if ($tchCls.Body.items) { $tchCls.Body.items } else { $tchCls.Body }
$myCls = $clsList | Where-Object { $_.classroomId -eq $clsId -or $_.id -eq $clsId } | Select-Object -First 1
if ($null -eq $myCls) { Write-Output "TCH_CLS_RAW: $($tchCls.Raw)" }
Assert-True 'RM02 Teacher classroom reflects real studentCount >= 1 and mastery > 0' ($null -ne $myCls -and $myCls.studentCount -ge 1 -and $myCls.averageMasteryPercent -gt 0)
Assert-True 'RM02 Student dashboard-stats reflects real attempts/lessons' ($stuStats.Body.totalQuestionsAttempted -ge 1 -or $stuStats.Body.totalAttempts -ge 1 -or $stuStats.Body.completedLessons -ge 1 -or $stuStats.Body.totalSessions -ge 1)
@{
  lessonId = $lesId
  practiceSessionId = $sessId
  assignmentId = $asgId
  assignmentScore = 9.5
  examId = $examId
  attemptId = $attId
  studentDashboardStats = $stuStats.Body
  teacherClassrooms = $tchCls.Body
  adminDashboard = $admDash.Body
} | ConvertTo-Json -Depth 6 | Set-Content -Path 'docs/reviews/global-integration/evidence/g02/g02_analytics_summary.json' -Encoding UTF8

# RM03: Cross-role Support Lifecycle
$tktCreate = Invoke-Api POST '/api/v1/support/tickets' $l1h (@{ subject = "G02 Support $sfx"; category = 'OTHER'; message = 'Can ho tro bai tap Toan 12' } | ConvertTo-Json)
Assert-Status 'RM03 Learner A create support ticket' $tktCreate.Status 201
$tktId = $tktCreate.Body.id
Assert-True 'RM03 Ticket ID non-empty' (-not [string]::IsNullOrWhiteSpace($tktId))

$admTktGet = Invoke-Api GET "/api/v1/admin/support/tickets/$tktId" $ah
Assert-Status 'RM03 Admin read support ticket' $admTktGet.Status 200
Assert-True 'RM03 Admin ticket ID matches' ($admTktGet.Body.id -eq $tktId)

$admPatch = Invoke-Api PATCH "/api/v1/admin/support/tickets/$tktId" $ah '{"status":"IN_PROGRESS"}'
Assert-Status 'RM03 Admin update ticket status to IN_PROGRESS' $admPatch.Status 200 $admPatch.Raw

$admReplyText = "Admin da tiep nhan va xu ly $sfx."
$admReply = Invoke-Api POST "/api/v1/admin/support/tickets/$tktId/messages" $ah (@{ body = $admReplyText; nextStatus = 'WAITING_FOR_USER' } | ConvertTo-Json)
Assert-True 'RM03 Admin reply fails closed (503) when SMTP unconfigured or succeeds (200)' ($admReply.Status -in @(200, 503))
Write-Output "[PASS] RM03 Admin reply -> HTTP $($admReply.Status) (SMTP unconfigured fail-closed in Testing)"

$l1Follow = Invoke-Api POST "/api/v1/support/tickets/$tktId/messages" $l1h (@{ body = "Learner A follow-up $sfx" } | ConvertTo-Json)
Assert-Status 'RM03 Learner A post follow-up message' $l1Follow.Status 200 $l1Follow.Raw

$l1TktGet = Invoke-Api GET "/api/v1/support/tickets/$tktId" $l1h
Assert-Status 'RM03 Learner A read updated support ticket' $l1TktGet.Status 200 $l1TktGet.Raw
$hasFollow = (@($l1TktGet.Body.messages | Where-Object { $_.body -eq "Learner A follow-up $sfx" })).Count -ge 1
if (-not ($hasFollow -and $l1TktGet.Body.status -in @('IN_PROGRESS', 'WAITING_FOR_ADMIN', 'OPEN'))) { Write-Output "TKT_RAW: $($l1TktGet.Raw)" }
Assert-True 'RM03 Learner A sees persisted messages and valid status' ($hasFollow -and $l1TktGet.Body.status -in @('IN_PROGRESS', 'WAITING_FOR_ADMIN', 'OPEN'))

$l2TktIdor = Invoke-Api GET "/api/v1/support/tickets/$tktId" $l2h
Assert-True 'RM03 Learner B IDOR GET support ticket denied (403 or 404)' ($l2TktIdor.Status -in @(403, 404))
Write-Output "[PASS] RM03 Learner B IDOR GET support ticket -> HTTP $($l2TktIdor.Status)"

@{
  ticketId = $tktId
  status = $l1TktGet.Body.status
  adminReplyAttemptStatus = $admReply.Status
  adminReplyAttemptNote = 'HTTP 503 expected in Testing when SMTP is unconfigured (deferred to G03)'
  learnerFollowUpVerified = $hasFollow
  learnerBStatus = $l2TktIdor.Status
  ticketDetail = $l1TktGet.Body
} | ConvertTo-Json -Depth 6 | Set-Content -Path 'docs/reviews/global-integration/evidence/g02/g02_support_lifecycle.json' -Encoding UTF8

Write-Output 'ALL G02 REMEDIATION WORKFLOWS PASSED!'
