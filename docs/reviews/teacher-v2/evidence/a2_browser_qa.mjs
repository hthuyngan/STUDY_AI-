import { createRequire } from 'module';
import { mkdirSync } from 'fs';
const require = createRequire('D:/TN/package.json');
const { chromium } = require('playwright');

const BASE = 'http://127.0.0.1:5173';
const SHOT_DIR = 'C:/Users/nguyen/.gemini/antigravity/brain/dde3c883-0996-4b11-91fb-3953aede8439/scratch/screenshots';
const teacherEmail = process.env.TEACHER_QA_EMAIL;
const teacherPassword = process.env.TEACHER_QA_PASSWORD;
if (!teacherEmail || !teacherPassword) {
  throw new Error('Set TEACHER_QA_EMAIL and TEACHER_QA_PASSWORD in the environment before running Browser QA.');
}
mkdirSync(SHOT_DIR, { recursive: true });

const results = [];
const consoleErrors = [];
const http5xx = [];
let loginSubmitted = false;
let expectedRefresh401Pending = 0;
const expectedRefreshUrl = new URL('/api/v1/auth/refresh', BASE).href;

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
    // Chromium's generic failed-resource entry has no URL; exempt only a matching
    // pre-login refresh response observed immediately before the console entry.
    if (text.includes('401 (Unauthorized)') && expectedRefresh401Pending > 0) {
      expectedRefresh401Pending--;
      return;
    }
    consoleErrors.push(text);
  }
});
page.on('response', res => {
  if (!loginSubmitted && res.status() === 401 && res.url() === expectedRefreshUrl) {
    expectedRefresh401Pending++;
  }
});
page.on('response', res => {
  if (res.status() >= 500) http5xx.push(`${res.status()} ${res.url()}`);
});

try {
  // 1. Login as Teacher A
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', teacherEmail);
  await page.fill('input[type="password"]', teacherPassword);
  loginSubmitted = true;
  await page.click('button[type="submit"]');
  await page.waitForSelector('.teacher-shell', { timeout: 15000 });
  record('Login Teacher A', true);

  // 2. Check unified sidebar
  const navTexts = await page.locator('.sidebar .nav-item').allInnerTexts();
  const hasUnified = navTexts.some(t => t.includes('Bài tập và kiểm tra'));
  record('Unified sidebar entry "Bài tập và kiểm tra"', hasUnified);

  // 3. Navigate to Bài tập và kiểm tra
  await page.click('.sidebar .nav-item:has-text("Bài tập và kiểm tra")');
  await page.waitForSelector('.teacher-assessment-workspace', { timeout: 10000 });
  const tabTexts = await page.locator('.teacher-assessment-tabs [role="tab"]').allInnerTexts();
  record('Three unified tabs rendered', tabTexts.length === 3 && tabTexts[0].includes('Bài đã giao') && tabTexts[1].includes('Bài nộp') && tabTexts[2].includes('Kết quả'));
  await page.screenshot({ path: `${SHOT_DIR}/r2_tab_assignments_1440.png` });

  // 4. Verify Exam row & Kiểm tra mới modal
  await page.waitForSelector('td:has-text("Kiem tra 15p Ham so")', { timeout: 10000 });
  record('Exam row rendered in Bài đã giao', true);
  await page.click('button:has-text("Kiểm tra mới")');
  await page.waitForSelector('.cm-modal', { timeout: 5000 });
  await page.screenshot({ path: `${SHOT_DIR}/r2_modal_new_exam_1440.png` });
  await page.locator('.cm-modal [aria-label="Đóng"]').click();
  record('Kiểm tra mới modal opens and closes cleanly', true);

  // 5. Switch to Bài nộp tab
  await page.click('[role="tab"]:has-text("Bài nộp")');
  await page.waitForTimeout(400);
  const subVisible = await page.locator('.teacher-submission-table, .content-inline-state, table').first().isVisible();
  record('Tab Bài nộp renders', subVisible);

  // 6. Switch to Kết quả tab
  await page.click('[role="tab"]:has-text("Kết quả")');
  await page.waitForTimeout(400);
  const resVisible = await page.locator('.teacher-grade-table, .teacher-exam-table, table').first().isVisible();
  record('Tab Kết quả renders', resVisible);
  await page.screenshot({ path: `${SHOT_DIR}/r2_tab_results_1440.png` });

  // 7. Legacy deep links
  for (const legacyPath of ['/teacher/assignments', '/teacher/grading', '/teacher/question-bank']) {
    await page.goto(`${BASE}${legacyPath}`, { waitUntil: 'networkidle' });
    const wsVisible = await page.locator('.teacher-assessment-workspace').isVisible();
    record(`Legacy route ${legacyPath} -> unified workspace`, wsVisible);
  }

  // 8. Responsive 1440 / 768 / 375
  for (const vp of [{ w: 1440, h: 900 }, { w: 768, h: 1024 }, { w: 375, h: 812 }]) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    record(`Responsive ${vp.w}x${vp.h} no horizontal page overflow`, !overflow);
    await page.screenshot({ path: `${SHOT_DIR}/r2_responsive_${vp.w}.png` });
  }

  record('Zero unexpected console errors', consoleErrors.length === 0, consoleErrors.join('; '));
  record('Zero HTTP 5xx', http5xx.length === 0, http5xx.join('; '));
} finally {
  await browser.close();
}

const failed = results.filter(r => !r.pass);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) process.exit(1);
