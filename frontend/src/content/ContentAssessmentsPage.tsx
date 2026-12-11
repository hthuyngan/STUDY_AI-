import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Archive, Check, ChevronLeft, ChevronRight, Edit3, Eye, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react'
import { contentRequest, expectObject, expectPaged } from './contentApi'
import MathRenderer from './MathRenderer'

const STATUS_BADGE: Record<string, string> = {
  published: 'cm-badge-success',
  active: 'cm-badge-success',
  draft: '',
  pending: 'cm-badge-warn',
  archived: 'cm-badge-danger',
}

const STATUS_LABEL: Record<string, string> = {
  published: 'Đã xuất bản',
  active: 'Đang hoạt động',
  draft: 'Bản nháp',
  pending: 'Chờ duyệt',
  archived: 'Đã lưu trữ',
}

const SCOPE_LABEL: Record<string, string> = {
  lesson: 'Theo bài học',
  chapter: 'Theo chương',
  curriculum: 'Tổng hợp Toán 12',
}

type AssessmentPurposeTab = 'lesson_assessment' | 'exam_template'
type TemplateScope = 'lesson' | 'chapter' | 'curriculum'

interface AssessmentItem {
  id: string
  title?: string
  assessmentPurpose?: AssessmentPurposeTab
  templateScope?: TemplateScope
  lessonId?: string | null
  lessonTitle?: string
  chapterId?: string | null
  chapterName?: string | null
  passingScore?: number
  durationMinutes?: number
  questionCount?: number
  status?: string
  isUsed?: boolean
  rowVersion?: string | null
  questions?: { id?: string; questionId?: string; prompt?: string; points?: number }[]
  composedQuestions?: { questionId: string; prompt?: string; orderIndex?: number; points?: number }[]
}

interface AssessmentReadiness {
  assessmentId: string
  isReady: boolean
  issues: { code: string; questionId?: string | null; message: string }[]
}

interface ChapterRef {
  id: string
  title: string
}

interface LessonRef {
  id: string
  title: string
  chapterId?: string
}

interface BankQuestion {
  id: string
  code?: string
  prompt?: string
  content?: string
  type?: string
  questionType?: string
  chapterId?: string
  lessonId?: string
  status?: string
}

function assessmentTitle(item: AssessmentItem) {
  return item.title?.trim() || item.lessonTitle?.trim() || ''
}

