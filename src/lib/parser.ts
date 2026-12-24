import * as pdfjs from 'pdfjs-dist'
import type { ResiRow } from '../types'
import { detectStore } from './stores'

try {
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString()
} catch {
  pdfjs.GlobalWorkerOptions.workerSrc =
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs'
}

export function isLibraryReady(): boolean {
  try {
    return typeof pdfjs.getDocument === 'function'
  } catch {
    return false
  }
}

function norm(s: string): string {
  return String(s ?? '').replace(/\u00A0/g, ' ').replace(/[ \t]+/g, ' ').trim()
}

const ROMAN_NUM = /^(II|III|IV|VI|VII|VIII|IX|XI|XII)$/i

export function toTitleCase(s: string): string {
  return norm(s)
    .toLowerCase()
    .replace(/(^|[\s,/\-.(])([a-z]+)/g, (_m, sep: string, word: string) => {
      if (ROMAN_NUM.test(word)) return sep + word.toUpperCase()
      return sep + word[0].toUpperCase() + word.slice(1)
    })
}

export function todayYMD(): string {
  const d = new Date()
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function todayISO(): string {
  const d = new Date()
  const p = (x: number) => String(x).padStart(2, '0')
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`
}

function parseAmountStr(s: string): number {
  const cleaned = s.replace(/\./g, '').replace(/,/g, '')
  return Number(cleaned) || 0
}

export function parseIDR(raw: string): number {
  let first = 0
  for (const m of raw.matchAll(/(?:IDR|Rp)\.?\s*([0-9][0-9.,]*)/gi)) {
    const val = parseAmountStr(m[1])
    if (val > 0) return val
    if (first === 0) first = val
  }
  return first
}

export function formatIDR(n: number): string {
  return n ? 'Rp ' + n.toLocaleString('id-ID') : '—'
}

type Expedition = 'AUTOKIRIM' | 'JNT' | 'LION_OFFICIAL' | 'IDE' | 'SAP' | 'UNKNOWN'

function detectExpedition(t: string): Expedition {
  // Autokirim standard template (JNE, J&T Cargo, Lion Parcel, etc.)
  if (
    /\bAKJNE[A-Z0-9]+\b/.test(t) ||
    (/\bAWB\s*:\s*[A-Z0-9-]{6,30}/i.test(t) &&
      (/Total Ongkir\s*:/i.test(t) ||
        /Harap Buat Rekaman Video/i.test(t) ||
        /COD ONGKIR\s*:/i.test(t) ||
        (/Penerima\s*:/i.test(t) && /Alamat Lengkap\s*:/i.test(t))))
  ) {
    return 'AUTOKIRIM'
  }

  // Lion Parcel Official B2B/Corp thermal label
  if (/lionparcel\.com/i.test(t) || /\b\d{2}LP[A-Z0-9]{10,16}\b/.test(t)) {
    return 'LION_OFFICIAL'
  }

  // J&T Express (Autokirim J&T + J&T Official 10x10 / 10x15 / 7.6x10 / 7.6x15)
  if (
    /PT\.?\s*GLOBAL JET EXPRESS/i.test(t) ||
    /www\.jet\.co\.id/i.test(t) ||
    /(?<![A-Z0-9])JO\d{10}(?![0-9])/.test(t) ||
    (/\bBULANAN\b/i.test(t) && /\b\d{3}-[A-Z0-9]+-[A-Z0-9]+\b/.test(t))
  ) {
    return 'JNT'
  }

  if (/No\.\s*Resi\s*:\s*IDE[0-9]/i.test(t)) return 'IDE'
  if (/No\.\s*Resi\s*:\s*BLO[0-9]/i.test(t)) return 'SAP'
  if (/No\.\s*Resi\s*:/i.test(t) && /Nomor Telepon/i.test(t)) return 'IDE'
  return 'UNKNOWN'
}

function detectCourierLabel(t: string, exp: Expedition): string {
  switch (exp) {
    case 'AUTOKIRIM':
      if (/JNE\s*Express|\bAKJNE/i.test(t)) return 'JNE'
      if (/J&T\s*Cargo/i.test(t)) return 'J&T Cargo'
      if (/Lion\s*Parcel/i.test(t)) return 'Lion Parcel'
      if (/SiCepat/i.test(t)) return 'SiCepat'
      if (/AnterAja/i.test(t)) return 'AnterAja'
      if (/Ninja/i.test(t)) return 'Ninja'
      if (/ID\s*Express/i.test(t)) return 'ID Express'
      if (/SAP\s*Express|\bSAP\b/i.test(t)) return 'SAP'
      return 'Autokirim'
    case 'LION_OFFICIAL':
      return 'Lion Parcel'
    case 'JNT':
      return 'J&T Express'
    case 'IDE':
      return 'ID Express'
    case 'SAP':
      return 'SAP'
    default:
      return 'Lainnya'
  }
}

/** Normalisasi tanggal ke format YYYY-MM-DD (sesuai kolom WAKTU INPUT Excel). */
function extractDate(t: string): string {
  const trd = t.match(/TRD(\d{4})(\d{2})(\d{2})\d+/)
  if (trd) return `${trd[1]}-${trd[2]}-${trd[3]}`

  const iso = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`

  // J&T Official (Ship / Cetak) & Autokirim J&T (Tgl Dibuat)
  const jntDate = t.match(/(?:Cetak|Ship|Tgl\s*Dibuat)\s*:\s*(\d{2})[-/](\d{2})[-/](\d{4})/i)
  if (jntDate) return `${jntDate[3]}-${jntDate[2]}-${jntDate[1]}`

  // Lion Parcel Official ("Dibuat:\n08   /12/2026" atau International "Created At:\n22 /12/2026")
  const lionDate = t.match(/(?:Dibuat|Created\s*At)\s*:?\s*(\d{2})\s*[-/]\s*(\d{2})\s*[-/]\s*(\d{4})/i)
  if (lionDate) return `${lionDate[3]}-${lionDate[2]}-${lionDate[1]}`

  return todayYMD()
}

function extractWaybillAutokirim(t: string): string {
  const m = t.match(/\bAWB\s*:\s*([A-Z0-9-]{6,30})/i)
  return m ? m[1].toUpperCase() : ''
}

function extractWaybillLionOfficial(t: string): string {
  const m = t.match(/\b(\d{2}LP[A-Z0-9]{10,16})\b/)
  return m ? m[1].toUpperCase() : ''
}

// Hapus Order No. & NPWP PT Global Jet Express agar tidak tertukar dengan nomor waybill J&T
function stripJntNonWaybillNumbers(t: string): string {
  return t
    .replace(/Order\s*No\.?\s*:?\s*[A-Z0-9]+/gi, ' ')
    .replace(/PT\.?\s*GLOBAL\s+JET\s+EXPRESS[,\s]*\d+/gi, ' ')
}

function extractWaybillJNT(t: string): string {
  const jo = t.match(/(?<![A-Z0-9])(JO\d{10})(?![0-9])/)
  if (jo) return jo[1]

  const cleaned = stripJntNonWaybillNumbers(t)

  const counter13: Record<string, number> = {}
  for (const m of cleaned.matchAll(/\b(\d{13})\b/g)) {
    counter13[m[1]] = (counter13[m[1]] || 0) + 1
  }
  const wb13 = Object.entries(counter13).filter(([, c]) => c >= 2)
  if (wb13.length > 0) return wb13.sort((a, b) => b[1] - a[1])[0][0]

  const counter10: Record<string, number> = {}
  for (const m of cleaned.matchAll(/\b(\d{10})\b/g)) {
    counter10[m[1]] = (counter10[m[1]] || 0) + 1
  }
  const wb10 = Object.entries(counter10).filter(([, c]) => c >= 2)
  if (wb10.length > 0) return wb10.sort((a, b) => b[1] - a[1])[0][0]

  const counter: Record<string, number> = { ...counter10 }
  for (const m of cleaned.matchAll(/\b((?:JD|JP|JT)[A-Z0-9]{6,})\b/g)) {
    counter[m[1]] = (counter[m[1]] || 0) + 1
  }
  if (!Object.keys(counter).length) return ''
  return Object.entries(counter).sort((a, b) => b[1] - a[1])[0][0]
}

function extractWaybillIDESAP(t: string): string {
  const m = t.match(/No\.\s*Resi\s*:\s*([A-Z0-9]+)/i)
  return m ? m[1] : ''
}

function extractWaybill(t: string, exp: Expedition): string {
  switch (exp) {
    case 'AUTOKIRIM': return extractWaybillAutokirim(t)
    case 'LION_OFFICIAL': return extractWaybillLionOfficial(t)
    case 'JNT': return extractWaybillJNT(t)
    case 'IDE':
    case 'SAP': return extractWaybillIDESAP(t)
    default: {
      const lbl = t.match(/(?:No\.?\s*(?:Resi|Waybill|AWB)|AWB)\s*[:-]?\s*([A-Z0-9][A-Z0-9-]{5,30})/i)
      if (lbl) return lbl[1].toUpperCase()
      const fb = t.match(/\b(\d{8,20})\b/)
      return fb ? fb[1] : ''
    }
  }
}

// Token yang pasti bukan nama orang di resi J&T
const JNT_NOISE = new Set([
  'COD','DFOD','NP','EZ','BULANAN','PAKAIAN','FASHION','ELEKTRONIK',
  'MAKANAN','MINUMAN','KOSMETIK','DOKUMEN','AKSESORIS','MAINAN',
  'LANDMARK','LANMARK','PLUIT','JAKARTA','PENJARINGAN','DKI','BLOK',
  'PT','GLOBAL','JET','EXPRESS','BIAYA','TOTAL','IDR','PPN',
  'SYARAT','KETENTUAN','PENGIRIMAN','WEBSITE','LEMBAR','PENGIRIM',
  'MALL','STORE','SHOP','MARKET','MATAHARI','ALFAMART','INDOMARET',
  'TOKOPEDIA','SHOPEE','LAZADA','BLIBLI','BUKALAPAK','TOKO','OFFICIAL',
  'THE','PARK','MDS','TRADE','CENTER','PLAZA','SQUARE',
  'BARANG','QTY','PCS','NOTES','KG','BARAT','TIMUR','SELATAN','UTARA',
  'JAWA','SUMATERA','KALIMANTAN','SULAWESI','BALI','NUSA','PAPUA','NON',
])

function commaCount(s: string): number {
  return (s.match(/,/g) ?? []).length
}

function isLikelyName(s: string): boolean {
  const words = s.trim().split(/\s+/)
  if (words.length < 1 || words.length > 4) return false
  if (s.length < 3 || s.length > 40) return false
  if (/[^A-Za-z\s/]/.test(s)) return false
  if (words.some(w => JNT_NOISE.has(w.toUpperCase()))) return false
  return true
}

function cleanPersonName(raw: string): string {
  let name = raw.trim()
  name = name.replace(/\s*,?\s*(?:\*+\d+|\d[\d*]{6,})\s*(?:NON|COD)?\s*$/i, '')
  name = name.replace(/^(?:\*+\d+|\d[\d*]{6,})\s*,?\s*/, '')
  name = name.replace(/\s+(?:NON\s*COD|NON|COD)\s*$/i, '')
  return norm(name)
}

function extractReceiverJNT(t: string): string {
  const lines = t.split('\n')

  // Strategi 1: "Penerima: <nama>" inline, strip nomor HP / masked number
  for (const line of lines) {
    const m = line.match(/Penerima\s*:\s*(.+)/i)
    if (!m) continue
    const name = cleanPersonName(m[1])
    if (name.length >= 2) return name
  }

  // Strategi 2: reverse scan — nama uppercase valid TERAKHIR di dokumen (lembar pengirim lama)
  for (let i = lines.length - 1; i >= 0; i--) {
    const cand = norm(lines[i])
    if (cand === cand.toUpperCase() && isLikelyName(cand)) return cand
  }

  // Strategi 3: frequency fallback — nama muncul >=2x
  const freq: Record<string, number> = {}
  for (const line of lines) {
    const cand = norm(line)
    if (cand !== cand.toUpperCase()) continue
    if (!isLikelyName(cand)) continue
    freq[cand] = (freq[cand] || 0) + 1
  }
  const best = Object.entries(freq).filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1])
  if (best.length > 0) return best[0][0]

  return ''
}

