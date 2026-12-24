import type { ResiRow } from '../types'
import { formatIDR } from '../lib/parser'

interface Props {
  rows: ResiRow[]
  search: string
  onUpdate: (id: string, patch: Partial<ResiRow>) => void
  onDelete: (id: string) => void
}

const COLS = [
  { key: '#',                label: '#',             align: 'right'  },
  { key: 'ekspedisi',        label: 'Ekspedisi',     align: 'left'   },
  { key: 'waybill',          label: 'No Waybill',    align: 'left'   },
  { key: 'tanggal',          label: 'Waktu Input',   align: 'left'   },
  { key: 'pengirim',         label: 'Nama Pengirim', align: 'left'   },
  { key: 'kotaPengirim',     label: 'Kota Pengirim', align: 'left'   },
  { key: 'penerima',         label: 'Nama Penerima', align: 'left'   },
  { key: 'kecamatan',        label: 'Kecamatan',     align: 'left'   },
  { key: 'biaya',            label: 'Total Biaya',   align: 'right'  },
  { key: 'cod',              label: 'COD',           align: 'right'  },
  { key: 'metodePembayaran', label: 'Pembayaran',    align: 'center' },
  { key: 'aksi',             label: '',              align: 'center' },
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

export default function ResultTable({ rows, search, onUpdate, onDelete }: Props) {
  const filtered = rows.filter(r =>
    !search || Object.values(r).join(' ').toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div style={{ overflowX: 'auto', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 1120, fontSize: 13 }}>
        <thead>
          <tr style={{ background: 'var(--color-bg)', borderBottom: '1px solid var(--color-border-strong)' }}>
            {COLS.map(col => (
              <th
                key={col.key}
                style={{
                  textAlign: col.align,
                  padding: '10px 12px',
                  fontWeight: 600,
                  fontSize: 11,
                  color: 'var(--color-text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  whiteSpace: 'nowrap',
                }}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filtered.length === 0 ? (
            <tr>
              <td
                colSpan={COLS.length}
                style={{
                  textAlign: 'center',
                  padding: '60px 20px',
                  color: 'var(--color-text-faint)',
                  fontSize: 14,
                }}
              >
                {rows.length === 0
                  ? 'Belum ada data. Upload dan parse PDF dulu.'
                  : 'Tidak ada hasil yang cocok dengan pencarian.'}
              </td>
            </tr>
          ) : (
            filtered.map((r, i) => {
              const isCod = r.cod > 0
              return (
                <tr
                  key={r._id}
                  className="animate-fade-in"
                  style={{
                    borderBottom: '1px solid var(--color-border)',
                    transition: 'background 0.1s',
                  }}
                >
                  <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--color-text-faint)', fontVariantNumeric: 'tabular-nums', width: 36 }}>
                    {i + 1}
                  </td>
                  <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                    <span
                      title={r.keterangan}
                      style={{
                        display: 'inline-block',
                        padding: '2px 8px',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: 11,
                        fontWeight: 500,
                        background: 'rgba(255,255,255,0.06)',
                        color: 'var(--color-text-muted)',
                        border: '1px solid var(--color-border)',
                      }}
                    >
                      {r.ekspedisi}
                    </span>
                  </td>
                  <td
                    style={{
                      padding: '10px 12px',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 600,
                      color: 'var(--color-primary)',
                      fontSize: 12,
                      whiteSpace: 'nowrap',
                    }}
                    contentEditable
                    suppressContentEditableWarning
                    onKeyDown={handleEnterBlur}
                    onBlur={e => onUpdate(r._id, { waybill: e.currentTarget.textContent?.trim() ?? '' })}
                  >
                    {r.waybill}
                  </td>
                  <td
                    style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', fontSize: 12, whiteSpace: 'nowrap' }}
                    contentEditable
                    suppressContentEditableWarning
                    onKeyDown={handleEnterBlur}
                    onBlur={e => onUpdate(r._id, { tanggal: e.currentTarget.textContent?.trim() ?? '' })}
                  >
                    {r.tanggal}
                  </td>
                  <td
                    style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}
                    contentEditable
                    suppressContentEditableWarning
                    onKeyDown={handleEnterBlur}
                    onBlur={e => onUpdate(r._id, { pengirim: e.currentTarget.textContent?.trim() ?? '' })}
                  >
                    {r.pengirim}
                  </td>
                  <td
                    style={{ padding: '10px 12px', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}
                    contentEditable
                    suppressContentEditableWarning
                    onKeyDown={handleEnterBlur}
                    onBlur={e => onUpdate(r._id, { kotaPengirim: e.currentTarget.textContent?.trim() ?? '' })}
                  >
                    {r.kotaPengirim}
                  </td>
                  <td
                    style={{ padding: '10px 12px' }}
                    contentEditable
                    suppressContentEditableWarning
                    onKeyDown={handleEnterBlur}
                    onBlur={e => onUpdate(r._id, { penerima: e.currentTarget.textContent?.trim() ?? '' })}
                  >
                    {r.penerima}
                  </td>
                  <td
                    style={{ padding: '10px 12px', color: 'var(--color-text-muted)' }}
                    contentEditable
                    suppressContentEditableWarning
                    onKeyDown={handleEnterBlur}
                    onBlur={e => onUpdate(r._id, { kecamatan: e.currentTarget.textContent?.trim() ?? '' })}
                  >
                    {r.kecamatan}
                  </td>
                  <td
                    style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12, whiteSpace: 'nowrap' }}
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
                  </td>
                  <td
                    style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12, whiteSpace: 'nowrap', color: isCod ? 'var(--color-success)' : 'var(--color-text-faint)' }}
                    contentEditable
                    suppressContentEditableWarning
                    onKeyDown={handleEnterBlur}
                    onBlur={e => {
                      const val = parseDigits(e.currentTarget.textContent ?? '')
                      e.currentTarget.textContent = val > 0 ? formatIDR(val) : '—'
                      onUpdate(r._id, {
                        cod: val,
                        metodePembayaran: val > 0 ? '' : 'Non-COD',
                      })
                    }}
                  >
                    {isCod ? formatIDR(r.cod) : '—'}
                  </td>
                  <td style={{ padding: '10px 12px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      title="Klik untuk toggle COD / Non-COD"
                      onClick={() =>
                        onUpdate(r._id, isCod
                          ? { cod: 0, metodePembayaran: 'Non-COD' }
                          : { cod: r.biaya, metodePembayaran: '' })
                      }
                      style={{
                        display: 'inline-block',
                        padding: '2px 9px',
                        borderRadius: '9999px',
                        fontSize: 11,
                        fontWeight: 600,
                        letterSpacing: '0.03em',
                        background: isCod ? 'var(--color-success-dim)' : 'var(--color-warning-dim)',
                        color: isCod ? 'var(--color-success)' : 'var(--color-warning)',
                        border: `1px solid ${isCod ? 'rgba(34,197,94,0.28)' : 'rgba(245,158,11,0.30)'}`,
                      }}
                    >
                      {isCod ? 'COD' : (r.metodePembayaran || 'Non-COD')}
                    </button>
                  </td>
                  <td style={{ padding: '10px 8px', textAlign: 'center', width: 36 }}>
                    <button
                      type="button"
                      aria-label="Hapus baris"
                      title="Hapus baris"
                      onClick={() => onDelete(r._id)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--color-text-faint)',
                        padding: '4px 6px',
                        borderRadius: 'var(--radius-sm)',
                        lineHeight: 1,
                      }}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}
