import { useState } from 'react'
import type { ResiRow } from '../types'
import { formatIDR } from '../lib/parser'

interface Props {
  rows: ResiRow[]
  search: string
  onUpdate: (id: string, patch: Partial<ResiRow>) => void
  onDelete: (id: string) => void
  onClearSearch: () => void
  onOpenPicker: () => void
}

const COLS = [
  { key: '#',                label: '#',             align: 'text-right'  },
  { key: 'ekspedisi',        label: 'Ekspedisi',     align: 'text-left'   },
  { key: 'waybill',          label: 'No Waybill',    align: 'text-left'   },
  { key: 'tanggal',          label: 'Waktu Input',   align: 'text-left'   },
  { key: 'pengirim',         label: 'Nama Pengirim', align: 'text-left'   },
  { key: 'kotaPengirim',     label: 'Kota Pengirim', align: 'text-left'   },
  { key: 'penerima',         label: 'Nama Penerima', align: 'text-left'   },
  { key: 'kecamatan',        label: 'Kecamatan',     align: 'text-left'   },
  { key: 'biaya',            label: 'Total Biaya',   align: 'text-right'  },
  { key: 'cod',              label: 'COD',           align: 'text-right'  },
  { key: 'metodePembayaran', label: 'Pembayaran',    align: 'text-center' },
  { key: 'aksi',             label: '',              align: 'text-center' },
] as const

function parseDigits(text: string): number {
  const digits = text.replace(/[^\d]/g, '')
  return digits ? Number(digits) : 0
}

function handleEnterBlur(e: React.KeyboardEvent<HTMLTableCellElement>) {
  if (e.key === 'Enter') {
    e.preventDefault()
    e.currentTarget.blur()
  }
}

