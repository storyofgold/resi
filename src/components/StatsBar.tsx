import type { ResiRow } from '../types'

interface Props {
  rows: ResiRow[]
  fileCount: number
}

function formatRupiah(n: number): string {
  return 'Rp ' + n.toLocaleString('id-ID')
}

export default function StatsBar({ rows, fileCount }: Props) {
  const totalBiaya = rows.reduce((s, r) => s + r.biaya, 0)
  const totalCOD = rows.reduce((s, r) => s + r.cod, 0)
  const codCount = rows.filter(r => r.cod > 0).length
  const nonCodCount = rows.length - codCount

  return (
    <section aria-label="Ringkasan hasil parsing" className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
      <div className="card flex items-center gap-3.5 p-4 sm:p-5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-primary">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16.5 9.4 7.55 4.24" />
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
            <polyline points="3.29 7 12 12 20.71 7" />
            <line x1="12" y1="22" x2="12" y2="12" />
          </svg>
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-slate-600">Total Resi</p>
          <p className="truncate text-xl font-extrabold tabular-nums text-brand-dark sm:text-2xl">
            {rows.length.toLocaleString('id-ID')}
          </p>
          <p className="truncate text-xs text-slate-600">
            {fileCount > 0 ? `${fileCount} file PDF dipilih` : 'Belum ada file dipilih'}
          </p>
        </div>
      </div>

      <div className="card flex items-center gap-3.5 p-4 sm:p-5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-primary">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
            <polyline points="16 7 22 7 22 13" />
          </svg>
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-slate-600">Total Biaya Kirim</p>
          <p className="truncate text-xl font-extrabold tabular-nums text-brand-dark sm:text-2xl">
            {formatRupiah(totalBiaya)}
          </p>
          <p className="truncate text-xs text-slate-600">
            {rows.length > 0 ? `Dari ${rows.length} paket terbaca` : 'Menunggu hasil parsing'}
          </p>
        </div>
      </div>

      <div className="card flex items-center gap-3.5 p-4 sm:p-5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <span className="text-sm font-extrabold" aria-hidden="true">Rp</span>
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-slate-600">Total Nilai COD</p>
          <p className="truncate text-xl font-extrabold tabular-nums text-brand-dark sm:text-2xl">
            {formatRupiah(totalCOD)}
          </p>
          <p className="truncate text-xs text-slate-600">
            {codCount} COD / DFOD · {nonCodCount} Non-COD
          </p>
        </div>
      </div>
    </section>
  )
}
