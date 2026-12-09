export function assertWorkflowA({
  lessonId,
  learnerId,
  bookmarkBtnExists,
  completeBtnExists,
  bookmarksBefore,
  bookmarksAfterReload,
  progressBefore,
  progressAfterReload,
  katexCount,
  uiBookmarkedAfterReload,
  uiCompletedAfterReload,
}) {
  const reasons = [];
  if (!bookmarkBtnExists) reasons.push('bookmark button missing');
  if (!completeBtnExists) reasons.push('complete button missing');
  if (!(katexCount > 0)) reasons.push(`katexCount=${katexCount}`);

  const hadBookmarkBefore = Array.isArray(bookmarksBefore) &&
    bookmarksBefore.some(b => b.lessonId === lessonId && (!b.userId || b.userId === learnerId));
  const hasBookmarkAfter = Array.isArray(bookmarksAfterReload) &&
    bookmarksAfterReload.some(b => b.lessonId === lessonId && (!b.userId || b.userId === learnerId));

  if (hadBookmarkBefore) reasons.push('bookmark already existed before test action');
  if (!hasBookmarkAfter) reasons.push('bookmark not persisted for lessonId/learnerId after reload');
  if (!uiBookmarkedAfterReload) reasons.push('bookmark UI state not persisted after reload');

  const prevProg = Array.isArray(progressBefore)
    ? progressBefore.find(p => p.lessonId === lessonId && (!p.userId || p.userId === learnerId))
    : progressBefore;
  const nextProg = Array.isArray(progressAfterReload)
    ? progressAfterReload.find(p => p.lessonId === lessonId && (!p.userId || p.userId === learnerId))
    : progressAfterReload;

  const prevPct = prevProg?.contentProgress ?? 0;
  const nextPct = nextProg?.contentProgress ?? 0;

  if (!nextProg || nextProg.lessonId !== lessonId || (nextProg.userId && nextProg.userId !== learnerId)) {
    reasons.push('lesson progress record missing or mismatched lessonId/learnerId');
  } else if (!(nextPct > prevPct && nextPct >= 100)) {
    reasons.push(`lesson progress did not advance to 100 (before=${prevPct}, after=${nextPct})`);
  }
  if (nextProg?.assessmentStatus !== (prevProg?.assessmentStatus ?? 'not-attempted')) reasons.push('assessment state changed without an attempt');
  if (!uiCompletedAfterReload) reasons.push('completed UI state not persisted after reload');

  return { pass: reasons.length === 0, reasons };
}

export function assertWorkflowD({
  examId,
  attemptId,
  beforeStatus,
  afterScoreRaw,
  studentUiHasScore,
}) {
  const reasons = [];
  if (!examId) reasons.push('missing examId');
  if (!attemptId) reasons.push('missing attemptId');
  if (beforeStatus !== 'pending_release') reasons.push(`beforeStatus=${beforeStatus} (expected pending_release)`);
  if (afterScoreRaw !== 1) reasons.push(`afterScoreRaw=${afterScoreRaw} (expected 1)`);
  if (!studentUiHasScore) reasons.push('student UI did not display published exam score');
  return { pass: reasons.length === 0, reasons, evidenceMode: 'Hybrid (API + Student UI)' };
}

