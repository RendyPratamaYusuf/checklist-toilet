import { sb } from './config.js';
import { db } from './state.js';
import { $, must, toast } from './database.js';
import { pilihLokasi, simpanLokasi, pasangTombolLokasi } from './lokasi.js';

/* ---------------------------------------------------------------
   Dialog PIN (tengah layar, menggantikan alert/confirm bawaan browser)
   Dua tahap: konfirmasi -> hasil PIN (angka besar + tombol salin)
   Gaya disisipkan dari sini supaya file ini berdiri sendiri.
   --------------------------------------------------------------- */
let pinOv = null;
let pinCloseOnEsc = true;

function ensurePinDialog() {
  if (pinOv) return pinOv;

  const style = document.createElement('style');

  style.textContent =
    '.pin-ov{position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;' +
      'padding:16px;background:rgba(15,23,42,.55);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}' +
    '.pin-ov.open{display:flex}' +
    '.pin-box{width:100%;max-width:380px;background:#fff;color:#1b1f23;border-radius:16px;padding:24px 22px 20px;' +
      'text-align:center;box-shadow:0 24px 48px -12px rgba(0,0,0,.35);animation:pinRise .22s cubic-bezier(.2,.7,.2,1)}' +
    '.pin-box h3{margin:0 0 6px;font-size:18px}' +
    '.pin-note{margin:0;font-size:13.5px;line-height:1.5;color:#5a6672}' +
    '.pin-code{margin:18px 0 6px;padding:16px 8px 16px calc(8px + .3em);border:2px dashed #9db6dc;border-radius:12px;' +
      'background:#f1f5fb;color:#14304f;font:700 42px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;' +
      'letter-spacing:.3em;user-select:all;-webkit-user-select:all}' +
    '.pin-actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:18px}' +
    '@keyframes pinRise{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}' +
    '@media print{.pin-ov{display:none!important}}';

  document.head.appendChild(style);

  pinOv = document.createElement('div');
  pinOv.className = 'pin-ov';

  pinOv.innerHTML =
    '<div class="pin-box" role="dialog" aria-modal="true" aria-labelledby="pinTitle">' +
      '<h3 id="pinTitle"></h3>' +
      '<p class="pin-note" id="pinNote"></p>' +
      '<div class="pin-code" id="pinCode" hidden></div>' +
      '<div class="pin-actions" id="pinActions"></div>' +
    '</div>';

  document.body.appendChild(pinOv);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && pinOv.classList.contains('open') && pinCloseOnEsc) {
      closePinDialog();
    }
  });

  return pinOv;
}

function closePinDialog() {
  if (pinOv) pinOv.classList.remove('open');
}

function openPinDialog(opts) {
  const ov = ensurePinDialog();

  $('pinTitle').textContent = opts.title;
  $('pinNote').textContent = opts.note || '';

  const code = $('pinCode');

  if (opts.code) {
    code.textContent = opts.code;
    code.hidden = false;
  } else {
    code.textContent = '';
    code.hidden = true;
  }

  // Saat PIN tampil, Esc tidak menutup supaya tidak hilang tanpa sengaja
  pinCloseOnEsc = !opts.code;

  const actions = $('pinActions');
  actions.innerHTML = '';

  opts.buttons.forEach(function (b) {
    const btn = document.createElement('button');

    btn.type = 'button';
    btn.className = 'btn' + (b.primary ? ' primary' : '');
    btn.textContent = b.text;

    btn.onclick = function () {
      b.onClick(btn);
    };

    actions.appendChild(btn);
  });

  ov.classList.add('open');

  const first = actions.querySelector('.primary') || actions.firstChild;
  if (first) first.focus();
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    try {
      const area = document.createElement('textarea');

      area.value = text;
      area.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(area);
      area.select();

      const ok = document.execCommand('copy');

      area.remove();
      return ok;
    } catch (e2) {
      return false;
    }
  }
}

function showPinResult(name, pin) {
  pin = String(pin);

  openPinDialog({
    title: 'PIN untuk ' + name,
    note:
      'PIN hanya tampil sekali dan tidak bisa dilihat lagi. ' +
      'Catat atau salin sekarang, lalu berikan langsung ke yang bersangkutan.',
    code: pin,
    buttons: [
      {
        text: 'Salin PIN',
        onClick: async function (btn) {
          const ok = await copyText(pin);

          btn.textContent = ok ? 'Tersalin ✓' : 'Gagal salin, catat manual';

          setTimeout(function () {
            btn.textContent = 'Salin PIN';
          }, 1800);
        }
      },
      { text: 'Selesai', primary: true, onClick: closePinDialog }
    ]
  });
}

function askNewPin(name) {
  openPinDialog({
    title: 'Buat PIN baru untuk ' + name + '?',
    note: 'PIN lama tidak berlaku lagi.',
    buttons: [
      { text: 'Batal', onClick: closePinDialog },
      {
        text: 'Buat PIN',
        primary: true,
        onClick: async function (btn) {
          btn.disabled = true;

          try {
            const pin = await must(
              sb.rpc('buat_pin', { p_nama: name })
            );

            showPinResult(name, pin);
          } catch (e) {
            closePinDialog();
            toast('Gagal membuat PIN: ' + (e.message || e), false);
          }
        }
      }
    ]
  });
}

export async function addPetugas() {
  const name = $('namaBaru').value.trim();

  if (!name) return;

  if (db.petugas.some(function (x) {
    return x.toLowerCase() === name.toLowerCase();
  })) {
    $('namaBaru').value = '';
    return;
  }

  // Petugas baru wajib dipilihkan lokasi dulu
  pilihLokasi(name, [], async function (daftar) {
    await must(
      sb.from('petugas').insert({ nama: name })
    );

    db.petugas.push(name);
    $('namaBaru').value = '';

    try {
      await simpanLokasi(name, daftar);
    } catch (e) {
      toast('Nama tersimpan, tapi lokasi gagal disimpan. Tekan "Atur lokasi".', false);
    }

    renderPetugasLists();
  });
}

export function renderPetugasLists() {
  const list = $('chips');

  list.innerHTML = '';

  db.petugas.forEach(function (name) {
    const li = document.createElement('li');

    li.appendChild(document.createTextNode(name));

    const pinButton = document.createElement('button');

    pinButton.type = 'button';
    pinButton.className = 'pin';
    pinButton.textContent = 'PIN';
    pinButton.title = 'Buat / reset PIN ' + name;

    pinButton.onclick = function () {
      askNewPin(name);
    };

    li.appendChild(pinButton);

    const deleteButton = document.createElement('button');

    deleteButton.type = 'button';
    deleteButton.textContent = '×';
    deleteButton.title = 'Hapus ' + name;

    deleteButton.onclick = async function () {
      if (!confirm(
        'Hapus ' + name + ' dari daftar petugas? PIN-nya ikut terhapus.'
      )) return;

      try {
        await must(
          sb.from('petugas').delete().eq('nama', name)
        );

        db.petugas.splice(db.petugas.indexOf(name), 1);

        renderPetugasLists();
      } catch (e) {
        toast('Gagal menghapus nama: ' + (e.message || e), false);
      }
    };

    li.appendChild(deleteButton);
    list.appendChild(li);
  });

  pasangTombolLokasi();
}
