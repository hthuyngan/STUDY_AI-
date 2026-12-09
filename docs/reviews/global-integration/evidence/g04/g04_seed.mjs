import { writeFileSync } from 'node:fs';
import { validateAllowedApiOrigin, verifyTestingServerTarget } from './g04_seed_safety.mjs';

const API = validateAllowedApiOrigin(process.env.AI_TUTOR_API_ORIGIN || 'http://127.0.0.1:8000');
const CONTENT_PASS = process.env.G04_CONTENT_PASS || 'Content@123456';
const TEACHER_PASS = process.env.G04_TEACHER_PASS || 'Teacher@123456';
const LEARNER_PASS = process.env.G04_LEARNER_PASS || 'Learner@123456';

async function api(path, { method = 'GET', token, body, headers = {} } = {}) {
  const target = new URL(path, API);
  if (target.origin !== API || !path.startsWith('/api/')) throw new Error('Seeder blocked: mutation target differs from verified API origin.');
  const res = await fetch(target, {
    method,
    redirect: 'error',
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.redirected || res.url !== target.href) throw new Error('Seeder blocked: unexpected response endpoint.');
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: res.status, ok: res.ok, json, text };
}

async function login(email, password) {
  const r = await api('/api/v1/auth/login', { method: 'POST', body: { email, password } });
  if (!r.ok) throw new Error(`Login failed for ${email}: ${r.status} ${r.text}`);
  return r.json;
}

async function ensureUser(adminToken, email, password, displayName, role) {
  const reg = await api('/api/v1/auth/register', {
    method: 'POST',
    body: { email, password, displayName, grade: '12' },
  });
  if (reg.status === 201 && role !== 'learner') {
    const uid = reg.json.user.id;
    const upd = await api(`/api/v1/admin/users/${uid}`, {
      method: 'PUT',
      token: adminToken,
      body: { role, status: 'active' },
    });
    if (!upd.ok) throw new Error(`Failed promoting ${email} to ${role}: ${upd.status} ${upd.text}`);
  }
  return await login(email, password);
}

function itemsOf(res) {
  return Array.isArray(res.json) ? res.json : (res.json?.items || []);
}

const adminAuth = { accessToken: process.env.G04_ADMIN_TOKEN };
const verifiedTarget = await verifyTestingServerTarget(API, adminAuth.accessToken);
if (!process.env.G04_EXPECTED_DB || verifiedTarget.databaseName !== process.env.G04_EXPECTED_DB) {
  throw new Error('Seeder blocked: runtime database differs from the prepared target.');
}
console.log(`[Seeder] Verified server target: env=${verifiedTarget.environment}, db=${verifiedTarget.databaseName}`);

// The separately bootstrapped random admin authorizes the preflight. The existing
// isolated fixture admin is used by the legacy browser and business scenarios.
adminAuth.user = (await login('admin@studyai.internal', process.env.G04_ADMIN_PASS || 'Admin@123456')).user;
const contentAuth = await login('content@studyai.internal', CONTENT_PASS);
const content2Auth = await ensureUser(adminAuth.accessToken, 'content2_g04@studyai.internal', CONTENT_PASS, 'Content Reviewer 2 G04', 'content');
const teacherAuth = await ensureUser(adminAuth.accessToken, 'teacher_a_g04@studyai.internal', TEACHER_PASS, 'Teacher A G04', 'teacher');
const learnerAuth = await login('learner@studyai.internal', LEARNER_PASS);
const teacherBAuth = await ensureUser(adminAuth.accessToken, 'teacher_b_g04@studyai.internal', TEACHER_PASS, 'Teacher B G04', 'teacher');
const learnerBAuth = await ensureUser(adminAuth.accessToken, 'learner_b_g04@studyai.internal', LEARNER_PASS, 'Learner B G04', 'learner');

const suf = Date.now().toString().slice(-6);
const chTok = contentAuth.accessToken;
const ahTok = adminAuth.accessToken;

// 1. Ensure Math 12 Catalog (Grade 12 + Subject MATH12 + Curriculum GDPT 2018 + Edition)
const gradesRes = await api('/api/v1/content/catalog/grades', { token: chTok });
let g12 = itemsOf(gradesRes).find(g => g.code === '12');
if (!g12) {
  g12 = (await api('/api/v1/content/catalog/grades', { method: 'POST', token: chTok, body: { code: '12', name: 'Lớp 12', orderIndex: 12 } })).json;
}

const contentSubRes = await api('/api/v1/content/subjects', { token: chTok });
const hasContentSubM12 = itemsOf(contentSubRes).some(s => s.id === 'sub_math12');
if (!hasContentSubM12) {
  const cSubPost = await api('/api/v1/content/subjects', { method: 'POST', token: chTok, body: { code: 'MATH12', name: 'Toán 12', grade: '12' } });
  if (!cSubPost.ok && cSubPost.status !== 409) throw new Error(`ContentSubject create failed: ${cSubPost.status} ${cSubPost.text}`);
}

