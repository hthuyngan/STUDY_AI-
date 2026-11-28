import React, { useState } from 'react'
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Cpu,
  KeyRound,
  Plus,
  RefreshCw,
  Sliders,
  Server,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { AdminTabs, StatusBadge, AdminButton, AdminIconButton } from '@/components/admin/ui'
import { PageHeader } from '@/components/ui/PageHeader'
import { DataTable, type ColumnDef } from '@/components/ui/DataTable'
import './AdminPages.css'
import '@/components/admin/AdminComponents.css'

interface MockProvider {
  id: string
  name: string
  providerType: string
  baseUrl: string
  defaultModel: string
  role: 'Primary' | 'Fallback' | 'Standby'
  status: 'active' | 'disabled'
  latencyMs: number
  errorRate: number
  monthlyBudgetUsd: number
  spentUsd: number
}

const SAMPLE_PROVIDERS: MockProvider[] = [
  {
    id: 'prov_openai_main',
    name: 'OpenAI Production',
    providerType: 'OpenAI-Compatible',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    role: 'Primary',
    status: 'active',
    latencyMs: 640,
    errorRate: 0.4,
    monthlyBudgetUsd: 150,
    spentUsd: 42.8,
  },
  {
    id: 'prov_gemini_fb',
    name: 'Google Gemini Fallback',
    providerType: 'Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-1.5-flash',
    role: 'Fallback',
    status: 'active',
    latencyMs: 520,
    errorRate: 0.2,
    monthlyBudgetUsd: 80,
    spentUsd: 11.4,
  },
  {
    id: 'prov_local_eval',
    name: 'Secondary Gateway',
    providerType: 'OpenAI-Compatible',
    baseUrl: 'https://gateway.example.com/v1',
    defaultModel: 'gpt-4.1-mini',
    role: 'Standby',
    status: 'disabled',
    latencyMs: 0,
    errorRate: 0,
    monthlyBudgetUsd: 50,
    spentUsd: 0,
  },
]

const SAMPLE_USAGE_DATA = [
  { day: '21/11', tokensK: 145, costUsd: 1.8 },
  { day: '22/11', tokensK: 190, costUsd: 2.3 },
  { day: '23/11', tokensK: 172, costUsd: 2.1 },
  { day: '24/11', tokensK: 230, costUsd: 2.9 },
  { day: '25/11', tokensK: 215, costUsd: 2.6 },
  { day: '26/11', tokensK: 268, costUsd: 3.2 },
  { day: '27/11', tokensK: 244, costUsd: 3.0 },
]

