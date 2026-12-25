import { sb } from './config.js';
import { PARAMS, MONTHS, LOKASI, LOK } from './constants.js';
import { state, getForm } from './state.js';

import {
  $, must, toast, flush, refresh,
  daysIn, iso, queueSaveSettings
} from './database.js';

import {
  buildItems, paintSeg, verifyPin, saveOb
} from './ob.js';

import {
  addPetugas, renderPetugasLists
} from './supervisor.js';

import { renderAll, renderSheet } from './render.js';
import { showLogin, initAuth } from './auth.js';
import { bebaskanLokasi } from './lokasi.js';

export function setRole(role) {
  state.role = role;
  if (role === 'sup') bebaskanLokasi();

  $('tabOb').classList.toggle('active', role === 'ob');
  $('tabSup').classList.toggle('active', role === 'sup');

  $('panelOb').hidden = role !== 'ob';
  $('panelSup').hidden = role !== 'sup';

  renderSheet();
}

function buildLokasi() {
  const select = $('lokasi');
  const groups = {};

  select.innerHTML = '';

  LOKASI.forEach(function (location) {
    if (!groups[location.g]) {
      groups[location.g] = document.createElement('optgroup');
      groups[location.g].label = location.g;
      select.appendChild(groups[location.g]);
    }

    const option = document.createElement('option');

    option.value = location.v;
    option.textContent = location.t;

    groups[location.g].appendChild(option);
  });

  select.value = state.lokasi;
}

function syncDateToMonth() {
  const current = $('tanggal').value
    ? +$('tanggal').value.split('-')[2]
    : 1;

  const day = Math.min(
    current,
    daysIn(state.tahun, state.bulan)
  );

  $('tanggal').value = iso(state.tahun, state.bulan, day);
}

async function refreshPage() {
  await refresh();
  renderAll();
}

function bind() {
  $('tabOb').onclick = function () {
    setRole('ob');
    refreshPage();
  };

  $('tabSup').onclick = async function () {
    const result = await sb.auth.getSession();

    if (!result.data.session) {
      showLogin();
      return;
    }

    setRole('sup');
    refreshPage();
  };

  $('lokasi').onchange = function () {
    state.lokasi = this.value;
    renderAll();
    refreshPage();
  };

  $('bulan').onchange = function () {
    state.bulan = +this.value;
    syncDateToMonth();
    renderAll();
    refreshPage();
  };

  $('tahun').onchange = function () {
    const year = parseInt(this.value, 10);

    if (!year) {
      this.value = state.tahun;
      return;
    }

    state.tahun = year;

    syncDateToMonth();
    renderAll();
    refreshPage();
  };

  $('tanggal').onchange = function () {
    if (!this.value) return;

    const parts = this.value.split('-');

    state.tahun = +parts[0];
    state.bulan = +parts[1] - 1;

    $('tahun').value = state.tahun;
    $('bulan').value = state.bulan;

    renderAll();
    refreshPage();
  };

  $('btnPin').onclick = verifyPin;

  $('pinOb').addEventListener('keydown', function (event) {
    if (event.key === 'Enter') verifyPin();
  });

  $('btnSemuaBersih').onclick = function () {
    PARAMS.forEach(function (_, i) {
      const radio = document.querySelector(
        'input[name="s' + i + '"][value="1"]'
      );

      radio.checked = true;
    });

    paintSeg();
  };

  $('btnSimpanOb').onclick = saveOb;

  ['noForm', 'revisi', 'tglTerbit', 'pj', 'ketua'].forEach(function (id) {
    $(id).addEventListener('input', function () {
      getForm()[id] = this.value;

      queueSaveSettings();
      renderSheet();
    });
  });

  $('btnTambah').onclick = addPetugas;

  $('namaBaru').addEventListener('keydown', function (event) {
    if (event.key === 'Enter') addPetugas();
  });

  $('btnHapusBulan').onclick = async function () {
    const question =
      'Kosongkan semua centang bulan ' +
      MONTHS[state.bulan] + ' ' + state.tahun +
      ' untuk ' + LOK[state.lokasi] + '?';

    if (!confirm(question)) return;

    try {
      await flush();

      await must(
        sb.from('checklist_entries').delete()
          .eq('lokasi', state.lokasi)
          .eq('tahun', state.tahun)
          .eq('bulan', state.bulan + 1)
      );

      getForm().days = {};

      renderAll();
      toast('Centang bulan ini dikosongkan', true);

    } catch (e) {
      toast('Gagal mengosongkan: ' + (e.message || e), false);
    }
  };

  $('btnCetak').onclick = doPrint;
}

function doPrint() {
  const oldTitle = document.title;

  document.title =
    'Checklist-' +
    (LOK[state.lokasi] || state.lokasi).replace(/\s+/g, '-') +
    '-' + MONTHS[state.bulan] +
    '-' + state.tahun;

  function restore() {
    document.title = oldTitle;
    window.removeEventListener('afterprint', restore);
  }

  window.addEventListener('afterprint', restore);

  window.print();
}

function init() {
  buildLokasi();

  MONTHS.forEach(function (month, index) {
    const option = document.createElement('option');

    option.value = index;
    option.textContent = month;

    $('bulan').appendChild(option);
  });

  $('bulan').value = state.bulan;
  $('tahun').value = state.tahun;

  $('tanggal').value = iso(
    state.tahun,
    state.bulan,
    new Date().getDate()
  );

  const today = new Date();
  const yesterday = new Date();

  yesterday.setDate(today.getDate() - 1);

  $('tanggal').max = iso(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  $('tanggal').min = iso(
    yesterday.getFullYear(),
    yesterday.getMonth(),
    yesterday.getDate()
  );

  buildItems();
  bind();

  setRole('ob');

  renderAll();
  refreshPage();
  initAuth();

  const mobile = /Android|iPhone|iPad|iPod/i.test(
    navigator.userAgent
  );

  $('hintCetak').textContent = mobile
    ? 'Di HP: tekan "Cetak / Simpan PDF", lalu pilih "Simpan sebagai PDF" (atau "Save as PDF") pada tujuan cetak. Ukuran kertas A4 landscape sudah diatur otomatis.'
    : 'Di Windows: tekan "Cetak / Simpan PDF", lalu pilih printer atau "Simpan sebagai PDF" pada tujuan. Ukuran kertas A4 landscape sudah diatur otomatis.';
}

init();
