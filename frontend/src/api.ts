import { authenticatedFetch, AuthError } from './auth'

export type Range = '7d' | '30d' | '90d'
export interface Dashboard {
  metrics: {
    totalUsers: number; activeUsers: number; learnersCount: number; teachersCount: number;
    newUsersInRange: number; completedLessonsTotal: number; aiRequestsInRange: number;
    aiErrorRatePercent: number; openSupportTicketsCount: number | null; systemStatus: string;
    rangeStartUtc: string; rangeEndUtc: string;
  }
  attentionItems: { id: string; title: string; description: string; severity: string; timestamp: string }[]
  recentActivities: { id: string; actor: string; action: string; targetType: string; targetId: string; timestamp: string }[]
}
export interface Analytics {
  trends: {
    date: string; aiRequests: number; aiErrors: number;
    completedLessons?: number; activeUsers?: number; practiceSessions?: number; assessmentAttempts?: number;
  }[];
  roleDistribution?: { role: string; count: number }[];
}
export interface AdminUser { id:string; email:string; displayName:string; grade:string; role:string; status:string; isDeleted:boolean; deletedAt:string|null; createdAt:string; lastLoginAt:string|null }
export interface AdminUserDetail extends AdminUser { totalCompletedLessons:number; averageScore:number; learningProgress:{completedLessons:number; totalLessons:number; streakDays:number; recentSubjects:{name:string; progress:number; lastStudied:string}[]} | null; activities:{id:string; action:string; actor:string; targetType:string; targetId:string; timestamp:string}[] }
export interface AdminUsersResponse { items:AdminUser[]; page:number; pageSize:number; total:number; totalPages:number }
export interface AdminRole { role:string; name:string; policy:string; isCoreProtected:boolean; description:string; permissions:string[] }
export interface AdminRolesResponse { roles:AdminRole[]; isDynamicConfigEnabled:boolean; message:string }
export interface SubjectProgressReport { subject: string; progress: number; learnersCount: number }
export interface ScoreDistributionItem { range: string; count: number; percent?: number }
export interface LearningReportsResponse {
  totalLearners: number; activeLearners: number; completedLessons: number;
  completionRatePercent: number; averageAssessmentScore: number;
  activityTrend: { date: string; aiRequests?: number; aiErrors?: number; completedLessons?: number; activeUsers?: number; practiceSessions?: number; assessmentAttempts?: number }[];
  subjectProgress: SubjectProgressReport[];
  scoreDistribution: ScoreDistributionItem[];
}
export interface AiStatus {
  enableTutor: boolean; enableHints: boolean; enableErrorAnalysis: boolean; enableLearningPath: boolean;
  providerName: string; modelName: string; reasoningModelName: string | null; fallbackModelName: string | null; isConfigured: boolean;
}
export type AiFeatureKey = 'tutor' | 'hints' | 'error_analysis' | 'learning_path'
export interface AiUsageStats {
  totalRequests: number; totalInputTokens: number; totalOutputTokens: number;
  estimatedTotalCostUsd: number; averageLatencyMs: number;
  successCount: number; errorCount: number; fallbackCount: number; rateLimitCount: number; timeoutCount: number;
  dailyBudgetUsd: number | null; budgetWarning: boolean;
  featureBreakdown: Record<string, number>;
  modelBreakdown: Record<string, number>;
  dailyCostBreakdown: Record<string, number>;
}
export interface AiUsageLogItem {
  id: string; userId: string | null; feature: string; provider: string; model: string;
  inputTokens: number; outputTokens: number; estimatedCostUsd: number; latencyMs: number;
  status: string; errorMessage: string | null; createdAt: string;
}
export interface FeatureUsageSummary {
  feature: string; requestCount: number; tokens: number; costUsd: number;
  averageLatencyMs: number | null; sharePercentage: number;
}
export interface AiCostReport {
  period: string; totalTokens: number; promptTokens: number; completionTokens: number;
  estimatedCostUsd: number; averageLatencyMs: number | null; totalAiRequests: number; successRate: number | null;
  usageByFeature: FeatureUsageSummary[];
  optimizationRecommendations: string[];
}
export interface SupportTicketSummary {
  id: string; ticketCode: string; subject: string; category: string; priority: string; status: string;
  userId: string; userName: string; userEmail: string;
  assignedToUserId: string | null; assignedToName: string | null;
  messageCount: number; createdAt: string; updatedAt: string;
}
export interface SupportTicketMessage {
  id: string; senderName?: string; senderRole?: string; body: string; createdAt: string;
}
export interface SupportTicketDetail extends SupportTicketSummary {
  description?: string; messages: SupportTicketMessage[];
}
export interface SupportTicketsResponse {
  items: SupportTicketSummary[]; page: number; pageSize: number; total: number;
}
export interface AuditLogItem {
  id: string; action: string; actor: string; targetType: string; targetId: string; payload: unknown; timestamp: string;
}
export interface AuditLogsResponse {
  items: AuditLogItem[]; page: number; pageSize: number; total: number;
}
export interface OperationalSettings {
  systemName: string; systemDescription: string; language: string;
  passingScoreThreshold: number; lowScoreAlertThreshold: number; attentionProgressThreshold: number;
  requireApprovalBeforePublish: boolean; allowRevisionRequests: boolean; showArchivedContent: boolean;
  notificationDisplayDays: number; enableDemoAlerts: boolean;
  updatedAt: string; updatedBy: string; version: string | null;
}
export interface SystemHealthStatus {
  apiStatus: string;
  database: { status: string; latencyMs: number; databaseName?: string; dataSource?: string };
  environment: string; timestamp: string;
}
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

