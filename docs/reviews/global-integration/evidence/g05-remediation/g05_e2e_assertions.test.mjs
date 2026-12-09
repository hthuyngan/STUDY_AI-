import test from 'node:test';
import assert from 'node:assert/strict';
import { assertWorkflowA, assertWorkflowD, assertWorkflowE, assertWorkflowF } from '../g04/g04_e2e_assertions.mjs';

test('Workflow A passes when bookmark and progress are created via UI and persisted after reload', () => {
  const res = assertWorkflowA({
    lessonId: 'les_1',
    learnerId: 'usr_1',
    bookmarkBtnExists: true,
    completeBtnExists: true,
    bookmarksBefore: [],
    bookmarksAfterReload: [{ lessonId: 'les_1', userId: 'usr_1', sectionId: 'lesson' }],
    progressBefore: [],
    progressAfterReload: [{ lessonId: 'les_1', userId: 'usr_1', contentProgress: 100, assessmentStatus: 'not-attempted' }],
    katexCount: 2,
    uiBookmarkedAfterReload: true,
    uiCompletedAfterReload: true,
  });
  assert.equal(res.pass, true);
});

test('Workflow A negative controls: fails when buttons missing or bookmark/progress not persisted', () => {
  const missingBtn = assertWorkflowA({
    lessonId: 'les_1',
    learnerId: 'usr_1',
    bookmarkBtnExists: false,
    completeBtnExists: false,
    bookmarksBefore: [],
    bookmarksAfterReload: [{ lessonId: 'les_1', userId: 'usr_1' }],
    progressBefore: [],
    progressAfterReload: [{ lessonId: 'les_1', userId: 'usr_1', contentProgress: 100, assessmentStatus: 'not-attempted' }],
    katexCount: 2,
    uiBookmarkedAfterReload: true,
    uiCompletedAfterReload: true,
  });
  assert.equal(missingBtn.pass, false);

  const notPersisted = assertWorkflowA({
    lessonId: 'les_1',
    learnerId: 'usr_1',
    bookmarkBtnExists: true,
    completeBtnExists: true,
    bookmarksBefore: [],
    bookmarksAfterReload: [],
    progressBefore: [],
    progressAfterReload: [{ lessonId: 'les_1', userId: 'usr_1', contentProgress: 0, assessmentStatus: 'not-attempted' }],
    katexCount: 2,
    uiBookmarkedAfterReload: false,
    uiCompletedAfterReload: false,
  });
  assert.equal(notPersisted.pass, false);
  assert.ok(notPersisted.reasons.some(r => r.includes('bookmark not persisted')));
  assert.ok(notPersisted.reasons.some(r => r.includes('did not advance')));
});

test('Workflow E passes only when confirm, purchase, balance deltas, ledger, entitlement and UI all match', () => {
  const res = assertWorkflowE({
    topupOrderId: 'ord_1',
    confirmOk: true,
    confirmStatus: 'confirmed',
    buyOk: true,
    balanceBefore: 50000,
    balanceAfterTopup: 170000,
    balanceAfterBuy: 71000,
    transactions: {
      items: [
        { type: 'credit', amountVnd: 120000, reference: 'ord_1', description: 'Verified VietQR wallet top-up' },
        { type: 'debit', amountVnd: 99000, reference: 'sub_1', description: 'Subscription plan_pro' },
      ],
    },
    entitlement: {
      plan: { id: 'plan_pro' },
      subscription: { planId: 'plan_pro', status: 'active' },
    },
    expectedPlanId: 'plan_pro',
    subTextAfterReload: 'Số dư 71.000 đ - Gói Pro Toán 12',
    expectedPlanName: 'Pro',
  });
  assert.equal(res.pass, true);
});

