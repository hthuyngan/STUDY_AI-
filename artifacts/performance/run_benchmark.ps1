param(
    [string]$BaseUrl = "http://127.0.0.1:5299",
    [string]$DbName = "",
    [int]$Samples = 30
)

$ErrorActionPreference = "Stop"
if (-not $DbName -or $DbName -notlike "StudyAIDb_Clean_*") {
    throw "DbName must be an isolated StudyAIDb_Clean_{GUID} database."
}

$outDir = Join-Path $PSScriptRoot "."
$pwd = "BenchPass123!@#"
$accounts = @(
    @{ Email = "bench_learner@studyai.local"; Role = "learner"; Name = "Bench Learner" },
    @{ Email = "bench_content@studyai.local"; Role = "content"; Name = "Bench Content" },
    @{ Email = "bench_teacher@studyai.local"; Role = "teacher"; Name = "Bench Teacher" },
    @{ Email = "bench_admin@studyai.local";   Role = "admin";   Name = "Bench Admin" }
)

function Invoke-ApiJson {
    param([string]$Method, [string]$Url, [object]$Body = $null, [string]$Token = "")
    $headers = @{}
    if ($Token) { $headers["Authorization"] = "Bearer $Token" }
    $params = @{ Method = $Method; Uri = $Url; Headers = $headers; TimeoutSec = 30 }
    if ($Body -ne $null) {
        $params["ContentType"] = "application/json"
        $params["Body"] = ($Body | ConvertTo-Json -Depth 10)
    }
    return Invoke-RestMethod @params
}

foreach ($acc in $accounts) {
    try {
        $null = Invoke-ApiJson -Method POST -Url "$BaseUrl/api/v1/auth/register" -Body @{
            email = $acc.Email; password = $pwd; displayName = $acc.Name
        }
    } catch { }
}

$roleSql = "UPDATE dbo.users SET Role = 'learner', Status = 'active' WHERE Email = 'bench_learner@studyai.local'; UPDATE dbo.users SET Role = 'content', Status = 'active' WHERE Email = 'bench_content@studyai.local'; UPDATE dbo.users SET Role = 'teacher', Status = 'active' WHERE Email = 'bench_teacher@studyai.local'; UPDATE dbo.users SET Role = 'admin', Status = 'active' WHERE Email = 'bench_admin@studyai.local';"
sqlcmd -I -S ".\SQLEXPRESS01" -E -d $DbName -Q $roleSql | Out-Null

$tokens = @{}
foreach ($acc in $accounts) {
    $tokens[$acc.Role] = (Invoke-ApiJson -Method POST -Url "$BaseUrl/api/v1/auth/login" -Body @{ email = $acc.Email; password = $pwd }).accessToken
}

# Dataset & SQL Server metadata (no secrets)
$metaRaw = sqlcmd -I -S ".\SQLEXPRESS01" -E -d $DbName -h -1 -W -Q "SET NOCOUNT ON; SELECT (SELECT COUNT(*) FROM dbo.content_questions WHERE IsDeleted=0) AS QActive, (SELECT COUNT(*) FROM dbo.content_questions WHERE IsDeleted=1) AS QDeleted, (SELECT COUNT(*) FROM dbo.content_assessments) AS Assessments, (SELECT COUNT(*) FROM dbo.assignments) AS Assignments, (SELECT COUNT(*) FROM dbo.teacher_exams) AS TeacherExams, @@VERSION AS SqlVer;"
$gitHead = (git rev-parse HEAD).Trim()
$gitBranch = (git branch --show-current).Trim()

$metadata = [PSCustomObject]@{
    timestamp = (Get-Date).ToString("o")
    branch = $gitBranch
    commit = $gitHead
    buildConfig = "Release"
    samples = $Samples
    isolatedDb = $DbName
    countsRaw = ($metaRaw -join " | ")
}
$metadata | ConvertTo-Json -Depth 4 | Set-Content -Path (Join-Path $outDir "benchmark_metadata.json") -Encoding UTF8

# SQL Stats Parity check (FIX06)
$sqlStatsRow = sqlcmd -I -S ".\SQLEXPRESS01" -E -d $DbName -h -1 -W -s "," -Q "SET NOCOUNT ON; SELECT COUNT(CASE WHEN IsDeleted=0 THEN 1 END), COUNT(CASE WHEN IsDeleted=1 THEN 1 END), COUNT(CASE WHEN IsDeleted=0 AND Status='draft' THEN 1 END), COUNT(CASE WHEN IsDeleted=0 AND Status='in-review' THEN 1 END), COUNT(CASE WHEN IsDeleted=0 AND Status='approved' THEN 1 END), COUNT(CASE WHEN IsDeleted=0 AND Status='published' THEN 1 END), COUNT(CASE WHEN IsDeleted=0 AND Status='rejected' THEN 1 END) FROM dbo.content_questions;"
$parts = ($sqlStatsRow | Where-Object { $_ -match "," } | Select-Object -First 1).Split(",")
$cStats = Invoke-ApiJson -Method GET -Url "$BaseUrl/api/v1/content/questions/statistics" -Token $tokens["content"]
$sStats = Invoke-ApiJson -Method GET -Url "$BaseUrl/api/v1/curriculum/question-bank/statistics" -Token $tokens["learner"]

