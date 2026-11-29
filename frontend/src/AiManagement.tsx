import { useEffect, useState } from 'react'
import { Activity, Bot, CheckCircle2, CircleAlert, Cpu, DollarSign, Info, RefreshCw, ShieldAlert, Sparkles, X, Zap } from 'lucide-react'
import {
  ApiError,
  getAiCost,
  getAiLogs,
  getAiStatus,
  getAiUsageStats,
  toggleAiFeature,
  type AiCostReport,
  type AiFeatureKey,
  type AiStatus,
  type AiUsageLogItem,
  type AiUsageStats,
} from './api'

type Resource<T> = { kind: 'loading' } | { kind: 'error'; error: ApiError } | { kind: 'ready'; data: T }

const num = (v: number | null | undefined) =>
  typeof v === 'number' && Number.isFinite(v) ? new Intl.NumberFormat('vi-VN').format(v) : '—'

const usd = (v: number | null | undefined) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '—'
  if (v > 0 && v < 0.0001) return `$${new Intl.NumberFormat('en-US', { minimumFractionDigits: 6, maximumFractionDigits: 6 }).format(v)}`
  return `$${new Intl.NumberFormat('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 6 }).format(v)}`
}

const fmtTime = (v: string) => {
  const parsed = Date.parse(v)
  return Number.isFinite(parsed)
    ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(parsed))
    : '—'
}

const FEATURES: { key: AiFeatureKey; prop: keyof Pick<AiStatus, 'enableTutor' | 'enableHints' | 'enableErrorAnalysis' | 'enableLearningPath'>; label: string; desc: string }[] = [
  { key: 'tutor', prop: 'enableTutor', label: 'AI Tutor', desc: 'Giải đáp bài tập và hướng dẫn từng bước' },
  { key: 'hints', prop: 'enableHints', label: 'Gợi ý thông minh', desc: 'Cung cấp gợi ý ngắn khi học sinh gặp khó' },
  { key: 'error_analysis', prop: 'enableErrorAnalysis', label: 'Phân tích lỗi sai', desc: 'Giải thích nguyên nhân sai sau khi nộp bài' },
  { key: 'learning_path', prop: 'enableLearningPath', label: 'Lộ trình học tập', desc: 'Đề xuất bài học tiếp theo theo năng lực' },
]

