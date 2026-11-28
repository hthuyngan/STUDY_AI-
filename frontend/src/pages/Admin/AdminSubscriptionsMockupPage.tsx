import React, { useState } from 'react'
import {
  Check,
  CreditCard,
  Users,
  BarChart3,
  Info,
} from 'lucide-react'
import { AdminTabs, StatusBadge, AdminButton } from '@/components/admin/ui'
import { PageHeader } from '@/components/ui/PageHeader'
import { DataTable, type ColumnDef } from '@/components/ui/DataTable'
import './AdminPages.css'
import '@/components/admin/AdminComponents.css'

interface SamplePlan {
  id: string
  name: string
  priceLabel: string
  dailyAiLimit: number
  description: string
  features: string[]
  status: 'active'
  subscribersCount: number
}

const SAMPLE_PLANS: SamplePlan[] = [
  {
    id: 'plan_free',
    name: 'Free',
    priceLabel: '0 VNĐ/tháng',
    dailyAiLimit: 10,
    description: 'Gói cơ bản dành cho học sinh làm quen với lộ trình Toán 12.',
    features: [
      '10 lượt hỏi đáp AI Tutor / ngày',
      'Truy cập bài giảng & bài tập chuẩn GDPT 2018',
      'Theo dõi tiến độ học tập cá nhân',
    ],
    status: 'active',
    subscribersCount: 1240,
  },
  {
    id: 'plan_plus',
    name: 'Plus',
    priceLabel: '49.000 VNĐ/tháng',
    dailyAiLimit: 100,
    description: 'Gói tiêu chuẩn cho học sinh ôn luyện thường xuyên và phân tích lỗi sai.',
    features: [
      '100 lượt hỏi đáp AI Tutor / ngày',
      'Phân tích lỗi sai chi tiết & gợi ý bài ôn tập',
      'Lộ trình học thích ứng cá nhân hóa',
    ],
    status: 'active',
    subscribersCount: 318,
  },
  {
    id: 'plan_pro',
    name: 'Pro',
    priceLabel: '99.000 VNĐ/tháng',
    dailyAiLimit: 300,
    description: 'Gói nâng cao cho học sinh ôn thi THPT Quốc gia cường độ cao.',
    features: [
      '300 lượt hỏi đáp AI Tutor / ngày',
      'Ưu tiên model suy luận cho bài toán vận dụng cao',
      'Hỏi đáp từ tài liệu cá nhân & báo cáo chuyên sâu',
    ],
    status: 'active',
    subscribersCount: 94,
  },
]

interface UserSubRow {
  id: string
  user: string
  email: string
  plan: string
  usedToday: number
  limit: number
  expiresAt: string
  status: string
}

const SAMPLE_USER_SUBSCRIPTIONS: UserSubRow[] = [
  { id: 'sub_01', user: 'Nguyễn Minh Anh', email: 'minhanh@example.com', plan: 'Pro', usedToday: 112, limit: 300, expiresAt: '27/12/2026', status: 'active' },
  { id: 'sub_02', user: 'Trần Gia Bảo', email: 'giabao@example.com', plan: 'Plus', usedToday: 48, limit: 100, expiresAt: '15/12/2026', status: 'active' },
  { id: 'sub_03', user: 'Lê Thảo Vy', email: 'thaovy@example.com', plan: 'Free', usedToday: 9, limit: 10, expiresAt: 'Không thời hạn', status: 'active' },
]

export const AdminSubscriptionsMockupPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('plans')

  const subscriberColumns: ColumnDef<UserSubRow>[] = [
    {
      id: 'user',
      header: 'Người dùng',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary, #252D25)' }}>{r.user}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary, #697166)' }}>{r.email}</div>
        </div>
      ),
    },
    {
      id: 'plan',
      header: 'Gói hiện tại',
      render: (r) => (
        <span style={{ fontWeight: 600, color: 'var(--ui-color-primary, #52634B)' }}>{r.plan}</span>
      ),
    },
    {
      id: 'usedToday',
      header: 'Lượt AI hôm nay',
      render: (r) => (
        <div>
          <span style={{ fontWeight: 600 }}>{r.usedToday}</span> / {r.limit} lượt
          <div style={{ height: 4, width: 80, background: 'var(--sage-light, #EEF2EA)', borderRadius: 4, marginTop: 4 }}>
            <div style={{ height: '100%', width: `${Math.min(100, (r.usedToday / r.limit) * 100)}%`, background: 'var(--ui-color-primary, #52634B)', borderRadius: 4 }} />
          </div>
        </div>
      ),
    },
    {
      id: 'expiresAt',
      header: 'Ngày hết hạn',
      accessor: (r) => r.expiresAt,
    },
    {
      id: 'status',
      header: 'Trạng thái',
      render: (r) => <StatusBadge status={r.status} />,
    },
  ]

  return (
    <div className="admin-users-page">
      <PageHeader
        title="Quản lý gói đăng ký & Hạn mức AI"
        subtitle="Thiết lập 3 gói dịch vụ chuẩn hóa (Free, Plus, Pro), phân quyền tính năng và quản lý thuê bao người dùng."
        actions={
          <AdminButton variant="secondary" disabled title="Tính năng tạo gói tùy chỉnh theo quy hoạch nghiệp vụ">
            Tạo gói mới
          </AdminButton>
        }
      />

      {/* Information Banner */}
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
        <Info size={18} style={{ color: 'var(--ui-color-primary, #52634B)', flexShrink: 0, marginTop: '2px' }} />
        <div>
          <strong style={{ color: 'var(--ui-color-primary, #52634B)' }}>BẢN MẪU THIẾT KẾ ADM-05 — QUY HOẠCH GÓI DỊCH VỤ STUDY_AI</strong>
          <p style={{ margin: '4px 0 0', lineHeight: 1.5, color: 'var(--text-secondary, #697166)' }}>
            Hệ thống vận hành 3 gói đăng ký chính thức: <strong>Free (0đ/tháng, 10 lượt/ngày)</strong>, <strong>Plus (49.000đ/tháng, 100 lượt/ngày)</strong>, và <strong>Pro (99.000đ/tháng, 300 lượt/ngày)</strong>. Dữ liệu thanh toán được bảo vệ an toàn theo chính sách bảo mật.
          </p>
        </div>
      </div>

      <AdminTabs
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={[
          { id: 'plans', label: 'Danh sách gói (3)', icon: <CreditCard size={14} /> },
          { id: 'subscribers', label: 'Thuê bao người dùng', icon: <Users size={14} /> },
          { id: 'stats', label: 'Thống kê gói', icon: <BarChart3 size={14} /> },
        ]}
      />

      {activeTab === 'plans' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginTop: '16px' }}>
          {SAMPLE_PLANS.map((plan) => (
            <div key={plan.id} className="staff-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', border: '1px solid var(--border-default, #DDE1D8)', borderRadius: '12px', background: 'var(--surface-card, #ffffff)' }}>
              <div className="staff-card-body" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-primary, #252D25)' }}>{plan.name}</h3>
                  <StatusBadge status={plan.status} />
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--ui-color-primary, #52634B)', fontVariantNumeric: 'tabular-nums', marginBottom: '4px' }}>
                  {plan.priceLabel}
                </div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary, #697166)', marginBottom: '10px' }}>
                  Hạn mức AI: {plan.dailyAiLimit} lượt / ngày
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary, #697166)', marginBottom: '14px', lineHeight: 1.5 }}>{plan.description}</p>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', color: 'var(--text-primary, #252D25)' }}>
                  {plan.features.map((f) => (
                    <li key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                      <Check size={15} style={{ color: 'var(--sage-success, #397554)', flexShrink: 0, marginTop: '2px' }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div style={{ padding: '12px 18px', borderTop: '1px solid var(--border-default, #DDE1D8)', background: 'var(--sage-light, #EEF2EA)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: 'var(--text-secondary, #697166)', borderBottomLeftRadius: '12px', borderBottomRightRadius: '12px' }}>
                <span>Hiện có: {plan.subscribersCount.toLocaleString('vi-VN')} người dùng</span>
                <AdminButton size="sm" variant="secondary" disabled>
                  Cấu hình
                </AdminButton>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'subscribers' && (
        <div style={{ marginTop: '16px' }}>
          <DataTable
            columns={subscriberColumns}
            data={SAMPLE_USER_SUBSCRIPTIONS}
            keyExtractor={(r) => r.id}
          />
        </div>
      )}

      {activeTab === 'stats' && (
        <div style={{ marginTop: '16px', padding: '32px', textAlign: 'center', background: 'var(--surface-card, #ffffff)', border: '1px solid var(--border-default, #DDE1D8)', borderRadius: '12px' }}>
          <BarChart3 size={36} style={{ color: 'var(--ui-color-primary, #52634B)', margin: '0 auto 12px' }} />
          <h3 style={{ margin: '0 0 8px', fontSize: '16px', fontWeight: 600 }}>Thống kê phân bổ gói thuê bao</h3>
          <p style={{ margin: 0, color: 'var(--text-secondary, #697166)', fontSize: '13px' }}>
            Tổng cộng 1.652 người dùng đang hoạt động trên 3 gói dịch vụ. Tỷ lệ chuyển đổi gói trả phí đạt 24.9%.
          </p>
        </div>
      )}
    </div>
  )
}
