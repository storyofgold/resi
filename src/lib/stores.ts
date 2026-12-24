export interface StoreInfo {
  id: string
  name: string
  kota: string
  /** Keywords/phrases matched case-insensitively against sender text (then full resi text) */
  aliases: string[]
}

// Daftar 17 toko aktif Hans Logistik (sumber: Daftar-Toko-HansLogistik.xlsx)
// Semua nama toko mengandung kata "Mall" agar mudah match dengan ID toko (mall-*) saat upload laporan.
export const STORES: StoreInfo[] = [
  {
    id: 'mall-bip-bandung',
    name: 'MDS Mall BIP Bandung',
    kota: 'Bandung',
    aliases: ['bip bandung', 'mall bip', 'mal bip', 'bandung indah plaza', 'matahari bip', 'mds bip'],
  },
  {
    id: 'mall-deltamas',
    name: 'MDS AEON Mall Deltamas',
    kota: 'Bekasi',
    aliases: ['aeon mall deltamas', 'aeon deltamas', 'deltamas', 'mall-deltamas'],
  },
  {
    id: 'mall-arion',
    name: 'MDS Mall Arion',
    kota: 'Jakarta Timur',
    aliases: ['mall arion', 'mal arion', 'matahari arion', 'mds arion', 'arion'],
  },
  {
    id: 'mall-atrium-senen',
    name: 'MDS Mall Atrium Senen',
    kota: 'Jakarta Pusat',
    aliases: ['mall atrium senen', 'atrium senen', 'plaza atrium', 'matahari atrium', 'mds atrium'],
  },
  {
    id: 'mall-cibinong',
    name: 'MDS Mall Cibinong',
    kota: 'Bogor',
    aliases: ['matahari cibinong', 'mds cibinong', 'mall cibinong', 'mal cibinong', 'cibinong city', 'matahari cib', 'cibinong'],
  },
  {
    id: 'mall-cilandak',
    name: 'MDS Mall Cilandak Town Square',
    kota: 'Jakarta Selatan',
    aliases: ['cilandak town square', 'cilandak', 'citos', 'matahari cilandak', 'mds cilandak'],
  },
  {
    id: 'mall-ciputra',
    name: 'MDS Mall Ciputra Jakarta',
    kota: 'Jakarta Barat',
    aliases: ['mal ciputra', 'mall ciputra', 'ciputra jakarta', 'matahari ciputra', 'mds ciputra', 'citraland'],
  },
  {
    id: 'mall-detos',
    name: 'MDS Mall DETOS',
    kota: 'Depok',
    aliases: ['mall detos', 'detos', 'depok town square', 'matahari detos', 'mds detos'],
  },
  {
    id: 'mall-gajah-mada',
    name: 'MDS Mall Gajah Mada',
    kota: 'Jakarta Pusat',
    aliases: ['mall gajah mada', 'gajah mada', 'matahari gajah mada', 'mds gajah mada'],
  },
  {
    id: 'mall-daan-mogot',
    name: 'MDS Mall Daan Mogot',
    kota: 'Jakarta Barat',
    aliases: ['daan mogot', 'matahari daan mogot', 'mds daan mogot'],
  },
  {
    id: 'mall-grage',
    name: 'MDS Mall Grage Cirebon',
    kota: 'Cirebon',
    aliases: ['grage', 'mall grage', 'mal grage', 'matahari cirebon', 'matahari grage', 'mds grage'],
  },
  {
    id: 'mall-indramayu',
    name: 'MDS Mall Indramayu',
    kota: 'Indramayu',
    aliases: ['mall indramayu', 'mal indramayu', 'matahari indrama', 'matahari ind', 'mds indramayu', 'cso matahari, kec. indramayu', 'indramayu, cso matahari'],
  },
  {
    id: 'mall-pondok-gede',
    name: 'MDS Mall Pondok Gede',
    kota: 'Bekasi',
    aliases: ['pondok gede', 'matahari pondok gede', 'mds pondok gede'],
  },
  {
    id: 'mall-metropolitan-matahari',
    name: 'MDS Metropolitan Mall Bekasi',
    kota: 'Bekasi',
    aliases: ['metropolitan mall', 'metropolitan mal', 'metropolitan bekasi', 'matahari metropolitan', 'mds metropolitan'],
  },
  {
    id: 'mall-pejaten',
    name: 'MDS The Park Mall Pejaten',
    kota: 'Jakarta Selatan',
    aliases: ['the park mall pejaten', 'the park pejaten', 'park pejaten', 'pejaten', 'matahari pejaten', 'mds pejaten'],
  },
  {
    id: 'mall-puri',
    name: 'MDS St. Moritz Lippo Mall Puri',
    kota: 'Jakarta Barat',
    aliases: ['st. moritz', 'st moritz', 'lippo mall puri', 'lippo mal puri', 'mall puri', 'mal puri', 'matahari puri', 'mds puri'],
  },
  {
    id: 'mall-sawangan',
    name: 'MDS The Park Mall Sawangan',
    kota: 'Depok',
    aliases: ['the park mall sawangan', 'the park sawangan', 'park sawangan', 'mall sawangan', 'mal sawangan', 'matahari sawangan', 'mds sawangan', 'sawangan'],
  },
]

export function getStoreById(id: string): StoreInfo | undefined {
  return STORES.find(s => s.id === id)
}

function matchAliases(haystack: string): StoreInfo | undefined {
  const lower = haystack.toLowerCase().replace(/\s+/g, ' ')
  // Longer aliases win first so "matahari indrama" beats shorter partial matches
  let best: { store: StoreInfo; len: number } | undefined
  for (const store of STORES) {
    for (const alias of store.aliases) {
      if (lower.includes(alias) && (!best || alias.length > best.len)) {
        best = { store, len: alias.length }
      }
    }
    if (lower.includes(store.id) && (!best || store.id.length > best.len)) {
      best = { store, len: store.id.length }
    }
    const cleanName = store.name.toLowerCase()
    if (lower.includes(cleanName) && (!best || cleanName.length > best.len)) {
      best = { store, len: cleanName.length }
    }
  }
  return best?.store
}

/**
 * Deteksi toko dari teks pengirim terlebih dahulu (agar alamat penerima tidak salah cocok),
 * lalu fallback ke teks penerima / seluruh resi hanya jika menyebut Matahari/MDS/CSO (mis. resi retur).
 */
export function detectStore(senderContext: string, fullText?: string): StoreInfo | undefined {
  if (senderContext) {
    const bySender = matchAliases(senderContext)
    if (bySender) return bySender
  }
  if (fullText && /\b(matahari|mds|shopntalk|cso\s+matahari)\b/i.test(fullText)) {
    // Only scan lines mentioning a Matahari/MDS store to avoid matching receiver cities like "Cibinong"
    const storeLines = fullText
      .split('\n')
      .filter(l => /\b(matahari|mds|shopntalk|cso)\b/i.test(l))
      .join(' ')
    const byStoreLine = matchAliases(storeLines)
    if (byStoreLine) return byStoreLine
  }
  return undefined
}
