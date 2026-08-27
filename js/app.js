/* ===== Firebase Config ===== */
const firebaseConfig = {
  apiKey: "AIzaSyCLwXA16aP1qzeM5vu4t5BZQZuqKpyrE1E",
  authDomain: "playsyncer-admin.firebaseapp.com",
  projectId: "playsyncer-admin",
  storageBucket: "playsyncer-admin.firebasestorage.app",
  messagingSenderId: "42617062862",
  appId: "1:42617062862:web:f168d47395bf77ba6d979f",
  measurementId: "G-6K77VTM3SX"
};

/* Firebase init (compat SDK – loaded via CDN before this file) */
let db = null;
let _dbReady = null;
let _usersCache = null;
let games = [];

const AUTH_KEY = 'ps-panel-auth';
const THEME_KEY = 'ps-panel-theme';

const DEFAULT_ADMIN = {
  id: 'user-001',
  username: 'mahdiar',
  password: '123456789',
  name: 'مدیر سیستم',
  role: 'admin',
  createdAt: new Date().toISOString(),
  lastLogin: null
};

function initFirebase() {
  if (_dbReady) return _dbReady;
  _dbReady = (async () => {
    if (typeof firebase === 'undefined') {
      console.error('Firebase SDK not loaded');
      _usersCache = [DEFAULT_ADMIN];
      games = [];
      return false;
    }
    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      db = firebase.firestore();
      // Load users
      const usersSnap = await db.collection('panel').doc('users').get();
      if (usersSnap.exists && Array.isArray(usersSnap.data().list) && usersSnap.data().list.length) {
        _usersCache = usersSnap.data().list;
      } else {
        _usersCache = [DEFAULT_ADMIN];
        await db.collection('panel').doc('users').set({ list: _usersCache });
      }
      // Load games
      const gamesSnap = await db.collection('panel').doc('games').get();
      if (gamesSnap.exists && Array.isArray(gamesSnap.data().list)) {
        games = gamesSnap.data().list;
      } else {
        games = [];
        await db.collection('panel').doc('games').set({ list: [] });
      }
      return true;
    } catch (err) {
      console.error('Firebase init error:', err);
      _usersCache = _usersCache || [DEFAULT_ADMIN];
      games = games || [];
      return false;
    }
  })();
  return _dbReady;
}

/* ===== Users (Firestore-backed, sync API via cache) ===== */
function loadUsers() {
  return _usersCache && _usersCache.length ? _usersCache : [DEFAULT_ADMIN];
}

function saveUsers(list) {
  _usersCache = list;
  if (!db) return;
  db.collection('panel').doc('users').set({ list: list }).catch(e => console.error('saveUsers', e));
}

function getCurrentUser() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !session.username) return null;
    const users = loadUsers();
    const u = users.find(x => x.username === session.username);
    if (!u) return null;
    return { ...u, password: undefined };
  } catch (_) { return null; }
}

function isAuthenticated() {
  return !!getCurrentUser();
}

function isAdmin() {
  const u = getCurrentUser();
  return u && u.role === 'admin';
}

function login(username, password) {
  const users = loadUsers();
  const u = users.find(x => x.username === username && x.password === password);
  if (!u) return { ok: false, error: 'نام کاربری یا رمز عبور اشتباه است' };
  u.lastLogin = new Date().toISOString();
  saveUsers(users);
  try {
    localStorage.setItem(AUTH_KEY, JSON.stringify({
      username: u.username,
      role: u.role,
      name: u.name,
      loginAt: new Date().toISOString()
    }));
  } catch (_) {}
  return { ok: true, user: { ...u, password: undefined } };
}

function logout() {
  try { localStorage.removeItem(AUTH_KEY); } catch (_) {}
  window.location.href = 'login.html';
}

function requireAuth(options) {
  options = options || {};
  const user = getCurrentUser();
  if (!user) {
    window.location.href = 'login.html';
    return null;
  }
  if (options.adminOnly && user.role !== 'admin') {
    window.location.href = 'games.html';
    return null;
  }
  return user;
}

function updateHeaderUser() {
  const user = getCurrentUser();
  if (!user) return;
  const chip = document.querySelector('.user-chip');
  if (chip) {
    const avatar = chip.querySelector('.user-avatar');
    const nameEl = chip.querySelector('.user-name');
    if (avatar) avatar.textContent = user.role === 'admin' ? 'ادمین' : 'مشاهده';
    if (nameEl) nameEl.textContent = user.name || user.username;
  }
}

function buildSidebarNav(activePage) {
  const user = getCurrentUser();
  const isAdm = user && user.role === 'admin';
  let html = `
        <a href="games.html" class="nav-item${activePage === 'games' ? ' active' : ''}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 12h4M8 10v4M15 13h.01M18 11h.01"/><rect x="2" y="6" width="20" height="12" rx="2"/></svg>
          <span>بازی‌ها</span>
          <span class="nav-dot"></span>
        </a>`;
  if (isAdm) {
    html += `
        <a href="users.html" class="nav-item${activePage === 'users' ? ' active' : ''}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span>مدیریت کاربران</span>
          <span class="nav-dot"></span>
        </a>`;
  }
  html += `
        <a href="settings.html" class="nav-item${activePage === 'settings' ? ' active' : ''}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          <span>تنظیمات</span>
          <span class="nav-dot"></span>
        </a>`;
  return html;
}

