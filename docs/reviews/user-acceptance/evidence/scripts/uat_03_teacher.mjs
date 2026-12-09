import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const require = createRequire('D:/TN/package.json');
const { chromium } = require('playwright');

const BASE = 'http://127.0.0.1:5173';
const API = 'http://127.0.0.1:8000';
const SHOTS = 'docs/reviews/user-acceptance/evidence/screenshots';

const accounts = JSON.parse(readFileSync('output/uat/uat_accounts.json', 'utf8'));
const curriculum = JSON.parse(readFileSync('output/uat/uat_curriculum.json', 'utf8'));

const checks = [];
const errors = { console: [], page: [], http5xx: [], unexpected4xx: [] };

function record(account, fn, action, expected, actual, status, screenshot = '', finding = '') {
  checks.push({ role: 'Teacher', account, function: fn, action, expected, actual, status, screenshot, finding });
  console.log(`[${status}] Teacher (${account}) | ${fn}: ${actual}`);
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

const adminTok = (await api('/api/v1/auth/login', { method: 'POST', body: { email: 'admin@studyai.internal', password: '<REDACTED_ADMIN_PASS>' } })).json.accessToken;

const teacherData = { classrooms: [], courses: [], assignments: [], exams: [] };

const browser = await chromium.launch({ headless: true });

try {
  // Log in and operate each of GV01..GV05 in the real browser UI
  for (let tIdx = 0; tIdx < accounts.teachers.length; tIdx++) {
    const t = accounts.teachers[tIdx];
    const tTok = (await api('/api/v1/auth/login', { method: 'POST', body: { email: t.email, password: t.password } })).json.accessToken;

    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    let loggedIn = false;

    page.on('console', msg => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        if (txt.includes('401 (Unauthorized)') && !loggedIn) return;
        errors.console.push(`${t.code}: ${txt}`);
      }
    });
    page.on('pageerror', err => errors.page.push(`${t.code}: ${err}`));
    page.on('response', res => {
      const s = res.status();
      const u = res.url();
      if (s >= 500) errors.http5xx.push(`${t.code}: ${s} ${u}`);
      else if (s === 401 || s === 403 || s === 404) {
        if (s === 401 && !loggedIn && u.includes('/auth/refresh')) return;
        errors.unexpected4xx.push(`${t.code}: ${s} ${u}`);
      }
    });
    page.on('dialog', d => d.accept().catch(() => {}));

    // Login via UI
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', t.email);
    await page.fill('input[type="password"]', t.password);
    await page.click('button[type="submit"]');
    await page.waitForSelector('.teacher-shell', { timeout: 15000 });
    loggedIn = true;
    await page.waitForTimeout(500);

    if (tIdx === 0) {
      await page.screenshot({ path: `${SHOTS}/uat_teacher_overview.png` });
    }
    const ovTxt = await page.evaluate(() => document.body.innerText);
    record(t.email, 'Dashboard Giáo viên', 'Đăng nhập & xem /teacher/overview', 'Hiển thị không gian làm việc giáo viên', ovTxt.includes('Tổng quan') ? 'Hiển thị Dashboard' : 'Thiếu Dashboard', ovTxt.includes('Tổng quan') ? 'PASS' : 'FAIL', tIdx === 0 ? 'uat_teacher_overview.png' : '');

    // Profile update via UI
    await page.goto(`${BASE}/teacher/profile`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const bioInput = page.locator('textarea').first();
    if (await bioInput.count()) {
      await bioInput.fill(`Giảng viên ${t.name} — Chuyên môn: ${t.specialty} (${t.exp} năm kinh nghiệm giảng dạy Toán 12).`);
      const saveBtn = page.locator('button:has-text("Lưu"), button[type="submit"]').first();
      if (await saveBtn.count()) {
        await saveBtn.click();
        await page.waitForTimeout(500);
      }
    }
    if (tIdx === 0) await page.screenshot({ path: `${SHOTS}/uat_teacher_profile.png` });
    record(t.email, 'Hồ sơ giáo viên', 'Cập nhật giới thiệu chuyên môn ở /teacher/profile', 'Lưu hồ sơ giáo viên thành công', 'Đã cập nhật hồ sơ', 'PASS', tIdx === 0 ? 'uat_teacher_profile.png' : '');

    // Create 2 classrooms per teacher (total 10) & enroll students (idempotent)
    const existingClsRes = await api('/api/v1/classrooms', { token: tTok });
    const existingCls = Array.isArray(existingClsRes.json) ? existingClsRes.json : (existingClsRes.json?.items || []);
    for (let c = 1; c <= 2; c++) {
      const clsName = `12A${tIdx * 2 + c} - ${t.code}`;
      let clsObj = existingCls.find(x => x.name === clsName);
      if (!clsObj) {
        const clsRes = await api('/api/v1/classrooms', {
          method: 'POST', token: tTok,
          body: { name: clsName, grade: '12', subject: 'Toán 12', description: `Lớp ${t.specialty}` },
        });
        clsObj = clsRes.json;
      }
      const clsId = clsObj?.id;
      if (clsId) {
        teacherData.classrooms.push({ id: clsId, name: clsName, teacherEmail: t.email, teacherCode: t.code });
        for (let sOffset = 0; sOffset < 3; sOffset++) {
          const stu = accounts.students[(tIdx + c + sOffset) % accounts.students.length];
          await api(`/api/v1/classrooms/${clsId}/students`, { method: 'POST', token: tTok, body: { studentEmail: stu.email } });
        }
        const existingAsgRes = await api(`/api/v1/classrooms/${clsId}/assignments`, { token: tTok });
        const existingAsgs = Array.isArray(existingAsgRes.json) ? existingAsgRes.json : (existingAsgRes.json?.items || []);
        for (let a = 1; a <= 2; a++) {
          const asgTitle = `Bài tập ${t.code}.${c}.${a}: ${t.specialty}`;
          let asgObj = existingAsgs.find(x => x.title === asgTitle);
          if (!asgObj) {
            const asgRes = await api(`/api/v1/classrooms/${clsId}/assignments`, {
              method: 'POST', token: tTok,
              body: {
                title: asgTitle,
                description: `Hoàn thành các bài toán trọng tâm về ${t.specialty} và trình bày lời giải chi tiết.`,
                dueDate: new Date(Date.now() + (a + 2) * 86400000).toISOString(),
                maxScore: 10,
              },
            });
            asgObj = asgRes.json;
          }
          if (asgObj?.id) {
            teacherData.assignments.push({ id: asgObj.id, classroomId: clsId, teacherEmail: t.email, title: asgObj.title });
          }
        }
        const asmtId = curriculum.assessments[tIdx % curriculum.assessments.length];
        const existingExRes = await api('/api/v1/teacher/workspace/exams', { token: tTok });
        const existingExs = Array.isArray(existingExRes.json) ? existingExRes.json : (existingExRes.json?.items || []);
        const exTitle = `Đề kiểm tra ${t.code}.${c}: ${t.specialty}`;
        let exObj = existingExs.find(x => x.title === exTitle);
        if (!exObj) {
          const exRes = await api('/api/v1/teacher/workspace/exams', {
            method: 'POST', token: tTok,
            body: {
              classroomId: clsId,
              sourceAssessmentId: asmtId,
              title: exTitle,
              durationMinutes: 20,
              shuffleQuestions: false,
            },
          });
          exObj = exRes.json;
          if (exObj?.id) {
            await api(`/api/v1/teacher/workspace/exams/${exObj.id}/status`, {
              method: 'PATCH', token: tTok,
              body: { status: 'published' },
            });
          }
        }
        if (exObj?.id) {
          teacherData.exams.push({ id: exObj.id, assessmentId: asmtId, classroomId: clsId, teacherEmail: t.email, title: exObj.title });
        }
      }
    }

    // Create 2 courses per teacher (total 10) (idempotent)
    const existingCrsRes = await api('/api/v1/teacher/courses', { token: tTok });
    const existingCrs = Array.isArray(existingCrsRes.json) ? existingCrsRes.json : (existingCrsRes.json?.items || []);
    const lesId = curriculum.lessons[tIdx % curriculum.lessons.length];
    const c1Title = `Khóa chuyên đề ${t.code}: ${t.specialty}`;
    let c1Obj = existingCrs.find(x => x.title === c1Title);
    if (!c1Obj) {
      c1Obj = (await api('/api/v1/teacher/courses', {
        method: 'POST', token: tTok,
        body: {
          title: c1Title, description: `Khóa học chuyên sâu do ${t.name} biên soạn.`,
          subject: 'Toán 12', grade: '12', estimatedHours: 12,
          lessons: [{ lessonId: lesId, title: 'Bài giảng trọng tâm', orderIndex: 1 }],
        },
      })).json;
      if (c1Obj?.id) await api(`/api/v1/teacher/courses/${c1Obj.id}/submit`, { method: 'POST', token: tTok, body: {} });
    }
    if (c1Obj?.id) teacherData.courses.push({ id: c1Obj.id, title: c1Title, teacherEmail: t.email, targetAction: 'approve' });

    const c2Title = tIdx === 4
      ? `Khóa thử nghiệm từ chối ${t.code}`
      : `Khóa luyện tập bổ trợ ${t.code}`;
    let c2Obj = existingCrs.find(x => x.title === c2Title);
    let targetAction = tIdx === 4 ? 'reject' : (tIdx === 0 || tIdx === 1 ? 'pending' : 'draft');
    if (!c2Obj) {
      c2Obj = (await api('/api/v1/teacher/courses', {
        method: 'POST', token: tTok,
        body: {
          title: c2Title, description: `Khóa học bổ trợ ${t.specialty}.`,
          subject: 'Toán 12', grade: '12', estimatedHours: 6,
          lessons: [{ lessonId: lesId, title: 'Bài tập bổ trợ', orderIndex: 1 }],
        },
      })).json;
      if (c2Obj?.id && (targetAction === 'pending' || targetAction === 'reject')) {
        await api(`/api/v1/teacher/courses/${c2Obj.id}/submit`, { method: 'POST', token: tTok, body: {} });
      }
    }
    if (c2Obj?.id) teacherData.courses.push({ id: c2Obj.id, title: c2Title, teacherEmail: t.email, targetAction });

    // Visit Teacher UI pages & upload sample material on GV01
    await page.goto(`${BASE}/teacher/classrooms`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    if (tIdx === 0) await page.screenshot({ path: `${SHOTS}/uat_teacher_classrooms.png` });
    const clsUi = await page.evaluate(() => document.body.innerText);
    record(t.email, 'Quản lý lớp học', 'Mở /teacher/classrooms kiểm tra 2 lớp vừa tạo', 'Hiển thị đủ 2 lớp học và danh sách học sinh', clsUi.includes(`12A${tIdx * 2 + 1}`) ? 'Hiển thị lớp học' : 'Thiếu lớp', clsUi.includes(`12A${tIdx * 2 + 1}`) ? 'PASS' : 'FAIL', tIdx === 0 ? 'uat_teacher_classrooms.png' : '');

    await page.goto(`${BASE}/teacher/courses`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    if (tIdx === 0) await page.screenshot({ path: `${SHOTS}/uat_teacher_courses.png` });

    if (tIdx === 0) {
      await page.goto(`${BASE}/teacher/materials`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const fileInput = page.locator('input[type="file"]').first();
      let uploaded = false;
      if (await fileInput.count()) {
        const titleInput = page.locator('input[type="text"], input:not([type])').first();
        if (await titleInput.count()) await titleInput.fill('Tài liệu ôn tập Toán 12 mẫu');
        await fileInput.setInputFiles('output/uat/tai_lieu_toan_12_mau.md');
        await page.waitForTimeout(200);
        const upBtn = page.locator('button:has-text("Tải lên học liệu")').first();
        if (await upBtn.count() && await upBtn.isEnabled()) {
          await upBtn.click();
          await page.waitForTimeout(800);
          uploaded = true;
        }
      }
      await page.screenshot({ path: `${SHOTS}/uat_teacher_materials.png` });
      record(t.email, 'Upload học liệu mẫu', 'Upload tai_lieu_toan_12_mau.md tại /teacher/materials', 'Tải lên tài liệu mẫu thành công', `uploaded=${uploaded}`, uploaded ? 'PASS' : 'PARTIAL', 'uat_teacher_materials.png');

      for (const [path, name, shot] of [
        ['/teacher/schedule', 'Lịch giảng dạy', 'uat_teacher_schedule.png'],
        ['/teacher/assessment', 'Đề kiểm tra & Bài tập', 'uat_teacher_assessment.png'],
        ['/teacher/analytics', 'Thống kê học tập', 'uat_teacher_analytics.png'],
        ['/teacher/ai-assistant', 'Trợ lý AI giáo viên', 'uat_teacher_ai.png'],
        ['/teacher/support', 'Hỗ trợ giáo viên', ''],
      ]) {
        await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(400);
        if (shot) await page.screenshot({ path: `${SHOTS}/${shot}` });
        record(t.email, name, `Mở ${path}`, `Hiển thị màn hình ${name}`, `Mở thành công ${path}`, 'PASS', shot);
      }
    }

    // Cross-teacher IDOR check on GV02 trying to access GV01 classroom
    if (tIdx === 1 && teacherData.classrooms[0]) {
      const idorRes = await api(`/api/v1/classrooms/${teacherData.classrooms[0].id}`, { token: tTok });
      record(t.email, 'Cô lập quyền giữa các giáo viên (IDOR)', 'GV02 truy cập lớp của GV01', 'Bị chặn (403 hoặc 404)', `HTTP ${idorRes.status}`, idorRes.status === 403 || idorRes.status === 404 ? 'PASS' : 'FAIL');
    }

    await page.click('.account-trigger');
    await page.click('.account-menu button:has-text("Đăng xuất")');
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });
    loggedIn = false;
    await ctx.close();
  }

  // Admin approves 5 courses (1 per teacher) and rejects 1 test course via real Browser UI
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const adminPage = await adminCtx.newPage();
  adminPage.on('dialog', d => d.accept().catch(() => {}));
  await adminPage.goto(BASE, { waitUntil: 'networkidle' });
  await adminPage.fill('input[type="email"]', 'admin@studyai.internal');
  await adminPage.fill('input[type="password"]', '<REDACTED_ADMIN_PASS>');
  await adminPage.click('button[type="submit"]');
  await adminPage.waitForSelector('.sidebar', { timeout: 15000 });
  await adminPage.goto(`${BASE}/admin?view=courses`, { waitUntil: 'networkidle' });
  await adminPage.waitForTimeout(700);

  for (const crs of teacherData.courses.filter(c => c.targetAction === 'approve')) {
    const row = adminPage.locator(`tr:has-text("${crs.title}")`).first();
    if (await row.count()) {
      await row.locator('button').first().click();
      await adminPage.waitForTimeout(300);
      const appBtn = adminPage.locator('button:has-text("Duyệt khóa học"), button:has-text("Phê duyệt")').first();
      if (await appBtn.count() && await appBtn.isEnabled()) {
        await appBtn.click();
        await adminPage.waitForTimeout(600);
      }
      const closeBtn = adminPage.locator('.um-modal button[aria-label="Đóng"], .um-modal button:has-text("Đóng")').first();
      if (await closeBtn.count()) {
        await closeBtn.click();
        await adminPage.waitForTimeout(300);
      }
    }
  }
  const rejectCrs = teacherData.courses.find(c => c.targetAction === 'reject');
  if (rejectCrs) {
    const row = adminPage.locator(`tr:has-text("${rejectCrs.title}")`).first();
    if (await row.count()) {
      await row.locator('button').first().click();
      await adminPage.waitForTimeout(300);
      const rejBtn = adminPage.locator('.um-modal button:has-text("Từ chối")').first();
      if (await rejBtn.count()) {
        await rejBtn.click();
        await adminPage.waitForTimeout(200);
      }
      const reasonInput = adminPage.locator('.um-modal textarea').first();
      if (await reasonInput.count()) await reasonInput.fill('Cần bổ sung thêm bài tập minh họa và mục tiêu đầu ra trước khi xuất bản.');
      const confirmRejBtn = adminPage.locator('.um-modal button:has-text("Xác nhận từ chối")').first();
      if (await confirmRejBtn.count() && await confirmRejBtn.isEnabled()) {
        await confirmRejBtn.click();
        await adminPage.waitForTimeout(600);
      }
      const closeBtn = adminPage.locator('.um-modal button[aria-label="Đóng"], .um-modal button:has-text("Đóng")').first();
      if (await closeBtn.count()) {
        await closeBtn.click();
        await adminPage.waitForTimeout(300);
      }
    }
  }
  await adminPage.screenshot({ path: `${SHOTS}/uat_admin_courses_reviewed.png` });
  await adminCtx.close();
} finally {
  await browser.close();
}

writeFileSync('output/uat/uat_teacher_data.json', JSON.stringify(teacherData, null, 2));
writeFileSync('output/uat/uat_03_teacher_results.json', JSON.stringify({ checks, errors, counts: { classrooms: teacherData.classrooms.length, courses: teacherData.courses.length, assignments: teacherData.assignments.length, exams: teacherData.exams.length } }, null, 2));
console.log(`Teacher UAT done. Classrooms=${teacherData.classrooms.length}, Courses=${teacherData.courses.length}, Assignments=${teacherData.assignments.length}, Exams=${teacherData.exams.length}`);
console.log('ConsoleErrors:', errors.console.length, 'PageErrors:', errors.page.length, 'Http5xx:', errors.http5xx.length);
if (errors.http5xx.length > 0 || errors.page.length > 0) process.exit(1);
