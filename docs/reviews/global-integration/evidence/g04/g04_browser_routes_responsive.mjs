import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import {
  checkRouteMarkers,
  evaluateHarnessExit,
  shouldExemptConsoleError,
  shouldExemptFailedRequest,
  isUnexpectedResponse,
} from './g04_harness_checks.mjs';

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
mkdirSync(SHOT_DIR, { recursive: true });

const routeResults = [];
const responsiveResults = [];
const authResults = [];
const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
const httpErrors = [];
const notesRequests = [];
const expectedResponses = [];
const expectedCancellations = [];
const consoleCandidates = [];
const signalAborts = new Map();
const pendingFailures = [];

function record(list, name, pass, detail = '') {
  list.push({ name, pass, detail });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}${detail ? ': ' + detail : ''}`);
}

function sanitizedUrl(raw) {
  try { const u = new URL(raw); return `${u.origin}${u.pathname}`; } catch { return ''; }
}

async function attachListeners(page, label, state) {
  await page.exposeBinding('__g05Abort', (_source, id, at, stack) => signalAborts.set(id, { at, stack }));
  await page.addInitScript(() => {
    const originalFetch = window.fetch;
    window.fetch = function(input, init) {
      const request = new Request(input, init);
      if (request.method === 'GET' && new URL(request.url).origin === location.origin) {
        const id = crypto.randomUUID();
        request.headers.set('x-g05-request-id', id);
        request.signal.addEventListener('abort', () => { void window.__g05Abort(id, Date.now(), new Error().stack); }, { once: true });
      }
      return originalFetch.call(this, request);
    };
  });
  const starts = new WeakMap();
  state.navigationAt = null;
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) state.navigationAt = Date.now(); });
  page.on('console', msg => {
    if (msg.type() === 'error') consoleCandidates.push({ context: label, text: msg.text(), url: sanitizedUrl(msg.location().url) });
  });
  page.on('pageerror', err => pageErrors.push({ context: label, text: String(err) }));
  page.on('requestfailed', req => {
    const item = { context: label, url: sanitizedUrl(req.url()), method: req.method(), resourceType: req.resourceType(),
      startedAt: starts.get(req), failedAt: Date.now(), navigationAt: state.navigationAt, requestId: req.headers()['x-g05-request-id'], error: req.failure()?.errorText || 'failed' };
    pendingFailures.push(item);
  });
  page.on('request', req => {
    starts.set(req, Date.now());
    if (req.isNavigationRequest() && req.frame() === page.mainFrame()) state.navigationAt = Date.now();
    const u = req.url().toLowerCase();
    if (u.includes('/api/') && u.includes('/notes')) notesRequests.push({ context: label, url: sanitizedUrl(req.url()), method: req.method() });
  });
  page.on('response', res => {
    const status = res.status();
    const url = sanitizedUrl(res.url());
    if (status < 400) return;
    const method = res.request().method();
    const testCase = state.expectNegativeLogin401 ? 'invalid-login' : 'unauthenticated-refresh';
    const expected = method === 'POST' && !isUnexpectedResponse({ status, url, isLoggedIn: state.isLoggedIn, expectNegativeLogin401: state.expectNegativeLogin401 });
    const response = { context: label, status, url, method, testCase, isLoggedIn: state.isLoggedIn, expected };
    (expected ? expectedResponses : httpErrors).push(response);
  });
}

async function loginUi(page, email, password, shellSelector, state) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForSelector(shellSelector, { timeout: 15000 });
  state.isLoggedIn = true;
}

async function checkOverflow(page, role, routeName, vp) {
  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const text = document.body?.innerText || '';
    return {
      scrollWidth: doc.scrollWidth,
      innerWidth: window.innerWidth,
      overflowPx: Math.max(0, doc.scrollWidth - window.innerWidth),
      hasReplacementChar: text.includes('\uFFFD'),
      textLen: text.trim().length,
    };
  });
  const ok = metrics.overflowPx <= 2 && !metrics.hasReplacementChar && metrics.textLen > 20;
  record(responsiveResults, `${role} ${routeName} @${vp.width}x${vp.height}`, ok,
    `overflow=${metrics.overflowPx}px, utf8Ok=${!metrics.hasReplacementChar}`);
}

const browser = await chromium.launch({ headless: true });

try {
  // 1. G04.01 Shared UI & Auth
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const authState = { isLoggedIn: false, expectNegativeLogin401: false };
    await attachListeners(page, 'G04.01-Auth', authState);

    await page.goto(BASE, { waitUntil: 'networkidle' });
    // Negative login test (intentional 401 on /api/v1/auth/login)
    authState.expectNegativeLogin401 = true;
    await page.fill('input[type="email"]', 'learner@studyai.internal');
    await page.fill('input[type="password"]', 'WrongPass@999');
    await page.click('button[type="submit"]');
    const alertEl = page.locator('.login-error p[role="alert"]');
    await alertEl.waitFor({ state: 'visible', timeout: 10000 });
    authState.expectNegativeLogin401 = false;
    const errText = await alertEl.innerText();
    record(authResults, 'Invalid login shows error state', errText.trim().length > 0, errText.trim());

    // Forgot password UI check (must NOT pretend self-service token reset exists)
    const forgotBtn = page.locator('button:has-text("Quên mật khẩu"), a:has-text("Quên mật khẩu")').first();
    if (await forgotBtn.count()) {
      await forgotBtn.click();
      await page.waitForTimeout(400);
      const bodyTxt = await page.evaluate(() => document.body.innerText);
      record(authResults, 'Forgot password guides contacting Admin (no fake reset token)', bodyTxt.includes('Quản trị viên') || bodyTxt.includes('Admin'));
    } else {
      record(authResults, 'Forgot password link absent/handled without fake token reset', true, 'No fake reset form');
    }

    // Register new QA user -> role redirect to /student/overview -> Logout
    const regEmail = `g04_reg_${Date.now()}@studyai.internal`;
    await page.goto(`${BASE}/register`, { waitUntil: 'networkidle' });
    await page.fill('#register-name', 'QA Reg Student');
    await page.fill('#register-email', regEmail);
    await page.fill('#register-password', 'QaUser@123456!');
    await page.fill('#register-confirm', 'QaUser@123456!');
    await page.click('button[type="submit"]');
    await page.waitForSelector('.student-shell', { timeout: 15000 });
    await page.waitForLoadState('networkidle');
    authState.isLoggedIn = true;
    record(authResults, 'Register & auto-redirect to /student/overview', page.url().includes('/student/'));

    // Protected route check: learner navigating to /admin redirects back to /student/
    await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.student-shell', { timeout: 10000 });
    record(authResults, 'Protected route /admin blocked for learner', page.url().includes('/student/'), page.url());

    // Deep link + reload + browser back/forward
    await page.goto(`${BASE}/student/learn`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.goto(`${BASE}/student/practice`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.goBack({ waitUntil: 'networkidle' });
    record(authResults, 'Browser back navigation (/student/practice -> /student/learn)', page.url().includes('/student/learn'), page.url());
    await page.goForward({ waitUntil: 'networkidle' });
    record(authResults, 'Browser forward navigation (/student/learn -> /student/practice)', page.url().includes('/student/practice'), page.url());

    // Account menu & Logout
    await page.click('.account-trigger');
    await page.click('.account-menu button:has-text("Đăng xuất")');
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });
    authState.isLoggedIn = false;
    record(authResults, 'Logout returns to login screen', true);

    await ctx.close();
  }

  // 2. Role Route Coverage + Responsive (1440x900, 768x1024, 375x812)
  const roles = [
    {
      role: 'admin',
      email: manifest.accounts.admin.email,
      pass: ADMIN_PASS,
      shell: '.sidebar',
      routes: [
        { name: 'dashboard', path: '/admin', markers: ['Tổng quan', 'Quản trị'] },
        { name: 'statistics', path: '/admin?view=statistics', markers: ['Thống kê', 'Số liệu'] },
        { name: 'users', path: '/admin?view=users', markers: ['Người dùng', 'Tài khoản'] },
        { name: 'subscriptions', path: '/admin?view=subscriptions', markers: ['Gói', 'Đăng ký'] },
        { name: 'finance', path: '/admin?view=finance', markers: ['Tài chính', 'VietQR', 'Nạp'] },
        { name: 'courses', path: '/admin?view=courses', markers: ['Khóa học', 'Duyệt'] },
        { name: 'ai', path: '/admin?view=ai', markers: ['AI', 'Provider', 'Nhà cung cấp'] },
        { name: 'support', path: '/admin?view=support', markers: ['Hỗ trợ', 'Ticket'] },
        { name: 'audit', path: '/admin?view=audit', markers: ['Nhật ký', 'Audit'] },
        { name: 'settings', path: '/admin?view=settings', markers: ['Cài đặt', 'Thiết lập'] },
      ],
      respPaths: ['/admin', '/admin?view=users', '/admin?view=finance'],
    },
    {
      role: 'content',
      email: manifest.accounts.content.email,
      pass: CONTENT_PASS,
      shell: '.content-shell',
      routes: [
        { name: 'overview', path: '/content/overview', markers: ['Tổng quan', 'Nội dung'] },
        { name: 'learning-materials', path: '/content/learning-materials', markers: ['Học liệu', 'Chương', 'Bài học'] },
        { name: 'questions', path: '/content/questions', markers: ['Câu hỏi', 'Ngân hàng'] },
        { name: 'assessments', path: '/content/assessments', markers: ['Bài đánh giá', 'Đề'] },
        { name: 'import-review', path: '/content/import-review', markers: ['Nhập', 'Import', 'Duyệt'] },
        { name: 'knowledge-sources', path: '/content/knowledge-sources', markers: ['Nguồn', 'Kiến thức'] },
        { name: 'support', path: '/content/support', markers: ['Hỗ trợ', 'Ticket'] },
      ],
      respPaths: ['/content/overview', '/content/learning-materials', '/content/questions'],
    },
    {
      role: 'teacher',
      email: manifest.accounts.teacherA.email,
      pass: TEACHER_PASS,
      shell: '.teacher-shell',
      routes: [
        { name: 'overview', path: '/teacher/overview', markers: ['Tổng quan', 'Giáo viên'] },
        { name: 'schedule', path: '/teacher/schedule', markers: ['Lịch', 'Thời khóa biểu'] },
        { name: 'classrooms', path: '/teacher/classrooms', markers: ['Lớp học', 'Học sinh'] },
        { name: 'courses', path: '/teacher/courses', markers: ['Khóa học', 'Tạo khóa học'] },
        { name: 'materials', path: '/teacher/materials', markers: ['Học liệu', 'Tài liệu'] },
        { name: 'assessment', path: '/teacher/assessment', markers: ['Kiểm tra', 'Đánh giá'] },
        { name: 'analytics', path: '/teacher/analytics', markers: ['Phân tích', 'Thống kê'] },
        { name: 'ai-assistant', path: '/teacher/ai-assistant', markers: ['Trợ lý', 'AI'] },
        { name: 'support', path: '/teacher/support', markers: ['Hỗ trợ', 'Ticket'] },
        { name: 'profile', path: '/teacher/profile', markers: ['Hồ sơ', 'Tài khoản'] },
      ],
      respPaths: ['/teacher/overview', '/teacher/classrooms', '/teacher/assessment'],
    },
    {
      role: 'student',
      email: manifest.accounts.learnerA.email,
      pass: LEARNER_PASS,
      shell: '.student-shell',
      routes: [
        { name: 'overview', path: '/student/overview', markers: ['Tổng quan', 'Học tập', 'Toán 12'] },
        { name: 'learn', path: `/student/learn?lessonId=${manifest.curriculum.lessonId}`, markers: ['Giới thiệu', 'Kiểm tra nhanh', 'Toán 12'] },
        { name: 'practice', path: '/student/practice', markers: ['Luyện tập', 'Câu hỏi'] },
        { name: 'assignments', path: '/student/assignments', markers: ['Bài tập', 'Kiểm tra'] },
        { name: 'progress', path: '/student/progress', markers: ['Tiến độ', 'Kết quả'] },
        { name: 'ai-tutor', path: '/student/ai-tutor', markers: ['Gia sư', 'AI'] },
        { name: 'courses', path: '/student/courses', markers: ['Khóa học', 'Toán 12'] },
        { name: 'classrooms', path: '/student/classrooms', markers: ['Lớp học', 'Tham gia'] },
        { name: 'subscription', path: '/student/subscription', markers: ['Gói', 'Ví'] },
        { name: 'profile', path: '/student/profile', markers: ['Hồ sơ', 'Thông tin'] },
        { name: 'support', path: '/student/support', markers: ['Hỗ trợ', 'Ticket'] },
      ],
      respPaths: ['/student/overview', `/student/learn?lessonId=${manifest.curriculum.lessonId}`, '/student/subscription'],
    },
  ];

  for (const r of roles) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const roleState = { isLoggedIn: false, expectNegativeLogin401: false };
    await attachListeners(page, `Role-${r.role}`, roleState);
    await loginUi(page, r.email, r.pass, r.shell, roleState);

    for (const rt of r.routes) {
      await page.goto(`${BASE}${rt.path}`, { waitUntil: 'networkidle' });
      await page.waitForSelector(r.shell, { timeout: 10000 });
      await page.waitForTimeout(400);
      await checkOverflow(page, r.role, rt.name, { width: 1440, height: 900 });
      const bodyText = await page.evaluate(() => document.body?.innerText || '');
      const markerCheck = checkRouteMarkers(bodyText, rt.markers || []);
      record(routeResults, `${r.role} route ${rt.path}`, markerCheck.ok,
        markerCheck.ok ? `markers=${markerCheck.matchedMarkers.join('|')}` : `missing markers=${(rt.markers || []).join('|')}`);

      // KaTeX check on Student lesson page
      if (r.role === 'student' && rt.name === 'learn') {
        const katexCount = await page.locator('.katex').count();
        record(routeResults, 'Student Lesson KaTeX rendered (.katex > 0)', katexCount > 0, `katexCount=${katexCount}`);
        await page.screenshot({ path: `${SHOT_DIR}/g04_student_learn_katex_1440.png` });
      }
      if (rt.name === 'dashboard' || rt.name === 'overview') {
        await page.screenshot({ path: `${SHOT_DIR}/g04_${r.role}_desktop_1440.png` });
      }
    }

    // Student /student/notes redirect check (no Notes UI!)
    if (r.role === 'student') {
      await page.goto(`${BASE}/student/notes`, { waitUntil: 'networkidle' });
      await page.waitForSelector('.student-shell', { timeout: 10000 });
      const hasNotesHeading = await page.evaluate(() => document.body.innerText.includes('Ghi chú cá nhân'));
      record(routeResults, 'Student /student/notes redirected & Notes UI absent', !page.url().includes('/notes') && !hasNotesHeading, page.url());
    }

    // Tablet (768x1024) & Mobile (375x812)
    for (const vp of [{ width: 768, height: 1024 }, { width: 375, height: 812 }]) {
      await page.setViewportSize(vp);
      for (const rp of r.respPaths) {
        await page.goto(`${BASE}${rp}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(400);
        await checkOverflow(page, r.role, rp, vp);
      }
      await page.screenshot({ path: `${SHOT_DIR}/g04_${r.role}_${vp.width}x${vp.height}.png` });
    }

    await ctx.close();
  }
} finally {
  await browser.close();
}

