import { createRequire } from 'module';
import { mkdirSync } from 'fs';
const require = createRequire('D:/TN/package.json');
const { chromium } = require('playwright');

const BASE = process.env.FE_BASE_URL || 'http://127.0.0.1:5173';
const EMAIL = process.env.TEST_LEARNER_EMAIL;
const PASSWORD = process.env.TEST_LEARNER_PASSWORD;
if (!EMAIL || !PASSWORD) {
  console.error('FAIL CLOSED: TEST_LEARNER_EMAIL and TEST_LEARNER_PASSWORD environment variables are required.');
  process.exit(1);
}

const SHOT_DIR = 'docs/reviews/student-v2/evidence/screenshots';
mkdirSync(SHOT_DIR, { recursive: true });

const results = [];
const consoleErrors = [];
const http5xx = [];
const notesRequests = [];
const unauthorizedResponses = [];
let loginSubmitted = false;

function record(name, pass, detail = '') {
  results.push({ name, pass, detail });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}${detail ? ': ' + detail : ''}`);
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

page.on('console', msg => {
  if (msg.type() === 'error') {
    const text = msg.text();
    // Chromium emits this console error for the single expected pre-login POST /api/v1/auth/refresh 401
    if (text === 'Failed to load resource: the server responded with a status of 401 (Unauthorized)'
      && unauthorizedResponses.length <= 1
      && unauthorizedResponses.every(r => r.expectedInitialRefresh)) {
      return;
    }
    consoleErrors.push(text);
  }
});
page.on('request', req => {
  if (req.url().includes('/api/v1/me/notes')) notesRequests.push(req.url());
});
page.on('response', res => {
  if (res.status() === 401) {
    const url = new URL(res.url());
    const expectedInitialRefresh = !loginSubmitted
      && res.request().method() === 'POST'
      && url.pathname === '/api/v1/auth/refresh'
      && url.search === '';
    unauthorizedResponses.push({ url: `${url.origin}${url.pathname}`, expectedInitialRefresh });
  }
  if (res.status() >= 500) http5xx.push(`${res.status()} ${res.url()}`);
});

try {
  // 1. Login as Learner
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  loginSubmitted = true;
  await page.click('button[type="submit"]');
  await page.waitForSelector('.student-shell', { timeout: 15000 });
  record('Login Learner', true);

  // 2. Smoke: Sidebar has 11 items & no Ghi chú
  const navTexts = await page.locator('.sidebar .nav-item').allInnerTexts();
  record('Smoke: Sidebar has exactly 11 items', navTexts.length === 11, `${navTexts.length}: ${navTexts.join(' | ')}`);
  record('Smoke: No Ghi chú in sidebar', !navTexts.some(t => t.toLowerCase().includes('ghi chú')));

  // 3. Smoke: Legacy /student/notes redirects to /student/learn
  await page.goto(`${BASE}/student/notes`, { waitUntil: 'networkidle' });
  record('Smoke: Legacy /student/notes redirects to /student/learn', page.url().includes('/student/learn'), page.url());

  // 4. Business E2E: Course detail modal (SV05-06)
  await page.click('.sidebar .nav-item:has-text("Khóa học")');
  await page.waitForSelector('h2:has-text("Khoa hoc Toan 12 Approved")', { timeout: 10000 });
  await page.locator('article:has-text("Khoa hoc Toan 12 Approved") button:has-text("Xem chi tiết")').first().click();
  await page.waitForSelector('[role="dialog"] h2:has-text("Khoa hoc Toan 12 Approved")', { timeout: 5000 });
  await page.screenshot({ path: `${SHOT_DIR}/sv05_course_detail_modal_1440.png` });
  await page.locator('[role="dialog"] [aria-label="Đóng"]').click();
  record('Business E2E: Approved course detail modal opens and closes', true);

  // 5. Business E2E: Assignment & Exam workspace (SV05-03)
  await page.click('.sidebar .nav-item:has-text("Bài tập và kiểm tra")');
  await page.waitForSelector('text=Bai tap SV05', { timeout: 10000 });
  record('Business E2E: Graded assignment visible in Bài tập được giao', true);
  await page.click('[role="tab"]:has-text("Đề kiểm tra")');
  await page.waitForSelector('text=De kiem tra SV05', { timeout: 10000 });
  record('Business E2E: Published exam visible in Đề kiểm tra', true);

  // 6. Business E2E: Support page renders
  await page.click('.sidebar .nav-item:has-text("Hỗ trợ")');
  await page.waitForSelector('h1:has-text("Hỗ trợ")', { timeout: 10000 });
  record('Business E2E: Support page renders', true);

  // 7. Responsive 1440 / 768 / 375
  await page.click('.sidebar .nav-item:has-text("Tổng quan")');
  await page.waitForTimeout(300);
  for (const vp of [{ w: 1440, h: 900 }, { w: 768, h: 1024 }, { w: 375, h: 812 }]) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    record(`Responsive ${vp.w}x${vp.h} no horizontal overflow`, !overflow);
    await page.screenshot({ path: `${SHOT_DIR}/sv05_overview_${vp.w}.png` });
  }

  record('Zero /api/v1/me/notes requests from FE', notesRequests.length === 0, notesRequests.join('; '));
  const unexpected401 = unauthorizedResponses.filter(x => !x.expectedInitialRefresh);
  record('Only pre-login /api/v1/auth/refresh may return 401', unexpected401.length === 0, JSON.stringify(unauthorizedResponses));
  record('Zero unexpected console errors', consoleErrors.length === 0, consoleErrors.join('; '));
  record('Zero HTTP 5xx', http5xx.length === 0, http5xx.join('; '));
} finally {
  await browser.close();
}

const failed = results.filter(r => !r.pass);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) process.exit(1);