$parity = [PSCustomObject]@{
    sqlDirect = @{
        totalQuestions = [int]$parts[0]
        deletedCount   = [int]$parts[1]
        draftCount     = [int]$parts[2]
        inReviewCount  = [int]$parts[3]
        approvedCount  = [int]$parts[4]
        publishedCount = [int]$parts[5]
        rejectedCount  = [int]$parts[6]
        studentTotal   = ([int]$parts[4] + [int]$parts[5])
    }
    contentStatsApi = @{
        totalQuestions = $cStats.totalQuestions
        deletedCount   = $cStats.deletedCount
        draftCount     = $cStats.draftCount
        inReviewCount  = $cStats.inReviewCount
        approvedCount  = $cStats.approvedCount
        publishedCount = $cStats.publishedCount
        rejectedCount  = $cStats.rejectedCount
    }
    studentStatsApi = @{
        total            = $sStats.total
        needsReviewCount = $sStats.needsReviewCount
        draftCount       = $sStats.draftCount
        rejectedCount    = $sStats.rejectedCount
    }
    contentMatchesSql = (
        $cStats.totalQuestions -eq [int]$parts[0] -and
        $cStats.deletedCount -eq [int]$parts[1] -and
        $cStats.draftCount -eq [int]$parts[2] -and
        $cStats.inReviewCount -eq [int]$parts[3] -and
        $cStats.approvedCount -eq [int]$parts[4] -and
        $cStats.publishedCount -eq [int]$parts[5] -and
        $cStats.rejectedCount -eq [int]$parts[6]
    )
    studentMatchesSql = (
        $sStats.total -eq ([int]$parts[4] + [int]$parts[5]) -and
        $sStats.needsReviewCount -eq [int]$parts[3] -and
        $sStats.draftCount -eq [int]$parts[2] -and
        $sStats.rejectedCount -eq [int]$parts[6]
    )
}
$parity | ConvertTo-Json -Depth 5 | Set-Content -Path (Join-Path $outDir "sql_stats_parity.json") -Encoding UTF8

# Sequential 30-sample benchmark using HttpClient (clean reuse, no PowerShell WebRequest overhead)
Add-Type -AssemblyName System.Net.Http
$httpClient = New-Object System.Net.Http.HttpClient
$httpClient.Timeout = [TimeSpan]::FromSeconds(30)

$endpoints = @(
    @{ Name = "Content.Assessments.LessonPaged";   Role = "content"; Path = "/api/v1/content/assessments?assessmentPurpose=lesson_assessment&page=1&pageSize=20" },
    @{ Name = "Content.Assessments.TemplatePaged"; Role = "content"; Path = "/api/v1/content/assessments?assessmentPurpose=exam_template&page=1&pageSize=20" },
    @{ Name = "Content.Questions.List";            Role = "content"; Path = "/api/v1/content/questions?page=1&pageSize=20" },
    @{ Name = "Content.Questions.Stats";           Role = "content"; Path = "/api/v1/content/questions/statistics" },
    @{ Name = "Teacher.AssessmentSources";         Role = "teacher"; Path = "/api/v1/teacher/workspace/assessment-sources" },
    @{ Name = "Teacher.Assignments.Paged";         Role = "admin";   Path = "/api/v1/assignments?page=1&pageSize=20&status=non-archived" },
    @{ Name = "Teacher.Assignments.Unpaged";       Role = "admin";   Path = "/api/v1/assignments" },
    @{ Name = "Teacher.Exams.Paged";               Role = "admin";   Path = "/api/v1/teacher/workspace/exams?page=1&pageSize=20" },
    @{ Name = "Teacher.Exams.Unpaged";             Role = "admin";   Path = "/api/v1/teacher/workspace/exams" },
    @{ Name = "Student.Assignments.Paged";         Role = "learner"; Path = "/api/v1/assignments?page=1&pageSize=20" },
    @{ Name = "Student.QuestionBank.List";         Role = "learner"; Path = "/api/v1/curriculum/question-bank?page=1&pageSize=20" },
    @{ Name = "Student.QuestionBank.Stats";        Role = "learner"; Path = "/api/v1/curriculum/question-bank/statistics" },
    @{ Name = "Student.SubjectDetail";             Role = "learner"; Path = "/api/v1/curriculum/subjects/sub_math12" },
    @{ Name = "Admin.Dashboard";                   Role = "admin";   Path = "/api/v1/admin/dashboard" },
    @{ Name = "Admin.Users";                       Role = "admin";   Path = "/api/v1/admin/users" }
)

