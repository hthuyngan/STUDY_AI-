import { useEffect, useState } from 'react'
import { Activity, BarChart3, BookOpen, CheckCircle2, CircleAlert, GraduationCap, LifeBuoy, Mail, RefreshCw, TrendingUp, Users } from 'lucide-react'
import { ApiError, getAiUsageStats, getAnalytics, getReports, getSupportStats, type Analytics, type LearningReportsResponse, type Range, type SupportStats } from './api'

type Resource<T> = { kind: 'loading' } | { kind: 'error'; error: ApiError } | { kind: 'ready'; data: T }
type FeaturePeriods = { day: Record<string, number>; week: Record<string, number>; month: Record<string, number> }

const num = (v: number | null | undefined) =>
  typeof v === 'number' && Number.isFinite(v) ? new Intl.NumberFormat('vi-VN').format(v) : '—'

const pct = (v: number | null | undefined) =>
  typeof v === 'number' && Number.isFinite(v)
    ? `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(v)}%`
    : '—'

const fmtDateLabel = (v: string) => {
  if (/^\d{2}\/\d{2}$/.test(v)) return v
  const parsed = Date.parse(v)
  return Number.isFinite(parsed)
    ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(new Date(parsed))
    : v || '—'
}

const RANGE_LABELS: Record<Range, string> = {
  '7d': '7 ngày gần nhất',
  '30d': '30 ngày gần nhất',
  '90d': '90 ngày gần nhất',
}

