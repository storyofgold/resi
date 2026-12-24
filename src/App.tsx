import { useState, useCallback, useMemo } from 'react'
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

const BTN_BASE: React.CSSProperties = {
  border: '1px solid var(--color-border-strong)',
  background: 'rgba(255,255,255,0.06)',
  color: 'var(--color-text)',
  borderRadius: 'var(--radius-md)',
  padding: '8px 14px',
  fontSize: 13,
  fontWeight: 500,
  transition: 'background 0.15s, border-color 0.15s',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
}

const BTN_PRIMARY: React.CSSProperties = {
  ...BTN_BASE,
  background: 'var(--color-primary)',
  border: '1px solid transparent',
  color: '#fff',
}

const BTN_SUCCESS: React.CSSProperties = {
  ...BTN_BASE,
  background: 'rgba(34,197,94,0.15)',
  border: '1px solid rgba(34,197,94,0.30)',
  color: 'var(--color-success)',
}

const PANEL: React.CSSProperties = {
  background: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  borderRadius: 'var(--radius-xl)',
  padding: '24px',
}

const INPUT_STYLE: React.CSSProperties = {
  background: 'var(--color-bg)',
  border: '1px solid var(--color-border)',
  borderRadius: 'var(--radius-md)',
  padding: '7px 12px',
  color: 'var(--color-text)',
  fontSize: 13,
  outline: 'none',
}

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
  const [status, setStatus] = useState('Menunggu file…')
  const [progress, setProgress] = useState(0)
  const [parsing, setParsing] = useState(false)
  const [search, setSearch] = useState('')
  const [merge, setMerge] = useState(true)
  const [ocrText, setOcrText] = useState('')
  const [libOk] = useState(() => isLibraryReady())

  // Pengaturan Toko & Kota Pengirim untuk Output Excel
  const [selectedStoreId, setSelectedStoreId] = useState('')
  const [manualStore, setManualStore] = useState(false)
  const [kotaPengirim, setKotaPengirim] = useState('')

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

  const handleFiles = useCallback((chosen: File[]) => {
    const pdfs = chosen.filter(f => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))
    if (!pdfs.length) { toast('Hanya file PDF yang diterima.', 'warn'); return }
    setFiles(pdfs)
    toast(`${pdfs.length} file PDF siap.`, 'info')
  }, [toast])

  const handleParse = async () => {
    if (!files.length) { toast('Pilih file dulu.', 'warn'); return }
    if (!libOk) { toast('PDF.js gagal dimuat. Coba refresh halaman.', 'err'); return }

    setParsing(true)
    setProgress(0)
    const parsed: ResiRow[] = []

    for (let i = 0; i < files.length; i++) {
      setStatus(`Memproses ${i + 1}/${files.length}: ${files[i].name}`)
      setProgress(Math.round((i / files.length) * 100))
      try {
        const result = await parsePdfFile(files[i])
        if (result.length) parsed.push(...result)
        else toast(`Tidak ada resi ditemukan: ${files[i].name}`, 'warn')
      } catch (err) {
        console.error(err)
        toast(`Gagal parse: ${files[i].name}`, 'err')
      }
    }

    const adjusted = applyStoreSelection(parsed)
    const nextRows = merge ? [...rows, ...adjusted] : adjusted
    setProgress(100)
    setRows(nextRows)
    syncAutoDetectedStore(nextRows)
    setStatus(`Selesai! ${parsed.length} resi ditemukan.`)
    toast(`${parsed.length} resi berhasil diparsing.`, 'ok')
    setParsing(false)
  }

  const handleParseText = () => {
    const raw = ocrText.trim()
    if (!raw) { toast('Teks kosong.', 'warn'); return }
    const parsed = applyStoreSelection(parseRawText(raw, 'teks-manual'))
    const nextRows = merge ? [...rows, ...parsed] : parsed
    setRows(nextRows)
    syncAutoDetectedStore(nextRows)
    setOcrText('')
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
    setStatus('Menunggu file…')
    setProgress(0)
    if (!manualStore) {
      setSelectedStoreId('')
      setKotaPengirim('')
    }
    toast('Data dibersihkan.', 'info')
  }

  const handleCopyTSV = () => {
    if (!rows.length) { toast('Tidak ada data untuk disalin.', 'warn'); return }
    copyTSV(rows, selectedStore?.name, kotaPengirim)
    toast('TSV berhasil disalin ke clipboard.', 'ok')
  }

  const handleExportXlsx = () => {
    if (!rows.length) { toast('Tidak ada data untuk diekspor.', 'warn'); return }
    const fname = exportXlsx(rows, {
      storeName: selectedStore?.name,
      kotaPengirim: kotaPengirim.trim() || selectedStore?.kota,
    })
    toast(`Mengunduh ${fname}`, 'ok')
  }

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'radial-gradient(ellipse 900px 500px at 10% 10%, rgba(1,184,194,0.07), transparent 60%), var(--color-bg)',
      }}
    >
      {/* Header */}
      <header
        style={{
          borderBottom: '1px solid var(--color-border)',
          background: 'rgba(15,17,23,0.85)',
          backdropFilter: 'blur(12px)',
          position: 'sticky',
          top: 0,
          zIndex: 100,
        }}
      >
        <div style={{ maxWidth: 1360, margin: '0 auto', padding: '0 20px', height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Logo />
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-0.02em' }}>Resi PDF Parser</div>
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Hans Logistik · JNE · J&amp;T · J&amp;T Cargo · Lion Parcel</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={BTN_BASE} onClick={handleClear}>Hapus semua</button>
            <button style={BTN_SUCCESS} onClick={handleExportXlsx}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
              Export Excel
            </button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main style={{ maxWidth: 1360, margin: '0 auto', padding: '28px 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>

        <StatsBar rows={rows} fileCount={files.length} libOk={libOk} />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, alignItems: 'start' }}>

          <div style={PANEL}>
            <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Upload PDF Resi</h2>
            <DropZone files={files} onFiles={handleFiles} disabled={parsing} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, flexWrap: 'wrap', gap: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer', color: 'var(--color-text-muted)' }}>
                <input
                  type="checkbox"
                  checked={merge}
                  onChange={e => setMerge(e.target.checked)}
                  style={{ accentColor: 'var(--color-primary)', width: 14, height: 14 }}
                />
                Append ke data yang ada
              </label>
              <button
                style={parsing ? { ...BTN_BASE, opacity: 0.6 } : BTN_PRIMARY}
                onClick={handleParse}
                disabled={parsing}
              >
                {parsing ? (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}>
                      <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                    </svg>
                    Memproses…
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                    Parse PDF
                  </>
                )}
              </button>
            </div>
            {parsing && (
              <div style={{ marginTop: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 12, color: 'var(--color-text-muted)' }}>
                  <span>{status}</span>
                  <span>{progress}%</span>
                </div>
                <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                  <div style={{ height: '100%', borderRadius: 2, background: 'var(--color-primary)', width: `${progress}%`, transition: 'width 0.3s ease' }} />
                </div>
              </div>
            )}
            {!parsing && status !== 'Menunggu file…' && (
              <p style={{ marginTop: 12, fontSize: 12, color: 'var(--color-text-muted)' }}>{status}</p>
            )}
          </div>

          <div style={PANEL}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div>
                <h2 style={{ fontSize: 14, fontWeight: 600 }}>Teks OCR</h2>
                <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>Paste teks dari PDF scan</p>
              </div>
              <button style={BTN_BASE} onClick={handleParseText} disabled={!ocrText.trim()}>Parse</button>
            </div>
            <textarea
              value={ocrText}
              onChange={e => setOcrText(e.target.value)}
              placeholder="Paste hasil OCR di sini…"
              style={{
                width: '100%',
                minHeight: 160,
                resize: 'vertical',
                background: 'var(--color-bg)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                padding: '12px',
                color: 'var(--color-text)',
                fontSize: 13,
                fontFamily: 'var(--font-mono)',
                outline: 'none',
                lineHeight: 1.7,
              }}
            />
            <p style={{ marginTop: 8, fontSize: 11, color: 'var(--color-text-faint)', lineHeight: 1.6 }}>
              Gunakan untuk PDF scan yang tidak bisa dibaca otomatis.
            </p>
          </div>
        </div>

        {/* Pengaturan Toko & Output Excel */}
        <div style={{ ...PANEL, padding: '18px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', flex: 1, minWidth: 280 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: '1 1 280px', maxWidth: 380 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 6 }}>
                  Toko Pengirim (17 Toko Hans Logistik)
                  {selectedStore && !manualStore && (
                    <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 9999, background: 'var(--color-primary-dim)', color: 'var(--color-primary)', textTransform: 'none', letterSpacing: 0 }}>
                      Auto-detect
                    </span>
                  )}
                </span>
                <select
                  value={selectedStoreId}
                  onChange={e => handleSelectStore(e.target.value)}
                  style={{ ...INPUT_STYLE, width: '100%', cursor: 'pointer' }}
                >
                  <option value="">Otomatis dari resi (per baris)</option>
                  {STORES.map(s => (
                    <option key={s.id} value={s.id} style={{ background: '#161b22', color: '#fff' }}>
                      {s.name} ({s.id})
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: '0 1 210px', minWidth: 160 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Kota Pengirim
                </span>
                <input
                  type="text"
                  value={kotaPengirim}
                  onChange={e => handleKotaChange(e.target.value)}
                  placeholder={selectedStore ? selectedStore.kota : 'Otomatis ikut toko'}
                  style={{ ...INPUT_STYLE, width: '100%' }}
                />
              </label>
            </div>

            {exportPreviewName && (
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)', textAlign: 'right' }}>
                <div style={{ fontSize: 11, color: 'var(--color-text-faint)' }}>File output Excel</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--color-text)' }}>
                  {exportPreviewName}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Hasil Parsing */}
        <div id="hasil" style={PANEL}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 style={{ fontSize: 14, fontWeight: 600 }}>Hasil Parsing</h2>
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                {rows.length > 0 ? `${rows.length} resi · Klik sel untuk edit · Klik badge COD/Non-COD untuk toggle` : 'Belum ada data'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-faint)" strokeWidth="2" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
                  <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                </svg>
                <input
                  placeholder="Cari resi…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  style={{ ...INPUT_STYLE, padding: '7px 12px 7px 32px', width: 200, transition: 'border-color 0.15s' }}
                />
              </div>
              <button style={BTN_BASE} onClick={handleCopyTSV}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                Copy TSV
              </button>
              <button style={BTN_SUCCESS} onClick={handleExportXlsx}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
                Export Excel
              </button>
            </div>
          </div>
          <ResultTable rows={rows} search={search} onUpdate={handleUpdateRow} onDelete={handleDeleteRow} />
        </div>

        <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--color-text-faint)', paddingBottom: 16 }}>
          Resi PDF Parser · Hans Logistik
        </p>
      </main>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <Toast toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
