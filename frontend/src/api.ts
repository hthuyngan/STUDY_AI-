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
  roleDistribution?: { name: string; key: string; count: number; percentage: number; color: string }[];
}
export interface AdminUser { id:string; email:string; displayName:string; grade:string; role:string; status:string; isDeleted:boolean; deletedAt:string|null; createdAt:string; lastLoginAt:string|null }
export interface AdminUserDetail extends AdminUser { totalCompletedLessons:number; averageScore:number; learningProgress:{completedLessons:number; totalLessons:number; streakDays:number; recentSubjects:{name:string; progress:number; lastStudied:string}[]} | null; activities:{id:string; action:string; actor:string; targetType:string; targetId:string; timestamp:string}[] }
export interface AdminUsersResponse { items:AdminUser[]; page:number; pageSize:number; total:number; totalPages:number }
export interface AdminWalletData { userId:string; hasWallet:boolean; balanceVnd:number; totalDepositedVnd:number; totalSpentVnd:number; updatedAt?:string|null; transactions:{items:{id:string;type:string;amountVnd:number;balanceAfterVnd:number;reference?:string|null;description?:string|null;createdAt:string}[];totalCount:number;page:number;pageSize:number} }
export interface AdminGlobalWalletItem { walletId:string; userId:string; user:{displayName:string|null;email:string|null;role:string;status:string}; balanceVnd:number; updatedAt:string }
export interface AdminGlobalWalletsResponse { items:AdminGlobalWalletItem[]; page:number; pageSize:number; total:number; totalPages:number }
export interface AdminRefundRequest { id:string; userId:string; paymentOrderId:string; amountVnd:number; destination:string; reason:string; status:'pending_policy_gate'|'rejected'|'completed'|string; reviewerId:string|null; reviewNote:string|null; bankRefundEvidenceRef:string|null; createdAt:string; updatedAt:string }
export interface AdminUserSubscriptions { userId:string; activeSubscription:{id:string;planId:string;status:string;startsAt:string;expiresAt:string|null;purchaseId:string;benefitsSnapshotJson:string}|null; history:{items:{id:string;planId:string;paymentOrderId:string|null;paymentMethod:string;amountVnd:number;durationDays:number;benefitsJson:string;subscriptionId:string|null;purchasedAt:string}[];totalCount:number;page:number;pageSize:number;totalPages:number} }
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
  generationVerified: boolean;
}
export type AiFeatureKey = 'tutor' | 'hints' | 'error_analysis' | 'learning_path'
export interface AdminAiProvider { id: string; name: string; provider: string; model: string; enabled: boolean; isActive: boolean; hasApiKey: boolean; createdAt: string; updatedAt: string }
export interface AdminAiProviderHistory { id: string; action: string; providerName: string; model: string; actor: string; createdAt: string; note: string | null }
export interface AdminAiProviders { active: AdminAiProvider | null; providers: AdminAiProvider[]; history: AdminAiProviderHistory[]; configurationVersion: string }
export interface AdminAiProviderModel { id: string; displayName: string }
export interface AdminAiProviderTest { status: string; provider: string; model: string; authenticationVerified: boolean; modelAvailable: boolean; generationVerified: boolean; message: string; generatedText: string | null; testedAt: string }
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
export interface SupportStats {
  total: number; openCount: number; repliedCount: number;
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
    let detail = ''
    try { const body = await response.clone().json(); if (typeof body?.detail === 'string') detail = body.detail } catch { /* ignore non-JSON error body */ }
    throw new ApiError(response.status, detail || 'Máy chủ chưa trả về dữ liệu. Vui lòng thử lại sau.')
  }
  try { return await response.json() } catch { throw new ApiError(502, 'Phản hồi API không hợp lệ. Chưa thể hiển thị số liệu.') }
}
async function mutate(path:string, method:string, body?:unknown, timeoutMs=12000):Promise<unknown>{
  const response=await authenticatedFetch(`/api/v1/admin/${path}`, AbortSignal.timeout(timeoutMs), {method, headers: body ? {'Content-Type':'application/json'} : undefined, body: body ? JSON.stringify(body) : undefined})
  if(!response.ok) {
    let serverMsg = ''
    try { const errBody = await response.json(); if (errBody && typeof errBody.detail === 'string') serverMsg = errBody.detail; else if (errBody && typeof errBody.message === 'string') serverMsg = errBody.message } catch { /* ignore non-JSON error body */ }
    throw new ApiError(response.status, response.status===403?'Bạn không có quyền thực hiện thao tác này.':response.status===409?'Dữ liệu đã thay đổi trên máy chủ (409 Conflict).':(serverMsg || 'Máy chủ chưa xử lý được thao tác.'))
  }
  if(response.status===204) return null
  try { return await response.json() } catch { throw new ApiError(502, 'Phản hồi API không hợp lệ.') }
}
export async function listUsers(params:Record<string,string|number|boolean>, signal:AbortSignal){ const q=new URLSearchParams(Object.entries(params).filter(([,v])=>v!==''&&v!==undefined).map(([k,v])=>[k,String(v)])); return await get(`users?${q}`,signal) as AdminUsersResponse }
export async function getUserDetail(id:string, includeDeleted:boolean, signal:AbortSignal){ return await get(`users/${encodeURIComponent(id)}?includeDeleted=${includeDeleted}`,signal) as AdminUserDetail }
export async function getAdminUserWallet(id:string,page=1,pageSize=20,signal=AbortSignal.timeout(12000)){ return await get(`users/${encodeURIComponent(id)}/wallet?page=${page}&pageSize=${pageSize}`,signal) as AdminWalletData }
export async function getAdminUserSubscriptions(id:string,page=1,pageSize=20,signal=AbortSignal.timeout(12000)){ return await get(`users/${encodeURIComponent(id)}/subscriptions?page=${page}&pageSize=${pageSize}`,signal) as AdminUserSubscriptions }
export async function listAdminWallets(params:{search?:string;page:number;pageSize:number;status?:string;sortBy:'balance'|'updatedAt';sortOrder:'asc'|'desc'},signal:AbortSignal){ const q=new URLSearchParams(Object.entries(params).filter(([,v])=>v!==''&&v!==undefined).map(([k,v])=>[k,String(v)])); return await get(`wallets?${q}`,signal) as AdminGlobalWalletsResponse }
export async function listAdminRefunds(signal:AbortSignal){ const data=await get('refunds',signal); if(!Array.isArray(data)) throw new ApiError(502,'Danh sách yêu cầu hoàn tiền chưa đúng định dạng API.'); return data as AdminRefundRequest[] }
export const rejectAdminRefund=(id:string,reason:string)=>mutate(`refunds/${encodeURIComponent(id)}/reject`,'POST',{reason})
export async function getAdminRoles(signal:AbortSignal){ const data=await get('roles',signal) as AdminRolesResponse; if(!Array.isArray(data?.roles)) throw new ApiError(502,'Dữ liệu vai trò chưa đúng định dạng API.'); return data }
export const createUser=(body:unknown)=>mutate('users','POST',body)
export const updateUser=(id:string,body:unknown)=>mutate(`users/${encodeURIComponent(id)}`,'PATCH',body)
export const updateUserStatus=(id:string,status:string,reason?:string)=>mutate(`users/${encodeURIComponent(id)}/status`,'PATCH',{status,...(reason ? {reason} : {})})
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
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isBool = (v: unknown): v is boolean => typeof v === 'boolean'
const invalidApi = (msg = 'Dữ liệu API chưa đúng định dạng.') => new ApiError(502, msg)

