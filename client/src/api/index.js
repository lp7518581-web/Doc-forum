import axiosClient from './axiosClient'

const data = (request) => request.then((res) => res.data)

export const authApi = {
  login: (profile) => data(axiosClient.post('/login', profile))
}

export const postApi = {
  list: () => data(axiosClient.get('/posts')),
  get: (id) => data(axiosClient.get(`/posts/${id}`)),
  byUser: (userId) => data(axiosClient.get(`/posts/user/${userId}`)),
  create: (post) => data(axiosClient.post('/posts', post)),
  update: (id, post) => data(axiosClient.put(`/posts/${id}`, post)),
  remove: (id) => data(axiosClient.delete(`/posts/${id}`)),
  like: (id) => data(axiosClient.post(`/posts/${id}/like`)),
  saved: () => data(axiosClient.get('/posts/saved')),
  toggleSave: (id) => data(axiosClient.post(`/posts/${id}/save`)),
  reportStatus: (id) => data(axiosClient.get(`/posts/${id}/report`)),
  report: (id, body) => data(axiosClient.post(`/posts/${id}/report`, body)),
  comment: (id, body) => data(axiosClient.post(`/posts/${id}/comment`, body)),
  reply: (id, commentId, body) => data(axiosClient.post(`/posts/${id}/comments/${commentId}/reply`, body))
}

export const userApi = {
  get: (id) => data(axiosClient.get(`/users/${id}`))
}

export const friendApi = {
  mine: () => data(axiosClient.get('/friends')),
  requests: () => data(axiosClient.get('/friends/requests')),
  ofUser: (userId) => data(axiosClient.get(`/friends/${userId}`)),
  // type: request | cancel | accept | reject | unfriend
  act: (type, userId) => data(axiosClient.post(`/friends/${type}/${userId}`))
}

export const notificationApi = {
  list: (limit = 30) => data(axiosClient.get('/notifications', { params: { limit } })),
  markRead: (id) => data(axiosClient.patch(`/notifications/${id}/read`)),
  markManyRead: (notificationIds) => data(axiosClient.patch('/notifications/read-many', { notificationIds }))
}

export const messageApi = {
  history: (friendId) => data(axiosClient.get(`/messages/${friendId}`)),
  unread: () => data(axiosClient.get('/messages/unread')),
  markRead: (friendId) => data(axiosClient.patch(`/messages/${friendId}/read`)),
  send: (message) => data(axiosClient.post('/messages', message))
}

// Trợ lý hỏi đáp về cách dùng trang (khách cũng hỏi được)
export const assistantApi = {
  starters: () => data(axiosClient.get('/assistant')),
  ask: (question, history = []) => data(axiosClient.post('/assistant/ask', { question, history }))
}

export const rankingApi = {
  get: () => data(axiosClient.get('/ranking'))
}

// Danh bạ bác sĩ và bệnh viện
export const doctorApi = {
  search: (params) => data(axiosClient.get('/doctors/search', { params })),
  profile: (id) => data(axiosClient.get(`/doctors/profile/${id}`)),
  posts: (doctorId) => data(axiosClient.get('/doctors/posts', { params: { doctorId } }))
}

// Tài khoản bác sĩ của người đang đăng nhập
export const doctorAccountApi = {
  get: () => data(axiosClient.get('/doctor-account')),
  // { username, password } → { token }: Firebase custom token để đăng nhập
  login: (body) => data(axiosClient.post('/doctor-account/login', body)),
  changePassword: (body) => data(axiosClient.patch('/doctor-account/password', body)),
  setPhoto: (photoUrl) => data(axiosClient.patch('/doctor-account/photo', { photoUrl }))
}

export const facilityApi = {
  list: (city) => data(axiosClient.get('/facilities', { params: city ? { city } : {} }))
}

export const contactApi = {
  create: (body) => data(axiosClient.post('/contacts', body)),
  mine: () => data(axiosClient.get('/contacts/mine')),
  get: (id) => data(axiosClient.get(`/contacts/${id}`)),
  reply: (id, content) => data(axiosClient.post(`/contacts/${id}/replies`, { content })),
  // Chỉ quản trị viên
  list: (status) => data(axiosClient.get('/contacts', { params: status ? { status } : {} })),
  setStatus: (id, status) => data(axiosClient.patch(`/contacts/${id}/status`, { status }))
}

// Trang quản trị (chỉ quản trị viên)
export const adminApi = {
  posts: () => data(axiosClient.get('/admin/posts')),
  removePost: (id, reason) => data(axiosClient.delete(`/admin/posts/${id}`, { data: { reason } })),
  postReports: (id) => data(axiosClient.get(`/admin/posts/${id}/reports`)),
  dismissReports: (id) => data(axiosClient.post(`/admin/posts/${id}/reports/dismiss`)),
  users: () => data(axiosClient.get('/admin/users')),
  setBanned: (id, banned, reason) => data(axiosClient.patch(`/admin/users/${id}/ban`, { banned, reason })),
  // Danh bạ bác sĩ, bệnh viện
  directory: () => data(axiosClient.get('/admin/directory')),
  createDoctor: (body) => data(axiosClient.post('/admin/doctors', body)),
  updateDoctor: (id, body) => data(axiosClient.patch(`/admin/doctors/${id}`, body)),
  mergeDoctor: (id, targetId) => data(axiosClient.post(`/admin/doctors/${id}/merge`, { targetId })),
  removeDoctor: (id) => data(axiosClient.delete(`/admin/doctors/${id}`)),
  createFacility: (body) => data(axiosClient.post('/admin/facilities', body)),
  updateFacility: (id, body) => data(axiosClient.patch(`/admin/facilities/${id}`, body)),
  mergeFacility: (id, targetId) => data(axiosClient.post(`/admin/facilities/${id}/merge`, { targetId })),
  removeFacility: (id) => data(axiosClient.delete(`/admin/facilities/${id}`)),
  // Đồng bộ danh bạ từ nguồn công khai
  directorySources: () => data(axiosClient.get('/admin/directory/sources')),
  syncDirectory: (source = 'all') => data(axiosClient.post('/admin/directory/sync', { source })),
  stopSync: () => data(axiosClient.post('/admin/directory/sync/stop')),
  // Tài khoản bác sĩ (tự tạo cho mỗi bác sĩ): danh sách, cấp lại mật khẩu, gỡ ảnh tự đăng
  doctorAccounts: () => data(axiosClient.get('/admin/doctor-accounts')),
  resetDoctorPassword: (id) => data(axiosClient.post(`/admin/doctor-accounts/${id}/reset-password`)),
  removeDoctorPhoto: (doctorId) => data(axiosClient.delete(`/admin/doctors/${doctorId}/own-photo`)),
  // Duyệt bài theo rủi ro
  moderation: (status = 'pending') => data(axiosClient.get('/admin/moderation', { params: { status } })),
  moderationCounts: () => data(axiosClient.get('/admin/moderation/counts')),
  approvePost: (id) => data(axiosClient.post(`/admin/moderation/${id}/approve`)),
  rejectPost: (id, reason, message) => data(axiosClient.post(`/admin/moderation/${id}/reject`, { reason, message })),
  moderateBulk: (ids, action, reason, message) => data(axiosClient.post('/admin/moderation/bulk', { ids, action, reason, message })),
  // Kho tri thức của trợ lý (RAG): trạng thái, cập nhật ngay (chạy nền ở máy chủ)
  knowledge: () => data(axiosClient.get('/admin/knowledge')),
  syncKnowledge: (scope = 'posts') => data(axiosClient.post('/admin/knowledge/sync', { scope }))
}
