
import { PARAMS, MONTHS, LOK, PEMEGANG } from './constants.js';
import { state, getForm } from './state.js';
import {
  $, daysIn, initials, queueSaveDay, queueSaveSettings
} from './database.js';
import { loadPanel } from './ob.js';
import { renderPetugasLists } from './supervisor.js';

export function renderAll() {
  const form = getForm();

  $('noForm').value = form.noForm;
  $('revisi').value = form.revisi;
  $('tglTerbit').value = form.tglTerbit;
  $('pj').value = form.pj;
  $('ketua').value = form.ketua;

  renderPetugasLists();
  loadPanel();
  renderSheet();
}

function fmtDate(value) {
  if (!value) return '    /    /' + state.tahun;

  const parts = value.split('-');

  return parts[2] + '/' + parts[1] + '/' + parts[0];
}

export function renderSheet() {
  const form = getForm();
  const totalDays = daysIn(state.tahun, state.bulan);
  const editable = state.role === 'sup';

  $('vNoForm').textContent = form.noForm;
  $('vRevisi').textContent = form.revisi;
  $('vTgl').textContent = fmtDate(form.tglTerbit);
  $('vLokasi').textContent = LOK[state.lokasi] || state.lokasi;
  $('vBulan').textContent = MONTHS[state.bulan];
  $('vTahun').textContent = state.tahun;
  $('vPj').textContent = form.pj;
  $('vKetua').textContent = form.ketua;

  const names = [];

  Object.keys(form.days).forEach(function (day) {
    const name = form.days[day].p;

    if (name && names.indexOf(name) < 0) {
      names.push(name);
    }
  });

  $('vPetugas').textContent = names.join(', ');

  const table = $('tbl');

  table.innerHTML = '';

  let head1 =
    '<tr>' +
    '<th rowspan="2" class="c-no">NO</th>' +
    '<th rowspan="2" class="c-par">PARAMETER PENGECEKAN</th>' +
    '<th colspan="31">TANGGAL</th>' +
    '<th rowspan="2" class="c-ket">KETERANGAN</th>' +
    '</tr>';

  let head2 = '<tr>';

  for (let day = 1; day <= 31; day++) {
    head2 += '<th class="c-day">' + day + '</th>';
  }

  head2 += '</tr>';

  table.insertAdjacentHTML('beforeend', head1 + head2);

  function dayClass(day) {
    if (day > totalDays) return 'off';

    const weekday = new Date(
      state.tahun,
      state.bulan,
      day
    ).getDay();

    return (weekday === 0 || weekday === 6) ? 'wk' : '';
  }

  PARAMS.forEach(function (parameter, rowIndex) {
    const tr = document.createElement('tr');

    tr.innerHTML =
      '<td>' + (rowIndex + 1) + '</td>' +
      '<td class="c-par">' + parameter + '</td>';

    for (let day = 1; day <= 31; day++) {
      const td = document.createElement('td');
      let cls = dayClass(day);

      const entry = form.days[day];
      const value = entry ? entry.s[rowIndex] : 0;

      if (value === 1) {
        td.textContent = 'o';
        cls += ' ok';
      }

      if (value === 2) {
        td.textContent = 'x';
        cls += ' bad';
      }

      if (editable && day <= totalDays) {
        cls += ' edit';
        td.onclick = makeToggle(day, rowIndex);
      }

      td.className = cls.trim();
      tr.appendChild(td);
    }

    if (rowIndex === 0) {
      const cell = document.createElement('td');

      cell.className = 'c-ket';
      cell.rowSpan = PARAMS.length + 1;

      const textarea = document.createElement('textarea');

      textarea.value = form.ket;
      textarea.placeholder = 'Catatan';
      textarea.readOnly = !editable;

      textarea.addEventListener('input', function () {
        getForm().ket = textarea.value;
        queueSaveSettings();
      });

      cell.appendChild(textarea);
      tr.appendChild(cell);
    }

    table.appendChild(tr);
  });

  const parafRow = document.createElement('tr');

  parafRow.className = 'paraf';
  parafRow.innerHTML =
    '<td colspan="2" class="c-par">PARAF PELAKSANA</td>';

  for (let day = 1; day <= 31; day++) {
    const cell = document.createElement('td');

    cell.className = dayClass(day);

    const entry = form.days[day];

    if (entry && entry.p) {
      cell.textContent = initials(entry.p);
      cell.title = entry.p;
    }

    parafRow.appendChild(cell);
  }

  table.appendChild(parafRow);
}

function makeToggle(day, row) {
  return function () {
    const form = getForm();

    if (!form.days[day]) {
      form.days[day] = {
        s: PARAMS.map(function () {
          return 0;
        }),
        p: ''
      };
    }

    form.days[day].s[row] =
      (form.days[day].s[row] + 1) % 3;

    const entry = form.days[day];

    if (
      entry.s.every(function (value) {
        return value === 0;
      }) &&
      !entry.p
    ) {
      delete form.days[day];
    }

    queueSaveDay(day);
    renderSheet();
  };
}