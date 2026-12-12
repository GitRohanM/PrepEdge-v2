'use client';
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ProfileAvatar } from '@/components/ui/profile-avatar'

export function ProfilePhotoPicker({ value, onChange, name, square = false, title = 'Profile Photo', description = 'Upload an image from your device.' }) {
  const inputRef = useRef(null)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)

  const openPicker = () => inputRef.current?.click()

  const removePhoto = () => {
    setUploading(true)
    fetch('/api/users/profile', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profilePhoto: '' }),
    })
      .then((response) => response.json())
      .then((data) => {
        if (!data.success) throw new Error(data.message || 'Unable to remove photo')
        setError('')
        onChange?.('', data.user || null)
        if (typeof window !== 'undefined' && data.user) {
          window.dispatchEvent(new CustomEvent('prepedge:user-updated', { detail: data.user }))
        }
      })
      .catch((removeError) => setError(removeError.message || 'Unable to remove photo'))
      .finally(() => setUploading(false))
  }

  const onFileChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Please choose an image smaller than 2 MB.')
      return
    }

    setUploading(true)
    const formData = new FormData()
    formData.append('file', file)

    fetch('/api/users/profile-photo', {
      method: 'POST',
      credentials: 'include',
      body: formData,
    })
      .then((response) => response.json())
      .then((data) => {
        if (!data.success) throw new Error(data.message || 'Upload failed')
        setError('')
        onChange?.(data.profilePhoto || '', data.user || null)
        if (typeof window !== 'undefined' && data.user) {
          window.dispatchEvent(new CustomEvent('prepedge:user-updated', { detail: data.user }))
        }
      })
      .catch((uploadError) => setError(uploadError.message || 'Upload failed'))
      .finally(() => {
        setUploading(false)
        if (inputRef.current) inputRef.current.value = ''
      })
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex items-center gap-4 mb-4">
        <ProfileAvatar src={value} name={name} className="w-20 h-20 text-3xl shadow-sm" square={square} />
        <div>
          <div className="font-bold text-slate-900">{title}</div>
          <p className="text-sm text-slate-500 mt-1">{description}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFileChange} />
        <Button type="button" onClick={openPicker} disabled={uploading}>{uploading ? 'Uploading...' : 'Upload From Device'}</Button>
        {value && (
          <Button type="button" variant="secondary" onClick={removePhoto} disabled={uploading}>
            Remove Photo
          </Button>
        )}
      </div>
      <p className="text-xs text-slate-400 mt-3">Accepted: JPG, PNG, WEBP. Max size: 2 MB.</p>
      {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
    </div>
  )
}
