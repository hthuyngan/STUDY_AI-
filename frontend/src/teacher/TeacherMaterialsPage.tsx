import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, BookOpen, Check, Download, ExternalLink, RefreshCw, Trash2, UploadCloud } from 'lucide-react'
import { authenticatedFetch } from '../auth'
import { contentRequest, expectArray } from '../content/contentApi'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'

interface MaterialItem {
  id: string
  classroomId?: string | null
  courseId?: string | null
  title: string
  category: string
  fileName: string
  mimeType: string
  fileSizeBytes: number
  storagePathOrUrl?: string
  isRevoked: boolean
  createdAt: string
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

export default function TeacherMaterialsPage({ initialCourseId }: { initialCourseId?: string } = {}) {
  const requestedCourseId = initialCourseId ?? new URLSearchParams(location.search).get('courseId') ?? ''
  const [materials, setMaterials] = useState<MaterialItem[]>([])
  const [courses, setCourses] = useState<CourseRef[]>([])
  const [systemSources, setSystemSources] = useState<AssessmentSourceItem[]>([])
  const [uploadCourseId, setUploadCourseId] = useState(requestedCourseId)
  const [filterCourseId, setFilterCourseId] = useState(requestedCourseId)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('lecture_note')
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null)
  const courseInitialized = useRef(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const [courseRes, materialRes, sourcesRes] = await Promise.allSettled([
        contentRequest<{ items: CourseRef[] }>('/api/v1/teacher/courses', { signal }),
        contentRequest<unknown>('/api/v1/teacher/workspace/materials', { signal }),
        contentRequest<unknown>('/api/v1/teacher/workspace/assessment-sources', { signal }),
      ])
      if (signal?.aborted) return

      const errors: string[] = []
      if (courseRes.status === 'fulfilled') {
        const list = Array.isArray(courseRes.value?.items) ? courseRes.value.items : []
        setCourses(list)
        const firstApproved = list.find(course => course.status.toLowerCase() === 'approved')
        if (!courseInitialized.current) {
          const selectedApproved = list.find(course => course.id === requestedCourseId && course.status.toLowerCase() === 'approved')
          setUploadCourseId(selectedApproved?.id ?? firstApproved?.id ?? '')
          setFilterCourseId(selectedApproved?.id ?? '')
          courseInitialized.current = true
        }
      } else if (!(courseRes.reason instanceof DOMException && courseRes.reason.name === 'AbortError')) {
        errors.push('khóa học')
      }

      if (materialRes.status === 'fulfilled') {
        setMaterials(expectArray<MaterialItem>(materialRes.value, 'thư viện học liệu'))
      } else if (!(materialRes.reason instanceof DOMException && materialRes.reason.name === 'AbortError')) {
        errors.push('thư viện học liệu')
      }

      if (sourcesRes.status === 'fulfilled') {
        setSystemSources(expectArray<AssessmentSourceItem>(sourcesRes.value, 'học liệu hệ thống Toán 12'))
      }

      if (errors.length > 0) {
        setError(`Không tải được dữ liệu: ${errors.join(', ')}.`)
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được thư viện học liệu.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [requestedCourseId])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const visibleMaterials = useMemo(
    () => materials.filter(item => !filterCourseId || item.courseId === filterCourseId),
    [materials, filterCourseId]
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
      setFilterCourseId(uploadCourseId)
      setNotice('Đã tải học liệu lên khóa học.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải lên học liệu.')
    } finally {
      setPending(false)
    }
  }

