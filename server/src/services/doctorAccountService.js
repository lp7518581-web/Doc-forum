// Tài khoản bác sĩ (role 'doctor').
// Mỗi bác sĩ đã xác minh trong danh bạ có sẵn một tài khoản do hệ thống tự tạo (ensureDoctorAccounts):
// lúc máy chủ khởi động, sau mỗi lần đồng bộ danh bạ, và khi quản trị viên thêm / xác minh / gộp bác sĩ.
// Bác sĩ đăng nhập bằng tên đăng nhập + mật khẩu (hộp đăng nhập → "Bạn là bác sĩ?"): máy chủ kiểm tra mật khẩu rồi cấp
// Firebase custom token, nên phần còn lại (token, socket, quyền) chạy y như tài khoản Google.
// Mật khẩu đầu tiên là mật khẩu tạm; quản trị viên xem / cấp lại ở Quản trị → Danh bạ → Tài khoản bác sĩ để trao cho bác sĩ.
// Bác sĩ đọc, thảo luận, bình luận như mọi người (bình luận có nhãn "Bác sĩ"), không viết bài đánh giá,
// được báo mỗi khi có bài đánh giá về mình được đăng và tự đổi ảnh hồ sơ (ảnh này hiện trên các bài đánh giá về họ).
import { randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'
import { admin as firebaseAdmin } from '~/config/firebaseAdmin'
import { DoctorModel, PICKABLE, photoOf, publicDoctor } from '~/models/doctorModel'
import { DoctorAccountModel } from '~/models/doctorAccountModel'
import { DirectoryError } from '~/services/directoryService'
import { notify, snippet, SYSTEM_SENDER } from '~/services/notificationService'
import { emitToUser } from '~/sockets/realtime'

const scrypt = promisify(scryptCb)
const users = () => GET_DB().collection('users')
const doctors = () => GET_DB().collection('doctors')
const toId = (v) => (v instanceof ObjectId ? v : new ObjectId(String(v)))

export const DOCTOR_ROLE = 'doctor'
export const isDoctorAccount = (user) => user?.role === DOCTOR_ROLE && Boolean(user.doctorId)
// Email nội bộ của tài khoản bác sĩ (không gửi thư): users vẫn tra theo email như tài khoản Google
export const DOCTOR_EMAIL_DOMAIN = 'bacsi.docforum.local'
export const PASSWORD_MIN = 8

// Ảnh tự tải lên chỉ nhận từ kho ảnh của diễn đàn (Cloudinary), như ảnh trong bài viết
const PHOTO_URL = /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/\S+$/

const titleOf = (post) => snippet(post?.title || post?.content || 'bài viết', 50)
const firebaseUid = (account) => `bs_${account._id}`

// ---- Mật khẩu ----

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = await scrypt(String(password), salt, 32)
  return `scrypt$${salt}$${hash.toString('hex')}`
}

async function checkPassword(password, stored) {
  const [kind, salt, hex] = String(stored || '').split('$')
  if (kind !== 'scrypt' || !salt || !hex) return false
  const expected = Buffer.from(hex, 'hex')
  const actual = await scrypt(String(password || ''), salt, expected.length)
  return timingSafeEqual(actual, expected)
}

// Mật khẩu tạm dễ đọc khi trao tay: 3 nhóm 4 ký tự, bỏ các ký tự dễ nhầm (0/o, 1/l/i)
const TEMP_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
export function newTempPassword() {
  const group = () => Array.from({ length: 4 }, () => TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)]).join('')
  return `${group()}-${group()}-${group()}`
}

// ---- Tạo tài khoản ----

// "PGS.TS Nguyễn Văn Ân" → "bs.nguyenvanan"; trùng thì thêm số: bs.nguyenvanan2, bs.nguyenvanan3…
export const usernameBase = (name) =>
  'bs.' +
  (String(name || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 24) || 'bacsi')

async function freeUsername(name) {
  const base = usernameBase(name)
  for (let n = 1; ; n += 1) {
    const username = n === 1 ? base : `${base}${n}`
    const taken = (await DoctorAccountModel.usernameTaken(username)) || (await users().findOne({ email: `${username}@${DOCTOR_EMAIL_DOMAIN}` }, { projection: { _id: 1 } }))
    if (!taken) return username
  }
}

