import { useState, useCallback, useMemo, useRef } from 'react'
import type { ResiRow } from './types'
import { parsePdfFile, parseRawText, isLibraryReady } from './lib/parser'
import { STORES, getStoreById } from './lib/stores'
import { copyTSV } from './lib/export'
import { exportXlsx, buildExportFilename } from './lib/exportXlsx'
import { useToast } from './hooks/useToast'

import Logo from './components/Logo'
import Toast from './components/Toast'
import DropZone from './components/DropZone'
import StatsBar from './components/StatsBar'
import ResultTable from './components/ResultTable'

function pickMajorityStoreId(rows: ResiRow[]): string {
  const counts: Record<string, number> = {}
  for (const r of rows) {
    if (r.tokoId) counts[r.tokoId] = (counts[r.tokoId] || 0) + 1
  }
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
  return top ? top[0] : ''
}

export default function App() {
  const [files, setFiles] = useState<File[]>([])
  const [rows, setRows] = useState<ResiRow[]>([])
  const [status, setStatus] = useState('')
  const [errorBanner, setErrorBanner] = useState('')
  const [progress, setProgress] = useState(0)
  const [parsing, setParsing] = useState(false)
  const [search, setSearch] = useState('')
  const [merge, setMerge] = useState(true)
  const [ocrText, setOcrText] = useState('')
  const [ocrOpenMobile, setOcrOpenMobile] = useState(false)
  const [libOk] = useState(() => isLibraryReady())

  // Pengaturan Toko & Kota Pengirim untuk Output Excel
  const [selectedStoreId, setSelectedStoreId] = useState('')
  const [manualStore, setManualStore] = useState(false)
  const [kotaPengirim, setKotaPengirim] = useState('')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toasts, toast, dismiss } = useToast()

  const selectedStore = useMemo(() => getStoreById(selectedStoreId), [selectedStoreId])

  const exportPreviewName = useMemo(
    () => (rows.length ? buildExportFilename(rows, selectedStore?.name) : ''),
    [rows, selectedStore]
  )

  const handleSelectStore = (storeId: string) => {
    setSelectedStoreId(storeId)
    setManualStore(Boolean(storeId))
    const store = getStoreById(storeId)
    if (store) {
      setKotaPengirim(store.kota)
      setRows(prev =>
        prev.map(r => ({
          ...r,
          pengirim: store.name,
          kotaPengirim: store.kota,
          tokoId: store.id,
        }))
      )
    } else {
      setKotaPengirim('')
    }
  }

  const handleKotaChange = (kota: string) => {
    setKotaPengirim(kota)
    if (kota.trim()) {
      setRows(prev => prev.map(r => ({ ...r, kotaPengirim: kota })))
    }
  }

  const applyStoreSelection = (incoming: ResiRow[]): ResiRow[] => {
    if (manualStore && selectedStore) {
      const kota = kotaPengirim.trim() || selectedStore.kota
      return incoming.map(r => ({
        ...r,
        pengirim: selectedStore.name,
        kotaPengirim: kota,
        tokoId: selectedStore.id,
      }))
    }
    return incoming
  }

  const syncAutoDetectedStore = (allRows: ResiRow[]) => {
    if (manualStore) return
    const detectedId = pickMajorityStoreId(allRows)
    if (!detectedId) return
    const store = getStoreById(detectedId)
    if (!store) return
    setSelectedStoreId(store.id)
    setKotaPengirim(store.kota)
  }

  const handleFiles = useCallback(
    (chosen: File[]) => {
      const pdfs = chosen.filter(f => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))
      if (!pdfs.length) {
        setErrorBanner('File yang dipilih bukan PDF. Pilih file resi berformat .pdf.')
        toast('Hanya file PDF yang diterima.', 'warn')
        return
      }
      setErrorBanner('')
      setFiles(pdfs)
      toast(`${pdfs.length} file PDF siap diproses.`, 'info')
    },
    [toast]
  )

  const handleRemoveFile = useCallback((idx: number) => {
    setFiles(prev => prev.filter((_, i) => i !== idx))
  }, [])

  const handleParse = async () => {
    if (!files.length) {
      toast('Pilih file PDF dulu.', 'warn')
      return
    }
    if (!libOk) {
      setErrorBanner('Mesin pembaca PDF gagal dimuat. Muat ulang halaman atau gunakan kolom Teks OCR di samping.')
      toast('PDF.js gagal dimuat.', 'err')
      return
    }

    setParsing(true)
    setErrorBanner('')
    setProgress(0)
    const parsed: ResiRow[] = []
    const failedFiles: string[] = []
    const emptyFiles: string[] = []

    for (let i = 0; i < files.length; i++) {
      setStatus(`Memproses ${i + 1}/${files.length}: ${files[i].name}`)
      setProgress(Math.round((i / files.length) * 100))
      try {
        const result = await parsePdfFile(files[i])
        if (result.length) parsed.push(...result)
        else emptyFiles.push(files[i].name)
      } catch (err) {
        console.error(err)
        failedFiles.push(files[i].name)
      }
    }

    const adjusted = applyStoreSelection(parsed)
    const nextRows = merge ? [...rows, ...adjusted] : adjusted
    setProgress(100)
    setRows(nextRows)
    syncAutoDetectedStore(nextRows)

    if (failedFiles.length || emptyFiles.length) {
      const parts: string[] = []
      if (failedFiles.length) parts.push(`Gagal dibaca: ${failedFiles.join(', ')}`)
      if (emptyFiles.length) parts.push(`Tidak ada teks resi terbaca (mungkin PDF scan): ${emptyFiles.join(', ')}`)
      setErrorBanner(`${parts.join('. ')}. Gunakan kolom Teks OCR jika file berupa hasil scan gambar.`)
    }

    setStatus(`Selesai. ${parsed.length} resi terbaca dari ${files.length} file.`)
    if (parsed.length > 0) {
      toast(`${parsed.length} resi berhasil diparsing.`, 'ok')
    } else {
      toast('Tidak ada resi terbaca dari file yang dipilih.', 'warn')
    }
    setParsing(false)
  }

  const handleParseText = () => {
    const raw = ocrText.trim()
    if (!raw) {
      toast('Teks OCR masih kosong.', 'warn')
      return
    }
    const parsed = applyStoreSelection(parseRawText(raw, 'teks-manual'))
    const nextRows = merge ? [...rows, ...parsed] : parsed
    setRows(nextRows)
    syncAutoDetectedStore(nextRows)
    setOcrText('')
    setErrorBanner('')
    toast(`${parsed.length} resi berhasil diparsing dari teks.`, 'ok')
  }

  const handleUpdateRow = useCallback((id: string, patch: Partial<ResiRow>) => {
    setRows(prev => prev.map(r => (r._id === id ? { ...r, ...patch } : r)))
  }, [])

  const handleDeleteRow = useCallback((id: string) => {
    setRows(prev => prev.filter(r => r._id !== id))
  }, [])

  const handleClear = () => {
    setRows([])
    setFiles([])
    setStatus('')
    setErrorBanner('')
    setProgress(0)
    setSearch('')
    if (!manualStore) {
      setSelectedStoreId('')
      setKotaPengirim('')
    }
    toast('Semua data dibersihkan.', 'info')
  }

  const handleCopyTSV = () => {
    if (!rows.length) {
      toast('Tidak ada data untuk disalin.', 'warn')
      return
    }
    copyTSV(rows, selectedStore?.name, kotaPengirim)
    toast('TSV berhasil disalin ke clipboard.', 'ok')
  }

  const handleExportXlsx = () => {
    if (!rows.length) {
      toast('Tidak ada data untuk diekspor.', 'warn')
      return
    }
    const fname = exportXlsx(rows, {
      storeName: selectedStore?.name,
      kotaPengirim: kotaPengirim.trim() || selectedStore?.kota,
    })
    toast(`Mengunduh ${fname}`, 'ok')
  }

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      {/* Header putih identik dengan Navbar hans v2 */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <Logo className="h-7 w-auto shrink-0 sm:h-9" />
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="whitespace-nowrap text-[16px] font-extrabold leading-none tracking-tight text-brand-dark sm:text-2xl">
                HANS <span className="text-brand-primary">LOGISTIK</span>
              </span>
              <span className="hidden border-l border-slate-200 pl-2 text-xs font-semibold text-slate-600 sm:inline">
                Resi Parser
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleClear}
              disabled={rows.length === 0 && files.length === 0}
              aria-label="Hapus semua data"
              title="Hapus semua data"
              className="btn-raised-quiet inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-slate-300 disabled:opacity-45 sm:w-auto sm:px-4 sm:text-sm sm:font-semibold"
            >
              <svg className="sm:hidden" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              <span className="hidden sm:inline">Hapus Semua</span>
            </button>
            <button
              type="button"
              onClick={handleExportXlsx}
              disabled={rows.length === 0}
              className="btn-raised inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand-dark px-3 text-xs font-semibold text-white hover:bg-brand-primary disabled:bg-slate-300 sm:gap-2 sm:px-4 sm:text-sm"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span className="sm:hidden">Excel</span>
              <span className="hidden sm:inline">Export Excel</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Judul halaman operasional */}
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-dark sm:text-3xl">
            Resi PDF Parser
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ekstrak resi PDF Autokirim (JNE, J&amp;T, J&amp;T Cargo, Lion Parcel), J&amp;T Official, dan Lion Parcel Official ke rekap Excel Hans Logistik.
          </p>
        </div>

        {/* Error state (PDF.js gagal load atau file gagal parse) */}
        {(!libOk || errorBanner) && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <svg className="mt-0.5 shrink-0 text-red-600" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>
                {!libOk
                  ? 'Mesin PDF.js gagal dimuat. Muat ulang halaman atau tempel teks resi lewat kolom Teks OCR.'
                  : errorBanner}
              </span>
            </div>
            {errorBanner && (
              <button
                type="button"
                onClick={() => setErrorBanner('')}
                aria-label="Tutup pesan error"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-700 hover:bg-red-100"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        )}

        {/* Ringkasan metrik nyata */}
        <StatsBar rows={rows} fileCount={files.length} />

        {/* Area Input Asimetris (RHYTHM 2): Upload PDF utama (7 kol) + Teks OCR pendamping (5 kol) */}
        <section aria-label="Input resi" className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-5">
          <div className="card p-5 sm:p-6 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-brand-dark">Upload PDF Resi</h2>
                <p className="text-xs text-slate-600">
                  Mendukung file satuan maupun PDF gabungan banyak halaman.
                </p>
              </div>
              {status && !parsing && (
                <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                  {status}
                </span>
              )}
            </div>

            <DropZone
              files={files}
              onFiles={handleFiles}
              onRemoveFile={handleRemoveFile}
              disabled={parsing}
              triggerRef={fileInputRef}
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <label
                htmlFor="merge-rows-checkbox"
                className="inline-flex min-h-11 items-center gap-2.5 text-sm font-medium text-slate-700"
              >
                <input
                  id="merge-rows-checkbox"
                  type="checkbox"
                  checked={merge}
                  onChange={e => setMerge(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-brand-primary"
                />
                Gabung dengan data yang sudah ada
              </label>

              <button
                type="button"
                onClick={handleParse}
                disabled={parsing || files.length === 0}
                className="btn-raised inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:bg-slate-300"
              >
                {parsing ? (
                  <>
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                    </svg>
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                    <span>Parse PDF</span>
                  </>
                )}
              </button>
            </div>

            {/* Loading state dengan progress bar jelas */}
            {parsing && (
              <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50/70 p-3" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold text-brand-700">
                  <span className="truncate">{status}</span>
                  <span className="shrink-0 tabular-nums">{progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-brand-200/70">
                  <div
                    className="h-full rounded-full bg-brand-primary transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Teks OCR: terbuka di desktop, collapsible di mobile agar tabel tidak terdorong jauh */}
          <div className="card p-5 sm:p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-brand-dark">Teks OCR Manual</h2>
                <p className="text-xs text-slate-600">Cadangan untuk resi scan gambar</p>
              </div>
              <button
                type="button"
                aria-expanded={ocrOpenMobile}
                aria-controls="ocr-panel-body"
                onClick={() => setOcrOpenMobile(v => !v)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-brand-dark lg:hidden"
              >
                {ocrOpenMobile ? 'Tutup' : 'Buka'}
              </button>
            </div>

            <div id="ocr-panel-body" className={`mt-4 ${ocrOpenMobile ? 'block' : 'hidden lg:block'}`}>
              <label htmlFor="ocr-textarea" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Tempel teks hasil scan resi
              </label>
              <textarea
                id="ocr-textarea"
                value={ocrText}
                onChange={e => setOcrText(e.target.value)}
                placeholder="Tempel teks resi dari hasil scan PDF di sini..."
                rows={5}
                className="field min-h-[126px] resize-y font-mono text-xs leading-relaxed"
              />
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={handleParseText}
                  disabled={!ocrText.trim()}
                  className="btn-raised-quiet inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:border-brand-primary disabled:opacity-45"
                >
                  Parse Teks
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Panel Rekap Toko + Hasil Parsing */}
        <section id="hasil" aria-label="Hasil parsing dan pengaturan Excel" className="card overflow-hidden">
          {/* Bar Pengaturan Toko & Output Excel */}
          <div className="border-b border-slate-200/80 bg-brand-50/60 px-4 py-4 sm:px-6">
            <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-12">
              <div className="md:col-span-5">
                <div className="mb-1.5 flex items-center gap-2">
                  <label htmlFor="store-select" className="text-xs font-semibold text-brand-dark">
                    Toko Pengirim (17 Toko Hans Logistik)
                  </label>
                  {selectedStore && !manualStore && (
                    <span className="rounded-md border border-brand-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                      Auto-detect
                    </span>
                  )}
                </div>
                <select
                  id="store-select"
                  value={selectedStoreId}
                  onChange={e => handleSelectStore(e.target.value)}
                  className="field min-h-11"
                >
                  <option value="">Otomatis dari resi (per baris)</option>
                  {STORES.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label htmlFor="kota-pengirim-input" className="mb-1.5 block text-xs font-semibold text-brand-dark">
                  Kota Pengirim
                </label>
                <input
                  id="kota-pengirim-input"
                  type="text"
                  value={kotaPengirim}
                  onChange={e => handleKotaChange(e.target.value)}
                  placeholder={selectedStore ? selectedStore.kota : 'Otomatis ikut toko'}
                  className="field min-h-11"
                />
              </div>

              <div className="md:col-span-4 md:text-right">
                <p className="text-xs font-medium text-slate-600">Preview Nama File Excel</p>
                <p
                  className="mt-1 truncate font-mono text-xs font-semibold text-brand-dark"
                  title={exportPreviewName || 'Belum ada data'}
                >
                  {exportPreviewName || 'Rekap [Nama Toko] [DD-MM-YYYY].xlsx'}
                </p>
              </div>
            </div>
          </div>

          {/* Toolbar Pencarian & Aksi Ekspor */}
          <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h2 className="text-base font-bold text-brand-dark">Hasil Parsing</h2>
              <p className="text-xs text-slate-600">
                {rows.length > 0
                  ? `${rows.length} resi siap diperiksa. Klik sel untuk mengedit atau klik status COD untuk mengubah.`
                  : 'Tabel rekap akan muncul di sini setelah proses parsing.'}
              </p>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-56">
                <label htmlFor="search-resi" className="sr-only">
                  Cari resi, penerima, atau kecamatan
                </label>
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
                <input
                  id="search-resi"
                  type="search"
                  placeholder="Cari waybill, penerima..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="field min-h-11 pl-9"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyTSV}
                  disabled={rows.length === 0}
                  className="btn-raised-quiet inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:border-slate-300 disabled:opacity-45 sm:flex-initial"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect width="14" height="14" x="8" y="8" rx="2" />
                    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                  </svg>
                  Copy TSV
                </button>

                <button
                  type="button"
                  onClick={handleExportXlsx}
                  disabled={rows.length === 0}
                  className="btn-raised inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-dark px-4 text-sm font-semibold text-white hover:bg-brand-primary disabled:bg-slate-300 sm:flex-initial"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Export Excel
                </button>
              </div>
            </div>
          </div>

          <ResultTable
            rows={rows}
            search={search}
            onUpdate={handleUpdateRow}
            onDelete={handleDeleteRow}
            onClearSearch={() => setSearch('')}
            onOpenPicker={() => fileInputRef.current?.click()}
          />
        </section>
      </main>

      <footer className="mt-auto border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-semibold text-brand-dark">
            <Logo className="h-5 w-auto" />
            <span>PT HANS LOGISTIK INDONESIA</span>
          </div>
          <p>Resi PDF Parser · Format Rekap Laporan Hans Logistik</p>
        </div>
      </footer>

      <Toast toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
