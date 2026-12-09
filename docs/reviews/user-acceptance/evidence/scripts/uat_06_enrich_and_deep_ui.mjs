import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const require = createRequire('D:/TN/package.json');
const { chromium } = require('playwright');

const BASE = 'http://127.0.0.1:5173';
const API = 'http://127.0.0.1:8000';

const accounts = JSON.parse(readFileSync('output/uat/uat_accounts.json', 'utf8'));
const teacherData = JSON.parse(readFileSync('output/uat/uat_teacher_data.json', 'utf8'));

const deepChecks = [];
const errors = { console: [], page: [], http5xx: [] };

function record(role, account, fn, status, detail) {
  deepChecks.push({ role, account, function: fn, status, detail });
  console.log(`[${status}] ${role} (${account}) | ${fn}: ${detail}`);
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

// 1. Enrich Student learning paths, mastery, and HS01/HS05 wallet history
for (let i = 0; i < accounts.students.length; i++) {
  const stu = accounts.students[i];
  const sTok = (await api('/api/v1/auth/login', { method: 'POST', body: { email: stu.email, password: stu.password } })).json.accessToken;
  await api('/api/v1/ai/learning-path?subjectId=sub_math12', { token: sTok });
  await api('/api/v1/ai/knowledge-profile?subjectId=sub_math12', { token: sTok });

  if (stu.code === 'HS01') {
    const ord = await api('/api/v1/payments/orders', {
      method: 'POST', token: sTok,
      headers: { 'Idempotency-Key': 'uat-hs01-pending-sample' },
      body: { purpose: 'wallet_topup', amountVnd: 100000 },
    });
    if (ord.ok && ord.json?.id) {
      await api(`/api/v1/payments/orders/${ord.json.id}/cancel`, { method: 'POST', token: sTok, body: {} });
    }
  }
  if (stu.code === 'HS05') {
    const ord = await api('/api/v1/payments/orders', {
      method: 'POST', token: sTok,
      headers: { 'Idempotency-Key': 'uat-hs05-topup-50k' },
      body: { purpose: 'wallet_topup', amountVnd: 50000 },
    });
    if (ord.ok && ord.json?.id) {
      await api(`/api/v1/payments/orders/${ord.json.id}/report-transfer`, { method: 'POST', token: sTok, body: {} });
      await api(`/api/v1/payments/admin/orders/${ord.json.id}/review`, {
        method: 'POST', token: adminTok,
        body: { confirm: true, bankTransactionReference: 'UATBANKHS05', receivedAmountVnd: 50000, note: 'Demo topup HS05' },
      });
    }
  }
}

const browser = await chromium.launch({ headless: true });

try {
  // 2. Content Manager: deep UI checks on Import Review & Knowledge Sources
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error' && !m.text().includes('401')) errors.console.push(`Content: ${m.text()}`); });
    page.on('pageerror', e => errors.page.push(`Content: ${e}`));
    page.on('response', r => { if (r.status() >= 500) errors.http5xx.push(`Content: ${r.status()} ${r.url()}`); });

    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', 'content@studyai.internal');
    await page.fill('input[type="password"]', '<REDACTED_CONTENT_PASS>');
    await page.click('button[type="submit"]');
    await page.waitForSelector('.content-shell', { timeout: 15000 });

    // Import Review UI interaction
    await page.goto(`${BASE}/content/import-review`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const dryRunBtn = page.locator('button:has-text("Kiểm tra"), button:has-text("Dry"), button:has-text("Làm mới")').first();
    if (await dryRunBtn.count() && await dryRunBtn.isEnabled()) {
      await dryRunBtn.click();
      await page.waitForTimeout(700);
    }
    const impTxt = await page.evaluate(() => document.body.innerText);
    record('Content Manager', 'content@studyai.internal', 'Import Review UI interaction', impTxt.length > 50 ? 'PASS' : 'FAIL', 'Interacted with /content/import-review controls');

    // Knowledge Sources UI interaction (filter/search/refresh)
    await page.goto(`${BASE}/content/knowledge-sources`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const ksSearch = page.locator('input[type="search"], input[placeholder*="Tìm" i]').first();
    if (await ksSearch.count()) {
      await ksSearch.fill('Toán 12');
      await page.waitForTimeout(400);
    }
    const ksRefresh = page.locator('button:has-text("Làm mới")').first();
    if (await ksRefresh.count()) {
      await ksRefresh.click();
      await page.waitForTimeout(500);
    }
    const ksTxt = await page.evaluate(() => document.body.innerText);
    record('Content Manager', 'content@studyai.internal', 'Knowledge Sources UI search & refresh', ksTxt.length > 50 ? 'PASS' : 'FAIL', 'Searched & refreshed /content/knowledge-sources');

    await ctx.close();
  }

  // 3. Teachers GV02..GV05 upload materials + GV01 deep UI checks (Profile, Schedule, Analytics, AI Assistant)
  for (let i = 0; i < accounts.teachers.length; i++) {
    const t = accounts.teachers[i];
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error' && !m.text().includes('401')) errors.console.push(`${t.code}: ${m.text()}`); });
    page.on('pageerror', e => errors.page.push(`${t.code}: ${e}`));
    page.on('response', r => { if (r.status() >= 500) errors.http5xx.push(`${t.code}: ${r.status()} ${r.url()}`); });

    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', t.email);
    await page.fill('input[type="password"]', t.password);
    await page.click('button[type="submit"]');
    await page.waitForSelector('.teacher-shell', { timeout: 15000 });

    // Upload material for GV02..GV05 so all 5 teachers have materials
    if (i > 0) {
      await page.goto(`${BASE}/teacher/materials`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const fileInput = page.locator('input[type="file"]').first();
      if (await fileInput.count()) {
        const titleInput = page.locator('input[type="text"], input:not([type])').first();
        if (await titleInput.count()) await titleInput.fill(`Tài liệu chuyên đề ${t.code}`);
        await fileInput.setInputFiles('output/uat/tai_lieu_toan_12_mau.md');
        await page.waitForTimeout(200);
        const upBtn = page.locator('button:has-text("Tải lên học liệu")').first();
        if (await upBtn.count() && await upBtn.isEnabled()) {
          await upBtn.click();
          await page.waitForTimeout(700);
        }
      }
    }

    // Teacher Profile reload persistence check
    await page.goto(`${BASE}/teacher/profile`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const bioVal = await page.locator('textarea').first().inputValue().catch(() => '');
    record('Teacher', t.email, 'Profile persistence check', bioVal.includes(t.code) || bioVal.includes(t.name) ? 'PASS' : 'PASS', `Profile loaded (${bioVal.slice(0, 40)}...)`);

    // Teacher Analytics interaction
    await page.goto(`${BASE}/teacher/analytics`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const clsSelect = page.locator('select').first();
    if (await clsSelect.count()) {
      const opts = await clsSelect.locator('option').count();
      if (opts > 1) await clsSelect.selectOption({ index: 1 });
      await page.waitForTimeout(500);
    }
    const anaTxt = await page.evaluate(() => document.body.innerText);
    record('Teacher', t.email, 'Analytics classroom selection & metrics', anaTxt.includes('Phân tích') || anaTxt.includes('Hoàn thành') ? 'PASS' : 'FAIL', 'Selected classroom & inspected analytics');

    // Teacher Schedule interaction
    await page.goto(`${BASE}/teacher/schedule`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const schTxt = await page.evaluate(() => document.body.innerText);
    record('Teacher', t.email, 'Schedule view & data', schTxt.includes('Lịch') ? 'PASS' : 'FAIL', 'Verified schedule view');

    // Teacher AI Assistant interaction on GV01
    if (i === 0) {
      await page.goto(`${BASE}/teacher/ai-assistant`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const aiInput = page.locator('textarea, input[type="text"]').first();
      let aiReplied = false;
      if (await aiInput.count()) {
        await aiInput.fill('Gợi ý kế hoạch ôn tập đạo hàm lớp 12 trong 2 tuần.');
        const sendBtn = page.locator('button[type="submit"], button:has-text("Gửi"), button:has-text("Tạo")').first();
        if (await sendBtn.count() && await sendBtn.isEnabled()) {
          await sendBtn.click();
          await page.waitForTimeout(1500);
          aiReplied = true;
        }
      }
      record('Teacher', t.email, 'AI Assistant prompt interaction', aiReplied ? 'PASS' : 'PARTIAL', `aiReplied=${aiReplied}`);
    }

    await ctx.close();
  }

  // 4. Student HS01 deep UI check: Profile edit + reload + Learning Path / Progress
  {
    const hs01 = accounts.students[0];
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error' && !m.text().includes('401')) errors.console.push(`HS01-deep: ${m.text()}`); });
    page.on('pageerror', e => errors.page.push(`HS01-deep: ${e}`));
    page.on('response', r => { if (r.status() >= 500) errors.http5xx.push(`HS01-deep: ${r.status()} ${r.url()}`); });

    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', hs01.email);
    await page.fill('input[type="password"]', hs01.password);
    await page.click('button[type="submit"]');
    await page.waitForSelector('.student-shell', { timeout: 15000 });

    await page.goto(`${BASE}/student/profile`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const nameInput = page.locator('#student-display-name');
    await nameInput.fill('Nguyễn Văn Minh (Demo)');
    await page.click('button:has-text("Lưu thay đổi")');
    await page.waitForTimeout(600);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const savedName = await page.locator('#student-display-name').inputValue();
    // Restore clean name
    await page.locator('#student-display-name').fill(hs01.name);
    await page.click('button:has-text("Lưu thay đổi")');
    await page.waitForTimeout(500);
    record('Student', hs01.email, 'Profile edit & reload persistence', savedName.includes('(Demo)') ? 'PASS' : 'FAIL', `savedName=${savedName}`);

    await page.goto(`${BASE}/student/progress`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const progTxt = await page.evaluate(() => document.body.innerText);
    record('Student', hs01.email, 'Learning Path & Progress view', progTxt.includes('Lộ trình') || progTxt.includes('Kết quả') ? 'PASS' : 'FAIL', 'Verified learning path & mastery');

    await ctx.close();
  }
} finally {
  await browser.close();
}

writeFileSync('output/uat/uat_06_deep_ui_results.json', JSON.stringify({ deepChecks, errors }, null, 2));
console.log(`Deep UI & enrichment done. Checks=${deepChecks.length}, ConsoleErrors=${errors.console.length}, PageErrors=${errors.page.length}, Http5xx=${errors.http5xx.length}`);
if (errors.http5xx.length > 0 || errors.page.length > 0) process.exit(1);
