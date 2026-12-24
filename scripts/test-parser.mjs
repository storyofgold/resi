import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import XLSX from 'xlsx-js-style'

const rootDir = path.resolve(import.meta.dirname, '..')
const sampleDir = path.resolve(rootDir, '../Contoh resi')
const cacheRoot = path.join(rootDir, 'node_modules/.cache')
fs.mkdirSync(cacheRoot, { recursive: true })
const tmpDir = fs.mkdtempSync(path.join(cacheRoot, 'resi-test-'))

async function loadTsModule(entryRel) {
  const out = path.join(tmpDir, path.basename(entryRel) + '.mjs')
  await build({
    entryPoints: [path.join(rootDir, entryRel)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    external: ['xlsx-js-style'],
    plugins: [
      {
        name: 'stub-pdfjs',
        setup(b) {
          b.onResolve({ filter: /^pdfjs-dist$/ }, () => ({ path: 'pdfjs-dist', namespace: 'stub' }))
          b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
            contents: 'export const GlobalWorkerOptions = {}; export const getDocument = null;',
          }))
        },
      },
    ],
    outfile: out,
  })
  return import(pathToFileURL(out).href)
}

const parser = await loadTsModule('src/lib/parser.ts')
const exporter = await loadTsModule('src/lib/exportXlsx.ts')
const stores = await loadTsModule('src/lib/stores.ts')

// 0. Pastikan seluruh 17 toko mengandung kata "Mall"
assert.equal(stores.STORES.length, 17)
for (const s of stores.STORES) {
  assert.match(s.name, /\bmall\b/i, `Store "${s.name}" (${s.id}) harus mengandung kata "Mall"`)
}
console.log(`PASS stores: all ${stores.STORES.length} stores contain "Mall"`)

const EXPECTED = [
  {
    file: 'Autokirim/JNE/HELYU SUCI - JNE.pdf',
    ekspedisi: 'JNE',
    waybill: 'AKJNE8O6J64VI',
    tanggal: '2026-12-24',
    tokoId: 'mall-ciputra',
    pengirim: 'MDS Mall Ciputra Jakarta',
    kotaPengirim: 'Jakarta Barat',
    penerima: 'HELYU SUCI',
    kecamatan: 'Tambaksari, Kota Surabaya',
    biaya: 20000,
    cod: 20000,
    metodePembayaran: '',
  },
  {
    file: 'Autokirim/JNT/DOC-20261101-WA0059.pdf',
    ekspedisi: 'J&T Express',
    waybill: 'JO0330500771',
    tanggal: '2026-11-01',
    tokoId: 'mall-arion',
    pengirim: 'MDS Mall Arion',
    kotaPengirim: 'Jakarta Timur',
    penerima: 'CSO Matahari Mall Arion',
    kecamatan: 'Pulo Gadung, Kota Jakarta Timur',
    biaya: 16000,
    cod: 0,
    metodePembayaran: 'Non-COD',
  },
  {
    file: 'Autokirim/JNT Cargo/TOKO BABEBOKU (KK UCI) - jntcargo.pdf',
    ekspedisi: 'J&T Cargo',
    waybill: '201928295613',
    tanggal: '2026-12-08',
    tokoId: 'mall-ciputra',
    pengirim: 'MDS Mall Ciputra Jakarta',
    kotaPengirim: 'Jakarta Barat',
    penerima: 'Toko Babeboku',
    kecamatan: 'Bondowoso, Kabupaten Bondowoso',
    biaya: 54000,
    cod: 54000,
    metodePembayaran: '',
  },
  {
    file: 'Autokirim/Lion/RIANDO PRATAMA - LION PARCEL.pdf',
    ekspedisi: 'Lion Parcel',
    waybill: 'C1KZLCUT',
    tanggal: '2026-12-21',
    tokoId: 'mall-ciputra',
    pengirim: 'MDS Mall Ciputra Jakarta',
    kotaPengirim: 'Jakarta Barat',
    penerima: 'RIANDO PRATAMA',
    kecamatan: 'Menggala, Kabupaten Tulangbawang',
    biaya: 30850,
    cod: 30850,
    metodePembayaran: '',
  },
  {
    file: 'Autokirim/Lion/RIA SITORUS - LION.pdf',
    ekspedisi: 'Lion Parcel',
    waybill: 'C1QDXVFW',
    tanggal: '2026-12-10',
    tokoId: 'mall-ciputra',
    pengirim: 'MDS Mall Ciputra Jakarta',
    kotaPengirim: 'Jakarta Barat',
    penerima: 'RIA SITORUS',
    kecamatan: 'Payung Sekaki, Kota Pekanbaru',
    biaya: 39100,
    cod: 39100,
    metodePembayaran: '',
  },
  {
    file: 'JNT Official/10 x 10.pdf',
    ekspedisi: 'J&T Express',
    waybill: '1370993199',
    tanggal: '2026-12-24',
    tokoId: 'mall-indramayu',
    pengirim: 'MDS Mall Indramayu',
    kotaPengirim: 'Indramayu',
    penerima: 'RINA HERLINA',
    kecamatan: 'Losarang, Indramayu',
    biaya: 14000,
    cod: 14000,
    metodePembayaran: '',
  },
  {
    file: 'JNT Official/10 x 15.pdf',
    ekspedisi: 'J&T Express',
    waybill: '1370993199',
    tanggal: '2026-12-24',
    tokoId: 'mall-indramayu',
    pengirim: 'MDS Mall Indramayu',
    kotaPengirim: 'Indramayu',
    penerima: 'RINA HERLINA',
    kecamatan: 'Losarang, Indramayu',
    biaya: 14000,
    cod: 14000,
    metodePembayaran: '',
  },
  {
    file: 'JNT Official/7.6 x 10.pdf',
    ekspedisi: 'J&T Express',
    waybill: '1370993199',
    tanggal: '2026-12-24',
    tokoId: 'mall-indramayu',
    pengirim: 'MDS Mall Indramayu',
    kotaPengirim: 'Indramayu',
    penerima: 'RINA HERLINA/RUS',
    kecamatan: 'Losarang, Indramayu',
    biaya: 14000,
    cod: 14000,
    metodePembayaran: '',
  },
  {
    file: 'JNT Official/7.6 x 15.pdf',
    ekspedisi: 'J&T Express',
    waybill: '1370993199',
    tanggal: '2026-12-24',
    tokoId: 'mall-indramayu',
    pengirim: 'MDS Mall Indramayu',
    kotaPengirim: 'Indramayu',
    penerima: 'RINA HERLINA/RUS',
    kecamatan: 'Losarang, Indramayu',
    biaya: 14000,
    cod: 14000,
    metodePembayaran: '',
  },
  {
    file: 'Lion Official/INTAN BASIMAN - LION.pdf',
    ekspedisi: 'Lion Parcel',
    waybill: '99LP1796718168412',
    tanggal: '2026-12-08',
    tokoId: 'mall-ciputra',
    pengirim: 'MDS Mall Ciputra Jakarta',
    kotaPengirim: 'Jakarta Barat',
    penerima: 'INTAN BASIMAN',
    kecamatan: 'Lakbok, Ciamis',
    biaya: 16748,
    cod: 16748,
    metodePembayaran: '',
  },
]