function injectSidebarNav(activePage) {
  const nav = document.querySelector('.sidebar-nav');
  if (nav) nav.innerHTML = buildSidebarNav(activePage);
}

function bindLogoHome() {
  // لوگو → صفحه اصلی (بازی‌ها)
  const logo = document.querySelector('.sidebar-logo');
  if (logo) {
    logo.style.cursor = 'pointer';
    logo.addEventListener('click', (e) => {
      if (e.target.closest('#sidebar-collapse-btn')) return;
      window.location.href = 'games.html';
    });
  }
  // چیپ کاربر بالا راست → تنظیمات
  const userChip = document.querySelector('.user-chip');
  if (userChip) {
    userChip.setAttribute('href', 'settings.html');
    userChip.setAttribute('title', 'تنظیمات');
  }
}

/** انیمیشن ورود صفحه — برای همه صفحات یکسان */
function triggerPageEnterAnimation() {
  const main = document.querySelector('.main-content');
  if (!main) return;
  main.classList.remove('page-enter');
  // force reflow
  void main.offsetWidth;
  main.classList.add('page-enter');
  document.querySelectorAll('.page-header, .card, .table-wrap, .games-grid, .settings-grid, .filters-bar, .alphabet-nav, .stats-grid').forEach((el, i) => {
    el.classList.remove('fade-rise');
    void el.offsetWidth;
    el.style.animationDelay = (0.05 + i * 0.04) + 's';
    el.classList.add('fade-rise');
  });
}
/* ===== Mock Data ===== */
const GAME_NAMES = [
  'Spider-Man 2', 'God of War Ragnarok', 'Horizon Forbidden West', 'Gran Turismo 7',
  'Demon Souls Remake', 'Returnal', 'Ratchet & Clank Rift Apart', 'Death Stranding Directors Cut',
  'Final Fantasy VII Rebirth', 'Final Fantasy XVI', 'Ghost of Tsushima Directors Cut', 'Bloodborne',
  'The Last of Us Part II Remastered', 'Uncharted Legacy of Thieves', 'Marvels Spider-Man Remastered',
  'Sackboy A Big Adventure', 'Destruction AllStars', 'Astro Playroom', 'Resident Evil 4 Remake',
  'Resident Evil Village', 'Elden Ring', 'Cyberpunk 2077 Ultimate', 'Baldurs Gate 3', 'Tekken 8',
  'Street Fighter 6', 'Mortal Kombat 1', 'Call of Duty Modern Warfare III', 'Assassins Creed Mirage',
  'Hogwarts Legacy', 'Alan Wake 2', 'Helldivers 2', 'Stellar Blade', 'Rise of the Ronin',
  'Dragon Dogma 2', 'Wukong Black Myth'
];

const PLATFORMS = ['PS5', 'PS4', 'PS4+PS5'];
const IMAGE_SEEDS = ['gaming1','neon2','cyber3','space4','warrior5','racing6','fantasy7','dark8','epic9','battle10','hero11','shadow12','fire13','ice14','storm15'];

/* PRNG سبک (LCG) — سریع‌تر از Math.sin */
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createMockGames() {
  const TOTAL = 500;
  const list = new Array(TOTAL);
  const baseTime = Date.UTC(2026, 7, 25);
  const dayMs = 86400000;
  const nameLen = GAME_NAMES.length;
  const platLen = PLATFORMS.length;
  const seedLen = IMAGE_SEEDS.length;

  for (let i = 0; i < TOTAL; i++) {
    const rnd = mulberry32(i + 1);
    const base = GAME_NAMES[i % nameLen];
    const batch = (i / nameLen) | 0;
    const name = batch === 0 ? base : base + ' ' + (batch + 1);
    const platform = PLATFORMS[(rnd() * platLen) | 0];
    const status = rnd() > 0.25 ? 'active' : 'inactive';
    const accountCount = ((rnd() * 480) | 0) + 5;
    const createdDays = ((rnd() * 300) | 0) + 1;
    const updatedDays = (rnd() * createdDays) | 0;
    const imageSeed = IMAGE_SEEDS[(rnd() * seedLen) | 0] + i;
    list[i] = {
      id: 'game-' + String(i + 1).padStart(3, '0'),
      name,
      image: 'https://picsum.photos/seed/' + imageSeed + '/600/400',
      platform,
      status,
      productId: 'PRD-' + String(10000 + i * 37).slice(0, 5),
      accountCount,
      description: name + ' یک بازی محبوب پلی‌استیشن است که در فروشگاه مدیریت می‌شود.',
      createdAt: new Date(baseTime - createdDays * dayMs).toISOString(),
      updatedAt: new Date(baseTime - updatedDays * dayMs).toISOString(),
      pinned: rnd() > 0.82
    };
  }
  return list;
}