// Tạo (hoặc làm nốt) tài khoản cho một bác sĩ. Ba bước: bản ghi doctor_accounts → người dùng role doctor → gắn vào hồ sơ.
// Máy chủ có thể dừng giữa chừng (tắt / khởi động lại): lần chạy sau làm tiếp từ bước còn dở, không tạo trùng.
async function createAccountFor(doctor) {
  let account = await DoctorAccountModel.findByDoctorId(doctor._id)
  let created = null
  if (!account) {
    const username = await freeUsername(doctor.doctor)
    const tempPassword = newTempPassword()
    const passwordHash = await hashPassword(tempPassword)
    // Chỉ mục duy nhất trên doctorId: hai tiến trình cùng tạo cho một bác sĩ thì một bên dừng ở đây
    try {
      const { insertedId } = await DoctorAccountModel.insert({ doctorId: doctor._id, userId: null, username, passwordHash, tempPassword })
      account = { _id: insertedId, doctorId: doctor._id, userId: null, username }
      created = { username, tempPassword }
    } catch (error) {
      if (error?.code === 11000) return null
      throw error
    }
  }

  let userId = account.userId
  if (!userId) {
    const email = `${account.username}@${DOCTOR_EMAIL_DOMAIN}`
    // Lần trước đã tạo người dùng nhưng chưa kịp ghi vào doctor_accounts: dùng lại
    const existing = await users().findOne({ email })
    if (existing) userId = existing._id
    else {
      const now = new Date()
      ;({ insertedId: userId } = await users().insertOne({
        name: doctor.doctor,
        email,
        avatar: photoOf(doctor),
        role: DOCTOR_ROLE,
        doctorId: doctor._id,
        friends: [],
        friendRequestsSent: [],
        friendRequestsReceived: [],
        createdAt: now,
        updatedAt: now
      }))
    }
    await DoctorAccountModel.update(account._id, { userId })
  }

  if (doctor.accountId && String(doctor.accountId) === String(userId)) return created
  const linked = await doctors().updateOne({ _id: doctor._id, accountId: { $exists: false } }, { $set: { accountId: userId } })
  if (!linked.modifiedCount) {
    // Hồ sơ đã gắn một tài khoản khác từ trước (cách nhận hồ sơ cũ): bỏ bản vừa tạo
    await Promise.all([DoctorAccountModel.deleteById(account._id), users().deleteOne({ _id: userId, email: `${account.username}@${DOCTOR_EMAIL_DOMAIN}` })])
    return null
  }
  return created || { username: account.username, tempPassword: null }
}

let running = Promise.resolve(0)

/**
 * Tạo tài khoản cho mọi bác sĩ đã xác minh, đang hiện trong danh bạ mà chưa có tài khoản. Chạy lại bao nhiêu lần cũng được.
 * Các lần gọi cùng lúc được xếp hàng. Trả về số tài khoản vừa tạo.
 */
export function ensureDoctorAccounts() {
  running = running.catch(() => 0).then(async () => {
    await DoctorAccountModel.ensureIndexes()
    const list = await doctors()
      .find({ origin: { $exists: true }, verification: 'verified', accountId: { $exists: false }, ...PICKABLE })
      .toArray()
    let created = 0
    for (const doctor of list) if (await createAccountFor(doctor)) created += 1
    return created
  })
  return running
}

/** Gọi sau thao tác làm thay đổi danh bạ; không bao giờ ném lỗi. */
export function ensureDoctorAccountsQuietly() {
  return ensureDoctorAccounts()
    .then((n) => {
      if (n) console.log(`👩‍⚕️ Đã tạo ${n} tài khoản bác sĩ mới`)
      return n
    })
    .catch((error) => {
      console.error('❌ Lỗi tạo tài khoản bác sĩ:', error.message || error)
      return 0
    })
}

/**
 * Tên + ảnh của mọi tài khoản bác sĩ theo hồ sơ trong danh bạ (gọi sau khi đồng bộ danh bạ lấy ảnh mới).
 * Trả về số tài khoản đã cập nhật.
 */
