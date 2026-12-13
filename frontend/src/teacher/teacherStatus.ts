export function teacherStatusLabel(status?: string | null): string {
  if (!status) return 'Chưa xác định'
  const labels: Record<string, string> = {
    active: 'Đang hoạt động',
    approved: 'Đã xuất bản',
    archived: 'Đã lưu trữ',
    assigned: 'Đã giao',
    cancelled: 'Đã hủy',
    closed: 'Đã đóng',
    completed: 'Đã hoàn thành',
    dismissed: 'Đã bỏ qua',
    draft: 'Bản nháp',
    draft_only: 'Bản nháp ngoại tuyến',
    graded: 'Đã chấm',
    in_progress: 'Đang xử lý',
    needs_action: 'Cần xử lý',
    new: 'Mới',
    overdue: 'Quá hạn',
    pending: 'Chờ xử lý',
    published: 'Đã phát hành',
    rejected: 'Cần chỉnh sửa',
    resolved: 'Đã xử lý',
    submitted: 'Đã nộp',
    unavailable: 'AI chưa được cấu hình',
    standard: 'Thông thường',
    high: 'Ưu tiên cao',
    medium: 'Cần chú ý',
    low: 'Mức thấp',
    open: 'Đang mở',
    waiting_for_support: 'Chờ hỗ trợ',
    waiting_for_user: 'Chờ bạn phản hồi',
    revoked: 'Đã thu hồi',
    mastered: 'Đã thành thạo',
    proficient: 'Nắm vững',
    developing: 'Đang phát triển',
    beginning: 'Mới bắt đầu',
    thong_hieu: 'Thông hiểu',
    nhan_biet: 'Nhận biết',
    van_dung: 'Vận dụng',
    van_dung_cao: 'Vận dụng cao',
  }
  return labels[status.toLowerCase()] ?? status
}

export function teacherStatusClass(status?: string | null): string {
  switch (status?.toLowerCase()) {
    case 'active':
    case 'approved':
    case 'assigned':
    case 'completed':
    case 'closed':
    case 'graded':
    case 'published':
    case 'resolved':
      return 'cm-badge-success'
    case 'dismissed':
    case 'draft':
    case 'in_progress':
    case 'new':
    case 'needs_action':
    case 'overdue':
    case 'pending':
    case 'open':
    case 'waiting_for_support':
    case 'waiting_for_user':
    case 'submitted':
      return 'cm-badge-warn'
    case 'archived':
    case 'cancelled':
    case 'rejected':
    case 'revoked':
      return 'cm-badge-danger'
    default:
      return ''
  }
}