const CATEGORIES = [
  { id: 'cat-1', name: 'اکشن', slug: 'action', gameCount: 12, color: '#ef4444' },
  { id: 'cat-2', name: 'ماجراجویی', slug: 'adventure', gameCount: 9, color: '#f59e0b' },
  { id: 'cat-3', name: 'نقش‌آفرینی', slug: 'rpg', gameCount: 8, color: '#8b5cf6' },
  { id: 'cat-4', name: 'ورزشی', slug: 'sports', gameCount: 5, color: '#10b981' },
  { id: 'cat-5', name: 'مسابقه‌ای', slug: 'racing', gameCount: 4, color: '#3b82f6' },
  { id: 'cat-6', name: 'ترسناک', slug: 'horror', gameCount: 3, color: '#64748b' },
  { id: 'cat-7', name: 'استراتژی', slug: 'strategy', gameCount: 2, color: '#ec4899' },
  { id: 'cat-8', name: 'مبارزه‌ای', slug: 'fighting', gameCount: 4, color: '#f97316' }
];

/* ===== Storage (Firestore-backed) ===== */
const STORAGE_KEY = 'ps-panel-games-v2'; // legacy, unused for cloud

function loadGames() {
  return games;
}

let _saveGamesTimer = null;
function saveGames(list) {
  games = list;
  if (!db) return;
  if (_saveGamesTimer) clearTimeout(_saveGamesTimer);
  _saveGamesTimer = setTimeout(() => {
    db.collection('panel').doc('games').set({ list: games }).catch(e => console.error('saveGames', e));
    _saveGamesTimer = null;
  }, 200);
}

function findGameIndex(id) {
  for (let i = 0; i < games.length; i++) {
    if (games[i].id === id) return i;
  }
  return -1;
}

/* ===== Theme ===== */
function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'light') {
    root.classList.add('light');
    root.style.colorScheme = 'light';
  } else {
    root.classList.remove('light');
    root.style.colorScheme = 'dark';
  }
  localStorage.setItem(THEME_KEY, theme);
}

function initTheme() {
  const stored = localStorage.getItem(THEME_KEY) || 'dark';
  applyTheme(stored);
}

function toggleTheme() {
  const isLight = document.documentElement.classList.contains('light');
  applyTheme(isLight ? 'dark' : 'light');
}

