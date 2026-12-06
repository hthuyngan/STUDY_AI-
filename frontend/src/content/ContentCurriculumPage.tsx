import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Archive, Check, FolderTree, Plus, RefreshCw, Search } from 'lucide-react'
import { contentRequest, expectArray } from './contentApi'
import { contentStatusClass, contentStatusLabel } from './contentStatus'

type CatalogTab = 'curricula' | 'subjects' | 'chapters' | 'topics' | 'grades' | 'editions'

interface CatalogNode {
  id: string
  name?: string
  title?: string
  code?: string
  status?: string
  orderIndex?: number
  description?: string
}

const TABS: { id: CatalogTab; label: string; endpoint: string }[] = [
  { id: 'curricula', label: 'Chương trình', endpoint: '/api/v1/content/catalog/curricula' },
  { id: 'subjects', label: 'Môn học', endpoint: '/api/v1/content/subjects' },
  { id: 'chapters', label: 'Chương', endpoint: '/api/v1/content/chapters' },
  { id: 'topics', label: 'Chủ đề', endpoint: '/api/v1/content/topics' },
  { id: 'grades', label: 'Khối lớp', endpoint: '/api/v1/content/catalog/grades' },
  { id: 'editions', label: 'Bộ sách / Phiên bản', endpoint: '/api/v1/content/catalog/editions' },
]

