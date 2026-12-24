import type { ResiRow } from '../types'
import { todayISO } from './parser'

const HEADERS = [
  'NO',
  'NO WAYBILL',
  'WAKTU INPUT',
  'NAMA PENGIRIM',
  'KOTA PENGIRIM',
  'NAMA PENERIMA',
  'KECAMATAN PENERIMA',
  'TOTAL BIAYA',
  'COD',
  'METODE PEMBAYARAN',
]

function rowValues(r: ResiRow, i: number, storeName?: string, kotaPengirim?: string) {
  return [
    i + 1,
    r.waybill,
    r.tanggal,
    r.pengirim || storeName || '',
    r.kotaPengirim || kotaPengirim || '',
    r.penerima,
    r.kecamatan,
    r.biaya,
    r.cod > 0 ? r.cod : '',
    r.metodePembayaran,
  ]
}

export function exportCSV(rows: ResiRow[], storeName?: string, kotaPengirim?: string): void {
  const body = rows.map((r, i) =>
    rowValues(r, i, storeName, kotaPengirim)
      .map(v => `"${String(v).replace(/"/g, '""')}"`)
      .join(',')
  )
  const csv = [HEADERS.join(','), ...body].join('\r\n')
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })),
    download: `resi_${todayISO()}.csv`,
  })
  a.click()
  URL.revokeObjectURL(a.href)
}

export function copyTSV(rows: ResiRow[], storeName?: string, kotaPengirim?: string): void {
  const body = rows.map((r, i) => rowValues(r, i, storeName, kotaPengirim).join('\t'))
  navigator.clipboard.writeText([HEADERS.join('\t'), ...body].join('\n'))
}
