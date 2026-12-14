
import { sb } from './config.js';
import { db, state, getForm, newForm, formKey } from './state.js';

let pending = {};
let loadSeq = 0;

export function $(id) {
  return document.getElementById(id);
}

export function toast(text, ok) {
  let el = $('toastDb');

  if (!el) {
    el = document.createElement('div');
    el.id = 'toastDb';
    el.style.cssText =
      'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);' +
      'padding:8px 14px;border-radius:8px;color:#fff;font:14px sans-serif;' +
      'z-index:9999;max-width:90%';

    document.body.appendChild(el);

    const style = document.createElement('style');
    style.textContent = '@media print{#toastDb{display:none!important}}';
    document.head.appendChild(style);
  }

  el.style.background = ok ? '#2e7d32' : '#c62828';
  el.textContent = text;
  el.style.display = 'block';

  clearTimeout(el._t);

  el._t = setTimeout(function () {
    el.style.display = 'none';
  }, ok ? 1500 : 5000);
}

export async function must(p) {
  const result = await p;

  if (result.error) {
    throw result.error;
  }

  return result.data;
}

export function errText(e) {
  const message = (e && e.message) || String(e);

  return /row-level security/i.test(message)
    ? 'Sesi login habis atau tidak punya izin. Silakan login ulang sebagai supervisor.'
    : message;
}

export function daysIn(y, m) {
  return new Date(y, m + 1, 0).getDate();
}

export function pad(n) {
  return n < 10 ? '0' + n : '' + n;
}

export function iso(y, m, d) {
  return y + '-' + pad(m + 1) + '-' + pad(d);
}

export function initials(name) {
  return name.trim()
    .split(/\s+/)
    .map(function (word) {
      return word.charAt(0);
    })
    .join('')
    .slice(0, 3)
    .toUpperCase();
}

export function deviceId() {
  try {
    let id = localStorage.getItem('dev_id');

    if (!id) {
      id = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : String(Math.random()).slice(2) + Date.now();

      localStorage.setItem('dev_id', id);
    }

    return id;
  } catch (e) {
    return 'no-storage';
  }
}

export function dbUpsertDay(lokasi, tahun, bulan, tanggal, petugas, items) {
  return must(
    sb.from('checklist_entries').upsert({
      lokasi,
      tahun,
      bulan: bulan + 1,
      tanggal,
      petugas,
      items,
      updated_at: new Date().toISOString()
    }, {
      onConflict: 'lokasi,tahun,bulan,tanggal'
    })
  );
}

export function dbDeleteDay(lokasi, tahun, bulan, tanggal) {
  return must(
    sb.from('checklist_entries').delete()
      .eq('lokasi', lokasi)
      .eq('tahun', tahun)
      .eq('bulan', bulan + 1)
      .eq('tanggal', tanggal)
  );
}

export function dbUpsertSettings(ctx) {
  const f = ctx.f;

  return must(
    sb.from('form_settings').upsert({
      lokasi: ctx.lokasi,
      tahun: ctx.tahun,
      bulan: ctx.bulan + 1,
      no_formulir: f.noForm,
      revisi: f.revisi,
      tgl_terbit: f.tglTerbit || null,
      penanggung_jawab: f.pj,
      ketua: f.ketua,
      ket: f.ket,
      updated_at: new Date().toISOString()
    }, {
      onConflict: 'lokasi,tahun,bulan'
    })
  );
}

function later(key, fn) {
  if (pending[key]) {
    clearTimeout(pending[key].t);
  }

  pending[key] = {
    fn,
    t: setTimeout(function () {
      run(key);
    }, 700)
  };
}

export function run(key) {
  const item = pending[key];

  if (!item) {
    return Promise.resolve();
  }

  clearTimeout(item.t);
  delete pending[key];

  return item.fn()
    .then(function () {
      toast('Tersimpan', true);
    })
    .catch(function (e) {
      toast('Gagal menyimpan: ' + errText(e), false);
    });
}

export function flush() {
  return Promise.all(
    Object.keys(pending).map(run)
  );
}

export function queueSaveSettings() {
  const ctx = {
    lokasi: state.lokasi,
    tahun: state.tahun,
    bulan: state.bulan,
    f: getForm()
  };

  later('f|' + formKey(), function () {
    return dbUpsertSettings(ctx);
  });
}

export function queueSaveDay(day) {
  const ctx = {
    lokasi: state.lokasi,
    tahun: state.tahun,
    bulan: state.bulan,
    f: getForm()
  };

  later('d|' + formKey() + '|' + day, function () {
    const entry = ctx.f.days[day];

    return entry
      ? dbUpsertDay(
          ctx.lokasi,
          ctx.tahun,
          ctx.bulan,
          day,
          entry.p || '',
          entry.s
        )
      : dbDeleteDay(ctx.lokasi, ctx.tahun, ctx.bulan, day);
  });
}

export async function refresh() {
  const seq = ++loadSeq;

  const lokasi = state.lokasi;
  const tahun = state.tahun;
  const bulan = state.bulan;

  try {
    await flush();

    const result = await Promise.all([
      must(
        sb.from('form_settings').select('*')
          .eq('lokasi', lokasi)
          .eq('tahun', tahun)
          .eq('bulan', bulan + 1)
          .maybeSingle()
      ),

      must(
        sb.from('checklist_entries')
          .select('tanggal, petugas, items')
          .eq('lokasi', lokasi)
          .eq('tahun', tahun)
          .eq('bulan', bulan + 1)
      ),

      must(
        sb.from('petugas').select('nama')
          .order('created_at', { ascending: true })
      )
    ]);

    if (seq !== loadSeq) return;

    const settings = result[0];
    const rows = result[1];
    const names = result[2];

    const form = newForm();

    if (settings) {
      if (settings.no_formulir != null) {
        form.noForm = settings.no_formulir;
      }

      if (settings.revisi != null) {
        form.revisi = settings.revisi;
      }

      form.tglTerbit = settings.tgl_terbit || '';
      form.pj = settings.penanggung_jawab || '';
      form.ketua = settings.ketua || '';
      form.ket = settings.ket || '';
    }

    rows.forEach(function (row) {
      form.days[row.tanggal] = {
        s: row.items,
        p: row.petugas || ''
      };
    });

    db.forms[lokasi + '|' + tahun + '|' + bulan] = form;

    db.petugas = names.map(function (row) {
      return row.nama;
    });

  } catch (e) {
    if (seq === loadSeq) {
      toast('Gagal memuat data: ' + errText(e), false);
    }
  }
}