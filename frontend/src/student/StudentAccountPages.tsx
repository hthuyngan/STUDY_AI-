import { ArrowRight, BookOpen, Clock3, Target, UserRound } from 'lucide-react'
import type { AuthUser } from '../auth'
import { getAiStatus, getDashboardStats } from './studentApi'
import type { StudentView } from './StudentShell'
import { ErrorState, Metric, PageHeader, fmt, useResource } from './studentShared'
import { ChangePasswordForm, StudentProfileEditor } from './StudentAccountForms'

export function StudentProfilePage({ user, navigate }: { user: AuthUser; navigate: (view: StudentView) => void }) {
  const stats = useResource(signal => getDashboardStats(signal))
  return <div className="student-page"><PageHeader eyebrow="TÀI KHOẢN" title="Hồ sơ học tập" description="Thông tin tài khoản đăng nhập và tiến độ được hệ thống ghi nhận." />
    <section className="student-surface student-profile-card"><span className="student-profile-avatar"><UserRound size={24} /></span><div><h2>{user.displayName || 'Học sinh'}</h2><p>{user.email || 'Tài khoản không có email hiển thị'}</p><small>Tài khoản học sinh · {user.status === 'active' ? 'Đang hoạt động' : user.status}</small></div></section>
    <StudentProfileEditor user={user} />
    {stats.state.kind === 'loading' && <div className="student-surface student-loading">Đang tải tiến độ tài khoản…</div>}{stats.state.kind === 'error' && <ErrorState message={stats.state.message} retry={stats.reload} />}{stats.state.kind === 'ready' && <section className="student-metrics"><Metric label="Bài học hoàn thành" value={fmt(stats.state.data.completedLessons)} note="Theo dữ liệu tiến độ" icon={BookOpen} /><Metric label="Câu đã luyện" value={fmt(stats.state.data.totalQuestionsPracticed)} note="Mọi lượt luyện tập được ghi nhận" icon={Target} /><Metric label="Thời gian học" value={`${fmt(stats.state.data.totalStudyMinutes)} phút`} note="Thời lượng tính theo máy chủ" icon={Clock3} /></section>}
    <section className="student-surface student-account-actions"><h2>Tiếp tục học tập</h2><button className="cm-btn" onClick={() => navigate('progress')}>Xem kết quả học tập <ArrowRight size={14} /></button><button className="cm-btn" onClick={() => navigate('learn')}>Mở chương trình Toán 12 <ArrowRight size={14} /></button></section>
  </div>
}

export function StudentSettingsPage({ navigate }: { navigate: (view: StudentView) => void }) {
  const ai = useResource(signal => getAiStatus(signal))
  let priorLocalPreferences: 'found' | 'invalid' | 'none' = 'none'
  try { const raw = window.localStorage.getItem('study_ai_settings'); if (raw) { const value: unknown = JSON.parse(raw); priorLocalPreferences = value && typeof value === 'object' && !Array.isArray(value) ? 'found' : 'invalid' } } catch { priorLocalPreferences = 'invalid' }
  const aiText = ai.state.kind === 'loading' ? 'Đang kiểm tra trạng thái dịch vụ…' : ai.state.kind === 'error' ? 'Chưa xác minh được trạng thái dịch vụ.' : ai.state.data.provider === 'fake' ? 'Nhà cung cấp đang ở chế độ mô phỏng; gửi câu hỏi bị khóa.' : ai.state.data.isReady ? `Đang sẵn sàng · ${ai.state.data.displayName}` : 'Chưa cấu hình nhà cung cấp AI.'
  return <div className="student-page"><PageHeader eyebrow="TÀI KHOẢN" title="Cài đặt và quyền truy cập" description="Trạng thái các dịch vụ và tùy chọn tài khoản có thật trong không gian học tập này." />
    <ChangePasswordForm />
    <section className="student-surface student-settings-card"><h2>Gia sư AI</h2><p>{aiText}</p>{ai.state.kind === 'error' && <button className="cm-btn cm-btn-sm" onClick={ai.reload}>Kiểm tra lại</button>}<button className="cm-btn cm-btn-sm" onClick={() => navigate('ai-tutor')}>Mở gia sư AI <ArrowRight size={14} /></button></section>
    <section className="student-surface student-settings-card"><h2>Tùy chọn trên trình duyệt này</h2><p>{priorLocalPreferences === 'found' ? 'Đã phát hiện cài đặt cũ được lưu cục bộ trên thiết bị. Không gian học tập hiện tại chưa áp dụng các giá trị đó.' : priorLocalPreferences === 'invalid' ? 'Dữ liệu cài đặt cũ trên thiết bị không đọc được.' : 'Không có cài đặt cũ được lưu trên thiết bị này.'}</p><small>Các tùy chọn giao diện, lời nhắc và phong cách trả lời từ phiên bản cũ chỉ được lưu ở trình duyệt, không có API tùy chọn tài khoản và không điều khiển dịch vụ trong không gian này.</small></section>
    <section className="student-surface student-settings-card"><h2>Gói đăng ký và thanh toán</h2><p>Không có trang gói học dành cho học sinh hoặc API gói và quyền lợi được xác nhận trong ứng dụng hiện tại.</p><small>Thông tin quản trị gói không được mở cho tài khoản học sinh.</small></section>
    <section className="student-surface student-account-actions"><h2>Trợ giúp</h2><button className="cm-btn" onClick={() => navigate('support')}>Liên hệ hỗ trợ <ArrowRight size={14} /></button></section>
  </div>
}