/* ===== Sidebar ===== */
function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const openBtn = document.getElementById('menu-btn');
  const closeBtn = document.getElementById('sidebar-close');
  const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches;

  // دکمه جمع‌کردن به نوار آیکون داخل هدر سایدبار
  const logoRow = sidebar?.querySelector('.sidebar-logo');
  if (logoRow && !document.getElementById('sidebar-collapse-btn')) {
    const collapseBtn = document.createElement('button');
    collapseBtn.type = 'button';
    collapseBtn.id = 'sidebar-collapse-btn';
    collapseBtn.className = 'sidebar-collapse-btn';
    collapseBtn.setAttribute('aria-label', 'جمع و باز کردن منو');
    collapseBtn.title = 'جمع / باز کردن سایدبار';
    collapseBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>';
    logoRow.appendChild(collapseBtn);
  }
  const collapseBtn = document.getElementById('sidebar-collapse-btn');

  function openMobile() {
    if (sidebar) sidebar.classList.remove('closed');
    if (overlay) overlay.classList.add('show');
  }
  function closeMobile() {
    if (sidebar) sidebar.classList.add('closed');
    if (overlay) overlay.classList.remove('show');
  }

  function expandDesktop() {
    document.body.classList.remove('sidebar-collapsed');
    if (sidebar) sidebar.classList.remove('closed');
    localStorage.setItem('ps-sidebar-collapsed', '0');
  }
  function collapseDesktop() {
    document.body.classList.add('sidebar-collapsed');
    if (sidebar) sidebar.classList.remove('closed');
    localStorage.setItem('ps-sidebar-collapsed', '1');
  }
  function toggleDesktop() {
    if (document.body.classList.contains('sidebar-collapsed')) expandDesktop();
    else collapseDesktop();
  }

  // حالت اولیه
  if (isDesktop()) {
    if (localStorage.getItem('ps-sidebar-collapsed') === '1') collapseDesktop();
    else expandDesktop();
  } else {
    closeMobile();
    document.body.classList.remove('sidebar-collapsed');
  }

  if (openBtn) {
    openBtn.addEventListener('click', () => {
      if (isDesktop()) {
        // در دسکتاپ این دکمه معمولاً مخفی است؛ اگر بود جمع/باز
        toggleDesktop();
      } else {
        // موبایل: باز و بسته کردن سایدبار
        if (sidebar && sidebar.classList.contains('closed')) openMobile();
        else closeMobile();
      }
    });
  }
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      if (isDesktop()) collapseDesktop();
      else closeMobile();
    });
  }
  if (overlay) overlay.addEventListener('click', closeMobile);
  if (collapseBtn) {
    collapseBtn.addEventListener('click', () => {
      if (isDesktop()) toggleDesktop();
      else {
        if (sidebar?.classList.contains('closed')) openMobile();
        else closeMobile();
      }
    });
  }

  window.addEventListener('resize', () => {
    if (isDesktop()) {
      if (overlay) overlay.classList.remove('show');
      if (localStorage.getItem('ps-sidebar-collapsed') === '1') collapseDesktop();
      else expandDesktop();
    } else {
      document.body.classList.remove('sidebar-collapsed');
      closeMobile();
    }
  });


  // با کلیک روی لینک منو در موبایل، سایدبار بسته شود
  document.querySelectorAll('.sidebar-nav').forEach(nav => {
    nav.addEventListener('click', (e) => {
      const link = e.target.closest('a.nav-item');
      if (!link) return;
      if (!isDesktop()) closeMobile();
    });
  });

  const path = window.location.pathname.split('/').pop() || 'index.html';
  const file = path === '' || path === '/' ? 'index.html' : path;

  document.querySelectorAll('.nav-item').forEach(item => {
    const href = item.getAttribute('href') || '';
    const hrefFile = href.split('/').pop();
    const label = item.querySelector('span')?.textContent?.trim();
    if (label) item.setAttribute('title', label);

    let active = false;

    if (file === 'index.html' && (hrefFile === 'index.html' || href === './' || href === 'index.html')) {
      active = true;
    } else if (
      (file === 'games.html' || file === 'game-details.html' || file === 'edit-game.html') &&
      hrefFile === 'games.html'
    ) {
      active = true;
    } else if (file === 'categories.html' && hrefFile === 'categories.html') {
      active = true;
    } else if (file === 'accounts.html' && hrefFile === 'accounts.html') {
      active = true;
    } else if (file === 'reports.html' && hrefFile === 'reports.html') {
      active = true;
    } else if (file === 'support.html' && hrefFile === 'support.html') {
      active = true;
    } else if (file === 'settings.html' && hrefFile === 'settings.html') {
      active = true;
    } else if (file === 'users.html' && hrefFile === 'users.html') {
      active = true;
    }

    if (active) item.classList.add('active');
    else item.classList.remove('active');
  });
}

/* ===== Dropdowns — event delegation (بدون bind روی هر کارت) ===== */
let _dropdownsBound = false;
function initDropdowns() {
  if (_dropdownsBound) return;
  _dropdownsBound = true;

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('.dropdown-trigger');
    if (trigger) {
      e.stopPropagation();
      const menu = trigger.closest('.dropdown')?.querySelector('.dropdown-menu');
      if (!menu) return;
      const wasOpen = menu.classList.contains('open');
      document.querySelectorAll('.dropdown-menu.open').forEach(m => m.classList.remove('open'));
      if (!wasOpen) menu.classList.add('open');
      return;
    }
    document.querySelectorAll('.dropdown-menu.open').forEach(menu => {
      if (!menu.closest('.dropdown')?.contains(e.target)) {
        menu.classList.remove('open');
      }
    });
  });
}

/* ===== Helpers ===== */
const PLATFORM_LABELS = { 'PS4+PS5': 'PS4 + PS5', PS5: 'PS5 Only', PS4: 'PS4 Only' };
function platformLabel(p) {
  return PLATFORM_LABELS[p] || 'PS4 Only';
}

const _faDateCache = new Map();
function formatFaDate(iso) {
  if (!iso) return '';
  let cached = _faDateCache.get(iso);
  if (cached !== undefined) return cached;
  try {
    cached = new Date(iso).toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    cached = iso;
  }
  _faDateCache.set(iso, cached);
  return cached;
}

function debounce(fn, ms) {
  let t = null;
  return function debounced(...args) {
    if (t) clearTimeout(t);
    t = setTimeout(() => {
      t = null;
      fn.apply(this, args);
    }, ms);
  };
}

function showToast(msg, opts = {}) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const t = document.createElement('div');
  t.className = 'toast';
  const icon = opts.icon || '✓';
  t.innerHTML = `<span class="toast-icon">${icon}</span><span>${msg}</span>`;
  container.appendChild(t);
  const life = opts.duration || 3200;
  setTimeout(() => {
    t.classList.add('toast-out');
    setTimeout(() => t.remove(), 350);
  }, life);
}


