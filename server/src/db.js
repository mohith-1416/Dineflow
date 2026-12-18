import mongoose from 'mongoose'
import { config } from './config.js'
import dotenv from 'dotenv'

export async function connectDatabase() {
  await mongoose.connect(process.env.MONGODB_URI)
  console.log(`MongoDB connected (${mongoose.connection.name})`)
}

export async function closeDatabase() {
  await mongoose.disconnect()
}
