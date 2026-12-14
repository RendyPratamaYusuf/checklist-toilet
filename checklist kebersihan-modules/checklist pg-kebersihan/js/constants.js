
export const PARAMS = [
  'Membersihkan Kloset/Urinor',
  'Menyikat Lantai',
  'Menyikat Dinding',
  'Menyediakan Tissue dan Sabun Tangan',
  'Membersihkan Wastafel dan Cermin',
  'Membuang Sampah',
  'Memeriksa dan Membersihkan saluran Air',
  'Membersihkan Keset Lantai'
];

export const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April',
  'Mei', 'Juni', 'Juli', 'Agustus',
  'September', 'Oktober', 'November', 'Desember'
];

export const LOKASI = [
  { v: 'sdm-tu-rt-wanita', t: 'Gedung SDM, TU, dan RT Wanita', g: 'Gedung SDM, TU, dan RT', p: 'Junaedi'},
   { v: 'sdm-tu-rt-pria', t: 'Gedung SDM, TU, dan RT Pria', g: 'Gedung SDM, TU, dan RT', p: 'Junaedi'},
   { v: 'utama-vip-pria', t: 'Gedung Utama VIP Pria', g: 'Gedung Utama', p: 'Unus Hidayat'},
   { v: 'utama-vip-wanita', t: 'Gedung Utama VIP Wanita', g: 'Gedung Utama', p: 'Unus Hidayat'},
   { v: 'utama-pria', t: 'Gedung Utama Pria', g: 'Gedung Utama', p: 'Unus Hidayat'},
   { v: 'utama-disabilitas', t: 'Gedung Utama Disabilitas', g: 'Gedung Utama', p: 'Unus Hidayat'},
   { v: 'utama-wanita', t: 'Gedung Utama Wanita', g: 'Gedung Utama', p: 'Unus Hidayat'},
   { v: 'utama-tempat-wudhu', t: 'Gedung Utama Tempat Wudhu', g: 'Gedung Utama', p: 'Unus Hidayat'},
];

export const LOK = {};

LOKASI.forEach(function(l){
  LOK[l.v]=l.t;
});

export const PEMEGANG = {};

LOKASI.forEach(function(l){
  PEMEGANG [l.v] = l.p;
});
