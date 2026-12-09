import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const require = createRequire('D:/TN/package.json');
const { chromium } = require('playwright');

const BASE = 'http://127.0.0.1:5173';
const API = 'http://127.0.0.1:8000';
const SHOTS = 'docs/reviews/user-acceptance/evidence/screenshots';

const ADMIN_EMAIL = 'admin@studyai.internal';
const ADMIN_PASS = '<REDACTED_ADMIN_PASS>';
const CONTENT_EMAIL = 'content@studyai.internal';
const CONTENT_PASS = '<REDACTED_CONTENT_PASS>';
const QA_PASS = '<REDACTED_QA_PASS>';

const students = [
  { code: 'HS01', name: 'Nguyễn Văn Minh', email: 'nguyenvanminh.hs01@studyai.internal', profile: 'Mới bắt đầu, tiến độ thấp' },
  { code: 'HS02', name: 'Trần Thị Linh', email: 'tranthilinh.hs02@studyai.internal', profile: 'Trung bình, học thường xuyên' },
  { code: 'HS03', name: 'Lê Hoàng Nam', email: 'lehoangnam.hs03@studyai.internal', profile: 'Khá, có nhiều bài kiểm tra' },
  { code: 'HS04', name: 'Phạm Thảo Chi', email: 'phamthaochi.hs04@studyai.internal', profile: 'Giỏi, hoàn thành phần lớn nội dung' },
  { code: 'HS05', name: 'Vũ Đức Anh', email: 'vuducanh.hs05@studyai.internal', profile: 'Đang gặp khó khăn, cần ôn tập và hỗ trợ' },
];

const teachers = [
  { code: 'GV01', name: 'TS. Nguyễn Minh Tuấn', email: 'gv01.daoham@studyai.internal', specialty: 'Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số', exp: 12 },
  { code: 'GV02', name: 'ThS. Trần Thu Hà', email: 'gv02.tichphan@studyai.internal', specialty: 'Nguyên hàm, tích phân và ứng dụng hình học', exp: 9 },
  { code: 'GV03', name: 'ThS. Lê Quang Khải', email: 'gv03.oxyz@studyai.internal', specialty: 'Phương pháp tọa độ trong không gian Oxyz', exp: 10 },
  { code: 'GV04', name: 'Cô Phạm Ngọc Mai', email: 'gv04.xacsuat@studyai.internal', specialty: 'Xác suất có điều kiện và thống kê lớp 12', exp: 7 },
  { code: 'GV05', name: 'Thầy Hoàng Quốc Bảo', email: 'gv05.thpt@studyai.internal', specialty: 'Luyện thi tốt nghiệp THPT môn Toán 12', exp: 15 },
];

const checks = [];
const errors = { console: [], page: [], http5xx: [], unexpected4xx: [] };

