import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ClipboardCheck, ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, FileText, LifeBuoy, RefreshCw, Send, Target, X } from 'lucide-react'
import type { AuthUser } from '../auth'
import SupportRequestForm from '../SupportRequestForm'
import MathEditor from '../content/MathEditor'
import MathRenderer from '../content/MathRenderer'
import { contentRequest } from '../content/contentApi'
import { getBlueprints, getMyTickets, getMyTicket, getMistakes, resolveMistake, replyToMyTicket, studentGet, getAssignmentsPaged, submitAssignment, getAssessmentAttempt, type PracticeAttempt, type Assignment, type Mistake } from './studentApi'
import type { StudentView } from './StudentShell'
import { EmptyState, ErrorState, PageHeader, fmt, fmtDate, errorText, useResource, useSubjects, type State } from './studentShared'
import { scoreOutOfTen } from './scoreFormat'

export function Assignments({ initialAssignmentId }: { initialAssignmentId?: string | null } = {}) {
  const [page, setPage] = useState(1); const pageSize = 20;
  const assignments = useResource(signal => getAssignmentsPaged({ page, pageSize }, signal), [page]); const [selectedId, setSelectedId] = useState<string | null>(initialAssignmentId ?? null);
  useEffect(() => { if (initialAssignmentId) setSelectedId(initialAssignmentId) }, [initialAssignmentId])
  useEffect(() => {
    if (assignments.state.kind === 'ready' && assignments.state.data.items.length === 0 && page > 1) {
      const lastValid = assignments.state.data.totalCount > 0 ? Math.max(1, Math.ceil(assignments.state.data.totalCount / pageSize)) : 1
      if (lastValid !== page) setPage(lastValid)
    }
  }, [assignments.state, page, pageSize])
  const selected = useResource<Assignment | null>(signal => selectedId ? studentGet<Assignment>(`assignments/${encodeURIComponent(selectedId)}`, signal) : Promise.resolve(null), [selectedId]);
  return <div className="student-page"><PageHeader title="Bài tập được giao" description="Bài tập trong các khóa học bạn đã đăng ký, cùng hạn nộp và phản hồi của giáo viên." action={<button className="cm-btn" onClick={assignments.reload} disabled={assignments.state.kind === 'loading'}><RefreshCw size={15} /> Làm mới</button>} />
    {assignments.state.kind === 'loading' && <div className="student-surface student-loading">Đang tải bài tập…</div>}{assignments.state.kind === 'error' && <ErrorState message={assignments.state.message} retry={assignments.reload} />}
    {assignments.state.kind === 'ready' && (() => { const paged = assignments.state.data; const published = paged.items.filter(item => ['active', 'published', 'closed', 'archived'].includes(item.status.toLowerCase())); const totalPages = Math.max(1, paged.totalPages || Math.ceil(paged.totalCount / pageSize)); return published.length === 0 ? <div className="student-surface"><EmptyState icon={ClipboardCheck} title="Chưa có bài tập được giao" description="Bài tập sẽ xuất hiện ở đây khi giáo viên phát hành cho khóa học bạn đã đăng ký." /></div> : <><div className="student-assignment-list">{published.map(item => { const due = Date.parse(item.dueDate); const expired = Number.isFinite(due) && due < Date.now(); const submitted = item.mySubmission?.status === 'draft' ? null : item.mySubmission; return <article className="student-surface student-assignment" key={item.id}><div className="student-assignment-heading"><div><small>{item.courseName || item.classroomName || 'Khóa học'} · {item.createdByTeacherName || 'Giáo viên'}</small><h2>{item.title}</h2></div><span className={`student-assignment-status ${submitted?.status === 'graded' ? 'graded' : submitted ? 'submitted' : expired ? 'expired' : ''}`}>{submitted?.status === 'graded' ? 'Đã chấm' : submitted ? 'Đã nộp' : expired ? 'Hết hạn' : 'Chưa nộp'}</span></div>{item.description && <div className="student-assignment-description"><MathRenderer content={item.description} /></div>}<div className="student-assignment-meta"><span>Hạn nộp: {fmtDate(item.dueDate)}</span><span>Điểm tối đa: {fmt(item.maxScore, 1)}</span></div>{submitted?.score != null && <p className="student-assignment-score">Điểm: <strong>{fmt(submitted.score, 1)} / {fmt(item.maxScore, 1)}</strong>{submitted.gradedAt && <small> · Đã chấm {fmtDate(submitted.gradedAt)}</small>}</p>}{submitted?.feedback && <div className="student-assignment-feedback"><strong>Phản hồi giáo viên</strong><p>{submitted.feedback}</p></div>}<button className="cm-btn cm-btn-sm" onClick={() => setSelectedId(item.id)}>{submitted ? 'Xem bài đã nộp' : item.mySubmission?.status === 'draft' ? 'Tiếp tục bài làm' : 'Xem và làm bài'} <ArrowRight size={14} /></button></article>})}</div>{paged.totalCount > pageSize && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}><span style={{ fontSize: 13, opacity: 0.8 }}>Trang {page} / {totalPages} · {paged.totalCount} bài tập</span><div style={{ display: 'flex', gap: 8 }}><button type="button" className="cm-btn cm-btn-sm" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}><ChevronLeft size={14} /> Trang trước</button><button type="button" className="cm-btn cm-btn-sm" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>Trang sau <ChevronRight size={14} /></button></div></div>}</> })()}
    {selectedId && <div className="student-modal-backdrop" role="presentation" onClick={event => { if (event.target === event.currentTarget) setSelectedId(null) }}><section className="student-surface student-ticket-detail" role="dialog" aria-modal="true" aria-labelledby="assignment-title"><header><div><h2 id="assignment-title">{selected.state.kind === 'ready' ? selected.state.data?.title : 'Bài tập'}</h2><p>{selected.state.kind === 'ready' ? `${selected.state.data?.courseName || selected.state.data?.classroomName || 'Khóa học'} · Hạn ${fmtDate(selected.state.data?.dueDate)}` : 'Chi tiết bài tập'}</p></div><button className="cm-btn cm-btn-sm" onClick={() => setSelectedId(null)}><X size={16} /> Đóng</button></header>{selected.state.kind === 'loading' && <p className="student-muted">Đang tải đề bài…</p>}{selected.state.kind === 'error' && <ErrorState message={selected.state.message} retry={selected.reload} />}{selected.state.kind === 'ready' && selected.state.data && <AssignmentEditor assignment={selected.state.data} onSubmitted={() => { selected.reload(); assignments.reload() }} />}</section></div>}
  </div>
}
function AssignmentEditor({ assignment, onSubmitted }: { assignment: Assignment; onSubmitted: () => void }) {
  const [draft, setDraft] = useState(assignment.mySubmission?.content ?? '')
  const [attachmentUrl, setAttachmentUrl] = useState('')
  const [attachmentName, setAttachmentName] = useState('')
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const submitLock = useRef(false)
  const [error, setError] = useState('')
  const saved = assignment.mySubmission
  const graded = saved?.status === 'graded'
  const expired = Date.parse(assignment.dueDate) <= Date.now()
  const closed = !['active', 'published'].includes(assignment.status.toLowerCase())
  const alreadySubmitted = Boolean(saved && saved.status !== 'draft')

  async function uploadAttachment(file: File) {
    if (file.size > 10 * 1024 * 1024) {
      setError('Tệp đính kèm tối đa 10 MB.')
      return
    }
    setUploading(true)
    setError('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      const uploaded = await contentRequest<{ url: string; fileName: string }>('/api/v1/teacher/workspace/uploads/image', {
        method: 'POST',
        body: formData,
      })
      setAttachmentUrl(uploaded.url)
      setAttachmentName(uploaded.fileName || file.name)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setUploading(false)
    }
  }

  async function save(saveAsDraft: boolean) {
    if (submitLock.current || !draft.trim()) return
    submitLock.current = true
    setBusy(true)
    setError('')
    try {
      await submitAssignment(assignment.id, draft.trim(), saveAsDraft, attachmentUrl ? { attachmentUrl, attachmentName } : undefined)
      onSubmitted()
    } catch (err) {
      setError(errorText(err))
    } finally {
      submitLock.current = false
      setBusy(false)
    }
  }

  return <>
    <div className="student-assignment-instructions">{assignment.instructions
      ? <MathRenderer content={assignment.instructions} />
      : <p>Giáo viên chưa thêm hướng dẫn riêng cho bài này.</p>}</div>
    {saved && <div className="student-assignment-submitted">
      <strong>{saved.status === 'draft' ? 'Bản nháp đã lưu' : 'Bài làm đã nộp'}</strong>
      <small>{fmtDate(saved.submittedAt)}</small>
      <MathRenderer content={saved.content} />
    </div>}
    {error && <p className="student-inline-error" role="alert">{error}</p>}
    {graded ? <p className="student-muted">Bài đã được chấm. Nội dung nộp không thể thay đổi.</p>
      : closed ? <p className="student-muted">Bài tập đã đóng.</p>
      : expired ? <p className="student-muted">Đã quá hạn nộp bài.</p>
      : <form className="student-ticket-reply" onSubmit={event => { event.preventDefault(); void save(false) }}>
        <MathEditor label="Bài làm của bạn (hỗ trợ công thức LaTeX)" rows={7} value={draft} onChange={setDraft} placeholder="Viết lời giải. Bấm nút công thức để chèn ký hiệu Toán 12." />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
          <label className="cm-btn cm-btn-sm" style={{ cursor: 'pointer' }}>
            {uploading ? 'Đang tải tệp…' : 'Đính kèm ảnh / PDF bài làm'}
            <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) void uploadAttachment(f) }} />
          </label>
          {attachmentName && <span className="student-muted">Đã đính kèm: {attachmentName}</span>}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          {!alreadySubmitted && <button type="button" className="cm-btn" disabled={busy || !draft.trim()} onClick={() => void save(true)}>
            Lưu bản nháp
          </button>}
          <button className="cm-btn cm-btn-primary" disabled={busy || !draft.trim()}>
            {busy ? 'Đang lưu…' : alreadySubmitted ? 'Cập nhật bài nộp' : 'Nộp bài'} <Send size={15} />
          </button>
        </div>
      </form>}
  </>
}


