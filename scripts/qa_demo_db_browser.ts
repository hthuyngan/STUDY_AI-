import { chromium } from 'playwright'
import fs from 'fs'
import path from 'path'

const BACKEND_URL = 'http://127.0.0.1:8012'
const FRONTEND_URL = 'http://127.0.0.1:5175'
const QA_DIR = path.join('docs', 'visual-qa', 'demo-db')

if (!fs.existsSync(QA_DIR)) {
  fs.mkdirSync(QA_DIR, { recursive: true })
}

async function loginApi(email: string, password: string): Promise<string> {
  const res = await fetch(`${BACKEND_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) throw new Error(`Login failed for ${email}: ${res.status}`)
  const data = (await res.json()) as { accessToken?: string; token?: string }
  return data.accessToken || data.token || ''
}

async function run() {
  const healthRes = await fetch(`${BACKEND_URL}/health`)
  const health = (await healthRes.json()) as { status: string; app?: string }
  if (health.status !== 'ok') {
    throw new Error(`Unexpected /health: ${JSON.stringify(health)}`)
  }
  console.log('Health verified:', health)

  const adminToken = await loginApi('admin@studyai.internal', 'Admin@123456')

  // Ensure teacher@studyai.internal exists
  const teacherEmail = 'teacher@studyai.internal'
  const teacherPwd = 'Teacher@123456'
  await fetch(`${BACKEND_URL}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: teacherEmail, password: teacherPwd, displayName: 'Giáo viên Toán 12', grade: '12' }),
  })
  const uRes = await fetch(`${BACKEND_URL}/api/v1/admin/users?search=${encodeURIComponent(teacherEmail)}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  const uData = (await uRes.json()) as { items?: Array<{ id: string; role: string; email: string }> }
  const tUser = uData.items?.find((u) => u.email.toLowerCase() === teacherEmail)
  if (tUser && tUser.role !== 'teacher') {
    await fetch(`${BACKEND_URL}/api/v1/admin/users/${tUser.id}/role`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ role: 'teacher' }),
    })
  }

  const learnerToken = await loginApi('learner@studyai.internal', 'Learner@123456')
  const teacherToken = await loginApi(teacherEmail, teacherPwd)

  // Seed a demo support ticket if none exist (verifying support_tickets table!)
  const tListRes = await fetch(`${BACKEND_URL}/api/v1/support/tickets`, {
    headers: { Authorization: `Bearer ${learnerToken}` },
  })
  if (!tListRes.ok) throw new Error(`GET /api/v1/support/tickets failed: ${tListRes.status}`)
  const tListText = await tListRes.text()
  if (!tListText.includes('Hỗ trợ Demo Toán 12')) {
    const tCreate = await fetch(`${BACKEND_URL}/api/v1/support/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${learnerToken}` },
      body: JSON.stringify({
        subject: 'Hỗ trợ Demo Toán 12',
        category: 'technical',
        priority: 'medium',
        message: 'Kiểm tra bảng support_tickets trên StudyAIDb_Demo.',
      }),
    })
    if (!tCreate.ok) throw new Error(`POST /api/v1/support/tickets failed: ${tCreate.status}`)
  }

  // Seed a demo classroom if teacher has none
  const cListRes = await fetch(`${BACKEND_URL}/api/v1/teacher/workspace/classes`, {
    headers: { Authorization: `Bearer ${teacherToken}` },
  })
  if (cListRes.ok) {
    const cList = (await cListRes.json()) as Array<{ id: string }>
    if (cList.length === 0) {
      await fetch(`${BACKEND_URL}/api/v1/teacher/workspace/classes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${teacherToken}` },
        body: JSON.stringify({ code: '12A1-DEMO', name: 'Lớp 12A1 — Toán 12 Demo', grade: '12' }),
      })
    }
  }

  const browser = await chromium.launch({
    headless: true,
    executablePath: fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
      ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
      : undefined,
  })

  const roles = [
    {
      role: 'Admin',
      email: 'admin@studyai.internal',
      pwd: 'Admin@123456',
      routes: ['/admin', '/admin/users', '/admin/tickets'],
    },
    {
      role: 'User',
      email: 'learner@studyai.internal',
      pwd: 'Learner@123456',
      routes: ['/dashboard', '/subjects/math', '/practice', '/exam-preparation', '/support'],
    },
    {
      role: 'Content',
      email: 'content@studyai.internal',
      pwd: 'Content@123456',
      routes: ['/content', '/content/lessons', '/content/questions'],
    },
    {
      role: 'Teacher',
      email: teacherEmail,
      pwd: teacherPwd,
      routes: ['/teacher', '/teacher/classes', '/teacher/grades'],
    },
  ]

  const results: Array<{ role: string; route: string; status: string; http500s: number; pageErrors: number }> = []
  for (const r of roles) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await ctx.addInitScript((apiUrl) => {
      localStorage.setItem('study_ai_api_base_url', apiUrl)
      ;(window as any).__STUDY_AI_API_BASE_URL__ = apiUrl
    }, BACKEND_URL)
    const page = await ctx.newPage()
    await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' })
    await page.fill('#login-email', r.email)
    await page.fill('#login-password', r.pwd)
    await page.click('button[type="submit"]')
    await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 15000 })
    await page.waitForTimeout(600)

    for (const route of r.routes) {
      let http500s = 0
      let pageErrors = 0
      const onRes = (res: any) => {
        if (res.status() >= 500) http500s++
      }
      const onErr = () => {
        pageErrors++
      }
      page.on('response', onRes)
      page.on('pageerror', onErr)
      await page.goto(`${FRONTEND_URL}${route}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(600)
      page.off('response', onRes)
      page.off('pageerror', onErr)
      const bodyLen = await page.evaluate(() => document.body.innerText.trim().length)
      results.push({
        role: r.role,
        route,
        status: http500s === 0 && pageErrors === 0 && bodyLen > 20 ? 'PASS' : 'FAIL',
        http500s,
        pageErrors,
      })
    }
    await ctx.close()
  }

  await browser.close()
  fs.writeFileSync(path.join(QA_DIR, 'demo_qa_report.json'), JSON.stringify(results, null, 2), 'utf-8')
  console.log(JSON.stringify({ total: results.length, passed: results.filter((x) => x.status === 'PASS').length, results }, null, 2))
  if (results.some((x) => x.status === 'FAIL')) process.exit(1)
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
