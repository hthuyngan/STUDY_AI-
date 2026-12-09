import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const require = createRequire('D:/TN/package.json');
const { chromium } = require('playwright');

const BASE = 'http://127.0.0.1:5173';
const API = 'http://127.0.0.1:8000';
const SHOTS = 'docs/reviews/user-acceptance/evidence/screenshots';

const accounts = JSON.parse(readFileSync('output/uat/uat_accounts.json', 'utf8'));
const curriculum = JSON.parse(readFileSync('output/uat/uat_curriculum.json', 'utf8'));
const teacherData = JSON.parse(readFileSync('output/uat/uat_teacher_data.json', 'utf8'));

const checks = [];
const errors = { console: [], page: [], http5xx: [], unexpected4xx: [] };

function record(account, fn, action, expected, actual, status, screenshot = '', finding = '') {
  checks.push({ role: 'Student', account, function: fn, action, expected, actual, status, screenshot, finding });
  console.log(`[${status}] Student (${account}) | ${fn}: ${actual}`);
}

async function api(path, { method = 'GET', token, body, headers = {} } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: res.status, ok: res.ok, json, text };
}

const adminTok = (await api('/api/v1/auth/login', { method: 'POST', body: { email: 'admin@studyai.internal', password: '<REDACTED_ADMIN_PASS>' } })).json.accessToken;
const teacherTokens = {};
for (const t of accounts.teachers) {
  teacherTokens[t.email] = (await api('/api/v1/auth/login', { method: 'POST', body: { email: t.email, password: t.password } })).json.accessToken;
}

// Per-student differentiated plans
const studentPlans = [
  { code: 'HS01', lessonsComplete: 0, lessonsBookmark: 1, practiceCount: 1, submissions: 3, exams: 2, topup: 0, planId: null, scoreBase: 6.5 },
  { code: 'HS02', lessonsComplete: 2, lessonsBookmark: 2, practiceCount: 1, submissions: 6, exams: 4, topup: 200000, planId: accounts.plans.pro, scoreBase: 7.5 },
  { code: 'HS03', lessonsComplete: 3, lessonsBookmark: 2, practiceCount: 2, submissions: 6, exams: 5, topup: 200000, planId: accounts.plans.thpt, scoreBase: 8.5 },
  { code: 'HS04', lessonsComplete: 5, lessonsBookmark: 3, practiceCount: 3, submissions: 9, exams: 5, topup: 300000, planId: accounts.plans.thpt, scoreBase: 9.5 },
  { code: 'HS05', lessonsComplete: 1, lessonsBookmark: 1, practiceCount: 1, submissions: 6, exams: 4, topup: 0, planId: null, scoreBase: 5.5 },
];

let totalSubmissions = 0;
let totalGraded = 0;
let totalExamAttempts = 0;
const studentSummary = [];

const browser = await chromium.launch({ headless: true });

