import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, ArrowLeft, Bold, Check, Code, Eye, FileUp, FunctionSquare, Heading1,
  Heading2, Heading3, Image as ImageIcon, Italic, Link2, List, ListOrdered, Pilcrow,
  Quote, Save, Send, Table, Underline, X,
} from 'lucide-react'
import { contentRequest } from '../content/contentApi'
import { MathFormulaDialog } from '../content/MathEditor'
import RichMathHtmlRenderer from '../content/RichMathHtmlRenderer'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'

interface CourseRef {
  id: string
  title: string
  status: string
}

interface LectureDetail {
  id: string
  courseId?: string | null
  title: string
  description?: string | null
  category: string
  status: string
  contentHtml?: string | null
}

const CATEGORY_OPTIONS = [
  { value: 'lecture_note', label: 'Bài giảng' },
  { value: 'worksheet', label: 'Phiếu bài tập' },
  { value: 'reference', label: 'Tài liệu tham khảo' },
]

export default function TeacherLectureEditorPage({
  materialId,
  initialCourseId,
  onBack,
  onDirtyChange,
}: {
  materialId?: string
  initialCourseId?: string
  onBack: () => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const isEdit = Boolean(materialId)
  const editorRef = useRef<HTMLDivElement>(null)
  const savedSelectionRef = useRef<Range | null>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)

  const [courses, setCourses] = useState<CourseRef[]>([])
  const [courseId, setCourseId] = useState(initialCourseId ?? '')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('lecture_note')
  const [status, setStatus] = useState('draft')
  const [contentHtml, setContentHtml] = useState('<p>Nhập nội dung bài giảng tại đây…</p>')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [previewMode, setPreviewMode] = useState<'split' | 'preview' | 'edit'>('split')
  const [dirty, setDirty] = useState(false)

  // Popover / modal states
  const [mathOpen, setMathOpen] = useState(false)
  const [mathDisplayMode, setMathDisplayMode] = useState(false)
  const [tableOpen, setTableOpen] = useState(false)
  const [tableRows, setTableRows] = useState(3)
  const [tableCols, setTableCols] = useState(3)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('https://')
  const [linkText, setLinkText] = useState('')
  const [imageModalOpen, setImageModalOpen] = useState(false)
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [imageAltInput, setImageAltInput] = useState('')

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const approvedCourses = useMemo(
    () => courses.filter(c => c.status.toLowerCase() === 'approved'),
    [courses]
  )

  const loadInitial = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const courseRes = await contentRequest<{ items?: CourseRef[] }>('/api/v1/teacher/courses', { signal })
      const list = Array.isArray(courseRes?.items) ? courseRes.items : []
      setCourses(list)
      const firstApproved = list.find(c => c.status.toLowerCase() === 'approved')

      if (materialId) {
        const detail = await contentRequest<LectureDetail>(`/api/v1/teacher/workspace/materials/${encodeURIComponent(materialId)}`, { signal })
        setTitle(detail.title ?? '')
        setDescription(detail.description ?? '')
        setCategory(detail.category || 'lecture_note')
        setStatus(detail.status || 'draft')
        setCourseId(detail.courseId ?? firstApproved?.id ?? '')
        const html = detail.contentHtml || '<p></p>'
        setContentHtml(html)
        if (editorRef.current) editorRef.current.innerHTML = html
      } else {
        const chosen = list.find(c => c.id === initialCourseId && c.status.toLowerCase() === 'approved') ?? firstApproved
        if (chosen) setCourseId(chosen.id)
        const starter = '<p><strong>Mục tiêu bài học:</strong></p><ul><li>Nắm vững định nghĩa và công thức trọng tâm.</li></ul><p>Ví dụ minh họa: Cho hàm số $f(x) = x^3 - 3x + 2$.</p>'
        setContentHtml(starter)
        if (editorRef.current) editorRef.current.innerHTML = starter
      }
      setDirty(false)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu bài giảng.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [materialId, initialCourseId])

  useEffect(() => {
    const controller = new AbortController()
    void loadInitial(controller.signal)
    return () => controller.abort()
  }, [loadInitial])

  useEffect(() => {
    if (!loading && editorRef.current && editorRef.current.innerHTML !== contentHtml && !dirty) {
      editorRef.current.innerHTML = contentHtml
    }
  }, [loading, contentHtml, dirty])

  const saveSelection = () => {
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedSelectionRef.current = sel.getRangeAt(0).cloneRange()
    }
  }

  const restoreSelection = () => {
    const sel = window.getSelection()
    if (sel && savedSelectionRef.current) {
      sel.removeAllRanges()
      sel.addRange(savedSelectionRef.current)
    } else {
      editorRef.current?.focus()
    }
  }

  const syncHtmlFromEditor = () => {
    if (!editorRef.current) return
    setContentHtml(editorRef.current.innerHTML)
    setDirty(true)
  }

  const execCmd = (cmd: string, value?: string) => {
    editorRef.current?.focus()
    document.execCommand(cmd, false, value)
    syncHtmlFromEditor()
  }

  const insertHtmlAtCursor = (html: string) => {
    restoreSelection()
    document.execCommand('insertHTML', false, html)
    syncHtmlFromEditor()
  }

  const insertTable = () => {
    const r = Math.max(1, Math.min(12, tableRows))
    const c = Math.max(1, Math.min(8, tableCols))
    const headers = Array.from({ length: c }, (_, i) => `<th>Cột ${i + 1}</th>`).join('')
    const rowCells = Array.from({ length: c }, () => '<td>Nội dung</td>').join('')
    const bodyRows = Array.from({ length: Math.max(1, r - 1) }, () => `<tr>${rowCells}</tr>`).join('')
    const tableHtml = `<table><thead><tr>${headers}</tr></thead><tbody>${bodyRows}</tbody></table><p><br/></p>`
    insertHtmlAtCursor(tableHtml)
    setTableOpen(false)
  }

  const insertLink = () => {
    const trimmed = linkUrl.trim()
    if (!/^https?:\/\//i.test(trimmed)) {
      setError('Đường dẫn phải bắt đầu bằng http:// hoặc https://')
      return
    }
    const label = linkText.trim() || trimmed
    const escapedUrl = trimmed.replace(/"/g, '&quot;')
    const escapedLabel = label.replace(/</g, '&lt;').replace(/>/g, '&gt;')
    insertHtmlAtCursor(`<a href="${escapedUrl}" target="_blank" rel="noopener noreferrer">${escapedLabel}</a>`)
    setLinkOpen(false)
    setLinkUrl('https://')
    setLinkText('')
  }

  const handleImageUpload = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      setError('Ảnh vượt quá 10 MB.')
      return
    }
    setUploadingImage(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const uploaded = await contentRequest<{ url: string; fileName: string }>('/api/v1/teacher/workspace/uploads/image', {
        method: 'POST',
        body: formData,
      })
      const alt = (imageAltInput.trim() || uploaded.fileName || 'Hình minh họa').replace(/"/g, '&quot;')
      insertHtmlAtCursor(`<p><img src="${uploaded.url}" alt="${alt}" /></p>`)
      setImageModalOpen(false)
      setImageAltInput('')
      setImageUrlInput('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải ảnh lên.')
    } finally {
      setUploadingImage(false)
    }
  }

  const insertImageUrl = () => {
    const trimmed = imageUrlInput.trim()
    if (!/^https?:\/\/|^\//i.test(trimmed)) {
      setError('URL ảnh phải bắt đầu bằng https://, http:// hoặc /')
      return
    }
    const alt = (imageAltInput.trim() || 'Hình minh họa').replace(/"/g, '&quot;')
    insertHtmlAtCursor(`<p><img src="${trimmed.replace(/"/g, '&quot;')}" alt="${alt}" /></p>`)
    setImageModalOpen(false)
    setImageAltInput('')
    setImageUrlInput('')
  }

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    if (saving) return
    if (!courseId) {
      setError('Vui lòng chọn khóa học liên kết.')
      return
    }
    if (!title.trim()) {
      setError('Vui lòng nhập tên bài giảng.')
      return
    }
    const html = editorRef.current?.innerHTML ?? contentHtml
    if (!html.replace(/<[^>]+>/g, '').trim() && !html.includes('<img') && !html.includes('<table')) {
      setError('Nội dung bài giảng không được để trống.')
      return
    }
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const payload = {
        courseId,
        title: title.trim(),
        description: description.trim() || null,
        category,
        contentHtml: html,
        status: targetStatus,
      }
      const saved = isEdit && materialId
        ? await contentRequest<LectureDetail>(`/api/v1/teacher/workspace/lectures/${encodeURIComponent(materialId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
        : await contentRequest<LectureDetail>('/api/v1/teacher/workspace/lectures', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
      setStatus(saved.status)
      setDirty(false)
      setNotice(targetStatus === 'published' ? 'Đã xuất bản bài giảng cho học sinh.' : 'Đã lưu bản nháp bài giảng.')
      if (!isEdit && saved.id) {
        window.history.replaceState({}, '', `/teacher/materials/${saved.id}/edit`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu bài giảng.')
    } finally {
      setSaving(false)
    }
  }

  const confirmBack = () => {
    if (dirty && !window.confirm('Bạn có thay đổi chưa lưu. Rời khỏi trang soạn bài giảng?')) return
    onDirtyChange?.(false)
    onBack()
  }

  if (loading) {
    return (
      <section className="teacher-page">
        <div className="cm-panel">Đang tải trình soạn bài giảng…</div>
      </section>
    )
  }

  return (
    <section className="teacher-page teacher-studio-page">
      <header className="studio-topbar">
        <div className="studio-topbar-left">
          <button type="button" className="cm-btn cm-btn-sm" onClick={confirmBack}>
            <ArrowLeft size={16} /> Học liệu
          </button>
          <div>
            <h1>{title.trim() || (isEdit ? 'Chỉnh sửa bài giảng' : 'Soạn bài giảng mới')}</h1>
            <div className="studio-meta-badges">
              <span className={`cm-badge ${teacherStatusClass(status)}`}>{teacherStatusLabel(status)}</span>
              {dirty && <span className="studio-unsaved-tag">Chưa lưu thay đổi</span>}
            </div>
          </div>
        </div>
        <div className="studio-topbar-actions">
          <div className="studio-view-switch" role="group" aria-label="Chế độ hiển thị">
            <button type="button" className={`cm-btn cm-btn-sm ${previewMode === 'edit' ? 'active' : ''}`} onClick={() => setPreviewMode('edit')}>Soạn thảo</button>
            <button type="button" className={`cm-btn cm-btn-sm ${previewMode === 'split' ? 'active' : ''}`} onClick={() => setPreviewMode('split')}>Song song</button>
            <button type="button" className={`cm-btn cm-btn-sm ${previewMode === 'preview' ? 'active' : ''}`} onClick={() => setPreviewMode('preview')}><Eye size={14} /> Xem trước</button>
          </div>
          <button type="button" className="cm-btn" disabled={saving} onClick={() => void handleSave('draft')}>
            <Save size={16} /> Lưu nháp
          </button>
          <button type="button" className="cm-btn cm-btn-primary" disabled={saving} onClick={() => void handleSave('published')}>
            <Send size={16} /> {saving ? 'Đang lưu…' : 'Xuất bản'}
          </button>
        </div>
      </header>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={16} />{error}</div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={16} />{notice}</div>}

      <div className="cm-panel studio-meta-panel">
        <div className="studio-meta-grid">
          <label className="cm-field">
            <span>Tên bài giảng *</span>
            <input
              className="cm-input"
              maxLength={200}
              value={title}
              onChange={e => { setTitle(e.target.value); setDirty(true) }}
              placeholder="Ví dụ: Chương 1 — Ứng dụng đạo hàm khảo sát hàm số"
            />
          </label>
          <label className="cm-field">
            <span>Khóa học liên kết *</span>
            <select className="cm-select" value={courseId} onChange={e => { setCourseId(e.target.value); setDirty(true) }}>
              {approvedCourses.length === 0 && <option value="">Chưa có khóa học đã duyệt</option>}
              {approvedCourses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
          <label className="cm-field">
            <span>Loại học liệu</span>
            <select className="cm-select" value={category} onChange={e => { setCategory(e.target.value); setDirty(true) }}>
              {CATEGORY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        </div>
        <label className="cm-field" style={{ marginTop: 10 }}>
          <span>Mô tả ngắn</span>
          <textarea
            className="cm-textarea"
            rows={3}
            maxLength={1000}
            value={description}
            onChange={e => { setDescription(e.target.value); setDirty(true) }}
            placeholder="Tóm tắt mục tiêu hoặc nội dung chính của bài giảng…"
          />
        </label>
      </div>

      {previewMode !== 'preview' && (
        <div className="studio-toolbar" role="toolbar" aria-label="Công cụ định dạng bài giảng">
          <button type="button" className="studio-tool-btn" title="Tiêu đề 1" onClick={() => execCmd('formatBlock', 'h1')}><Heading1 size={16} /></button>
          <button type="button" className="studio-tool-btn" title="Tiêu đề 2" onClick={() => execCmd('formatBlock', 'h2')}><Heading2 size={16} /></button>
          <button type="button" className="studio-tool-btn" title="Tiêu đề 3" onClick={() => execCmd('formatBlock', 'h3')}><Heading3 size={16} /></button>
          <button type="button" className="studio-tool-btn" title="Đoạn văn" onClick={() => execCmd('formatBlock', 'p')}><Pilcrow size={16} /></button>
          <span className="studio-tool-sep" />
          <button type="button" className="studio-tool-btn" title="In đậm" onClick={() => execCmd('bold')}><Bold size={16} /></button>
          <button type="button" className="studio-tool-btn" title="In nghiêng" onClick={() => execCmd('italic')}><Italic size={16} /></button>
          <button type="button" className="studio-tool-btn" title="Gạch chân" onClick={() => execCmd('underline')}><Underline size={16} /></button>
          <button type="button" className="studio-tool-btn" title="Mã nguồn / Ký hiệu" onClick={() => insertHtmlAtCursor('<code>code</code>')}><Code size={16} /></button>
          <button type="button" className="studio-tool-btn" title="Trích dẫn" onClick={() => execCmd('formatBlock', 'blockquote')}><Quote size={16} /></button>
          <span className="studio-tool-sep" />
          <button type="button" className="studio-tool-btn" title="Danh sách gạch đầu dòng" onClick={() => execCmd('insertUnorderedList')}><List size={16} /></button>
          <button type="button" className="studio-tool-btn" title="Danh sách đánh số" onClick={() => execCmd('insertOrderedList')}><ListOrdered size={16} /></button>
          <button type="button" className="studio-tool-btn" title="Chèn bảng biểu" onClick={() => { saveSelection(); setTableOpen(v => !v) }}><Table size={16} /></button>
          <span className="studio-tool-sep" />
          <button type="button" className="studio-tool-btn" title="Chèn hình ảnh" onClick={() => { saveSelection(); setImageModalOpen(true) }}><ImageIcon size={16} /></button>
          <button type="button" className="studio-tool-btn" title="Chèn đường dẫn" onClick={() => { saveSelection(); setLinkOpen(true) }}><Link2 size={16} /></button>
          <span className="studio-tool-sep" />
          <button
            type="button"
            className="cm-btn cm-btn-sm"
            onClick={() => { saveSelection(); setMathDisplayMode(false); setMathOpen(true) }}
          >
            <FunctionSquare size={15} /> Công thức trong dòng
          </button>
          <button
            type="button"
            className="cm-btn cm-btn-sm"
            onClick={() => { saveSelection(); setMathDisplayMode(true); setMathOpen(true) }}
          >
            <FunctionSquare size={15} /> Công thức khối
          </button>
        </div>
      )}

      {tableOpen && (
        <div className="cm-panel studio-inline-popover">
          <strong>Chèn bảng biểu</strong>
          <label className="cm-field"><span>Số dòng</span><input type="number" className="cm-input" min={1} max={12} value={tableRows} onChange={e => setTableRows(Number(e.target.value))} /></label>
          <label className="cm-field"><span>Số cột</span><input type="number" className="cm-input" min={1} max={8} value={tableCols} onChange={e => setTableCols(Number(e.target.value))} /></label>
          <button type="button" className="cm-btn cm-btn-primary cm-btn-sm" onClick={insertTable}>Chèn bảng</button>
          <button type="button" className="cm-btn cm-btn-sm" onClick={() => setTableOpen(false)}>Đóng</button>
        </div>
      )}

      <div className={`studio-lecture-grid mode-${previewMode}`}>
        {previewMode !== 'preview' && (
          <div className="cm-panel studio-editor-pane">
            <div className="studio-pane-head">
              <span>Soạn thảo nội dung</span>
              <small>Hỗ trợ gõ trực tiếp công thức LaTeX dạng $...$ hoặc $$...$$</small>
            </div>
            <div
              ref={editorRef}
              className="studio-richtext-area"
              contentEditable
              suppressContentEditableWarning
              onInput={syncHtmlFromEditor}
              onBlur={saveSelection}
              aria-label="Nội dung bài giảng"
            />
          </div>
        )}

        {previewMode !== 'edit' && (
          <div className="cm-panel studio-preview-pane">
            <div className="studio-pane-head">
              <span>Xem trước bài giảng (KaTeX)</span>
              <small>Hiển thị thực tế cho học sinh</small>
            </div>
            <div className="studio-preview-body">
              {title && <h1 className="studio-preview-title">{title}</h1>}
              {description && <p className="studio-preview-desc">{description}</p>}
              <RichMathHtmlRenderer html={contentHtml} />
            </div>
          </div>
        )}
      </div>

      <MathFormulaDialog
        open={mathOpen}
        initialDisplayMode={mathDisplayMode}
        onClose={() => setMathOpen(false)}
        onInsert={wrapped => insertHtmlAtCursor(` ${wrapped} `)}
      />

      {linkOpen && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Chèn đường dẫn">
          <div className="cm-modal" style={{ maxWidth: 460 }}>
            <div className="cm-modal-header">
              <h2>Chèn đường dẫn</h2>
              <button type="button" className="cm-btn cm-btn-sm" onClick={() => setLinkOpen(false)}><X size={16} /></button>
            </div>
            <div className="cm-form">
              <label className="cm-field"><span>Văn bản hiển thị</span><input className="cm-input" value={linkText} onChange={e => setLinkText(e.target.value)} placeholder="Tài liệu tham khảo" /></label>
              <label className="cm-field"><span>Địa chỉ URL *</span><input className="cm-input" value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="https://..." /></label>
            </div>
            <div className="cm-actions" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <button type="button" className="cm-btn" onClick={() => setLinkOpen(false)}>Hủy</button>
              <button type="button" className="cm-btn cm-btn-primary" onClick={insertLink}>Chèn đường dẫn</button>
            </div>
          </div>
        </div>
      )}

      {imageModalOpen && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Chèn hình ảnh">
          <div className="cm-modal" style={{ maxWidth: 480 }}>
            <div className="cm-modal-header">
              <h2>Chèn hình ảnh minh họa</h2>
              <button type="button" className="cm-btn cm-btn-sm" onClick={() => setImageModalOpen(false)}><X size={16} /></button>
            </div>
            <div className="cm-form">
              <label className="cm-field"><span>Mô tả ảnh (Alt)</span><input className="cm-input" value={imageAltInput} onChange={e => setImageAltInput(e.target.value)} placeholder="Đồ thị hàm số bậc 3" /></label>
              <div className="cm-field">
                <span>Tải ảnh từ máy (PNG, JPG, WebP, tối đa 10 MB)</span>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={e => { const f = e.target.files?.[0]; if (f) void handleImageUpload(f) }}
                />
              </div>
              <div className="cm-field">
                <span>Hoặc dán đường dẫn ảnh</span>
                <input className="cm-input" value={imageUrlInput} onChange={e => setImageUrlInput(e.target.value)} placeholder="https://..." />
              </div>
            </div>
            <div className="cm-actions" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <button type="button" className="cm-btn" onClick={() => setImageModalOpen(false)}>Hủy</button>
              <button type="button" className="cm-btn cm-btn-primary" disabled={uploadingImage || !imageUrlInput.trim()} onClick={insertImageUrl}>
                <FileUp size={15} /> {uploadingImage ? 'Đang tải…' : 'Chèn từ URL'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