/* ===== Confirm Modal (جایگزین confirm مرورگر) ===== */
function showConfirm(message, opts = {}) {
  return new Promise((resolve) => {
    let overlay = document.getElementById('confirm-modal');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'confirm-modal';
      overlay.className = 'modal-overlay confirm-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.innerHTML = `
        <div class="modal confirm-modal" onclick="event.stopPropagation()">
          <div class="confirm-icon" id="confirm-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>
          </div>
          <h3 id="confirm-title">تأیید</h3>
          <p id="confirm-message"></p>
          <div class="modal-actions confirm-actions">
            <button type="button" class="btn-ghost" id="confirm-cancel">انصراف</button>
            <button type="button" class="btn-danger" id="confirm-ok">تأیید</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
    }
    const title = opts.title || 'تأیید';
    const okText = opts.okText || 'تأیید';
    const cancelText = opts.cancelText || 'انصراف';
    const danger = opts.danger !== false;
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    const okBtn = document.getElementById('confirm-ok');
    okBtn.textContent = okText;
    okBtn.className = danger ? 'btn-danger' : 'btn-primary';
    document.getElementById('confirm-cancel').textContent = cancelText;
    document.body.classList.add('modal-open');
    overlay.classList.add('open');
    overlay.style.display = 'flex';

    const cleanup = (result) => {
      overlay.classList.remove('open');
      overlay.style.display = 'none';
      document.body.classList.remove('modal-open');
      okBtn.onclick = null;
      document.getElementById('confirm-cancel').onclick = null;
      overlay.onclick = null;
      resolve(result);
    };
    okBtn.onclick = () => cleanup(true);
    document.getElementById('confirm-cancel').onclick = () => cleanup(false);
    overlay.onclick = (e) => { if (e.target === overlay) cleanup(false); };
  });
}