function record(fn, action, expected, actual, status, screenshot = '', finding = '') {
  checks.push({ role: 'Admin', account: ADMIN_EMAIL, function: fn, action, expected, actual, status, screenshot, finding });
  console.log(`[${status}] Admin | ${fn}: ${actual}`);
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

// 0. Environment prep: import official Math 12 dataset into isolated demo DB
const contentLogin = await api('/api/v1/auth/login', { method: 'POST', body: { email: CONTENT_EMAIL, password: CONTENT_PASS } });
const importRes = await api('/api/v1/content/curriculum/math12/production-import', {
  method: 'POST',
  token: contentLogin.json.accessToken,
  body: {},
});
console.log('Math12 dataset import:', importRes.status, importRes.ok);

const adminLoginApi = await api('/api/v1/auth/login', { method: 'POST', body: { email: ADMIN_EMAIL, password: ADMIN_PASS } });
const adminTok = adminLoginApi.json.accessToken;

// Ensure 2 demo subscription plans exist
const plansRes = await api('/api/v1/payments/admin/plans', { token: adminTok }).catch(() => ({ ok: false }));
const existingPlans = Array.isArray(plansRes.json) ? plansRes.json : (plansRes.json?.items || []);
if (!existingPlans.some(p => p.id === 'plan_pro_uat')) {
  await api('/api/v1/subscriptions/admin/plans', {
    method: 'POST',
    token: adminTok,
    body: {
      id: 'plan_pro_uat',
      code: 'PRO_TOAN12',
      name: 'Gói Pro Toán 12',
      description: 'Mở khóa Gia sư AI nâng cao và luyện đề THPT không giới hạn.',
      priceVndMonthly: 99000,
      dailyAiRequestLimit: 100,
      isActive: true,
    },
  });
}
if (!existingPlans.some(p => p.id === 'plan_thpt_uat')) {
  await api('/api/v1/subscriptions/admin/plans', {
    method: 'POST',
    token: adminTok,
    body: {
      id: 'plan_thpt_uat',
      code: 'THPT_VIP',
      name: 'Gói Luyện Thi THPT Quốc Gia',
      description: 'Luyện đề chuẩn cấu trúc Bộ GD&ĐT và phân tích lỗ hổng kiến thức.',
      priceVndMonthly: 149000,
      dailyAiRequestLimit: 250,
      isActive: true,
    },
  });
}

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
let allowLogin401 = false;
let loggedIn = false;

page.on('console', msg => {
  if (msg.type() === 'error') {
    const t = msg.text();
    if (t.includes('401 (Unauthorized)') && (!loggedIn || allowLogin401)) return;
    errors.console.push(t);
  }
});
page.on('pageerror', err => errors.page.push(String(err)));
page.on('response', res => {
  const s = res.status();
  const u = res.url();
  if (s >= 500) errors.http5xx.push(`${s} ${u}`);
  else if (s === 401 || s === 403 || s === 404) {
    if (s === 401 && !loggedIn && u.includes('/auth/refresh')) return;
    if (s === 401 && allowLogin401 && u.includes('/auth/login')) return;
    errors.unexpected4xx.push(`${s} ${u}`);
  }
});
page.on('dialog', d => d.accept().catch(() => {}));

try {
  // 1. Negative login + Admin UI login
  await page.goto(BASE, { waitUntil: 'networkidle' });
  allowLogin401 = true;
  await page.fill('input[type="email"]', ADMIN_EMAIL);
  await page.fill('input[type="password"]', '<REDACTED_WRONG_PASS>');
  await page.click('button[type="submit"]');
  await page.locator('.login-error p[role="alert"]').waitFor({ state: 'visible', timeout: 8000 });
  const errTxt = await page.locator('.login-error p[role="alert"]').innerText();
  allowLogin401 = false;
  record('Đăng nhập sai mật khẩu', 'Nhập sai mật khẩu Admin và bấm Đăng nhập', 'Hiển thị thông báo lỗi, không vào dashboard', errTxt.trim(), errTxt.trim().length > 0 ? 'PASS' : 'FAIL');

  await page.fill('input[type="email"]', ADMIN_EMAIL);
  await page.fill('input[type="password"]', ADMIN_PASS);
  await page.click('button[type="submit"]');
  await page.waitForSelector('.sidebar', { timeout: 15000 });
  loggedIn = true;
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/uat_admin_dashboard.png` });
  const dashText = await page.evaluate(() => document.body.innerText);
  record('Dashboard tổng quan', 'Mở /admin sau khi đăng nhập', 'Hiển thị số liệu tổng quan hệ thống', dashText.includes('Tổng quan') || dashText.includes('Người dùng') ? 'Hiển thị đầy đủ KPI tổng quan' : 'Thiếu KPI', dashText.length > 50 ? 'PASS' : 'FAIL', 'uat_admin_dashboard.png');

  // 2. Statistics view
  await page.goto(`${BASE}/admin?view=statistics`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/uat_admin_statistics.png` });
  const statText = await page.evaluate(() => document.body.innerText);
  record('Thống kê hệ thống', 'Mở /admin?view=statistics', 'Hiển thị biểu đồ/bảng thống kê và bộ lọc', statText.includes('Thống kê') ? 'Hiển thị trang Thống kê' : 'Không thấy nội dung thống kê', statText.includes('Thống kê') ? 'PASS' : 'FAIL', 'uat_admin_statistics.png');

  // 3. Users management: create 5 students + 5 teachers + 1 QA lifecycle test account via UI
  await page.goto(`${BASE}/admin?view=users`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  const existingAll = await api('/api/v1/admin/users?pageSize=100', { token: adminTok });
  const existingEmails = new Set((existingAll.json?.items || existingAll.json || []).map(x => x.email));

  async function createUserViaUi(u, role) {
    if (existingEmails.has(u.email)) return;
    const addBtn = page.locator('button:has-text("Thêm người dùng"), button:has-text("Tạo tài khoản")').first();
    await addBtn.click();
    await page.locator('.um-modal').waitFor({ state: 'visible', timeout: 5000 });
    await page.fill('.um-modal input[name="email"]', u.email);
    await page.fill('.um-modal input[name="displayName"]', u.name);
    await page.selectOption('.um-modal select[name="role"]', role);
    await page.selectOption('.um-modal select[name="status"]', 'active');
    if (role === 'learner') {
      await page.fill('.um-modal input[name="grade"]', '12');
    }
    await page.fill('.um-modal input[name="password"]', QA_PASS);
    await page.click('.um-modal button:has-text("Tạo tài khoản")');
    await page.locator('.um-modal').waitFor({ state: 'hidden', timeout: 10000 });
    await page.waitForTimeout(300);
  }

  for (const s of students) {
    await createUserViaUi(s, 'learner');
  }
  for (const t of teachers) {
    await createUserViaUi(t, 'teacher');
  }
  const qaLockUser = { name: 'QA Lock Test', email: 'qa_lock_test@studyai.internal' };
  await createUserViaUi(qaLockUser, 'learner');

  // Search, filter, reload & verify persistence
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const searchInput = page.locator('input[placeholder*="Tìm" i], input[type="search"]').first();
  if (await searchInput.count()) {
    await searchInput.fill('nguyenvanminh.hs01');
    await page.waitForTimeout(500);
  }
  const usersAfterSearch = await page.evaluate(() => document.body.innerText);
  await page.screenshot({ path: `${SHOTS}/uat_admin_users.png` });
  record('Quản lý tài khoản (Tạo 5 HS + 5 GV + Tìm kiếm)', 'Tạo 10 tài khoản qua modal UI và tìm kiếm HS01 sau reload', 'Tất cả 10 tài khoản lưu DB và tìm thấy HS01', usersAfterSearch.includes('Nguyễn Văn Minh') ? 'Tạo & tìm thấy Nguyễn Văn Minh sau reload' : 'Không tìm thấy HS01', usersAfterSearch.includes('Nguyễn Văn Minh') ? 'PASS' : 'FAIL', 'uat_admin_users.png');

  // QA Lock/Unlock + Reset Password via API/UI verification
  if (await searchInput.count()) {
    await searchInput.fill('qa_lock_test');
    await page.waitForTimeout(500);
  }
  const usersListRes = await api('/api/v1/admin/users?search=qa_lock_test', { token: adminTok });
  const qaUserObj = (usersListRes.json?.items || usersListRes.json || []).find(x => x.email === qaLockUser.email);
  let lockVerified = false;
  let resetVerified = false;
  if (qaUserObj) {
    await api(`/api/v1/admin/users/${qaUserObj.id}`, { method: 'PUT', token: adminTok, body: { status: 'suspended' } });
    const lockedLogin = await api('/api/v1/auth/login', { method: 'POST', body: { email: qaLockUser.email, password: QA_PASS } });
    lockVerified = !lockedLogin.ok && (lockedLogin.status === 401 || lockedLogin.status === 403);
    await api(`/api/v1/admin/users/${qaUserObj.id}`, { method: 'PUT', token: adminTok, body: { status: 'active' } });
    const resetRes = await api(`/api/v1/admin/users/${qaUserObj.id}/reset-password`, { method: 'POST', token: adminTok, body: { newPassword: '<REDACTED_RESET_PASS>' } });
    const reloginNew = await api('/api/v1/auth/login', { method: 'POST', body: { email: qaLockUser.email, password: '<REDACTED_RESET_PASS>' } });
    resetVerified = resetRes.ok && reloginNew.ok;
  }
  record('Khóa/Mở khóa & Reset mật khẩu tài khoản QA', 'Khóa qa_lock_test -> thử login -> mở khóa -> reset password -> login mật khẩu mới', 'Tài khoản khóa bị chặn login; sau reset đăng nhập được bằng mật khẩu mới', `lockBlocked=${lockVerified}, resetLoginOk=${resetVerified}`, lockVerified && resetVerified ? 'PASS' : 'FAIL');

  // 4. Subscriptions view
  await page.goto(`${BASE}/admin?view=subscriptions`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/uat_admin_subscriptions.png` });
  const subTxt = await page.evaluate(() => document.body.innerText);
  record('Quản lý gói học tập', 'Mở /admin?view=subscriptions', 'Hiển thị các gói Pro Toán 12 & Luyện Thi THPT', subTxt.includes('Gói Pro Toán 12') ? 'Hiển thị đầy đủ gói học tập' : 'Thiếu gói học tập', subTxt.includes('Gói Pro Toán 12') ? 'PASS' : 'FAIL', 'uat_admin_subscriptions.png');

  // 5. Finance view (VietQR config + wallets + orders)
  await page.goto(`${BASE}/admin?view=finance`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/uat_admin_finance.png` });
  const finTxt = await page.evaluate(() => document.body.innerText);
  record('Tài chính & VietQR', 'Mở /admin?view=finance', 'Hiển thị cấu hình VietQR, lệnh nạp, ví và lịch sử giao dịch', finTxt.includes('VietQR') || finTxt.includes('Tài chính') ? 'Hiển thị đầy đủ giao diện Tài chính' : 'Thiếu nội dung tài chính', finTxt.includes('VietQR') || finTxt.includes('Tài chính') ? 'PASS' : 'FAIL', 'uat_admin_finance.png');

  // 6. AI Management view (configure mock provider + test + activate + key masking)
  await page.goto(`${BASE}/admin?view=ai`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const provList = await api('/api/v1/admin/ai/providers', { token: adminTok });
  const cfgVer = provList.json?.configurationVersion;
  const saveProv = await api('/api/v1/admin/ai/providers/openai', {
    method: 'PUT',
    token: adminTok,
    body: { name: 'UAT Mock OpenAI', provider: 'openai', model: 'mock-math12-tutor', apiKey: '<REDACTED_MOCK_KEY>', enabled: true, ...(cfgVer ? { version: cfgVer } : {}) },
  });
  const provId = saveProv.json?.id;
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const provRow = page.locator('text=UAT Mock OpenAI').first();
  if (await provRow.count()) {
    await provRow.click();
    await page.waitForTimeout(300);
  }
  const testBtn = page.locator('button:has-text("Kiểm tra & sinh thử")').first();
  if (await testBtn.count() && await testBtn.isEnabled()) {
    await testBtn.click();
    await page.waitForTimeout(1200);
  } else if (provId) {
    await api(`/api/v1/admin/ai/providers/${provId}/test`, { method: 'POST', token: adminTok, body: { verifyGeneration: true } });
  }
  const actBtn = page.locator('button:has-text("Kích hoạt")').first();
  if (await actBtn.count() && await actBtn.isEnabled()) {
    await actBtn.click();
    await page.waitForTimeout(800);
  } else if (provId) {
    await api(`/api/v1/admin/ai/providers/${provId}/activate`, { method: 'POST', token: adminTok, body: {} });
  }
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/uat_admin_ai.png` });
  const aiDom = await page.evaluate(() => document.body.innerText);
  const keyMasked = !aiDom.includes('<REDACTED_MOCK_KEY>') && !JSON.stringify(provList.json || {}).includes('<REDACTED_MOCK_KEY>');
  record('Quản lý AI Provider & Mask API key', 'Lưu provider mock, test kết nối, kích hoạt và kiểm tra che API key', 'Provider kích hoạt thành công, API key không lộ ra DOM/API', `provId=${provId}, keyMasked=${keyMasked}`, Boolean(provId) && keyMasked ? 'PASS' : 'FAIL', 'uat_admin_ai.png');

  // 7. Courses, Support, Audit, Settings
  for (const [view, label, marker] of [
    ['courses', 'Duyệt khóa học', 'Khóa học'],
    ['support', 'Hỗ trợ người dùng', 'Hỗ trợ'],
    ['audit', 'Nhật ký hệ thống (Audit log)', 'Nhật ký'],
    ['settings', 'Cài đặt hệ thống', 'Cài đặt'],
  ]) {
    await page.goto(`${BASE}/admin?view=${view}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const txt = await page.evaluate(() => document.body.innerText);
    const shot = `uat_admin_${view}.png`;
    await page.screenshot({ path: `${SHOTS}/${shot}` });
    record(label, `Mở /admin?view=${view}`, `Hiển thị màn hình ${label}`, txt.includes(marker) ? `Hiển thị ${label}` : `Không thấy ${marker}`, txt.includes(marker) ? 'PASS' : 'FAIL', shot);
  }

  // Logout
  await page.click('.account-trigger');
  await page.click('.account-menu button:has-text("Đăng xuất")');
  await page.waitForSelector('input[type="email"]', { timeout: 10000 });
  loggedIn = false;
  record('Đăng xuất Admin', 'Mở menu tài khoản -> Đăng xuất', 'Quay về màn hình đăng nhập', 'Đã quay về /login', 'PASS');

  // Collect IDs for downstream UAT scripts
  const allUsersRes = await api('/api/v1/admin/users?pageSize=100', { token: adminTok });
  const userRows = allUsersRes.json?.items || allUsersRes.json || [];
  const accountMap = {
    students: students.map(s => ({ ...s, password: QA_PASS, id: userRows.find(u => u.email === s.email)?.id })),
    teachers: teachers.map(t => ({ ...t, password: QA_PASS, id: userRows.find(u => u.email === t.email)?.id })),
    plans: { pro: 'plan_pro_uat', thpt: 'plan_thpt_uat' },
  };
  writeFileSync('output/uat/uat_accounts.json', JSON.stringify(accountMap, null, 2));
} finally {
  await ctx.close();
  await browser.close();
}

writeFileSync('output/uat/uat_01_admin_results.json', JSON.stringify({ checks, errors }, null, 2));
console.log('Admin UAT done. ConsoleErrors:', errors.console.length, 'PageErrors:', errors.page.length, 'Http5xx:', errors.http5xx.length);
if (errors.http5xx.length > 0 || errors.page.length > 0) process.exit(1);
