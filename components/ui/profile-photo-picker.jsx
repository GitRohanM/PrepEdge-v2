'use client';
import { problemClass } from '@/lib/demo/mode'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ProfileAvatar } from '@/components/ui/profile-avatar'
import { fetchWithSession } from '@/lib/fetch-with-session';
import { PHOTO_HELP, PHOTO_TYPES, photoProblem } from '@/lib/accounts/photo-rules';

export function ProfilePhotoPicker({ value, onChange, name, square = false, title = 'Profile photo', description = 'Upload an image from your device.' }) {
  const inputRef = useRef(null)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)

  const openPicker = () => inputRef.current?.click()

  const removePhoto = () => {
    setUploading(true)
    fetchWithSession('/api/users/profile', {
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
    const problem = photoProblem(file)
    if (problem) {
      setError(problem)
      event.target.value = '' // lets the same file be chosen again
      return
    }

    setUploading(true)
    const formData = new FormData()
    formData.append('file', file)

    fetchWithSession('/api/users/profile-photo', {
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
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 dark:bg-slate-900 dark:border-slate-700 p-4">
      <div className="flex items-center gap-4 mb-4">
        <ProfileAvatar src={value} name={name} className="w-20 h-20 flex-none text-3xl" square={square} />
        <div>
          <div className="font-bold text-slate-900 dark:text-slate-100">{title}</div>
          <p className="text-sm text-muted-foreground mt-1">{description}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <input aria-label={title} ref={inputRef} type="file" accept={Object.keys(PHOTO_TYPES).join(',')} className="hidden" onChange={onFileChange} />
        <Button type="button" onClick={openPicker} disabled={uploading}>{uploading ? 'Uploading…' : 'Upload from device'}</Button>
        {value && (
          <Button type="button" variant="secondary" onClick={removePhoto} disabled={uploading}>
            Remove photo
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground mt-3">{PHOTO_HELP}.</p>
      {error && <p role="alert" className={problemClass(error) + ' mt-2'}>{error}</p>}
    </div>
  )
}
