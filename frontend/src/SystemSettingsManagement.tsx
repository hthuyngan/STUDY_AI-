import { useEffect, useState } from 'react'
import { CheckCircle2, CircleAlert, RefreshCw, Save, Server, Settings2 } from 'lucide-react'
import {
  ApiError,
  getSystemHealth,
  getSystemSettings,
  updateSystemSettings,
  type OperationalSettings,
  type SystemHealthStatus,
} from './api'

type Resource<T> = { kind: 'loading' } | { kind: 'error'; error: ApiError } | { kind: 'ready'; data: T }

const fmtDate = (v: string) =>
  Number.isFinite(Date.parse(v))
    ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(v))
    : '—'

export default function SystemSettingsManagement() {
  const [reload, setReload] = useState(0)
  const [settingsRes, setSettingsRes] = useState<Resource<OperationalSettings>>({ kind: 'loading' })
  const [healthRes, setHealthRes] = useState<Resource<SystemHealthStatus>>({ kind: 'loading' })
  const [draft, setDraft] = useState<OperationalSettings | null>(null)
  const [saving, setSaving] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [confirmReload, setConfirmReload] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort('timeout'), 10000)
    setSettingsRes({ kind: 'loading' })
    setHealthRes({ kind: 'loading' })
    setConflict(false)
    const toErr = (e: unknown) => (e instanceof ApiError ? e : new ApiError(0, 'Kết nối quá thời gian chờ.'))

    const p1 = getSystemSettings(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setSettingsRes({ kind: 'ready', data })
          setDraft(data)
        }
      })
      .catch(e => { if (!controller.signal.aborted || controller.signal.reason === 'timeout') setSettingsRes({ kind: 'error', error: toErr(e) }) })

    const p2 = getSystemHealth(controller.signal)
      .then(data => { if (!controller.signal.aborted) setHealthRes({ kind: 'ready', data }) })
      .catch(e => { if (!controller.signal.aborted || controller.signal.reason === 'timeout') setHealthRes({ kind: 'error', error: toErr(e) }) })

    void Promise.allSettled([p1, p2]).finally(() => window.clearTimeout(timeout))
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [reload])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 3500)
    return () => window.clearTimeout(t)
  }, [toast])

  const original = settingsRes.kind === 'ready' ? settingsRes.data : null
  const isDirty = Boolean(original && draft && JSON.stringify(original) !== JSON.stringify(draft))

  const validateDraft = (d: OperationalSettings): string | null => {
    if (!d.systemName.trim()) return 'Tên hệ thống không được để trống.'
    if (!d.language.trim()) return 'Ngôn ngữ không được để trống.'
    if (!Number.isFinite(d.passingScoreThreshold) || d.passingScoreThreshold < 0 || d.passingScoreThreshold > 10) {
      return 'Điểm đạt tối thiểu phải nằm trong khoảng 0 đến 10.'
    }
    if (!Number.isFinite(d.lowScoreAlertThreshold) || d.lowScoreAlertThreshold < 0 || d.lowScoreAlertThreshold > 10) {
      return 'Ngưỡng cảnh báo điểm thấp phải nằm trong khoảng 0 đến 10.'
    }
    if (!Number.isFinite(d.attentionProgressThreshold) || d.attentionProgressThreshold < 0 || d.attentionProgressThreshold > 100) {
      return 'Ngưỡng tiến độ cần chú ý phải nằm trong khoảng 0% đến 100%.'
    }
    if (!Number.isFinite(d.notificationDisplayDays) || d.notificationDisplayDays < 1 || d.notificationDisplayDays > 365) {
      return 'Số ngày hiển thị thông báo phải từ 1 đến 365.'
    }
    return null
  }

  const handleSave = async () => {
    if (!draft) return
    const err = validateDraft(draft)
    if (err) {
      setValidationError(err)
      return
    }
    setValidationError(null)
    setSaving(true)
    setConflict(false)
    try {
      const updated = await updateSystemSettings(draft)
      setSettingsRes({ kind: 'ready', data: updated })
      setDraft(updated)
      setToast({ kind: 'success', text: 'Đã lưu cấu hình hệ thống.' })
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setConflict(true)
      } else {
        setToast({ kind: 'error', text: e instanceof ApiError ? e.message : 'Không thể lưu cấu hình.' })
      }
    } finally {
      setSaving(false)
    }
  }

  const requestReload = () => {
    if (isDirty) setConfirmReload(true)
    else setReload(n => n + 1)
  }

  const health = healthRes.kind === 'ready' ? healthRes.data : null

  return (
    <div className="admin-page">
      {toast && (
        <div className={`um-toast ${toast.kind}`} role="status">
          {toast.kind === 'success' ? <CheckCircle2 size={16} /> : <CircleAlert size={16} />}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="page-heading">
        <div>
          <div className="eyebrow">HỆ THỐNG</div>
          <h1>Cài đặt</h1>
          <p>Quản lý thông số vận hành, ngưỡng học tập và trạng thái sức khỏe hệ thống.</p>
        </div>
        <div className="page-actions">
          {isDirty && <span className="um-badge">Có thay đổi chưa lưu</span>}
          <button className="refresh-button" onClick={requestReload} disabled={settingsRes.kind === 'loading'}>
            <RefreshCw size={16} className={settingsRes.kind === 'loading' ? 'spin' : ''} aria-hidden="true" />
            <span>Tải lại</span>
          </button>
        </div>
      </div>

      {validationError && (
        <div className="error-banner" role="alert" style={{ marginBottom: 16 }}>
          <CircleAlert size={18} />
          <div><strong>Dữ liệu chưa hợp lệ</strong><p>{validationError}</p></div>
        </div>
      )}

      {conflict && (
        <div className="error-banner" role="alert">
          <CircleAlert size={20} />
          <div style={{ flex: 1 }}>
            <strong>Cấu hình đã thay đổi bởi người khác (409 Conflict)</strong>
            <p>Phiên bản cấu hình bạn đang sửa đã cũ. Hãy tải lại bản mới nhất trước khi lưu.</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="um-btn-secondary" onClick={() => setConflict(false)}>Xem lại thay đổi</button>
            <button className="um-btn-primary" onClick={() => setReload(n => n + 1)}>Tải lại bản mới</button>
          </div>
        </div>
      )}

      {settingsRes.kind === 'loading' ? (
        <section className="panel" style={{ marginBottom: 20 }}>
          <div className="loading-lines"><i className="skeleton" /><i className="skeleton" /><i className="skeleton" /></div>
        </section>
      ) : settingsRes.kind === 'error' ? (
        <div className="error-banner" role="alert" style={{ marginBottom: 20 }}>
          <CircleAlert size={18} />
          <div style={{ flex: 1 }}><strong>Chưa tải được cấu hình</strong><p>{settingsRes.error.message}</p></div>
          <button className="um-btn-secondary" onClick={() => setReload(n => n + 1)}>Thử lại</button>
        </div>
      ) : draft && (
        <div className="um-form">
          <section className="panel" style={{ marginBottom: 16 }}>
            <header className="panel-header"><div><h2><Settings2 size={18} />Thông tin chung</h2><p>Tên hệ thống, mô tả và ngôn ngữ mặc định</p></div></header>
            <div className="kv-grid">
              <label><span>Tên hệ thống</span><input value={draft.systemName} onChange={e => setDraft({ ...draft, systemName: e.target.value })} /></label>
              <label><span>Ngôn ngữ</span><input value={draft.language} onChange={e => setDraft({ ...draft, language: e.target.value })} /></label>
            </div>
            <label style={{ marginTop: 12, display: 'block' }}>
              <span>Mô tả hệ thống</span>
              <textarea rows={2} value={draft.systemDescription} onChange={e => setDraft({ ...draft, systemDescription: e.target.value })} />
            </label>
          </section>

          <section className="panel" style={{ marginBottom: 16 }}>
            <header className="panel-header"><div><h2>Ngưỡng học tập</h2><p>Các ngưỡng đánh giá và cảnh báo tiến độ</p></div></header>
            <div className="kv-grid">
              <label><span>Điểm đạt tối thiểu</span><input type="number" value={draft.passingScoreThreshold} onChange={e => setDraft({ ...draft, passingScoreThreshold: Number(e.target.value) })} /></label>
              <label><span>Ngưỡng cảnh báo điểm thấp</span><input type="number" value={draft.lowScoreAlertThreshold} onChange={e => setDraft({ ...draft, lowScoreAlertThreshold: Number(e.target.value) })} /></label>
              <label><span>Ngưỡng tiến độ cần chú ý (%)</span><input type="number" value={draft.attentionProgressThreshold} onChange={e => setDraft({ ...draft, attentionProgressThreshold: Number(e.target.value) })} /></label>
              <label><span>Số ngày hiển thị thông báo</span><input type="number" value={draft.notificationDisplayDays} onChange={e => setDraft({ ...draft, notificationDisplayDays: Number(e.target.value) })} /></label>
            </div>
          </section>

          <section className="panel" style={{ marginBottom: 16 }}>
            <header className="panel-header"><div><h2>Quy trình &amp; Thông báo</h2><p>Kiểm duyệt nội dung và tùy chọn hiển thị</p></div></header>
            <div className="toggle-grid">
              <label className="toggle-card">
                <div><strong>Yêu cầu duyệt trước khi xuất bản</strong><p>Nội dung mới cần được phê duyệt</p></div>
                <input type="checkbox" checked={draft.requireApprovalBeforePublish} onChange={e => setDraft({ ...draft, requireApprovalBeforePublish: e.target.checked })} />
              </label>
              <label className="toggle-card">
                <div><strong>Cho phép yêu cầu chỉnh sửa</strong><p>Hỗ trợ gửi phản hồi chỉnh sửa</p></div>
                <input type="checkbox" checked={draft.allowRevisionRequests} onChange={e => setDraft({ ...draft, allowRevisionRequests: e.target.checked })} />
              </label>
              <label className="toggle-card">
                <div><strong>Hiển thị nội dung đã lưu trữ</strong><p>Bao gồm học liệu archived trong danh sách</p></div>
                <input type="checkbox" checked={draft.showArchivedContent} onChange={e => setDraft({ ...draft, showArchivedContent: e.target.checked })} />
              </label>
              <label className="toggle-card">
                <div><strong>Bật cảnh báo demo</strong><p>Hiển thị cảnh báo thử nghiệm</p></div>
                <input type="checkbox" checked={draft.enableDemoAlerts} onChange={e => setDraft({ ...draft, enableDemoAlerts: e.target.checked })} />
              </label>
            </div>
          </section>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
            <span className="muted-note">Phiên bản v{draft.version} · Cập nhật lần cuối {fmtDate(draft.updatedAt)} bởi {draft.updatedBy || '—'}</span>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="um-btn-secondary" disabled={!isDirty || saving} onClick={() => original && setDraft(original)}>Hủy</button>
              <button className="um-btn-primary" disabled={!isDirty || saving} onClick={handleSave}>
                <Save size={15} aria-hidden="true" />
                <span>{saving ? 'Đang lưu…' : 'Lưu thay đổi'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="panel">
        <header className="panel-header">
          <div><h2><Server size={18} />Sức khỏe hệ thống</h2><p>Trạng thái API và kết nối cơ sở dữ liệu</p></div>
        </header>
        {healthRes.kind === 'loading' ? (
          <div className="loading-lines"><i className="skeleton" /></div>
        ) : healthRes.kind === 'error' ? (
          <div className="error-banner" role="alert">
            <CircleAlert size={18} />
            <div><strong>Không kiểm tra được trạng thái hệ thống</strong><p>{healthRes.error.message}</p></div>
          </div>
        ) : health && (
          <div className="kv-grid">
            <div className="kv-item"><span>API Status</span><strong>{health.apiStatus}</strong></div>
            <div className="kv-item"><span>Database</span><strong>{health.database.status} ({health.database.latencyMs} ms)</strong></div>
            <div className="kv-item"><span>Môi trường</span><strong>{health.environment}</strong></div>
            <div className="kv-item"><span>Thời điểm kiểm tra</span><strong>{fmtDate(health.timestamp)}</strong></div>
          </div>
        )}
      </section>
      {confirmReload && <div className="um-modal-backdrop" onMouseDown={event => event.target === event.currentTarget && setConfirmReload(false)}><section className="um-modal" role="dialog" aria-modal="true" aria-labelledby="settings-reload-title"><header><div><h2 id="settings-reload-title">Tải lại cấu hình?</h2><p>Các thay đổi chưa lưu sẽ bị bỏ.</p></div></header><div className="um-form-actions" style={{ padding: '0 24px 20px' }}><button className="um-secondary" onClick={() => setConfirmReload(false)}>Tiếp tục chỉnh sửa</button><button className="um-btn-primary" onClick={() => { setConfirmReload(false); setReload(n => n + 1) }}>Bỏ thay đổi và tải lại</button></div></section></div>}
    </div>
  )
}