export function Mistakes({ navigate }: { navigate: (v: StudentView) => void }) { const { state, reload } = useResource(signal => getMistakes(signal)); const [busyId, setBusyId] = useState<string | null>(null); const resolveLock = useRef(false); const [error, setError] = useState(''); const resolve = async (id: string) => { if (resolveLock.current) return; resolveLock.current = true; setBusyId(id); setError(''); try { await resolveMistake(id); reload() } catch (e) { setError(errorText(e)) } finally { resolveLock.current = false; setBusyId(null) } }
  return <div className="student-page"><PageHeader title="Ôn lỗi sai" description="Câu hỏi sai trong các bài đã nộp, theo đúng dữ liệu lưu của bạn." action={<button className="cm-btn" onClick={reload} disabled={state.kind === 'loading'}><RefreshCw size={15} /> Làm mới</button>} />{error && <div className="student-inline-error" role="alert">{error}</div>}{state.kind === 'loading' && <div className="student-surface student-loading">Đang tải sổ lỗi sai…</div>}{state.kind === 'error' && <ErrorState message={state.message} retry={reload} />}{state.kind === 'ready' && !state.data.length && <div className="student-surface"><EmptyState icon={CheckCircle2} title="Chưa có câu trả lời sai được ghi nhận" description="Sau khi hoàn thành bài đánh giá có câu trả lời sai, câu hỏi sẽ được lưu để bạn xem lại." action={<button className="cm-btn cm-btn-sm" onClick={() => navigate('practice')}>Bắt đầu luyện tập</button>} /></div>}{state.kind === 'ready' && state.data.map(item => <MistakeCard key={item.responseId} item={item} busy={busyId === item.responseId} onResolve={() => void resolve(item.responseId)} />)}</div>
}
function MistakeCard({ item, busy, onResolve }: { item: Mistake; busy: boolean; onResolve: () => void }) { const [expanded, setExpanded] = useState(false); return <article className={`student-surface student-mistake ${item.isResolved ? 'resolved' : ''}`}><div className="student-mistake-head"><div><small>{item.chapterTitle || 'Toán 12'} · {fmtDate(item.lastAttemptAt)}</small><strong>{item.wrongCount} lần trả lời sai</strong></div><span className={item.isResolved ? 'resolved' : ''}>{item.isResolved ? 'Đã khắc phục' : 'Cần ôn tập'}</span></div><div className="student-mistake-prompt"><MathRenderer content={item.prompt} /></div>{expanded && <div className="student-mistake-review"><p><strong>Câu trả lời đã lưu:</strong> {item.studentAnswer || 'Không có dữ liệu đáp án.'}</p>{item.correctAnswer && <p><strong>Đáp án:</strong> <MathRenderer content={item.correctAnswer} inline /></p>}{item.explanation && <div><strong>Giải thích</strong><MathRenderer content={item.explanation} /></div>}{!item.correctAnswer && <p className="student-muted">{item.explanation || 'Đáp án chưa được phát hành.'}</p>}</div>}<div className="student-mistake-actions"><button className="cm-btn cm-btn-sm" onClick={() => setExpanded(v => !v)}>{expanded ? 'Thu gọn' : 'Xem lời giải'}</button>{!item.isResolved && <button className="cm-btn cm-btn-primary cm-btn-sm" onClick={onResolve} disabled={busy}>{busy ? 'Đang lưu…' : 'Đã ôn lại'}</button>}</div></article> }


