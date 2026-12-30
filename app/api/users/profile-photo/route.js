import { after, NextResponse } from 'next/server'
import path from 'path'
import crypto from 'crypto'
import { mkdir, writeFile } from 'fs/promises'
import { applyRouteRateLimit } from '@/lib/api'
import { deletePhoto, uploadPhoto } from '@/lib/accounts/cloud-photos'
import { connectDB } from '@/lib/db'
import { User } from '@/lib/models'
import { requireAuth } from '@/lib/middleware'
import { logError } from '@/lib/logger'
import { PHOTO_TYPES, photoProblem } from '@/lib/accounts/photo-rules'
import { planSummaryFor } from '@/lib/payments/plans'
import { practiceRole } from '@/lib/practice/practice-roles'

const unavailable = () => NextResponse.json({ success: false, message: 'Photo uploads aren’t available right now, so your photo hasn’t changed. Please try again later.' }, { status: 503 })

export async function POST(request) {
  const auth = await requireAuth(request, { requireActive: true })
  if (auth.error) return auth.error

  const limited = await applyRouteRateLimit(request, 'users:photo', {
    subject: auth.userId, limit: 20, windowMs: 60 * 60 * 1000, message: 'You’ve changed your photo many times in the last hour. Please try again later.',
  })
  if (limited) return limited
  await connectDB()
  const file = (await request.formData().catch(() => null))?.get('file')

  if (!file || typeof file === 'string') {
    return NextResponse.json({ success: false, message: 'Image file is required' }, { status: 400 })
  }

  const problem = photoProblem(file)
  if (problem) return NextResponse.json({ success: false, message: problem }, { status: 400 })

  let publicPath = ''

  const cloudinaryPath = await uploadPhoto(file).catch(error => {
    logError('users.photo_upload_failed', { message: error.message })
    return ''
  })
  if (cloudinaryPath) {
    publicPath = cloudinaryPath
  } else if (process.env.NODE_ENV === 'production') {
    // Vercel can't keep files, so live photos need Cloudinary. This computer's folder is only for development.
    return unavailable()
  } else {
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const fileName = `${auth.userId}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${PHOTO_TYPES[file.type]}`
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'profile-photos')
    const filePath = path.join(uploadDir, fileName)
    publicPath = `/uploads/profile-photos/${fileName}`

    try {
      await mkdir(uploadDir, { recursive: true })
      await writeFile(filePath, buffer)
    } catch (error) {
      logError('users.photo_save_failed', { message: error.message })
      return unavailable()
    }
  }

  const before = await User.findByIdAndUpdate(auth.userId, { $set: { profilePhoto: publicPath } }, { returnDocument: 'before' })
    .select('profilePhoto').lean()
  const user = await User.findById(auth.userId).lean()
  after(() => deletePhoto(before?.profilePhoto))

  if (user) {
    user.planSummary = planSummaryFor(user);
    user.role = practiceRole(user.role);
  }

  return NextResponse.json({ success: true, profilePhoto: publicPath, user })
}
