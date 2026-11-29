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
export interface Analytics { trends: { date: string; aiRequests: number; aiErrors: number }[] }
export interface AdminUser { id:string; email:string; displayName:string; grade:string; role:string; status:string; isDeleted:boolean; deletedAt:string|null; createdAt:string; lastLoginAt:string|null }
export interface AdminUserDetail extends AdminUser { totalCompletedLessons:number; averageScore:number; learningProgress:{completedLessons:number; totalLessons:number; streakDays:number; recentSubjects:{name:string; progress:number; lastStudied:string}[]} | null; activities:{id:string; action:string; actor:string; targetType:string; targetId:string; timestamp:string}[] }
export interface AdminUsersResponse { items:AdminUser[]; page:number; pageSize:number; total:number; totalPages:number }
export interface AdminRole { role:string; name:string; policy:string; isCoreProtected:boolean; description:string; permissions:string[] }
export interface AdminRolesResponse { roles:AdminRole[]; isDynamicConfigEnabled:boolean; message:string }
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
async function mutate(path:string, method:string, body?:unknown):Promise<any>{
  const response=await authenticatedFetch(`/api/v1/admin/${path}`, AbortSignal.timeout(12000), {method, headers: body ? {'Content-Type':'application/json'} : undefined, body: body ? JSON.stringify(body) : undefined})
  if(!response.ok) throw new ApiError(response.status, response.status===403?'Bạn không có quyền thực hiện thao tác này.':'Máy chủ chưa xử lý được thao tác.')
  return response.status===204 ? null : response.json().catch(()=>({}))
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