export function Assessments({ navigate, resume }: { navigate: (v: StudentView) => void; resume: (id: string) => void }) { const { state, reload } = useResource(signal => studentGet<PracticeAttempt[]>('me/assessment-attempts', signal)); const [selectedId, setSelectedId] = useState<string | null>(null); const selected = useResource(signal => selectedId ? getAssessmentAttempt(selectedId, signal) : Promise.resolve(null), [selectedId]); const blueprints = useSubjects(); const blueprintResource = useResource(signal => blueprints.state.kind === 'ready' && blueprints.state.data[0] ? getBlueprints(blueprints.state.data[0].id, signal) : Promise.resolve([]), [blueprints.state.kind === 'ready' ? blueprints.state.data[0]?.id : null]); return <div className="student-page"><PageHeader title="Bài đánh giá" description="Bài đánh giá cá nhân và cấu trúc đề tham khảo cho Toán 12." action={<button className="cm-btn" onClick={reload} disabled={state.kind === 'loading'}><RefreshCw size={15} /> Làm mới</button>} /><section className="student-surface"><div className="student-section-head"><div><span className="student-section-icon"><FileText size={17} /></span><div><h2>Lượt đánh giá của tôi</h2><p>{state.kind === 'ready' ? `${state.data.length} lượt được ghi nhận` : 'Lưu theo tài khoản'}</p></div></div></div>{state.kind === 'loading' && <p className="student-muted">Đang tải lượt đánh giá…</p>}{state.kind === 'error' && <ErrorState message={state.message} retry={reload} />}{state.kind === 'ready' && !state.data.length && <EmptyState icon={FileText} title="Chưa có lượt đánh giá" description="Lượt luyện tập có tính giờ sẽ xuất hiện tại đây sau khi bạn nộp bài." action={<button className="cm-btn cm-btn-primary cm-btn-sm" onClick={() => navigate('practice')}>Làm bài có tính giờ</button>} />}{state.kind === 'ready' && state.data.map((item, index) => { const status = String(item.completionStatus ?? ''); const id = String(item.id ?? ''); const canResume = status.toLowerCase() !== 'completed' && id.startsWith('sess_'); return <article className="student-ticket-row" key={id || index}><strong>{assessmentTitle(String(item.assessmentId ?? ''))}</strong><span>{attemptStatus(status)}</span><small>{fmtDate(String(item.completedAt ?? item.startedAt ?? ''))} · {item.scoreScaled == null ? 'Chưa có điểm' : scoreOutOfTen(Number(item.scoreScaled), Number(item.scoreScaled) <= 1 ? 'fraction' : 'ten')}</small>{canResume && <button className="cm-btn cm-btn-sm" onClick={() => { resume(id); window.localStorage.setItem('student-active-session', id); navigate('practice') }}>Tiếp tục bài</button>}{status.toLowerCase() === 'completed' && id.startsWith('sess_') && <button className="cm-btn cm-btn-sm" onClick={() => { resume(id); navigate('practice') }}>Xem kết quả</button>}{!id.startsWith('sess_') && <button className="cm-btn cm-btn-sm" onClick={() => setSelectedId(id)}>Chi tiết</button>}</article> })}</section><section className="student-surface student-blueprints"><div className="student-section-head"><div><span className="student-section-icon"><Target size={17} /></span><div><h2>Cấu trúc đề tham khảo</h2><p>Thông tin phát hành từ máy chủ</p></div></div></div>{blueprintResource.state.kind === 'loading' && <p className="student-muted">Đang tải cấu trúc đề…</p>}{blueprintResource.state.kind === 'error' && <ErrorState message={blueprintResource.state.message} retry={blueprintResource.reload} />}{blueprintResource.state.kind === 'ready' && !blueprintResource.state.data.length && <p className="student-muted">Chưa có cấu trúc đề đã xác minh.</p>}{blueprintResource.state.kind === 'ready' && blueprintResource.state.data.map(item => <article className="student-blueprint" key={item.blueprintId}><div><strong>{item.title}</strong><span>{blueprintStatus(item.verificationStatus)}</span></div><p>{item.description}</p><small>{blueprintStatus(item.verificationStatus)} · Thông tin cấu trúc, chưa có quy trình bắt đầu đề từ blueprint này.</small><small>{item.applicableYear} · {item.totalQuestions} câu · {item.durationMinutes} phút · {item.maxScore} điểm</small><ul>{item.sections.map(section => <li key={section.sectionIndex}>{section.title} · {section.questionCount} câu · {section.scoringRuleDescription}</li>)}</ul></article>)}</section>{selectedId && <AttemptDetail state={selected.state} retry={selected.reload} close={() => setSelectedId(null)} />}</div> }