export default function ResultTable({
  rows,
  search,
  onUpdate,
  onDelete,
  onClearSearch,
  onOpenPicker,
}: Props) {
  const [editingMobileId, setEditingMobileId] = useState<string | null>(null)

  const filtered = rows.filter(r =>
    !search || Object.values(r).join(' ').toLowerCase().includes(search.toLowerCase())
  )

  const filteredBiaya = filtered.reduce((s, r) => s + r.biaya, 0)
  const filteredCod = filtered.reduce((s, r) => s + r.cod, 0)

  if (filtered.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-primary">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="9" y1="15" x2="15" y2="15" />
          </svg>
        </div>
        {rows.length === 0 ? (
          <>
            <p className="text-sm font-semibold text-brand-dark">Belum ada data resi</p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600">
              Pilih satu atau beberapa file PDF resi di panel atas, lalu tekan Parse PDF untuk menampilkan rekap siap ekspor.
            </p>
            <button
              type="button"
              onClick={onOpenPicker}
              className="btn-raised-quiet mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:border-brand-primary"
            >
              Pilih File PDF
            </button>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold text-brand-dark">
              Tidak ada resi yang cocok dengan &ldquo;{search}&rdquo;
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Coba kata kunci lain atau bersihkan filter pencarian untuk melihat seluruh {rows.length} resi.
            </p>
            <button
              type="button"
              onClick={onClearSearch}
              className="btn-raised-quiet mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:border-brand-primary"
            >
              Reset Pencarian
            </button>
          </>
        )}
      </div>
    )
  }

  return (
    <>
      {/* Desktop & Tablet: Tabel Data Terstruktur */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[1040px] border-collapse text-[13px]">
          <thead>
            <tr className="table-head border-y border-slate-200/80">
              {COLS.map(col => (
                <th
                  key={col.key}
                  className={`whitespace-nowrap px-3.5 py-3 ${col.align}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((r, i) => {
              const isCod = r.cod > 0
              return (
                <tr key={r._id} className="transition-colors hover:bg-brand-50/45">
                  <td className="w-10 px-3.5 py-3 text-right tabular-nums text-slate-500">
                    {i + 1}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3">
                    <span
                      title={r.keterangan}
                      className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                    >
                      {r.ekspedisi}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3">
                    <div
                      className="editable-cell font-mono text-xs font-semibold text-brand-700"
                      contentEditable
                      suppressContentEditableWarning
                      onKeyDown={handleEnterBlur}
                      onBlur={e => onUpdate(r._id, { waybill: e.currentTarget.textContent?.trim() ?? '' })}
                    >
                      {r.waybill}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3">
                    <div
                      className="editable-cell font-mono text-xs tabular-nums text-slate-700"
                      contentEditable
                      suppressContentEditableWarning
                      onKeyDown={handleEnterBlur}
                      onBlur={e => onUpdate(r._id, { tanggal: e.currentTarget.textContent?.trim() ?? '' })}
                    >
                      {r.tanggal}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3">
                    <div
                      className="editable-cell font-medium text-brand-dark"
                      contentEditable
                      suppressContentEditableWarning
                      onKeyDown={handleEnterBlur}
                      onBlur={e => onUpdate(r._id, { pengirim: e.currentTarget.textContent?.trim() ?? '' })}
                    >
                      {r.pengirim}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3">
                    <div
                      className="editable-cell text-slate-600"
                      contentEditable
                      suppressContentEditableWarning
                      onKeyDown={handleEnterBlur}
                      onBlur={e => onUpdate(r._id, { kotaPengirim: e.currentTarget.textContent?.trim() ?? '' })}
                    >
                      {r.kotaPengirim}
                    </div>
                  </td>
                  <td className="px-3.5 py-3">
                    <div
                      className="editable-cell font-medium text-slate-900"
                      contentEditable
                      suppressContentEditableWarning
                      onKeyDown={handleEnterBlur}
                      onBlur={e => onUpdate(r._id, { penerima: e.currentTarget.textContent?.trim() ?? '' })}
                    >
                      {r.penerima}
                    </div>
                  </td>
                  <td className="px-3.5 py-3">
                    <div
                      className="editable-cell text-slate-600"
                      contentEditable
                      suppressContentEditableWarning
                      onKeyDown={handleEnterBlur}
                      onBlur={e => onUpdate(r._id, { kecamatan: e.currentTarget.textContent?.trim() ?? '' })}
                    >
                      {r.kecamatan}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-right">
                    <div
                      className="editable-cell font-mono text-xs font-semibold tabular-nums text-brand-dark"
                      contentEditable
                      suppressContentEditableWarning
                      onKeyDown={handleEnterBlur}
                      onBlur={e => {
                        const val = parseDigits(e.currentTarget.textContent ?? '')
                        e.currentTarget.textContent = formatIDR(val)
                        onUpdate(r._id, {
                          biaya: val,
                          ...(r.cod > 0 ? { cod: val } : {}),
                        })
                      }}
                    >
                      {formatIDR(r.biaya)}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-right">
                    <div
                      className={`editable-cell font-mono text-xs font-semibold tabular-nums ${
                        isCod ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                      contentEditable
                      suppressContentEditableWarning
                      onKeyDown={handleEnterBlur}
                      onBlur={e => {
                        const val = parseDigits(e.currentTarget.textContent ?? '')
                        e.currentTarget.textContent = val > 0 ? formatIDR(val) : '-'
                        onUpdate(r._id, {
                          cod: val,
                          metodePembayaran: val > 0 ? '' : 'Non-COD',
                        })
                      }}
                    >
                      {isCod ? formatIDR(r.cod) : '-'}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-center">
                    <button
                      type="button"
                      title="Klik untuk ubah COD / Non-COD"
                      onClick={() =>
                        onUpdate(
                          r._id,
                          isCod
                            ? { cod: 0, metodePembayaran: 'Non-COD' }
                            : { cod: r.biaya, metodePembayaran: '' }
                        )
                      }
                      className={`inline-flex min-h-8 items-center rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        isCod
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      {isCod ? 'COD' : r.metodePembayaran || 'Non-COD'}
                    </button>
                  </td>
                  <td className="w-10 px-2 py-3 text-center">
                    <button
                      type="button"
                      aria-label={`Hapus resi ${r.waybill || i + 1}`}
                      title="Hapus baris"
                      onClick={() => onDelete(r._id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        <path d="M10 11v6M14 11v6" />
                      </svg>
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-200 bg-brand-50/70 font-semibold text-brand-dark">
              <td colSpan={8} className="px-3.5 py-3 text-xs uppercase tracking-wide text-brand-dark">
                Total ({filtered.length} resi)
              </td>
              <td className="whitespace-nowrap px-3.5 py-3 text-right font-mono text-xs font-bold tabular-nums text-brand-dark">
                Rp {filteredBiaya.toLocaleString('id-ID')}
              </td>
              <td className="whitespace-nowrap px-3.5 py-3 text-right font-mono text-xs font-bold tabular-nums text-emerald-800">
                Rp {filteredCod.toLocaleString('id-ID')}
              </td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile (<768px): Kartu Reflow Tanpa Horizontal Overflow */}
      <div className="divide-y divide-slate-200/80 md:hidden">
        {filtered.map((r, i) => {
          const isCod = r.cod > 0
          const isEditing = editingMobileId === r._id
          return (
            <article key={r._id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold tabular-nums text-slate-500">#{i + 1}</span>
                    <span className="font-mono text-sm font-bold text-brand-700 break-all">{r.waybill || '(Tanpa waybill)'}</span>
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {r.ekspedisi}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-brand-dark">{r.penerima || '(Tanpa penerima)'}</p>
                  <p className="text-xs text-slate-600">{r.kecamatan || '-'}</p>
                </div>

                <button
                  type="button"
                  aria-label={`Hapus resi ${r.waybill || i + 1}`}
                  onClick={() => onDelete(r._id)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  </svg>
                </button>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl bg-slate-50 p-3 text-xs">
                <div>
                  <dt className="text-slate-600">Pengirim</dt>
                  <dd className="font-medium text-brand-dark">{r.pengirim || '-'}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">Tanggal · Kota</dt>
                  <dd className="font-mono tabular-nums text-slate-700">
                    {r.tanggal} · {r.kotaPengirim || '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-600">Total Biaya</dt>
                  <dd className="font-mono font-bold tabular-nums text-brand-dark">{formatIDR(r.biaya)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">COD</dt>
                  <dd className={`font-mono font-bold tabular-nums ${isCod ? 'text-emerald-700' : 'text-slate-600'}`}>
                    {isCod ? formatIDR(r.cod) : 'Non-COD'}
                  </dd>
                </div>
              </dl>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdate(
                      r._id,
                      isCod
                        ? { cod: 0, metodePembayaran: 'Non-COD' }
                        : { cod: r.biaya, metodePembayaran: '' }
                    )
                  }
                  className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    isCod
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 active:bg-emerald-100'
                      : 'border-amber-200 bg-amber-50 text-amber-800 active:bg-amber-100'
                  }`}
                >
                  {isCod ? 'Status: COD (Tap ubah)' : 'Status: Non-COD (Tap ubah)'}
                </button>
                <button
                  type="button"
                  aria-expanded={isEditing}
                  onClick={() => setEditingMobileId(isEditing ? null : r._id)}
                  className="btn-raised-quiet inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-brand-dark"
                >
                  {isEditing ? 'Selesai' : 'Edit'}
                </button>
              </div>

              {isEditing && (
                <div className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-brand-200 bg-brand-50/40 p-3">
                  <label className="block text-xs font-medium text-slate-700">
                    No Waybill
                    <input
                      type="text"
                      value={r.waybill}
                      onChange={e => onUpdate(r._id, { waybill: e.target.value })}
                      className="field mt-1 font-mono"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Waktu Input (YYYY-MM-DD)
                    <input
                      type="text"
                      value={r.tanggal}
                      onChange={e => onUpdate(r._id, { tanggal: e.target.value })}
                      className="field mt-1 font-mono"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Nama Penerima
                    <input
                      type="text"
                      value={r.penerima}
                      onChange={e => onUpdate(r._id, { penerima: e.target.value })}
                      className="field mt-1"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Kecamatan Penerima
                    <input
                      type="text"
                      value={r.kecamatan}
                      onChange={e => onUpdate(r._id, { kecamatan: e.target.value })}
                      className="field mt-1"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Total Biaya (Rp)
                    <input
                      type="number"
                      inputMode="numeric"
                      value={r.biaya}
                      onChange={e => {
                        const val = Number(e.target.value) || 0
                        onUpdate(r._id, { biaya: val, ...(r.cod > 0 ? { cod: val } : {}) })
                      }}
                      className="field mt-1 font-mono"
                    />
                  </label>
                </div>
              )}
            </article>
          )
        })}

        <div className="flex items-center justify-between bg-brand-50/70 px-4 py-3 text-xs font-bold text-brand-dark">
          <span>Total ({filtered.length} resi)</span>
          <div className="text-right font-mono tabular-nums">
            <div>Biaya: Rp {filteredBiaya.toLocaleString('id-ID')}</div>
            <div className="text-emerald-800">COD: Rp {filteredCod.toLocaleString('id-ID')}</div>
          </div>
        </div>
      </div>
    </>
  )
}
