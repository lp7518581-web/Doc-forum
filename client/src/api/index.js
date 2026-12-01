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

export const rankingApi = {
  get: () => data(axiosClient.get('/ranking'))
}

export const doctorApi = {
  posts: (doctorId) => data(axiosClient.get('/doctors/posts', { params: { doctorId } }))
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
  users: () => data(axiosClient.get('/admin/users')),
  setBanned: (id, banned, reason) => data(axiosClient.patch(`/admin/users/${id}/ban`, { banned, reason }))
}