export async function syncDoctorUsers() {
  const list = await users()
    .find({ role: DOCTOR_ROLE, doctorId: { $exists: true } }, { projection: { name: 1, avatar: 1, doctorId: 1 } })
    .toArray()
  let changed = 0
  for (const user of list) {
    const after = await syncDoctorAvatar(user)
    if (after !== user) changed += 1
  }
  return changed
}

/** Hồ sơ bị xoá: gỡ tài khoản bác sĩ của hồ sơ đó (không đăng nhập được nữa). */
export async function retireDoctorAccount(doctorId) {
  const account = await DoctorAccountModel.retire(doctorId)
  if (account && firebaseAdmin.apps.length) await firebaseAdmin.auth().deleteUser(firebaseUid(account)).catch(() => {})
  if (account?.userId) emitToUser(account.userId, 'account:status', { role: true })
  return account
}

// ---- Đăng nhập ----

// Giới hạn đoán mật khẩu: mỗi IP 10 lần sai cho một tên đăng nhập, 30 lần sai tổng cộng trong 15 phút
const WINDOW = 15 * 60 * 1000
const failures = new Map()
const failCount = (key) => {
  const entry = failures.get(key)
  if (!entry || Date.now() - entry.at > WINDOW) return 0
  return entry.n
}
const addFailure = (key) => {
  const n = failCount(key) + 1
  failures.set(key, { n, at: n === 1 ? Date.now() : failures.get(key).at })
  if (failures.size > 5000) for (const [k, v] of failures) if (Date.now() - v.at > WINDOW) failures.delete(k)
}

const WRONG = 'Tên đăng nhập hoặc mật khẩu chưa đúng.'

/** Kiểm tra tên đăng nhập + mật khẩu, trả Firebase custom token để client đăng nhập. */
export async function loginDoctor({ username, password } = {}, ip = '') {
  const name = String(username || '')
    .trim()
    .toLowerCase()
  if (!name || !password) throw new DirectoryError('Hãy nhập tên đăng nhập và mật khẩu.')
  const keys = [`${ip}|${name}`, `${ip}|*`]
  if (failCount(keys[0]) >= 10 || failCount(keys[1]) >= 30) throw new DirectoryError('Bạn đã nhập sai nhiều lần. Hãy thử lại sau 15 phút.', 429)

  const account = await DoctorAccountModel.findByUsername(name)
  const ok = account ? await checkPassword(password, account.passwordHash) : await checkPassword(password, await DUMMY_HASH)
  if (!account || !ok) {
    keys.forEach(addFailure)
    throw new DirectoryError(WRONG, 401)
  }
  failures.delete(keys[0])

  const user = account.userId ? await users().findOne({ _id: account.userId }) : null
  if (!user || !isDoctorAccount(user)) throw new DirectoryError('Tài khoản bác sĩ này không còn dùng được. Hãy liên hệ quản trị viên.', 403)
  if (user.banned) throw new DirectoryError('Tài khoản của bạn đã bị quản trị viên khoá. Nếu cần, hãy liên hệ quản trị viên.', 403)
  if (!firebaseAdmin.apps.length) throw new DirectoryError('Máy chủ chưa cấu hình Firebase Admin nên chưa đăng nhập được.', 503)

  const token = await firebaseAdmin.auth().createCustomToken(firebaseUid(account), { dfEmail: user.email, dfDoctor: true })
  await DoctorAccountModel.update(account._id, { lastLoginAt: new Date() })
  return { token }
}
// So mật khẩu cả khi không có tên đăng nhập này, để thời gian trả lời không lộ tên nào tồn tại
const DUMMY_HASH = hashPassword(randomBytes(8).toString('hex'))