// Correlate each console event to one actually observed expected response in the same page.
for (const event of consoleCandidates) {
  const index = expectedResponses.findIndex(r => !r.consoleMatched && r.context === event.context &&
    shouldExemptConsoleError({ ...event, observedResponse: r }));
  if (index >= 0) expectedResponses[index].consoleMatched = true;
  else consoleErrors.push(event);
}

for (const item of pendingFailures) {
  const signal = signalAborts.get(item.requestId);
  item.signalAbortAt = signal?.at ?? null;
  item.componentCleanup = /commitHookEffectListUnmount|commitHookPassiveUnmountEffects|commitPassiveUnmountOnFiber|disconnectPassiveEffect/.test(signal?.stack ?? '');
  item.abortStack = signal?.stack?.replace(/\?[^\s)]*/g, '') ?? null;
  (shouldExemptFailedRequest(item) ? expectedCancellations : failedRequests).push(item);
}
const summary = {
  expectedResponses,
  expectedCancellations,
  authResults,
  routeResults,
  responsiveResults,
  consoleErrors,
  pageErrors,
  failedRequests,
  httpErrors,
  notesRequests,
};
writeFileSync('docs/reviews/global-integration/evidence/g04/g04_routes_responsive.json', JSON.stringify(summary, null, 2));

const all = [...authResults, ...routeResults, ...responsiveResults];
const fails = all.filter(x => !x.pass);
const exitEval = evaluateHarnessExit(summary);
console.log(`\nRoutes/Auth/Responsive: ${all.length - fails.length}/${all.length} passed`);
console.log(`ConsoleErrors=${consoleErrors.length}, PageErrors=${pageErrors.length}, FailedReq=${failedRequests.length}, HttpErrors=${httpErrors.length}, NotesReq=${notesRequests.length}`);
if (exitEval.shouldFail) {
  process.exit(1);
}