/* ===== Game Card HTML ===== */
function gameCardHTML(game) {
  const isActive = game.status === 'active';
  return `
  <div class="game-card" data-id="${game.id}">
    <div class="game-card-img" onclick="location.href='game-details.html?id=${game.id}'">
      <img src="${game.image}" alt="${game.name}" loading="lazy" onerror="this.style.display='none'">
      <div class="overlay"></div>
      <div class="platform-badge"><span class="badge badge-platform">${platformLabel(game.platform)}</span></div>
      ${game.pinned ? `<div class="pin-badge"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/></svg></div>` : ''}
      <div class="status-badge">
        <span class="badge ${isActive ? 'badge-active' : 'badge-inactive'}">
          <span class="badge-dot" style="background:${isActive ? 'var(--success)' : 'var(--error)'}"></span>
          ${isActive ? 'فعال' : 'غیرفعال'}
        </span>
      </div>
    </div>
    <div class="game-card-body">
      <h3 onclick="location.href='game-details.html?id=${game.id}'">${game.name}</h3>
      <div class="game-meta">
        <div class="meta-row"><span class="label">شناسه محصول</span><span class="value" style="font-family:monospace">${game.productId}</span></div>
        <div class="meta-row"><span class="label">تعداد اکانت‌ها</span><span class="value">${game.accountCount.toLocaleString('fa-IR')}</span></div>
        <div class="meta-row"><span class="label">تاریخ ایجاد</span><span class="value">${formatFaDate(game.createdAt)}</span></div>
      </div>
      <div class="game-card-footer">
        <a href="game-details.html?id=${game.id}" class="view-link">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          مشاهده
        </a>
        <div class="dropdown">
          <button type="button" class="dropdown-trigger" aria-label="منو">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>
          </button>
          <div class="dropdown-menu">
            <button type="button" class="dropdown-item" onclick="location.href='game-details.html?id=${game.id}'">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              مشاهده بازی
            </button>
            <button type="button" class="dropdown-item" data-edit-game="${game.id}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              ویرایش بازی
            </button>
            <button type="button" class="dropdown-item" data-action="toggle-status" data-id="${game.id}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18.36 6.64A9 9 0 1 1 5.64 5.64"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
              ${isActive ? 'غیرفعال کردن' : 'فعال کردن'}
            </button>
            <button type="button" class="dropdown-item" data-action="toggle-pin" data-id="${game.id}">
              ${game.pinned ? 'حذف از پین' : 'افزودن به پین'}
            </button>
            <div class="dropdown-divider"></div>
            <button type="button" class="dropdown-item danger" data-action="delete" data-id="${game.id}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              حذف بازی
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

/* ===== Actions — mutate in-place (بدون map روی ۵۰۰ آیتم) ===== */
function handleGameActions() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (!id) return;
    const idx = findGameIndex(id);
    if (idx < 0 && action !== 'delete') return;

    if (action === 'toggle-status') {
      games[idx].status = games[idx].status === 'active' ? 'inactive' : 'active';
      saveGames(games);
      showToast('وضعیت بازی تغییر کرد');
      if (typeof renderGamesPage === 'function') renderGamesPage();
      else if (typeof renderDetail === 'function') renderDetail();
      else location.reload();
    } else if (action === 'toggle-pin') {
      games[idx].pinned = !games[idx].pinned;
      saveGames(games);
      showToast(games[idx].pinned ? 'به پین اضافه شد' : 'از پین حذف شد');
      if (typeof renderGamesPage === 'function') renderGamesPage();
      else if (typeof renderDetail === 'function') renderDetail();
      else location.reload();
    } else if (action === 'delete') {
      showConfirm('آیا از حذف این بازی مطمئن هستید؟', {
        title: 'حذف بازی',
        okText: 'حذف بازی',
        cancelText: 'انصراف',
        danger: true
      }).then((ok) => {
        if (!ok) return;
        if (idx >= 0) games.splice(idx, 1);
        else games = games.filter(g => g.id !== id);
        saveGames(games);
        showToast('بازی حذف شد');
        if (typeof renderGamesPage === 'function') renderGamesPage();
        else if (location.pathname.includes('game-details')) location.href = 'games.html';
        else location.reload();
      });
    }
  });
}

/* ===== Add Game Modal ===== */
function getAddGameModalHTML() {
  return `
  <div class="modal-overlay" id="add-game-modal" role="dialog" aria-modal="true" aria-labelledby="add-game-title">
    <div class="modal modal-lg" onclick="event.stopPropagation()">
      <div class="modal-header">
        <h3 id="add-game-title">افزودن بازی جدید</h3>
        <button type="button" class="modal-close" id="add-game-close" aria-label="بستن">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <form id="add-game-form">
        <div class="form-group">
          <label for="modal-name">نام بازی</label>
          <input type="text" id="modal-name" required placeholder="مثلاً Spider-Man 2" autocomplete="off" />
        </div>
        <div class="form-group">
          <label for="modal-productId">شناسه محصول</label>
          <input type="text" id="modal-productId" required placeholder="PRD-12345" autocomplete="off" />
        </div>
        <div class="form-group">
          <label>پلتفرم</label>
          <div class="custom-select" id="modal-platform" data-value="PS5">
            <button type="button" class="custom-select-trigger" aria-haspopup="listbox">
              <span class="cs-label">PS5 Only</span>
              <svg class="cs-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="custom-select-options" role="listbox">
              <button type="button" class="custom-select-option selected" data-value="PS5">PS5 Only</button>
              <button type="button" class="custom-select-option" data-value="PS4">PS4 Only</button>
              <button type="button" class="custom-select-option" data-value="PS4+PS5">PS4 + PS5</button>
            </div>
          </div>
        </div>
        <div class="form-group">
          <label for="modal-accountCount">تعداد اکانت</label>
          <input type="number" id="modal-accountCount" min="0" value="10" />
        </div>
        <div class="form-group">
          <label for="modal-image">آدرس تصویر (اختیاری)</label>
          <input type="url" id="modal-image" placeholder="https://..." />
        </div>
        <div class="form-group">
          <label for="modal-description">توضیحات</label>
          <textarea id="modal-description" placeholder="توضیحات بازی..."></textarea>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-ghost" id="add-game-cancel">انصراف</button>
          <button type="submit" class="btn-primary">ذخیره بازی</button>
        </div>
      </form>
    </div>
  </div>`;
}

function openAddGameModal() {
  let overlay = document.getElementById('add-game-modal');
  if (!overlay) {
    document.body.insertAdjacentHTML('beforeend', getAddGameModalHTML());
    overlay = document.getElementById('add-game-modal');
    bindAddGameModal();
  }
  overlay.classList.add('open');
  document.body.classList.add('modal-open');
  const nameInput = document.getElementById('modal-name');
  if (nameInput) setTimeout(() => nameInput.focus(), 50);
}

function closeAddGameModal() {
  const overlay = document.getElementById('add-game-modal');
  if (overlay) overlay.classList.remove('open');
  document.body.classList.remove('modal-open');
  const form = document.getElementById('add-game-form');
  if (form) form.reset();
  const mp = document.getElementById('modal-platform');
  if (mp) {
    mp.dataset.value = 'PS5';
    const label = mp.querySelector('.cs-label');
    if (label) label.textContent = 'PS5 Only';
    mp.querySelectorAll('.custom-select-option').forEach(o => {
      o.classList.toggle('selected', o.dataset.value === 'PS5');
    });
    mp.classList.remove('open');
  }
}

function bindAddGameModal() {
  const overlay = document.getElementById('add-game-modal');
  if (!overlay || overlay.dataset.bound) return;
  overlay.dataset.bound = '1';

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeAddGameModal();
  });
  document.getElementById('add-game-close')?.addEventListener('click', closeAddGameModal);
  document.getElementById('add-game-cancel')?.addEventListener('click', closeAddGameModal);

  // custom select inside modal
  const modalPlatform = document.getElementById('modal-platform');
  if (modalPlatform && !modalPlatform.dataset.bound) {
    modalPlatform.dataset.bound = '1';
    const trigger = modalPlatform.querySelector('.custom-select-trigger');
    const label = modalPlatform.querySelector('.cs-label');
    const options = modalPlatform.querySelectorAll('.custom-select-option');
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.custom-select.open').forEach(o => {
        if (o !== modalPlatform) o.classList.remove('open');
      });
      modalPlatform.classList.toggle('open');
    });
    options.forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        options.forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        modalPlatform.dataset.value = opt.dataset.value;
        label.textContent = opt.textContent.trim();
        modalPlatform.classList.remove('open');
      });
    });
  }

  document.getElementById('add-game-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('modal-name').value.trim();
    const productId = document.getElementById('modal-productId').value.trim();
    const platform = document.getElementById('modal-platform')?.dataset.value || 'PS5';
    const accountCount = parseInt(document.getElementById('modal-accountCount').value, 10) || 0;
    const image = document.getElementById('modal-image').value.trim() || `https://picsum.photos/seed/${Date.now()}/600/400`;
    const description = document.getElementById('modal-description').value.trim() || `${name} یک بازی محبوب پلی‌استیشن است.`;

    if (!name || !productId) return;

    const newGame = {
      id: `game-${String(games.length + 1).padStart(3, '0')}-${Date.now().toString(36)}`,
      name,
      image,
      platform,
      status: 'active',
      productId,
      accountCount,
      description,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      pinned: false
    };
    games.unshift(newGame);
    saveGames(games);
    showToast('بازی با موفقیت اضافه شد');
    closeAddGameModal();

    if (typeof renderGamesPage === 'function') {
      if (typeof buildAlphabetNav === 'function') buildAlphabetNav();
      renderGamesPage();
    } else if (location.pathname.endsWith('index.html') || location.pathname.endsWith('/') || location.pathname === '') {
      location.reload();
    } else {
      location.href = 'games.html';
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('open')) closeAddGameModal();
  });
}

