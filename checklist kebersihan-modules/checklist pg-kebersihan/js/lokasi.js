// Fitur "Atur lokasi": supervisor menentukan lokasi yang dipegang tiap petugas.
// Petugas yang belum diatur tetap bisa mengisi semua lokasi.
import { sb } from './config.js';
import { LOKASI, LOK } from './constants.js';
import { state } from './state.js';
import { $, must, toast, deviceId } from './database.js';

const SEBUTAN = 'lokasi';
let ov = null;

function buatDialog() {
  if (ov) return ov;

  const style = document.createElement('style');

  style.textContent =
    '.lok-ov{position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,.55)}' +
    '.lok-ov.open{display:flex}' +
    '.lok-box{width:100%;max-width:420px;max-height:90vh;display:flex;flex-direction:column;background:#fff;color:#1b1f23;border-radius:16px;padding:20px}' +
    '.lok-box h3{margin:0 0 4px;font-size:18px}' +
    '.lok-list{overflow-y:auto;margin:12px 0;display:flex;flex-direction:column;gap:6px}' +
    '.lok-list label{flex-direction:row;align-items:center;gap:10px;padding:9px 10px;border:1px solid var(--soft);border-radius:8px;font-weight:500;cursor:pointer}' +
    '.lok-list input{width:auto;margin:0}' +
    '.lok-err{color:var(--bad);font-size:13px;min-height:18px}' +
    '.lok-actions{display:flex;gap:10px;justify-content:flex-end}' +
    '.chips button.lok{width:auto;border-radius:999px;padding:0 10px;font-size:12px;background:#dcefe0}' +
    '.chips button.lok.kosong{background:#fdecea;color:var(--bad)}' +
    '@media print{.lok-ov{display:none!important}}';

  document.head.appendChild(style);

  ov = document.createElement('div');
  ov.className = 'lok-ov';
  ov.innerHTML =
    '<div class="lok-box" role="dialog" aria-modal="true" aria-labelledby="lokJudul">' +
      '<h3 id="lokJudul"></h3>' +
      '<p class="hint" style="margin:0">Centang ' + SEBUTAN + ' yang dipegang. PIN tidak berubah.</p>' +
      '<div class="lok-list" id="lokList"></div>' +
      '<div class="lok-err" id="lokErr" role="alert"></div>' +
      '<div class="lok-actions">' +
        '<button type="button" class="btn" id="lokBatal">Batal</button>' +
        '<button type="button" class="btn primary" id="lokSimpan">Simpan</button>' +
      '</div>' +
    '</div>';

  document.body.appendChild(ov);
  return ov;
}

// simpan(daftarKode) dipanggil saat tombol Simpan ditekan
export function pilihLokasi(nama, terpilih, simpan) {
  buatDialog();

  $('lokJudul').textContent = 'Atur ' + SEBUTAN + ': ' + nama;
  $('lokErr').textContent = '';

  const list = $('lokList');
  list.innerHTML = '';

  LOKASI.forEach(function (l) {
    const label = document.createElement('label');
    const box = document.createElement('input');

    box.type = 'checkbox';
    box.value = l.v;
    box.checked = terpilih.indexOf(l.v) >= 0;

    label.appendChild(box);
    label.appendChild(document.createTextNode(l.t));
    list.appendChild(label);
  });

  $('lokBatal').onclick = function () {
    ov.classList.remove('open');
  };

  $('lokSimpan').onclick = async function () {
    const pilihan = Array.from(list.querySelectorAll('input:checked'))
      .map(function (box) { return box.value; });

    if (!pilihan.length) {
      $('lokErr').textContent = 'Pilih minimal satu ' + SEBUTAN + '.';
      return;
    }

    this.disabled = true;

    try {
      await simpan(pilihan);
      ov.classList.remove('open');
    } catch (e) {
      $('lokErr').textContent = 'Gagal menyimpan: ' + (e.message || e);
    }

    this.disabled = false;
  };

  ov.classList.add('open');
}

export function simpanLokasi(nama, daftar) {
  return must(sb.rpc('atur_lokasi', { p_nama: nama, p_lokasi: daftar }));
}

// Tombol "Atur lokasi" di samping nama petugas (sisi supervisor)
export async function pasangTombolLokasi() {
  if (state.role !== 'sup') return;

  buatDialog();

  let rows;

  try {
    rows = await must(sb.from('petugas').select('nama, petugas_lokasi(lokasi)'));
  } catch (e) {
    toast('Gagal memuat ' + SEBUTAN + ' petugas: ' + (e.message || e), false);
    return;
  }

  const peta = new Map(rows.map(function (r) {
    return [r.nama, r.petugas_lokasi.map(function (x) { return x.lokasi; })];
  }));

  $('chips').querySelectorAll('li').forEach(function (li) {
    const nama = li.firstChild.textContent;
    const punya = (peta.get(nama) || []).filter(function (v) { return LOK[v]; });

    let tombol = li.querySelector('.lok');

    if (!tombol) {
      tombol = document.createElement('button');
      tombol.type = 'button';
      li.insertBefore(tombol, li.querySelector('.pin'));
    }

    tombol.className = punya.length ? 'lok' : 'lok kosong';
    tombol.textContent = 'Atur ' + SEBUTAN + (punya.length ? ' (' + punya.length + ')' : '');
    tombol.title = punya.length
      ? punya.map(function (v) { return LOK[v]; }).join(', ')
      : 'Belum diatur';

    tombol.onclick = function () {
      pilihLokasi(nama, punya, async function (daftar) {
        await simpanLokasi(nama, daftar);
        toast('Tersimpan', true);
        pasangTombolLokasi();
      });
    };
  });
}

// Sisi petugas: hanya lokasi miliknya yang bisa dipilih
export async function batasiLokasi(pin) {
  bebaskanLokasi();

  const result = await sb.rpc('lokasi_petugas', { p_pin: pin, p_device: deviceId() });

  // Kalau gagal dimuat, server tetap menolak simpan di luar lokasi miliknya
  if (result.error || !result.data.ok) return;

  const milik = result.data.lokasi.filter(function (v) { return LOK[v]; });

  if (!milik.length) return;

  const select = $('lokasi');

  Array.from(select.options).forEach(function (o) {
    o.disabled = milik.indexOf(o.value) < 0;
  });

  if (milik.indexOf(state.lokasi) < 0) {
    select.value = milik[0];
    select.onchange();
  }
}

export function bebaskanLokasi() {
  Array.from($('lokasi').options).forEach(function (o) {
    o.disabled = false;
  });
}