export default function ContentCurriculumPage({
  canManageCatalog,
  canPublish,
}: {
  canManageCatalog: boolean
  canPublish: boolean
}) {
  const [tab, setTab] = useState<CatalogTab>('curricula')
  const [items, setItems] = useState<CatalogNode[]>([])
  const [selected, setSelected] = useState<CatalogNode | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCode, setNewCode] = useState('')
  const [framework, setFramework] = useState('GDPT 2018')
  const [grades, setGrades] = useState<CatalogNode[]>([])
  const [subjects, setSubjects] = useState<CatalogNode[]>([])
  const [selectedGradeId, setSelectedGradeId] = useState('')
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [search, setSearch] = useState('')

  const currentTab = TABS.find(t => t.id === tab) ?? TABS[0]
  const visibleItems = items.filter(item => `${item.title || ''} ${item.name || ''} ${item.code || ''}`.toLocaleLowerCase('vi-VN').includes(search.trim().toLocaleLowerCase('vi-VN')))

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const res = await contentRequest<unknown>(currentTab.endpoint, { signal })
      const list = expectArray<CatalogNode>(res, currentTab.label)
      setItems(list)
      setSelected(list[0] ?? null)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh mục chương trình.')
      setItems([])
      setSelected(null)
    } finally {
      setLoading(false)
    }
  }, [currentTab.endpoint, currentTab.label])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  useEffect(() => {
    if (tab !== 'curricula') return
    const controller = new AbortController()
    Promise.all([
      contentRequest<unknown>('/api/v1/content/catalog/grades', { signal: controller.signal }).then(r => expectArray<CatalogNode>(r, 'Khối lớp')).catch(() => []),
      contentRequest<unknown>('/api/v1/content/catalog/subjects', { signal: controller.signal }).then(r => expectArray<CatalogNode>(r, 'Môn học')).catch(() => []),
    ]).then(([gList, sList]) => {
      if (controller.signal.aborted) return
      setGrades(gList)
      setSubjects(sList)
      if (gList.length > 0 && !selectedGradeId) setSelectedGradeId(gList[0].id)
      if (sList.length > 0 && !selectedSubjectId) {
        const math12 = sList.find(s => s.id === 'sub_math12' || s.code?.toUpperCase() === 'MATH12')
        setSelectedSubjectId((math12 ?? sList[0]).id)
      }
    })
    return () => controller.abort()
  }, [tab, selectedGradeId, selectedSubjectId])

  const handleCreate = async () => {
    if (!newTitle.trim() || pending) return
    if (tab === 'curricula') {
      if (!newCode.trim()) { setError('Vui lòng nhập mã chương trình.'); return }
      if (!selectedGradeId) { setError('Vui lòng chọn khối lớp (tạo khối lớp ở tab Khối lớp nếu chưa có).'); return }
      if (!selectedSubjectId) { setError('Vui lòng chọn môn học (tạo môn học ở tab Môn học nếu chưa có).'); return }
      if (!framework.trim()) { setError('Vui lòng nhập khung chương trình (ví dụ: GDPT 2018).'); return }
    }
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const payload = tab === 'curricula'
        ? {
            code: newCode.trim(),
            gradeLevelId: selectedGradeId,
            subjectId: selectedSubjectId,
            name: newTitle.trim(),
            framework: framework.trim(),
          }
        : {
            name: newTitle.trim(),
            title: newTitle.trim(),
            code: newCode.trim() || undefined,
          }
      await contentRequest(currentTab.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      setNewTitle('')
      setNewCode('')
      setCreating(false)
      setNotice('Đã tạo mục mới thành công.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo mục mới.')
    } finally {
      setPending(false)
    }
  }

  const handleLifecycle = async (id: string, action: 'publish' | 'archive') => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`${currentTab.endpoint}/${id}/${action}`, { method: 'POST' })
      setNotice(action === 'publish' ? 'Đã xuất bản.' : 'Đã lưu trữ.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="content-curriculum">
      <div className="cm-header">
        <div>
          <h1>Chương trình học</h1>
          <p>Quản lý danh mục chương trình, môn học, chương, chủ đề và phiên bản.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
            Làm mới
          </button>
          {canManageCatalog && tab !== 'subjects' && tab !== 'grades' && (
            <button type="button" className="cm-btn cm-btn-primary" onClick={() => setCreating(v => !v)}>
              <Plus size={16} />
              Thêm mới
            </button>
          )}
        </div>
      </div>

      <div className="cm-tabs content-catalog-tabs" role="tablist" aria-label="Loại danh mục">
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`cm-tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="cm-alert cm-alert-error" role="alert">
          <AlertTriangle size={18} />
          <div>{error}</div>
        </div>
      )}
      {notice && (
        <div className="cm-alert cm-alert-success" role="status">
          <Check size={18} />
          <div>{notice}</div>
        </div>
      )}

      {creating && canManageCatalog && (
        <section className="cm-card content-create-panel">
          <header className="content-section-heading"><h2>Thêm {currentTab.label.toLocaleLowerCase('vi-VN')}</h2><p>Thông tin được gửi đến danh mục hiện tại.</p></header>
          <div className="cm-toolbar" style={{ marginBottom: 0 }}>
            <input
              className="cm-input"
              aria-label={`Tên ${currentTab.label.toLocaleLowerCase('vi-VN')}`}
              placeholder={`Tên ${currentTab.label.toLowerCase()}…`}
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
            />
            <input
              className="cm-input"
              aria-label="Mã danh mục"
              placeholder={tab === 'curricula' ? 'Mã chương trình (bắt buộc)…' : 'Mã (tuỳ chọn)…'}
              value={newCode}
              onChange={e => setNewCode(e.target.value)}
            />
            {tab === 'curricula' && (
              <>
                <select
                  className="cm-input"
                  aria-label="Khối lớp"
                  value={selectedGradeId}
                  onChange={e => setSelectedGradeId(e.target.value)}
                >
                  <option value="">-- Chọn khối lớp --</option>
                  {grades.map(g => (
                    <option key={g.id} value={g.id}>{g.name || g.title || g.code || g.id}</option>
                  ))}
                </select>
                <select
                  className="cm-input"
                  aria-label="Môn học"
                  value={selectedSubjectId}
                  onChange={e => setSelectedSubjectId(e.target.value)}
                >
                  <option value="">-- Chọn môn học --</option>
                  {subjects.map(s => (
                    <option key={s.id} value={s.id}>{s.name || s.title || s.code || s.id}</option>
                  ))}
                </select>
                <input
                  className="cm-input"
                  aria-label="Khung chương trình"
                  placeholder="Khung chương trình (VD: GDPT 2018)"
                  value={framework}
                  onChange={e => setFramework(e.target.value)}
                />
              </>
            )}
            <button type="button" className="cm-btn cm-btn-primary" onClick={() => void handleCreate()}>
              Lưu
            </button>
            <button type="button" className="cm-btn" onClick={() => setCreating(false)}>
              Huỷ
            </button>
          </div>
        </section>
      )}

      <div className="cm-split content-catalog-layout">
        <section className="cm-card content-catalog-list">
          <header className="content-section-heading"><h2><FolderTree size={16} /> {currentTab.label}</h2><p>{loading ? 'Đang tải danh mục…' : `${visibleItems.length} mục${search ? ' phù hợp' : ''}`}</p></header>
          <div className="cm-toolbar content-catalog-search"><label className="content-search-field"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder={`Tìm ${currentTab.label.toLocaleLowerCase('vi-VN')}…`} aria-label={`Tìm ${currentTab.label.toLocaleLowerCase('vi-VN')}`} /></label></div>
          {loading ? (
            <p className="content-inline-state">Đang tải danh mục…</p>
          ) : !visibleItems.length ? (
            <p className="content-inline-state">{search ? 'Không tìm thấy mục phù hợp.' : 'Chưa có dữ liệu trong mục này.'}</p>
          ) : (
            <div className="cm-list">
              {visibleItems.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={`cm-list-item ${selected?.id === item.id ? 'selected' : ''}`}
                  aria-pressed={selected?.id === item.id}
                  onClick={() => setSelected(item)}
                >
                  <span>{item.title || item.name || item.id}</span>
                  <span className={`cm-badge ${contentStatusClass(item.status)}`}>{contentStatusLabel(item.status || 'active')}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="cm-card content-catalog-detail">
          <header className="content-section-heading"><h2>Chi tiết danh mục</h2><p>Thông tin và thao tác theo quyền hiện tại.</p></header>
          {!selected ? (
            <p className="content-inline-state">Chọn một mục trong danh sách để xem chi tiết.</p>
          ) : (
            <div className="content-catalog-detail-body">
              <dl className="cm-detail-list">
                <div className="cm-detail-row"><dt>Tên</dt><dd>{selected.title || selected.name || '—'}</dd></div>
                <div className="cm-detail-row"><dt>Mã</dt><dd>{selected.code || selected.id}</dd></div>
                <div className="cm-detail-row"><dt>Trạng thái</dt><dd><span className={`cm-badge ${contentStatusClass(selected.status)}`}>{contentStatusLabel(selected.status || 'active')}</span></dd></div>
                {selected.description && <div className="cm-detail-row"><dt>Mô tả</dt><dd>{selected.description}</dd></div>}
              </dl>
              {canPublish && (tab === 'curricula' || tab === 'editions') && (
                <div className="cm-actions" style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="cm-btn cm-btn-primary cm-btn-sm"
                    disabled={pending}
                    onClick={() => void handleLifecycle(selected.id, 'publish')}
                  >
                    <Check size={14} /> Xuất bản
                  </button>
                  <button
                    type="button"
                    className="cm-btn cm-btn-sm"
                    disabled={pending}
                    onClick={() => void handleLifecycle(selected.id, 'archive')}
                  >
                    <Archive size={14} /> Lưu trữ
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
