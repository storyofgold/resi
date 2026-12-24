import { useRef, useState } from 'react'

interface Props {
  files: File[]
  onFiles: (files: File[]) => void
  onRemoveFile: (index: number) => void
  disabled?: boolean
  triggerRef?: React.RefObject<HTMLInputElement | null>
}

export default function DropZone({ files, onFiles, onRemoveFile, disabled, triggerRef }: Props) {
  const localRef = useRef<HTMLInputElement>(null)
  const inputRef = triggerRef ?? localRef
  const [dragging, setDragging] = useState(false)

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (disabled) return
    onFiles(Array.from(e.dataTransfer.files))
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    if (!disabled) setDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragging(false)
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        id="pdf-upload-input"
        type="file"
        accept=".pdf,application/pdf"
        multiple
        disabled={disabled}
        className="sr-only"
        onChange={e => {
          const picked = Array.from(e.target.files ?? [])
          if (picked.length) onFiles(picked)
          e.target.value = ''
        }}
      />

      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`flex w-full flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed px-5 py-7 text-center transition-colors sm:py-8 ${
          dragging
            ? 'border-brand-primary bg-brand-100/70'
            : files.length > 0
              ? 'border-brand-200 bg-brand-50/70 hover:border-brand-primary hover:bg-brand-50'
              : 'border-slate-300 bg-slate-50/60 hover:border-brand-primary hover:bg-brand-50/50'
        } disabled:opacity-60`}
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-brand-primary shadow-xs ring-1 ring-slate-200/80">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <polyline points="9 15 12 12 15 15" />
          </svg>
        </span>

        {files.length === 0 ? (
          <div>
            <p className="text-sm font-semibold text-brand-dark">
              Tarik file PDF ke sini atau klik untuk memilih
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Mendukung banyak PDF sekaligus (Autokirim, J&amp;T Official, Lion Parcel Official)
            </p>
          </div>
        ) : (
          <div>
            <p className="text-sm font-semibold text-brand-dark">
              {files.length === 1 ? files[0].name : `${files.length} file PDF siap diproses`}
            </p>
            <p className="mt-0.5 text-xs text-brand-700">
              Klik atau tarik file lagi untuk mengganti pilihan
            </p>
          </div>
        )}
      </button>

      {files.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Daftar file PDF terpilih">
          {files.map((f, idx) => (
            <li
              key={`${f.name}-${f.size}-${idx}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 py-1 pl-2.5 pr-1 text-xs font-medium text-slate-700"
            >
              <span className="max-w-[200px] truncate sm:max-w-[260px]" title={f.name}>
                {f.name}
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onRemoveFile(idx)}
                aria-label={`Hapus file ${f.name}`}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