const allPages = []
const parsedRows = []

// 1. Uji semua 10 PDF satu per satu
for (const exp of EXPECTED) {
  const fullPath = path.join(sampleDir, exp.file)
  const buf = new Uint8Array(fs.readFileSync(fullPath))
  const pdf = await pdfjs.getDocument({ data: buf }).promise
  const pages = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const pg = await pdf.getPage(i)
    const tc = await pg.getTextContent()
    pages.push(parser.extractPageTexts(tc.items))
  }
  allPages.push(...pages)
  const rows = parser.parsePages(pages, path.basename(exp.file))
  assert.equal(rows.length, 1, `Expected 1 row for ${exp.file}, got ${rows.length}`)
  const row = rows[0]
  for (const [k, v] of Object.entries(exp)) {
    if (k === 'file') continue
    assert.equal(row[k], v, `${exp.file}: mismatch on "${k}"`)
  }
  parsedRows.push(row)
  console.log(`PASS PDF: ${exp.file} -> ${row.waybill} | ${row.penerima} | ${row.kecamatan}`)
}

// 2. Uji multi-page gabungan (10 halaman -> 7 waybill unik karena 4 J&T Official berbagi waybill 1370993199)
const combined = parser.parsePages(allPages, 'gabungan.pdf')
assert.equal(combined.length, 7, `Expected 7 unique waybills in multi-page PDF, got ${combined.length}`)
console.log(`PASS multi-page dedup: ${allPages.length} pages -> ${combined.length} unique resis`)

// 3. Uji OCR raw text (tanpa visualText) untuk 10 x 10.pdf & IDE legacy
const raw10x10 = parser.parseRawText(allPages[5].rawText, 'ocr-10x10')
assert.equal(raw10x10.length, 1)
assert.equal(raw10x10[0].waybill, '1370993199')
assert.equal(raw10x10[0].kecamatan, 'Losarang, Indramayu')

const ideSample = `No. Resi: IDE0012345678
2026-12-23
Pengirim
Nama: MDS The Park Sawangan Nama: BUDI SANTOSO
Nomor Telepon: 08123456789
Penerima
Alamat: Jl. Merdeka No. 1, Cijeruk, Bogor, Jawa Barat - 16740
Nama Produk: Pakaian
Rp 18.000
COD`
const ideRows = parser.parseRawText(ideSample, 'ocr-ide')
assert.equal(ideRows[0].waybill, 'IDE0012345678')
assert.equal(ideRows[0].penerima, 'BUDI SANTOSO')
assert.equal(ideRows[0].tokoId, 'mall-sawangan')
assert.equal(ideRows[0].kecamatan, 'Cijeruk, Bogor')
assert.equal(ideRows[0].biaya, 18000)
assert.equal(ideRows[0].cod, 18000)

