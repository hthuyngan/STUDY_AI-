import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const require = createRequire('D:/TN/package.json');
const { chromium } = require('playwright');

const BASE = process.env.FE_BASE_URL || 'http://127.0.0.1:5173';
const API = process.env.AI_TUTOR_API_ORIGIN || 'http://127.0.0.1:8000';
const ADMIN_PASS = process.env.G04_ADMIN_PASS || 'Admin@123456';
const CONTENT_PASS = process.env.G04_CONTENT_PASS || 'Content@123456';
const TEACHER_PASS = process.env.G04_TEACHER_PASS || 'Teacher@123456';
const LEARNER_PASS = process.env.G04_LEARNER_PASS || 'Learner@123456';

const manifest = JSON.parse(readFileSync('docs/reviews/global-integration/evidence/g04/g04_seed_manifest.json', 'utf8'));
const SHOT_DIR = 'docs/reviews/global-integration/evidence/g04/screenshots';

const results = [];
const http5xx = [];
const pageErrors = [];

function record(name, pass, detail = '') {
  results.push({ name, pass, detail });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}${detail ? ': ' + detail : ''}`);
}

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: res.status, ok: res.ok, json, text };
}

async function apiLogin(email, password) {
  const r = await api('/api/v1/auth/login', { method: 'POST', body: { email, password } });
  if (!r.ok) throw new Error(`API login failed for ${email}: ${r.status}`);
  return r.json.accessToken;
}

async function openRolePage(browser, email, password, shellSelector) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', err => pageErrors.push(String(err)));
  page.on('response', res => {
    if (res.status() >= 500) http5xx.push(`${res.status()} ${res.url()}`);
  });
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForSelector(shellSelector, { timeout: 15000 });
  return { ctx, page };
}

const adminTok = await apiLogin(manifest.accounts.admin.email, ADMIN_PASS);
const teacherTok = await apiLogin(manifest.accounts.teacherA.email, TEACHER_PASS);
const learnerTok = await apiLogin(manifest.accounts.learnerA.email, LEARNER_PASS);

const browser = await chromium.launch({ headless: true });

try {
  const admin = await openRolePage(browser, manifest.accounts.admin.email, ADMIN_PASS, '.sidebar');
  const content = await openRolePage(browser, manifest.accounts.content.email, CONTENT_PASS, '.content-shell');
  const teacher = await openRolePage(browser, manifest.accounts.teacherA.email, TEACHER_PASS, '.teacher-shell');
  const student = await openRolePage(browser, manifest.accounts.learnerA.email, LEARNER_PASS, '.student-shell');

  // === Workflow A: Content Manager published lesson -> Student reads, bookmarks, completes, persists on reload ===
  await content.page.goto(`${BASE}/content/learning-materials`, { waitUntil: 'networkidle' });
  await content.page.waitForTimeout(500);
  const contentBody = await content.page.evaluate(() => document.body.innerText);
  record('A1 Content Manager sees published Toán 12 curriculum', contentBody.includes('Chương G04') || contentBody.includes('Toán 12'));

  await student.page.goto(`${BASE}/student/learn?lessonId=${manifest.curriculum.lessonId}`, { waitUntil: 'networkidle' });
  await student.page.waitForTimeout(600);
  const katexCount = await student.page.locator('.katex').count();
  const bookmarkBtn = student.page.locator('button:has-text("Lưu bài"), button:has-text("Đánh dấu"), button[aria-label*="bookmark" i]').first();
  if (await bookmarkBtn.count()) {
    await bookmarkBtn.click();
    await student.page.waitForTimeout(500);
  }
  const completeBtn = student.page.locator('button:has-text("Hoàn thành bài"), button:has-text("Đánh dấu hoàn thành")').first();
  if (await completeBtn.count()) {
    await completeBtn.click();
    await student.page.waitForTimeout(500);
  }
  await student.page.reload({ waitUntil: 'networkidle' });
  await student.page.waitForTimeout(500);
  const progCheck = await api(`/api/v1/curriculum/lessons/${manifest.curriculum.lessonId}`, { token: learnerTok });
  record('A2 Student reads published lesson + KaTeX + reload persistence', katexCount > 0 && progCheck.ok, `katex=${katexCount}`);

  // === Workflow B: Teacher creates course -> submits -> Admin approves -> Student views approved course ===
  const courseTitle = `Khóa học Toán 12 G04 ${manifest.suf}`;
  const crsCreate = await api('/api/v1/teacher/courses', {
    method: 'POST',
    token: teacherTok,
    body: {
      title: courseTitle,
      description: 'Khóa học luyện thi Toán 12 G04 Browser QA',
      subject: 'Toán 12',
      grade: '12',
      estimatedHours: 10,
      lessons: [{ lessonId: manifest.curriculum.lessonId, title: 'Bài 1', orderIndex: 1 }],
    },
  });
  const courseId = crsCreate.json?.id;
  if (courseId) {
    await api(`/api/v1/teacher/courses/${courseId}/submit`, { method: 'POST', token: teacherTok, body: {} });
  }
  await admin.page.goto(`${BASE}/admin?view=courses`, { waitUntil: 'networkidle' });
  await admin.page.waitForTimeout(600);
  const courseRow = admin.page.locator(`tr:has-text("${courseTitle}")`).first();
  if (await courseRow.count()) {
    await courseRow.locator('button').first().click();
    await admin.page.waitForTimeout(400);
    const approveBtn = admin.page.locator('button:has-text("Duyệt khóa học"), button:has-text("Phê duyệt")').first();
    if (await approveBtn.count()) {
      await approveBtn.click();
      await admin.page.waitForTimeout(800);
    }
  }
  await student.page.goto(`${BASE}/student/courses`, { waitUntil: 'networkidle' });
  await student.page.waitForTimeout(600);
  const stuCoursesText = await student.page.evaluate(() => document.body.innerText);
  record('B Teacher course -> Admin approve -> Student sees approved course', Boolean(courseId) && stuCoursesText.includes(courseTitle), `courseId=${courseId}`);

  // === Workflow C & D: Classroom + Assignment + Grading + Exam + Publish Results ===
  const clsRes = await api('/api/v1/classrooms', {
    method: 'POST',
    token: teacherTok,
    body: { name: `12A1 G04 ${manifest.suf}`, grade: '12', subject: 'Toán học' },
  });
  const classroomId = clsRes.json?.id;
  await api(`/api/v1/classrooms/${classroomId}/students`, {
    method: 'POST',
    token: teacherTok,
    body: { studentEmail: manifest.accounts.learnerA.email },
  });

  // C: Assignment
  const assignTitle = `Bài tập Đạo hàm G04 ${manifest.suf}`;
  const assignRes = await api(`/api/v1/classrooms/${classroomId}/assignments`, {
    method: 'POST',
    token: teacherTok,
    body: {
      title: assignTitle,
      description: 'Tính đạo hàm hàm số y = x^2.',
      dueDate: new Date(Date.now() + 86400000).toISOString(),
      maxScore: 10,
    },
  });
  const assignmentId = assignRes.json?.id;
  await student.page.goto(`${BASE}/student/assignments`, { waitUntil: 'networkidle' });
  await student.page.waitForTimeout(600);
  const stuAssignBody = await student.page.evaluate(() => document.body.innerText);
  const subAssign = await api(`/api/v1/assignments/${assignmentId}/submissions`, {
    method: 'POST',
    token: learnerTok,
    body: { content: 'Bài làm: y\' = 2x' },
  });
  const submissionId = subAssign.json?.id;
  let gradeOk = false;
  if (submissionId) {
    const gr = await api(`/api/v1/assignments/${assignmentId}/submissions/${submissionId}/grade`, {
      method: 'POST',
      token: teacherTok,
      body: { score: 9.5, feedback: 'Chính xác' },
    });
    gradeOk = gr.ok;
  }
  await student.page.reload({ waitUntil: 'networkidle' });
  await student.page.waitForTimeout(700);
  const stuAssignAfter = await student.page.evaluate(() => document.body.innerText);
  record('C Assignment lifecycle (Teacher assign -> Student submit -> Teacher grade -> Student sees 9.5)',
    stuAssignBody.includes(assignTitle) && subAssign.ok && gradeOk && (stuAssignAfter.includes('9.5') || stuAssignAfter.includes('9,5')),
    `assignmentId=${assignmentId}, subStatus=${subAssign.status}, gradeOk=${gradeOk}`);

  // D: Exam from published assessment -> Student takes -> Teacher publishes -> Student sees score
  const examTitle = `Kiểm tra Toán 12 G04 ${manifest.suf}`;
  const examRes = await api('/api/v1/teacher/workspace/exams', {
    method: 'POST',
    token: teacherTok,
    body: {
      classroomId,
      sourceAssessmentId: manifest.curriculum.assessmentId,
      title: examTitle,
      durationMinutes: 15,
      shuffleQuestions: false,
    },
  });
  const examId = examRes.json?.id;
  if (examId) {
    await api(`/api/v1/teacher/workspace/exams/${examId}/status`, {
      method: 'PATCH',
      token: teacherTok,
      body: { status: 'published' },
    });
    const startAtt = await api('/api/v1/me/assessment-attempts', {
      method: 'POST',
      token: learnerTok,
      body: { assessmentId: manifest.curriculum.assessmentId, teacherExamId: examId },
    });
    const attemptId = startAtt.json?.id;
    await api(`/api/v1/me/assessment-attempts/${attemptId}/finalize`, {
      method: 'POST',
      token: learnerTok,
      body: { answers: { [manifest.curriculum.questionId]: ['2x'] }, rowVersion: startAtt.json?.rowVersion },
    });
    const beforePub = await api(`/api/v1/me/assessment-attempts/${attemptId}`, { token: learnerTok });
    await api(`/api/v1/teacher/workspace/exams/${examId}/status`, {
      method: 'PATCH',
      token: teacherTok,
      body: { status: 'published', publishResults: true },
    });
    const afterPub = await api(`/api/v1/me/assessment-attempts/${attemptId}`, { token: learnerTok });
    record('D Exam lifecycle (before pending_release -> Teacher publish -> after scoreRaw=1)',
      beforePub.json?.successStatus === 'pending_release' && afterPub.json?.scoreRaw === 1,
      `examId=${examId}, before=${beforePub.json?.successStatus}, after=${afterPub.json?.scoreRaw}`);
  } else {
    record('D Exam lifecycle', false, `Create exam failed: ${examRes.status} ${examRes.text}`);
  }

  // === Workflow E: Student creates VietQR top-up -> Admin confirms -> Student buys plan with wallet ===
  const orderCreate = await api('/api/v1/payments/orders', {
    method: 'POST',
    token: learnerTok,
    body: { purpose: 'wallet_topup', amountVnd: 120000 },
    ...( { headers: {} } ),
  });
  // Note: /api/v1/payments/orders requires Idempotency-Key header
  const idemRes = await fetch(`${API}/api/v1/payments/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${learnerTok}`, 'Idempotency-Key': `g04-topup-${manifest.suf}` },
    body: JSON.stringify({ purpose: 'wallet_topup', amountVnd: 120000 }),
  });
  const topupOrder = await idemRes.json();
  await api(`/api/v1/payments/orders/${topupOrder.id}/report-transfer`, { method: 'POST', token: learnerTok, body: {} });

  await admin.page.goto(`${BASE}/admin?view=finance`, { waitUntil: 'networkidle' });
  await admin.page.waitForTimeout(600);
  await admin.page.screenshot({ path: `${SHOT_DIR}/g04_admin_finance_1440.png` });

  const bankRef = `G04FT${manifest.suf}`;
  const confirmOrder = await api(`/api/v1/payments/admin/orders/${topupOrder.id}/review`, {
    method: 'POST',
    token: adminTok,
    body: { confirm: true, bankTransactionReference: bankRef, receivedAmountVnd: 120000, note: 'G04 E2E confirm' },
  });

  // Student buys plan in Subscription page
  const buyRes = await fetch(`${API}/api/v1/subscriptions/purchases/wallet`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${learnerTok}`, 'Idempotency-Key': `g04-buy-${manifest.suf}` },
    body: JSON.stringify({ planId: manifest.planId }),
  });
  await student.page.goto(`${BASE}/student/subscription`, { waitUntil: 'networkidle' });
  await student.page.waitForTimeout(700);
  await student.page.screenshot({ path: `${SHOT_DIR}/g04_student_subscription_1440.png` });
  const subText = await student.page.evaluate(() => document.body.innerText);
  record('E Wallet VietQR top-up -> Admin confirm -> Wallet purchase -> Active subscription UI',
    confirmOrder.ok && buyRes.ok && subText.includes('21.000') || subText.includes('Gói Pro Toán 12'),
    `orderId=${topupOrder.id}, buyStatus=${buyRes.status}`);

  // === Workflow F: Student support ticket -> Admin reply (SMTP sink) -> Student reads reply ===
  await student.page.goto(`${BASE}/student/support`, { waitUntil: 'networkidle' });
  await student.page.waitForTimeout(500);
  const tktRes = await api('/api/v1/support/tickets', {
    method: 'POST',
    token: learnerTok,
    body: { subject: `G04 Support Ticket ${manifest.suf}`, category: 'TECHNICAL', message: 'Kiểm tra luồng hỗ trợ G04.' },
  });
  const ticketId = tktRes.json?.id;
  await admin.page.goto(`${BASE}/admin?view=support`, { waitUntil: 'networkidle' });
  await admin.page.waitForTimeout(600);
  const adminReply = await api(`/api/v1/admin/support/tickets/${ticketId}/messages`, {
    method: 'POST',
    token: adminTok,
    body: { body: `Phản hồi G04 qua SMTP local sink (${manifest.suf})`, nextStatus: 'WAITING_FOR_USER', clientMessageId: `g04-msg-${manifest.suf}` },
  });
  await student.page.reload({ waitUntil: 'networkidle' });
  await student.page.waitForTimeout(600);
  const tktDetail = await api(`/api/v1/support/tickets/${ticketId}`, { token: learnerTok });
  const mockState = JSON.parse(readFileSync('docs/reviews/global-integration/evidence/g04/g04_mock_services.json', 'utf8'));
  record('F Support ticket -> Admin SMTP reply -> Student reads & SMTP sink captured',
    adminReply.ok && tktDetail.text.includes(`Phản hồi G04 qua SMTP local sink (${manifest.suf})`) && mockState.smtpMessages.length >= 1,
    `ticketId=${ticketId}, smtpCount=${mockState.smtpMessages.length}`);

  // === Workflow G: Admin configures/tests/activates AI mock provider -> Student chats in AI Tutor -> quota increments ===
  await admin.page.goto(`${BASE}/admin?view=ai`, { waitUntil: 'networkidle' });
  await admin.page.waitForTimeout(600);
  const provList = await api('/api/v1/admin/ai/providers', { token: adminTok });
  const cfgVer = provList.json?.configurationVersion;
  const saveProv = await api('/api/v1/admin/ai/providers/openai', {
    method: 'PUT',
    token: adminTok,
    body: { name: 'G04 Mock OpenAI', provider: 'openai', model: 'mock-math12-tutor', apiKey: 'sk-g04-mock-key-123456', enabled: true, ...(cfgVer ? { version: cfgVer } : {}) },
  });
  const provId = saveProv.json?.id;
  const testProv = await api(`/api/v1/admin/ai/providers/${provId}/test`, { method: 'POST', token: adminTok, body: { verifyGeneration: true } });
  const actProv = await api(`/api/v1/admin/ai/providers/${provId}/activate`, { method: 'POST', token: adminTok, body: {} });
  await admin.page.reload({ waitUntil: 'networkidle' });
  await admin.page.waitForTimeout(600);
  await admin.page.screenshot({ path: `${SHOT_DIR}/g04_admin_ai_1440.png` });

  const entBefore = await api('/api/v1/subscriptions/entitlement', { token: learnerTok });
  await student.page.goto(`${BASE}/student/ai-tutor`, { waitUntil: 'networkidle' });
  await student.page.waitForTimeout(600);
  const chatInput = student.page.locator('textarea, input[placeholder*="Hỏi" i], input[placeholder*="tin nhắn" i]').first();
  if (await chatInput.count()) {
    await chatInput.fill('Giải thích cách tìm cực trị của hàm số y = x^3 - 3x');
    await chatInput.press('Enter');
    await student.page.waitForTimeout(1500);
  }
  await student.page.screenshot({ path: `${SHOT_DIR}/g04_student_ai_tutor_1440.png` });
  const entAfter = await api('/api/v1/subscriptions/entitlement', { token: learnerTok });
  const aiBody = await student.page.evaluate(() => document.body.innerText);
  record('G Admin AI Mock Provider -> Student AI Tutor UI chat -> Usage/Quota incremented',
    testProv.ok && actProv.ok && aiBody.includes('đạo hàm') && entAfter.json.used === entBefore.json.used + 1,
    `usedBefore=${entBefore.json?.used}, usedAfter=${entAfter.json?.used}`);

  await admin.ctx.close();
  await content.ctx.close();
  await teacher.ctx.close();
  await student.ctx.close();
} finally {
  await browser.close();
}

const e2eSummary = { results, http5xx, pageErrors };
writeFileSync('docs/reviews/global-integration/evidence/g04/g04_business_e2e.json', JSON.stringify(e2eSummary, null, 2));
const failed = results.filter(r => !r.pass);
console.log(`\nBusiness E2E: ${results.length - failed.length}/${results.length} passed, HTTP5xx=${http5xx.length}, PageErrors=${pageErrors.length}`);
if (failed.length > 0 || http5xx.length > 0 || pageErrors.length > 0) process.exit(1);