  const downloadMaterial = async (material: MaterialItem) => {
    if (pending || material.isRevoked) return
    if (material.category === 'external_link' && material.storagePathOrUrl?.startsWith('https://')) {
      window.open(material.storagePathOrUrl, '_blank', 'noopener,noreferrer')
      return
    }
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const response = await authenticatedFetch(`/api/v1/teacher/workspace/materials/${encodeURIComponent(material.id)}/download`, AbortSignal.timeout(30000))
      if (!response.ok) throw new Error(response.status === 403 ? 'Bạn không có quyền tải tệp này.' : `Không tải được tệp (${response.status}).`)
      const objectUrl = URL.createObjectURL(await response.blob())
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = material.fileName || material.title
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải học liệu.')
    } finally {
      setPending(false)
    }
  }

  const revokeMaterial = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/teacher/workspace/materials/${encodeURIComponent(id)}`, { method: 'DELETE' })
      setMaterials(current => current.map(item => item.id === id ? { ...item, isRevoked: true } : item))
      setNotice('Đã thu hồi quyền truy cập học liệu.')
      setConfirmRevoke(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thu hồi học liệu.')
    } finally {
      setPending(false)
    }
  }

  const selectedCourseName = courses.find(course => course.id === filterCourseId)?.title

  return (
    <div className="teacher-page teacher-materials">
      <header className="cm-header">
        <div>
          <h1>Học liệu</h1>
          <p>Quản lý tài liệu gắn trực tiếp với khóa học và tra cứu học liệu Toán 12 hệ thống đã xuất bản.</p>
        </div>
        <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
        </button>
      </header>

      {error && (
        <div className="cm-alert cm-alert-error" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>Không thể hoàn tất thao tác</strong>
            <div>{error}</div>
          </div>
        </div>
      )}
      {notice && (
        <div className="cm-alert cm-alert-success" role="status">
          <Check size={18} />
          <div>{notice}</div>
        </div>
      )}

      <section className="cm-card teacher-material-upload">
        <div className="cm-card-title">Tải học liệu lên khóa học</div>
        <div className="cm-grid-2">
          <div className="cm-form-group">
            <label htmlFor="material-class">Khóa học <span aria-hidden="true">*</span></label>
            <select
              id="material-class"
              className="cm-select"
              value={uploadCourseId}
              onChange={event => setUploadCourseId(event.target.value)}
            >
              <option value="">Chọn khóa học</option>
              {courses.filter(course => course.status.toLowerCase() === 'approved').map(course => <option value={course.id} key={course.id}>{course.title}</option>)}
            </select>
          </div>
          <div className="cm-form-group">
            <label htmlFor="material-title">Tên học liệu <span aria-hidden="true">*</span></label>
            <input
              id="material-title"
              className="cm-input"
              maxLength={200}
              value={title}
              onChange={event => setTitle(event.target.value)}
            />
          </div>
          <div className="cm-form-group">
            <label htmlFor="material-category">Loại học liệu</label>
            <select
              id="material-category"
              className="cm-select"
              value={category}
              onChange={event => setCategory(event.target.value)}
            >
              <option value="lecture_note">Bài giảng</option>
              <option value="worksheet">Phiếu bài tập</option>
              <option value="reference">Tài liệu tham khảo</option>
            </select>
          </div>
          <div className="cm-form-group">
            <span className="teacher-file-label">Tệp (tối đa 15 MB) <span aria-hidden="true">*</span></span>
            <label className="teacher-file-picker" htmlFor="material-file">
              <span className="cm-btn cm-btn-sm">Chọn tệp</span>
              <span className="teacher-file-name">{file?.name ?? 'Chưa chọn tệp'}</span>
              <input
                ref={fileInputRef}
                id="material-file"
                className="teacher-file-native"
                type="file"
                aria-label="Chọn tệp học liệu. PDF, PNG, JPEG, WebP, Markdown hoặc văn bản thuần; tối đa 15 MB."
                accept=".pdf,.png,.jpg,.jpeg,.webp,.md,.txt,application/pdf,image/png,image/jpeg,image/webp,text/markdown,text/plain"
                disabled={!uploadCourseId || pending}
                onChange={event => {
                  setFile(event.target.files?.[0] ?? null)
                  setError(null)
                }}
              />
            </label>
          </div>
        </div>
        {file && <p className="teacher-file-meta">{file.name} · {sizeLabel(file.size)}</p>}
        <div className="teacher-modal-actions">
          <button
            type="button"
            className="cm-btn cm-btn-primary"
            disabled={!uploadCourseId || !title.trim() || !file || pending}
            onClick={() => void uploadFile()}
          >
            <UploadCloud size={16} />{pending ? 'Đang tải lên…' : 'Tải lên học liệu'}
          </button>
        </div>
      </section>

      <section className="teacher-section">
        <div className="teacher-section-title">
          <h2>Thư viện học liệu khóa học</h2>
          <div className="cm-actions">
            <select
              className="cm-select"
              aria-label="Lọc học liệu theo khóa học"
              value={filterCourseId}
              onChange={event => setFilterCourseId(event.target.value)}
            >
              <option value="">Tất cả khóa học</option>
              {courses.map(course => <option value={course.id} key={course.id}>{course.title}</option>)}
            </select>
            <span className="teacher-result-count">{loading ? 'Đang tải…' : `${visibleMaterials.length} tài liệu`}</span>
          </div>
        </div>
        {selectedCourseName && <p className="teacher-muted">Đang xem học liệu của khóa học {selectedCourseName}.</p>}
        <div className="cm-table-wrap">
          <table className="cm-table teacher-material-table">
            <thead>
              <tr>
                <th>Tên học liệu</th>
                <th>Tệp</th>
                <th>Loại</th>
                <th>Dung lượng</th>
                <th>Đã thêm</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7}>Đang tải học liệu…</td></tr>
              ) : visibleMaterials.length === 0 ? (
                <tr><td colSpan={7}>{materials.length ? 'Khóa học này chưa có học liệu.' : 'Chưa có học liệu. Chọn khóa học và tải tài liệu đầu tiên lên.'}</td></tr>
              ) : (
                visibleMaterials.map(item => (
                  <tr key={item.id}>
                    <td><strong>{item.title}</strong></td>
                    <td>{item.fileName}</td>
                    <td>{categoryLabel(item.category)}</td>
                    <td>{item.category === 'external_link' ? 'Liên kết' : sizeLabel(item.fileSizeBytes)}</td>
                    <td>{dateLabel(item.createdAt)}</td>
                    <td>
                      <span className={`cm-badge ${teacherStatusClass(item.isRevoked ? 'revoked' : 'active')}`}>
                        {teacherStatusLabel(item.isRevoked ? 'revoked' : 'active')}
                      </span>
                    </td>
                    <td>
                      <div className="cm-actions">
                        {!item.isRevoked && (
                          <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void downloadMaterial(item)}>
                            {item.category === 'external_link' ? <><ExternalLink size={14} /> Mở liên kết</> : <><Download size={14} /> Tải xuống</>}
                          </button>
                        )}
                        {!item.isRevoked && (confirmRevoke === item.id ? (
                          <>
                            <button type="button" className="cm-btn cm-btn-sm cm-btn-danger" disabled={pending} onClick={() => void revokeMaterial(item.id)}>
                              Xác nhận thu hồi
                            </button>
                            <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => setConfirmRevoke(null)}>
                              Huỷ
                            </button>
                          </>
                        ) : (
                          <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => setConfirmRevoke(item.id)}>
                            <Trash2 size={14} /> Thu hồi
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="cm-card teacher-section">
        <div className="cm-card-title">
          <span><BookOpen size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />Học liệu hệ thống Toán 12 đã xuất bản</span>
          <span className="cm-badge cm-badge-success">{systemSources.length} nguồn sẵn sàng</span>
        </div>
        <p className="teacher-muted" style={{ marginBottom: 12 }}>
          Chỉ hiển thị các bộ đề mẫu Toán 12 đã xuất bản và đạt chuẩn từ Content Manager (bản nháp/chưa xuất bản được ẩn tự động).
        </p>
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead>
              <tr>
                <th>Đề mẫu hệ thống</th>
                <th>Bài học Toán 12</th>
                <th>Số câu hỏi</th>
                <th>Thời lượng</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5}>Đang tải học liệu hệ thống…</td></tr>
              ) : systemSources.length === 0 ? (
                <tr><td colSpan={5}>Chưa có bộ đề Toán 12 hệ thống nào được xuất bản.</td></tr>
              ) : (
                systemSources.map(src => (
                  <tr key={src.id}>
                    <td><strong>{src.title}</strong></td>
                    <td>{src.lessonTitle || '—'}</td>
                    <td>{src.questionCount} câu</td>
                    <td>{src.durationMinutes} phút</td>
                    <td><span className="cm-badge cm-badge-success">Đã xuất bản</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