// Dashboard data uses authenticated, read-only GET requests.
async function get(path: string, signal: AbortSignal): Promise<unknown> {
  let response: Response
  try {
    response = await authenticatedFetch(`/api/v1/admin/${path}`, signal)
  } catch (error) {
    if (signal.aborted) throw error
    if (error instanceof AuthError) throw new ApiError(error.status, error.message)
    throw new ApiError(0, 'Không thể kết nối đến máy chủ. Kiểm tra kết nối API rồi tải lại dữ liệu.')
  }
  if (!response.ok) {
    if (response.status === 401) throw new ApiError(401, 'Bạn cần một phiên đăng nhập hợp lệ để xem dữ liệu quản trị.')
    if (response.status === 403) throw new ApiError(403, 'Tài khoản hiện tại không có quyền truy cập dữ liệu quản trị.')
    throw new ApiError(response.status, 'Máy chủ chưa trả về dữ liệu. Vui lòng thử lại sau.')
  }
  try { return await response.json() } catch { throw new ApiError(502, 'Phản hồi API không hợp lệ. Chưa thể hiển thị số liệu.') }
}
async function mutate(path:string, method:string, body?:unknown):Promise<unknown>{
  const response=await authenticatedFetch(`/api/v1/admin/${path}`, AbortSignal.timeout(12000), {method, headers: body ? {'Content-Type':'application/json'} : undefined, body: body ? JSON.stringify(body) : undefined})
  if(!response.ok) throw new ApiError(response.status, response.status===403?'Bạn không có quyền thực hiện thao tác này.':response.status===409?'Dữ liệu đã thay đổi trên máy chủ (409 Conflict).':'Máy chủ chưa xử lý được thao tác.')
  if(response.status===204) return null
  try { return await response.json() } catch { throw new ApiError(502, 'Phản hồi API không hợp lệ.') }
}
export async function listUsers(params:Record<string,string|number|boolean>, signal:AbortSignal){ const q=new URLSearchParams(Object.entries(params).filter(([,v])=>v!==''&&v!==undefined).map(([k,v])=>[k,String(v)])); return await get(`users?${q}`,signal) as AdminUsersResponse }
export async function getUserDetail(id:string, includeDeleted:boolean, signal:AbortSignal){ return await get(`users/${encodeURIComponent(id)}?includeDeleted=${includeDeleted}`,signal) as AdminUserDetail }
export async function getAdminRoles(signal:AbortSignal){ const data=await get('roles',signal) as AdminRolesResponse; if(!Array.isArray(data?.roles)) throw new ApiError(502,'Dữ liệu vai trò chưa đúng định dạng API.'); return data }
export const createUser=(body:unknown)=>mutate('users','POST',body)
export const updateUser=(id:string,body:unknown)=>mutate(`users/${encodeURIComponent(id)}`,'PATCH',body)
export const updateUserStatus=(id:string,status:string)=>mutate(`users/${encodeURIComponent(id)}/status`,'PATCH',{status})
export const updateUserRole=(id:string,role:string)=>mutate(`users/${encodeURIComponent(id)}/role`,'PATCH',{role})
export const revokeSessions=(id:string)=>mutate(`users/${encodeURIComponent(id)}/revoke-sessions`,'POST')
export const resetPassword=(id:string,newPassword?:string)=>mutate(`users/${encodeURIComponent(id)}/reset-password`,'POST',newPassword?{newPassword}:null)
export const deleteUser=(id:string)=>mutate(`users/${encodeURIComponent(id)}`,'DELETE')
export async function getDashboard(range: Range, signal: AbortSignal): Promise<Dashboard> {
  const data = await get(`dashboard?range=${range}`, signal) as Dashboard
  const keys = ['totalUsers', 'activeUsers', 'learnersCount', 'teachersCount', 'newUsersInRange', 'completedLessonsTotal', 'aiRequestsInRange', 'aiErrorRatePercent'] as const
  if (!data?.metrics || keys.some(key => typeof data.metrics[key] !== 'number' || !Number.isFinite(data.metrics[key])) || !Array.isArray(data.attentionItems) || !Array.isArray(data.recentActivities)) {
    throw new ApiError(502, 'Dữ liệu tổng quan chưa đúng định dạng API. Không thể hiển thị số liệu.')
  }
  return data
}
export async function getAnalytics(range: Range, signal: AbortSignal): Promise<Analytics> {
  const data = await get(`analytics?range=${range}`, signal) as Analytics
  if (!Array.isArray(data?.trends) || data.trends.some(point => !Number.isFinite(point.aiRequests) || !Number.isFinite(point.aiErrors) || !Number.isFinite(Date.parse(point.date)))) {
    throw new ApiError(502, 'Dữ liệu biểu đồ chưa đúng định dạng API.')
  }
  return data
}
export async function getReports(timeframe: Range, subjectId: string, classId: string, signal: AbortSignal): Promise<LearningReportsResponse> {
  const q = new URLSearchParams({ timeframe })
  if (subjectId) q.set('subjectId', subjectId)
  if (classId) q.set('classId', classId)
  return await get(`reports?${q}`, signal) as LearningReportsResponse
}
export const getAiStatus = (signal: AbortSignal) => get('ai/status', signal) as Promise<AiStatus>
export const toggleAiFeature = (feature: AiFeatureKey, enabled: boolean) => mutate('ai/feature-toggle', 'POST', { feature, enabled }) as Promise<{ message: string; config: AiStatus }>
export const getAiUsageStats = (from: string, to: string, signal: AbortSignal) => {
  const q = new URLSearchParams()
  if (from) q.set('from', from)
  if (to) q.set('to', to)
  const qs = q.toString()
  return get(`ai/usage-stats${qs ? `?${qs}` : ''}`, signal) as Promise<AiUsageStats>
}
export const getAiLogs = (limit: number, signal: AbortSignal) => get(`ai/logs?limit=${limit}`, signal) as Promise<AiUsageLogItem[]>
export const getAiCost = (days: number, signal: AbortSignal) => get(`operations/ai-cost?days=${days}`, signal) as Promise<AiCostReport>
export const listSupportTickets = (params: Record<string, string | number>, signal: AbortSignal) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => [k, String(v)]))
  return get(`support/tickets?${q}`, signal) as Promise<SupportTicketsResponse>
}
export const getSupportTicketDetail = (id: string, signal: AbortSignal) =>
  get(`support/tickets/${encodeURIComponent(id)}`, signal) as Promise<SupportTicketDetail>
export const patchSupportTicket = (id: string, body: { status?: string; priority?: string; category?: string; assignedToUserId?: string | null }) =>
  mutate(`support/tickets/${encodeURIComponent(id)}`, 'PATCH', body) as Promise<SupportTicketDetail>
export const replySupportTicket = (id: string, body: { body: string; nextStatus?: string; clientMessageId?: string }) =>
  mutate(`support/tickets/${encodeURIComponent(id)}/messages`, 'POST', body) as Promise<SupportTicketDetail>
export const listAuditLogs = (params: Record<string, string | number>, signal: AbortSignal) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => [k, String(v)]))
  return get(`audit-logs?${q}`, signal) as Promise<AuditLogsResponse>
}
export const getSystemSettings = (signal: AbortSignal) => get('settings', signal) as Promise<OperationalSettings>
export const updateSystemSettings = (body: OperationalSettings) => mutate('settings', 'PUT', body) as Promise<OperationalSettings>
export const getSystemHealth = (signal: AbortSignal) => get('system/health', signal) as Promise<SystemHealthStatus>
