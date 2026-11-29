import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Archive, Check, FolderTree, Plus, RefreshCw } from 'lucide-react'
import { contentRequest, expectArray } from './contentApi'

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

  const currentTab = TABS.find(t => t.id === tab) ?? TABS[0]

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

  const handleCreate = async () => {
    if (!newTitle.trim() || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(currentTab.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTitle.trim(),
          title: newTitle.trim(),
          code: newCode.trim() || undefined,
        }),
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
    <div>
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

      <div className="cm-tabs" role="tablist">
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
        <div className="cm-card" style={{ marginBottom: 16 }}>
          <div className="cm-toolbar" style={{ marginBottom: 0 }}>
            <input
              className="cm-input"
              placeholder={`Tên ${currentTab.label.toLowerCase()}…`}
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
            />
            <input
              className="cm-input"
              placeholder="Mã (tuỳ chọn)…"
              value={newCode}
              onChange={e => setNewCode(e.target.value)}
            />
            <button type="button" className="cm-btn cm-btn-primary" onClick={() => void handleCreate()}>
              Lưu
            </button>
            <button type="button" className="cm-btn" onClick={() => setCreating(false)}>
              Huỷ
            </button>
          </div>
        </div>
      )}

      <div className="cm-split">
        <div className="cm-card">
          <h2 style={{ margin: '0 0 12px', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <FolderTree size={16} /> Danh sách {currentTab.label}
          </h2>
          {loading ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Đang tải…</p>
          ) : !items.length ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Chưa có dữ liệu trong mục này.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={`cm-btn ${selected?.id === item.id ? 'cm-btn-primary' : ''}`}
                  style={{ justifyContent: 'space-between', width: '100%', textAlign: 'left' }}
                  onClick={() => setSelected(item)}
                >
                  <span>{item.title || item.name || item.id}</span>
                  <span className="cm-badge">{item.status || 'active'}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="cm-card">
          <h2 style={{ margin: '0 0 12px', fontSize: '0.95rem' }}>Chi tiết mục đã chọn</h2>
          {!selected ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Chọn một mục bên trái để xem chi tiết.</p>
          ) : (
            <div>
              <p><strong>Tên:</strong> {selected.title || selected.name || '—'}</p>
              <p><strong>Mã:</strong> {selected.code || selected.id}</p>
              <p><strong>Trạng thái:</strong> <span className="cm-badge">{selected.status || 'active'}</span></p>
              {selected.description && <p><strong>Mô tả:</strong> {selected.description}</p>}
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
        </div>
      </div>
    </div>
  )
}