export default function AiManagement() {
  const [days, setDays] = useState<number>(30)
  const [reload, setReload] = useState(0)
  const [status, setStatus] = useState<Resource<AiStatus>>({ kind: 'loading' })
  const [stats, setStats] = useState<Resource<AiUsageStats>>({ kind: 'loading' })
  const [cost, setCost] = useState<Resource<AiCostReport>>({ kind: 'loading' })
  const [logs, setLogs] = useState<Resource<AiUsageLogItem[]>>({ kind: 'loading' })
  const [toggling, setToggling] = useState<AiFeatureKey | null>(null)
  const [pendingToggle, setPendingToggle] = useState<{ feature: AiFeatureKey; label: string; next: boolean } | null>(null)
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)
  const [selectedLog, setSelectedLog] = useState<AiUsageLogItem | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort('timeout'), 12000)
    setStatus({ kind: 'loading' })
    setStats({ kind: 'loading' })
    setCost({ kind: 'loading' })
    setLogs({ kind: 'loading' })

    const to = new Date().toISOString()
    const from = new Date(Date.now() - days * 86400_000).toISOString()
    const toErr = (e: unknown) => (e instanceof ApiError ? e : new ApiError(0, 'Kết nối quá thời gian chờ.'))

    const p1 = getAiStatus(controller.signal)
      .then(data => { if (!controller.signal.aborted) setStatus({ kind: 'ready', data }) })
      .catch(e => { if (!controller.signal.aborted || controller.signal.reason === 'timeout') setStatus({ kind: 'error', error: toErr(e) }) })

    const p2 = getAiUsageStats(from, to, controller.signal)
      .then(data => { if (!controller.signal.aborted) setStats({ kind: 'ready', data }) })
      .catch(e => { if (!controller.signal.aborted || controller.signal.reason === 'timeout') setStats({ kind: 'error', error: toErr(e) }) })

    const p3 = getAiCost(days, controller.signal)
      .then(data => { if (!controller.signal.aborted) setCost({ kind: 'ready', data }) })
      .catch(e => { if (!controller.signal.aborted || controller.signal.reason === 'timeout') setCost({ kind: 'error', error: toErr(e) }) })

    const p4 = getAiLogs(50, controller.signal)
      .then(data => { if (!controller.signal.aborted) setLogs({ kind: 'ready', data }) })
      .catch(e => { if (!controller.signal.aborted || controller.signal.reason === 'timeout') setLogs({ kind: 'error', error: toErr(e) }) })

    void Promise.allSettled([p1, p2, p3, p4]).finally(() => window.clearTimeout(timeout))
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [days, reload])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 3500)
    return () => window.clearTimeout(t)
  }, [toast])

  const confirmToggle = async () => {
    if (!pendingToggle) return
    const { feature, next } = pendingToggle
    setPendingToggle(null)
    setToggling(feature)
    try {
      const res = await toggleAiFeature(feature, next)
      setStatus({ kind: 'ready', data: res.config })
      setToast({ kind: 'success', text: res.message || `Đã ${next ? 'bật' : 'tắt'} tính năng AI (lưu in-memory).` })
    } catch (e) {
      setToast({ kind: 'error', text: e instanceof ApiError ? e.message : 'Không thể cập nhật trạng thái tính năng.' })
    } finally {
      setToggling(null)
    }
  }

  const isLoading = status.kind === 'loading' || stats.kind === 'loading'
  const st = status.kind === 'ready' ? status.data : null
  const us = stats.kind === 'ready' ? stats.data : null
  const cr = cost.kind === 'ready' ? cost.data : null

  const totalTokens = us ? us.totalInputTokens + us.totalOutputTokens : cr?.totalTokens ?? null
  const avgLatency = us?.averageLatencyMs ?? cr?.averageLatencyMs ?? null
  const successRate =
    us && us.totalRequests > 0
      ? (us.successCount / us.totalRequests) * 100
      : cr?.successRate ?? null

  const dailyCostEntries = Object.entries(
    us?.dailyCostBreakdown && typeof us.dailyCostBreakdown === 'object' && !Array.isArray(us.dailyCostBreakdown)
      ? us.dailyCostBreakdown
      : {}
  )
    .filter(([, val]) => typeof val === 'number' && Number.isFinite(val))
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-10)

  const maxDailyCost = Math.max(0.000001, ...dailyCostEntries.map(([, v]) => v))
  const featureRows = Array.isArray(cr?.usageByFeature) ? cr.usageByFeature : []
  const logRows = logs.kind === 'ready' && Array.isArray(logs.data) ? logs.data : []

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
          <div className="eyebrow">VẬN HÀNH AI</div>
          <h1>API &amp; Model AI</h1>
          <p>Theo dõi cấu hình model (chỉ đọc), bật/tắt tính năng, chi phí ước tính và nhật ký gọi AI.</p>
        </div>
        <div className="page-actions">
          <select className="um-select" aria-label="Khoảng thời gian AI" value={days} onChange={e => setDays(Number(e.target.value))}>
            <option value={7}>7 ngày gần nhất</option>
            <option value={30}>30 ngày gần nhất</option>
            <option value={90}>90 ngày gần nhất</option>
          </select>
          <button className="refresh-button" onClick={() => setReload(n => n + 1)} disabled={isLoading}>
            <RefreshCw size={16} className={isLoading ? 'spin' : ''} aria-hidden="true" />
            <span>Tải lại</span>
          </button>
        </div>
      </div>

      {us?.budgetWarning && (
        <div className="error-banner" role="alert">
          <ShieldAlert size={20} aria-hidden="true" />
          <div>
            <strong>Cảnh báo ngân sách AI</strong>
            <p>Chi phí ước tính đang tiệm cận hoặc vượt ngưỡng ngân sách ngày ({us.dailyBudgetUsd != null ? usd(us.dailyBudgetUsd) : 'đã cấu hình'}).</p>
          </div>
        </div>
      )}

      <section className="panel" style={{ marginBottom: 20 }}>
        <header className="panel-header">
          <div>
            <h2><Cpu size={18} aria-hidden="true" />Cấu hình Provider &amp; Model (Chỉ đọc)</h2>
            <p>Thiết lập từ môi trường máy chủ; không hỗ trợ sửa API key hoặc đổi model runtime.</p>
          </div>
          {st && (
            <span className={`um-badge ${st.isConfigured ? 'active' : 'suspended'}`}>
              {st.isConfigured ? 'Đã cấu hình' : 'Chưa cấu hình'}
            </span>
          )}
        </header>
        {status.kind === 'loading' ? (
          <div className="loading-lines"><i className="skeleton" /><i className="skeleton" /></div>
        ) : status.kind === 'error' ? (
          <div className="error-banner" role="alert">
            <CircleAlert size={18} />
            <div style={{ flex: 1 }}><strong>Không tải được cấu hình AI</strong><p>{status.error.message}</p></div>
            <button className="um-btn-secondary" onClick={() => setReload(n => n + 1)}>Thử lại</button>
          </div>
        ) : st && (
          <div className="kv-grid">
            <div className="kv-item"><span>Provider</span><strong>{st.providerName || '—'}</strong></div>
            <div className="kv-item"><span>Model chính</span><strong>{st.modelName || '—'}</strong></div>
            <div className="kv-item"><span>Reasoning model</span><strong>{st.reasoningModelName || '—'}</strong></div>
            <div className="kv-item"><span>Fallback model</span><strong>{st.fallbackModelName || '—'}</strong></div>
          </div>
        )}
      </section>

      <section className="metrics" aria-label="Chỉ số sử dụng AI" aria-busy={stats.kind === 'loading'}>
        {[
          { label: 'Tổng lượt gọi AI', value: us ? num(us.totalRequests) : cr ? num(cr.totalAiRequests) : null, icon: Bot, note: us ? `${num(us.errorCount)} lỗi · ${num(us.fallbackCount)} fallback` : 'Trong kỳ đã chọn' },
          { label: 'Tổng Tokens', value: totalTokens != null ? num(totalTokens) : null, icon: Zap, note: us ? `Input ${num(us.totalInputTokens)} · Output ${num(us.totalOutputTokens)}` : 'Prompt + Completion' },
          { label: 'Chi phí ước tính', value: us ? usd(us.estimatedTotalCostUsd) : cr ? usd(cr.estimatedCostUsd) : null, icon: DollarSign, note: 'Ước tính theo dữ liệu API ghi nhận' },
          { label: 'Độ trễ TB / Tỷ lệ đạt', value: avgLatency != null ? `${num(Math.round(avgLatency))} ms` : '—', icon: Activity, note: successRate != null && Number.isFinite(successRate) ? `Thành công ${successRate.toFixed(1)}%` : 'Chưa có tỷ lệ thành công' },
        ].map(card => (
          <div className="metric" key={card.label}>
            <div className="metric-label">{card.label}<card.icon size={19} aria-hidden="true" /></div>
            {stats.kind === 'loading' && cost.kind === 'loading' ? (
              <div className="metric-skeleton skeleton" />
            ) : (
              <div className={`metric-value ${card.value == null ? 'unknown' : ''}`}>{card.value ?? '—'}</div>
            )}
            <p>{card.note}</p>
          </div>
        ))}
      </section>

      <section className="panel" style={{ marginBottom: 20 }}>
        <header className="panel-header">
          <div>
            <h2><Sparkles size={18} aria-hidden="true" />Bật / tắt tính năng AI</h2>
            <p>Lưu trong bộ nhớ server (in-memory) — tự động khôi phục mặc định khi restart Backend.</p>
          </div>
        </header>
        {st ? (
          <div className="toggle-grid">
            {FEATURES.map(f => {
              const checked = st[f.prop]
              const busy = toggling === f.key
              return (
                <div className="toggle-card" key={f.key}>
                  <div>
                    <strong>{f.label}</strong>
                    <p>{f.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={f.label}
                    disabled={busy}
                    className={`um-switch ${checked ? 'on' : ''}`}
                    onClick={() => setPendingToggle({ feature: f.key, label: f.label, next: !checked })}
                  >
                    <span className="um-switch-thumb" />
                  </button>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="muted-note"><Info size={14} /> Đang chờ trạng thái từ API để hiển thị công tắc.</p>
        )}
      </section>

      <div className="dashboard-grid" style={{ marginBottom: 20 }}>
        <section className="panel analytics-panel">
          <header className="panel-header">
            <div>
              <h2><DollarSign size={18} aria-hidden="true" />Chi phí ước tính theo ngày</h2>
              <p>Số liệu ước tính theo log sử dụng được API ghi nhận</p>
            </div>
          </header>
          {stats.kind === 'loading' ? (
            <div className="chart-placeholder skeleton" />
          ) : stats.kind === 'error' ? (
            <div className="empty">
              <span className="empty-icon"><CircleAlert size={24} /></span>
              <h3>Chưa tải được chi phí theo ngày</h3>
              <p>{stats.error.message}</p>
            </div>
          ) : !dailyCostEntries.length ? (
            <div className="empty">
              <span className="empty-icon"><DollarSign size={24} /></span>
              <h3>Chưa có dữ liệu chi phí theo ngày</h3>
              <p>Dữ liệu sẽ hiển thị khi có lượt gọi AI trong kỳ.</p>
            </div>
          ) : (
            <div className="stat-bars">
              {dailyCostEntries.map(([dateKey, costVal]) => (
                <div className="stat-bar-row" key={dateKey}>
                  <div className="stat-bar-meta">
                    <span>{dateKey}</span>
                    <strong>{usd(costVal)}</strong>
                  </div>
                  <div className="stat-bar-track">
                    <div className="stat-bar-fill" style={{ width: `${(costVal / maxDailyCost) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel attention-panel">
          <header className="panel-header">
            <div>
              <h2><Bot size={18} aria-hidden="true" />Phân bổ theo tính năng</h2>
              <p>Lượt gọi và chi phí ước tính</p>
            </div>
          </header>
          {cost.kind === 'loading' ? (
            <div className="loading-lines"><i className="skeleton" /><i className="skeleton" /></div>
          ) : cost.kind === 'error' ? (
            <div className="empty">
              <span className="empty-icon"><CircleAlert size={24} /></span>
              <h3>Chưa tải được phân bổ tính năng</h3>
              <p>{cost.error.message}</p>
            </div>
          ) : !featureRows.length ? (
            <div className="empty">
              <span className="empty-icon"><Bot size={24} /></span>
              <h3>Chưa có dữ liệu theo tính năng</h3>
              <p>API chưa ghi nhận phân bổ sử dụng.</p>
            </div>
          ) : (
            <div className="stat-bars">
              {featureRows.map(item => (
                <div className="stat-bar-row" key={item.feature}>
                  <div className="stat-bar-meta">
                    <span>{item.feature}</span>
                    <strong>{num(item.requestCount)} lượt · {usd(item.costUsd)} ({item.sharePercentage.toFixed(1)}%)</strong>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="panel activity-panel">
        <header className="panel-header">
          <div>
            <h2><Activity size={18} aria-hidden="true" />Nhật ký gọi AI gần đây</h2>
            <p>Tối đa 50 bản ghi mới nhất; bấm vào dòng để xem chi tiết.</p>
          </div>
        </header>
        {logs.kind === 'loading' ? (
          <div className="loading-lines"><i className="skeleton" /><i className="skeleton" /><i className="skeleton" /></div>
        ) : logs.kind === 'error' ? (
          <div className="error-banner" role="alert">
            <CircleAlert size={18} />
            <div style={{ flex: 1 }}><strong>Chưa tải được AI logs</strong><p>{logs.error.message}</p></div>
            <button className="um-btn-secondary" onClick={() => setReload(n => n + 1)}>Thử lại</button>
          </div>
        ) : !logRows.length ? (
          <div className="empty">
            <span className="empty-icon"><Activity size={24} /></span>
            <h3>Chưa có nhật ký gọi AI</h3>
            <p>API chưa ghi nhận yêu cầu AI nào.</p>
          </div>
        ) : (
          <div className="um-table-wrap">
            <table className="um-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Tính năng</th>
                  <th>Provider / Model</th>
                  <th>Tokens</th>
                  <th>Chi phí (est.)</th>
                  <th>Độ trễ</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {logRows.map(row => (
                  <tr key={row.id} className="clickable" onClick={() => setSelectedLog(row)}>
                    <td>{fmtTime(row.createdAt)}</td>
                    <td><strong>{row.feature}</strong></td>
                    <td>{row.provider} / {row.model}</td>
                    <td>{num((row.inputTokens ?? 0) + (row.outputTokens ?? 0))}</td>
                    <td>{usd(row.estimatedCostUsd)}</td>
                    <td>{num(row.latencyMs)} ms</td>
                    <td>
                      <span className={`um-badge ${(row.status || '').toLowerCase() === 'success' ? 'active' : 'suspended'}`}>
                        {row.status || '—'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pendingToggle && (
        <div className="um-modal-backdrop" onClick={() => setPendingToggle(null)}>
          <div className="um-modal" role="dialog" aria-modal="true" aria-label="Xác nhận thay đổi tính năng AI" onClick={e => e.stopPropagation()}>
            <h3>{pendingToggle.next ? 'Bật' : 'Tắt'} tính năng {pendingToggle.label}?</h3>
            <p className="muted-note" style={{ marginBottom: 16 }}>
              Thay đổi này chỉ lưu trong bộ nhớ server (in-memory) và sẽ tự động khôi phục mặc định khi restart Backend.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="um-btn-secondary" onClick={() => setPendingToggle(null)}>Hủy</button>
              <button className="um-btn-primary" onClick={confirmToggle}>Xác nhận</button>
            </div>
          </div>
        </div>
      )}

      {selectedLog && (
        <div className="um-detail-backdrop" onClick={() => setSelectedLog(null)}>
          <aside className="um-detail" aria-label="Chi tiết AI log" onClick={e => e.stopPropagation()}>
            <header className="um-detail-head">
              <div>
                <span className="eyebrow">CHI TIẾT AI LOG</span>
                <h2>{selectedLog.feature}</h2>
              </div>
              <button className="icon-button" aria-label="Đóng" onClick={() => setSelectedLog(null)}><X size={18} /></button>
            </header>
            <div className="um-detail-body">
              <div className="kv-grid">
                <div className="kv-item"><span>Thời gian</span><strong>{fmtTime(selectedLog.createdAt)}</strong></div>
                <div className="kv-item"><span>Trạng thái</span><strong>{selectedLog.status || '—'}</strong></div>
                <div className="kv-item"><span>Provider</span><strong>{selectedLog.provider || '—'}</strong></div>
                <div className="kv-item"><span>Model</span><strong>{selectedLog.model || '—'}</strong></div>
                <div className="kv-item"><span>Input / Output</span><strong>{num(selectedLog.inputTokens)} / {num(selectedLog.outputTokens)}</strong></div>
                <div className="kv-item"><span>Chi phí ước tính</span><strong>{usd(selectedLog.estimatedCostUsd)}</strong></div>
                <div className="kv-item"><span>Độ trễ</span><strong>{num(selectedLog.latencyMs)} ms</strong></div>
                <div className="kv-item"><span>User ID</span><strong>{selectedLog.userId || '—'}</strong></div>
              </div>
              {selectedLog.errorMessage && (
                <div className="error-banner" style={{ marginTop: 16 }}>
                  <CircleAlert size={18} />
                  <div><strong>Thông báo lỗi</strong><p>{selectedLog.errorMessage}</p></div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
