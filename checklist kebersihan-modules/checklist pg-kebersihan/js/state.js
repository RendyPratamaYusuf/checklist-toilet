
export const db = {
  petugas: [],
  forms: {}
};

export const state = {
  role: 'ob',
  lokasi: 'sdm-tu-rt-wanita',
  bulan: new Date().getMonth(),
  tahun: new Date().getFullYear()
};

export let okPin = '';

export function setOkPin(pin) {
  okPin = pin;
}

export function formKey() {
  return state.lokasi + '|' + state.tahun + '|' + state.bulan;
}

export function newForm() {
  return {
    noForm: 'FM/TU-05',
    revisi: '0',
    tglTerbit: '',
    pj: '',
    ketua: '',
    ket: '',
    days: {}
  };
}

export function getForm() {
  const key = formKey();

  if (!db.forms[key]) {
    db.forms[key] = newForm();
  }

  return db.forms[key];
}