export const AdminApiManagementMockupPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('list')
  const [selectedProvider, setSelectedProvider] = useState<MockProvider>(SAMPLE_PROVIDERS[0])
  const [testNotice, setTestNotice] = useState<string | null>(null)

  const providerColumns: ColumnDef<MockProvider>[] = [
    {
      id: 'name',
      header: 'Tên Provider',
      render: (p) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary, #252D25)' }}>{p.name}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary, #697166)', fontFamily: 'monospace' }}>{p.baseUrl}</div>
        </div>
      ),
    },
    {
      id: 'role',
      header: 'Vai trò định tuyến',
      render: (p) => (
        <span
          className="staff-role-pill"
          style={{
            background: p.role === 'Primary' ? 'var(--sage-soft, #DCE5D6)' : 'var(--sage-light, #EEF2EA)',
            color: p.role === 'Primary' ? 'var(--sage-primary-hover, #3F5038)' : 'var(--sage-text-muted, #697166)',
          }}
        >
          {p.role}
        </span>
      ),
    },
    {
      id: 'defaultModel',
      header: 'Model mặc định',
      render: (p) => <code style={{ fontSize: '12px', color: 'var(--ui-color-primary, #52634B)' }}>{p.defaultModel}</code>,
    },
    {
      id: 'latencyMs',
      header: 'Độ trễ TB',
      render: (p) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{p.latencyMs > 0 ? `${p.latencyMs} ms` : '—'}</span>,
    },
    {
      id: 'errorRate',
      header: 'Tỷ lệ lỗi',
      render: (p) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{p.errorRate}%</span>,
    },
    {
      id: 'budget',
      header: 'Ngân sách tháng',
      render: (p) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>
          ${p.spentUsd.toFixed(1)} / ${p.monthlyBudgetUsd}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Trạng thái',
      render: (p) => <StatusBadge status={p.status} />,
    },
    {
      id: 'actions',
      header: 'Thao tác',
      align: 'right',
      render: (p) => (
        <div style={{ display: 'inline-flex', gap: '4px' }}>
          <AdminIconButton
            label="Kiểm tra kết nối"
            icon={<RefreshCw size={14} />}
            onClick={() => setTestNotice(`Kiểm tra kết nối tới ${p.name}: Thành công (${p.latencyMs || 480} ms).`)}
          />
          <AdminIconButton
            label="Xem cấu hình"
            icon={<Sliders size={14} />}
            onClick={() => {
              setSelectedProvider(p)
              setActiveTab('config')
            }}
          />
        </div>
      ),
    },
  ]

  return (
    <div className="admin-users-page">
      <PageHeader
        title="Quản lý API & AI Provider"
        subtitle="Cấu hình nhà cung cấp LLM, định tuyến Primary/Fallback, phân bổ hạn mức và giám sát hiệu năng."
        actions={
          <AdminButton variant="primary" icon={<Plus size={15} />} disabled title="Thêm kết nối nhà cung cấp AI mới">
            Thêm Provider
          </AdminButton>
        }
      />

      {/* Architecture Notice Banner */}
      <div
        role="status"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '12px',
          padding: '14px 16px',
          borderRadius: '8px',
          border: '1px solid var(--border-default, #DDE1D8)',
          background: 'var(--sage-light, #EEF2EA)',
          marginBottom: '20px',
          fontSize: '13px',
          color: 'var(--text-primary, #252D25)',
        }}
      >
        <Server size={18} style={{ color: 'var(--ui-color-primary, #52634B)', flexShrink: 0, marginTop: '2px' }} />
        <div>
          <strong style={{ color: 'var(--ui-color-primary, #52634B)' }}>BẢN MẪU THIẾT KẾ ADM-04 — HẠ TẦNG KẾT NỐI AI AN TOÀN</strong>
          <p style={{ margin: '4px 0 0', lineHeight: 1.5, color: 'var(--text-secondary, #697166)' }}>
            Toàn bộ API Key được lưu trữ mã hóa trong Secret Store phía Backend (không bao giờ lộ về Frontend), hỗ trợ chống SSRF trên Base URL và tự động kích hoạt Fallback Model khi nhà cung cấp chính quá tải.
          </p>
        </div>
      </div>

      {testNotice && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 14px',
            borderRadius: '8px',
            border: '1px solid var(--sage-soft, #DCE5D6)',
            background: 'var(--sage-light, #EEF2EA)',
            color: 'var(--sage-success, #397554)',
            fontSize: '13px',
            marginBottom: '16px',
          }}
        >
          <CheckCircle2 size={15} />
          <span>{testNotice}</span>
        </div>
      )}

      <AdminTabs
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={[
          { id: 'list', label: 'Danh sách Provider', icon: <Cpu size={14} />, badge: SAMPLE_PROVIDERS.length },
          { id: 'config', label: 'Cấu hình Provider', icon: <Sliders size={14} /> },
          { id: 'analytics', label: 'Phân tích sử dụng', icon: <Activity size={14} /> },
        ]}
      />

      {activeTab === 'list' && (
        <div style={{ marginTop: '16px' }}>
          <DataTable
            columns={providerColumns}
            data={SAMPLE_PROVIDERS}
            keyExtractor={(p) => p.id}
          />
        </div>
      )}

      {activeTab === 'config' && (
        <div className="staff-card" style={{ marginTop: '16px', border: '1px solid var(--border-default, #DDE1D8)', borderRadius: '12px', background: 'var(--surface-card, #ffffff)' }}>
          <div className="staff-card-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-default, #DDE1D8)' }}>
            <h2 className="staff-card-title" style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>Cấu hình chi tiết: {selectedProvider.name}</h2>
          </div>
          <div className="staff-card-body" style={{ padding: '20px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
              <div className="admin-form-field">
                <label className="admin-form-label">Tên hiển thị</label>
                <input className="admin-input" value={selectedProvider.name} readOnly />
              </div>
              <div className="admin-form-field">
                <label className="admin-form-label">API Base URL (Kiểm tra chống SSRF)</label>
                <input className="admin-input" value={selectedProvider.baseUrl} readOnly />
              </div>
              <div className="admin-form-field">
                <label className="admin-form-label">
                  <KeyRound size={13} /> API Key (Mã hóa đầu cuối)
                </label>
                <input className="admin-input" type="password" value="sk-production-protected-token" readOnly />
              </div>
              <div className="admin-form-field">
                <label className="admin-form-label">Model mặc định</label>
                <input className="admin-input" value={selectedProvider.defaultModel} readOnly />
              </div>
              <div className="admin-form-field">
                <label className="admin-form-label">Timeout (ms) / Max Retries</label>
                <input className="admin-input" value="15000 ms · Tối đa 2 lần thử lại" readOnly />
              </div>
              <div className="admin-form-field">
                <label className="admin-form-label">Rate Limit & Ngân sách tháng</label>
                <input className="admin-input" value={`120 RPM · $${selectedProvider.monthlyBudgetUsd}/tháng`} readOnly />
              </div>
            </div>
            <div style={{ marginTop: '16px', padding: '12px', borderRadius: '8px', background: 'var(--sage-light, #EEF2EA)', border: '1px solid var(--border-default, #DDE1D8)', fontSize: '12px', color: 'var(--text-secondary, #697166)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={15} style={{ color: 'var(--ui-color-primary, #52634B)' }} />
              <span>Chế độ an toàn: Khóa chỉnh sửa trực tiếp trên giao diện sản xuất để bảo vệ tính bảo mật của LLM Gateway.</span>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="staff-card" style={{ marginTop: '16px', border: '1px solid var(--border-default, #DDE1D8)', borderRadius: '12px', background: 'var(--surface-card, #ffffff)' }}>
          <div className="staff-card-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-default, #DDE1D8)' }}>
            <h2 className="staff-card-title" style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>Lượng Token tiêu thụ theo ngày (Nghìn tokens / ngày)</h2>
          </div>
          <div className="staff-card-body" style={{ padding: '20px' }}>
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={SAMPLE_USAGE_DATA} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DDE1D8" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#697166' }} axisLine={{ stroke: '#DDE1D8' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#697166' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="tokensK" name="Token (nghìn)" fill="#52634B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
