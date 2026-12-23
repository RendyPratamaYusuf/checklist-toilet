import { sb } from './config.js';
import { $, refresh } from './database.js';
import { state } from './state.js';
import { setRole } from './main.js';
import { renderAll } from './render.js';

export function showLogin() {
  let overlay = $('loginOv');

  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'loginOv';

    overlay.style.cssText =
      'position:fixed;top:0;left:0;right:0;bottom:0;' +
      'background:rgba(0,0,0,.5);display:none;align-items:center;' +
      'justify-content:center;z-index:10000;padding:16px';

    overlay.innerHTML =
      '<div style="background:#fff;color:#222;border-radius:10px;padding:20px;width:100%;max-width:340px;font:14px sans-serif">' +
      '<h3 style="margin:0 0 12px">Login Supervisor</h3>' +
      '<input id="loginEmail" type="text" placeholder="Username" autocomplete="username" autocapitalize="off" style="width:100%;box-sizing:border-box;padding:8px;margin-bottom:8px">' +
      '<div style="position:relative;margin-bottom:8px">' +
      '<input id="loginPass" type="password" placeholder="Password" autocomplete="current-password" autocapitalize="off" style="width:100%;box-sizing:border-box;padding:8px 44px 8px 8px">' +
      '<button id="loginMata" type="button" style="position:absolute;top:0;bottom:0;right:0;width:40px;margin:0;padding:0;display:flex;align-items:center;justify-content:center;background:none;border:0;color:#555;cursor:pointer"></button>' +
      '</div>' +
      '<div id="loginErr" style="color:#c62828;min-height:18px;margin-bottom:8px"></div>' +
      '<button id="loginGo" type="button" style="padding:8px 14px">Masuk</button> ' +
      '<button id="loginBatal" type="button" style="padding:8px 14px">Batal</button>' +
      '</div>';

    document.body.appendChild(overlay);

    const style = document.createElement('style');
    style.textContent = '@media print{#loginOv{display:none!important}}';
    document.head.appendChild(style);

    $('loginGo').onclick = doLogin;

    $('loginMata').onclick = function () {
      lihatPassword($('loginPass').type === 'password');
    };

    $('loginBatal').onclick = function () {
      overlay.style.display = 'none';
    };

    $('loginPass').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') doLogin();
    });
  }

  $('loginErr').textContent = '';
  lihatPassword(false);
  overlay.style.display = 'flex';
  $('loginEmail').focus();
}

// Ikon mata: tampilkan atau sembunyikan password
const IKON_MATA = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
const IKON_MATA_CORET = IKON_MATA.replace('</svg>', '<path d="M3 3l18 18"/></svg>');

function lihatPassword(lihat) {
  const tombol = $('loginMata');
  const label = lihat ? 'Sembunyikan password' : 'Tampilkan password';

  $('loginPass').type = lihat ? 'text' : 'password';
  tombol.innerHTML = lihat ? IKON_MATA_CORET : IKON_MATA;
  tombol.setAttribute('aria-label', label);
  tombol.title = label;
}

async function doLogin() {
  const user = $('loginEmail').value.trim().toLowerCase();
  const pass = $('loginPass').value;

  if (!user || !pass) {
    $('loginErr').textContent = 'Isi username dan password.';
    return;
  }

  const email = user + '@checklist.local';

  $('loginGo').disabled = true;

  try {
    const result = await sb.auth.signInWithPassword({
      email,
      password: pass
    });

    if (result.error) {
      $('loginErr').textContent =
        result.error.status === 400
          ? 'Username atau password salah.'
          : 'Gagal login: ' + result.error.message;

      return;
    }

    $('loginPass').value = '';
    $('loginOv').style.display = 'none';

    setRole('sup');
    await refresh();
    renderAll();

  } catch (e) {
    $('loginErr').textContent = 'Gagal login: ' + e.message;
  } finally {
    $('loginGo').disabled = false;
  }
}

export function initAuth() {
  const out = document.createElement('button');

  out.type = 'button';
  out.textContent = 'Keluar (logout)';
  out.style.cssText = 'margin-bottom:10px';

  out.onclick = async function () {
    await sb.auth.signOut();
    setRole('ob');
    await refresh();
    renderAll();
  };

  $('panelSup').insertBefore(out, $('panelSup').firstChild);

  sb.auth.onAuthStateChange(function (event, session) {
    if (!session && state.role === 'sup') {
      setRole('ob');
    }
  });
}
