import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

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

function record(list, name, pass, detail = '') {
  list.push({ name, pass, detail });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}${detail ? ': ' + detail : ''}`);
}

function attachListeners(page, label, allowAuthNegative = false) {
  page.on('console', msg => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (text.includes('status of 401 (Unauthorized)')) return;
      consoleErrors.push({ context: label, text });
    }
  });
  page.on('pageerror', err => pageErrors.push({ context: label, text: String(err) }));
  page.on('requestfailed', req => {
    const err = req.failure()?.errorText || 'failed';
    if (err === 'net::ERR_ABORTED') return;
    failedRequests.push({ context: label, url: req.url(), error: err });
  });
  page.on('request', req => {
    const u = req.url().toLowerCase();
    if (u.includes('/api/') && u.includes('/notes')) notesRequests.push({ context: label, url: req.url(), method: req.method() });
  });
  page.on('response', res => {
    const status = res.status();
    const url = res.url();
    if (status >= 500) {
      httpErrors.push({ context: label, status, url });
    } else if (status === 401 || status === 403 || status === 404) {
      // Pre-login /auth/refresh 401 is expected contract when no cookie/session exists
      if (status === 401 && url.includes('/api/v1/auth/refresh')) return;
      if (allowAuthNegative && status === 401 && url.includes('/api/v1/auth/login')) return;
      httpErrors.push({ context: label, status, url });
    }
  });
}

async function loginUi(page, email, password, shellSelector) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForSelector(shellSelector, { timeout: 15000 });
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
    attachListeners(page, 'G04.01-Auth', true);

    await page.goto(BASE, { waitUntil: 'networkidle' });
    // Negative login test
    await page.fill('input[type="email"]', 'learner@studyai.internal');
    await page.fill('input[type="password"]', 'WrongPass@999');
    await page.click('button[type="submit"]');
    const alertEl = page.locator('.login-error p[role="alert"]');
    await alertEl.waitFor({ state: 'visible', timeout: 10000 });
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
        { name: 'dashboard', path: '/admin' },
        { name: 'statistics', path: '/admin?view=statistics' },
        { name: 'users', path: '/admin?view=users' },
        { name: 'subscriptions', path: '/admin?view=subscriptions' },
        { name: 'finance', path: '/admin?view=finance' },
        { name: 'courses', path: '/admin?view=courses' },
        { name: 'ai', path: '/admin?view=ai' },
        { name: 'support', path: '/admin?view=support' },
        { name: 'audit', path: '/admin?view=audit' },
        { name: 'settings', path: '/admin?view=settings' },
      ],
      respPaths: ['/admin', '/admin?view=users', '/admin?view=finance'],
    },
    {
      role: 'content',
      email: manifest.accounts.content.email,
      pass: CONTENT_PASS,
      shell: '.content-shell',
      routes: [
        { name: 'overview', path: '/content/overview' },
        { name: 'learning-materials', path: '/content/learning-materials' },
        { name: 'questions', path: '/content/questions' },
        { name: 'assessments', path: '/content/assessments' },
        { name: 'import-review', path: '/content/import-review' },
        { name: 'knowledge-sources', path: '/content/knowledge-sources' },
        { name: 'support', path: '/content/support' },
      ],
      respPaths: ['/content/overview', '/content/learning-materials', '/content/questions'],
    },
    {
      role: 'teacher',
      email: manifest.accounts.teacherA.email,
      pass: TEACHER_PASS,
      shell: '.teacher-shell',
      routes: [
        { name: 'overview', path: '/teacher/overview' },
        { name: 'schedule', path: '/teacher/schedule' },
        { name: 'classrooms', path: '/teacher/classrooms' },
        { name: 'courses', path: '/teacher/courses' },
        { name: 'materials', path: '/teacher/materials' },
        { name: 'assessment', path: '/teacher/assessment' },
        { name: 'analytics', path: '/teacher/analytics' },
        { name: 'ai-assistant', path: '/teacher/ai-assistant' },
        { name: 'support', path: '/teacher/support' },
        { name: 'profile', path: '/teacher/profile' },
      ],
      respPaths: ['/teacher/overview', '/teacher/classrooms', '/teacher/assessment'],
    },
    {
      role: 'student',
      email: manifest.accounts.learnerA.email,
      pass: LEARNER_PASS,
      shell: '.student-shell',
      routes: [
        { name: 'overview', path: '/student/overview' },
        { name: 'learn', path: `/student/learn?lessonId=${manifest.curriculum.lessonId}` },
        { name: 'practice', path: '/student/practice' },
        { name: 'assignments', path: '/student/assignments' },
        { name: 'progress', path: '/student/progress' },
        { name: 'ai-tutor', path: '/student/ai-tutor' },
        { name: 'courses', path: '/student/courses' },
        { name: 'classrooms', path: '/student/classrooms' },
        { name: 'subscription', path: '/student/subscription' },
        { name: 'profile', path: '/student/profile' },
        { name: 'support', path: '/student/support' },
      ],
      respPaths: ['/student/overview', `/student/learn?lessonId=${manifest.curriculum.lessonId}`, '/student/subscription'],
    },
  ];

  for (const r of roles) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    attachListeners(page, `Role-${r.role}`, false);
    await loginUi(page, r.email, r.pass, r.shell);

    for (const rt of r.routes) {
      await page.goto(`${BASE}${rt.path}`, { waitUntil: 'networkidle' });
      await page.waitForSelector(r.shell, { timeout: 10000 });
      await page.waitForTimeout(400);
      await checkOverflow(page, r.role, rt.name, { width: 1440, height: 900 });
      const textLen = await page.evaluate(() => (document.body?.innerText || '').trim().length);
      record(routeResults, `${r.role} route ${rt.path}`, textLen > 20);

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

const summary = {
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
console.log(`\nRoutes/Auth/Responsive: ${all.length - fails.length}/${all.length} passed`);
console.log(`ConsoleErrors=${consoleErrors.length}, PageErrors=${pageErrors.length}, FailedReq=${failedRequests.length}, HttpErrors=${httpErrors.length}, NotesReq=${notesRequests.length}`);
if (fails.length > 0 || pageErrors.length > 0 || httpErrors.some(e => e.status >= 500) || notesRequests.length > 0) {
  process.exit(1);
}