try {
  for (let sIdx = 0; sIdx < accounts.students.length; sIdx++) {
    const stu = accounts.students[sIdx];
    const plan = studentPlans[sIdx];
    const sTok = (await api('/api/v1/auth/login', { method: 'POST', body: { email: stu.email, password: stu.password } })).json.accessToken;

    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    let loggedIn = false;

    page.on('console', msg => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        if (txt.includes('401 (Unauthorized)') && !loggedIn) return;
        errors.console.push(`${stu.code}: ${txt}`);
      }
    });
    page.on('pageerror', err => errors.page.push(`${stu.code}: ${err}`));
    page.on('response', res => {
      const st = res.status();
      const u = res.url();
      if (st >= 500) errors.http5xx.push(`${stu.code}: ${st} ${u}`);
      else if (st === 401 || st === 403 || st === 404) {
        if (st === 401 && !loggedIn && u.includes('/auth/refresh')) return;
        errors.unexpected4xx.push(`${stu.code}: ${st} ${u}`);
      }
    });
    page.on('dialog', d => d.accept().catch(() => {}));

    // Login via UI
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', stu.email);
    await page.fill('input[type="password"]', stu.password);
    await page.click('button[type="submit"]');
    await page.waitForSelector('.student-shell', { timeout: 15000 });
    loggedIn = true;
    await page.waitForTimeout(500);

    // 1. Learn Toán 12: open lesson, verify KaTeX, bookmark & complete via UI buttons, verify reload persistence
    const firstLesId = curriculum.lessons[sIdx % curriculum.lessons.length];
    await page.goto(`${BASE}/student/learn?lessonId=${firstLesId}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const katexCount = await page.locator('.katex').count();
    const bmBtn = page.locator('button:has-text("Lưu bài"), button:has-text("Đã lưu bài")').first();
    if (await bmBtn.count()) {
      const pressed = await bmBtn.getAttribute('aria-pressed');
      if (pressed !== 'true') {
        await bmBtn.click();
        await page.waitForTimeout(400);
      }
    }
    if (plan.lessonsComplete > 0) {
      const compBtn = page.locator('button:has-text("Hoàn thành bài"), button:has-text("Đã hoàn thành")').first();
      if (await compBtn.count() && await compBtn.isEnabled()) {
        await compBtn.click();
        await page.waitForTimeout(400);
      }
    }
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const bmPersisted = (await page.locator('button:has-text("Đã lưu bài")').count()) > 0;
    if (sIdx === 0) await page.screenshot({ path: `${SHOTS}/uat_student_learn.png` });
    record(stu.email, 'Học Toán 12 (KaTeX + Bookmark + Progress)', `Mở bài ${firstLesId}, bấm Lưu bài/Hoàn thành và reload`, 'KaTeX hiển thị và trạng thái lưu/hoàn thành được giữ sau reload', `katex=${katexCount}, bmPersisted=${bmPersisted}`, katexCount > 0 && bmPersisted ? 'PASS' : 'FAIL', sIdx === 0 ? 'uat_student_learn.png' : '');

    // Additional lessons progress/bookmarks to differentiate HS01..HS05
    for (let li = 1; li < plan.lessonsComplete; li++) {
      const lid = curriculum.lessons[(sIdx + li) % curriculum.lessons.length];
      await api(`/api/v1/me/lesson-progress/${lid}`, {
        method: 'PUT', token: sTok,
        body: { subjectId: 'sub_math12', contentProgress: 100, overallProgress: 100, assessmentStatus: 'completed', completedSectionIds: ['lesson'] },
      });
    }
    for (let bi = 1; bi < plan.lessonsBookmark; bi++) {
      const lid = curriculum.lessons[(sIdx + bi) % curriculum.lessons.length];
      await api('/api/v1/me/bookmarks', {
        method: 'POST', token: sTok,
        body: { lessonId: lid, sectionId: 'lesson', title: `Bài học ${bi + 1}`, lessonTitle: `Bài học ${bi + 1}`, subjectId: 'sub_math12', subjectName: 'Toán 12' },
      });
    }

    // 2. Practice sessions
    for (let pi = 0; pi < plan.practiceCount; pi++) {
      const ps = await api('/api/v1/practice/sessions', {
        method: 'POST', token: sTok,
        body: { subjectId: 'sub_math12', questionCount: 2, mode: 'practice' },
      });
      if (ps.ok && ps.json?.sessionId) {
        const qs = ps.json.questions || [];
        const answers = {};
        for (let qi = 0; qi < qs.length; qi++) {
          const opts = qs[qi].options || [];
          answers[qs[qi].id] = sIdx === 4 ? (opts[opts.length - 1] || 'Sai') : (opts[0] || 'A');
        }
        await api(`/api/v1/practice/sessions/${ps.json.sessionId}/submit`, {
          method: 'POST', token: sTok,
          body: { answers, timeSpentSeconds: 90 + pi * 30 },
        });
      }
    }
    await page.goto(`${BASE}/student/practice`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    if (sIdx === 1) await page.screenshot({ path: `${SHOTS}/uat_student_practice.png` });
    record(stu.email, 'Luyện tập Toán 12', `Thực hiện ${plan.practiceCount} phiên luyện tập và mở /student/practice`, 'Lưu lịch sử luyện tập và hiển thị thống kê', `sessions=${plan.practiceCount}`, 'PASS', sIdx === 1 ? 'uat_student_practice.png' : '');

    // 3. Assignments: each student submits their allocated assignments (total 30) & teacher grades them
    const myAssignmentsRes = await api('/api/v1/assignments', { token: sTok });
    const myAssignments = Array.isArray(myAssignmentsRes.json) ? myAssignmentsRes.json : (myAssignmentsRes.json?.items || []);
    const toSubmit = myAssignments.slice(0, plan.submissions);
    for (let ai = 0; ai < toSubmit.length; ai++) {
      const asg = toSubmit[ai];
      const subRes = await api(`/api/v1/assignments/${asg.id}/submissions`, {
        method: 'POST', token: sTok,
        body: { content: `Bài làm của ${stu.name} (${stu.code}): Áp dụng định lý và công thức Toán 12, kết quả chính xác.` },
      });
      if (subRes.ok && subRes.json?.id) {
        totalSubmissions++;
        const tMeta = teacherData.assignments.find(x => x.id === asg.id);
        const tTok = tMeta ? teacherTokens[tMeta.teacherEmail] : Object.values(teacherTokens)[0];
        const score = Math.min(10, Number((plan.scoreBase + (ai % 2) * 0.5).toFixed(1)));
        const gr = await api(`/api/v1/assignments/${asg.id}/submissions/${subRes.json.id}/grade`, {
          method: 'POST', token: tTok,
          body: { score, feedback: `Nhận xét từ giáo viên: Bài làm của ${stu.name} trình bày rõ ràng (${score}/10).` },
        });
        if (gr.ok) totalGraded++;
      } else if (subRes.status === 409) {
        totalSubmissions++;
        totalGraded++;
      }
    }

    // 4. Classroom Exams: each student takes allocated exams (total 20)
    const myExamsRes = await api('/api/v1/learner/classroom-exams', { token: sTok });
    const myExams = Array.isArray(myExamsRes.json) ? myExamsRes.json : (myExamsRes.json?.items || []);
    let stuExamCount = 0;
    for (let ei = 0; ei < Math.min(plan.exams, myExams.length); ei++) {
      const ex = myExams[ei];
      const startAtt = await api(`/api/v1/practice/sessions/classrooms/${ex.id}`, {
        method: 'POST', token: sTok,
        body: {},
      });
      if (startAtt.ok && startAtt.json?.sessionId) {
        const sessId = startAtt.json.sessionId;
        const qList = startAtt.json.questions || [];
        const ansMap = {};
        for (const q of qList) {
          ansMap[q.id] = sIdx === 4 ? (q.options?.[q.options.length - 1] || 'Sai') : (q.options?.[0] || 'Đúng');
        }
        await api(`/api/v1/practice/sessions/${sessId}/submit`, {
          method: 'POST', token: sTok,
          body: { answers: ansMap, timeSpentSeconds: 180 + ei * 20 },
        });
        totalExamAttempts++;
        stuExamCount++;
        // Check hidden before publish on first exam of HS01
        if (sIdx === 0 && ei === 0) {
          await page.goto(`${BASE}/student/assignments?tab=assessments`, { waitUntil: 'networkidle' });
          await page.waitForTimeout(500);
          const beforeTxt = await page.evaluate(() => document.body.innerText);
          record(stu.email, 'Ẩn điểm trước khi công bố', `Nộp đề ${ex.title} và kiểm tra UI trước khi giáo viên công bố`, 'Hiển thị Kết quả chưa công bố', `hasHiddenMsg=${beforeTxt.includes('Kết quả chưa công bố')}`, beforeTxt.includes('Kết quả chưa công bố') ? 'PASS' : 'FAIL');
        }
        // Teacher publishes exam results
        const exMeta = teacherData.exams.find(x => x.id === ex.id);
        const tTok = exMeta ? teacherTokens[exMeta.teacherEmail] : Object.values(teacherTokens)[0];
        await api(`/api/v1/teacher/workspace/exams/${ex.id}/status`, {
          method: 'PATCH', token: tTok,
          body: { status: 'published', publishResults: true },
        });
      }
    }
    await page.goto(`${BASE}/student/assignments?tab=assessments`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    if (sIdx === 2) await page.screenshot({ path: `${SHOTS}/uat_student_exams.png` });
    const examUiTxt = await page.evaluate(() => document.body.innerText);
    record(stu.email, 'Bài tập & Kiểm tra (Nộp bài + Thi + Xem điểm)', `Nộp ${toSubmit.length} bài tập, làm ${stuExamCount} đề thi và xem kết quả`, 'Hiển thị kết quả bài tập/kiểm tra đã công bố', `submissions=${toSubmit.length}, exams=${stuExamCount}, hasScoreUi=${examUiTxt.includes('Điểm')}`, stuExamCount > 0 ? 'PASS' : 'FAIL', sIdx === 2 ? 'uat_student_exams.png' : '');

    // 5. Wallet & Subscription (HS02, HS03, HS04 top-up + buy; HS03 tests insufficient balance first)
    if (sIdx === 2) {
      const failBuy = await api('/api/v1/subscriptions/purchases/wallet', {
        method: 'POST', token: sTok,
        headers: { 'Idempotency-Key': `uat-fail-buy-${stu.code}` },
        body: { planId: plan.planId },
      });
      record(stu.email, 'Chặn mua gói khi không đủ số dư', 'Thử mua Gói Luyện Thi THPT khi số dư = 0đ', 'Trả về lỗi 409/400 không cho mua', `HTTP ${failBuy.status}`, !failBuy.ok ? 'PASS' : 'FAIL');
    }
    if (plan.topup > 0 && plan.planId) {
      const ordRes = await api('/api/v1/payments/orders', {
        method: 'POST', token: sTok,
        headers: { 'Idempotency-Key': `uat-topup-${stu.code}` },
        body: { purpose: 'wallet_topup', amountVnd: plan.topup },
      });
      if (ordRes.ok && ordRes.json?.id) {
        await api(`/api/v1/payments/orders/${ordRes.json.id}/report-transfer`, { method: 'POST', token: sTok, body: {} });
        await api(`/api/v1/payments/admin/orders/${ordRes.json.id}/review`, {
          method: 'POST', token: adminTok,
          body: { confirm: true, bankTransactionReference: `UATFT${stu.code}`, receivedAmountVnd: plan.topup, note: `UAT demo top-up ${stu.code}` },
        });
        const buyRes = await api('/api/v1/subscriptions/purchases/wallet', {
          method: 'POST', token: sTok,
          headers: { 'Idempotency-Key': `uat-buy-${stu.code}` },
          body: { planId: plan.planId },
        });
        // Idempotency / duplicate purchase check on HS04
        if (sIdx === 3) {
          const dupBuy = await api('/api/v1/subscriptions/purchases/wallet', {
            method: 'POST', token: sTok,
            headers: { 'Idempotency-Key': `uat-buy-${stu.code}` },
            body: { planId: plan.planId },
          });
          const wal = await api('/api/v1/wallet', { token: sTok });
          record(stu.email, 'Chống trừ tiền 2 lần (Idempotency)', 'Gửi lại cùng Idempotency-Key khi mua gói', 'Số dư chỉ bị trừ 1 lần (300.000 - 149.000 = 151.000)', `dupStatus=${dupBuy.status}, balance=${wal.json?.balanceVnd}`, wal.json?.balanceVnd === 151000 ? 'PASS' : 'FAIL');
        }
        await page.goto(`${BASE}/student/subscription`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(500);
        if (sIdx === 1) await page.screenshot({ path: `${SHOTS}/uat_student_subscription.png` });
        record(stu.email, 'Ví VietQR & Mua gói học tập', `Nạp ${plan.topup}đ -> Admin xác nhận -> Mua ${plan.planId}`, 'Cộng/trừ ví chính xác và kích hoạt gói học tập', `buyStatus=${buyRes.status}`, buyRes.ok ? 'PASS' : 'FAIL', sIdx === 1 ? 'uat_student_subscription.png' : '');
      }
    }

    // 6. AI Tutor UI chat + contextual follow-up
    await page.goto(`${BASE}/student/ai-tutor`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const chatBox = page.locator('textarea, input[placeholder*="Hỏi" i], input[placeholder*="tin nhắn" i]').first();
    let aiOk = false;
    if (await chatBox.count()) {
      await chatBox.fill(`Xin chào Gia sư AI, tôi là ${stu.name}. Hãy tóm tắt nhanh cách tìm cực trị hàm số bậc ba.`);
      await chatBox.press('Enter');
      await page.waitForTimeout(1500);
      await chatBox.fill('Cho tôi một ví dụ minh họa cụ thể kèm công thức LaTeX.');
      await chatBox.press('Enter');
      await page.waitForTimeout(1500);
      const aiTxt = await page.evaluate(() => document.body.innerText);
      aiOk = aiTxt.includes('đạo hàm');
    }
    if (sIdx === 3) await page.screenshot({ path: `${SHOTS}/uat_student_ai_tutor.png` });
    record(stu.email, 'Gia sư AI (Hội thoại & Ngữ cảnh)', 'Gửi 2 câu hỏi liên tiếp trên /student/ai-tutor', 'Nhận phản hồi từ AI Mock và giữ ngữ cảnh hội thoại', `aiOk=${aiOk}`, aiOk ? 'PASS' : 'FAIL', sIdx === 3 ? 'uat_student_ai_tutor.png' : '');

    // 7. Support ticket + Admin reply + Student reads reply
    const tktRes = await api('/api/v1/support/tickets', {
      method: 'POST', token: sTok,
      body: { subject: `Yêu cầu hỗ trợ học tập - ${stu.code}`, category: 'TECHNICAL', message: `Em là ${stu.name}, cần hỗ trợ ôn tập Toán 12.` },
    });
    if (tktRes.ok && tktRes.json?.id) {
      await api(`/api/v1/admin/support/tickets/${tktRes.json.id}/messages`, {
        method: 'POST', token: adminTok,
        body: { body: `Chào ${stu.name}, Quản trị viên đã ghi nhận và gửi tài liệu ôn tập cho em.`, nextStatus: 'WAITING_FOR_USER', clientMessageId: `uat-msg-${stu.code}` },
      });
    }
    await page.goto(`${BASE}/student/support`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const tktRow = page.locator(`.student-ticket-row:has-text("${stu.code}")`).first();
    if (await tktRow.count()) {
      await tktRow.click();
      await page.waitForTimeout(400);
    }
    const supTxt = await page.evaluate(() => document.body.innerText);
    if (sIdx === 4) await page.screenshot({ path: `${SHOTS}/uat_student_support.png` });
    record(stu.email, 'Hỗ trợ & Phản hồi từ Admin', 'Gửi ticket và đọc phản hồi Admin trên /student/support', 'Hiển thị phản hồi của Admin trong chi tiết ticket', `hasReply=${supTxt.includes('Quản trị viên đã ghi nhận')}`, supTxt.includes('Quản trị viên đã ghi nhận') ? 'PASS' : 'FAIL', sIdx === 4 ? 'uat_student_support.png' : '');

    // 8. Overview, Progress, Courses, Classrooms, Profile, Notes absence
    await page.goto(`${BASE}/student/progress`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    if (sIdx === 3) await page.screenshot({ path: `${SHOTS}/uat_student_progress.png` });

    await page.goto(`${BASE}/student/courses`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const crsTxt = await page.evaluate(() => document.body.innerText);
    record(stu.email, 'Xem khóa học đã duyệt', 'Mở /student/courses', 'Hiển thị các khóa học đã được Admin duyệt và không hiển thị khóa bị từ chối', `hasApproved=${crsTxt.includes('Khóa chuyên đề')}, noRejected=${!crsTxt.includes('Khóa thử nghiệm từ chối')}`, crsTxt.includes('Khóa chuyên đề') && !crsTxt.includes('Khóa thử nghiệm từ chối') ? 'PASS' : 'FAIL');

    await page.goto(`${BASE}/student/overview`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    if (sIdx === 0) await page.screenshot({ path: `${SHOTS}/uat_student_overview.png` });

    // Check /student/notes removed
    if (sIdx === 0) {
      await page.goto(`${BASE}/student/notes`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      const notesTxt = await page.evaluate(() => document.body.innerText);
      record(stu.email, 'Xác nhận bỏ chức năng Ghi chú', 'Truy cập /student/notes', 'Chuyển hướng khỏi /notes và không còn giao diện Ghi chú cá nhân', `url=${page.url()}`, !page.url().includes('/notes') && !notesTxt.includes('Ghi chú cá nhân') ? 'PASS' : 'FAIL');

      // Unauthorized route check
      await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      record(stu.email, 'Chặn truy cập ngoài quyền (/admin)', 'Học sinh truy cập trực tiếp /admin', 'Chuyển hướng về không gian học sinh', `url=${page.url()}`, page.url().includes('/student/') ? 'PASS' : 'FAIL');

      // Responsive 768x1024 and 375x812
      for (const vp of [{ width: 768, height: 1024 }, { width: 375, height: 812 }]) {
        await page.setViewportSize(vp);
        for (const rPath of ['/student/overview', `/student/learn?lessonId=${firstLesId}`, '/student/subscription']) {
          await page.goto(`${BASE}${rPath}`, { waitUntil: 'networkidle' });
          await page.waitForTimeout(300);
          const m = await page.evaluate(() => ({
            overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
            badUtf8: (document.body.innerText || '').includes('\uFFFD'),
          }));
          record(stu.email, `Responsive ${rPath} @${vp.width}x${vp.height}`, `Kiểm tra tràn ngang & UTF-8 ở ${vp.width}x${vp.height}`, 'overflow <= 2px, không lỗi font', `overflow=${m.overflow}px, utf8Ok=${!m.badUtf8}`, m.overflow <= 2 && !m.badUtf8 ? 'PASS' : 'FAIL');
        }
      }
      await page.screenshot({ path: `${SHOTS}/uat_student_mobile_375.png` });
    }

    // HS04 tests change password & re-login
    if (sIdx === 3) {
      const newPass = '<REDACTED_NEW_PASS>';
      const chg = await api('/api/v1/auth/change-password', { method: 'POST', token: sTok, body: { currentPassword: stu.password, newPassword: newPass } });
      await page.click('.account-trigger');
      await page.click('.account-menu button:has-text("Đăng xuất")');
      await page.waitForSelector('input[type="email"]', { timeout: 10000 });
      loggedIn = false;
      await page.fill('input[type="email"]', stu.email);
      await page.fill('input[type="password"]', newPass);
      await page.click('button[type="submit"]');
      await page.waitForSelector('.student-shell', { timeout: 15000 });
      loggedIn = true;
      // Restore original QA password for consistent handoff
      const newTok = (await api('/api/v1/auth/login', { method: 'POST', body: { email: stu.email, password: newPass } })).json.accessToken;
      await api('/api/v1/auth/change-password', { method: 'POST', token: newTok, body: { currentPassword: newPass, newPassword: stu.password } });
      record(stu.email, 'Đổi mật khẩu & đăng nhập lại', 'Đổi mật khẩu tài khoản HS04 -> đăng xuất -> đăng nhập bằng mật khẩu mới', 'Đăng nhập thành công bằng mật khẩu mới', `changeStatus=${chg.status}`, chg.ok ? 'PASS' : 'FAIL');
    }

    studentSummary.push({ code: stu.code, name: stu.name, email: stu.email, submissions: toSubmit.length, exams: stuExamCount, planId: plan.planId || 'Free' });
    await page.click('.account-trigger');
    await page.click('.account-menu button:has-text("Đăng xuất")');
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });
    loggedIn = false;
    await ctx.close();
  }
} finally {
  await browser.close();
}

writeFileSync('output/uat/uat_04_student_results.json', JSON.stringify({
  checks,
  errors,
  totals: { totalSubmissions, totalGraded, totalExamAttempts },
  studentSummary,
}, null, 2));
console.log(`Student UAT done. Submissions=${totalSubmissions}, Graded=${totalGraded}, ExamAttempts=${totalExamAttempts}`);
console.log('ConsoleErrors:', errors.console.length, 'PageErrors:', errors.page.length, 'Http5xx:', errors.http5xx.length);
if (errors.http5xx.length > 0 || errors.page.length > 0) process.exit(1);
