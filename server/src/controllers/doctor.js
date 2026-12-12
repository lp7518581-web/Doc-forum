import { DoctorModel, publicDoctor } from '~/models/doctorModel'
import { FacilityModel, publicFacility } from '~/models/facilityModel'
import { CITY } from '~/data/facilities'

export const doctorController = {
  async getRanking(req, res) {
    try {
      const { limit } = req.query
      const doctors = await DoctorModel.getRanking(Number(limit) || 10)
      return res.status(200).json({ doctors: doctors.map(publicDoctor) })
    } catch (error) {
      console.error('❌ Lỗi khi lấy ranking doctor:', error)
      return res.status(500).json({ error: error.message })
    }
  },

  // GET /v1/doctors/search?q=&facilityId= — ô gợi ý bác sĩ khi đăng bài (chỉ Hà Nội)
  async search(req, res) {
    try {
      const q = String(req.query.q || '').slice(0, 80)
      const doctors = await DoctorModel.search({ q, city: CITY, facilityId: String(req.query.facilityId || ''), limit: req.query.limit })
      return res.status(200).json({ doctors: doctors.map(publicDoctor) })
    } catch (error) {
      console.error('❌ Lỗi khi tìm bác sĩ:', error)
      return res.status(500).json({ message: 'Lỗi máy chủ khi tìm bác sĩ.' })
    }
  },

  // GET /v1/doctors/profile/:id — hồ sơ bác sĩ + các bài đánh giá về bác sĩ
  async getProfile(req, res) {
    try {
      const doctor = await DoctorModel.findById(req.params.id)
      if (!doctor) return res.status(404).json({ message: 'Không tìm thấy bác sĩ.' })
      const posts = await DoctorModel.getPostsByDoctorId(doctor._id)
      return res.status(200).json({ doctor: publicDoctor(doctor), posts })
    } catch (error) {
      console.error('❌ Lỗi khi xem hồ sơ bác sĩ:', error)
      return res.status(500).json({ message: 'Lỗi máy chủ.' })
    }
  },

  async getPosts(req, res) {
    try {
      const { doctorId } = req.query
      if (!doctorId) {
        return res.status(400).json({ message: 'Thiếu doctorId' })
      }
      const posts = await DoctorModel.getPostsByDoctorId(doctorId)
      res.json({ posts })
    } catch (err) {
      console.error('❌ Lỗi getPosts:', err)
      res.status(500).json({ message: 'Lỗi server' })
    }
  },

  // GET /v1/facilities — bệnh viện đã xác minh ở Hà Nội, cho form đăng bài và bộ lọc
  async listFacilities(req, res) {
    try {
      const facilities = await FacilityModel.list({ city: CITY, verification: 'verified' })
      return res.status(200).json({ facilities: facilities.map(publicFacility) })
    } catch (error) {
      console.error('❌ Lỗi khi lấy danh sách bệnh viện:', error)
      return res.status(500).json({ message: 'Lỗi máy chủ.' })
    }
  }
}