/** Bác sĩ đổi mật khẩu (bỏ mật khẩu tạm). */
export async function changePassword(user, { currentPassword, newPassword } = {}) {
  if (!isDoctorAccount(user)) throw new DirectoryError('Chỉ tài khoản bác sĩ mới đổi mật khẩu ở đây.', 403)
  const account = await DoctorAccountModel.findByUserId(user._id)
  if (!account) throw new DirectoryError('Không tìm thấy tài khoản bác sĩ của bạn.', 404)
  if (!(await checkPassword(currentPassword, account.passwordHash))) throw new DirectoryError('Mật khẩu hiện tại chưa đúng.')
  const next = String(newPassword || '')
  if (next.length < PASSWORD_MIN) throw new DirectoryError(`Mật khẩu mới cần ít nhất ${PASSWORD_MIN} ký tự.`)
  if (next.length > 72) throw new DirectoryError('Mật khẩu mới dài quá 72 ký tự.')
  if (next === currentPassword) throw new DirectoryError('Mật khẩu mới phải khác mật khẩu hiện tại.')
  await DoctorAccountModel.update(account._id, { passwordHash: await hashPassword(next), passwordChangedAt: new Date() }, { tempPassword: '' })
}

export async function usesTempPassword(user) {
  const account = await DoctorAccountModel.findByUserId(user._id)
  return Boolean(account?.tempPassword)
}

/** Tên và ảnh của tài khoản bác sĩ luôn theo hồ sơ trong danh bạ. Trả về bản ghi users mới nhất. */
export async function syncDoctorAvatar(user) {
  const doctor = user?.doctorId ? await DoctorModel.findById(user.doctorId) : null
  if (!doctor) return user
  const set = {}
  if ((user.avatar || '') !== photoOf(doctor)) set.avatar = photoOf(doctor)
  if (user.name !== doctor.doctor) set.name = doctor.doctor
  if (!Object.keys(set).length) return user
  return (await users().findOneAndUpdate({ _id: user._id }, { $set: { ...set, updatedAt: new Date() } }, { returnDocument: 'after' })) || { ...user, ...set }
}

const syncDoctorUser = async (doctor) => {
  if (!doctor?.accountId) return
  const user = await users().findOne({ _id: toId(doctor.accountId) })
  if (user) await syncDoctorAvatar(user)
}

// ---- Trang Tài khoản bác sĩ ----

const accountInfo = (account) =>
  account && {
    username: account.username,
    usesTempPassword: Boolean(account.tempPassword),
    passwordChangedAt: account.passwordChangedAt || null,
    lastLoginAt: account.lastLoginAt || null
  }

/** GET /v1/doctor-account: hồ sơ của bác sĩ đang đăng nhập (người dùng thường: doctor = null). */
export async function accountOf(user) {
  if (!isDoctorAccount(user)) return { role: 'user', doctor: null, account: null }
  const [doctor, account] = await Promise.all([DoctorModel.findById(user.doctorId), DoctorAccountModel.findByUserId(user._id)])
  return {
    role: doctor ? DOCTOR_ROLE : 'user',
    doctor: doctor ? { ...publicDoctor(doctor), sourcePhotoUrl: doctor.photoUrl || '' } : null,
    account: accountInfo(account)
  }
}

/** Bác sĩ đổi ảnh hồ sơ; photoUrl rỗng = dùng lại ảnh từ nguồn công khai. */
export async function updateOwnPhoto(user, photoUrl) {
  if (!isDoctorAccount(user)) throw new DirectoryError('Chỉ tài khoản bác sĩ mới đổi được ảnh hồ sơ.', 403)
  const url = String(photoUrl || '').trim()
  if (url && !PHOTO_URL.test(url)) throw new DirectoryError('Ảnh không hợp lệ. Hãy tải ảnh lên lại.')
  const doctor = await DoctorModel.update(user.doctorId, { ownPhotoUrl: url })
  if (!doctor) throw new DirectoryError('Không tìm thấy hồ sơ bác sĩ của bạn.', 404)
  await syncDoctorUser(doctor)
  return doctor
}

// ---- Quản trị viên ----

