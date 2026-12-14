import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, BookOpen, Check, ChevronLeft, ChevronRight, Download, Edit3,
  ExternalLink, FileText, PenLine, RefreshCw, Search, Send, Trash2, UploadCloud, X,
} from 'lucide-react'
import { authenticatedFetch } from '../auth'
import { contentRequest, expectArray, expectPaged } from '../content/contentApi'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'
import { useTeacherModalLock } from './useTeacherModalLock'

interface MaterialItem {
  id: string
  classroomId?: string | null
  courseId?: string | null
  courseName?: string | null
  title: string
  category: string
  materialType?: string
  description?: string | null
  status?: string
  fileName: string
  mimeType: string
  fileSizeBytes: number
  storagePathOrUrl?: string
  isRevoked: boolean
  createdAt: string
  updatedAt?: string
}
interface CourseRef { id: string; title: string; status: string }
interface AssessmentSourceItem {
  id: string
  title: string
  lessonTitle: string
  questionCount: number
  durationMinutes: number
}

const MAX_BYTES = 15 * 1024 * 1024
const ACCEPTED_MIMES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/markdown', 'text/plain'])
const sizeLabel = (size: number) => size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`
const dateLabel = (value: string) => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(new Date(value)) : '—'
const categoryLabel = (value: string) => ({ lecture_note: 'Bài giảng', worksheet: 'Phiếu bài tập', reference: 'Tài liệu tham khảo', external_link: 'Liên kết ngoài' }[value] ?? value)

export default function TeacherMaterialsPage({
  initialCourseId,
  onCreateLecture,
  onEditLecture,
}: {
  initialCourseId?: string
  onCreateLecture?: (courseId?: string) => void
  onEditLecture?: (materialId: string) => void
} = {}) {
  const requestedCourseId = initialCourseId ?? new URLSearchParams(location.search).get('courseId') ?? ''
  const [materials, setMaterials] = useState<MaterialItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 15
  const [courses, setCourses] = useState<CourseRef[]>([])
  const [systemSources, setSystemSources] = useState<AssessmentSourceItem[]>([])

  const [filterCourseId, setFilterCourseId] = useState(requestedCourseId || 'all')
  const [filterCategory, setFilterCategory] = useState('all')
  const [filterType, setFilterType] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadCourseId, setUploadCourseId] = useState(requestedCourseId)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('lecture_note')
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null)
  const courseInitialized = useRef(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useTeacherModalLock(uploadOpen, () => { if (!pending) setUploadOpen(false) })

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      try {
        const [courseRes, sourcesRes] = await Promise.allSettled([
          contentRequest<{ items: CourseRef[] }>('/api/v1/teacher/courses', { signal: controller.signal }),
          contentRequest<unknown>('/api/v1/teacher/workspace/assessment-sources', { signal: controller.signal }),
        ])
        if (controller.signal.aborted) return
        if (courseRes.status === 'fulfilled') {
          const list = Array.isArray(courseRes.value?.items) ? courseRes.value.items : []
          setCourses(list)
          const firstApproved = list.find(course => course.status.toLowerCase() === 'approved')
          if (!courseInitialized.current) {
            const selectedApproved = list.find(course => course.id === requestedCourseId && course.status.toLowerCase() === 'approved')
            setUploadCourseId(selectedApproved?.id ?? firstApproved?.id ?? '')
            setFilterCourseId(selectedApproved?.id ?? 'all')
            courseInitialized.current = true
          }
        }
        if (sourcesRes.status === 'fulfilled') {
          setSystemSources(expectArray<AssessmentSourceItem>(sourcesRes.value, 'học liệu hệ thống Toán 12'))
        }
      } catch {
        // handled by main loader
      }
    })()
    return () => controller.abort()
  }, [requestedCourseId])

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      })
      if (filterCourseId !== 'all') qs.set('courseId', filterCourseId)
      if (filterCategory !== 'all') qs.set('category', filterCategory)
      if (filterType !== 'all') qs.set('materialType', filterType)
      if (filterStatus !== 'all') qs.set('status', filterStatus)
      if (debouncedSearch) qs.set('search', debouncedSearch)

      const res = await contentRequest<unknown>(`/api/v1/teacher/workspace/materials?${qs.toString()}`, { signal })
      if (signal?.aborted) return
      const paged = expectPaged<MaterialItem>(res, 'thư viện học liệu')
      if (paged.items.length === 0 && page > 1) {
        const lastValid = paged.total > 0 ? Math.max(1, Math.ceil(paged.total / pageSize)) : 1
        if (lastValid !== page) {
          setTotal(paged.total)
          setPage(lastValid)
          return
        }
      }
      setMaterials(paged.items)
      setTotal(paged.total)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được thư viện học liệu.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [page, filterCourseId, filterCategory, filterType, filterStatus, debouncedSearch])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const approvedCourses = useMemo(
    () => courses.filter(c => c.status.toLowerCase() === 'approved'),
    [courses]
  )
  const courseNameById = useMemo(
    () => new Map(courses.map(c => [c.id, c.title])),
    [courses]
  )

  const uploadFile = async () => {
    if (!file || !uploadCourseId || !title.trim() || pending) return
    if (title.trim().length > 200) {
      setError('Tên học liệu tối đa 200 ký tự.')
      return
    }
    if (file.size > MAX_BYTES) {
      setError('Tệp vượt quá giới hạn 15 MB. Hãy chọn tệp nhỏ hơn.')
      return
    }
    const extension = file.name.toLowerCase().split('.').pop()
    const inferredMime = !file.type && extension === 'md' ? 'text/markdown' : !file.type && extension === 'txt' ? 'text/plain' : file.type
    if (!ACCEPTED_MIMES.has(inferredMime.toLowerCase())) {
      setError('Định dạng chưa hỗ trợ. Dùng PDF, PNG, JPEG, WebP, Markdown hoặc văn bản thuần.')
      return
    }
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const formData = new FormData()
      const normalizedFile = inferredMime === file.type ? file : new File([file], file.name, { type: inferredMime })
      formData.append('file', normalizedFile)
      formData.append('courseId', uploadCourseId)
      formData.append('title', title.trim())
      formData.append('category', category)
      await contentRequest('/api/v1/teacher/workspace/materials/upload', { method: 'POST', body: formData })
      setFile(null)
      setTitle('')
      if (fileInputRef.current) fileInputRef.current.value = ''
      setUploadOpen(false)
      setNotice('Đã tải học liệu lên khóa học.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải lên học liệu.')
    } finally {
      setPending(false)
    }
  }

  const downloadFile = async (item: MaterialItem) => {
    setError(null)
    try {
      const response = await authenticatedFetch(`/api/v1/teacher/workspace/materials/${encodeURIComponent(item.id)}/download`, new AbortController().signal)
      if (!response.ok) throw new Error('Không thể tải tệp học liệu.')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = item.fileName || item.title
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải xuống học liệu.')
    }
  }

  const publishLecture = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/teacher/workspace/materials/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'published' }),
      })
      setNotice('Đã xuất bản bài giảng.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xuất bản bài giảng.')
    } finally {
      setPending(false)
    }
  }

  const revoke = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/teacher/workspace/materials/${encodeURIComponent(id)}`, { method: 'DELETE' })
      setConfirmRevoke(null)
      setNotice('Đã thu hồi học liệu khỏi khóa học.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thu hồi học liệu.')
    } finally {
      setPending(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <section className="teacher-page">
      <header className="cm-header">
        <div>
          <h1>Học liệu</h1>
          <p>Soạn bài giảng trực tiếp với công thức Toán 12 hoặc tải lên tài liệu cho khóa học của bạn.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} /> Làm mới
          </button>
        </div>
      </header>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={16} />{error}</div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={16} />{notice}</div>}

      <div className="studio-method-cards">
        <button
          type="button"
          className="studio-method-card"
          disabled={approvedCourses.length === 0}
          onClick={() => onCreateLecture?.(filterCourseId !== 'all' ? filterCourseId : approvedCourses[0]?.id)}
        >
          <span className="studio-method-icon"><PenLine size={20} /></span>
          <div>
            <strong>Soạn bài giảng</strong>
            <p>Tạo nội dung trực tiếp, chèn công thức toán học LaTeX, bảng biểu, hình ảnh và ví dụ minh họa.</p>
          </div>
        </button>

        <button
          type="button"
          className="studio-method-card"
          disabled={approvedCourses.length === 0}
          onClick={() => { setError(null); setUploadOpen(true) }}
        >
          <span className="studio-method-icon"><UploadCloud size={20} /></span>
          <div>
            <strong>Tải lên học liệu</strong>
            <p>Tải lên tài liệu PDF, hình ảnh minh họa, Markdown hoặc văn bản thuần (tối đa 15 MB).</p>
          </div>
        </button>
      </div>

      <div className="cm-panel">
        <div className="teacher-panel-head"><div><h2>Học liệu của tôi</h2><p>Quản lý bài giảng và tài liệu theo khóa học.</p></div></div>
        <div className="cm-filters studio-filters-row">
          <label className="cm-search">
            <Search size={16} />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1) }}
              aria-label="Tìm kiếm học liệu"
              placeholder="Tìm kiếm học liệu…"
            />
          </label>
          <select aria-label="Lọc học liệu theo khóa học" className="cm-select" value={filterCourseId} onChange={e => { setFilterCourseId(e.target.value); setPage(1) }}>
            <option value="all">Tất cả khóa học</option>
            {courses.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}
          </select>
          <select className="cm-select" value={filterType} onChange={e => { setFilterType(e.target.value); setPage(1) }}>
            <option value="all">Tất cả phương thức</option>
            <option value="lecture">Bài giảng soạn trực tiếp</option>
            <option value="file">Tệp tải lên</option>
          </select>
          <select className="cm-select" value={filterCategory} onChange={e => { setFilterCategory(e.target.value); setPage(1) }}>
            <option value="all">Tất cả phân loại</option>
            <option value="lecture_note">Bài giảng</option>
            <option value="worksheet">Phiếu bài tập</option>
            <option value="reference">Tài liệu tham khảo</option>
          </select>
          <select className="cm-select" value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1) }}>
            <option value="all">Tất cả trạng thái</option>
            <option value="published">Đã xuất bản</option>
            <option value="draft">Bản nháp</option>
            <option value="revoked">Đã thu hồi</option>
          </select>
        </div>

        {loading ? (
          <p style={{ padding: '16px 0' }}>Đang tải thư viện học liệu…</p>
        ) : materials.length === 0 ? (
          <div className="cm-empty">
            Chưa có học liệu phù hợp. Hãy soạn bài giảng mới hoặc tải tệp lên khóa học.
          </div>
        ) : (
          <>
            <div className="studio-material-list">
              {materials.map(item => {
                const isLecture = item.materialType === 'lecture'
                const effectiveStatus = item.isRevoked ? 'revoked' : (item.status || 'published')
                const courseTitle = item.courseName || (item.courseId ? courseNameById.get(item.courseId) : null) || 'Khóa học'
                return (
                  <article key={item.id} className="studio-material-row">
                    <div className="studio-material-main">
                      <span className="studio-material-icon">
                        {isLecture ? <PenLine size={18} /> : <FileText size={18} />}
                      </span>
                      <div>
                        <strong>{item.title}</strong>
                        <p className="studio-material-sub">
                          {isLecture ? 'Bài giảng soạn trực tiếp' : `Tệp · ${sizeLabel(item.fileSizeBytes)}`}
                          {' · '}{categoryLabel(item.category)}
                          {' · '}{courseTitle}
                          {' · '}{dateLabel(item.updatedAt || item.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="studio-material-right">
                      <span className={`cm-badge ${teacherStatusClass(effectiveStatus)}`}>
                        {teacherStatusLabel(effectiveStatus)}
                      </span>
                      <div className="cm-actions">
                        {isLecture ? (
                          <>
                            <button type="button" className="cm-btn cm-btn-sm" onClick={() => onEditLecture?.(item.id)}>
                              <Edit3 size={14} /> Chỉnh sửa
                            </button>
                            {effectiveStatus === 'draft' && (
                              <button type="button" className="cm-btn cm-btn-primary cm-btn-sm" disabled={pending} onClick={() => void publishLecture(item.id)}>
                                <Send size={14} /> Xuất bản
                              </button>
                            )}
                          </>
                        ) : item.category === 'external_link' && item.storagePathOrUrl ? (
                          <a className="cm-btn cm-btn-sm" href={item.storagePathOrUrl} target="_blank" rel="noopener noreferrer">
                            <ExternalLink size={14} /> Mở liên kết
                          </a>
                        ) : (
                          <button type="button" className="cm-btn cm-btn-sm" onClick={() => void downloadFile(item)}>
                            <Download size={14} /> Tải về
                          </button>
                        )}
                        {!item.isRevoked && (
                          confirmRevoke === item.id ? (
                            <>
                              <button type="button" className="cm-btn cm-btn-danger cm-btn-sm" disabled={pending} onClick={() => void revoke(item.id)}>Xác nhận</button>
                              <button type="button" className="cm-btn cm-btn-sm" onClick={() => setConfirmRevoke(null)}>Hủy</button>
                            </>
                          ) : (
                            <button type="button" className="cm-btn cm-btn-sm" onClick={() => setConfirmRevoke(item.id)} aria-label="Thu hồi học liệu">
                              <Trash2 size={14} />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            <div className="cm-pagination">
              <span>Hiển thị {materials.length} / {total} học liệu</span>
              <div className="cm-actions">
                <button type="button" className="cm-btn cm-btn-sm" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                  <ChevronLeft size={14} /> Trước
                </button>
                <span>Trang {page} / {totalPages}</span>
                <button type="button" className="cm-btn cm-btn-sm" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                  Sau <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <section className="cm-panel">
        <div className="teacher-panel-head">
          <div>
            <h2>Học liệu hệ thống Toán 12 đã xuất bản</h2>
            <p>Nguồn bài học và đề mẫu chính thức do Content Manager phát hành cho Toán 12 GDPT 2018.</p>
          </div>
          <BookOpen size={18} aria-hidden="true" />
        </div>
        {systemSources.length === 0 ? (
          <div className="cm-empty">Chưa có học liệu hệ thống Toán 12 nào được xuất bản.</div>
        ) : (
          <div className="teacher-list">
            {systemSources.slice(0, 8).map(source => (
              <article key={source.id} className="teacher-list-item">
                <div>
                  <strong>{source.title}</strong>
                  <p>{source.lessonTitle || 'Chuyên đề Toán 12'} · {source.questionCount} câu · {source.durationMinutes} phút</p>
                </div>
                <span className="cm-badge cm-badge-success">Đã xuất bản</span>
              </article>
            ))}
          </div>
        )}
      </section>

      {uploadOpen && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Tải lên học liệu">
          <div className="cm-modal" style={{ maxWidth: 540 }}>
            <div className="cm-modal-header">
              <h2>Tải lên học liệu</h2>
              <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => setUploadOpen(false)} aria-label="Đóng">
                <X size={16} />
              </button>
            </div>
            <div className="cm-form">
              {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={16} />{error}</div>}
              <label className="cm-field">
                <span>Khóa học *</span>
                <select className="cm-select" value={uploadCourseId} onChange={e => setUploadCourseId(e.target.value)}>
                  {approvedCourses.length === 0 && <option value="">Chưa có khóa học đã duyệt</option>}
                  {approvedCourses.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}
                </select>
              </label>
              <label className="cm-field">
                <span>Tên học liệu *</span>
                <input className="cm-input" maxLength={200} value={title} onChange={e => setTitle(e.target.value)} placeholder="Ví dụ: Đề cương ôn tập chương 1" />
              </label>
              <label className="cm-field">
                <span>Phân loại</span>
                <select className="cm-select" value={category} onChange={e => setCategory(e.target.value)}>
                  <option value="lecture_note">Bài giảng</option>
                  <option value="worksheet">Phiếu bài tập</option>
                  <option value="reference">Tài liệu tham khảo</option>
                </select>
              </label>
              <div className="cm-field">
                <span>Tệp học liệu *</span>
                <label className="studio-upload-zone" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); setFile(e.dataTransfer.files?.[0] ?? null); setError(null) }}>
                  <UploadCloud size={22} aria-hidden="true" />
                  <strong>{file ? file.name : 'Chọn tệp hoặc kéo thả vào đây'}</strong>
                  <small>{file ? sizeLabel(file.size) : 'PDF, PNG, JPEG, WebP, Markdown, TXT · tối đa 15 MB'}</small>
                  <input ref={fileInputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.md,.txt" onChange={e => { setFile(e.target.files?.[0] ?? null); setError(null) }} />
                </label>
              </div>
            </div>
            <div className="cm-modal-footer">
              <button type="button" className="cm-btn" disabled={pending} onClick={() => setUploadOpen(false)}>Hủy</button>
              <button type="button" className="cm-btn cm-btn-primary" disabled={pending || !file || !uploadCourseId || !title.trim()} onClick={() => void uploadFile()}>
                <UploadCloud size={16} /> {pending ? 'Đang tải lên…' : 'Tải lên'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