function assessmentTitle(id: string) { const clean = id.replace(/^asmt_?/i, '').replaceAll('_', ' ').trim(); return clean ? clean.replace(/\bmath12\b/i, 'Toán 12').replace(/\bc(\d+)\b/i, 'Chương $1').replace(/\bb(\d+)\b/i, 'Bài $1') : 'Bài đánh giá'}
function attemptStatus(status: string) { return ({ completed: 'Đã hoàn thành', incomplete: 'Chưa hoàn thành', 'in-progress': 'Đang làm', in_progress: 'Đang làm', passed: 'Đạt', failed: 'Chưa đạt', 'not-attempted': 'Chưa làm' } as Record<string, string>)[status.toLowerCase()] ?? 'Trạng thái chưa xác định' }
function blueprintStatus(status: string) { return ({ verified_official: 'Đã xác minh chính thức', verified_legacy: 'Đã xác minh từ đề cũ', unverified_practice: 'Đề luyện tập chưa xác minh' } as Record<string, string>)[status.toLowerCase()] ?? 'Chưa xác minh'}
function AttemptDetail({ state, retry, close }: { state: State<PracticeAttempt | null>; retry: () => void; close: () => void }) { return <div className="student-modal-backdrop" role="presentation" onClick={event => { if (event.target === event.currentTarget) close() }}><section className="student-surface student-ticket-detail" role="dialog" aria-modal="true" aria-labelledby="attempt-detail-title"><header><div><h2 id="attempt-detail-title">Chi tiết lượt làm</h2><p>{state.kind === 'ready' && state.data ? assessmentTitle(state.data.assessmentId) : 'Lượt đánh giá của bạn'}</p></div><button className="cm-btn cm-btn-sm" onClick={close}><X size={16} /> Đóng</button></header>{state.kind === 'loading' && <p className="student-muted">Đang tải lượt làm…</p>}{state.kind === 'error' && <ErrorState message={state.message} retry={retry} />}{state.kind === 'ready' && state.data && <div className="student-attempt-detail"><p>{attemptStatus(state.data.completionStatus)} · Bắt đầu {fmtDate(state.data.startedAt)}</p><p>Trả lời {Object.keys(state.data.responses ?? {}).length} câu</p>{state.data.completionStatus === 'completed' && <p>Điểm: {state.data.scoreScaled == null ? 'Chưa phát hành' : scoreOutOfTen(state.data.scoreScaled, state.data.scoreScaled <= 1 ? 'fraction' : 'ten')}</p>}<p>{state.data.scoreScaled == null ? 'Đáp án và kết quả chi tiết có thể chưa được phát hành cho lượt này.' : 'Chi tiết được giới hạn theo trạng thái phát hành của máy chủ.'}</p></div>}</section></div> }