const subRes = await api('/api/v1/content/catalog/subjects', { token: chTok });
let subM12 = itemsOf(subRes).find(s => s.id === 'sub_math12' || s.code === 'sub_math12' || s.code === 'MATH12');
if (!subM12) {
  subM12 = (await api('/api/v1/content/catalog/subjects', { method: 'POST', token: chTok, body: { code: 'MATH12', name: 'Toán 12', grade: '12' } })).json;
}

const curRes = await api('/api/v1/content/catalog/curricula', { token: chTok });
let cur = itemsOf(curRes).find(c => c.framework === 'GDPT 2018');
if (!cur) {
  const curPost = await api('/api/v1/content/catalog/curricula', {
    method: 'POST',
    token: chTok,
    body: { code: `CUR_M12_${suf}`, gradeLevelId: g12.id, subjectId: subM12.id, name: 'Toán 12 GDPT 2018', framework: 'GDPT 2018' },
  });
  if (!curPost.ok) throw new Error(`Curriculum create failed: ${curPost.status} ${curPost.text}`);
  cur = curPost.json;
}
if (cur.status !== 'published') {
  const pubCur = await api(`/api/v1/content/catalog/curricula/${cur.id}/publish`, { method: 'POST', token: ahTok, body: { rowVersion: cur.rowVersion } });
  if (!pubCur.ok) throw new Error(`Curriculum publish failed: ${pubCur.status} ${pubCur.text}`);
}

const edRes = await api('/api/v1/content/catalog/editions', { token: chTok });
let ed = itemsOf(edRes).find(e => e.curriculumId === cur.id);
if (!ed) {
  const edPost = await api('/api/v1/content/catalog/editions', {
    method: 'POST',
    token: chTok,
    body: { code: `ED_M12_${suf}`, curriculumId: cur.id, editionName: 'Bộ GDPT 2018', sourceName: 'SGK GDPT 2018' },
  });
  if (!edPost.ok) throw new Error(`Edition create failed: ${edPost.status} ${edPost.text}`);
  ed = edPost.json;
}
if (ed.status !== 'published') {
  const pubEd = await api(`/api/v1/content/catalog/editions/${ed.id}/publish`, { method: 'POST', token: ahTok, body: { rowVersion: ed.rowVersion } });
  if (!pubEd.ok) throw new Error(`Edition publish failed: ${pubEd.status} ${pubEd.text}`);
}

// 2. Chapter -> Topic -> Lesson (with KaTeX) -> Question -> Assessment
const chapRes = await api('/api/v1/content/chapters', {
  method: 'POST',
  token: chTok,
  body: { curriculumEditionId: ed.id, code: `CH_G04_${suf}`, title: `Chương G04 Toán 12 (${suf})`, orderIndex: 1, isActive: true, sourceName: 'SGK GDPT 2018', sourceUrl: 'https://studyai.local/math12' },
});
if (!chapRes.ok) throw new Error(`Chapter create failed: ${chapRes.status} ${chapRes.text}`);
const chapterId = chapRes.json.id;
const subCh = await api(`/api/v1/content/chapters/${chapterId}/submit-review`, { method: 'POST', token: chTok, body: { rowVersion: chapRes.json.rowVersion } });
const appCh = await api(`/api/v1/content/chapters/${chapterId}/approve`, { method: 'POST', token: ahTok, body: { rowVersion: subCh.json.rowVersion } });
await api(`/api/v1/content/chapters/${chapterId}/publish`, { method: 'POST', token: ahTok, body: { rowVersion: appCh.json.rowVersion } });

const topRes = await api('/api/v1/content/topics', {
  method: 'POST',
  token: chTok,
  body: { chapterId, title: `Chủ đề G04 Đạo hàm (${suf})`, orderIndex: 1, isActive: true },
});
if (!topRes.ok) throw new Error(`Topic create failed: ${topRes.status} ${topRes.text}`);
const topicId = topRes.json.id;

const lesRes = await api('/api/v1/content/lessons', {
  method: 'POST',
  token: chTok,
  body: {
    chapterId,
    topicId,
    title: `Bài 1: Đạo hàm cơ bản (${suf})`,
    slug: `bai-1-dao-ham-${suf}`,
    orderIndex: 1,
    introduction: 'Ôn tập đạo hàm hàm số $f(x) = x^2$ với $$f\'(x) = 2x$$.',
    learningObjectives: ['Nắm vững công thức đạo hàm Toán 12'],
    definitions: [{ title: 'Định nghĩa đạo hàm', content: 'Cho hàm số $f(x) = x^2$, khi đó $f\'(x) = 2x$.' }],
    formulas: [{ name: 'Đạo hàm lũy thừa', expression: '$$(x^n)\' = n x^{n-1}$$' }],
    summaryPoints: ['Đạo hàm tại $x=3$ là $f\'(3)=6$'],
  },
});
if (!lesRes.ok) throw new Error(`Lesson create failed: ${lesRes.status} ${lesRes.text}`);
const lessonId = lesRes.json.id;
const subLes = await api(`/api/v1/content/lessons/${lessonId}/submit-review`, { method: 'POST', token: chTok, body: { rowVersion: lesRes.json.rowVersion } });
const appLes = await api(`/api/v1/content/lessons/${lessonId}/approve`, { method: 'POST', token: ahTok, body: { rowVersion: subLes.json.rowVersion } });
await api(`/api/v1/content/lessons/${lessonId}/publish`, { method: 'POST', token: ahTok, body: { rowVersion: appLes.json.rowVersion } });

