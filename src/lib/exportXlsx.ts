/**
 * Export ke Excel (.xlsx) menggunakan xlsx-js-style
 * Format sesuai contoh Output Excel (Rekap MDS The Park Mall Sawangan 23-12-2026.xlsx):
 *   Baris 1      : judul merge A1:J1 "BULAN [BULAN] [TAHUN] / [NAMA TOKO]" (fill biru #C9DAF8, bold 20pt)
 *   Baris 2      : header 10 kolom (fill biru #C9DAF8, bold 11pt, wrapText)
 *   Baris 3..N   : data resi (tanggal Excel yyyy-mm-dd, biaya & COD format Rp, COD kosong jika Non-COD)
 *   Baris T..T+1 : TOTAL BIAYA merge A:G (fill biru), H & I =SUM(...) (fill kuning #FFE599, bold 16pt)
 */
import XLSX from 'xlsx-js-style'
import type { ResiRow } from '../types'
import { todayISO } from './parser'

export interface ExportXlsxOptions {
  storeName?: string
  kotaPengirim?: string
  filename?: string
}

const BULAN_INDO = [
  'JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI',
  'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER',
]

const RP_FMT = '[$Rp-421]#,##0;([$Rp-421]#,##0)'
const DATE_FMT = 'yyyy-mm-dd'

const THIN_BORDER = {
  top: { style: 'thin', color: { rgb: '000000' } },
  bottom: { style: 'thin', color: { rgb: '000000' } },
  left: { style: 'thin', color: { rgb: '000000' } },
  right: { style: 'thin', color: { rgb: '000000' } },
}

const FILL_BLUE = { patternType: 'solid', fgColor: { rgb: 'C9DAF8' } }
const FILL_YELLOW = { patternType: 'solid', fgColor: { rgb: 'FFE599' } }

const STYLE_TITLE = {
  font: { name: 'Calibri', sz: 20, bold: true, color: { rgb: '000000' } },
  fill: FILL_BLUE,
  alignment: { horizontal: 'center', vertical: 'center' },
  border: THIN_BORDER,
}

const STYLE_HEADER = {
  font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: '000000' } },
  fill: FILL_BLUE,
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: THIN_BORDER,
}

const STYLE_DATA_CENTER = {
  font: { name: 'Calibri', sz: 11, color: { rgb: '000000' } },
  alignment: { horizontal: 'center', vertical: 'center' },
  border: THIN_BORDER,
}

const STYLE_DATA_LEFT = {
  font: { name: 'Calibri', sz: 11, color: { rgb: '000000' } },
  alignment: { horizontal: 'left', vertical: 'center' },
  border: THIN_BORDER,
}

const STYLE_DATA_DATE = {
  ...STYLE_DATA_CENTER,
  numFmt: DATE_FMT,
}

const STYLE_DATA_RP = {
  ...STYLE_DATA_CENTER,
  numFmt: RP_FMT,
}

const STYLE_TOTAL_LABEL = {
  font: { name: 'Calibri', sz: 16, bold: true, color: { rgb: '000000' } },
  fill: FILL_BLUE,
  alignment: { horizontal: 'center', vertical: 'center' },
  border: THIN_BORDER,
}

const STYLE_TOTAL_VAL = {
  font: { name: 'Calibri', sz: 16, bold: true, color: { rgb: '000000' } },
  fill: FILL_YELLOW,
  alignment: { horizontal: 'center', vertical: 'center' },
  border: THIN_BORDER,
  numFmt: RP_FMT,
}

/** Konversi YYYY-MM-DD ke Excel serial date (epoch 1900, sama dengan LibreOffice/Excel). */
function toExcelDateSerial(ymd: string): number | null {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const utc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Math.round(utc / 86400000) + 25569
}

function parseYMD(ymd: string): { y: number; m: number; d: number } | null {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) }
}