function extractReceiverAutokirim(t: string): string {
  for (const line of t.split('\n')) {
    const m = line.match(/Nama\s*:\s*(.+?)\s+Nama\s*:\s*(.+)/i)
    if (m) return norm(m[1])
  }
  const m = t.match(/Penerima\s*:\s*([^,\n\r]{2,60}),/i)
  return m ? norm(m[1]) : ''
}

function extractReceiverLionOfficial(t: string): string {
  const inline = t.match(/(?:PENERIMA|RECEIVER)\s*:\s*([^\n\r]+)/i)
  if (inline) {
    // Format: "INTAN BASIMAN ****1397, ..." atau "LIKKIYA ****6950, NO 32, ..."
    const beforePhoneOrComma = inline[1].split(/\*+\d+|,/)[0]
    const clean = cleanPersonName(beforePhoneOrComma)
    if (clean.length >= 2) return clean
  }
  const lines = t.split('\n')
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^(?:PENERIMA|RECEIVER)$/i.test(norm(lines[i]))) {
      const next = cleanPersonName(lines[i + 1])
      if (next.length >= 2) return next
    }
  }
  return ''
}

function extractReceiverIDESAP(t: string): string {
  for (const line of t.split('\n')) {
    const m = line.match(/Nama:\s*(.+?)\s+Nama:\s*(.+)/)
    if (m) return norm(m[2])
  }
  const m2 = t.match(/Penerima[\s\S]{0,10}?Nama\s*:\s*([^\n\r0-9]{2,60})/i)
  return m2 ? norm(m2[1]) : ''
}

