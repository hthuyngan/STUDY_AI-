import { chromium } from 'playwright'
import { spawn, type ChildProcess } from 'child_process'
import { createDisposableTestDatabase, killProcessTreeAndWait } from './utils/disposableDb'
import { assertSafeTestDatabase } from './utils/databaseSafetyGuard'

const backendUrl = 'http://127.0.0.1:8000'
const frontendUrl = 'http://localhost:4199'
const _disposableDb = process.env.ConnectionStrings__DefaultConnection
  ? null
  : await createDisposableTestDatabase('e2e_p05_question_assessment')
const connectionString =
  process.env.ConnectionStrings__DefaultConnection || _disposableDb!.connectionString
assertSafeTestDatabase(connectionString, 'P05 question mapping & assessment integrity Playwright')

async function waitFor(url: string, timeout = 90_000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    try {
      if ((await fetch(url)).status < 500) return
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`Timeout waiting for ${url}`)
}

async function api(path: string, token: string, body?: object, method?: string) {
  const response = await fetch(`${backendUrl}${path}`, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`)
  return response.json()
}

let backendProc: ChildProcess | null = null
let frontendProc: ChildProcess | null = null
let browser: Awaited<ReturnType<typeof chromium.launch>> | null = null
let exitCode = 0

try {
  backendProc = spawn(
    'dotnet',
    ['run', '--project', 'backend/src/StudyAI.Api', '--urls', backendUrl, '--no-build', '--no-launch-profile'],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        ASPNETCORE_ENVIRONMENT: 'Testing',
        ConnectionStrings__DefaultConnection: connectionString,
      },
      stdio: 'pipe',
      detached: process.platform !== 'win32',
    }
  )
  await waitFor(`${backendUrl}/health/db`)

  frontendProc = spawn(
    'bun',
    ['run', 'preview', '--', '--host', 'localhost', '--port', '4199', '--strictPort'],
    {
      cwd: `${process.cwd()}/frontend`,
      env: { ...process.env, VITE_BACKEND_URL: backendUrl },
      stdio: 'pipe',
      shell: process.platform === 'win32',
      detached: process.platform !== 'win32',
    }
  )
  await waitFor(frontendUrl)

  const login = async (email: string, password: string) => {
    const r = await fetch(`${backendUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    if (!r.ok) throw new Error(`Login failed: ${r.status}`)
    return (await r.json()).accessToken as string
  }

  const adminToken = await login('admin@studyai.internal', 'Admin@123456')
  const reviewerToken = await login('content@studyai.internal', 'Content@123456')
  const studentToken = await login('learner@studyai.internal', 'Learner@123456')
  const teacherToken = await login('content2@studyai.internal', 'Content2@123456')
  const key = Date.now().toString(36).toUpperCase()

  // Seed published curriculum -> edition -> chapter -> lesson + skill
  const grade = await api('/api/v1/content/catalog/grades', adminToken, { code: `GP5_${key}`, name: `Khối P05 ${key}` })
  const subj = await api('/api/v1/content/catalog/subjects', adminToken, { code: `SP5_${key}`, name: `Hóa P05 ${key}` })
  const curr = await api('/api/v1/content/catalog/curricula', adminToken, {
    code: `CP5_${key}`,
    gradeLevelId: grade.id,
    subjectId: subj.id,
    name: `CT Hóa ${key}`,
    framework: 'E2E',
  })
  await api(`/api/v1/content/catalog/curricula/${curr.id}/publish`, adminToken, { rowVersion: curr.rowVersion })
  const ed = await api('/api/v1/content/catalog/editions', adminToken, {
    code: `EP5_${key}`,
    curriculumId: curr.id,
    editionName: `Bản P05 ${key}`,
  })
  await api(`/api/v1/content/catalog/editions/${ed.id}/publish`, adminToken, { rowVersion: ed.rowVersion })
  const ch = await api('/api/v1/content/chapters', adminToken, { curriculumEditionId: ed.id, code: `CHP5_${key}`, title: `Chương P05 ${key}` })
  const chSub = await api(`/api/v1/content/chapters/${ch.id}/submit-review`, adminToken, { rowVersion: ch.rowVersion })
  const chApp = await api(`/api/v1/content/chapters/${ch.id}/approve`, reviewerToken, { rowVersion: chSub.rowVersion })
  await api(`/api/v1/content/chapters/${ch.id}/publish`, reviewerToken, { rowVersion: chApp.rowVersion })

  const les = await api('/api/v1/content/lessons', adminToken, {
    chapterId: ch.id,
    code: `LP5_${key}`,
    title: `Bài học P05 ${key}`,
    slug: `bai-p05-${key.toLowerCase()}`,
    introduction: 'Mở đầu P05.',
    definitions: [{ term: 'Khái niệm P05', content: 'Nội dung P05' }],
    sourceName: 'SGK Hóa',
    sourceLicense: 'Internal-Approved',
  })
  const lesSub = await api(`/api/v1/content/lessons/${les.id}/submit-review`, adminToken, { rowVersion: les.rowVersion })
  const lesApp = await api(`/api/v1/content/lessons/${les.id}/approve`, reviewerToken, { rowVersion: lesSub.rowVersion })
  await api(`/api/v1/content/lessons/${les.id}/publish`, reviewerToken, { rowVersion: lesApp.rowVersion })

  const skill = await api(`/api/v1/content/curricula/${curr.id}/skills`, adminToken, {
    code: `SKP5_${key}`,
    title: `Cân bằng phản ứng ${key}`,
    sourceName: 'SGK Hóa',
    sourceLicense: 'Internal-Approved',
  })

  // Fail-closed 401/404/409 API checks
  const unauthAttemptRes = await fetch(`${backendUrl}/api/v1/me/assessment-attempts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ assessmentId: 'asm_missing' }),
  })
  if (unauthAttemptRes.status !== 401) throw new Error(`Expected 401 unauthenticated, got ${unauthAttemptRes.status}`)

  const missingAssessRes = await fetch(`${backendUrl}/api/v1/me/assessment-attempts`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ assessmentId: `asm_missing_${key}` }),
  })
  if (missingAssessRes.status !== 404) throw new Error(`Expected 404 missing assessment, got ${missingAssessRes.status}`)

  browser = await chromium.launch({ headless: true })

  // 1. Content Author UI: Create question + map skill via UI + submit review
  const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const adminPage = await adminCtx.newPage()
  adminPage.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('favicon')) {
      console.error('ADMIN HTTP', r.status(), r.url())
    }
  })
  await adminPage.goto(`${frontendUrl}/login`, { waitUntil: 'domcontentloaded' })
  await adminPage.locator('input[type=email]').fill('admin@studyai.internal')
  await adminPage.locator('input[type=password]').fill('Admin@123456')
  await adminPage.locator('button[type=submit]').click()
  await adminPage.waitForURL((u) => u.pathname !== '/login' && u.pathname !== '/', { timeout: 15_000 })
  await adminPage.waitForTimeout(300)

  const qPromptText = `Nguyên tử khối của Oxi (P05 ${key})?`
  await adminPage.goto(`${frontendUrl}/content/questions`, { waitUntil: 'domcontentloaded' })
  await adminPage.getByRole('button', { name: /Soạn câu hỏi mới/i }).click()

  // Select Lesson -> auto-syncs Subject & loads skills from API
  const modal = adminPage.locator('.staff-modal')
  const lessonSelect = modal.getByLabel('Bài học liên kết')
  try {
    await lessonSelect.locator(`option[value="${les.id}"]`).waitFor({ state: 'attached', timeout: 10_000 })
  } catch (e) {
    console.error('DEBUG url:', adminPage.url(), 'modalCount:', await modal.count(), 'selectCount:', await lessonSelect.count())
    if ((await lessonSelect.count()) > 0) {
      console.error('DEBUG lessonSelect options:', await lessonSelect.innerHTML())
    }
    throw e
  }
  await lessonSelect.selectOption(les.id)
  await modal.getByText(new RegExp(`SKP5_${key}`)).waitFor({ timeout: 10_000 })
  await modal.getByText(new RegExp(`SKP5_${key}`)).click()

  await modal.locator('textarea').first().fill(qPromptText)
  await modal.locator('select').filter({ hasText: 'Bản nháp' }).selectOption('draft')
  const optInputs = modal.locator('input[placeholder^="phương án"]')
  await optInputs.nth(0).fill('12')
  await optInputs.nth(1).fill('14')
  await optInputs.nth(2).fill('16')
  await optInputs.nth(3).fill('32')
  await modal.locator('select').filter({ hasText: 'Chọn đáp án đúng' }).selectOption('16')
  await modal.getByRole('button', { name: 'Tạo câu hỏi' }).click()
  await adminPage.getByText(qPromptText).first().waitFor({ timeout: 15_000 })
  await adminPage.waitForTimeout(500)

  // Verify Edit modal calls PUT /skills & persists
  const qRow = adminPage.locator('tr', { hasText: qPromptText }).first()
  await qRow.scrollIntoViewIfNeeded()
  await qRow.locator('button[title="Thao tác khác"]').dispatchEvent('click')
  await adminPage.locator('button[title="Chỉnh sửa"]').dispatchEvent('click')
  const editModal = adminPage.locator('.staff-modal')
  await editModal.getByText(new RegExp(`SKP5_${key}`)).waitFor({ timeout: 10_000 })
  const skillUpdatePromise = adminPage.waitForResponse(
    (r) => r.url().includes('/api/v1/content/questions/') && r.url().endsWith('/skills') && r.request().method() === 'PUT'
  )
  await editModal.getByRole('button', { name: 'Lưu cập nhật' }).click()
  const skillUpdateResp = await skillUpdatePromise
  if (skillUpdateResp.status() !== 200) throw new Error(`Expected 200 on PUT /skills, got ${skillUpdateResp.status()}`)
  await adminPage.waitForTimeout(400)

  // Submit for review via UI kebab menu
  await qRow.scrollIntoViewIfNeeded()
  await qRow.locator('button[title="Thao tác khác"]').dispatchEvent('click')
  await adminPage.locator('button[title="Gửi kiểm duyệt"]').dispatchEvent('click')
  await adminPage.waitForTimeout(500)

  // 2. Reviewer UI: Approve & Publish question
  const revCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const revPage = await revCtx.newPage()
  await revPage.goto(`${frontendUrl}/login`, { waitUntil: 'domcontentloaded' })
  await revPage.locator('input[type=email]').fill('content@studyai.internal')
  await revPage.locator('input[type=password]').fill('Content@123456')
  await revPage.locator('button[type=submit]').click()
  await revPage.waitForURL((u) => u.pathname !== '/login' && u.pathname !== '/', { timeout: 15_000 })
  await revPage.goto(`${frontendUrl}/content/questions`, { waitUntil: 'domcontentloaded' })
  const revRow = revPage.locator('tr', { hasText: qPromptText }).first()
  await revRow.waitFor({ timeout: 15_000 })
  await revRow.scrollIntoViewIfNeeded()
  await revRow.locator('button[title="Thao tác khác"]').dispatchEvent('click')
  await revPage.locator('button[title="Phê duyệt"]').dispatchEvent('click')
  await revPage.waitForTimeout(500)
  await revRow.scrollIntoViewIfNeeded()
  await revRow.locator('button[title="Thao tác khác"]').dispatchEvent('click')
  await revPage.locator('button[title="Xuất bản"]').dispatchEvent('click')
  await revPage.waitForTimeout(500)
  await revCtx.close()

  // 3. Content Author UI: Create Assessment & Compose Question via UI + Publish
  const assess = await api('/api/v1/content/assessments', adminToken, {
    lessonId: les.id,
    title: `Kiểm tra P05 ${key}`,
    passScore: 60,
    durationMinutes: 10,
    status: 'draft',
  })

  // Empty assessment cannot start attempt (409)
  const emptyStartRes = await fetch(`${backendUrl}/api/v1/me/assessment-attempts`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ assessmentId: assess.id }),
  })
  if (emptyStartRes.status !== 409) throw new Error(`Expected 409 on draft/empty assessment, got ${emptyStartRes.status}`)

  await adminPage.goto(`${frontendUrl}/content/assessments`, { waitUntil: 'domcontentloaded' })
  const asmRow = adminPage.locator('tr', { hasText: `Bài học P05 ${key}` }).first()
  await asmRow.waitFor({ timeout: 15_000 })
  await asmRow.getByRole('button', { name: /Thao tác khác/i }).click()
  await adminPage.getByRole('menuitem', { name: /Chọn câu hỏi/i }).click()

  const composeDialog = adminPage.getByRole('dialog')
  await composeDialog.getByText(qPromptText).first().waitFor({ timeout: 15_000 })
  await composeDialog.getByRole('button', { name: '+ Thêm' }).first().click()
  const composePutPromise = adminPage.waitForResponse(
    (r) => r.url().includes(`/api/v1/content/assessments/${assess.id}/questions`) && r.request().method() === 'PUT'
  )
  await composeDialog.getByRole('button', { name: 'Lưu cấu hình câu hỏi' }).click()
  const composePutResp = await composePutPromise
  if (composePutResp.status() !== 200) throw new Error(`Expected 200 on PUT compose, got ${composePutResp.status()}`)

  // Reload /content/assessments and verify saved count = 1 câu
  await adminPage.reload({ waitUntil: 'domcontentloaded' })
  const asmRowReloaded = adminPage.locator('tr', { hasText: `Bài học P05 ${key}` }).first()
  await asmRowReloaded.getByText('1 câu').waitFor({ timeout: 15_000 })

  // Publish assessment via UI
  await asmRowReloaded.getByRole('button', { name: /Thao tác khác/i }).click()
  await adminPage.getByRole('menuitem', { name: new RegExp(`Xuất bản.*${key}`, 'i') }).click()
  await adminPage.waitForTimeout(500)

  // Mobile 390px overflow check on /content/questions
  await adminPage.setViewportSize({ width: 390, height: 844 })
  await adminPage.goto(`${frontendUrl}/content/questions`, { waitUntil: 'domcontentloaded' })
  await adminPage.getByText(qPromptText).first().waitFor({ timeout: 15_000 })
  const overflow = await adminPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
  if (overflow) throw new Error('Horizontal overflow at 390px on /content/questions')
  await adminCtx.close()

  // 4. Student UI: Open lesson, start attempt, answer, submit & finalize via UI, reload persistence
  const stuCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const stuPage = await stuCtx.newPage()
  await stuPage.goto(`${frontendUrl}/login`, { waitUntil: 'domcontentloaded' })
  await stuPage.locator('input[type=email]').fill('learner@studyai.internal')
  await stuPage.locator('input[type=password]').fill('Learner@123456')
  await stuPage.locator('button[type=submit]').click()
  await stuPage.waitForURL((u) => u.pathname !== '/login' && u.pathname !== '/', { timeout: 15_000 })

  // Zero answer-key leak check
  const learnerQsText = await (await fetch(`${backendUrl}/api/v1/curriculum/lessons/${les.id}/questions`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  })).text()
  if (/correctAnswer|explanation/i.test(learnerQsText)) throw new Error('Answer-key leaked in pre-submission endpoint')

  await stuPage.goto(`${frontendUrl}/subjects/edition/${ed.id}/lessons/${les.id}`, { waitUntil: 'domcontentloaded' })
  await stuPage.getByText(`Bài học P05 ${key}`).first().waitFor({ timeout: 15_000 })

  // Open assessment & start attempt (intercepting POST /assessment-attempts)
  const startAttemptPromise = stuPage.waitForResponse(
    (r) => r.url().includes('/api/v1/me/assessment-attempts') && r.request().method() === 'POST' && !r.url().includes('/finalize')
  )
  const startBtn = stuPage.getByRole('button', { name: /Làm bài|Bắt đầu làm bài/i }).first()
  await startBtn.click()
  const startResp = await startAttemptPromise
  if (startResp.status() !== 201) throw new Error(`Expected 201 on start attempt, got ${startResp.status()}`)
  const startedAtt = await startResp.json()

  // Two-user isolation: teacherToken cannot finalize student's attempt (403)
  const crossRes = await fetch(`${backendUrl}/api/v1/me/assessment-attempts/${startedAtt.id}/finalize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers: {} }),
  })
  if (crossRes.status !== 403) throw new Error(`Expected 403 cross-user finalize, got ${crossRes.status}`)

  // Select option '16' & submit via UI -> intercept POST .../finalize
  await stuPage.getByText('16', { exact: false }).first().click()
  const finalizePromise = stuPage.waitForResponse(
    (r) => r.url().includes(`/api/v1/me/assessment-attempts/${startedAtt.id}/finalize`) && r.request().method() === 'POST'
  )
  await stuPage.getByRole('button', { name: /Nộp bài/i }).first().click()
  await stuPage.getByRole('button', { name: /Xác nhận nộp bài/i }).click()
  const finResp = await finalizePromise
  if (finResp.status() !== 200) throw new Error(`Expected 200 on finalize, got ${finResp.status()}`)
  const finJson = await finResp.json()
  if (!finJson.isFinalized || finJson.scoreRaw !== 1) throw new Error('Server grading failed on UI finalize')

  // Reload lesson page & verify finalized attempt persists from SQL
  await stuPage.reload({ waitUntil: 'domcontentloaded' })
  await stuPage.getByText(/Xem kết quả|Đã hoàn thành/i).first().waitFor({ timeout: 15_000 })

  // Immutable finalized attempt -> 409
  const reFinRes = await fetch(`${backendUrl}/api/v1/me/assessment-attempts/${startedAtt.id}/finalize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers: {} }),
  })
  if (reFinRes.status !== 409) throw new Error(`Expected 409 immutable finalized attempt, got ${reFinRes.status}`)

  await stuCtx.close()
  console.log('P05_PLAYWRIGHT_PASS')
} catch (err) {
  console.error('P05_PLAYWRIGHT_FAIL', err)
  exitCode = 1
} finally {
  if (browser) await browser.close()
  const processes = [backendProc, frontendProc].filter((p): p is ChildProcess => p !== null)
  await Promise.allSettled(processes.map((p) => killProcessTreeAndWait(p)))
  if (_disposableDb) await _disposableDb.cleanup()
  process.exit(exitCode)
}