function assertTicketSummary(v: unknown): asserts v is SupportTicketSummary {
  if (!isRecord(v) || !isStr(v.id) || !isStr(v.subject) || !isStr(v.status) || !isStr(v.priority) || !isStr(v.category) || !isStr(v.updatedAt)) {
    throw invalidApi('Dữ liệu ticket hỗ trợ chưa đúng định dạng API.')
  }
}

function assertTicketDetail(v: unknown): asserts v is SupportTicketDetail {
  assertTicketSummary(v)
  const msgs = (v as unknown as Record<string, unknown>).messages
  if (!Array.isArray(msgs) || msgs.some(m => !isRecord(m) || !isStr(m.id) || !isStr(m.body) || !isStr(m.createdAt))) {
    throw invalidApi('Chi tiết hội thoại ticket chưa đúng định dạng API.')
  }
}

function assertAiStatus(v: unknown): asserts v is AiStatus {
  if (!isRecord(v) || !isBool(v.enableTutor) || !isBool(v.enableHints) || !isBool(v.enableErrorAnalysis) || !isBool(v.enableLearningPath) || !isStr(v.providerName) || !isStr(v.modelName) || !isBool(v.isConfigured) || !isBool(v.generationVerified)) {
    throw invalidApi('Dữ liệu cấu hình AI chưa đúng định dạng API.')
  }
}