function extractReceiver(t: string, exp: Expedition): string {
  switch (exp) {
    case 'AUTOKIRIM': return extractReceiverAutokirim(t)
    case 'LION_OFFICIAL': return extractReceiverLionOfficial(t)
    case 'JNT': return extractReceiverJNT(t)
    case 'IDE':
    case 'SAP': return extractReceiverIDESAP(t)
    default: {
      const g = t.match(/(?:Penerima|Kepada|Nama\s+Penerima)\s*[:-]?\s*([^\n\r]{2,60})/i)
      return g ? cleanPersonName(g[1]) : ''
    }
  }
}

interface SenderInfo {
  name: string
  address: string
}

function extractSenderAutokirim(t: string): SenderInfo {
  let name = ''
  for (const line of t.split('\n')) {
    const m = line.match(/Nama\s*:\s*(.+?)\s+Nama\s*:\s*(.+)/i)
    if (m) {
      name = norm(m[2])
      break
    }
  }
  if (!name) {
    const m = t.match(/Pengirim\s*:\s*([^,\n\r]{2,80})/i)
    if (m) name = norm(m[1])
  }

  // Alamat Lengkap kedua adalah milik Pengirim (di raw PDF stream order)
  const alamatBlocks = [...t.matchAll(/Alamat Lengkap\s*:\s*([\s\S]*?)(?=Alamat Lengkap\s*:|Nomor Telepon\s*:|Harap Buat|$)/gi)]
  const address = alamatBlocks.length >= 2 ? norm(alamatBlocks[1][1].replace(/\n+/g, ' ')) : ''
  return { name, address }
}