test('Workflow E negative controls: fails when confirm/purchase fails or only plan name appears without valid subscription', () => {
  const confirmFailed = assertWorkflowE({
    topupOrderId: 'ord_1',
    confirmOk: false,
    confirmStatus: 'awaiting_verification',
    buyOk: false,
    balanceBefore: 0,
    balanceAfterTopup: 0,
    balanceAfterBuy: 0,
    transactions: [],
    entitlement: { plan: { id: 'free' }, subscription: null },
    expectedPlanId: 'plan_pro',
    subTextAfterReload: 'Gói Pro Toán 12',
    expectedPlanName: 'Pro',
  });
  assert.equal(confirmFailed.pass, false);

  const planNameOnly = assertWorkflowE({
    topupOrderId: 'ord_1',
    confirmOk: true,
    confirmStatus: 'confirmed',
    buyOk: true,
    balanceBefore: 0,
    balanceAfterTopup: 120000,
    balanceAfterBuy: 21000,
    transactions: [
      { type: 'credit', amountVnd: 120000, reference: 'ord_1' },
      { type: 'debit', amountVnd: 99000, description: 'Subscription plan_pro' },
    ],
    entitlement: { plan: { id: 'free' }, subscription: { planId: 'plan_pro', status: 'cancelled' } },
    expectedPlanId: 'plan_pro',
    subTextAfterReload: '21.000 đ Gói Pro Toán 12',
    expectedPlanName: 'Pro',
  });
  assert.equal(planNameOnly.pass, false);
  assert.ok(planNameOnly.reasons.some(r => r.includes('active subscription missing')));
});

test('Workflow F negative control: fails when SMTP sink only has unrelated historical emails', () => {
  const pass = assertWorkflowF({
    ticketId: 'tkt_1',
    messageId: 'msg_1',
    runMarker: 'g05-e2e-999',
    expectedReplyBody: 'Phản hồi G04 qua SMTP local sink (g05-e2e-999)',
    adminReplyOk: true,
    ticketCode: 'TK-1', ticketDetail: { id: 'tkt_1', ticketCode: 'TK-1', messages: [{ id: 'msg_1', ticketId: 'tkt_1', senderRole: 'admin', body: 'Phản hồi G04 qua SMTP local sink (g05-e2e-999)' }] },
    studentUiTextAfterReload: 'Phản hồi G04 qua SMTP local sink (g05-e2e-999)',
    smtpMessages: [{ raw: 'Subject: TK-1 Update\nBody: Phản hồi G04 qua SMTP local sink (g05-e2e-999)' }],
  });
  assert.equal(pass.pass, true);

  const staleOnly = assertWorkflowF({
    ticketId: 'tkt_1',
    messageId: 'msg_1',
    runMarker: 'g05-e2e-999',
    expectedReplyBody: 'Phản hồi G04 qua SMTP local sink (g05-e2e-999)',
    adminReplyOk: true,
    ticketCode: 'TK-1', ticketDetail: { id: 'tkt_1', ticketCode: 'TK-1', messages: [{ id: 'msg_1', ticketId: 'tkt_1', senderRole: 'admin', body: 'Phản hồi G04 qua SMTP local sink (g05-e2e-999)' }] },
    studentUiTextAfterReload: 'Phản hồi G04 qua SMTP local sink (g05-e2e-999)',
    smtpMessages: [{ raw: 'Subject: Old run\nBody: Phản hồi G04 qua SMTP local sink (old-run-111)' }],
  });
  assert.equal(staleOnly.pass, false);
});

test('Workflow D negative control: fails when score not published to UI or status wrong', () => {
  const pass = assertWorkflowD({
    examId: 'ex_1',
    attemptId: 'att_1',
    beforeStatus: 'pending_release',
    afterScoreRaw: 1,
    studentUiHasScore: true,
  });
  assert.equal(pass.pass, true);

  const noUiScore = assertWorkflowD({
    examId: 'ex_1',
    attemptId: 'att_1',
    beforeStatus: 'pending_release',
    afterScoreRaw: 1,
    studentUiHasScore: false,
  });
  assert.equal(noUiScore.pass, false);
});