/** Danh sách tài khoản bác sĩ kèm mật khẩu tạm (nếu bác sĩ chưa tự đổi). */
export async function listAccounts() {
  const accounts = await DoctorAccountModel.list()
  const [doctorList, userList] = await Promise.all([
    accounts.length ? doctors().find({ _id: { $in: accounts.map((a) => a.doctorId) } }).toArray() : [],
    accounts.length
      ? users()
        .find({ _id: { $in: accounts.map((a) => a.userId).filter(Boolean) } }, { projection: { banned: 1 } })
        .toArray()
      : []
  ])
  const doctorById = new Map(doctorList.map((d) => [String(d._id), d]))
  const banned = new Set(userList.filter((u) => u.banned).map((u) => String(u._id)))
  return accounts
    .map((a) => {
      const d = doctorById.get(String(a.doctorId))
      return {
        _id: String(a._id),
        ...accountInfo(a),
        tempPassword: a.tempPassword || '',
        createdAt: a.createdAt,
        banned: banned.has(String(a.userId)),
        userId: a.userId ? String(a.userId) : null,
        doctor: d ? { _id: String(d._id), doctor: d.doctor, title: d.title || '', workplace: d.workplace || '', photoUrl: photoOf(d), ownPhoto: Boolean(d.ownPhotoUrl), specialtyLabels: d.specialtyLabels || [], specialty: d.specialty || '' } : null
      }
    })
    .sort((x, y) => (x.doctor?.doctor || x.username).localeCompare(y.doctor?.doctor || y.username, 'vi'))
}

/** Cấp lại mật khẩu tạm (bác sĩ quên mật khẩu). Phiên đang mở của tài khoản đó hết hạn trong vòng một giờ. */
export async function resetPassword(accountId) {
  const account = await DoctorAccountModel.findById(accountId)
  if (!account) throw new DirectoryError('Không tìm thấy tài khoản bác sĩ.', 404)
  const tempPassword = newTempPassword()
  await DoctorAccountModel.update(account._id, { passwordHash: await hashPassword(tempPassword), tempPassword, passwordResetAt: new Date() })
  if (firebaseAdmin.apps.length) await firebaseAdmin.auth().revokeRefreshTokens(firebaseUid(account)).catch(() => {})
  return { username: account.username, tempPassword }
}

/** Quản trị viên gỡ ảnh bác sĩ tự đăng (ảnh không phù hợp); hồ sơ quay về ảnh từ nguồn. */
export async function removeOwnPhoto(doctorId, admin) {
  const doctor = await DoctorModel.findById(doctorId)
  if (!doctor) throw new DirectoryError('Không tìm thấy bác sĩ.', 404)
  if (!doctor.ownPhotoUrl) throw new DirectoryError('Bác sĩ này chưa tự đăng ảnh.')
  const updated = await DoctorModel.update(doctor._id, { ownPhotoUrl: '' })
  await syncDoctorUser(updated)
  if (doctor.accountId) {
    await notify([{ userId: doctor.accountId, type: 'doctor_photo_removed', link: '/bac-si', message: 'Quản trị viên đã gỡ ảnh hồ sơ bạn tải lên vì chưa phù hợp. Bạn có thể tải một ảnh chân dung khác.' }], admin)
  }
}

/** Quản trị viên sửa tên bác sĩ: tên tài khoản bác sĩ đổi theo. */
export const syncDoctorAccountProfile = (doctor) => syncDoctorUser(doctor).catch(() => {})

/**
 * Bài đánh giá vừa được công khai (đăng thẳng hoặc được duyệt lần đầu): báo bác sĩ được đánh giá.
 * Không bao giờ ném lỗi.
 */
export async function notifyReviewedDoctor(post, postId) {
  try {
    if (!post?.doctorId) return
    const doctor = await DoctorModel.findById(post.doctorId)
    if (!doctor?.accountId || String(doctor.accountId) === String(post.author?._id)) return
    const stars = Number(post.rating) > 0 ? ` · ${Number(post.rating)}/5 sao` : ''
    const photoHint = photoOf(doctor) ? '' : ' Thêm ảnh hồ sơ để ảnh của bạn hiện trên bài.'
    await notify(
      [{ userId: doctor.accountId, type: 'doctor_review', postId: postId || post._id, message: `Có bài đánh giá mới về bạn: “${titleOf(post)}”${stars}.${photoHint}` }],
      post.author?._id ? { _id: post.author._id, name: post.author.name, avatar: post.author.avatar } : SYSTEM_SENDER
    )
  } catch (error) {
    console.error('❌ Lỗi báo bác sĩ có bài đánh giá mới:', error)
  }
}
