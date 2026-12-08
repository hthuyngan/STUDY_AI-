$ErrorActionPreference = 'Stop'

function Require-Env([string]$name) {
  $val = [Environment]::GetEnvironmentVariable($name)
  if ([string]::IsNullOrWhiteSpace($val)) { throw "FAIL CLOSED: Missing env '$name'." }
  return $val
}

$base = if ($env:API_BASE_URL) { $env:API_BASE_URL } else { 'http://127.0.0.1:8000' }
$l1Email = Require-Env 'TEST_LEARNER_EMAIL'
$l1Pass  = Require-Env 'TEST_LEARNER_PASSWORD'
$l2Email = Require-Env 'TEST_LEARNER2_EMAIL'
$l2Pass  = Require-Env 'TEST_LEARNER2_PASSWORD'

function Invoke-Api([string]$Method, [string]$Path, [hashtable]$Headers = @{}, [string]$Body = $null) {
  try {
    $params = @{ Method = $Method; Uri = "$base$Path"; Headers = $Headers; UseBasicParsing = $true; SkipHttpErrorCheck = $true; ErrorAction = 'Stop' }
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

$l1 = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $l1Email; password = $l1Pass } | ConvertTo-Json)).Body
$l2 = (Invoke-Api POST '/api/v1/auth/login' @{} (@{ email = $l2Email; password = $l2Pass } | ConvertTo-Json)).Body
$l1h = @{ Authorization = "Bearer $($l1.accessToken)" }
$l2h = @{ Authorization = "Bearer $($l2.accessToken)" }

# 1. Bookmark persistence (toggle on -> verify present)
$secId = "sec-persist-$(Get-Random)"
$bmOn = Invoke-Api POST '/api/v1/me/bookmarks' $l1h (@{ lessonId = 'les-math12-sv'; sectionId = $secId; sectionTitle = 'Persist Check'; subjectId = 'sub_math12' } | ConvertTo-Json)
if ($bmOn.Status -ne 200) { throw "Bookmark toggle on failed: $($bmOn.Status)" }
$bmList1 = (Invoke-Api GET '/api/v1/me/bookmarks?lessonId=les-math12-sv' $l1h).Body
$hasSec = @($bmList1 | Where-Object { $_.sectionId -eq $secId }).Count -ge 1
if (-not $hasSec) { throw "Bookmark persistence check failed after add" }
Write-Output "[PASS] TASK03-Bookmark persistence verified (added & read back)"

# 2. Profile update & persistence
$upd = Invoke-Api PUT '/api/v1/auth/me' $l1h '{"displayName":"QA Learner A Updated"}'
if ($upd.Status -ne 200) { throw "Profile update failed: $($upd.Status) $($upd.Raw)" }
$me = (Invoke-Api GET '/api/v1/auth/me' $l1h).Body
if ($me.displayName -ne 'QA Learner A Updated') { throw "Profile persistence mismatch: $($me.displayName)" }
Write-Output "[PASS] TASK03-Profile update & persistence verified (displayName=$($me.displayName))"

# 3. Wallet & Subscription plans + Payment Order + Idempotency
$plans = Invoke-Api GET '/api/v1/subscriptions/plans' $l1h
if ($plans.Status -ne 200) { throw "Get plans failed: $($plans.Status)" }
$topupKey = [guid]::NewGuid().ToString('N')
$poHeaders = @{ Authorization = $l1h.Authorization; 'Idempotency-Key' = $topupKey }
$poBody = (@{ purpose = 'wallet_topup'; amountVnd = 50000 } | ConvertTo-Json -Compress)
$po1 = Invoke-Api POST '/api/v1/payments/orders' $poHeaders $poBody
$po2 = Invoke-Api POST '/api/v1/payments/orders' $poHeaders $poBody
if ($po1.Status -ne 200) { throw "Wallet top-up order creation failed: HTTP $($po1.Status) $($po1.Raw)" }
if ($po2.Status -ne 200) { throw "Wallet top-up idempotency replay failed: HTTP $($po2.Status) $($po2.Raw)" }
if ($po1.Body.id -ne $po2.Body.id) { throw "Wallet top-up idempotency returned different orders: $($po1.Body.id) / $($po2.Body.id)" }
Write-Output "[PASS] TASK03-Wallet plans=$($plans.Body.Count), topup1=$($po1.Status), topup2_idem=$($po2.Status), sameOrder=$($po1.Body.id -eq $po2.Body.id)"

# 4. AI Conversation Ownership & Entitlement
$convs = Invoke-Api GET '/api/v1/ai/conversations' $l1h
if ($convs.Status -ne 200) { throw "AI conversations list failed: $($convs.Status)" }
$aiChat = Invoke-Api POST '/api/v1/ai/conversations' $l1h '{"title":"Test AI","subjectId":"sub_math12"}'
Write-Output "[PASS] TASK03-AI conversations list=$($convs.Status), create=$($aiChat.Status)"
if ($aiChat.Status -notin @(200, 201) -or -not $aiChat.Body.id) { throw "AI conversation create failed: HTTP $($aiChat.Status) $($aiChat.Raw)" }
$idorAi = Invoke-Api GET "/api/v1/ai/conversations/$($aiChat.Body.id)" $l2h
if ($idorAi.Status -notin @(403, 404)) { throw "AI conversation IDOR failed: HTTP $($idorAi.Status) $($idorAi.Raw)" }
Write-Output "[PASS] TASK03-AI conversation IDOR Learner B -> HTTP $($idorAi.Status) (expected ownership denial)"

@{
  bookmarkAdded = $hasSec
  profileDisplayName = $me.displayName
  walletTopupStatus = @($po1.Status, $po2.Status)
  walletTopupOrderId = $po1.Body.id
  walletTopupIdempotent = ($po1.Body.id -eq $po2.Body.id)
  aiConversationsStatus = $convs.Status
  aiConversationCreated = $aiChat.Body.id
  aiOwnershipDeniedStatus = $idorAi.Status
} | ConvertTo-Json -Depth 4 | Set-Content -Path 'docs/reviews/student-v2/evidence/task03_open_workflows.json' -Encoding UTF8