function initAddGameButtons() {
  document.querySelectorAll('[data-open-add-game], a.btn-primary[href="add-game.html"]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openAddGameModal();
    });
  });
}

/* ===== Edit Game Modal ===== */
function getEditGameModalHTML(game) {
  const platforms = [
    { v: 'PS5', l: 'PS5 Only' },
    { v: 'PS4', l: 'PS4 Only' },
    { v: 'PS4+PS5', l: 'PS4 + PS5' }
  ];
  const platOpts = platforms.map(p =>
    `<button type="button" class="custom-select-option${p.v === game.platform ? ' selected' : ''}" data-value="${p.v}">${p.l}</button>`
  ).join('');
  const platLabel = platforms.find(p => p.v === game.platform)?.l || game.platform;
  const statusOpts = [
    { v: 'active', l: 'فعال' },
    { v: 'inactive', l: 'غیرفعال' }
  ].map(s =>
    `<button type="button" class="custom-select-option${s.v === game.status ? ' selected' : ''}" data-value="${s.v}">${s.l}</button>`
  ).join('');
  const statusLabel = game.status === 'active' ? 'فعال' : 'غیرفعال';

  return `
  <div class="modal-overlay open" id="edit-game-modal" role="dialog" aria-modal="true">
    <div class="modal modal-lg" onclick="event.stopPropagation()">
      <div class="modal-header">
        <h3>ویرایش بازی</h3>
        <button type="button" class="modal-close" id="edit-game-close" aria-label="بستن">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <form id="edit-game-form" data-id="${game.id}">
        <div class="form-group">
          <label for="edit-name">نام بازی</label>
          <input type="text" id="edit-name" required value="${String(game.name).replace(/"/g, '&quot;')}" />
        </div>
        <div class="form-group">
          <label for="edit-productId">شناسه محصول</label>
          <input type="text" id="edit-productId" required value="${String(game.productId).replace(/"/g, '&quot;')}" />
        </div>
        <div class="form-group">
          <label>پلتفرم</label>
          <div class="custom-select" id="edit-platform" data-value="${game.platform}">
            <button type="button" class="custom-select-trigger">
              <span class="cs-label">${platLabel}</span>
              <svg class="cs-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="custom-select-options">${platOpts}</div>
          </div>
        </div>
        <div class="form-group">
          <label for="edit-accountCount">تعداد اکانت</label>
          <input type="number" id="edit-accountCount" min="0" value="${game.accountCount}" />
        </div>
        <div class="form-group">
          <label>وضعیت</label>
          <div class="custom-select" id="edit-status" data-value="${game.status}">
            <button type="button" class="custom-select-trigger">
              <span class="cs-label">${statusLabel}</span>
              <svg class="cs-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="custom-select-options">${statusOpts}</div>
          </div>
        </div>
        <div class="form-group">
          <label for="edit-description">توضیحات</label>
          <textarea id="edit-description">${String(game.description || '').replace(/</g, '&lt;')}</textarea>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-ghost" id="edit-game-cancel">انصراف</button>
          <button type="submit" class="btn-primary">ذخیره تغییرات</button>
        </div>
      </form>
    </div>
  </div>`;
}