function extractSenderLionOfficial(t: string): SenderInfo {
  const m = t.match(/(?:PENGIRIM|SHIPPER)\s*:\s*([^\n\r]+)/i)
  if (m) return { name: cleanPersonName(m[1]), address: '' }
  const lines = t.split('\n')
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^(?:PENGIRIM|SHIPPER)$/i.test(norm(lines[i]))) {
      return { name: cleanPersonName(lines[i + 1]), address: '' }
    }
  }
  return { name: '', address: '' }
}

function extractSenderJNT(t: string): SenderInfo {
  const lines = t.split('\n')
  let name = ''
  const addrLines: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/Pengirim\s*:\s*(.+)/i)
    if (!m) continue
    const cand = cleanPersonName(m[1])
    if (cand.length >= 2 && !name) name = cand
    for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
      const nl = norm(lines[j]).replace(/^\d{10,13}\s+/, '').replace(/\s+\d{10,13}$/, '').trim()
      if (!nl) continue
      if (/^(Penerima\s*:|BIAYA|Notes\s*:|Syarat|Order|PT\.?|LANDMARK|LANMARK|Sudah Termasuk|TOTAL BIAYA|Qty|BULANAN|Cetak|Ship|Tgl\s*Dibuat|LEMBAR)/i.test(nl)) break
      if (/^(NON|COD|DFOD|NP|EZ)$/i.test(nl)) continue
      if (/^(IDR|Rp)\b/i.test(nl) || /^\d+$/.test(nl) || /^\*+\d*$/.test(nl)) continue
      const stripped = nl.replace(/\s+(?:NON\s*COD|COD|DFOD)\s*$/i, '').replace(/^(?:NON\s*COD|COD)\s+/i, '').trim()
      if (stripped.length > 3) addrLines.push(stripped)
    }
    if (addrLines.length > 0) break
  }
  return { name, address: addrLines.join(' ') }
}

function extractSenderIDESAP(t: string): SenderInfo {
  for (const line of t.split('\n')) {
    const m = line.match(/Nama:\s*(.+?)\s+Nama:\s*(.+)/)
    if (m) return { name: norm(m[1]), address: '' }
  }
  return { name: '', address: '' }
}

function extractSender(t: string, exp: Expedition): SenderInfo {
  switch (exp) {
    case 'AUTOKIRIM': return extractSenderAutokirim(t)
    case 'LION_OFFICIAL': return extractSenderLionOfficial(t)
    case 'JNT': return extractSenderJNT(t)
    case 'IDE':
    case 'SAP': return extractSenderIDESAP(t)
    default: {
      const m = t.match(/Pengirim\s*[:-]?\s*([^\n\r,]{2,60})/i)
      return { name: m ? cleanPersonName(m[1]) : '', address: '' }
    }
  }
}

function extractCityFromSenderAddress(address: string): string {
  if (!address) return ''
  const parts = address.split(',').map(s => norm(s)).filter(Boolean)
  const kotaPart = parts.find(p => /^(?:KOTA|KABUPATEN|KAB\.?)\s+/i.test(p))
  if (kotaPart) return toTitleCase(kotaPart.replace(/^(?:KOTA|KABUPATEN|KAB\.?)\s+/i, '').replace(/\s+\d{5}$/, ''))
  if (parts.length >= 1 && /^[A-Z\s]{3,}$/.test(parts[0])) return toTitleCase(parts[0])
  return ''
}

function isAllCapsLocation(p: string): boolean {
  return (
    p === p.toUpperCase() &&
    /[A-Z]{3,}/.test(p) &&
    p.length > 2 &&
    !/^(RT|RW|JL|BLOK|GANG|GG|NO)\b/.test(p) &&
    !/\d/.test(p)
  )
}

function parseKecamatanJNT(alamat: string): string {
  const clean = norm(alamat)
  const parts = clean.split(',').map(s => norm(s)).filter(Boolean)

  // Format Autokirim J&T: "..., PULO GADUNG, KOTA JAKARTA TIMUR" (diakhiri KECAMATAN, KOTA/KABUPATEN)
  if (parts.length >= 2) {
    const last = parts[parts.length - 1]
    const prev = parts[parts.length - 2]
    if (isAllCapsLocation(last) && /^(KOTA|KABUPATEN|KAB\.?)\b/i.test(last) && isAllCapsLocation(prev)) {
      return toTitleCase(`${prev}, ${last}`)
    }
  }

  // Format J&T Official: "INDRAMAYU, LOSARANG, Ds.Pegagan ..." (diawali KOTA/KAB, KECAMATAN) -> "Losarang, Indramayu"
  if (parts.length >= 2 && isAllCapsLocation(parts[0]) && isAllCapsLocation(parts[1])) {
    return toTitleCase(`${parts[1]}, ${parts[0]}`)
  }

  const capsParts = parts.filter(isAllCapsLocation)
  if (capsParts.length >= 2) return toTitleCase(`${capsParts[capsParts.length - 2]}, ${capsParts[capsParts.length - 1]}`)
  if (capsParts.length === 1) return toTitleCase(capsParts[0])

  const meaningful = parts.filter(p =>
    !/^(JL|RT|RW|NO|GG|GANG|BLOK|Kec|Kel|Kab|Dk|Desa)\b/i.test(p) &&
    p.length > 2
  )
  if (meaningful.length >= 2) return toTitleCase(`${meaningful[0]}, ${meaningful[1]}`)
  if (meaningful.length === 1) return toTitleCase(meaningful[0])
  if (parts.length >= 2) return toTitleCase(`${parts[0]}, ${parts[1]}`)
  return toTitleCase(clean)
}