export default function StatisticsManagement() {
  const [range, setRange] = useState<Range>('30d')
  const [reload, setReload] = useState(0)
  const [reports, setReports] = useState<Resource<LearningReportsResponse>>({ kind: 'loading' })
  const [analytics, setAnalytics] = useState<Resource<Analytics>>({ kind: 'loading' })
  const [supportStats, setSupportStats] = useState<Resource<SupportStats>>({ kind: 'loading' })
  const [featurePeriods, setFeaturePeriods] = useState<Resource<FeaturePeriods>>({ kind: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort('timeout'), 10000)
    setReports({ kind: 'loading' })
    setAnalytics({ kind: 'loading' })
    setFeaturePeriods({ kind: 'loading' })
    const toErr = (e: unknown) =>
      e instanceof ApiError ? e : new ApiError(0, 'Kết nối quá thời gian chờ. Vui lòng thử lại.')

    const r1 = getReports(range, '', '', controller.signal)
      .then(data => { if (!controller.signal.aborted) setReports({ kind: 'ready', data }) })
      .catch(e => { if (!controller.signal.aborted || controller.signal.reason === 'timeout') setReports({ kind: 'error', error: toErr(e) }) })

    const r2 = getAnalytics(range, controller.signal)
      .then(data => { if (!controller.signal.aborted) setAnalytics({ kind: 'ready', data }) })
      .catch(e => { if (!controller.signal.aborted || controller.signal.reason === 'timeout') setAnalytics({ kind: 'error', error: toErr(e) }) })

    const now = new Date()
    const utcDayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString()
    const fromDaysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString()
    const rUsage = Promise.all([
      getAiUsageStats(utcDayStart, now.toISOString(), controller.signal),
      getAiUsageStats(fromDaysAgo(7), now.toISOString(), controller.signal),
      getAiUsageStats(fromDaysAgo(30), now.toISOString(), controller.signal),
    ]).then(([day, week, month]) => {
      if (!controller.signal.aborted) setFeaturePeriods({ kind: 'ready', data: { day: day.featureBreakdown, week: week.featureBreakdown, month: month.featureBreakdown } })
    }).catch(e => {
      if (!controller.signal.aborted || controller.signal.reason === 'timeout') setFeaturePeriods({ kind: 'error', error: toErr(e) })
    })

    const r3 = getSupportStats(controller.signal)
      .then(data => { if (!controller.signal.aborted) setSupportStats({ kind: 'ready', data }) })
      .catch(e => { if (!controller.signal.aborted || controller.signal.reason === 'timeout') setSupportStats({ kind: 'error', error: toErr(e) }) })

    void Promise.allSettled([r1, r2, r3, rUsage]).finally(() => window.clearTimeout(timeout))
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [range, reload])

  const data = reports.kind === 'ready' ? reports.data : null
  const anData = analytics.kind === 'ready' ? analytics.data : null
  const isLoading = reports.kind === 'loading' || analytics.kind === 'loading'

  const rawTrends = anData?.trends?.length ? anData.trends : data?.activityTrend ?? []
  const trendPoints = rawTrends.map(p => {
    const learningCount =
      (p.completedLessons ?? 0) + (p.practiceSessions ?? 0) + (p.assessmentAttempts ?? 0)
    return { date: p.date, value: Number.isFinite(learningCount) ? learningCount : 0 }
  })

  const maxTrend = Math.max(1, ...trendPoints.map(p => p.value))
  const subjects = data?.subjectProgress ?? []
  const featureLabels: Record<string, string> = { tutor: 'Trợ lý AI', hints: 'Gợi ý học tập', error_analysis: 'Phân tích lỗi', learning_path: 'Lộ trình học tập' }
  const featureKeys = featurePeriods.kind === 'ready'
    ? [...new Set([...Object.keys(featurePeriods.data.day), ...Object.keys(featurePeriods.data.week), ...Object.keys(featurePeriods.data.month)])].sort((a, b) => ((featurePeriods.data.month[b] ?? 0) - (featurePeriods.data.month[a] ?? 0)))
    : []

  return (
    <div className="admin-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">TỔNG QUAN HỆ THỐNG</div>
          <h1>Thống kê</h1>
          <p>Theo dõi tiến độ học tập, mức sử dụng các chức năng và kết quả theo môn học.</p>
        </div>
        <div className="page-actions">
          <select
            className="um-select"
            aria-label="Khoảng thời gian thống kê"
            value={range}
            onChange={e => setRange(e.target.value as Range)}
          >
            {(Object.entries(RANGE_LABELS) as [Range, string][]).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
          <button className="refresh-button" onClick={() => setReload(n => n + 1)} disabled={isLoading}>
            <RefreshCw size={16} className={isLoading ? 'spin' : ''} aria-hidden="true" />
            <span>Tải lại</span>
          </button>
        </div>
      </div>

      {reports.kind === 'error' && (
        <div className="error-banner" role="alert">
          <CircleAlert size={20} aria-hidden="true" />
          <div style={{ flex: 1 }}>
            <strong>Chưa tải được dữ liệu thống kê</strong>
            <p>{reports.error.message}</p>
          </div>
          <button className="um-btn-secondary" onClick={() => setReload(n => n + 1)}>Thử lại</button>
        </div>
      )}

      <section className="metrics" aria-label="Chỉ số học tập" aria-busy={reports.kind === 'loading'}>
        {[
          { label: 'Tổng người học', value: data ? num(data.totalLearners) : null, icon: Users, note: 'Tài khoản học sinh trên hệ thống' },
          { label: 'Đang hoạt động', value: data ? num(data.activeLearners) : null, icon: Activity, note: `Trong ${RANGE_LABELS[range].toLowerCase()}` },
          { label: 'Bài học hoàn tất', value: data ? num(data.completedLessons) : null, icon: BookOpen, note: data ? `Tỷ lệ hoàn thành ${pct(data.completionRatePercent)}` : 'Tổng lượt hoàn thành' },
          { label: 'Điểm đánh giá TB', value: data && Number.isFinite(data.averageAssessmentScore) ? new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(data.averageAssessmentScore) : null, icon: GraduationCap, note: 'Điểm trung bình các bài kiểm tra' },
        ].map(card => (
          <div className="metric" key={card.label}>
            <div className="metric-label">{card.label}<card.icon size={19} aria-hidden="true" /></div>
            {reports.kind === 'loading' ? (
              <div className="metric-skeleton skeleton" />
            ) : (
              <div className={`metric-value ${card.value == null ? 'unknown' : ''}`}>
                {card.value ?? <span aria-label="Chưa có dữ liệu">—</span>}
              </div>
            )}
            <p>{card.note}</p>
          </div>
        ))}
      </section>

      <section className="metrics" aria-label="Thống kê hỗ trợ" style={{ marginTop: 16 }}>
        {[
          { label: 'Tổng yêu cầu hỗ trợ', value: supportStats.kind === 'ready' ? num(supportStats.data.total) : null, icon: LifeBuoy, note: 'Toàn bộ yêu cầu từ người dùng' },
          { label: 'Chưa phản hồi', value: supportStats.kind === 'ready' ? num(supportStats.data.openCount) : null, icon: CircleAlert, note: 'Đang chờ Admin phản hồi' },
          { label: 'Đã phản hồi', value: supportStats.kind === 'ready' ? num(supportStats.data.repliedCount) : null, icon: Mail, note: 'Đã gửi email phản hồi' },
        ].map(card => (
          <div className="metric" key={card.label}>
            <div className="metric-label">{card.label}<card.icon size={19} aria-hidden="true" /></div>
            {supportStats.kind === 'loading' ? (
              <div className="metric-skeleton skeleton" />
            ) : (
              <div className={`metric-value ${card.value == null ? 'unknown' : ''}`}>
                {card.value ?? <span aria-label="Chưa có dữ liệu">—</span>}
              </div>
            )}
            <p>{card.note}</p>
          </div>
        ))}
      </section>

      <div className="dashboard-grid statistics-usage-grid">
        <section className="panel analytics-panel">
          <header className="panel-header">
            <div>
              <h2><TrendingUp size={18} aria-hidden="true" />Hoạt động học tập theo ngày</h2>
              <p>Tổng hợp bài học hoàn tất, luyện tập và kiểm tra</p>
            </div>
          </header>
          {isLoading ? (
            <div className="chart-placeholder skeleton" aria-label="Đang tải biểu đồ" />
          ) : analytics.kind === 'error' && reports.kind === 'error' ? (
            <div className="empty">
              <span className="empty-icon"><CircleAlert size={24} aria-hidden="true" /></span>
              <h3>Chưa tải được biểu đồ</h3>
              <p>{analytics.error.message}</p>
            </div>
          ) : !trendPoints.length ? (
            <div className="empty">
              <span className="empty-icon"><Activity size={24} aria-hidden="true" /></span>
              <h3>Chưa có dữ liệu theo ngày</h3>
              <p>Biểu đồ sẽ hiển thị khi có hoạt động học tập được ghi nhận trong kỳ.</p>
            </div>
          ) : (
            <div className="chart">
              <div className="chart-scale">
                {[maxTrend, maxTrend * 0.75, maxTrend * 0.5, maxTrend * 0.25, 0].map((n, i) => (
                  <span key={i}>{num(Math.round(n))}</span>
                ))}
              </div>
              <div className="plot">
                <div className="grid-lines">{[0, 1, 2, 3, 4].map(n => <i key={n} />)}</div>
                <div className="bars" style={{ minWidth: trendPoints.length > 14 ? trendPoints.length * 38 : undefined }}>
                  {trendPoints.map(p => (
                    <div className="bar-column" key={p.date}>
                      <span className="bar-value">{num(p.value)}</span>
                      <div
                        className="bar"
                        style={{ height: `${(p.value / maxTrend) * 100}%` }}
                        title={`${fmtDateLabel(p.date)}: ${num(p.value)} hoạt động`}
                      />
                      <span className="bar-date">{fmtDateLabel(p.date)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>



        <section className="panel feature-usage-panel">
          <header className="panel-header">
            <div>
              <h2><BarChart3 size={18} aria-hidden="true" />Mức sử dụng API theo chức năng</h2>
              <p>Số lượt gọi AI được ghi nhận trong hôm nay, 7 ngày và 30 ngày gần nhất (UTC).</p>
            </div>
          </header>
          {featurePeriods.kind === 'loading' ? (
            <div className="loading-lines" aria-label="Đang tải mức sử dụng API"><i className="skeleton" /><i className="skeleton" /><i className="skeleton" /></div>
          ) : featurePeriods.kind === 'error' ? (
            <div className="empty" role="alert">
              <span className="empty-icon"><CircleAlert size={24} aria-hidden="true" /></span>
              <h3>Chưa tải được mức sử dụng API</h3>
              <p>{featurePeriods.error.message}</p>
            </div>
          ) : !featureKeys.length ? (
            <div className="empty">
              <span className="empty-icon"><BarChart3 size={24} aria-hidden="true" /></span>
              <h3>Chưa có lượt sử dụng</h3>
              <p>Các chức năng sẽ xuất hiện khi API ghi nhận lượt gọi.</p>
            </div>
          ) : (
            <div className="feature-usage-table-wrap">
              <table className="feature-usage-table">
                <thead><tr><th>Chức năng</th><th>Hôm nay</th><th>7 ngày</th><th>30 ngày</th></tr></thead>
                <tbody>{featureKeys.map(key => (
                  <tr key={key}>
                    <th scope="row">{featureLabels[key] ?? key.replace(/[_-]+/g, ' ')}</th>
                    <td>{num(featurePeriods.data.day[key] ?? 0)}</td>
                    <td>{num(featurePeriods.data.week[key] ?? 0)}</td>
                    <td>{num(featurePeriods.data.month[key] ?? 0)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>


      </div>

      <section className="panel activity-panel">
        <header className="panel-header">
          <div>
            <h2><CheckCircle2 size={18} aria-hidden="true" />Tiến độ học tập theo môn</h2>
            <p>Số lượng người học và tiến độ trung bình từng môn</p>
          </div>
        </header>
        {reports.kind === 'loading' ? (
          <div className="loading-lines"><i className="skeleton" /><i className="skeleton" /><i className="skeleton" /></div>
        ) : reports.kind === 'error' ? (
          <div className="empty">
            <span className="empty-icon"><CircleAlert size={24} aria-hidden="true" /></span>
            <h3>Không tải được dữ liệu môn học</h3>
            <p>{reports.error.message}</p>
          </div>
        ) : !subjects.length ? (
          <div className="empty">
            <span className="empty-icon"><BookOpen size={24} aria-hidden="true" /></span>
            <h3>Chưa có báo cáo theo môn</h3>
            <p>API chưa ghi nhận dữ liệu tiến độ theo môn học.</p>
          </div>
        ) : (
          <div className="um-table-wrap">
            <table className="um-table">
              <thead>
                <tr>
                  <th>Môn học</th>
                  <th>Số người học</th>
                  <th>Tiến độ</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((sub, idx) => (
                  <tr key={`${sub.subject || 'subject'}-${idx}`}>
                    <td><strong>{sub.subject || '—'}</strong></td>
                    <td>{num(sub.learnersCount)}</td>
                    <td>
                      <div className="inline-progress">
                        <div className="stat-bar-track" style={{ width: 96 }}>
                          <div
                            className="stat-bar-fill"
                            style={{ width: `${Math.min(100, Math.max(0, Number.isFinite(sub.progress) ? sub.progress : 0))}%` }}
                          />
                        </div>
                        <span>{pct(sub.progress)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>


    </div>
  )
}