function bindCustomSelect(root) {
  root.querySelectorAll('.custom-select').forEach(cs => {
    if (cs.dataset.boundEdit) return;
    cs.dataset.boundEdit = '1';
    const trigger = cs.querySelector('.custom-select-trigger');
    const label = cs.querySelector('.cs-label');
    const options = cs.querySelectorAll('.custom-select-option');
    trigger?.addEventListener('click', (e) => {
      e.stopPropagation();
      root.querySelectorAll('.custom-select.open').forEach(o => {
        if (o !== cs) o.classList.remove('open');
      });
      cs.classList.toggle('open');
    });
    options.forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        options.forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        cs.dataset.value = opt.dataset.value;
        if (label) label.textContent = opt.textContent.trim();
        cs.classList.remove('open');
      });
    });
  });
}

function closeEditGameModal() {
  const overlay = document.getElementById('edit-game-modal');
  if (overlay) overlay.remove();
  document.body.classList.remove('modal-open');
}

function openEditGameModal(id) {
  const idx = findGameIndex(id);
  if (idx < 0) {
    showToast('بازی یافت نشد');
    return;
  }
  const game = games[idx];
  closeEditGameModal();
  document.body.insertAdjacentHTML('beforeend', getEditGameModalHTML(game));
  document.body.classList.add('modal-open');
  const overlay = document.getElementById('edit-game-modal');
  bindCustomSelect(overlay);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeEditGameModal();
  });
  document.getElementById('edit-game-close')?.addEventListener('click', closeEditGameModal);
  document.getElementById('edit-game-cancel')?.addEventListener('click', closeEditGameModal);

  document.getElementById('edit-game-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const gid = e.target.dataset.id;
    const name = document.getElementById('edit-name').value.trim();
    const productId = document.getElementById('edit-productId').value.trim();
    const platform = document.getElementById('edit-platform')?.dataset.value || 'PS5';
    const accountCount = parseInt(document.getElementById('edit-accountCount').value, 10) || 0;
    const status = document.getElementById('edit-status')?.dataset.value || 'active';
    const description = document.getElementById('edit-description').value.trim();
    if (!name || !productId) return;

    const i = findGameIndex(gid);
    if (i < 0) return;
    const g = games[i];
    g.name = name;
    g.productId = productId;
    g.platform = platform;
    g.accountCount = accountCount;
    g.status = status;
    g.description = description;
    g.updatedAt = new Date().toISOString();
    saveGames(games);
    showToast('تغییرات ذخیره شد');
    closeEditGameModal();
    if (typeof renderDetail === 'function') renderDetail();
    else if (typeof renderGamesPage === 'function') {
      if (typeof buildAlphabetNav === 'function') buildAlphabetNav();
      renderGamesPage();
    } else location.reload();
  });
}

function initEditGameButtons() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-edit-game]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    openEditGameModal(btn.getAttribute('data-edit-game'));
  });
}


function initCardContextMenu() {
  if (window._ctxMenuBound) return;
  window._ctxMenuBound = true;
  document.addEventListener('contextmenu', (e) => {
    const card = e.target.closest('.game-card');
    if (!card) return;
    e.preventDefault();
    // بستن منوهای باز
    document.querySelectorAll('.dropdown-menu.open').forEach(m => m.classList.remove('open'));
    const menu = card.querySelector('.dropdown-menu');
    const dropdown = card.querySelector('.dropdown');
    if (!menu || !dropdown) return;
    menu.classList.add('open');
    // موقعیت منو نزدیک به کلیک (در صورت امکان)
    menu.classList.add('context-pos');
  });
  document.addEventListener('click', () => {
    document.querySelectorAll('.dropdown-menu.context-pos').forEach(m => {
      m.classList.remove('context-pos');
    });
  });
}

/* ===== Init ===== */
document.addEventListener('DOMContentLoaded', async () => {
  // نمایش لودینگ کوتاه تا دیتابیس آماده شود
  const loadingEl = document.getElementById('app-loading');
  try {
    await initFirebase();
  } catch (e) {
    console.error(e);
  }
  if (loadingEl) loadingEl.remove();

  const isLoginPage = /login\.html$/i.test(window.location.pathname) || document.body.classList.contains('login-page');
  if (!isLoginPage) {
    const page = (window.location.pathname.split('/').pop() || '').toLowerCase();
    if (page === 'users.html') {
      if (!requireAuth({ adminOnly: true })) return;
    } else {
      if (!requireAuth()) return;
    }
    updateHeaderUser();
    bindLogoHome();
    let active = 'games';
    if (page === 'users.html') active = 'users';
    else if (page === 'settings.html') active = 'settings';
    else if (page === 'games.html' || page === 'game-details.html' || page === 'index.html' || page === '') active = 'games';
    injectSidebarNav(active);
  }
  initTheme();
  triggerPageEnterAnimation();
  initSidebar();
  initDropdowns();
  initCardContextMenu();
  handleGameActions();
  initAddGameButtons();
  initEditGameButtons();

  // سیگنال برای اسکریپت‌های صفحه (users.html و ...)
  window.__psDbReady = true;
  document.dispatchEvent(new CustomEvent('ps-db-ready'));

  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', (e) => { e.preventDefault(); logout(); });
});