function findPenerimaAddressJNT(pageText: string): string {
  const lines = pageText.split('\n')
  const n = lines.length

  // Pass 1: kumpulkan baris setelah label "Penerima:"
  for (let i = 0; i < n; i++) {
    if (!/Penerima\s*:/i.test(lines[i])) continue
    const addrLines: string[] = []
    for (let j = i + 1; j < Math.min(i + 10, n); j++) {
      const nl = norm(lines[j]).replace(/^\d{10,13}\s+/, '').replace(/\s+\d{10,13}$/, '').trim()
      if (!nl) continue
      if (/^(Pengirim\s*:|BIAYA|Notes\s*:|Syarat|Order|PT\.?|LANDMARK|LANMARK|Sudah Termasuk|TOTAL BIAYA|Qty|BULANAN|Cetak|Ship|Tgl\s*Dibuat|LEMBAR)/i.test(nl)) break
      if (/^(COD|DFOD|NP|EZ|BULANAN|NON)$/i.test(nl)) break
      if (/^(IDR|Rp)\b/i.test(nl)) continue
      if (/^\d+$/.test(nl) || /^\*+\d*$/.test(nl)) continue
      if (isLikelyName(nl)) continue
      if (nl.length > 3) addrLines.push(nl)
    }
    const joined = addrLines.join(' ')
    if (addrLines.length > 0 && /,/.test(joined)) return joined
  }

  // Pass 2: baris all-uppercase dengan koma (format lembar penerima J&T lama / OCR)
  const candidates2: string[] = []
  for (const line of lines) {
    const l = norm(line)
    if (l !== l.toUpperCase()) continue
    if (!l || l.startsWith(';;')) continue
    if (/^\d+$/.test(l) || /^\*/.test(l)) continue
    if (/^(IDR|Rp)\b/i.test(l)) continue
    if (/LANDMARK|LANMARK|DKI JAKARTA|JAKARTA UTARA|PT\.?\s*GLOBAL|CSO MATAHARI|MATAHARI/i.test(l)) continue
    if (commaCount(l) < 1) continue
    if (!/[A-Z]{3,}/.test(l) || l.length <= 8) continue
    const words = l.replace(/,/g, ' ').split(/\s+/)
    const nonNoise = words.filter(w => !JNT_NOISE.has(w) && !/^\d/.test(w) && w.length > 1)
    if (nonNoise.length < 2) continue
    candidates2.push(l)
  }
  if (candidates2.length > 0)
    return candidates2.reduce((a, b) => commaCount(b) > commaCount(a) ? b : a)

  // Pass 3: baris mixed-case yang DIMULAI dengan "KOTA, KECAMATAN" uppercase (skip alamat pengirim CSO Matahari)
  const candidates3: string[] = []
  for (const line of lines) {
    const l = norm(line)
    if (!/^[A-Z]{3,}[A-Z\s]*,\s*[A-Z]{3,}/.test(l)) continue
    if (/LANDMARK|LANMARK|DKI JAKARTA|JAKARTA UTARA|PT\.?\s*GLOBAL|CSO MATAHARI|MATAHARI/i.test(l)) continue
    if (/^(IDR|Rp)\b/i.test(l)) continue
    candidates3.push(l)
  }
  if (candidates3.length > 0)
    return candidates3.reduce((a, b) => commaCount(b) > commaCount(a) ? b : a)

  return ''
}

function parseKecamatanAutokirim(alamatFull: string): string {
  const clean = norm(alamatFull.replace(/\n+/g, ' '))
  const parts = clean.split(',').map(s => norm(s)).filter(Boolean)
  const capsParts = parts.filter(p => p === p.toUpperCase() && p.length > 3 && !/\d/.test(p))
  if (capsParts.length >= 2) return toTitleCase(`${capsParts[capsParts.length - 2]}, ${capsParts[capsParts.length - 1]}`)
  if (capsParts.length === 1) return toTitleCase(capsParts[capsParts.length - 1])
  if (parts.length >= 2) return toTitleCase(`${parts[parts.length - 2]}, ${parts[parts.length - 1]}`)
  return toTitleCase(clean)
}

function extractKecAutokirim(t: string): string {
  // Strategi 1: Alamat Lengkap pertama (kolom Penerima)
  const firstAlamat = t.match(/Alamat Lengkap\s*:\s*([\s\S]*?)(?=Alamat Lengkap\s*:|Nomor Telepon\s*:|Harap Buat|$)/i)
  if (firstAlamat) {
    const res = parseKecamatanAutokirim(firstAlamat[1])
    if (res) return res
  }

  // Strategi 2: kotak ringkasan bawah "Penerima: <nama>, <alamat>"
  const lines = t.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^Penerima\s*:\s*.+?,\s*(.+)/i)
    if (m) {
      let raw = m[1]
      for (let j = i + 1; j < Math.min(i + 6, lines.length); j++) {
        const nl = norm(lines[j])
        if (/^(Pengirim\s*:|JNE|J&T|Lion|Asuransi|Harap|$)/i.test(nl)) break
        if (nl) raw += ' ' + nl
      }
      return parseKecamatanAutokirim(raw)
    }
  }
  return ''
}

