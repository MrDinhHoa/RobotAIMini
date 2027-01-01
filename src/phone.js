/**
 * phone.js — app-like layout for phones, and installing the site on the home screen.
 * On a phone the picture fills the screen: tabs at the thumb, one scrolling row of tools, and the
 * side panel opens under (upright) or beside (sideways) the picture. The layout itself is in style.css.
 */
const PHONE = '(max-width: 640px), (max-width: 1000px) and (max-height: 520px) and (pointer: coarse)';
const $ = (id) => document.getElementById(id);

/** onTurn: called after the device was turned; onPanel: after the panel opened or closed. Both frame the picture again. */
export function setupPhone({ onTurn, onPanel }) {
  const body = document.body;
  const sidebar = document.querySelector('.sidebar');
  const card = document.querySelector('.viewport-card');
  const controls = [document.querySelector('.sliders-bar'), document.querySelector('.wheel-grid')];
  const btnPanel = $('btn-panel');

  const openPanel = (open) => {
    const was = body.classList.contains('panel-open');
    const now = body.classList.toggle('panel-open', open && body.classList.contains('phone'));
    if (was !== now) setTimeout(onPanel, 60);
    btnPanel.setAttribute('aria-pressed', String(body.classList.contains('panel-open')));
  };
  btnPanel.addEventListener('click', () => openPanel(!body.classList.contains('panel-open')));
  document.querySelectorAll('button[data-view]').forEach((b) => b.addEventListener('click', () => {
    openPanel(false);
    sidebar.scrollTop = 0;
  }));

  const phone = window.matchMedia(PHONE);
  const apply = () => {
    body.classList.toggle('phone', phone.matches);
    if (phone.matches) sidebar.prepend(...controls);
    else card.append(...controls);
    openPanel(false);
  };
  phone.addEventListener('change', apply);
  apply();

  if (window.matchMedia('(pointer: coarse)').matches) {
    window.matchMedia('(orientation: portrait)').addEventListener('change', () => setTimeout(onTurn, 250));
  }

  // ---------- Full screen ----------
  const full = $('btn-full-app');
  full.hidden = !document.fullscreenEnabled; // iPhone: only by installing
  $('btn-full').hidden = !document.fullscreenEnabled;
  full.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => full.setAttribute('aria-pressed', String(!!document.fullscreenElement)));

  setupInstall();
  return { openPanel };
}

/** Android and desktop Chrome offer a real install prompt; on iPhone and iPad it is a menu entry. */
function setupInstall() {
  const card = $('install-card');
  const button = $('btn-install');
  const KEY = 'robot-install-hidden';
  let hidden = false;
  try { hidden = localStorage.getItem(KEY) === '1'; } catch { /* storage blocked */ }
  const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (hidden || installed || location.protocol !== 'https:') return;
  const show = (text, canPrompt) => {
    $('install-text').textContent = text;
    button.hidden = !canPrompt;
    card.classList.add('show');
  };
  const close = () => {
    card.classList.remove('show');
    try { localStorage.setItem(KEY, '1'); } catch { /* storage blocked */ }
  };
  $('btn-install-close').addEventListener('click', close);
  window.addEventListener('appinstalled', close);

  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) show('Bấm nút Chia sẻ của trình duyệt rồi chọn “Thêm vào MH chính”. Mở từ đó thì chạy toàn màn hình.', false);
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    show('Cài ra màn hình chính để mở như một ứng dụng, toàn màn hình và dùng được khi mất mạng.', true);
    button.onclick = async () => {
      button.disabled = true;
      await e.prompt();
      card.classList.remove('show'); // the prompt works once
    };
  });
}