export function Support({ user }: { user: AuthUser }) {
  const [page, setPage] = useState(1); const [selected, setSelected] = useState<string | null>(null); const { state, reload } = useResource(signal => getMyTickets({ page, pageSize: 8 }, signal), [page]);
  return <div className="student-page"><PageHeader title="Hỗ trợ" description="Gửi yêu cầu và theo dõi trao đổi riêng của bạn." action={<button className="cm-btn" onClick={reload} disabled={state.kind === 'loading'}><RefreshCw size={15} /> Làm mới</button>} /><div className="student-support-layout"><section className="student-surface student-support-form"><h2>Gửi yêu cầu hỗ trợ</h2><SupportRequestForm userEmail={user.email ?? ''} subjectPlaceholder="Nhập tiêu đề…" onSuccess={reload} /></section><section className="student-surface student-support-tickets"><div className="student-section-head"><div><span className="student-section-icon"><LifeBuoyIcon /></span><div><h2>Yêu cầu của tôi</h2><p>{state.kind === 'ready' ? `${state.data.total} yêu cầu` : 'Ticket riêng tư'}</p></div></div></div>{state.kind === 'loading' && <p className="student-muted">Đang tải yêu cầu…</p>}{state.kind === 'error' && <ErrorState message={state.message} retry={reload} />}{state.kind === 'ready' && !state.data.items.length && <p className="student-muted">Chưa có yêu cầu hỗ trợ nào.</p>}{state.kind === 'ready' && state.data.items.map((ticket, index) => { const item = ticket as Record<string, unknown>; const id = String(item.id ?? index); return <button type="button" className="student-ticket-row student-ticket-button" key={id} onClick={() => setSelected(id)}><strong>{String(item.subject ?? 'Yêu cầu hỗ trợ')}</strong><span>{supportStatus(String(item.status ?? ''))}</span><small>{String(item.ticketCode ?? '')} · {fmtDate(String(item.updatedAt ?? ''))}</small></button> })}{state.kind === 'ready' && state.data.total > 8 && <div className="student-pagination"><span>Trang {state.data.page} / {Math.max(1, Math.ceil(state.data.total / 8))}</span><button className="cm-btn cm-btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><ChevronLeft size={14} /> Trước</button><button className="cm-btn cm-btn-sm" disabled={page * 8 >= state.data.total} onClick={() => setPage(p => p + 1)}>Sau <ChevronRight size={14} /></button></div>}</section></div>{selected && <TicketDetail ticketId={selected} close={() => setSelected(null)} />}</div>
}
function TicketDetail({ ticketId, close }: { ticketId: string; close: () => void }) {
  const detail = useResource(signal => getMyTicket(ticketId, signal), [ticketId]); const [draft, setDraft] = useState(''); const [busy, setBusy] = useState(false); const replyLock = useRef(false); const [error, setError] = useState('');
  const reply = async (event: FormEvent) => { event.preventDefault(); if (!draft.trim() || busy || replyLock.current) return; replyLock.current = true; setBusy(true); setError(''); try { await replyToMyTicket(ticketId, draft.trim()); setDraft(''); detail.reload() } catch (e) { setError(errorText(e)) } finally { replyLock.current = false; setBusy(false) } };
  return <div className="student-modal-backdrop" role="presentation" onClick={event => { if (event.target === event.currentTarget) close() }}><section className="student-surface student-ticket-detail" role="dialog" aria-modal="true" aria-labelledby="ticket-detail-title"><header><div><h2 id="ticket-detail-title">{detail.state.kind === 'ready' ? detail.state.data.subject : 'Trao đổi hỗ trợ'}</h2><p>{detail.state.kind === 'ready' ? `${detail.state.data.ticketCode} · ${supportStatus(detail.state.data.status)}` : 'Cuộc trò chuyện riêng tư'}</p></div><button className="cm-btn cm-btn-sm" onClick={close}><X size={16} /> Đóng</button></header>{detail.state.kind === 'loading' && <p className="student-muted">Đang tải nội dung…</p>}{detail.state.kind === 'error' && <ErrorState message={detail.state.message} retry={detail.reload} />}{detail.state.kind === 'ready' && <><div className="student-ticket-messages">{detail.state.data.messages.map(message => <article key={message.id}><small>{message.senderName} · {message.senderRole} · {fmtDate(message.createdAt)}</small><p>{message.body}</p></article>)}</div>{error && <p className="student-inline-error" role="alert">{error}</p>}{detail.state.data.status.toLowerCase() === 'closed' ? <p className="student-muted">Yêu cầu này đã đóng và không nhận thêm phản hồi.</p> : <form className="student-ticket-reply" onSubmit={reply}><textarea rows={3} maxLength={4000} value={draft} onChange={event => setDraft(event.target.value)} placeholder="Viết phản hồi…" aria-label="Phản hồi yêu cầu hỗ trợ" /><button className="cm-btn cm-btn-primary" disabled={busy || !draft.trim()}>{busy ? 'Đang gửi…' : 'Gửi phản hồi'} <Send size={15} /></button></form>}</>}</section></div>
}

function LifeBuoyIcon() { return <LifeBuoy size={17} /> }
function supportStatus(status: string) { return ({ open: 'Đang mở', in_progress: 'Đang xử lý', replied: 'Đã phản hồi', resolved: 'Đã giải quyết', closed: 'Đã đóng' }[status.toLowerCase()] ?? status ?? 'Chưa rõ trạng thái') }
