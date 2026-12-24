export interface ResiRow {
  _id: string
  tanggal: string
  waybill: string
  pengirim: string
  kotaPengirim: string
  penerima: string
  kecamatan: string
  biaya: number
  cod: number
  metodePembayaran: string
  ekspedisi: string
  tokoId: string
  keterangan: string
}

export type ToastType = 'info' | 'ok' | 'warn' | 'err'

export interface ToastItem {
  id: number
  msg: string
  type: ToastType
}