// 3b. Uji Lion Official International (INTERPACK, label bahasa Inggris + stream Rp terpisah)
const lionInterRaw = `INTER
88LP1797925957989
Ref: -
POS LION PARCEL PLN GANDUL ADPBFDRM
DEP
KUA
PHGKUA
Created At:
22/12/2026
Estimate:01/01/2027
*Excludes customs SLA
2 kg
10x10x10 cm
CW: 2 kg
1/1
Total Cost
Shipment :
Other : Rp950
DAP
SHIPPER: MATAHARI MALL CIPUTRA ****8031
RECEIVER: LIKKIYA ****6950, NO 32, JALAN TJ 5/7, TAMAN
TEMERLOH JAYA, 28000, TEMERLOH, PAHANG, MALAYSIA
28000 - TEMERLOH, TEMERLOH, PAHANG
PAKAIAN & TEKSTIL
Terms and Conditions Apply. For more information: https://lionparcel.com/sk
INTERPACK
CHARGEABLE
WEIGHT
88LP1797925957989 2 kg POS LION PARCEL PLN GANDUL
PAKAIAN & TEKSTIL
SHIPPER
MATAHARI M. ****8031
RECEIVER
LIKKIYA ****6950
DESTINATION
28000 - TEMERLOH,
TEMERLOH, PAHANG
CREATED AT
22/12/2026
ESTIMATE
01/01/2027
Total Cost
Shipment :
Other : Rp950
DAP
Track your
package here
Terms and Conditions Apply. For more information: https://lionparcel.com/sk
Rp115.000
Rp116.000
Rp115.000
Rp116.000`
const lionInterRows = parser.parseRawText(lionInterRaw, 'lion-interpack.pdf')
assert.equal(lionInterRows.length, 1)
assert.equal(lionInterRows[0].ekspedisi, 'Lion Parcel')
assert.equal(lionInterRows[0].waybill, '88LP1797925957989')
assert.equal(lionInterRows[0].tanggal, '2026-12-22')
assert.equal(lionInterRows[0].tokoId, 'mall-ciputra')
assert.equal(lionInterRows[0].pengirim, 'MDS Mall Ciputra Jakarta')
assert.equal(lionInterRows[0].kotaPengirim, 'Jakarta Barat')
assert.equal(lionInterRows[0].penerima, 'LIKKIYA')
assert.equal(lionInterRows[0].kecamatan, 'Temerloh, Pahang')
assert.equal(lionInterRows[0].biaya, 116000)
assert.equal(lionInterRows[0].cod, 0)
assert.equal(lionInterRows[0].metodePembayaran, 'Non-COD')
console.log('PASS OCR raw text (10x10, IDE legacy, Lion Official INTERPACK)')

// 4. Uji output Excel (.xlsx) sesuai template Rekap MDS The Park Mall Sawangan 23-12-2026.xlsx
const wb = exporter.buildWorkbook(combined, {
  storeName: 'MDS The Park Mall Sawangan',
  kotaPengirim: 'Depok',
})
assert.deepEqual(wb.SheetNames, ['Sheet1'])
const ws = wb.Sheets['Sheet1']
assert.equal(ws['A1'].v, 'BULAN DESEMBER 2026 / MDS THE PARK MALL SAWANGAN')
assert.equal(ws['A1'].s.fill.fgColor.rgb, 'C9DAF8')
assert.equal(ws['B2'].v, 'NO WAYBILL')
assert.equal(ws['C3'].t, 'n')
assert.equal(ws['C3'].z, 'yyyy-mm-dd')
assert.equal(ws['C3'].v, 46380) // 2026-12-24
// Row 4 is DOC-20261101-WA0059 (Non-COD): COD cell must be blank, Metode Pembayaran = "Non-COD"
assert.equal(ws['I4'].v, '')
assert.equal(ws['J4'].v, 'Non-COD')
// Row 3 is COD: COD cell = 20000, Metode Pembayaran = ""
assert.equal(ws['I3'].v, 20000)
assert.equal(ws['J3'].v, '')
// Total row (Row 10..11 for 7 data rows: 3..9)
assert.equal(ws['A10'].v, 'TOTAL BIAYA')
assert.equal(ws['H10'].f, 'SUM(H3:H9)')
assert.equal(ws['I10'].f, 'SUM(I3:I9)')
assert.equal(ws['H10'].s.fill.fgColor.rgb, 'FFE599')
assert.equal(ws['I10'].s.fill.fgColor.rgb, 'FFE599')
assert.equal(ws['!merges'].length, 5)

const xlsxOut = path.join(tmpDir, exporter.buildExportFilename(combined, 'MDS The Park Mall Sawangan'))
XLSX.writeFile(wb, xlsxOut)
assert.ok(fs.existsSync(xlsxOut) && fs.statSync(xlsxOut).size > 4000, 'Exported xlsx should be written cleanly')
console.log(`PASS Excel export: ${path.basename(xlsxOut)} (${fs.statSync(xlsxOut).size} bytes)`)

fs.rmSync(tmpDir, { recursive: true, force: true })
console.log('\nALL ASSERTIONS PASSED!')
