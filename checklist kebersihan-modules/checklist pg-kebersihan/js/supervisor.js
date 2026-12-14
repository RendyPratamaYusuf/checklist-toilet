
import { sb } from './config.js';
import { db } from './state.js';
import { $, must, toast } from './database.js';

export async function addPetugas() {
  const name = $('namaBaru').value.trim();

  if (!name) return;

  if (db.petugas.some(function (x) {
    return x.toLowerCase() === name.toLowerCase();
  })) {
    $('namaBaru').value = '';
    return;
  }

  try {
    await must(
      sb.from('petugas').insert({ nama: name })
    );

    db.petugas.push(name);
    $('namaBaru').value = '';

    renderPetugasLists();
  } catch (e) {
    toast('Gagal menambah nama: ' + (e.message || e), false);
  }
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

    pinButton.onclick = async function () {
      if (!confirm(
        'Buat PIN baru untuk ' + name +
        '? PIN lama tidak berlaku lagi.'
      )) return;

      try {
        const pin = await must(
          sb.rpc('buat_pin', { p_nama: name })
        );

        alert(
          'PIN untuk ' + name + ': ' + pin +
          '\n\nCatat dan berikan langsung ke yang bersangkutan. ' +
          'PIN tidak bisa dilihat lagi.'
        );
      } catch (e) {
        toast('Gagal membuat PIN: ' + (e.message || e), false);
      }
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
}