import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Check, RefreshCw, Send } from 'lucide-react'
import { contentRequest, expectArray, expectObject } from '../content/contentApi'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'
import { useTeacherModalLock } from './useTeacherModalLock'

interface ClassroomRef { classroomId: string; name: string; studentCount: number; activeAssignmentsCount: number; averageMasteryPercent: number; atRiskStudentCount: number }
interface AtRiskStudent { studentId: string; fullName: string; email: string; overallMasteryPercent: number; riskLevel: string; primaryWeakTopic: string; consecutiveMistakesCount: number; interventionStatus: string }
interface AnalyticsData {
  classroomId: string; classroomName: string; subject: string; totalStudents: number; cohortAverageMasteryPercent: number
  curriculumCompletionRatePercent: number; mockExamAverageScore: number; difficultTopics: { topicName: string; chapterTitle: string; cohortAccuracyPercent: number; affectedStudentsCount: number; totalAttemptsCount: number; cognitiveLevel: string }[]
  atRiskStudents: AtRiskStudent[]; masteryDistribution: Record<string, number>
}
interface Recommendation { recommendationId: string; title: string; detectionNarrative: string; dataEvidence: string; priority: string; actionType: string; suggestedTopic: string; actionableDescription: string; isActioned: boolean }
interface AlertItem { id: string; studentId: string; studentName: string; classId: string; className: string; severity: string; type: string; message: string; createdAt: string; status: string; resolutionNote?: string }
interface Intervention { interventionId: string; classroomId: string; studentId: string; studentName: string; topicName: string; initialMasteryScore: number; currentMasteryScore: number; masteryDelta: number; status: string; assignedAt: string }
const number = (value: number, fractionDigits = 1) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: fractionDigits }).format(value)
const dateTime = (value: string) => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const riskLabel = (value: string) => ({ high: 'Cần ưu tiên', medium: 'Cần theo dõi', low: 'Ổn định' }[value.toLowerCase()] ?? value)

