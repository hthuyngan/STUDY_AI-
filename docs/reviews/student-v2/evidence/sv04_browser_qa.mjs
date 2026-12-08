import { createRequire } from 'module';
import { mkdirSync } from 'fs';
const require = createRequire('D:/TN/package.json');
const { chromium } = require('playwright');

const BASE = process.env.FE_BASE_URL || 'http://127.0.0.1:5173';
const EMAIL = process.env.TEST_LEARNER_EMAIL || 'learner@studyai.internal';
const PASSWORD = process.env.TEST_LEARNER_PASSWORD || 'Learner@123456';
const SHOT_DIR = 'docs/reviews/student-v2/evidence/screenshots';
mkdirSync(SHOT_DIR, { recursive: true });

const results = [];
const consoleErrors = [];
const http5xx = [];
const notesRequests = [];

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
    if (text.includes('401 (Unauthorized)')) return;
    consoleErrors.push(text);
  }
});
page.on('request', req => {
  if (req.url().includes('/api/v1/me/notes')) notesRequests.push(req.url());
});
page.on('response', res => {
  if (res.status() >= 500) http5xx.push(`${res.status()} ${res.url()}`);
});

try {
  // 1. Login as Learner
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForSelector('.student-shell', { timeout: 15000 });
  record('Login Learner', true);

  // 2. Sidebar has exactly 11 items & no Ghi chú
  const navTexts = await page.locator('.sidebar .nav-item').allInnerTexts();
  record('Sidebar has exactly 11 items', navTexts.length === 11, `${navTexts.length}: ${navTexts.join(' | ')}`);
  record('No Ghi chú in sidebar', !navTexts.some(t => t.toLowerCase().includes('ghi chú')));

  // 3. Legacy /student/notes redirects to /student/learn
  await page.goto(`${BASE}/student/notes`, { waitUntil: 'networkidle' });
  record('Legacy /student/notes redirects to /student/learn', page.url().includes('/student/learn'), page.url());

  // 4. Check merged workspaces & tabs
  for (const [navLabel, expectedTab] of [
    ['Luyện tập', 'Ôn lỗi sai'],
    ['Bài tập và kiểm tra', 'Đề kiểm tra'],
    ['Lộ trình và kết quả', 'Kết quả'],
    ['Gói học tập và ví', 'Ví'],
    ['Tài khoản', 'Bảo mật'],
  ]) {
    await page.click(`.sidebar .nav-item:has-text("${navLabel}")`);
    await page.waitForTimeout(300);
    const hasTab = await page.locator(`[role="tab"]:has-text("${expectedTab}")`).isVisible();
    record(`Merged workspace "${navLabel}" has tab "${expectedTab}"`, hasTab);
  }

  // 5. Courses & AI readiness & Classrooms & Support
  await page.click('.sidebar .nav-item:has-text("Khóa học")');
  await page.waitForTimeout(300);
  record('Khóa học page renders', await page.locator('h1:has-text("Khóa học")').isVisible());

  await page.click('.sidebar .nav-item:has-text("Gia sư AI")');
  await page.waitForTimeout(300);
  record('Gia sư AI page renders', await page.locator('h1:has-text("Gia sư AI")').isVisible());

  // 6. Responsive 1440 / 768 / 375
  await page.click('.sidebar .nav-item:has-text("Tổng quan")');
  await page.waitForTimeout(300);
  for (const vp of [{ w: 1440, h: 900 }, { w: 768, h: 1024 }, { w: 375, h: 812 }]) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    record(`Responsive ${vp.w}x${vp.h} no horizontal overflow`, !overflow);
    await page.screenshot({ path: `${SHOT_DIR}/sv04_overview_${vp.w}.png` });
  }

  record('Zero /api/v1/me/notes requests from FE', notesRequests.length === 0, notesRequests.join('; '));
  record('Zero unexpected console errors', consoleErrors.length === 0, consoleErrors.join('; '));
  record('Zero HTTP 5xx', http5xx.length === 0, http5xx.join('; '));
} finally {
  await browser.close();
}

const failed = results.filter(r => !r.pass);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) process.exit(1);
