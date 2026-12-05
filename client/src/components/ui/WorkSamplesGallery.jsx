import { useEffect, useRef, useState } from 'react'
import { ExternalLink, FileText, Pencil, Trash2, X } from 'lucide-react'

export default function WorkSamplesGallery({ samples = [], compact = false, onDelete, onEdit }) {
  const [previewImage, setPreviewImage] = useState(null)
  const [workTypeFilter, setWorkTypeFilter] = useState('all')
  const closeButton = useRef(null)
  const workTypes = [...new Set(samples.map((sample) => sample.taskType).filter(Boolean))]
  const visibleSamples = workTypeFilter === 'all'
    ? samples
    : samples.filter((sample) => sample.taskType === workTypeFilter)

  useEffect(() => {
    if (!previewImage) return undefined
    closeButton.current?.focus()
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setPreviewImage(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [previewImage])

  if (!samples.length) {
    return compact ? null : (
      <p className="rounded-xl border border-dashed border-gray-200 px-4 py-8 text-center text-sm text-gray-400">
        No public work samples yet.
      </p>
    )
  }

  return (
    <>
      {!compact && workTypes.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filter samples by work type">
          {['all', ...workTypes].map((workType) => (
            <button key={workType} type="button" aria-pressed={workTypeFilter === workType}
              onClick={() => setWorkTypeFilter(workType)}
              className={`rounded-full border px-3 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${workTypeFilter === workType ? 'border-primary bg-primary text-white' : 'border-gray-200 text-gray-600 hover:border-primary dark:border-gray-600 dark:text-gray-300'}`}>
              {workType === 'all' ? 'All work types' : workType}
            </button>
          ))}
        </div>
      )}
      {visibleSamples.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-200 px-4 py-8 text-center text-sm text-gray-400">
          No samples for this work type yet.
        </p>
      ) : (
      <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
        {visibleSamples.map((sample) => (
          <article key={sample._id} className={`min-w-0 overflow-hidden rounded-xl border border-gray-200 ${compact ? 'p-2' : 'p-3'}`}>
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-gray-800">{sample.title}</h3>
                <p className="text-xs text-primary">{sample.taskType}</p>
              </div>
              {(onEdit || onDelete) && (
                <div className="flex shrink-0 items-center gap-1">
                  {onEdit && (
                    <button type="button" onClick={() => onEdit(sample)}
                      className="rounded p-1 text-gray-500 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      aria-label={`Edit ${sample.title}`}>
                      <Pencil size={14} />
                    </button>
                  )}
                  {onDelete && (
                <button type="button" onClick={() => onDelete(sample)}
                  className="shrink-0 rounded p-1 text-red-500 hover:bg-red-50" aria-label={`Delete ${sample.title}`}>
                  <Trash2 size={15} />
                </button>
                  )}
                </div>
              )}
            </div>

            {sample.description && !compact && (
              <p className="mb-2 text-xs text-gray-500">{sample.description}</p>
            )}

            {sample.sampleType === 'video' && (
              <video controls preload="metadata" poster={sample.thumbnailUrl || undefined}
                className={`w-full rounded-lg bg-black ${compact ? 'max-h-32' : ''}`} onClick={(event) => event.stopPropagation()}>
                <source src={sample.fileUrl} type={sample.mimeType || undefined} />
                Your browser does not support video playback.
              </video>
            )}
            {sample.sampleType === 'image' && (
              <button type="button" onClick={(event) => { event.stopPropagation(); setPreviewImage(sample) }}
                className="block w-full overflow-hidden rounded-lg" aria-label={`Preview ${sample.title}`}>
                <img src={sample.fileUrl} alt={sample.title} loading="lazy"
                  className={`${compact ? 'max-h-28' : 'max-h-64'} w-full object-cover`} />
              </button>
            )}
            {sample.sampleType === 'document' && (
              <a href={sample.fileUrl} target="_blank" rel="noopener noreferrer"
                onClick={(event) => event.stopPropagation()}
                className="flex items-center gap-2 rounded-lg bg-gray-50 p-3 text-sm text-primary hover:underline">
                <FileText size={17} /> View / Download {sample.mimeType?.includes('wordprocessingml') ? 'DOCX' : 'PDF'}
              </a>
            )}
            {sample.sampleType === 'audio' && (
              <audio controls preload="metadata" src={sample.fileUrl} className="w-full" aria-label={sample.title} />
            )}
            {sample.sampleType === 'link' && (
              <a href={sample.fileUrl} target="_blank" rel="noopener noreferrer"
                onClick={(event) => event.stopPropagation()}
                className="flex items-center gap-2 rounded-lg bg-gray-50 p-3 text-sm text-primary hover:underline">
                <ExternalLink size={16} /> Open external sample
              </a>
            )}
            {sample.toolsUsed && !compact && (
              <p className="mt-2 text-xs text-gray-500">Tools: {sample.toolsUsed}</p>
            )}
          </article>
        ))}
      </div>
      )}

      {previewImage && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
          role="dialog" aria-modal="true" aria-label={previewImage.title}
          onClick={() => setPreviewImage(null)}>
          <button type="button" onClick={() => setPreviewImage(null)}
            ref={closeButton}
            className="absolute right-4 top-4 rounded-full bg-white p-2 text-gray-800" aria-label="Close image preview">
            <X size={20} />
          </button>
          <img src={previewImage.fileUrl} alt={previewImage.title}
            className="max-h-[90vh] max-w-full rounded-lg object-contain"
            onClick={(event) => event.stopPropagation()} />
        </div>
      )}
    </>
  )
}
