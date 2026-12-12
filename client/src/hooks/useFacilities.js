import { useEffect, useState } from 'react'
import { facilityApi } from '~/api'
import { CITY, WORKPLACES_BY_CITY } from '~/utils/constants'

// Danh bạ bệnh viện đã xác minh, tải một lần cho cả app.
// Khi chưa tải xong (hoặc máy chủ lỗi) dùng danh sách tĩnh trong constants (không có _id).
let cache = null
let pending = null
const listeners = new Set()

const load = () => {
  pending ||= facilityApi
    .list()
    .then((res) => {
      cache = res.facilities || []
      listeners.forEach((fn) => fn(cache))
      return cache
    })
    .catch(() => {
      pending = null
      return null
    })
  return pending
}

// Gọi sau khi quản trị viên sửa danh bạ bệnh viện
export const refreshFacilities = () => {
  pending = null
  return load()
}

const fallback = Object.entries(WORKPLACES_BY_CITY).flatMap(([city, names]) => names.map((name) => ({ _id: '', name, city, verification: 'verified' })))

export default function useFacilities() {
  const [list, setList] = useState(cache)
  useEffect(() => {
    listeners.add(setList)
    if (!cache) load()
    return () => listeners.delete(setList)
  }, [])
  // Chỉ phục vụ Hà Nội: bỏ qua cơ sở tỉnh khác nếu database còn sót
  return (list || fallback).filter((f) => f.city === CITY)
}