export function assertWorkflowE({
  topupOrderId,
  confirmOk,
  confirmStatus,
  buyOk,
  balanceBefore,
  balanceAfterTopup,
  balanceAfterBuy,
  expectedTopupVnd = 120000,
  expectedPlanPriceVnd = 99000,
  transactions,
  entitlement,
  expectedPlanId,
  subTextAfterReload,
  expectedPlanName = 'Pro',
}) {
  const reasons = [];
  if (!topupOrderId) reasons.push('missing topupOrderId');
  if (!confirmOk || confirmStatus !== 'confirmed') {
    reasons.push(`top-up confirmation failed (ok=${confirmOk}, status=${confirmStatus})`);
  }
  if (!buyOk) reasons.push('wallet subscription purchase failed');

  if (typeof balanceBefore !== 'number' || Number.isNaN(balanceBefore)) {
    reasons.push('initial wallet balance could not be verified');
  } else {
    const expectedAfterTopup = balanceBefore + expectedTopupVnd;
    const expectedAfterBuy = expectedAfterTopup - expectedPlanPriceVnd;
    if (balanceAfterTopup !== expectedAfterTopup) {
      reasons.push(`balanceAfterTopup=${balanceAfterTopup} != expected ${expectedAfterTopup}`);
    }
    if (balanceAfterBuy !== expectedAfterBuy) {
      reasons.push(`balanceAfterBuy=${balanceAfterBuy} != expected ${expectedAfterBuy}`);
    }
    const formattedExpected = expectedAfterBuy.toLocaleString('vi-VN');
    if (!subTextAfterReload || !subTextAfterReload.includes(formattedExpected)) {
      reasons.push(`reloaded UI missing expected balance ${formattedExpected}`);
    }
  }

  const txList = Array.isArray(transactions) ? transactions : (transactions?.items || []);
  const hasCredit = txList.some(t =>
    t.type === 'credit' &&
    Number(t.amountVnd) === expectedTopupVnd &&
    String(t.reference || '').includes(String(topupOrderId || '___')));
  const hasDebit = txList.some(t =>
    t.type === 'debit' &&
    Number(t.amountVnd) === expectedPlanPriceVnd &&
    String(t.description || '').includes(String(expectedPlanId || '___')));

  if (!hasCredit) reasons.push(`missing credit ledger entry for ${expectedTopupVnd} VND order ${topupOrderId}`);
  if (!hasDebit) reasons.push(`missing debit ledger entry for ${expectedPlanPriceVnd} VND plan ${expectedPlanId}`);

  const sub = entitlement?.subscription;
  const plan = entitlement?.plan;
  if (!sub || sub.planId !== expectedPlanId || String(sub.status || '').toLowerCase() !== 'active') {
    reasons.push(`active subscription missing or mismatched (planId=${sub?.planId}, status=${sub?.status})`);
  }
  if (!plan || plan.id !== expectedPlanId) {
    reasons.push(`entitlement plan mismatch (plan=${plan?.id})`);
  }
  if (!subTextAfterReload || !subTextAfterReload.includes(expectedPlanName)) {
    reasons.push(`reloaded UI missing plan name ${expectedPlanName}`);
  }

  return { pass: reasons.length === 0, reasons };
}

export function decodeSmtpRaw(raw) {
  const text = String(raw || '');
  const decodedMime = text.replace(/=\?utf-8\?B\?([A-Za-z0-9+/=]+)\?=/gi, (_, b64) => {
    try { return Buffer.from(b64, 'base64').toString('utf8'); } catch { return ''; }
  });
  const parts = decodedMime.split(/\r?\n\r?\n/);
  if (parts.length < 2) return decodedMime;
  const headers = parts[0];
  const bodyRaw = parts.slice(1).join('\n\n');
  if (/Content-Transfer-Encoding:\s*base64/i.test(headers)) {
    const cleanB64 = bodyRaw.replace(/\s+/g, '');
    try {
      return `${headers}\n\n${Buffer.from(cleanB64, 'base64').toString('utf8')}`;
    } catch {
      return decodedMime;
    }
  }
  return decodedMime;
}

export function assertWorkflowF({
  ticketId,
  messageId,
  runMarker,
  expectedReplyBody,
  adminReplyOk,
  ticketDetail,
  ticketCode,
  studentUiTextAfterReload,
  smtpMessages,
}) {
  const reasons = [];
  if (!ticketId) reasons.push('missing ticketId');
  if (!messageId) reasons.push('missing messageId');
  if (!runMarker) reasons.push('missing runMarker');
  if (!adminReplyOk) reasons.push('admin reply API failed');
  if (!ticketCode || ticketDetail?.id !== ticketId || ticketDetail?.ticketCode !== ticketCode || !ticketDetail?.messages?.some(m => m.id === messageId && m.ticketId === ticketId && m.senderRole === 'admin' && m.body === expectedReplyBody && m.body.includes(runMarker))) {
    reasons.push('persisted admin message does not match ticket, message, and marker');
  }
  if (!studentUiTextAfterReload || !studentUiTextAfterReload.includes(expectedReplyBody)) {
    reasons.push('student support UI missing reply body after reload');
  }

  const matchingEmails = (Array.isArray(smtpMessages) ? smtpMessages : []).filter(msg => {
    const decoded = decodeSmtpRaw(msg?.raw || '');
    return Boolean(ticketCode && runMarker && expectedReplyBody) && decoded.includes(ticketCode) && decoded.includes(runMarker) && decoded.includes(expectedReplyBody);
  });
  if (matchingEmails.length === 0) {
    reasons.push(`no SMTP email matched runMarker=${runMarker} and expectedReplyBody`);
  }

  return { pass: reasons.length === 0, reasons, matchedEmailCount: matchingEmails.length };
}