function extractKecLionOfficial(t: string): string {
  const cleanPart = (s: string) => norm(s).replace(/^\d{4,6}\s*-\s*/, '').trim()

  // Strategi 1: blok "KOTA TUJUAN" (domestik) atau "DESTINATION" (internasional)
  // Contoh domestik: "TAMBAKREJA, LAKBOK, CIAMIS"
  // Contoh interpack: "28000 - TEMERLOH, TEMERLOH, PAHANG"
  const lines = t.split('\n')
  for (let i = 0; i < lines.length; i++) {
    if (!/^(?:KOTA TUJUAN|DESTINATION)$/i.test(norm(lines[i]))) continue
    const buf: string[] = []
    for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
      const nl = norm(lines[j])
      if (!nl || /^(DIBUAT|CREATED\s*AT|ESTIMASI|ESTIMATE|DFOD|COD|TOTAL\s*COST|B\.\s*Kirim|Shipment|Other|DAP|Syarat|Terms|Lacak|Track|PAKAIAN)/i.test(nl)) break
      buf.push(nl)
    }
    const joined = buf.join(' ')
    const parts = joined.split(',').map(cleanPart).filter(Boolean)
    if (parts.length >= 2) {
      return toTitleCase(`${parts[parts.length - 2]}, ${parts[parts.length - 1]}`)
    }
  }

  // Strategi 2: baris ringkasan 3-bagian uppercase (opsional awalan kode pos "28000 - ")
  for (const line of lines) {
    const l = norm(line)
    if (l === l.toUpperCase() && /^(?:\d{4,6}\s*-\s*)?[A-Z][A-Z\s.]+,\s*[A-Z][A-Z\s.]+,\s*[A-Z][A-Z\s.]+$/.test(l)) {
      const parts = l.split(',').map(cleanPart).filter(Boolean)
      return toTitleCase(`${parts[parts.length - 2]}, ${parts[parts.length - 1]}`)
    }
  }

  // Strategi 3: "KECAMATAN <kec>, <kab/kota>" di alamat lengkap penerima
  const kecMatch = t.match(/KEC(?:AMATAN)?\.?\s+([^,\n]+),\s*([^,\n]+)/i)
  if (kecMatch) {
    return toTitleCase(`${kecMatch[1]}, ${kecMatch[2]}`)
  }
  return ''
}

function extractKecIDESAP(t: string): string {
  const penerimaIdx = t.search(/\bPenerima\b/i)
  const src = penerimaIdx >= 0 ? t.slice(penerimaIdx) : t
  const lines = src.split('\n')
  const addrLines: string[] = []
  let collecting = false
  for (const line of lines) {
    const nl = norm(line)
    if (!collecting) {
      const m = nl.match(/^Alamat:\s*(.+)/i)
      if (m) { addrLines.push(m[1]); collecting = true }
      continue
    }
    if (
      /^Nama Produk/i.test(nl) ||
      /^[A-Z]{2,5}[-][A-Z]{2,5}[-]/.test(nl) ||
      /^\d{5}$/.test(nl) ||
      nl === ''
    ) break
    addrLines.push(nl)
  }
  if (!addrLines.length) return ''
  let full = addrLines.join(', ')
  full = full.replace(/\s*-\s*\d{5}\s*$/, '').trim()
  const parts = full.split(',').map(s => norm(s)).filter(Boolean)
  const trailingJunk = /^(Kab\.|Kota|DKI|Jawa|Sumatera|Kalimantan|Sulawesi|Bali|Banten|Lampung|Bangka|Nusa|Papua|Maluku|Aceh|Riau|Jambi|Bengkulu|Gorontalo)/i
  while (parts.length > 0 && trailingJunk.test(parts[parts.length - 1])) parts.pop()
  if (parts.length >= 2) return toTitleCase(`${parts[parts.length - 2]}, ${parts[parts.length - 1]}`)
  if (parts.length === 1) return toTitleCase(parts[0])
  return ''
}

function extractKec(t: string, exp: Expedition): string {
  switch (exp) {
    case 'JNT': {
      const addr = findPenerimaAddressJNT(t)
      return addr ? parseKecamatanJNT(addr) : ''
    }
    case 'AUTOKIRIM': return extractKecAutokirim(t)
    case 'LION_OFFICIAL': return extractKecLionOfficial(t)
    case 'IDE':
    case 'SAP': return extractKecIDESAP(t)
    default: {
      const gen = t.match(/([A-Za-z][A-Za-z ]{2,25}),\s*([A-Za-z][A-Za-z ]{2,25})\s*\d{5}/)
      return gen ? toTitleCase(`${norm(gen[1])}, ${norm(gen[2])}`) : ''
    }
  }
}

function maxIDR(raw: string): number {
  let max = 0
  for (const m of raw.matchAll(/(?:IDR|Rp)\.?\s*([0-9][0-9.,]*)/gi)) {
    const val = parseAmountStr(m[1])
    if (val > max) max = val
  }
  return max
}