export default function ContentAssessmentsPage() {
  const [activeTab, setActiveTab] = useState<AssessmentPurposeTab>('lesson_assessment')
  const [items, setItems] = useState<AssessmentItem[]>([])
  const [chapters, setChapters] = useState<ChapterRef[]>([])
  const [lessons, setLessons] = useState<LessonRef[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // List filters & pagination
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [scopeFilter, setScopeFilter] = useState<string>('all')
  const [chapterFilter, setChapterFilter] = useState<string>('all')
  const [lessonFilter, setLessonFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [listPage, setListPage] = useState(1)
  const [listTotal, setListTotal] = useState(0)
  const listPageSize = 20

  // Create / Edit form
  const [formOpen, setFormOpen] = useState(false)
  const [editingMetaId, setEditingMetaId] = useState<string | null>(null)
  const [templateScope, setTemplateScope] = useState<TemplateScope>('lesson')
  const [chapterId, setChapterId] = useState('')
  const [lessonId, setLessonId] = useState('')
  const [title, setTitle] = useState('')
  const [passingScore, setPassingScore] = useState(50)
  const [duration, setDuration] = useState(45)

  // Preview & Delete modals
  const [previewDetail, setPreviewDetail] = useState<AssessmentItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AssessmentItem | null>(null)

  // Manage questions in assessment (with server-side pagination & filters)
  const [editingAssessment, setEditingAssessment] = useState<AssessmentItem | null>(null)
  const [assessmentRowVersion, setAssessmentRowVersion] = useState<string | null>(null)
  const [detailLoaded, setDetailLoaded] = useState(false)
  const [bankQuestions, setBankQuestions] = useState<BankQuestion[]>([])
  const [bankTotal, setBankTotal] = useState(0)
  const [bankPage, setBankPage] = useState(1)
  const bankPageSize = 20
  const [bankLoading, setBankLoading] = useState(false)
  const [bankSearch, setBankSearch] = useState('')
  const [bankChapterFilter, setBankChapterFilter] = useState('all')
  const [bankLessonFilter, setBankLessonFilter] = useState('all')
  const [bankTypeFilter, setBankTypeFilter] = useState('all')
  const [selectedItems, setSelectedItems] = useState<{ questionId: string; points: number }[]>([])

  const [readiness, setReadiness] = useState<AssessmentReadiness | null>(null)
  const [checkingReadinessId, setCheckingReadinessId] = useState<string | null>(null)

  const ensureCatalogLoaded = useCallback(async () => {
    if (chapters.length > 0 && lessons.length > 0) return
    try {
      const [chapRes, lesRes] = await Promise.all([
        contentRequest<unknown>('/api/v1/content/chapters?page=1&pageSize=100'),
        contentRequest<unknown>('/api/v1/content/lessons?page=1&pageSize=200'),
      ])
      const chapList = expectPaged<ChapterRef>(chapRes, 'danh sách chương').items
      const lesList = expectPaged<LessonRef>(lesRes, 'danh sách bài học').items
      setChapters(chapList)
      setLessons(lesList)
      if (!chapterId && chapList[0]) setChapterId(chapList[0].id)
      if (!lessonId && lesList[0]) setLessonId(lesList[0].id)
    } catch {
      // Handled by user action if needed
    }
  }, [chapters.length, lessons.length, chapterId, lessonId])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim())
      setListPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchQuery])

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({
        assessmentPurpose: activeTab,
        page: String(listPage),
        pageSize: String(listPageSize),
      })
      if (activeTab === 'exam_template' && scopeFilter !== 'all') params.set('templateScope', scopeFilter)
      if (chapterFilter !== 'all') params.set('chapterId', chapterFilter)
      if (lessonFilter !== 'all') params.set('lessonId', lessonFilter)
      if (statusFilter !== 'all') params.set('status', statusFilter)
      if (debouncedSearch) params.set('search', debouncedSearch)

      const res = await contentRequest<unknown>(`/api/v1/content/assessments?${params.toString()}`, { signal })
      const paged = expectPaged<AssessmentItem>(res, 'đề kiểm tra')
      if (paged.items.length === 0 && listPage > 1) {
        const lastValidPage = paged.total > 0 ? Math.max(1, Math.ceil(paged.total / listPageSize)) : 1
        if (lastValidPage !== listPage) {
          setListTotal(paged.total)
          setListPage(lastValidPage)
          return
        }
      }
      setItems(paged.items)
      setListTotal(paged.total)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh sách đề kiểm tra.')
    } finally {
      setLoading(false)
    }
  }, [activeTab, listPage, listPageSize, scopeFilter, chapterFilter, lessonFilter, statusFilter, debouncedSearch])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    void ensureCatalogLoaded()
    return () => controller.abort()
  }, [load, ensureCatalogLoaded])

  const loadBankQuestions = useCallback(async (
    page: number,
    search: string,
    chap: string,
    les: string,
    qType: string,
  ) => {
    setBankLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(bankPageSize),
        status: 'published',
      })
      if (search.trim()) params.set('search', search.trim())
      if (chap !== 'all') params.set('chapterId', chap)
      if (les !== 'all') params.set('lessonId', les)
      if (qType !== 'all') params.set('type', qType)
      const res = await contentRequest<unknown>(`/api/v1/content/questions?${params.toString()}`)
      const paged = expectPaged<BankQuestion>(res, 'ngân hàng câu hỏi')
      setBankQuestions(paged.items)
      setBankTotal(paged.total ?? paged.items.length)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được câu hỏi từ ngân hàng.')
    } finally {
      setBankLoading(false)
    }
  }, [])

  const openCreateModal = async () => {
    await ensureCatalogLoaded()
    setEditingMetaId(null)
    setTitle('')
    setPassingScore(activeTab === 'exam_template' ? 50 : 80)
    setDuration(activeTab === 'exam_template' ? 30 : 15)
    setTemplateScope(activeTab === 'exam_template' ? 'chapter' : 'lesson')
    setFormOpen(true)
    setError(null)
    setNotice(null)
  }

  const openEditMetaModal = async (item: AssessmentItem) => {
    await ensureCatalogLoaded()
    setEditingMetaId(item.id)
    setTitle(item.title || '')
    setPassingScore(item.passingScore ?? 50)
    setDuration(item.durationMinutes ?? 30)
    setTemplateScope(item.templateScope || 'lesson')
    setChapterId(item.chapterId || chapters[0]?.id || '')
    setLessonId(item.lessonId || lessons[0]?.id || '')
    setFormOpen(true)
    setError(null)
    setNotice(null)
  }

  const saveAssessment = async () => {
    if (pending) return
    const effectiveScope: TemplateScope = activeTab === 'lesson_assessment' ? 'lesson' : templateScope
    if (!title.trim()) {
      setError('Vui lòng nhập tên đề.')
      return
    }
    if (effectiveScope === 'lesson' && !lessonId) {
      setError('Vui lòng chọn bài học liên kết.')
      return
    }
    if (effectiveScope === 'chapter' && !chapterId) {
      setError('Vui lòng chọn chương liên kết.')
      return
    }

    setPending(true)
    setError(null)
    setNotice(null)
    try {
      if (editingMetaId) {
        await contentRequest(`/api/v1/content/assessments/${editingMetaId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            passingScore,
            durationMinutes: duration,
          }),
        })
        setNotice('Đã cập nhật thông tin đề.')
      } else {
        await contentRequest('/api/v1/content/assessments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            assessmentPurpose: activeTab,
            templateScope: effectiveScope,
            lessonId: effectiveScope === 'lesson' ? lessonId : null,
            chapterId: effectiveScope === 'chapter' ? chapterId : null,
            title: title.trim(),
            passingScore,
            durationMinutes: duration,
            status: 'draft',
          }),
        })
        setNotice(activeTab === 'exam_template' ? 'Đã tạo đề kiểm tra mẫu mới.' : 'Đã tạo bài đánh giá cuối bài mới.')
      }
      setFormOpen(false)
      setEditingMetaId(null)
      setTitle('')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu đề.')
    } finally {
      setPending(false)
    }
  }

  const openPreview = async (item: AssessmentItem) => {
    setError(null)
    try {
      const detail = expectObject(
        await contentRequest<unknown>(`/api/v1/content/assessments/${item.id}`),
        'chi tiết đề',
      ) as unknown as AssessmentItem
      setPreviewDetail(detail)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết đề.')
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const res = await contentRequest<{ archived?: boolean; detail?: string }>(
        `/api/v1/content/assessments/${deleteTarget.id}`,
        { method: 'DELETE' },
      )
      setNotice(res?.detail || (res?.archived ? 'Đã lưu trữ đề.' : 'Đã xóa đề thành công.'))
      setDeleteTarget(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa/lưu trữ đề.')
      setDeleteTarget(null)
    } finally {
      setPending(false)
    }
  }

  const openQuestionPicker = async (assessment: AssessmentItem) => {
    await ensureCatalogLoaded()
    setEditingAssessment(assessment)
    setDetailLoaded(false)
    setError(null)
    const defaultChap = assessment.templateScope === 'chapter' && assessment.chapterId ? assessment.chapterId : 'all'
    const defaultLes = (!assessment.templateScope || assessment.templateScope === 'lesson') && assessment.lessonId ? assessment.lessonId : 'all'
    setBankChapterFilter(defaultChap)
    setBankLessonFilter(defaultLes)
    setBankTypeFilter('all')
    setBankSearch('')
    setBankPage(1)

    try {
      const detailRes = await contentRequest<unknown>(`/api/v1/content/assessments/${assessment.id}`)
      const detail = expectObject(detailRes, 'chi tiết đề kiểm tra') as unknown as AssessmentItem
      setAssessmentRowVersion(detail.rowVersion ?? null)
      const existing = Array.isArray(detail.composedQuestions) && detail.composedQuestions.length > 0
        ? detail.composedQuestions.map(q => ({ questionId: q.questionId, points: q.points ?? 1 }))
        : Array.isArray(detail.questions)
          ? detail.questions
              .map(q => ({ questionId: q.questionId || q.id || '', points: q.points ?? 1 }))
              .filter(q => q.questionId)
          : []
      setSelectedItems(existing)
      setDetailLoaded(true)
      await loadBankQuestions(1, '', defaultChap, defaultLes, 'all')
    } catch (err) {
      setDetailLoaded(false)
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết đề kiểm tra. Không thể ghi đè cấu trúc.')
    }
  }

  const saveAssessmentQuestions = async () => {
    if (!editingAssessment || !detailLoaded || pending) return
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/content/assessments/${editingAssessment.id}/questions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: selectedItems,
          rowVersion: assessmentRowVersion,
        }),
      })
      setNotice('Đã lưu danh sách câu hỏi cho đề.')
      setEditingAssessment(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu câu hỏi vào đề.')
    } finally {
      setPending(false)
    }
  }

  const publishAssessment = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      const readinessRes = await contentRequest<unknown>(`/api/v1/content/assessments/${id}/readiness`)
      const checked = expectObject(readinessRes, 'điều kiện xuất bản') as unknown as AssessmentReadiness
      setReadiness(checked)
      if (!checked.isReady) {
        setError('Chưa thể xuất bản. Xem danh sách điều kiện cần xử lý trong hàng của đề.')
        return
      }
      await contentRequest(`/api/v1/content/assessments/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'published' }),
      })
      setNotice('Đã xuất bản đề thành công.')
      setItems(current => current.map(item => item.id === id ? { ...item, status: 'published' } : item))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xuất bản đề.')
    } finally {
      setPending(false)
    }
  }

  const checkReadiness = async (id: string) => {
    setCheckingReadinessId(id)
    setError(null)
    try {
      const res = await contentRequest<unknown>(`/api/v1/content/assessments/${id}/readiness`)
      setReadiness(expectObject(res, 'điều kiện xuất bản') as unknown as AssessmentReadiness)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không kiểm tra được điều kiện xuất bản.')
    } finally {
      setCheckingReadinessId(null)
    }
  }

  const listTotalPages = Math.max(1, Math.ceil(listTotal / listPageSize))
  const bankTotalPages = Math.max(1, Math.ceil(bankTotal / bankPageSize))

  if (editingAssessment) {
    return (
      <div className="content-page content-assessments">
        <div className="cm-header">
          <div>
            <h1>Gắn câu hỏi: {assessmentTitle(editingAssessment) || 'Chưa có tiêu đề'}</h1>
            <p>
              Phạm vi: <strong>{SCOPE_LABEL[editingAssessment.templateScope || 'lesson'] ?? 'Theo bài học'}</strong> · Đã chọn <strong>{selectedItems.length}</strong> câu hỏi
            </p>
          </div>
          <div className="cm-actions">
            <button type="button" className="cm-btn" onClick={() => setEditingAssessment(null)}>Quay lại</button>
            <button
              type="button"
              className="cm-btn cm-btn-primary"
              disabled={pending || !detailLoaded}
              onClick={() => void saveAssessmentQuestions()}
            >
              <Check size={16} /> Lưu cấu trúc đề ({selectedItems.length} câu)
            </button>
          </div>
        </div>

        {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={16} /><div>{error}</div></div>}

        <div className="cm-card" style={{ marginBottom: 16, padding: 14 }}>
          <div className="cm-grid-2" style={{ gap: 10 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="cm-input"
                aria-label="Tìm câu hỏi trong ngân hàng"
                placeholder="Tìm nội dung hoặc mã câu hỏi…"
                value={bankSearch}
                onChange={e => setBankSearch(e.target.value)}
              />
              <button
                type="button"
                className="cm-btn"
                onClick={() => {
                  setBankPage(1)
                  void loadBankQuestions(1, bankSearch, bankChapterFilter, bankLessonFilter, bankTypeFilter)
                }}
              >
                <Search size={14} /> Tìm
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select
                className="cm-select"
                aria-label="Lọc theo chương"
                value={bankChapterFilter}
                onChange={e => {
                  const val = e.target.value
                  setBankChapterFilter(val)
                  setBankPage(1)
                  void loadBankQuestions(1, bankSearch, val, bankLessonFilter, bankTypeFilter)
                }}
              >
                <option value="all">Tất cả chương</option>
                {chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <select
                className="cm-select"
                aria-label="Lọc theo bài học"
                value={bankLessonFilter}
                onChange={e => {
                  const val = e.target.value
                  setBankLessonFilter(val)
                  setBankPage(1)
                  void loadBankQuestions(1, bankSearch, bankChapterFilter, val, bankTypeFilter)
                }}
              >
                <option value="all">Tất cả bài học</option>
                {lessons.filter(l => bankChapterFilter === 'all' || l.chapterId === bankChapterFilter).map(l => (
                  <option key={l.id} value={l.id}>{l.title}</option>
                ))}
              </select>
              <select
                className="cm-select"
                aria-label="Lọc theo dạng câu hỏi"
                value={bankTypeFilter}
                onChange={e => {
                  const val = e.target.value
                  setBankTypeFilter(val)
                  setBankPage(1)
                  void loadBankQuestions(1, bankSearch, bankChapterFilter, bankLessonFilter, val)
                }}
              >
                <option value="all">Mọi dạng câu</option>
                <option value="multiple-choice">Trắc nghiệm</option>
                <option value="multiple-select">Nhiều lựa chọn</option>
                <option value="true-false">Đúng / Sai</option>
                <option value="short-answer">Trả lời ngắn</option>
              </select>
            </div>
          </div>
        </div>

        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead><tr><th style={{ width: 72 }}>Chọn</th><th>Mã câu</th><th>Nội dung câu hỏi</th><th style={{ width: 112 }}>Điểm</th></tr></thead>
            <tbody>
              {!detailLoaded || bankLoading ? (
                <tr><td colSpan={4} className="cm-empty">Đang tải câu hỏi từ ngân hàng…</td></tr>
              ) : !bankQuestions.length ? (
                <tr><td colSpan={4} className="cm-empty">Không có câu hỏi phù hợp bộ lọc.</td></tr>
              ) : bankQuestions.map(q => {
                const found = selectedItems.find(item => item.questionId === q.id)
                return (
                  <tr key={q.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Chọn câu hỏi ${q.id}`}
                        checked={Boolean(found)}
                        onChange={() =>
                          setSelectedItems(prev =>
                            found ? prev.filter(i => i.questionId !== q.id) : [...prev, { questionId: q.id, points: 1 }]
                          )
                        }
                      />
                    </td>
                    <td><code>{q.code || q.id}</code></td>
                    <td><MathRenderer content={q.prompt || q.content} inline /></td>
                    <td>
                      {found && (
                        <input
                          type="number"
                          min={1}
                          className="cm-input"
                          style={{ width: 76 }}
                          aria-label={`Điểm câu hỏi ${q.id}`}
                          value={found.points}
                          onChange={e =>
                            setSelectedItems(prev =>
                              prev.map(i => (i.questionId === q.id ? { ...i, points: Number(e.target.value) || 1 } : i))
                            )
                          }
                        />
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
          <span style={{ fontSize: 13 }}>
            Trang <strong>{bankPage}</strong> / {bankTotalPages} (Tổng {bankTotal.toLocaleString('vi-VN')} câu đã xuất bản)
          </span>
          <div className="cm-actions">
            <button
              type="button"
              className="cm-btn cm-btn-sm"
              disabled={bankPage <= 1 || bankLoading}
              onClick={() => {
                const next = bankPage - 1
                setBankPage(next)
                void loadBankQuestions(next, bankSearch, bankChapterFilter, bankLessonFilter, bankTypeFilter)
              }}
            >
              <ChevronLeft size={14} /> Trang trước
            </button>
            <button
              type="button"
              className="cm-btn cm-btn-sm"
              disabled={bankPage >= bankTotalPages || bankLoading}
              onClick={() => {
                const next = bankPage + 1
                setBankPage(next)
                void loadBankQuestions(next, bankSearch, bankChapterFilter, bankLessonFilter, bankTypeFilter)
              }}
            >
              Trang sau <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="content-page content-assessments content-assessment-editor">
      <div className="cm-header">
        <div>
          <h1>Đề kiểm tra</h1>
          <p>Tách biệt Bài đánh giá cuối bài cho Học viên và Đề kiểm tra mẫu cho Giáo viên.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={() => void openCreateModal()}>
            <Plus size={16} /> {activeTab === 'exam_template' ? 'Tạo đề kiểm tra mẫu' : 'Tạo bài đánh giá cuối bài'}
          </button>
        </div>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={16} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={16} /><div>{notice}</div></div>}

      <div className="cm-tabs" role="tablist" aria-label="Loại đề kiểm tra" style={{ marginBottom: 16 }}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'lesson_assessment'}
          className={`cm-tab ${activeTab === 'lesson_assessment' ? 'active' : ''}`}
          onClick={() => { setActiveTab('lesson_assessment'); setFormOpen(false); setScopeFilter('all'); setListPage(1) }}
        >
          Bài đánh giá cuối bài{activeTab === 'lesson_assessment' ? ` (${listTotal})` : ''}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'exam_template'}
          className={`cm-tab ${activeTab === 'exam_template' ? 'active' : ''}`}
          onClick={() => { setActiveTab('exam_template'); setFormOpen(false); setListPage(1) }}
        >
          Đề kiểm tra mẫu{activeTab === 'exam_template' ? ` (${listTotal})` : ''}
        </button>
      </div>

      {formOpen && (
        <section className="cm-card assessment-create-form content-create-panel" style={{ marginBottom: 16 }}>
          <header className="content-section-heading">
            <h2>{editingMetaId ? 'Chỉnh sửa thông tin đề' : activeTab === 'exam_template' ? 'Tạo đề kiểm tra mẫu' : 'Tạo bài đánh giá cuối bài'}</h2>
            <p>{activeTab === 'exam_template' ? 'Chọn phạm vi kiến thức (bài học, chương hoặc tổng hợp Toán 12).' : 'Mỗi bài học có một bài đánh giá chính dùng để tính tiến độ.'}</p>
          </header>
          <div className="content-assessment-form-body">
            {activeTab === 'exam_template' && !editingMetaId && (
              <div className="cm-form-group" style={{ marginBottom: 12 }}>
                <label htmlFor="assessment-scope">Phạm vi đề mẫu</label>
                <select
                  id="assessment-scope"
                  className="cm-select"
                  value={templateScope}
                  onChange={e => setTemplateScope(e.target.value as TemplateScope)}
                >
                  <option value="lesson">Theo bài học</option>
                  <option value="chapter">Theo chương</option>
                  <option value="curriculum">Tổng hợp Toán 12</option>
                </select>
              </div>
            )}

            <div className="cm-grid-2">
              {(activeTab === 'lesson_assessment' || templateScope === 'lesson') && !editingMetaId && (
                <div className="cm-form-group">
                  <label htmlFor="assessment-lesson">Bài học liên kết</label>
                  <select id="assessment-lesson" className="cm-select" value={lessonId} onChange={e => setLessonId(e.target.value)}>
                    <option value="">-- Chọn bài học --</option>
                    {lessons.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
                  </select>
                </div>
              )}
              {activeTab === 'exam_template' && templateScope === 'chapter' && !editingMetaId && (
                <div className="cm-form-group">
                  <label htmlFor="assessment-chapter">Chương liên kết</label>
                  <select id="assessment-chapter" className="cm-select" value={chapterId} onChange={e => setChapterId(e.target.value)}>
                    <option value="">-- Chọn chương --</option>
                    {chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </div>
              )}
              <div className="cm-form-group">
                <label htmlFor="assessment-title">Tên đề</label>
                <input id="assessment-title" className="cm-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Nhập tên đề…" />
              </div>
            </div>

            <div className="cm-grid-2">
              <div className="cm-form-group">
                <label htmlFor="assessment-passing-score">Điểm đạt (%)</label>
                <input id="assessment-passing-score" className="cm-input" type="number" min={0} max={100} value={passingScore} onChange={e => setPassingScore(Number(e.target.value))} />
              </div>
              <div className="cm-form-group">
                <label htmlFor="assessment-duration">Thời lượng (phút)</label>
                <input id="assessment-duration" className="cm-input" type="number" min={5} value={duration} onChange={e => setDuration(Number(e.target.value))} />
              </div>
            </div>

            <div className="cm-actions" style={{ marginTop: 12 }}>
              <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void saveAssessment()}>
                {editingMetaId ? 'Lưu thay đổi' : 'Lưu bản nháp'}
              </button>
              <button type="button" className="cm-btn" onClick={() => { setFormOpen(false); setEditingMetaId(null) }}>Huỷ</button>
            </div>
          </div>
        </section>
      )}

      <section className="cm-card content-assessment-list">
        <header className="content-section-heading">
          <h2>{activeTab === 'exam_template' ? 'Danh sách đề kiểm tra mẫu' : 'Danh sách bài đánh giá cuối bài'}</h2>
          <p>{loading ? 'Đang tải dữ liệu…' : `${listTotal} đề phù hợp`}</p>
        </header>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <input
            className="cm-input"
            style={{ minWidth: 200, flex: '1 1 220px', maxWidth: '100%' }}
            aria-label="Tìm theo tên đề"
            placeholder="Tìm theo tên đề, bài học hoặc chương…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          {activeTab === 'exam_template' && (
            <select className="cm-select" style={{ maxWidth: 200, flex: '0 1 180px' }} aria-label="Lọc phạm vi" value={scopeFilter} onChange={e => { setScopeFilter(e.target.value); setListPage(1) }}>
              <option value="all">Tất cả phạm vi</option>
              <option value="lesson">Theo bài học</option>
              <option value="chapter">Theo chương</option>
              <option value="curriculum">Tổng hợp Toán 12</option>
            </select>
          )}
          <select className="cm-select" style={{ maxWidth: 220, flex: '0 1 200px' }} aria-label="Lọc theo chương" value={chapterFilter} onChange={e => { setChapterFilter(e.target.value); setListPage(1) }}>
            <option value="all">Tất cả chương</option>
            {chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <select className="cm-select" style={{ maxWidth: 220, flex: '0 1 200px' }} aria-label="Lọc theo bài học" value={lessonFilter} onChange={e => { setLessonFilter(e.target.value); setListPage(1) }}>
            <option value="all">Tất cả bài học</option>
            {lessons.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
          </select>
          <select className="cm-select" style={{ maxWidth: 180, flex: '0 1 160px' }} aria-label="Lọc trạng thái" value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setListPage(1) }}>
            <option value="all">Tất cả trạng thái</option>
            <option value="draft">Bản nháp</option>
            <option value="published">Đã xuất bản</option>
            <option value="archived">Đã lưu trữ</option>
          </select>
        </div>

        <div className="cm-table-wrap"><table className="cm-table content-assessment-table">
          <thead>
            <tr>
              <th>Tên đề</th>
              <th>Phạm vi / Liên kết</th>
              <th>Thời lượng</th>
              <th>Số câu</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="cm-empty">Đang tải danh sách đề…</td></tr>
            ) : !items.length ? (
              <tr><td colSpan={6} className="cm-empty">Không có đề nào khớp bộ lọc.</td></tr>
            ) : (
              items.map(item => {
                const status = item.status || 'draft'
                const scopeText = SCOPE_LABEL[item.templateScope || 'lesson'] ?? 'Theo bài học'
                const linkText = item.templateScope === 'curriculum'
                  ? 'Toàn chương trình Toán 12'
                  : item.templateScope === 'chapter'
                    ? (item.chapterName || 'Chương chưa xác định')
                    : (item.lessonTitle || 'Bài học chưa xác định')
                return (
                  <tr key={item.id}>
                    <td><strong>{assessmentTitle(item) || 'Chưa có tiêu đề'}</strong></td>
                    <td>
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{scopeText}</div>
                      <div style={{ fontSize: 12, opacity: 0.75 }}>{linkText}</div>
                    </td>
                    <td>{item.durationMinutes ?? 45} phút</td>
                    <td>{item.questionCount ?? 0}</td>
                    <td><span className={`cm-badge ${STATUS_BADGE[status] ?? ''}`}>{STATUS_LABEL[status] ?? status}</span></td>
                    <td>
                      <div className="cm-actions">
                        <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void openPreview(item)}>
                          <Eye size={14} /> Xem đề
                        </button>
                        {!(status === 'published' && item.isUsed) && (
                          <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void openEditMetaModal(item)}>
                            Sửa
                          </button>
                        )}
                        {status !== 'published' && (
                          <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void openQuestionPicker(item)}>
                            <Edit3 size={14} /> Gắn câu hỏi
                          </button>
                        )}
                        {status !== 'published' && (
                          <>
                            <button type="button" className="cm-btn cm-btn-sm" disabled={pending || checkingReadinessId === item.id} onClick={() => void checkReadiness(item.id)}>
                              {checkingReadinessId === item.id ? 'Đang kiểm tra…' : 'Kiểm tra điều kiện'}
                            </button>
                            <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void publishAssessment(item.id)}>Xuất bản</button>
                          </>
                        )}
                        {status !== 'archived' && (
                          <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => setDeleteTarget(item)}>
                            {item.isUsed ? <><Archive size={14} /> Lưu trữ</> : <><Trash2 size={14} /> Xóa</>}
                          </button>
                        )}
                      </div>
                      {readiness?.assessmentId === item.id && <div className="cm-alert" role="status" style={{ marginTop: 8, display: 'block' }}>
                        <strong>{readiness.isReady ? 'Đề đã sẵn sàng xuất bản.' : `Còn ${readiness.issues.length} điều kiện cần xử lý:`}</strong>
                        {!readiness.isReady && <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>{readiness.issues.map((issue, index) => <li key={`${issue.code}-${issue.questionId ?? index}`}>
                          {issue.message}{issue.questionId && <> <a href={`/content/questions?search=${encodeURIComponent(issue.questionId)}`}>Mở câu hỏi trong ngân hàng</a></>}
                        </li>)}</ul>}
                      </div>}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table></div>
        {listTotal > listPageSize && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
            <span style={{ fontSize: 13, opacity: 0.8 }}>
              Trang {listPage} / {listTotalPages} · {listTotal} đề
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="cm-btn cm-btn-sm"
                disabled={listPage <= 1 || loading}
                onClick={() => setListPage(p => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} /> Trang trước
              </button>
              <button
                type="button"
                className="cm-btn cm-btn-sm"
                disabled={listPage >= listTotalPages || loading}
                onClick={() => setListPage(p => Math.min(listTotalPages, p + 1))}
              >
                Trang sau <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>

      {previewDetail && (
        <div className="cm-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setPreviewDetail(null) }}>
          <section className="cm-modal" role="dialog" aria-modal="true" aria-labelledby="preview-assessment-title" style={{ maxWidth: 720 }}>
            <div className="cm-modal-header">
              <h2 id="preview-assessment-title">{assessmentTitle(previewDetail)}</h2>
              <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" onClick={() => setPreviewDetail(null)}><X size={16} /></button>
            </div>
            <p style={{ marginBottom: 12 }}>
              <strong>Phạm vi:</strong> {SCOPE_LABEL[previewDetail.templateScope || 'lesson']} ·{' '}
              <strong>Thời lượng:</strong> {previewDetail.durationMinutes} phút ·{' '}
              <strong>Điểm đạt:</strong> {previewDetail.passingScore}% ·{' '}
              <strong>Số câu:</strong> {previewDetail.questionCount ?? 0}
            </p>
            <div style={{ maxHeight: 380, overflowY: 'auto' }}>
              {(previewDetail.questions ?? []).length === 0 ? (
                <p className="cm-empty">Đề chưa có câu hỏi nào.</p>
              ) : (
                <ol style={{ paddingLeft: 20 }}>
                  {(previewDetail.questions ?? []).map((q, idx) => (
                    <li key={q.id || q.questionId || idx} style={{ marginBottom: 10 }}>
                      <MathRenderer content={q.prompt || ''} inline />
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <div className="cm-actions" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
              <button type="button" className="cm-btn" onClick={() => setPreviewDetail(null)}>Đóng</button>
            </div>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="cm-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget && !pending) setDeleteTarget(null) }}>
          <section className="cm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-assessment-title">
            <div className="cm-modal-header">
              <h2 id="delete-assessment-title">{deleteTarget.isUsed ? 'Xác nhận lưu trữ đề' : 'Xác nhận xóa đề'}</h2>
              <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" disabled={pending} onClick={() => setDeleteTarget(null)}><X size={16} /></button>
            </div>
            <p>
              {deleteTarget.isUsed
                ? <>Đề <strong>{assessmentTitle(deleteTarget)}</strong> đã được sử dụng trong bài thi giáo viên hoặc lịch sử học sinh, nên sẽ được chuyển sang trạng thái <strong>Đã lưu trữ</strong> để bảo toàn lịch sử.</>
                : <>Bạn có chắc chắn muốn xóa vĩnh viễn đề <strong>{assessmentTitle(deleteTarget)}</strong>? Các câu hỏi trong ngân hàng vẫn được giữ nguyên.</>}
            </p>
            <div className="cm-actions" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
              <button type="button" className="cm-btn" disabled={pending} onClick={() => setDeleteTarget(null)}>Hủy bỏ</button>
              <button type="button" className="cm-btn cm-btn-danger" disabled={pending} onClick={() => void confirmDelete()}>
                {pending ? 'Đang xử lý…' : deleteTarget.isUsed ? 'Xác nhận lưu trữ' : 'Xác nhận xóa'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
