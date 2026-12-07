import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Search, X } from 'lucide-react'
import { ApiError, getAdminUserWallet, listAdminWallets, type AdminGlobalWalletItem, type AdminGlobalWalletsResponse, type AdminWalletData } from './api'

const money = (value: number) => `${new Intl.NumberFormat('vi-VN').format(value)} ₫`
const date = (value?: string | null) => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const statuses: Record<string, string> = { active: 'Đang hoạt động', suspended: 'Tạm khóa', disabled: 'Đã vô hiệu hóa' }

export default function AdminWalletsPanel() {
  const [data, setData] = useState<AdminGlobalWalletsResponse | null>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState<'balance:desc' | 'balance:asc' | 'updatedAt:desc' | 'updatedAt:asc'>('balance:desc')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<AdminGlobalWalletItem | null>(null)
  const [detail, setDetail] = useState<AdminWalletData | null>(null)
  const [detailUserId, setDetailUserId] = useState('')
  const [ledgerPage, setLedgerPage] = useState(1)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [detailReload, setDetailReload] = useState(0)

  const load = useCallback(async () => {
    setLoading(true); setError(''); setData(null)
    const [sortBy, sortOrder] = sort.split(':') as ['balance' | 'updatedAt', 'asc' | 'desc']
    try {
      setData(await listAdminWallets({ search: search.trim(), status, page, pageSize: 20, sortBy, sortOrder }, AbortSignal.timeout(12000)))
    } catch (reason) { setError(reason instanceof ApiError ? reason.message : reason instanceof Error ? reason.message : 'Không thể tải danh sách ví.') }
    finally { setLoading(false) }
  }, [search, status, page, sort])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), search ? 250 : 0)
    return () => window.clearTimeout(timer)
  }, [load, search])

  useEffect(() => {
    if (!selected) return
    let active = true
    setDetailLoading(true); setDetailError('')
    void getAdminUserWallet(selected.userId, ledgerPage, 10, AbortSignal.timeout(12000)).then(result => {
      if (active) { setDetail(result); setDetailUserId(selected.userId) }
    }).catch(reason => {
      if (active) setDetailError(reason instanceof ApiError ? reason.message : reason instanceof Error ? reason.message : 'Không thể tải chi tiết ví.')
    }).finally(() => { if (active) setDetailLoading(false) })
    return () => { active = false }
  }, [selected, ledgerPage, detailReload])

  const choose = (wallet: AdminGlobalWalletItem) => { setSelected(wallet); setDetail(null); setLedgerPage(1) }
  const closeDetail = () => { setSelected(null); setDetail(null); setDetailUserId(''); setDetailError('') }
  const maxLedgerPage = detail ? Math.max(1, Math.ceil(detail.transactions.totalCount / detail.transactions.pageSize)) : 1

  return <section className="panel" aria-labelledby="wallets-title">
    <header className="panel-header"><div><h2 id="wallets-title">Ví người dùng</h2><p>Tra cứu số dư và sổ giao dịch theo dữ liệu tài khoản. Màn hình này chỉ đọc, không tạo ví hay sửa số dư.</p></div><button type="button" className="um-btn-secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={15}/> Làm mới</button></header>
    <div className="um-toolbar">
      <label className="um-search"><Search size={16}/><input aria-label="Tìm ví theo người dùng" placeholder="Mã người dùng, email hoặc tên…" value={search} onChange={event => { setSearch(event.target.value); setPage(1) }}/></label>
      <label>Trạng thái tài khoản<select className="cm-select" value={status} onChange={event => { setStatus(event.target.value); setPage(1) }}><option value="">Tất cả trạng thái</option>{Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>Sắp xếp<select className="cm-select" value={sort} onChange={event => { setSort(event.target.value as typeof sort); setPage(1) }}><option value="balance:desc">Số dư: cao trước</option><option value="balance:asc">Số dư: thấp trước</option><option value="updatedAt:desc">Cập nhật: mới trước</option><option value="updatedAt:asc">Cập nhật: cũ trước</option></select></label>
    </div>
    {error && <div className="error-banner" role="alert">{error} <button type="button" className="um-btn-secondary" onClick={() => void load()}>Thử lại</button></div>}
    <div className="um-table-wrap"><table className="um-table"><thead><tr><th>NGƯỜI DÙNG</th><th>VAI TRÒ</th><th>TRẠNG THÁI</th><th>SỐ DƯ</th><th>CẬP NHẬT</th><th/></tr></thead><tbody>
      {loading && !data && <tr><td colSpan={6} className="um-empty" role="status">Đang tải danh sách ví…</td></tr>}
      {!loading && !error && data?.items.length === 0 && <tr><td colSpan={6} className="um-empty"><strong>Không có ví phù hợp</strong><span>Thử đổi từ khóa hoặc bộ lọc.</span></td></tr>}
      {data?.items.map(wallet => <tr key={wallet.walletId}><td><strong>{wallet.user.displayName || 'Chưa đặt tên'}</strong><small>{wallet.user.email || wallet.userId} · {wallet.userId}</small></td><td>{wallet.user.role}</td><td><span className={`um-status ${wallet.user.status}`}>{statuses[wallet.user.status] || wallet.user.status}</span></td><td><strong>{money(wallet.balanceVnd)}</strong></td><td>{date(wallet.updatedAt)}</td><td><button type="button" className="um-btn-secondary" onClick={() => choose(wallet)}>Xem ví</button></td></tr>)}
    </tbody></table></div>
    {data && <footer className="um-paging"><span>{new Intl.NumberFormat('vi-VN').format(data.total)} ví · trang {data.page}/{Math.max(Number.isFinite(data.totalPages) ? data.totalPages : 0, 1)}</span><div><button type="button" className="um-btn-secondary" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)}>Trước</button><button type="button" className="um-btn-secondary" disabled={page >= (Number.isFinite(data.totalPages) ? Math.max(data.totalPages, 1) : 1) || loading} onClick={() => setPage(value => value + 1)}>Tiếp</button></div></footer>}
    {selected && <section className="um-section finance-wallet-detail" aria-labelledby="wallet-detail-title"><header className="panel-header"><div><span className="eyebrow">CHI TIẾT VÍ</span><h3 id="wallet-detail-title">{selected.user.displayName || selected.userId}</h3><p>{selected.user.email || selected.userId} · {selected.userId}</p></div><button type="button" className="um-icon" aria-label="Đóng chi tiết ví" onClick={closeDetail}><X size={17}/></button></header>
      {detailError && <p className="error-banner" role="alert">{detailError} <button type="button" onClick={() => setDetailReload(value => value + 1)}>Thử lại</button></p>}
      {detailLoading && !detail && <p role="status">Đang tải sổ giao dịch…</p>}
      {detail && detailUserId === selected.userId && <><div className="um-wallet-balance"><span>Số dư hiện tại</span><strong>{money(detail.balanceVnd)}</strong></div><p className="um-muted">Đã nạp {money(detail.totalDepositedVnd)} · Đã sử dụng {money(detail.totalSpentVnd)} · Cập nhật {date(detail.updatedAt)}</p><h4>Lịch sử giao dịch · {new Intl.NumberFormat('vi-VN').format(detail.transactions.totalCount)}</h4>
        {detail.transactions.items.length ? <div className="um-ledger">{detail.transactions.items.map(item => <article key={item.id}><div><strong>{item.description || item.type}</strong><small>{date(item.createdAt)} · {item.reference || 'Không có mã tham chiếu'}</small></div><strong>{money(item.amountVnd)}<small>Số dư sau giao dịch: {money(item.balanceAfterVnd)}</small></strong></article>)}</div> : <p className="um-muted">Ví này chưa có giao dịch.</p>}
        <div className="um-paging"><span>Trang {detail.transactions.page}/{maxLedgerPage}</span><button type="button" className="um-btn-secondary" disabled={ledgerPage <= 1 || detailLoading} onClick={() => setLedgerPage(value => value - 1)}>Trước</button><button type="button" className="um-btn-secondary" disabled={ledgerPage >= maxLedgerPage || detailLoading} onClick={() => setLedgerPage(value => value + 1)}>Tiếp</button></div>
      </>}
    </section>}
  </section>
}