function extractBiaya(t: string, exp: Expedition, visualText?: string): number {
  if (exp === 'AUTOKIRIM') {
    const totalM = t.match(/Total Ongkir\s*:\s*(?:Rp\.?\s*)?([\d.]+)/i)
    if (totalM) return parseAmountStr(totalM[1])
    const codM = t.match(/COD\s+ONGKIR\s*:\s*(?:Rp\.?\s*)?([\d.]+)/i)
    if (codM) return parseAmountStr(codM[1])
  }
  if (exp === 'LION_OFFICIAL') {
    const src = visualText || t
    const dfodM = src.match(/DFOD\s*:?\s*(?:Rp\.?|IDR)\s*([\d.]+)/i)
    if (dfodM) return parseAmountStr(dfodM[1])
    // INTERPACK: hanya cocokkan nominal langsung setelah "Total Cost", jangan lompati "Shipment/Other"
    const totalCostM = src.match(/Total\s*Cost\s*:?\s*(?:Rp\.?|IDR)\s*([\d.]+)/i)
    if (totalCostM) return parseAmountStr(totalCostM[1])
    if (/Total\s*Cost/i.test(t)) return maxIDR(t)
    const kirimM = src.match(/(?:B\.\s*Kirim|Shipment)\s*:\s*(?:Rp\.?|IDR)?\s*([\d.]+)/i)
    const lainM = src.match(/(?:B\.\s*Lainnya|Other)\s*:\s*(?:Rp\.?|IDR)?\s*([\d.]+)/i)
    if (kirimM) return parseAmountStr(kirimM[1]) + (lainM ? parseAmountStr(lainM[1]) : 0)
  }
  if (exp === 'JNT') {
    const biayaM = t.match(/(?:BIAYA PENGIRIMAN|TOTAL BIAYA)[\s\S]{0,80}?(?:IDR|Rp)\.?\s*([\d.]+)/i)
    if (biayaM) return parseAmountStr(biayaM[1])
  }
  return parseIDR(t)
}

function isCOD(t: string): boolean {
  if (/NON[\s-]*(?:COD|DFOD)/i.test(t)) return false
  // Autokirim J&T visual layout dapat memisahkan "NON" dan "COD" ke baris terpisah
  if (/^\s*NON\s*$/m.test(t)) return false
  if (/COD(?:\s+ONGKIR)?\s*:\s*(?:Rp\.?|IDR)?\s*0(?:[.,]00)?(?:\s*,-)?(?![\d.])/i.test(t)) return false
  return /\b(COD|DFOD)\b/i.test(t)
}

function buildBlocksFromPositions(fullText: string, positions: { pos: number }[]): string[] {
  if (!positions.length) return [fullText]
  const blocks: string[] = []
  for (let i = 0; i < positions.length; i++) {
    const start = Math.max(0, positions[i].pos - 120)
    const end = i + 1 < positions.length ? positions[i + 1].pos : fullText.length
    blocks.push(fullText.slice(start, end))
  }
  return blocks
}

/** Pisahkan beberapa resi yang berada di satu halaman/teks yang sama (berdasarkan waybill unik). */
function splitBlocks(text: string): string[] {
  // Autokirim: AWB: <unique>
  const awbSeen = new Set<string>()
  const awbPos: { pos: number }[] = []
  for (const m of text.matchAll(/\bAWB\s*:\s*([A-Z0-9-]{6,30})/gi)) {
    const code = m[1].toUpperCase()
    if (!awbSeen.has(code)) {
      awbSeen.add(code)
      awbPos.push({ pos: m.index! })
    }
  }
  if (awbPos.length > 1) return buildBlocksFromPositions(text, awbPos)

  // Lion Parcel Official: 99LP... unik
  const lpSeen = new Set<string>()
  const lpPos: { pos: number }[] = []
  for (const m of text.matchAll(/\b(\d{2}LP[A-Z0-9]{10,16})\b/g)) {
    if (!lpSeen.has(m[1])) {
      lpSeen.add(m[1])
      lpPos.push({ pos: m.index! })
    }
  }
  if (lpPos.length > 1) return buildBlocksFromPositions(text, lpPos)

  // J&T JO... unik
  const joSeen = new Set<string>()
  const joPos: { pos: number }[] = []
  for (const m of text.matchAll(/(?<![A-Z0-9])(JO\d{10})(?![0-9])/g)) {
    if (!joSeen.has(m[1])) {
      joSeen.add(m[1])
      joPos.push({ pos: m.index! })
    }
  }
  if (joPos.length > 1) return buildBlocksFromPositions(text, joPos)

  // J&T 13-digit & 10-digit unik (setelah strip Order No. & NPWP)
  const cleaned = stripJntNonWaybillNumbers(text)
  for (const re of [/\b(\d{13})\b/g, /\b(\d{10})\b/g]) {
    const freq: Record<string, number> = {}
    for (const m of cleaned.matchAll(re)) freq[m[1]] = (freq[m[1]] || 0) + 1
    const distinct = Object.keys(freq).filter(k => freq[k] >= 2)
    if (distinct.length > 1) {
      const pos = distinct
        .map(wb => ({ pos: text.indexOf(wb) }))
        .filter(x => x.pos !== -1)
        .sort((a, b) => a.pos - b.pos)
      return buildBlocksFromPositions(text, pos)
    }
  }

  // IDE / SAP: No. Resi:
  const resiPos = [...text.matchAll(/No\.\s*Resi\s*:/gi)].map(m => ({ pos: m.index! }))
  if (resiPos.length > 1) return buildBlocksFromPositions(text, resiPos)

  return [text]
}