function resolvePeriod(rows: ResiRow[]): { bulan: string; tahun: number; dmy: string } {
  for (const r of rows) {
    const p = parseYMD(r.tanggal)
    if (p) {
      const pad = (n: number) => String(n).padStart(2, '0')
      return {
        bulan: BULAN_INDO[p.m - 1] ?? '',
        tahun: p.y,
        dmy: `${pad(p.d)}-${pad(p.m)}-${p.y}`,
      }
    }
  }
  const now = new Date()
  return {
    bulan: BULAN_INDO[now.getMonth()] ?? '',
    tahun: now.getFullYear(),
    dmy: todayISO(),
  }
}

export function buildExportFilename(rows: ResiRow[], storeName?: string): string {
  const { dmy } = resolvePeriod(rows)
  const label = (storeName || rows[0]?.pengirim || 'Resi')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return `Rekap ${label} ${dmy}.xlsx`
}

function setCell(ws: Record<string, unknown>, r: number, c: number, cell: Record<string, unknown>): void {
  const ref = XLSX.utils.encode_cell({ r, c })
  ws[ref] = cell
}

export function buildWorkbook(rows: ResiRow[], opts: ExportXlsxOptions = {}) {
  const { bulan, tahun } = resolvePeriod(rows)
  const storeName = opts.storeName?.trim() || ''
  const storeLabel = (storeName || rows[0]?.pengirim || '').toUpperCase().trim()
  const judulStr = storeLabel
    ? `BULAN ${bulan} ${tahun} / ${storeLabel}`
    : `BULAN ${bulan} ${tahun}`

  const headers = [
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

  const ws: Record<string, unknown> = {}
  const COL_COUNT = headers.length

  // Baris 0 (Excel Row 1): Judul merged A1:J1
  for (let c = 0; c < COL_COUNT; c++) {
    setCell(ws, 0, c, { v: c === 0 ? judulStr : '', t: 's', s: STYLE_TITLE })
  }

  // Baris 1 (Excel Row 2): Header
  for (let c = 0; c < COL_COUNT; c++) {
    setCell(ws, 1, c, { v: headers[c], t: 's', s: STYLE_HEADER })
  }

  // Baris 2..2+N-1 (Excel Row 3..2+N): Data
  const startExcelRow = 3
  rows.forEach((r, idx) => {
    const rowIdx = 2 + idx
    const pengirim = r.pengirim || storeName
    const kotaPengirim = r.kotaPengirim || opts.kotaPengirim?.trim() || ''
    const serial = toExcelDateSerial(r.tanggal)

    setCell(ws, rowIdx, 0, { v: idx + 1, t: 'n', s: STYLE_DATA_CENTER })
    setCell(ws, rowIdx, 1, { v: String(r.waybill ?? ''), t: 's', s: STYLE_DATA_CENTER })
    setCell(
      ws,
      rowIdx,
      2,
      serial !== null
        ? { v: serial, t: 'n', z: DATE_FMT, s: STYLE_DATA_DATE }
        : { v: r.tanggal, t: 's', s: STYLE_DATA_CENTER }
    )
    setCell(ws, rowIdx, 3, { v: pengirim, t: 's', s: STYLE_DATA_LEFT })
    setCell(ws, rowIdx, 4, { v: kotaPengirim, t: 's', s: STYLE_DATA_CENTER })
    setCell(ws, rowIdx, 5, { v: r.penerima, t: 's', s: STYLE_DATA_CENTER })
    setCell(ws, rowIdx, 6, { v: r.kecamatan, t: 's', s: STYLE_DATA_CENTER })
    setCell(ws, rowIdx, 7, { v: r.biaya, t: 'n', z: RP_FMT, s: STYLE_DATA_RP })

    // COD: nominal jika COD/DFOD, kosong jika Non-COD (sesuai contoh Output Excel)
    if (r.cod > 0) {
      setCell(ws, rowIdx, 8, { v: r.cod, t: 'n', z: RP_FMT, s: STYLE_DATA_RP })
    } else {
      setCell(ws, rowIdx, 8, { v: '', t: 's', s: STYLE_DATA_CENTER })
    }

    // METODE PEMBAYARAN: kosong jika COD, "Non-COD" jika Non-COD
    setCell(ws, rowIdx, 9, { v: r.metodePembayaran ?? '', t: 's', s: STYLE_DATA_CENTER })
  })

  // Baris Total (2 baris merged: T dan T+1)
  const totalRowIdx = 2 + rows.length
  const lastDataExcelRow = startExcelRow + rows.length - 1
  const totalBiaya = rows.reduce((s, r) => s + r.biaya, 0)
  const totalCOD = rows.reduce((s, r) => s + r.cod, 0)

  for (let dr = 0; dr <= 1; dr++) {
    const rr = totalRowIdx + dr
    for (let c = 0; c <= 6; c++) {
      setCell(ws, rr, c, { v: dr === 0 && c === 0 ? 'TOTAL BIAYA' : '', t: 's', s: STYLE_TOTAL_LABEL })
    }
    if (dr === 0) {
      setCell(
        ws,
        rr,
        7,
        rows.length > 0
          ? { t: 'n', f: `SUM(H${startExcelRow}:H${lastDataExcelRow})`, v: totalBiaya, z: RP_FMT, s: STYLE_TOTAL_VAL }
          : { t: 'n', v: 0, z: RP_FMT, s: STYLE_TOTAL_VAL }
      )
      setCell(
        ws,
        rr,
        8,
        rows.length > 0
          ? { t: 'n', f: `SUM(I${startExcelRow}:I${lastDataExcelRow})`, v: totalCOD, z: RP_FMT, s: STYLE_TOTAL_VAL }
          : { t: 'n', v: 0, z: RP_FMT, s: STYLE_TOTAL_VAL }
      )
    } else {
      setCell(ws, rr, 7, { v: '', t: 's', s: STYLE_TOTAL_VAL })
      setCell(ws, rr, 8, { v: '', t: 's', s: STYLE_TOTAL_VAL })
    }
    setCell(ws, rr, 9, { v: '', t: 's', s: STYLE_DATA_CENTER })
  }

  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: totalRowIdx + 1, c: COL_COUNT - 1 },
  })

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: COL_COUNT - 1 } },
    { s: { r: totalRowIdx, c: 0 }, e: { r: totalRowIdx + 1, c: 6 } },
    { s: { r: totalRowIdx, c: 7 }, e: { r: totalRowIdx + 1, c: 7 } },
    { s: { r: totalRowIdx, c: 8 }, e: { r: totalRowIdx + 1, c: 8 } },
    { s: { r: totalRowIdx, c: 9 }, e: { r: totalRowIdx + 1, c: 9 } },
  ]

  ws['!cols'] = [
    { wch: 6 },   // NO
    { wch: 20 },  // NO WAYBILL
    { wch: 14 },  // WAKTU INPUT
    { wch: 28 },  // NAMA PENGIRIM
    { wch: 16 },  // KOTA PENGIRIM
    { wch: 24 },  // NAMA PENERIMA
    { wch: 32 },  // KECAMATAN PENERIMA
    { wch: 18 },  // TOTAL BIAYA
    { wch: 18 },  // COD
    { wch: 18 },  // METODE PEMBAYARAN
  ]

  const rowHeights: { hpt: number }[] = [
    { hpt: 45 }, // Row 1: Judul
    { hpt: 36 }, // Row 2: Header
  ]
  for (let i = 0; i < rows.length; i++) rowHeights.push({ hpt: 20 })
  rowHeights.push({ hpt: 18 }, { hpt: 18 })
  ws['!rows'] = rowHeights

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  return wb
}

export function exportXlsx(rows: ResiRow[], opts: ExportXlsxOptions = {}): string {
  const wb = buildWorkbook(rows, opts)
  const fname = opts.filename ?? buildExportFilename(rows, opts.storeName)
  XLSX.writeFile(wb, fname)
  return fname
}
