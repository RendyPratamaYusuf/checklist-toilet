import { sb } from './config.js';
import { PARAMS, MONTHS } from './constants.js';
import { state, getForm, okPin, setOkPin } from './state.js';
import { $, must, deviceId } from './database.js';
import { renderSheet } from './render.js';
import { batasiLokasi, bebaskanLokasi } from './lokasi.js';

let pinLocked = false;
let pinTimer = null;

export function buildItems() {
  const box = $('items');
  box.innerHTML = '';

  PARAMS.forEach(function (p, i) {
    const row = document.createElement('div');

    row.className = 'item';
    row.innerHTML =
      '<div class="nm">' + (i + 1) + '. ' + p + '</div>' +
      '<div class="seg">' +
      '<label data-v="1"><input type="radio" name="s' + i + '" value="1"><span>o Bersih</span></label>' +
      '<label data-v="2"><input type="radio" name="s' + i + '" value="2"><span>x Kotor</span></label>' +
      '</div>';

    box.appendChild(row);
  });

  box.addEventListener('change', paintSeg);
}

export function paintSeg() {
  const labels = $('items').querySelectorAll('label');

  labels.forEach(function (label) {
    const on = label.querySelector('input').checked;

    label.classList.toggle('on-ok', on && label.dataset.v === '1');
    label.classList.toggle('on-bad', on && label.dataset.v === '2');
  });
}

export function loadPanel() {
  const day = $('tanggal').value
    ? +$('tanggal').value.split('-')[2]
    : 0;

  const entry = getForm().days[day];

  PARAMS.forEach(function (_, i) {
    const value = entry ? entry.s[i] : 0;
    const radios = document.getElementsByName('s' + i);

    radios[0].checked = value === 1;
    radios[1].checked = value === 2;
  });

  paintSeg();
}

export function setMsg(text, ok) {
  const message = $('msgOb');

  message.textContent = text;
  message.className = 'msg ' + (ok ? 'ok' : 'err');
}

function lockCountdown(seconds) {
  const message = $('msgPin');

  pinLocked = true;
  $('btnPin').disabled = true;

  clearInterval(pinTimer);

  function tick() {
    if (seconds <= 0) {
      clearInterval(pinTimer);
      pinLocked = false;
      $('btnPin').disabled = false;

      message.textContent = 'Silakan coba masukkan PIN lagi.';
      message.className = 'msg ok';
      return;
    }

    message.textContent =
      'Terlalu banyak PIN salah. Coba lagi ' + seconds + ' detik lagi.';

    message.className = 'msg err';
    seconds--;
  }

  tick();
  pinTimer = setInterval(tick, 1000);
}

export async function verifyPin() {
  if (pinLocked) return;

  const pin = $('pinOb').value.trim();
  const message = $('msgPin');

  if (!/^\d{6}$/.test(pin)) {
    message.textContent = 'PIN harus 6 digit angka.';
    message.className = 'msg err';
    return;
  }

  $('btnPin').disabled = true;
  message.textContent = 'Mengecek…';
  message.className = 'msg ok';

  try {
    const result = await must(
      sb.rpc('cek_pin', {
        p_pin: pin,
        p_device: deviceId()
      })
    );

    if (!result.ok) {
      setOkPin('');
      $('obForm').hidden = true;
      bebaskanLokasi();

      const lock = /(\d+) detik/.exec(result.error || '');

      if (lock) {
        lockCountdown(+lock[1]);
      } else {
        message.textContent = result.error;
        message.className = 'msg err';
      }
    } else {
      setOkPin(pin);
      await batasiLokasi(pin);

      $('namaOb').textContent = 'Halo, ' + result.nama;
      message.textContent = '';
      $('obForm').hidden = false;

      setMsg('', true);
      loadPanel();
    }
  } catch (e) {
    message.textContent = 'Gagal: ' + (e.message || e);
    message.className = 'msg err';
  }

  if (!pinLocked) {
    $('btnPin').disabled = false;
  }
}

export async function saveOb() {
  if (!okPin) {
    setMsg('Masukkan PIN dulu.', false);
    return;
  }

  if (!$('tanggal').value) {
    setMsg('Tanggal membersihkan belum diisi.', false);
    return;
  }

  const items = [];

  for (let i = 0; i < PARAMS.length; i++) {
    let value = 0;

    const radios = document.getElementsByName('s' + i);

    if (radios[0].checked) value = 1;
    else if (radios[1].checked) value = 2;

    if (!value) {
      setMsg(
        'Masih ada yang belum dipilih: nomor ' +
        (i + 1) + ' (' + PARAMS[i] + ').',
        false
      );
      return;
    }

    items.push(value);
  }

  const day = +$('tanggal').value.split('-')[2];
  const button = $('btnSimpanOb');

  button.disabled = true;
  setMsg('Menyimpan…', true);

  try {
    const result = await must(
      sb.rpc('simpan_checklist', {
        p_pin: okPin,
        p_device: deviceId(),
        p_lokasi: state.lokasi,
        p_tahun: state.tahun,
        p_bulan: state.bulan + 1,
        p_tanggal: day,
        p_items: items
      })
    );

    if (!result.ok) {
      setMsg(result.error, false);
    } else {
      getForm().days[day] = {
        s: items,
        p: result.nama
      };

      renderSheet();

      setOkPin('');
      $('pinOb').value = '';
      $('obForm').hidden = true;
      bebaskanLokasi();

      const message = $('msgPin');

      message.textContent =
        'Tersimpan: tanggal ' + day + ' ' +
        MONTHS[state.bulan] + ' ' + state.tahun +
        ' oleh ' + result.nama + '.';

      message.className = 'msg ok';
    }
  } catch (e) {
    setMsg('Gagal menyimpan: ' + (e.message || e), false);
  }

  button.disabled = false;
}
