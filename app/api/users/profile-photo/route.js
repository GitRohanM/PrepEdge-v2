import { NextResponse } from 'next/server'
import path from 'path'
import crypto from 'crypto'
import { mkdir, writeFile } from 'fs/promises'
import { connectDB } from '@/lib/db'
import { User } from '@/lib/models'
import { requireAuth } from '@/lib/middleware'
import { planSummaryFor } from '@/lib/plans'

const MAX_SIZE = 4 * 1024 * 1024
const CLOUDINARY_FOLDER = process.env.CLOUDINARY_FOLDER || 'prepedge/profile-photos'

function extensionFromFile(file) {
  const fileName = String(file?.name || '')
  const ext = path.extname(fileName).toLowerCase()
  if (ext) return ext

  const type = String(file?.type || '')
  if (type === 'image/png') return '.png'
  if (type === 'image/webp') return '.webp'
  if (type === 'image/gif') return '.gif'
  return '.jpg'
}

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET

  if (!cloudName || !apiKey || !apiSecret) return null
  return { cloudName, apiKey, apiSecret }
}

async function uploadToCloudinary(file) {
  const config = getCloudinaryConfig()
  if (!config) return null

  const timestamp = Math.floor(Date.now() / 1000)
  const signaturePayload = `folder=${CLOUDINARY_FOLDER}&timestamp=${timestamp}${config.apiSecret}`
  const signature = crypto.createHash('sha1').update(signaturePayload).digest('hex')

  const form = new FormData()
  form.append('file', file)
  form.append('folder', CLOUDINARY_FOLDER)
  form.append('timestamp', String(timestamp))
  form.append('api_key', config.apiKey)
  form.append('signature', signature)

  const response = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  })

  const data = await response.json()
  if (!response.ok) {
    throw new Error(data?.error?.message || 'Cloud upload failed')
  }

  return data.secure_url || data.url || ''
}

export async function POST(request) {
  const auth = await requireAuth(request, { requireActive: true })
  if (auth.error) return auth.error

  await connectDB()
  const formData = await request.formData()
  const file = formData.get('file')

  if (!file || typeof file === 'string') {
    return NextResponse.json({ success: false, message: 'Image file is required' }, { status: 400 })
  }

  if (!String(file.type || '').startsWith('image/')) {
    return NextResponse.json({ success: false, message: 'Only image uploads are allowed' }, { status: 400 })
  }

  if ((file.size || 0) > MAX_SIZE) {
    return NextResponse.json({ success: false, message: 'Image must be smaller than 4 MB' }, { status: 400 })
  }

  let publicPath = ''

  const cloudinaryPath = await uploadToCloudinary(file).catch(() => '')
  if (cloudinaryPath) {
    publicPath = cloudinaryPath
  } else {
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const extension = extensionFromFile(file)
    const fileName = `${auth.userId}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${extension}`
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'profile-photos')
    const filePath = path.join(uploadDir, fileName)
    publicPath = `/uploads/profile-photos/${fileName}`

    await mkdir(uploadDir, { recursive: true })
    await writeFile(filePath, buffer)
  }

  const user = await User.findByIdAndUpdate(
    auth.userId,
    { $set: { profilePhoto: publicPath } },
    { new: true, runValidators: false }
  ).lean()

  if (user) {
    user.planSummary = planSummaryFor(user);
  }

  return NextResponse.json({ success: true, profilePhoto: publicPath, user })
}
