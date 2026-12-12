import express from 'express'
import { doctorController } from '~/controllers/doctor'

const Router = express.Router()

Router.get('/ranking', doctorController.getRanking)
Router.get('/search', doctorController.search)
Router.get('/profile/:id', doctorController.getProfile)
Router.get('/posts', doctorController.getPosts)

export const doctorRoutes = Router

// Danh bạ bệnh viện (công khai)
export const facilityRoutes = express.Router()
facilityRoutes.get('/', doctorController.listFacilities)