const qRes = await api('/api/v1/content/questions', {
  method: 'POST',
  token: chTok,
  body: {
    subjectId: 'sub_math12',
    chapterId,
    lessonId,
    grade: '12',
    code: `Q_G04_${suf}`,
    prompt: `Đạo hàm của hàm số $f(x) = x^2$ ($${suf}$)?`,
    options: ['x', '2x', 'x^2', '2'],
    correctAnswer: '2x',
    explanation: 'Áp dụng công thức $(x^n)\' = n x^{n-1}$ ta được $(x^2)\' = 2x$.',
    topic: 'Đạo hàm',
    difficulty: 'medium',
    type: 'multiple-choice',
  },
});
if (!qRes.ok) throw new Error(`Question create failed: ${qRes.status} ${qRes.text}`);
const questionId = qRes.json.id;
const qSub = await api(`/api/v1/content/questions/${questionId}/submit-review`, { method: 'POST', token: chTok, body: {} });
if (!qSub.ok) throw new Error(`Question submit failed: ${qSub.status} ${qSub.text}`);
const qApp = await api(`/api/v1/content/questions/${questionId}/approve`, { method: 'POST', token: content2Auth.accessToken, body: {} });
if (!qApp.ok) throw new Error(`Question approve failed: ${qApp.status} ${qApp.text}`);
const qPub = await api(`/api/v1/content/questions/${questionId}/publish`, { method: 'POST', token: content2Auth.accessToken, body: {} });
if (!qPub.ok) throw new Error(`Question publish failed: ${qPub.status} ${qPub.text}`);

const asmtRes = await api('/api/v1/content/assessments', {
  method: 'POST',
  token: chTok,
  body: {
    lessonId,
    title: `Đề kiểm tra Toán 12 G04 (${suf})`,
    durationMinutes: 15,
    passingScore: 50,
  },
});
if (!asmtRes.ok) throw new Error(`Assessment create failed: ${asmtRes.status} ${asmtRes.text}`);
const assessmentId = asmtRes.json.id;
const composeRes = await api(`/api/v1/content/assessments/${assessmentId}/questions`, {
  method: 'PUT',
  token: chTok,
  body: { items: [{ questionId, orderIndex: 1, points: 1 }], rowVersion: asmtRes.json.rowVersion },
});
if (!composeRes.ok) throw new Error(`Assessment compose failed: ${composeRes.status} ${composeRes.text}`);
const pubAsmt = await api(`/api/v1/content/assessments/${assessmentId}/status`, {
  method: 'PUT',
  token: chTok,
  body: { status: 'published' },
});
if (!pubAsmt.ok) throw new Error(`Assessment publish failed: ${pubAsmt.status} ${pubAsmt.text}`);

// 3. Configure VietQR Bank Account & Subscription Plan via Admin API
await api('/api/v1/payments/admin/bank-account', {
  method: 'PUT',
  token: ahTok,
  body: { bankBin: '970436', accountNumber: '1234567890', accountHolder: 'CONG TY STUDY AI', isActive: true },
});

const planId = `g04_pro_${suf}`;
await api('/api/v1/subscriptions/admin/plans', {
  method: 'POST',
  token: ahTok,
  body: {
    id: planId,
    name: `Gói Pro Toán 12 (${suf})`,
    priceVndMonthly: 99000,
    dailyAiRequestLimit: 25,
    benefits: ['AI Tutor Toán 12', 'Luyện đề không giới hạn'],
    isActive: true,
  },
});

const manifest = {
  apiOrigin: API,
  suf,
  accounts: {
    admin: { id: adminAuth.user.id, email: 'admin@studyai.internal' },
    content: { id: contentAuth.user.id, email: 'content@studyai.internal' },
    teacherA: { id: teacherAuth.user.id, email: 'teacher_a_g04@studyai.internal' },
    teacherB: { id: teacherBAuth.user.id, email: 'teacher_b_g04@studyai.internal' },
    learnerA: { id: learnerAuth.user.id, email: 'learner@studyai.internal' },
    learnerB: { id: learnerBAuth.user.id, email: 'learner_b_g04@studyai.internal' },
  },
  curriculum: { subjectId: subM12.id, curriculumId: cur.id, editionId: ed.id, chapterId, topicId, lessonId, questionId, assessmentId },
  planId,
};

writeFileSync('docs/reviews/global-integration/evidence/g04/g04_seed_manifest.json', JSON.stringify(manifest, null, 2));
console.log('G04 SEED OK:', JSON.stringify({ chapterId, topicId, lessonId, questionId, assessmentId, planId }));
