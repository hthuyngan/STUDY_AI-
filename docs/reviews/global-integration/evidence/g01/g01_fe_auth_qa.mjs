import { createRequire } from 'module';
import { mkdirSync } from 'fs';
const require = createRequire('D:/TN/package.json');
const { chromium } = require('playwright');

const BASE = process.env.FE_BASE_URL || 'http://127.0.0.1:5173';
const accounts = [
  { role: 'admin', email: process.env.G01_ADMIN_EMAIL, pass: process.env.G01_ADMIN_PASS, shell: '.sidebar', label: 'Quản trị viên' },
  { role: 'content', email: process.env.G01_CONTENT_EMAIL, pass: process.env.G01_CONTENT_PASS, shell: '.content-shell', label: 'Biên tập' },
  { role: 'teacher', email: process.env.G01_TEACHER_EMAIL, pass: process.env.G01_TEACHER_PASS, shell: '.teacher-shell', label: 'Giáo viên' },
  { role: 'learner', email: process.env.G01_LEARNER1_EMAIL, pass: process.env.G01_LEARNER1_PASS, shell: '.student-shell', label: 'Học sinh' },
];
for (const a of accounts) {
  if (!a.email || !a.pass) {
    console.error(`FAIL CLOSED: Missing env vars for role ${a.role}`);
    process.exit(1);
  }
}

const SHOT_DIR = 'docs/reviews/global-integration/evidence/g01/screenshots';
mkdirSync(SHOT_DIR, { recursive: true });
const results = [];
const http5xx = [];

function record(name, pass, detail = '') {
  results.push({ name, pass, detail });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}${detail ? ': ' + detail : ''}`);
}

const browser = await chromium.launch({ headless: true });

try {
  for (const acc of accounts) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.on('response', res => { if (res.status() >= 500) http5xx.push(`${res.status()} ${res.url()}`); });

    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', acc.email);
    await page.fill('input[type="password"]', acc.pass);
    await page.click('button[type="submit"]');
    await page.waitForSelector(acc.shell, { timeout: 15000 });
    record(`FE Login & Role Redirect (${acc.role})`, true);

    // Session restore on reload
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(acc.shell, { timeout: 15000 });
    record(`FE Session Restore on Reload (${acc.role})`, true);
    await page.screenshot({ path: `${SHOT_DIR}/g01_${acc.role}_shell.png` });

    // Logout
    await page.click('.account-trigger');
    await page.click('.account-menu button:has-text("Đăng xuất")');
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });
    record(`FE Logout (${acc.role})`, true);

    await context.close();
  }
  record('Zero HTTP 5xx across all 4 roles', http5xx.length === 0, http5xx.join('; '));
} finally {
  await browser.close();
}

const failed = results.filter(r => !r.pass);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) process.exit(1);
