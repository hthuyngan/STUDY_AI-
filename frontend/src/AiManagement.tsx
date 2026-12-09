import { useEffect, useRef, useState } from 'react'
import { Activity, Bot, CheckCircle2, CircleAlert, Cpu, DollarSign, Info, KeyRound, Plus, RefreshCw, Save, ShieldAlert, Sparkles, X, Zap } from 'lucide-react'
import {
  ApiError,
  getAiProviderModels,
  getAiProviders,
  getAiCost,
  getAiLogs,
  getAiStatus,
  getAiUsageStats,
  saveAiProvider,
  toggleAiFeature,
  type AiCostReport,
  type AiFeatureKey,
  type AiStatus,
  type AiUsageLogItem,
  type AiUsageStats,
  type AdminAiProvider,
  type AdminAiProviderHistory,
  type AdminAiProviderModel,
  type AdminAiProviders,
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

type ProviderResource = { kind: 'loading' } | { kind: 'error'; error: string } | { kind: 'ready'; data: AdminAiProviders }
type ProviderDraft = { id: string; name: string; provider: string; model: string; apiKey: string; enabled: boolean }
const providerKey = (name: string) => name.toLowerCase().includes('gemini') ? 'gemini' : name.toLowerCase().includes('openrouter') ? 'openrouter' : 'openai'
const historyLabel = (item: AdminAiProviderHistory) => ({
  configuration_saved: 'Đã lưu cấu hình', connection_verified: 'Đã xác minh API key', generation_verified: 'Đã xác minh sinh nội dung',
  provider_activated: 'Đã kích hoạt Provider', configuration_enabled: 'Đã bật cấu hình', configuration_disabled: 'Đã tắt cấu hình',
}[item.action] ?? item.action)
const modelCache = new Map<string, { expiresAt: number; models: AdminAiProviderModel[] }>()

export default function AiManagement() {
  const [tab, setTab] = useState<'provider'|'usage'>('provider')
  const [days, setDays] = useState<number>(30)
  const [reload, setReload] = useState(0)
  const usageLoaded = useRef(new Set<string>())
  const [status, setStatus] = useState<Resource<AiStatus>>({ kind: 'loading' })
  const [stats, setStats] = useState<Resource<AiUsageStats>>({ kind: 'loading' })
  const [cost, setCost] = useState<Resource<AiCostReport>>({ kind: 'loading' })
  const [logs, setLogs] = useState<Resource<AiUsageLogItem[]>>({ kind: 'loading' })
  const [toggling, setToggling] = useState<AiFeatureKey | null>(null)
  const [pendingToggle, setPendingToggle] = useState<{ feature: AiFeatureKey; label: string; next: boolean } | null>(null)
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)
  const [selectedLog, setSelectedLog] = useState<AiUsageLogItem | null>(null)
  const [providerState, setProviderState] = useState<ProviderResource>({ kind: 'loading' })
  const [providerDraft, setProviderDraft] = useState<ProviderDraft>({ id: '', name: '', provider: 'gemini', model: '', apiKey: '', enabled: false })
  const [providerModels, setProviderModels] = useState<AdminAiProviderModel[]>([])
  const [modelsLoading, setModelsLoading] = useState(false)
  const [providerSaving, setProviderSaving] = useState(false)
  const [modelSearch, setModelSearch] = useState('')
  const [modelsRefresh, setModelsRefresh] = useState(0)
  const [providerError, setProviderError] = useState('')
  const [providerToast, setProviderToast] = useState('')

  useEffect(() => {
    const usageKey = `${days}:${reload}`
    if (tab !== 'usage' || usageLoaded.current.has(usageKey)) return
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

    void Promise.allSettled([p1, p2, p3, p4]).finally(() => { window.clearTimeout(timeout); if (!controller.signal.aborted) usageLoaded.current.add(usageKey) })
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [tab, days, reload])

  useEffect(() => {
    const controller = new AbortController()
    setProviderState({ kind: 'loading' })
    getAiProviders(controller.signal)
      .then(data => {
        if (controller.signal.aborted) return
        setProviderState({ kind: 'ready', data })
        if (data.active) setProviderDraft(current => current.id ? current : {
          id: data.active!.id, name: data.active!.name, provider: providerKey(data.active!.provider),
          model: data.active!.model, apiKey: '', enabled: data.active!.enabled,
        })
      })
      .catch(error => { if (!controller.signal.aborted) setProviderState({ kind: 'error', error: error instanceof ApiError ? error.message : 'Không tải được cấu hình Provider.' }) })
    return () => controller.abort()
  }, [reload])

  const hasSavedProvider = providerState.kind === 'ready' && providerState.data.providers.some(x => x.id === providerDraft.id)
  useEffect(() => {
    const savedWithoutNewKey = !providerDraft.apiKey.trim() && providerState.kind === 'ready' && providerState.data.providers.some(x => x.id === providerDraft.id)
    if (!providerDraft.apiKey.trim() && (!savedWithoutNewKey || modelsRefresh === 0)) { setProviderModels([]); setModelsLoading(false); return }
    const controller = new AbortController()
    let fingerprint = ''
    const timer = window.setTimeout(() => {
      void crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${providerDraft.provider}\0${providerDraft.apiKey.trim()}`)).then(async digest => {
        if (controller.signal.aborted) return
        fingerprint = `${providerDraft.provider}:${Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('')}`
        const cached = modelCache.get(fingerprint)
        if (cached && cached.expiresAt > Date.now()) { setProviderModels(cached.models); setModelsLoading(false); return }
        if (cached) modelCache.delete(fingerprint)
        setModelsLoading(true)
        try {
          const models = await getAiProviderModels(providerDraft.id || crypto.randomUUID(), providerDraft.provider, providerDraft.apiKey.trim(), controller.signal)
          if (modelCache.size >= 32) modelCache.delete(modelCache.keys().next().value!)
          modelCache.set(fingerprint, { expiresAt: Date.now() + 10 * 60 * 1000, models })
          if (!controller.signal.aborted) setProviderModels(models)
        }
        catch (error) { if (!controller.signal.aborted) { setProviderModels([]); setProviderError(error instanceof ApiError ? error.message : 'Không tải được danh sách model.') } }
        finally { if (!controller.signal.aborted) setModelsLoading(false) }
      }).catch(() => { if (!controller.signal.aborted) setProviderError('Trình duyệt không thể xác thực cache model.') })
    }, providerDraft.apiKey.trim() ? 450 : 0)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [providerDraft.apiKey, providerDraft.provider, providerDraft.id, modelsRefresh, providerState])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 3500)
    return () => window.clearTimeout(t)
  }, [toast])

  useEffect(() => {
    if (!providerToast) return
    const timeout = window.setTimeout(() => setProviderToast(''), 4000)
    return () => window.clearTimeout(timeout)
  }, [providerToast])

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

  const beginNewProvider = () => {
    setProviderDraft({ id: crypto.randomUUID(), name: '', provider: 'gemini', model: '', apiKey: '', enabled: true })
    setProviderModels([])
    setProviderError('')
  }

  const selectProvider = (item: AdminAiProvider) => {
    setProviderDraft({ id: item.id, name: item.name, provider: providerKey(item.provider), model: item.model, apiKey: '', enabled: item.enabled })
    setProviderError('')
  }

  const saveProviderDraft = async () => {
    setProviderSaving(true); setProviderError('')
    try {
      const version = providerState.kind === 'ready' ? providerState.data.configurationVersion : 'initial'
      const saved = await saveAiProvider(providerDraft.id, { name: providerDraft.name.trim() || `${providerDraft.provider} · ${providerDraft.model}`, provider: providerDraft.provider,
        model: providerDraft.model, apiKey: providerDraft.apiKey || undefined, enabled: true, version })
      setProviderDraft(draft => ({ ...draft, id: saved.id, apiKey: '' }))
      const next = await getAiProviders(AbortSignal.timeout(12000))
      setProviderState({ kind: 'ready', data: next })
      setProviderToast('Đã lưu cấu hình; API key không được trả về trình duyệt.')
    } catch (error) { setProviderError(error instanceof ApiError ? error.message : 'Không thể lưu cấu hình Provider.') }
    finally { setProviderSaving(false) }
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
  const filteredProviderModels = providerModels.filter(model => `${model.id} ${model.displayName}`.toLowerCase().includes(modelSearch.toLowerCase()))

  return (
    <div className="admin-page">
      {toast && (
        <div className={`um-toast ${toast.kind}`} role="status">
          {toast.kind === 'success' ? <CheckCircle2 size={16} /> : <CircleAlert size={16} />}
          <span>{toast.text}</span>
        </div>
      )}
      {providerToast && <div className="um-toast success" role="status"><CheckCircle2 size={16} /><span>{providerToast}</span></div>}

      <div className="page-heading">
        <div>
          <div className="eyebrow">VẬN HÀNH AI</div>
          <h1>API &amp; Model AI</h1>
          <p>Quản lý Provider runtime, xác minh khả năng sinh nội dung và theo dõi hoạt động AI.</p>
        </div>
        {tab === 'usage' && <div className="page-actions">
          <select className="um-select" aria-label="Khoảng thời gian AI" value={days} onChange={e => setDays(Number(e.target.value))}>
            <option value={7}>7 ngày gần nhất</option>
            <option value={30}>30 ngày gần nhất</option>
            <option value={90}>90 ngày gần nhất</option>
          </select>
          <button className="refresh-button" onClick={() => setReload(n => n + 1)} disabled={isLoading}>
            <RefreshCw size={16} className={isLoading ? 'spin' : ''} aria-hidden="true" />
            <span>Tải lại</span>
          </button>
        </div>}
      </div>

      <nav className="admin-tabs" aria-label="Quản trị AI"><button className={tab==='provider'?'active':''} aria-current={tab==='provider'?'page':undefined} onClick={()=>setTab('provider')}>Provider &amp; model</button><button className={tab==='usage'?'active':''} aria-current={tab==='usage'?'page':undefined} onClick={()=>setTab('usage')}>Sử dụng &amp; nhật ký</button></nav>

      {us?.budgetWarning && (
        <div className="error-banner" role="alert">
          <ShieldAlert size={20} aria-hidden="true" />
          <div>
            <strong>Cảnh báo ngân sách AI</strong>
            <p>Chi phí ước tính đang tiệm cận hoặc vượt ngưỡng ngân sách ngày ({us.dailyBudgetUsd != null ? usd(us.dailyBudgetUsd) : 'đã cấu hình'}).</p>
          </div>
        </div>
      )}

      {tab === 'provider' && <><section className="panel ai-provider-panel" style={{ marginBottom: 20 }}>
        <header className="panel-header">
          <div>
            <h2><Cpu size={18} aria-hidden="true" />Nhà cung cấp AI</h2>
            <p>Cấu hình mới áp dụng cho request tiếp theo sau khi kiểm tra sinh nội dung và kích hoạt.</p>
          </div>
          <span className={`um-badge ${providerState.kind === 'ready' && providerState.data.active ? 'active' : 'suspended'}`}>{providerState.kind === 'ready' && providerState.data.active ? 'Đã cấu hình' : 'Chưa cấu hình'}</span>
        </header>
        {providerState.kind === 'loading' ? <div className="loading-lines"><i className="skeleton" /><i className="skeleton" /></div> : null}
        {providerState.kind === 'error' && <div className="error-banner" role="alert"><CircleAlert size={18} /><div style={{ flex: 1 }}><strong>Không tải được cấu hình AI</strong><p>{providerState.error}</p></div><button className="um-btn-secondary" onClick={() => setReload(n => n + 1)}>Thử lại</button></div>}
        {providerState.kind === 'ready' && <>
          <div className="ai-provider-layout">
            <div className="ai-provider-list">
              <div className="ai-provider-list-head"><strong>Cấu hình đã lưu</strong><button className="um-btn-secondary" type="button" onClick={beginNewProvider}><Plus size={15} />Thêm provider</button></div>
              {!providerState.data.providers.length ? <div className="ai-provider-empty">Chưa có cấu hình Provider. Thêm cấu hình để bắt đầu.</div> : providerState.data.providers.map(item => (
                <div className={`ai-provider-row ${providerDraft.id === item.id ? 'selected' : ''}`} key={item.id}>
                  <button type="button" className="ai-provider-select" onClick={() => selectProvider(item)}>
                    <strong>{item.name}</strong><span>{item.provider} · {item.model || 'Chưa chọn model'}</span>
                    <small>{item.isActive ? 'Đang hoạt động' : 'Đã lưu'}{item.hasApiKey ? ' · API key đã mã hóa' : ''}</small>
                  </button>
                </div>
              ))}
              <div className="ai-provider-active">
                <span>Runtime hiện tại</span>
                <strong>{providerState.data.active ? `${providerState.data.active.name} · ${providerState.data.active.model || 'chưa có model'}` : 'Chưa kích hoạt Provider'}</strong>
                <small>{providerState.data.active ? 'Tự áp dụng cho request AI tiếp theo' : 'Chưa có cấu hình hoạt động'}</small>
              </div>
            </div>
            <div className="ai-provider-editor">
              <h3>{providerDraft.id && providerState.data.providers.some(x => x.id === providerDraft.id) ? 'Chỉnh sửa cấu hình' : 'Cấu hình provider'}</h3>
              <label className="ai-field">Tên cấu hình <span>(không bắt buộc)</span><input value={providerDraft.name} maxLength={80} onChange={e => setProviderDraft({ ...providerDraft, name: e.target.value })} placeholder={`Tự đặt: ${providerDraft.provider} · ${providerDraft.model || 'model'}`} /></label>
              <label className="ai-field">Provider<select value={providerDraft.provider} onChange={e => { setProviderDraft({ ...providerDraft, provider: e.target.value, model: '' }); setProviderModels([]) }}>
                <option value="gemini">Google Gemini</option><option value="openai">OpenAI</option><option value="openrouter">OpenRouter</option>
              </select></label>
              <label className="ai-field">API key<input type="password" autoComplete="new-password" value={providerDraft.apiKey} onChange={e => setProviderDraft({ ...providerDraft, apiKey: e.target.value })} placeholder={providerDraft.id && providerState.data.providers.some(x => x.id === providerDraft.id) ? 'Để trống để giữ key đã mã hóa' : 'Nhập API key'} /></label>
              <label className="ai-field">Tìm model<input type="search" value={modelSearch} onChange={e => setModelSearch(e.target.value)} placeholder="Tìm trong danh sách model đã tải" /></label>
              <button type="button" className="um-btn-secondary" onClick={() => setModelsRefresh(value => value + 1)} disabled={modelsLoading || (!providerDraft.apiKey && !hasSavedProvider)}><RefreshCw size={14} className={modelsLoading ? 'spin' : ''} />{modelsLoading ? 'Đang tải model…' : 'Tải danh sách model'}</button>
              <label className="ai-field">Model<select value={providerDraft.model} onChange={e => setProviderDraft({ ...providerDraft, model: e.target.value })} disabled={!providerModels.length && !providerDraft.model}>
                {!providerModels.length && providerDraft.model && <option value={providerDraft.model}>{providerDraft.model} · model đang lưu</option>}
                <option value="">{modelsLoading ? 'Đang tải model…' : providerModels.length ? 'Chọn model từ Provider' : providerDraft.apiKey ? 'Đang tìm model…' : 'Nhập API key để tải model'}</option>
                {filteredProviderModels.map(model => <option key={model.id} value={model.id}>{model.displayName}</option>)}
              </select></label>
              <div className="ai-key-note"><KeyRound size={15} /><span>Key được mã hóa trước khi lưu. API không trả key gốc và không đưa key vào lịch sử.</span></div>
              {providerError && <div className="error-banner ai-provider-message" role="alert"><CircleAlert size={17} /><span>{providerError}</span></div>}
              <div className="ai-provider-actions">
                <button className="um-btn-primary" type="button" onClick={() => void saveProviderDraft()} disabled={providerSaving || !providerDraft.model || modelsLoading}><Save size={15} />{providerSaving ? 'Đang lưu…' : 'Lưu cấu hình'}</button>
              </div>
              <p className="ai-provider-footnote">Sau khi lưu thành công, cấu hình được áp dụng tự động cho các request AI mới. API key được mã hóa khi lưu và không trả về trình duyệt.</p>
            </div>
          </div>
          <div className="ai-history">
            <div className="ai-history-heading"><strong>Lịch sử thay đổi</strong><span>{providerState.data.history.length} hoạt động gần nhất</span></div>
            {!providerState.data.history.length ? <p className="ai-provider-empty">Chưa có lịch sử cấu hình.</p> : providerState.data.history.slice(0, 12).map(item => <div className="ai-history-row" key={item.id}><span>{historyLabel(item)} <small>{item.providerName} · {item.model || 'chưa chọn model'} · {item.actor}</small>{item.note && <small>{item.note}</small>}</span><time>{fmtTime(item.createdAt)}</time></div>)}
          </div>
        </>}
      </section></>}

      {tab === 'usage' && <>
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
      </>}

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