$results = @()
foreach ($ep in $endpoints) {
    $token = $tokens[$ep.Role]
    $uri = "$BaseUrl$($ep.Path)"

    # Warmup
    $reqW = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Get, $uri)
    $reqW.Headers.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", $token)
    $respW = $httpClient.SendAsync($reqW).GetAwaiter().GetResult()
    $bodyW = $respW.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    $status = [int]$respW.StatusCode
    $bytes = [System.Text.Encoding]::UTF8.GetByteCount($bodyW)

    $itemCount = 0
    try {
        $parsed = $bodyW | ConvertFrom-Json
        if ($parsed -is [System.Array]) { $itemCount = $parsed.Count }
        elseif ($parsed.items) { $itemCount = $parsed.items.Count }
        elseif ($parsed.chapters) { $itemCount = $parsed.chapters.Count }
        else { $itemCount = 1 }
    } catch { $itemCount = -1 }

    $times = New-Object System.Collections.Generic.List[double]
    $sw = [System.Diagnostics.Stopwatch]::new()
    $allOk = ($status -eq 200)
    for ($i = 0; $i -lt $Samples; $i++) {
        $req = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Get, $uri)
        $req.Headers.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", $token)
        $sw.Restart()
        $r = $httpClient.SendAsync($req).GetAwaiter().GetResult()
        $null = $r.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult()
        $sw.Stop()
        if ([int]$r.StatusCode -ne 200) { $allOk = $false }
        $times.Add($sw.Elapsed.TotalMilliseconds)
    }

    $sorted = $times | Sort-Object
    $p50 = [math]::Round($sorted[[math]::Floor($Samples * 0.50)], 2)
    $p95 = [math]::Round($sorted[[math]::Min($Samples - 1, [math]::Floor($Samples * 0.95))], 2)
    $max = [math]::Round($sorted[$Samples - 1], 2)
    $avg = [math]::Round(($times | Measure-Object -Average).Average, 2)

    $results += [PSCustomObject]@{
        Endpoint = $ep.Name
        Status = $status
        All200 = $allOk
        Samples = $Samples
        P50_ms = $p50
        P95_ms = $p95
        Max_ms = $max
        Avg_ms = $avg
        Bytes = $bytes
        ItemCount = $itemCount
    }
}

$results | Format-Table -AutoSize
$results | ConvertTo-Json -Depth 4 | Set-Content -Path (Join-Path $outDir "benchmark_after.json") -Encoding UTF8

# Concurrency test (5 and 10 concurrent requests)
$concTargets = @(
    @{ Name = "Content.Assessments.LessonPaged"; Role = "content"; Path = "/api/v1/content/assessments?assessmentPurpose=lesson_assessment&page=1&pageSize=20" },
    @{ Name = "Content.Questions.Stats";         Role = "content"; Path = "/api/v1/content/questions/statistics" },
    @{ Name = "Teacher.Assignments.Paged";       Role = "admin";   Path = "/api/v1/assignments?page=1&pageSize=20&status=non-archived" },
    @{ Name = "Student.SubjectDetail";           Role = "learner"; Path = "/api/v1/curriculum/subjects/sub_math12" }
)

$concResults = @()
foreach ($cLevel in @(5, 10)) {
    foreach ($ep in $concTargets) {
        $token = $tokens[$ep.Role]
        $uri = "$BaseUrl$($ep.Path)"
        $tasks = @()
        $swAll = [System.Diagnostics.Stopwatch]::StartNew()
        for ($k = 0; $k -lt $cLevel; $k++) {
            $req = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Get, $uri)
            $req.Headers.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", $token)
            $tasks += $httpClient.SendAsync($req)
        }
        [System.Threading.Tasks.Task]::WaitAll($tasks)
        $swAll.Stop()
        $okCount = ($tasks | Where-Object { [int]$_.Result.StatusCode -eq 200 }).Count
        $concResults += [PSCustomObject]@{
            Concurrency = $cLevel
            Endpoint = $ep.Name
            Succeeded = "$okCount/$cLevel"
            WallTime_ms = [math]::Round($swAll.Elapsed.TotalMilliseconds, 2)
        }
    }
}
$concResults | Format-Table -AutoSize
$concResults | ConvertTo-Json -Depth 4 | Set-Content -Path (Join-Path $outDir "benchmark_concurrent.json") -Encoding UTF8
$httpClient.Dispose()
