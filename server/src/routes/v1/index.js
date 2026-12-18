import express from 'express'
import { StatusCodes } from 'http-status-codes'
import { loginRouter } from './loginRouters.js'
import { userRouter } from './userRouters.js'
import { postRouter } from './createPostRouters.js'
import { friendRouter } from './friendRouters.js'
import { notiRouter } from './notificationRouters.js'
import { topRankRouter } from './topRankRouters.js'
import { messagesRoute } from './messageRouters.js'
import { doctorRoutes, facilityRoutes } from './doctorRouters.js'
import { contactRouter } from './contactRouters.js'
import { adminRouter } from './adminRouters.js'
import { assistantRouter } from './assistantRouters.js'
import { doctorAccountRouter } from './doctorAccountRouters.js'
const router = express.Router()

router.get('/status', (req, res) => {
  res.status(StatusCodes.OK).json({
    message: 'API is running'
  })
})

router.use('/login', loginRouter)
router.use('/users', userRouter)
router.use('/posts', postRouter)
router.use('/friends', friendRouter)
router.use('/notifications', notiRouter)
router.use('/ranking', topRankRouter )
router.use('/messages', messagesRoute)
router.use('/doctors', doctorRoutes)
router.use('/facilities', facilityRoutes)
router.use('/contacts', contactRouter)
router.use('/admin', adminRouter)
router.use('/assistant', assistantRouter)
router.use('/doctor-account', doctorAccountRouter)

export const APIs_v1 = router