function assertOperationalSettings(v: unknown): asserts v is OperationalSettings {
  if (!isRecord(v) || !isStr(v.systemName) || !isStr(v.language) || !isNum(v.passingScoreThreshold) || !isNum(v.lowScoreAlertThreshold) || !isNum(v.attentionProgressThreshold) || !isBool(v.requireApprovalBeforePublish) || !isBool(v.allowRevisionRequests) || !isBool(v.showArchivedContent) || !isNum(v.notificationDisplayDays) || !isBool(v.enableDemoAlerts)) {
    throw invalidApi('Dữ liệu cài đặt hệ thống chưa đúng định dạng API.')
  }
}

export async function getAnalytics(range: Range, signal: AbortSignal): Promise<Analytics> {
  const data = await get(`analytics?range=${range}`, signal) as Analytics
  if (!Array.isArray(data?.trends) || data.trends.some(point => !isNum(point.aiRequests) || !isNum(point.aiErrors) || (!Number.isFinite(Date.parse(point.date)) && !/^\d{2}\/\d{2}$/.test(point.date)))) {
    throw new ApiError(502, 'Dữ liệu biểu đồ chưa đúng định dạng API.')
  }
  if (data.roleDistribution !== undefined) {
    if (!Array.isArray(data.roleDistribution) || data.roleDistribution.some(r => !isRecord(r) || !isStr(r.name) || !isStr(r.key) || !isNum(r.count) || !isNum(r.percentage) || !isStr(r.color))) {
      throw invalidApi('Dữ liệu phân bổ vai trò chưa đúng định dạng API.')
    }
  }
  return data
}
export async function getReports(timeframe: Range, subjectId: string, classId: string, signal: AbortSignal): Promise<LearningReportsResponse> {
  const q = new URLSearchParams({ timeframe })
  if (subjectId) q.set('subjectId', subjectId)
  if (classId) q.set('classId', classId)
  const data = await get(`reports?${q}`, signal) as LearningReportsResponse
  if (!isRecord(data) || !isNum(data.totalLearners) || !isNum(data.activeLearners) || !isNum(data.completedLessons) || !isNum(data.completionRatePercent) || !isNum(data.averageAssessmentScore) || !Array.isArray(data.activityTrend) || !Array.isArray(data.subjectProgress) || !Array.isArray(data.scoreDistribution)) {
    throw invalidApi('Dữ liệu báo cáo học tập chưa đúng định dạng API.')
  }
  return data
}
export async function getAiStatus(signal: AbortSignal): Promise<AiStatus> {
  const data = await get('ai/status', signal)
  assertAiStatus(data)
  return data
}
export async function getAiProviders(signal: AbortSignal): Promise<AdminAiProviders> {
  const data = await get('ai/providers', signal) as AdminAiProviders
  if (!isRecord(data) || !Array.isArray(data.providers) || !Array.isArray(data.history) || !isStr(data.configurationVersion)) throw invalidApi('Danh sách cấu hình AI chưa đúng định dạng API.')
  return data
}
export async function saveAiProvider(id: string, body: { name: string; provider: string; model: string; apiKey?: string; enabled: boolean; version: string }): Promise<AdminAiProvider> {
  const data = await mutate(`ai/providers/${encodeURIComponent(id)}`, 'PUT', body)
  if (!isRecord(data) || !isStr(data.id) || !isStr(data.provider) || !isBool(data.hasApiKey)) throw invalidApi('Phản hồi lưu Provider chưa đúng định dạng API.')
  return data as unknown as AdminAiProvider
}
export async function getAiProviderModels(id: string, provider: string, apiKey: string, signal?: AbortSignal): Promise<AdminAiProviderModel[]> {
  const response = await authenticatedFetch(`/api/v1/admin/ai/providers/${encodeURIComponent(id)}/models`, signal ?? AbortSignal.timeout(25000),
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider, apiKey: apiKey || null }) })
  if (!response.ok) {
    let detail = ''
    try { const body = await response.json(); if (typeof body?.detail === 'string') detail = body.detail } catch { /* ignore non-JSON error body */ }
    throw new ApiError(response.status, detail || 'Không tải được danh sách model từ Provider.')
  }
  const data: unknown = await response.json()
  if (!Array.isArray(data) || data.some(x => !isRecord(x) || !isStr(x.id) || !isStr(x.displayName))) throw invalidApi('Danh sách model từ Provider chưa đúng định dạng API.')
  return data as AdminAiProviderModel[]
}
export async function testAiProvider(id: string, verifyGeneration: boolean): Promise<AdminAiProviderTest> {
  const data = await mutate(`ai/providers/${encodeURIComponent(id)}/test`, 'POST', { verifyGeneration }, 60000)
  if (!isRecord(data) || !isStr(data.status) || !isBool(data.authenticationVerified) || !isBool(data.modelAvailable) || !isBool(data.generationVerified) || !isStr(data.message)) throw invalidApi('Kết quả kiểm tra Provider chưa đúng định dạng API.')
  return data as unknown as AdminAiProviderTest
}
export async function activateAiProvider(id: string): Promise<AdminAiProviders> {
  const data = await mutate(`ai/providers/${encodeURIComponent(id)}/activate`, 'POST')
  if (!isRecord(data) || !Array.isArray(data.providers) || !isStr(data.configurationVersion)) throw invalidApi('Phản hồi kích hoạt Provider chưa đúng định dạng API.')
  return data as unknown as AdminAiProviders
}
export async function setAiProviderEnabled(id: string, enabled: boolean): Promise<AdminAiProviders> {
  const data = await mutate(`ai/providers/${encodeURIComponent(id)}/enabled`, 'PATCH', { enabled })
  if (!isRecord(data) || !Array.isArray(data.providers) || !isStr(data.configurationVersion)) throw invalidApi('Phản hồi thay đổi trạng thái Provider chưa đúng định dạng API.')
  return data as unknown as AdminAiProviders
}
export async function toggleAiFeature(feature: AiFeatureKey, enabled: boolean): Promise<{ message: string; config: AiStatus }> {
  const data = await mutate('ai/feature-toggle', 'POST', { feature, enabled })
  if (!isRecord(data) || !isStr(data.message)) throw invalidApi('Phản hồi cập nhật tính năng AI chưa đúng định dạng API.')
  assertAiStatus(data.config)
  return data as { message: string; config: AiStatus }
}
export async function getAiUsageStats(from: string, to: string, signal: AbortSignal): Promise<AiUsageStats> {
  const q = new URLSearchParams()
  if (from) q.set('from', from)
  if (to) q.set('to', to)
  const qs = q.toString()
  const data = await get(`ai/usage-stats${qs ? `?${qs}` : ''}`, signal) as AiUsageStats
  if (!isRecord(data) || !isNum(data.totalRequests) || !isNum(data.estimatedTotalCostUsd) || !isNum(data.averageLatencyMs) || !isNum(data.successCount) || !isNum(data.errorCount)) {
    throw invalidApi('Dữ liệu thống kê sử dụng AI chưa đúng định dạng API.')
  }
  return data
}
export async function getAiLogs(limit: number, signal: AbortSignal): Promise<AiUsageLogItem[]> {
  const data = await get(`ai/logs?limit=${limit}`, signal)
  if (!Array.isArray(data) || data.some(item => !isRecord(item) || !isStr(item.id) || !isStr(item.feature) || !isStr(item.status) || !isStr(item.createdAt))) {
    throw invalidApi('Dữ liệu nhật ký AI chưa đúng định dạng API.')
  }
  return data as AiUsageLogItem[]
}
export async function getAiCost(days: number, signal: AbortSignal): Promise<AiCostReport> {
  const data = await get(`operations/ai-cost?days=${days}`, signal) as AiCostReport
  if (!isRecord(data) || !isNum(data.totalTokens) || !isNum(data.estimatedCostUsd) || !isNum(data.totalAiRequests) || !Array.isArray(data.usageByFeature) || !Array.isArray(data.optimizationRecommendations)) {
    throw invalidApi('Dữ liệu chi phí AI chưa đúng định dạng API.')
  }
  return data
}
export async function listSupportTickets(params: Record<string, string | number>, signal: AbortSignal): Promise<SupportTicketsResponse> {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => [k, String(v)]))
  const data = await get(`support/tickets?${q}`, signal) as SupportTicketsResponse
  if (!isRecord(data) || !Array.isArray(data.items) || !isNum(data.page) || !isNum(data.pageSize) || !isNum(data.total)) {
    throw invalidApi('Danh sách ticket hỗ trợ chưa đúng định dạng API.')
  }
  data.items.forEach(assertTicketSummary)
  return data
}
export async function getSupportStats(signal: AbortSignal): Promise<SupportStats> {
  const data = await get('support/tickets/stats', signal) as SupportStats
  if (!isRecord(data) || !isNum(data.total) || !isNum(data.openCount) || !isNum(data.repliedCount)) {
    throw invalidApi('Dữ liệu thống kê hỗ trợ chưa đúng định dạng API.')
  }
  return data
}
export async function getSupportTicketDetail(id: string, signal: AbortSignal): Promise<SupportTicketDetail> {
  const data = await get(`support/tickets/${encodeURIComponent(id)}`, signal)
  assertTicketDetail(data)
  return data
}
export async function patchSupportTicket(id: string, body: { status?: string; priority?: string; category?: string; assignedToUserId?: string | null }): Promise<SupportTicketDetail> {
  const data = await mutate(`support/tickets/${encodeURIComponent(id)}`, 'PATCH', body)
  assertTicketDetail(data)
  return data
}
export async function replySupportTicket(id: string, body: { body: string; nextStatus?: string; clientMessageId?: string }): Promise<SupportTicketDetail> {
  const data = await mutate(`support/tickets/${encodeURIComponent(id)}/messages`, 'POST', body)
  assertTicketDetail(data)
  return data
}
// Self-service support endpoints. Keep these separate from the Admin API used by SupportManagement.
async function requestMySupportTicket<T>(path: string, signal: AbortSignal, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await authenticatedFetch(`/api/v1/support/tickets${path}`, signal, init)
  } catch (error) {
    if (signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) throw error
    if (error instanceof AuthError) throw new ApiError(error.status, error.message)
    throw new ApiError(0, 'Không thể kết nối đến máy chủ hỗ trợ.')
  }
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = isRecord(payload) ? (isStr(payload.detail) ? payload.detail : isStr(payload.message) ? payload.message : null) : null
    throw new ApiError(response.status, detail ?? (response.status === 403 ? 'Bạn không có quyền truy cập yêu cầu hỗ trợ này.' : 'Máy chủ chưa xử lý được yêu cầu hỗ trợ.'))
  }
  return payload as T
}
export async function listMySupportTickets(params: Record<string, string | number>, signal: AbortSignal): Promise<SupportTicketsResponse> {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => [k, String(v)]))
  const data = await requestMySupportTicket<SupportTicketsResponse>(`?${q}`, signal)
  if (!isRecord(data) || !Array.isArray(data.items) || !isNum(data.page) || !isNum(data.pageSize) || !isNum(data.total)) {
    throw invalidApi('Danh sách yêu cầu hỗ trợ chưa đúng định dạng API.')
  }
  data.items.forEach(assertTicketSummary)
  return data
}
export async function getMySupportTicketDetail(id: string, signal: AbortSignal): Promise<SupportTicketDetail> {
  const data = await requestMySupportTicket<unknown>(`/${encodeURIComponent(id)}`, signal)
  assertTicketDetail(data)
  return data
}
export async function replyToMySupportTicket(id: string, body: { body: string; clientMessageId?: string }, signal: AbortSignal = AbortSignal.timeout(12000)): Promise<SupportTicketDetail> {
  const data = await requestMySupportTicket<unknown>(`/${encodeURIComponent(id)}/messages`, signal, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  assertTicketDetail(data)
  return data
}
export async function createSupportTicket(body: { subject: string; message: string; category?: string }): Promise<SupportTicketDetail> {
  let response: Response
  try {
    response = await authenticatedFetch('/api/v1/support/tickets', new AbortController().signal, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject: body.subject, message: body.message, category: body.category ?? 'OTHER' }),
    })
  } catch (e) {
    if (e instanceof AuthError) throw new ApiError(401, e.message)
    throw new ApiError(0, 'Không thể kết nối đến máy chủ.')
  }
  if (!response.ok) {
    throw new ApiError(response.status, response.status === 403 ? 'Bạn không có quyền thực hiện thao tác này.' : 'Không thể gửi yêu cầu hỗ trợ.')
  }
  const data = await response.json()
  assertTicketDetail(data)
  return data
}
export async function listAuditLogs(params: Record<string, string | number>, signal: AbortSignal): Promise<AuditLogsResponse> {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => [k, String(v)]))
  const data = await get(`audit-logs?${q}`, signal) as AuditLogsResponse
  if (!isRecord(data) || !Array.isArray(data.items) || !isNum(data.page) || !isNum(data.pageSize) || !isNum(data.total)) {
    throw invalidApi('Dữ liệu nhật ký kiểm toán chưa đúng định dạng API.')
  }
  return data
}
export async function getSystemSettings(signal: AbortSignal): Promise<OperationalSettings> {
  const data = await get('settings', signal)
  assertOperationalSettings(data)
  return data
}
export async function updateSystemSettings(body: OperationalSettings): Promise<OperationalSettings> {
  const data = await mutate('settings', 'PUT', body)
  assertOperationalSettings(data)
  return data
}
export async function getSystemHealth(signal: AbortSignal): Promise<SystemHealthStatus> {
  const data = await get('system/health', signal) as SystemHealthStatus
  if (!isRecord(data) || !isStr(data.apiStatus) || !isRecord(data.database) || !isStr(data.database.status) || !isNum(data.database.latencyMs) || !isStr(data.environment)) {
    throw invalidApi('Dữ liệu sức khỏe hệ thống chưa đúng định dạng API.')
  }
  return data
}
