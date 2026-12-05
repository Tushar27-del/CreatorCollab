import { useRef, useState } from 'react'
import { FileText, Image, Link2, Music2, Upload, Video } from 'lucide-react'
import Button from './Button'
import { useToast } from '../../context/ToastContext'

const TYPES = [
  { id: 'video', label: 'Video', accept: 'video/mp4,video/webm,video/ogg,video/quicktime', limit: 100, hint: 'MP4, WebM, OGG, MOV · Max 100 MB', icon: Video },
  { id: 'document', label: 'Script (PDF)', accept: 'application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx', limit: 10, hint: 'PDF or DOCX · Max 10 MB', icon: FileText },
  { id: 'image', label: 'Image (Thumbnail / UI-UX)', accept: 'image/jpeg,image/png,image/webp', limit: 5, hint: 'JPG, PNG, WebP · Max 5 MB per image', icon: Image },
  { id: 'link', label: 'Link', limit: 0, hint: 'Figma, Behance, Google Drive, YouTube, or another HTTP(S) URL', icon: Link2 },
  { id: 'audio', label: 'Audio', accept: 'audio/mpeg,audio/wav,audio/x-wav,.mp3,.wav', limit: 20, hint: 'MP3, WAV · Max 20 MB', icon: Music2 },
]

const WORK_TYPES = ['Video Editing', 'Script Writing', 'Thumbnail Design', 'UI/UX Design', 'Voiceover', 'Animation', 'Other']

export default function MultiTypeUploader({
  onSubmit,
  initialWorkType = 'Other',
  allowMultipleImages = false,
  showToolsUsed = false,
  showPublic = false,
  titleRequired = true,
  disabled = false,
  buttonLabel,
}) {
  const { addToast } = useToast()
  const fileInput = useRef(null)
  const [type, setType] = useState('video')
  const [workType, setWorkType] = useState(WORK_TYPES.includes(initialWorkType) ? initialWorkType : 'Other')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [toolsUsed, setToolsUsed] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [files, setFiles] = useState([])
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const selectedType = TYPES.find((item) => item.id === type)

  const chooseFiles = (selected) => {
    const chosen = Array.from(selected || [])
    if (!chosen.length) return
    if ((type !== 'image' || !allowMultipleImages) && chosen.length > 1) {
      addToast('Choose one file for this work type.', 'error')
      return
    }
    if (chosen.length > 10) {
      addToast('Choose up to 10 images at a time.', 'error')
      return
    }
    const invalid = chosen.find((file) => !file.type || file.size <= 0 || file.size > selectedType.limit * 1024 * 1024)
    if (invalid) {
      addToast(`${invalid.name}: choose a supported ${selectedType.label.toLowerCase()} file no larger than ${selectedType.limit} MB.`, 'error')
      return
    }
    setFiles(chosen)
  }

  const changeType = (nextType) => {
    setType(nextType)
    setFiles([])
    setLinkUrl('')
    if (fileInput.current) fileInput.current.value = ''
  }

  const submit = async (event) => {
    event.preventDefault()
    if (type === 'link') {
      try {
        const url = new URL(linkUrl)
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error()
      } catch {
        addToast('Enter a valid HTTP or HTTPS link.', 'error')
        return
      }
    } else if (!files.length) {
      addToast('Choose a file before submitting.', 'error')
      return
    }
    if (titleRequired && !title.trim()) {
      addToast('Enter a title for this work.', 'error')
      return
    }

    setUploading(true)
    setProgress(0)
    try {
      await onSubmit({ type, workType, title: title.trim(), description: description.trim(), toolsUsed: toolsUsed.trim(), files, linkUrl: linkUrl.trim(), isPublic, onProgress: setProgress })
      setTitle('')
      setDescription('')
      setToolsUsed('')
      setLinkUrl('')
      setFiles([])
      if (fileInput.current) fileInput.current.value = ''
    } catch (error) {
      addToast(error.response?.data?.message || error.message || 'Could not submit this work.', 'error')
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={disabled || uploading} className="space-y-4 disabled:opacity-70">
        <legend className="mb-2 text-sm font-semibold text-gray-700 dark:text-gray-200">Choose what you are sharing</legend>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Work type to upload">
          {TYPES.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={type === id} onClick={() => changeType(id)}
              className={`rounded-full border px-3 py-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${type === id ? 'border-primary bg-primary text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-primary dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200'}`}>
              <Icon size={14} className="mr-1 inline" />{label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
            Work type
            <select value={workType} onChange={(event) => setWorkType(event.target.value)} className="input-field mt-1" required>
              {WORK_TYPES.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
            Title
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} required={titleRequired} className="input-field mt-1"
              placeholder={titleRequired ? 'Give this work a title' : 'Give this work a title (optional)'} />
          </label>
        </div>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
          Description (optional)
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} rows={2} className="input-field mt-1 resize-none" />
        </label>
        {showToolsUsed && (
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
            Tools used (optional)
            <input value={toolsUsed} onChange={(event) => setToolsUsed(event.target.value)} maxLength={200} className="input-field mt-1" placeholder="e.g. Premiere Pro, Figma" />
          </label>
        )}

        {type === 'link' ? (
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
            Work URL
            <input type="url" value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} maxLength={2048} required className="input-field mt-1" placeholder="https://..." />
          </label>
        ) : (
          <div onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFiles(event.dataTransfer.files) }}
            className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${dragging ? 'border-primary bg-primary/5' : 'border-gray-300 dark:border-gray-600'}`}>
            <input ref={fileInput} type="file" accept={selectedType.accept} multiple={type === 'image' && allowMultipleImages}
              onChange={(event) => chooseFiles(event.target.files)} className="sr-only"
              aria-label={`Choose ${selectedType.label} file${allowMultipleImages && type === 'image' ? 's' : ''}`} />
            <button type="button" onClick={() => fileInput.current?.click()} className="mx-auto block rounded-lg p-2 text-sm text-gray-600 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-gray-300">
              <Upload className="mx-auto mb-2 text-gray-400" size={28} />
              Click to upload {selectedType.label.toLowerCase()} or drag and drop
            </button>
            <p className="mt-1 text-xs text-gray-400">{selectedType.hint}</p>
            {files.length > 0 && (
              <ul className="mt-3 space-y-1 text-left text-xs text-gray-600 dark:text-gray-300" aria-live="polite">
                {files.map((file, index) => <li key={`${file.name}-${index}`} className="truncate">{file.name} · {(file.size / (1024 * 1024)).toFixed(2)} MB</li>)}
              </ul>
            )}
          </div>
        )}

        {showPublic && (
          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
            <input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} className="accent-primary" />
            Show this sample publicly
          </label>
        )}
        {uploading && (
          <div aria-live="polite" className="space-y-1">
            <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
              <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-xs text-gray-500">{progress ? `Uploading ${progress}%` : 'Uploading...'}</p>
          </div>
        )}
        <Button type="submit" loading={uploading} disabled={disabled || uploading}>
          {buttonLabel || ({ video: 'Upload Video', document: 'Upload Script', image: 'Upload Image', link: 'Add Link', audio: 'Upload Audio' }[type])}
        </Button>
      </fieldset>
    </form>
  )
}