export function buildRow(text: string, label: string, idx: number, visualText?: string): ResiRow {
  const exp = detectExpedition(text)
  // J&T Official 10x10 & 10x15 punya urutan stream PDF teracak; pakai visual Y-sorted jika tersedia
  const workText = exp === 'JNT' && visualText ? visualText : text

  const biaya = extractBiaya(workText, exp, visualText)
  const codFlag = isCOD(workText)
  const cod = codFlag ? biaya : 0
  const sender = extractSender(workText, exp)
  const matchedStore = detectStore(`${sender.name}\n${sender.address}`, workText)

  return {
    _id: Math.random().toString(36).slice(2, 9),
    tanggal: extractDate(workText),
    waybill: extractWaybill(workText, exp),
    pengirim: matchedStore ? matchedStore.name : sender.name,
    kotaPengirim: matchedStore ? matchedStore.kota : extractCityFromSenderAddress(sender.address),
    penerima: extractReceiver(workText, exp),
    kecamatan: extractKec(workText, exp),
    biaya,
    cod,
    metodePembayaran: codFlag ? '' : 'Non-COD',
    ekspedisi: detectCourierLabel(workText, exp),
    tokoId: matchedStore ? matchedStore.id : '',
    keterangan: label + (idx > 0 ? ` #${idx + 1}` : ''),
  }
}

export interface PdfPageText {
  rawText: string
  visualText: string
}

/** Ekstrak teks mentah dan teks visual (urutan Y atas-ke-bawah) dari items pdfjs. */
export function extractPageTexts(items: unknown[]): PdfPageText {
  let rawText = ''
  const positioned: { str: string; x: number; y: number }[] = []

  for (const item of items) {
    if (!item || typeof item !== 'object' || !('str' in item)) continue
    const it = item as { str: string; hasEOL?: boolean; transform?: number[] }
    rawText += it.str + (it.hasEOL ? '\n' : ' ')
    if (it.str.trim() !== '' && Array.isArray(it.transform) && it.transform.length >= 6) {
      positioned.push({ str: it.str.trim(), x: it.transform[4], y: it.transform[5] })
    }
  }

  positioned.sort((a, b) => (Math.abs(b.y - a.y) > 3 ? b.y - a.y : a.x - b.x))
  const lines: string[] = []
  let curY: number | null = null
  let buf: string[] = []
  for (const p of positioned) {
    if (curY === null || Math.abs(p.y - curY) > 3) {
      if (buf.length) lines.push(buf.join(' '))
      curY = p.y
      buf = [p.str]
    } else {
      buf.push(p.str)
    }
  }
  if (buf.length) lines.push(buf.join(' '))

  return { rawText, visualText: lines.join('\n') }
}

/** Parse sekumpulan halaman PDF (bisa dipanggil langsung di Node test tanpa File API). */
export function parsePages(pages: PdfPageText[], label: string): ResiRow[] {
  const rows: ResiRow[] = []
  const seenWaybills = new Set<string>()
  let idx = 0

  for (const page of pages) {
    if (page.rawText.trim().length <= 20) continue
    const exp = detectExpedition(page.rawText)
    const primary = exp === 'JNT' && page.visualText ? page.visualText : page.rawText
    const blocks = splitBlocks(primary)

    for (const block of blocks) {
      if (/Lembar Pengirim/i.test(block) && !/Penerima\s*:/i.test(block)) continue
      const row = buildRow(
        block,
        label,
        idx,
        blocks.length === 1 ? page.visualText : undefined
      )
      if (!row.waybill) {
        if (pages.length === 1 && blocks.length === 1) rows.push(row)
        continue
      }
      if (seenWaybills.has(row.waybill)) continue
      seenWaybills.add(row.waybill)
      rows.push(row)
      idx++
    }
  }

  return rows
}

export function parseRawText(text: string, label = 'teks-manual'): ResiRow[] {
  const blocks = splitBlocks(text)
  const rows: ResiRow[] = []
  const seen = new Set<string>()
  for (let i = 0; i < blocks.length; i++) {
    const row = buildRow(blocks[i], label, i)
    if (row.waybill && seen.has(row.waybill)) continue
    if (row.waybill) seen.add(row.waybill)
    rows.push(row)
  }
  return rows
}

export async function parsePdfFile(file: File): Promise<ResiRow[]> {
  const buf = await file.arrayBuffer()
  const pdf = await pdfjs.getDocument({ data: buf }).promise
  const pages: PdfPageText[] = []

  for (let i = 1; i <= pdf.numPages; i++) {
    const pg = await pdf.getPage(i)
    const tc = await pg.getTextContent()
    pages.push(extractPageTexts(tc.items))
  }

  return parsePages(pages, file.name)
}