export default function TeacherAnalyticsPage() {
  const [classrooms, setClassrooms] = useState<ClassroomRef[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const [interventions, setInterventions] = useState<Intervention[]>([])
  const [loadingClasses, setLoadingClasses] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [interventionStudent, setInterventionStudent] = useState<AtRiskStudent | null>(null)
  const [interventionTitle, setInterventionTitle] = useState('')
  const [interventionTopic, setInterventionTopic] = useState('')
  const [interventionInstructions, setInterventionInstructions] = useState('')
  const [interventionDueDate, setInterventionDueDate] = useState('')
  useTeacherModalLock(interventionStudent !== null)

  const loadClassrooms = useCallback(async (signal?: AbortSignal) => {
    setLoadingClasses(true)
    setError(null)
    try {
      const list = expectArray<ClassroomRef>(await contentRequest<unknown>('/api/v1/teacher/classrooms', { signal }), 'lớp giảng dạy')
      setClassrooms(list)
      setSelectedId(current => current || list[0]?.classroomId || '')
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh sách lớp.')
    } finally {
      if (!signal?.aborted) setLoadingClasses(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void loadClassrooms(controller.signal)
    return () => controller.abort()
  }, [loadClassrooms])

  const loadDetail = useCallback(async (signal?: AbortSignal) => {
    if (!selectedId) {
      setAnalytics(null)
      setRecommendations([])
      setAlerts([])
      setInterventions([])
      return
    }
    setLoadingDetail(true)
    setError(null)
    setAnalytics(null)
    setRecommendations([])
    setAlerts([])
    setInterventions([])
    try {
      const [analyticsRes, recommendationsRes, alertsRes, interventionsRes] = await Promise.all([
        contentRequest<unknown>(`/api/v1/teacher/classrooms/${encodeURIComponent(selectedId)}/analytics`, { signal }),
        contentRequest<unknown>(`/api/v1/teacher/classrooms/${encodeURIComponent(selectedId)}/recommendations`, { signal }),
        contentRequest<unknown>('/api/v1/teacher/alerts', { signal }),
        contentRequest<unknown>(`/api/v1/teacher/classrooms/${encodeURIComponent(selectedId)}/interventions`, { signal }),
      ])
      setAnalytics(expectObject(analyticsRes, 'phân tích lớp học') as unknown as AnalyticsData)
      setRecommendations(expectArray<Recommendation>(recommendationsRes, 'khuyến nghị sư phạm'))
      setAlerts(expectArray<AlertItem>(alertsRes, 'cảnh báo học tập').filter(item => item.classId === selectedId))
      setInterventions(expectArray<Intervention>(interventionsRes, 'can thiệp học tập'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được phân tích lớp học.')
    } finally {
      if (!signal?.aborted) setLoadingDetail(false)
    }
  }, [selectedId])

  useEffect(() => {
    const controller = new AbortController()
    void loadDetail(controller.signal)
    return () => controller.abort()
  }, [loadDetail])

  const updateAlert = async (alertId: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/teacher/alerts/${encodeURIComponent(alertId)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'resolved', resolutionNote: 'Giáo viên đã xem xét' }) })
      setAlerts(current => current.map(item => item.id === alertId ? { ...item, status: 'resolved', resolutionNote: 'Giáo viên đã xem xét' } : item))
      setNotice('Đã cập nhật trạng thái cảnh báo.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật cảnh báo.')
    } finally {
      setPending(false)
    }
  }

  const resolveAllAlerts = async () => {
    if (pending || activeAlerts.length === 0) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await Promise.all(activeAlerts.map(item => contentRequest(`/api/v1/teacher/alerts/${encodeURIComponent(item.id)}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'resolved', resolutionNote: 'Giáo viên đã xem xét' }),
      })))
      const resolvedIds = new Set(activeAlerts.map(item => item.id))
      setAlerts(current => current.map(item => resolvedIds.has(item.id) ? { ...item, status: 'resolved', resolutionNote: 'Giáo viên đã xem xét' } : item))
      setNotice(`Đã xử lý ${number(activeAlerts.length, 0)} cảnh báo của lớp này.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xử lý cảnh báo.')
    } finally {
      setPending(false)
    }
  }

  const openIntervention = (student: AtRiskStudent) => {
    setInterventionStudent(student)
    setInterventionTopic(student.primaryWeakTopic)
    setInterventionTitle(`Ôn tập bổ trợ: ${student.primaryWeakTopic}`)
    setInterventionInstructions('Hoàn thành các bài tập củng cố để cải thiện mức độ thành thạo chủ đề.')
    const due = new Date(Date.now() + 7 * 86400000)
    setInterventionDueDate(new Date(due.getTime() - due.getTimezoneOffset() * 60000).toISOString().slice(0, 16))
    setError(null)
  }

  const createIntervention = async () => {
    if (!interventionStudent || !interventionTitle.trim() || !interventionTopic.trim() || !interventionDueDate || pending) return
    if (!Number.isFinite(Date.parse(interventionDueDate)) || Date.parse(interventionDueDate) <= Date.now()) {
      setError('Hạn hoàn thành phải là thời điểm trong tương lai.')
      return
    }
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest('/api/v1/teacher/interventions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ classroomId: selectedId, targetStudentIds: [interventionStudent.studentId], title: interventionTitle.trim(), targetTopic: interventionTopic.trim(), instructions: interventionInstructions.trim() || null, dueDate: new Date(interventionDueDate).toISOString() }) })
      setInterventionStudent(null)
      setNotice('Đã giao nội dung ôn tập bổ trợ cho học sinh.')
      await loadDetail()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể giao nội dung ôn tập.')
    } finally {
      setPending(false)
    }
  }

  const activeAlerts = alerts.filter(item => !['resolved', 'dismissed'].includes(item.status.toLowerCase()))
  const topicBars = useMemo(() => Object.entries(analytics?.masteryDistribution ?? {}).filter(([, value]) => Number.isFinite(value) && value >= 0), [analytics])
  const maxTopic = Math.max(1, ...topicBars.map(([, value]) => value))

  return <div className="teacher-page teacher-analytics">
    <header className="cm-header"><div><h1>Phân tích học tập</h1><p>Số liệu theo lớp, chủ đề cần chú ý và hành động hỗ trợ đang triển khai.</p></div><div className="cm-actions"><select className="cm-select" aria-label="Lớp phân tích" value={selectedId} onChange={event => setSelectedId(event.target.value)} disabled={loadingClasses || classrooms.length === 0}><option value="">Chọn lớp</option>{classrooms.map(cls => <option key={cls.classroomId} value={cls.classroomId}>{cls.name}</option>)}</select><button type="button" className="cm-btn" onClick={() => { void loadClassrooms(); void loadDetail() }} disabled={loadingClasses || loadingDetail}><RefreshCw size={16} className={loadingClasses || loadingDetail ? 'spin' : ''} /> Làm mới</button></div></header>
    {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không tải được dữ liệu phân tích</strong><div>{error}</div><button type="button" className="cm-btn cm-btn-sm" onClick={() => { void loadClassrooms(); void loadDetail() }}>Thử lại</button></div></div>}
    {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}
    {!loadingClasses && classrooms.length === 0 ? <section className="cm-card content-inline-state">Chưa có lớp học được phân công để phân tích.</section> : <>
      <section className="metrics content-metrics teacher-analytics-metrics" aria-busy={loadingClasses || loadingDetail}>
        <div className="metric"><div className="metric-label">Học sinh trong lớp</div><div className="metric-value">{loadingDetail ? '—' : number(analytics?.totalStudents ?? 0, 0)}</div><p>Từ roster lớp đang chọn</p></div>
        <div className="metric"><div className="metric-label">Mức độ thành thạo</div><div className="metric-value">{loadingDetail ? '—' : `${number(analytics?.cohortAverageMasteryPercent ?? 0)}%`}</div><p>Trung bình theo dữ liệu học tập</p></div>
        <div className="metric"><div className="metric-label">Hoàn thành chương trình</div><div className="metric-value">{loadingDetail ? '—' : `${number(analytics?.curriculumCompletionRatePercent ?? 0)}%`}</div><p>Tiến độ bài học trong lớp</p></div>
        <div className="metric"><div className="metric-label">Học sinh cần hỗ trợ</div><div className="metric-value">{loadingDetail ? '—' : number(analytics?.atRiskStudents.length ?? 0, 0)}</div><p>Danh sách từ phân tích lớp</p></div>
      </section>
      {analytics && <p className="teacher-muted teacher-analytics-subject">{analytics.classroomName} · {analytics.subject} · Điểm thi thử trung bình {number(analytics.mockExamAverageScore)}</p>}
      <div className="cm-grid-2 teacher-section">
        <section className="cm-card"><div className="cm-card-title">Phân bố mức độ thành thạo</div>{loadingDetail ? <p className="content-inline-state">Đang tải số liệu…</p> : topicBars.length === 0 ? <p className="content-inline-state">Chưa có dữ liệu phân bố trong lớp này.</p> : <div className="teacher-chart" role="list" aria-label="Phân bố mức độ thành thạo">{topicBars.map(([label, value]) => <div className="teacher-chart-row" role="listitem" key={label}><span>{teacherStatusLabel(label)}</span><span className="teacher-chart-track"><span style={{ width: `${(value / maxTopic) * 100}%` }} /></span><strong className="teacher-chart-value">{number(value)}%</strong></div>)}</div>}</section>
        <section className="cm-card"><div className="cm-card-title"><span>Cảnh báo lớp</span><div className="cm-actions"><span className="cm-badge cm-badge-warn">{loadingDetail ? '—' : `${activeAlerts.length} đang mở`}</span><button type="button" className="cm-btn cm-btn-sm" disabled={pending || activeAlerts.length === 0} onClick={() => void resolveAllAlerts()}>Xử lý cảnh báo lớp này</button></div></div>{loadingDetail ? <p className="content-inline-state">Đang tải cảnh báo…</p> : alerts.length === 0 ? <p className="content-inline-state">Lớp chưa có cảnh báo học tập.</p> : <div className="cm-table-wrap teacher-inner-table"><table className="cm-table"><thead><tr><th>Học sinh</th><th>Cảnh báo</th><th>Mức độ</th><th>Trạng thái</th><th></th></tr></thead><tbody>{alerts.slice(0, 8).map(alert => <tr key={alert.id}><td>{alert.studentName}</td><td className="teacher-text-preview">{alert.message}</td><td>{riskLabel(alert.severity)}</td><td><span className={`cm-badge ${teacherStatusClass(alert.status)}`}>{teacherStatusLabel(alert.status)}</span></td><td>{!['resolved', 'dismissed'].includes(alert.status.toLowerCase()) && <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void updateAlert(alert.id)}>Đánh dấu đã xử lý</button>}</td></tr>)}</tbody></table></div>}</section>
      </div>
      <section className="cm-card teacher-section"><div className="cm-card-title">Chủ đề học sinh còn gặp khó khăn</div>{loadingDetail ? <p className="content-inline-state">Đang tải chủ đề…</p> : !analytics?.difficultTopics.length ? <p className="content-inline-state">Chưa có chủ đề khó nổi bật theo dữ liệu hiện có.</p> : <div className="cm-table-wrap"><table className="cm-table teacher-topic-table"><thead><tr><th>Chủ đề</th><th>Chương</th><th>Độ chính xác</th><th>Học sinh bị ảnh hưởng</th><th>Lượt làm</th></tr></thead><tbody>{analytics.difficultTopics.map(topic => <tr key={`${topic.chapterTitle}-${topic.topicName}`}><td><strong>{topic.topicName}</strong></td><td>{topic.chapterTitle}</td><td>{number(topic.cohortAccuracyPercent)}%</td><td>{topic.affectedStudentsCount}</td><td>{topic.totalAttemptsCount}</td></tr>)}</tbody></table></div>}</section>
      <section className="cm-card teacher-section"><div className="cm-card-title">Học sinh cần theo dõi</div>{loadingDetail ? <p className="content-inline-state">Đang tải danh sách…</p> : !analytics?.atRiskStudents.length ? <p className="content-inline-state">Không có học sinh cần hỗ trợ theo chỉ số hiện tại.</p> : <div className="cm-table-wrap"><table className="cm-table teacher-risk-table"><thead><tr><th>Học sinh</th><th>Mức độ rủi ro</th><th>Chủ đề yếu</th><th>Lỗi liên tiếp</th><th>Can thiệp</th><th>Thao tác</th></tr></thead><tbody>{analytics.atRiskStudents.map(student => <tr key={student.studentId}><td><strong>{student.fullName}</strong><small className="teacher-muted">{student.email}</small></td><td><span className={`cm-badge ${student.riskLevel === 'high' ? 'cm-badge-danger' : 'cm-badge-warn'}`}>{riskLabel(student.riskLevel)} · {number(student.overallMasteryPercent)}%</span></td><td>{student.primaryWeakTopic || '—'}</td><td>{student.consecutiveMistakesCount}</td><td><span className={`cm-badge ${teacherStatusClass(student.interventionStatus)}`}>{teacherStatusLabel(student.interventionStatus)}</span></td><td><button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => openIntervention(student)}>Giao ôn tập</button></td></tr>)}</tbody></table></div>}</section>
      <section className="cm-card teacher-section"><div className="cm-card-title">Khuyến nghị sư phạm</div>{loadingDetail ? <p className="content-inline-state">Đang tải khuyến nghị…</p> : recommendations.length === 0 ? <p className="content-inline-state">Chưa có khuyến nghị từ dữ liệu lớp.</p> : <div className="teacher-recommendation-list">{recommendations.map(item => <article key={item.recommendationId}><div><strong>{item.title}</strong><span className={`cm-badge ${item.priority === 'high' ? 'cm-badge-warn' : ''}`}>{teacherStatusLabel(item.priority)}</span>{item.isActioned && <span className="cm-badge cm-badge-success">Đã thực hiện</span>}</div><p>{item.detectionNarrative}</p>{item.dataEvidence && <small>Dữ liệu: {item.dataEvidence}</small>}{item.actionableDescription && <p>{item.actionableDescription}</p>}{item.suggestedTopic && <small>Chủ đề gợi ý: {item.suggestedTopic}</small>}</article>)}</div>}</section>
      <section className="cm-card teacher-section"><div className="cm-card-title">Can thiệp đã giao</div>{loadingDetail ? <p className="content-inline-state">Đang tải hoạt động hỗ trợ…</p> : interventions.length === 0 ? <p className="content-inline-state">Chưa có can thiệp học tập nào.</p> : <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Học sinh</th><th>Chủ đề</th><th>Mức độ ban đầu</th><th>Hiện tại</th><th>Thay đổi</th><th>Trạng thái</th><th>Ngày giao</th></tr></thead><tbody>{interventions.map((item, index) => <tr key={`${item.interventionId}-${item.studentId}-${index}`}><td>{item.studentName}</td><td>{item.topicName}</td><td>{number(item.initialMasteryScore)}%</td><td>{number(item.currentMasteryScore)}%</td><td>{number(item.masteryDelta)}%</td><td><span className={`cm-badge ${teacherStatusClass(item.status)}`}>{teacherStatusLabel(item.status)}</span></td><td>{dateTime(item.assignedAt)}</td></tr>)}</tbody></table></div>}</section>
    </>}
    {interventionStudent && <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !pending) setInterventionStudent(null) }}><section className="cm-modal teacher-intervention-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-intervention-title"><div className="cm-modal-header"><h2 id="teacher-intervention-title">Giao nội dung ôn tập</h2><button type="button" className="cm-btn cm-btn-sm" disabled={pending} aria-label="Đóng" onClick={() => setInterventionStudent(null)}>×</button></div><p className="teacher-muted">{interventionStudent.fullName} · {interventionStudent.primaryWeakTopic}</p><div className="cm-form-group"><label htmlFor="intervention-title">Tiêu đề</label><input id="intervention-title" className="cm-input" value={interventionTitle} onChange={event => setInterventionTitle(event.target.value)} /></div><div className="cm-form-group"><label htmlFor="intervention-topic">Chủ đề</label><input id="intervention-topic" className="cm-input" value={interventionTopic} onChange={event => setInterventionTopic(event.target.value)} /></div><div className="cm-form-group"><label htmlFor="intervention-instructions">Hướng dẫn</label><textarea id="intervention-instructions" className="cm-textarea" rows={3} value={interventionInstructions} onChange={event => setInterventionInstructions(event.target.value)} /></div><div className="cm-form-group"><label htmlFor="intervention-due-date">Hạn hoàn thành</label><input id="intervention-due-date" className="cm-input" type="datetime-local" value={interventionDueDate} onChange={event => setInterventionDueDate(event.target.value)} /></div><p className="teacher-inline-note">Hệ thống tạo nhiệm vụ ôn tập trong lớp và theo dõi tiến độ theo quy tắc hiện có.</p><div className="teacher-modal-actions"><button type="button" className="cm-btn" disabled={pending} onClick={() => setInterventionStudent(null)}>Huỷ</button><button type="button" className="cm-btn cm-btn-primary" disabled={pending || !interventionTitle.trim() || !interventionTopic.trim() || !interventionDueDate} onClick={() => void createIntervention()}><Send size={14} />{pending ? 'Đang giao…' : 'Giao ôn tập'}</button></div></section></div>}
  </div>
}
