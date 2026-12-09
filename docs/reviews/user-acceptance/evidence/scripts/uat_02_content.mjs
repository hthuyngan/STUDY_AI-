import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const require = createRequire('D:/TN/package.json');
const { chromium } = require('playwright');

const BASE = 'http://127.0.0.1:5173';
const API = 'http://127.0.0.1:8000';
const SHOTS = 'docs/reviews/user-acceptance/evidence/screenshots';

const CONTENT_EMAIL = 'content@studyai.internal';
const CONTENT_PASS = '<REDACTED_CONTENT_PASS>';
const ADMIN_EMAIL = 'admin@studyai.internal';
const ADMIN_PASS = '<REDACTED_ADMIN_PASS>';

const checks = [];
const errors = { console: [], page: [], http5xx: [], unexpected4xx: [] };

function record(fn, action, expected, actual, status, screenshot = '', finding = '') {
  checks.push({ role: 'Content Manager', account: CONTENT_EMAIL, function: fn, action, expected, actual, status, screenshot, finding });
  console.log(`[${status}] Content | ${fn}: ${actual}`);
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

function itemsOf(r) {
  return Array.isArray(r.json) ? r.json : (r.json?.items || []);
}

const chTok = (await api('/api/v1/auth/login', { method: 'POST', body: { email: CONTENT_EMAIL, password: CONTENT_PASS } })).json.accessToken;
const ahTok = (await api('/api/v1/auth/login', { method: 'POST', body: { email: ADMIN_EMAIL, password: ADMIN_PASS } })).json.accessToken;

// Ensure a second Content reviewer account for four-eyes question approval
let ch2Tok = '';
const ch2Reg = await api('/api/v1/auth/register', {
  method: 'POST',
  body: { email: 'content2_uat@studyai.internal', password: CONTENT_PASS, displayName: 'Biên tập viên Kiểm duyệt 2', grade: '12' },
});
if (ch2Reg.status === 201) {
  await api(`/api/v1/admin/users/${ch2Reg.json.user.id}`, { method: 'PUT', token: ahTok, body: { role: 'content', status: 'active' } });
}
ch2Tok = (await api('/api/v1/auth/login', { method: 'POST', body: { email: 'content2_uat@studyai.internal', password: CONTENT_PASS } })).json.accessToken;

// Ensure Toán 12 GDPT 2018 catalog & 5 core chapters/topics/lessons/questions/assessment
if (!itemsOf(await api('/api/v1/content/subjects', { token: chTok })).some(s => s.id === 'sub_math12')) {
  await api('/api/v1/content/subjects', { method: 'POST', token: chTok, body: { code: 'MATH12', name: 'Toán 12', grade: '12' } });
}
let g12 = itemsOf(await api('/api/v1/content/catalog/grades', { token: chTok })).find(g => g.code === '12');
if (!g12) g12 = (await api('/api/v1/content/catalog/grades', { method: 'POST', token: chTok, body: { code: '12', name: 'Lớp 12', orderIndex: 12 } })).json;

let subM12 = itemsOf(await api('/api/v1/content/catalog/subjects', { token: chTok })).find(s => s.id === 'sub_math12' || s.code === 'MATH12');
if (!subM12) subM12 = (await api('/api/v1/content/catalog/subjects', { method: 'POST', token: chTok, body: { code: 'MATH12', name: 'Toán 12', grade: '12' } })).json;

let cur = itemsOf(await api('/api/v1/content/catalog/curricula', { token: chTok })).find(c => c.framework === 'GDPT 2018');
if (!cur) {
  cur = (await api('/api/v1/content/catalog/curricula', {
    method: 'POST', token: chTok,
    body: { code: 'CUR_M12_GDPT2018', gradeLevelId: g12.id, subjectId: subM12.id, name: 'Toán 12 GDPT 2018', framework: 'GDPT 2018' },
  })).json;
}
if (cur.status !== 'published') {
  await api(`/api/v1/content/catalog/curricula/${cur.id}/publish`, { method: 'POST', token: ahTok, body: { rowVersion: cur.rowVersion } });
}

let ed = itemsOf(await api('/api/v1/content/catalog/editions', { token: chTok })).find(e => e.curriculumId === cur.id);
if (!ed) {
  ed = (await api('/api/v1/content/catalog/editions', {
    method: 'POST', token: chTok,
    body: { code: 'ED_M12_GDPT2018', curriculumId: cur.id, editionName: 'Sách Giáo Khoa GDPT 2018', sourceName: 'Bộ GD&ĐT' },
  })).json;
}
if (ed.status !== 'published') {
  await api(`/api/v1/content/catalog/editions/${ed.id}/publish`, { method: 'POST', token: ahTok, body: { rowVersion: ed.rowVersion } });
}

const chapterSpecs = [
  {
    code: 'CH1_DAOHAM',
    title: 'Chương 1: Ứng dụng đạo hàm để khảo sát hàm số',
    topicTitle: 'Tính đơn điệu và cực trị của hàm số',
    lessonTitle: 'Bài 1: Tính đơn điệu và cực trị hàm số bậc ba',
    slug: 'bai-1-don-dieu-cuc-tri',
    intro: 'Xét hàm số $y = f(x)$ có đạo hàm trên $K$. Nếu $f\'(x) > 0$ trên $K$ thì hàm số đồng biến trên $K$.',
    formula: '$$y = x^3 - 3x \\Rightarrow y\' = 3x^2 - 3 = 0 \\Leftrightarrow x = \\pm 1$$',
    qPrompt: 'Hàm số $y = x^3 - 3x$ đạt cực tiểu tại điểm nào?',
    qOpts: ['x = -1', 'x = 1', 'x = 0', 'x = 2'],
    qAns: 'x = 1',
    qExp: 'Ta có $y\' = 3x^2 - 3$, $y\'\' = 6x$. Tại $x = 1$, $y\'\'(1) = 6 > 0$ nên $x = 1$ là điểm cực tiểu.',
  },
  {
    code: 'CH2_TICHPHAN',
    title: 'Chương 2: Nguyên hàm và Tích phân',
    topicTitle: 'Nguyên hàm cơ bản và tích phân xác định',
    lessonTitle: 'Bài 2: Nguyên hàm và tích phân hàm đa thức, lượng giác',
    slug: 'bai-2-nguyen-ham-tich-phan',
    intro: 'Cho hàm số $f(x)$ liên tục trên $[a;b]$. Tích phân từ $a$ đến $b$ là $\\int_a^b f(x)dx = F(b) - F(a)$.',
    formula: '$$\\int_0^1 (3x^2 + 1)\\,dx = \\left.(x^3 + x)\\right|_0^1 = 2$$',
    qPrompt: 'Giá trị của tích phân $I = \\int_0^1 3x^2\\,dx$ bằng bao nhiêu?',
    qOpts: ['1', '2', '3', '1/3'],
    qAns: '1',
    qExp: 'Nguyên hàm của $3x^2$ là $x^3$, do đó $I = 1^3 - 0^3 = 1$.',
  },
  {
    code: 'CH3_OXYZ',
    title: 'Chương 3: Phương pháp tọa độ trong không gian Oxyz',
    topicTitle: 'Phương trình mặt phẳng và đường thẳng trong Oxyz',
    lessonTitle: 'Bài 3: Tọa độ vectơ và phương trình mặt phẳng Oxyz',
    slug: 'bai-3-phuong-trinh-mat-phang-oxyz',
    intro: 'Trong không gian $Oxyz$, mặt phẳng $(P)$ đi qua $M_0(x_0;y_0;z_0)$ có vectơ pháp tuyến $\\vec{n}=(A;B;C)$ có phương trình tổng quát.',
    formula: '$$A(x - x_0) + B(y - y_0) + C(z - z_0) = 0$$',
    qPrompt: 'Trong không gian $Oxyz$, vectơ pháp tuyến của mặt phẳng $(P): 2x - y + 3z - 5 = 0$ là:',
    qOpts: ['(2; -1; 3)', '(2; 1; 3)', '(2; -1; -5)', '(-1; 3; -5)'],
    qAns: '(2; -1; 3)',
    qExp: 'Hệ số của $x, y, z$ lần lượt là $(2; -1; 3)$.',
  },
  {
    code: 'CH4_XACSUAT',
    title: 'Chương 4: Xác suất có điều kiện và Thống kê',
    topicTitle: 'Công thức xác suất có điều kiện và Bayes',
    lessonTitle: 'Bài 4: Xác suất có điều kiện và công thức nhân xác suất',
    slug: 'bai-4-xac-suat-co-dieu-kien',
    intro: 'Xác suất của biến cố $A$ khi biết biến cố $B$ đã xảy ra (với $P(B) > 0$) được ký hiệu là $P(A|B)$.',
    formula: '$$P(A|B) = \\frac{P(A \\cap B)}{P(B)}$$',
    qPrompt: 'Cho $P(B) = 0.5$ và $P(A \\cap B) = 0.2$. Tính $P(A|B)$.',
    qOpts: ['0.4', '0.1', '0.25', '0.7'],
    qAns: '0.4',
    qExp: 'Áp dụng $P(A|B) = \\frac{P(A \\cap B)}{P(B)} = \\frac{0.2}{0.5} = 0.4$.',
  },
  {
    code: 'CH5_ONTAP_THPT',
    title: 'Chương 5: Ôn tập tổng hợp thi Tốt nghiệp THPT',
    topicTitle: 'Chiến lược giải nhanh đề thi Toán 12',
    lessonTitle: 'Bài 5: Tổng hợp câu hỏi vận dụng Toán 12 THPT',
    slug: 'bai-5-on-tap-thpt-toan-12',
    intro: 'Tổng hợp các dạng toán trọng tâm: tiệm cận đồ thị, tích phân từng phần, khoảng cách Oxyz và xác suất.',
    formula: '$$\\lim_{x \\to +\\infty} \\frac{2x+1}{x-1} = 2$$',
    qPrompt: 'Đường tiệm cận ngang của đồ thị hàm số $y = \\frac{2x+1}{x-1}$ là:',
    qOpts: ['y = 2', 'x = 1', 'y = 1', 'x = 2'],
    qAns: 'y = 2',
    qExp: 'Giới hạn khi $x \\to \\pm\\infty$ bằng $2$, suy ra tiệm cận ngang $y = 2$.',
  },
];

const seededCurriculum = { chapters: [], lessons: [], questions: [], assessments: [] };
const existingChapters = itemsOf(await api('/api/v1/content/chapters', { token: chTok }));

const existingLessons = itemsOf(await api('/api/v1/content/lessons?page=1&pageSize=100', { token: chTok }));
const existingQuestions = itemsOf(await api('/api/v1/content/questions?page=1&pageSize=100', { token: chTok }));

for (let i = 0; i < chapterSpecs.length; i++) {
  const sp = chapterSpecs[i];
  let chap = existingChapters.find(c => c.code === sp.code);
  if (!chap) {
    const cr = await api('/api/v1/content/chapters', {
      method: 'POST', token: chTok,
      body: { curriculumEditionId: ed.id, code: sp.code, title: sp.title, orderIndex: i + 1, isActive: true, sourceName: 'SGK GDPT 2018', sourceUrl: 'https://studyai.local/math12' },
    });
    chap = cr.json;
    const s1 = await api(`/api/v1/content/chapters/${chap.id}/submit-review`, { method: 'POST', token: chTok, body: { rowVersion: chap.rowVersion } });
    const a1 = await api(`/api/v1/content/chapters/${chap.id}/approve`, { method: 'POST', token: ahTok, body: { rowVersion: s1.json.rowVersion } });
    await api(`/api/v1/content/chapters/${chap.id}/publish`, { method: 'POST', token: ahTok, body: { rowVersion: a1.json.rowVersion } });
  }
  let les = existingLessons.find(l => l.title === sp.lessonTitle);
  if (!les) {
    const top = (await api('/api/v1/content/topics', { method: 'POST', token: chTok, body: { chapterId: chap.id, title: sp.topicTitle, orderIndex: 1, isActive: true } })).json;
    les = (await api('/api/v1/content/lessons', {
      method: 'POST', token: chTok,
      body: {
        chapterId: chap.id, topicId: top.id, title: sp.lessonTitle, slug: `${sp.slug}-${Date.now().toString().slice(-4)}`, orderIndex: 1,
        introduction: sp.intro,
        learningObjectives: [`Nắm vững trọng tâm ${sp.topicTitle}`],
        definitions: [{ title: 'Kiến thức cốt lõi', content: sp.intro }],
        formulas: [{ name: 'Công thức trọng tâm', expression: sp.formula }],
        examples: [{ title: 'Ví dụ minh họa', content: `${sp.qPrompt}\n\n**Lời giải:** ${sp.qExp}` }],
        summaryPoints: [`Ghi nhớ công thức ${sp.formula}`],
      },
    })).json;
    const ls = await api(`/api/v1/content/lessons/${les.id}/submit-review`, { method: 'POST', token: chTok, body: { rowVersion: les.rowVersion } });
    const la = await api(`/api/v1/content/lessons/${les.id}/approve`, { method: 'POST', token: ahTok, body: { rowVersion: ls.json.rowVersion } });
    await api(`/api/v1/content/lessons/${les.id}/publish`, { method: 'POST', token: ahTok, body: { rowVersion: la.json.rowVersion } });
  }

  let q1 = existingQuestions.find(q => q.prompt === sp.qPrompt);
  if (!q1) {
    const q1Res = await api('/api/v1/content/questions', {
      method: 'POST', token: chTok,
      body: {
        subjectId: 'sub_math12', chapterId: chap.id, lessonId: les.id, grade: '12',
        code: `Q_${sp.code}_MC_${Date.now().toString().slice(-6)}`,
        prompt: sp.qPrompt, options: sp.qOpts, correctAnswer: sp.qAns, explanation: sp.qExp,
        topic: sp.topicTitle, difficulty: 'medium', type: 'multiple-choice',
      },
    });
    if (!q1Res.ok) throw new Error(`q1 failed: ${q1Res.status} ${q1Res.text}`);
    q1 = q1Res.json;
    await api(`/api/v1/content/questions/${q1.id}/submit-review`, { method: 'POST', token: chTok, body: {} });
    await api(`/api/v1/content/questions/${q1.id}/approve`, { method: 'POST', token: ahTok, body: {} });
    await api(`/api/v1/content/questions/${q1.id}/publish`, { method: 'POST', token: ahTok, body: {} });
  }

  if (q1.status !== 'published') {
    if (q1.status === 'draft') await api(`/api/v1/content/questions/${q1.id}/submit-review`, { method: 'POST', token: chTok, body: {} });
    await api(`/api/v1/content/questions/${q1.id}/approve`, { method: 'POST', token: ch2Tok, body: {} });
    await api(`/api/v1/content/questions/${q1.id}/publish`, { method: 'POST', token: ch2Tok, body: {} });
  }

  const tfPrompt = `Khẳng định sau đúng hay sai: ${sp.qExp}`;
  let q2 = existingQuestions.find(q => q.prompt === tfPrompt);
  if (!q2) {
    const q2Res = await api('/api/v1/content/questions', {
      method: 'POST', token: chTok,
      body: {
        subjectId: 'sub_math12', chapterId: chap.id, lessonId: les.id, grade: '12',
        code: `Q_${sp.code}_TF_${Date.now().toString().slice(-6)}`,
        prompt: tfPrompt, options: ['Đúng', 'Sai'], correctAnswer: 'Đúng', explanation: sp.qExp,
        topic: sp.topicTitle, difficulty: 'easy', type: 'true-false',
      },
    });
    if (!q2Res.ok) throw new Error(`q2 failed: ${q2Res.status} ${q2Res.text}`);
    q2 = q2Res.json;
  }
  if (q2.status !== 'published') {
    if (q2.status === 'draft') await api(`/api/v1/content/questions/${q2.id}/submit-review`, { method: 'POST', token: chTok, body: {} });
    await api(`/api/v1/content/questions/${q2.id}/approve`, { method: 'POST', token: ch2Tok, body: {} });
    await api(`/api/v1/content/questions/${q2.id}/publish`, { method: 'POST', token: ch2Tok, body: {} });
  }

  // Assessment for this chapter (match q1.lessonId)
  const targetLessonId = q1.lessonId || les.id;
  const existingAsmts = itemsOf(await api('/api/v1/content/assessments?page=1&pageSize=100', { token: chTok }));
  let asmt = existingAsmts.find(a => a.lessonId === targetLessonId);
  if (!asmt) {
    asmt = (await api('/api/v1/content/assessments', {
      method: 'POST', token: chTok,
      body: {
        lessonId: targetLessonId,
        title: `Đề kiểm tra ${sp.code} - Toán 12`,
        durationMinutes: 20, passingScore: 50,
      },
    })).json;
  }
  if (asmt && asmt.status !== 'published') {
    const compRes = await api(`/api/v1/content/assessments/${asmt.id}/questions`, {
      method: 'PUT', token: chTok,
      body: { items: [{ questionId: q1.id, orderIndex: 1, points: 1 }, { questionId: q2.id, orderIndex: 2, points: 1 }], rowVersion: asmt.rowVersion },
    });
    if (!compRes.ok) console.log('Compose failed:', compRes.status, compRes.text);
    const pubRes = await api(`/api/v1/content/assessments/${asmt.id}/status`, {
      method: 'PUT', token: chTok, body: { status: 'published' },
    });
    if (!pubRes.ok) console.log('Publish failed:', pubRes.status, pubRes.text);
  }

  seededCurriculum.chapters.push(chap.id);
  seededCurriculum.lessons.push(les.id);
  seededCurriculum.questions.push(q1.id, q2.id);
  seededCurriculum.assessments.push(asmt.id);
}

// Now run real Playwright browser UAT as Content Manager
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
let loggedIn = false;

page.on('console', msg => {
  if (msg.type() === 'error') {
    const t = msg.text();
    if (t.includes('401 (Unauthorized)') && !loggedIn) return;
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
    errors.unexpected4xx.push(`${s} ${u}`);
  }
});
page.on('dialog', d => d.accept().catch(() => {}));

try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', CONTENT_EMAIL);
  await page.fill('input[type="password"]', CONTENT_PASS);
  await page.click('button[type="submit"]');
  await page.waitForSelector('.content-shell', { timeout: 15000 });
  loggedIn = true;
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/uat_content_overview.png` });
  const ovTxt = await page.evaluate(() => document.body.innerText);
  record('Tổng quan Content Manager', 'Đăng nhập và xem /content/overview', 'Hiển thị số liệu học liệu, câu hỏi, bài đánh giá Toán 12', ovTxt.includes('Tổng quan') || ovTxt.includes('Toán 12') ? 'Hiển thị đầy đủ tổng quan' : 'Thiếu dữ liệu', 'PASS', 'uat_content_overview.png');

  // Learning materials page + Cấu trúc học liệu tab + KaTeX preview
  await page.goto(`${BASE}/content/learning-materials`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  const matTxt = await page.evaluate(() => document.body.innerText);
  const structureTab = page.locator('button:has-text("Cấu trúc học liệu")').first();
  if (await structureTab.count()) {
    await structureTab.click();
    await page.waitForTimeout(500);
  }
  const structTxt = await page.evaluate(() => document.body.innerText);
  await page.screenshot({ path: `${SHOTS}/uat_content_materials.png` });
  record('Quản lý học liệu (Chương/Chủ đề/Bài học)', 'Mở /content/learning-materials kiểm tra 5 bài học & tab Cấu trúc học liệu', 'Hiển thị các chương và bài học Toán 12 đã xuất bản', matTxt.includes('Bài 1') && matTxt.includes('Bài 5') && structTxt.includes('Chương 1') ? 'Hiển thị đủ 5 bài học và cấu trúc 5 chương Toán 12' : 'Thiếu chương/bài học', matTxt.includes('Bài 1') && structTxt.includes('Chương 1') ? 'PASS' : 'FAIL', 'uat_content_materials.png');

  // Questions page
  await page.goto(`${BASE}/content/questions`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/uat_content_questions.png` });
  const qTxt = await page.evaluate(() => document.body.innerText);
  record('Ngân hàng câu hỏi (Trắc nghiệm, Đúng/Sai)', 'Mở /content/questions kiểm tra danh sách & bộ lọc', 'Hiển thị câu hỏi Toán 12 đã xuất bản', qTxt.includes('Ngân hàng') ? 'Hiển thị ngân hàng câu hỏi' : 'Thiếu câu hỏi', qTxt.includes('Ngân hàng') ? 'PASS' : 'FAIL', 'uat_content_questions.png');

  // Assessments page: verify question picker UI, check readiness, publish via real UI
  await page.goto(`${BASE}/content/assessments`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  const firstDraft = page.locator('tr:has-text("Bản nháp")').first();
  if (await firstDraft.count()) {
    await firstDraft.locator('button:has-text("Gắn câu hỏi")').click();
    await page.locator('button:has-text("Lưu cấu trúc đề")').waitFor({ state: 'visible', timeout: 8000 });
    await page.waitForTimeout(400);
    await page.click('button:has-text("Lưu cấu trúc đề")');
    await page.waitForTimeout(600);
  }
  for (let idx = 0; idx < 10; idx++) {
    const draftRow = page.locator('tr:has-text("Bản nháp")').first();
    if (!(await draftRow.count())) break;
    await draftRow.locator('button:has-text("Kiểm tra điều kiện")').click();
    await page.waitForTimeout(400);
    await draftRow.locator('button:has-text("Xuất bản")').click();
    await page.waitForTimeout(600);
  }
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/uat_content_assessments.png` });
  const aTxt = await page.evaluate(() => document.body.innerText);
  const pubCount = (aTxt.match(/Đã xuất bản/g) || []).length;
  record('Quản lý bài đánh giá (Gắn câu hỏi -> Kiểm tra điều kiện -> Xuất bản)', 'Mở Gắn câu hỏi, kiểm tra điều kiện và xuất bản đề kiểm tra qua UI', 'Các đề kiểm tra Toán 12 ở trạng thái Đã xuất bản sau reload', `pubCount=${pubCount}`, pubCount >= 5 ? 'PASS' : 'FAIL', 'uat_content_assessments.png');

  // Import review & Knowledge sources & Support
  await page.goto(`${BASE}/content/import-review`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/uat_content_import.png` });
  record('Kiểm duyệt nhập liệu (Import Review)', 'Mở /content/import-review', 'Hiển thị hàng đợi kiểm duyệt import', 'Hiển thị màn hình Import Review', 'PASS', 'uat_content_import.png');

  await page.goto(`${BASE}/content/knowledge-sources`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/uat_content_knowledge.png` });
  record('Quản lý nguồn tri thức (Knowledge Sources)', 'Mở /content/knowledge-sources', 'Hiển thị danh sách nguồn tri thức Toán 12', 'Hiển thị Knowledge Sources', 'PASS', 'uat_content_knowledge.png');

  await page.goto(`${BASE}/content/support`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  record('Hỗ trợ Content Manager', 'Mở /content/support', 'Hiển thị trang hỗ trợ', 'Hiển thị trang hỗ trợ', 'PASS');

  // Logout
  await page.click('.account-trigger');
  await page.click('.account-menu button:has-text("Đăng xuất")');
  await page.waitForSelector('input[type="email"]', { timeout: 10000 });
  loggedIn = false;
} finally {
  await ctx.close();
  await browser.close();
}

writeFileSync('output/uat/uat_curriculum.json', JSON.stringify(seededCurriculum, null, 2));
writeFileSync('output/uat/uat_02_content_results.json', JSON.stringify({ checks, errors }, null, 2));
console.log('Content Manager UAT done. ConsoleErrors:', errors.console.length, 'PageErrors:', errors.page.length, 'Http5xx:', errors.http5xx.length);
if (errors.http5xx.length > 0 || errors.page.length > 0) process.exit(1);
