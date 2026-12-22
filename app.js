'use strict';

/* ==========================================================
   花间小集 · 花店作品集
   顾客：浏览 / 分类筛选 / 作品详情 / 心愿单提交
   店主：登录 / 上传作品 / 分类增删改名排序 / 顾客清单 / 店铺设置
   ========================================================== */

/* ---------------------------------------------------------- 小工具 */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STATIC = typeof window !== 'undefined' && !!window.__STATIC__;

const WISH_KEY = 'fshop.wish.v1';
const TOKEN_KEY = 'fshop.token.v1';

const priceHTML = (p) => (p === '' || p == null ? '' : '<span class="cur">¥</span>' + esc(p));

/* ---------------------------------------------------------- 标签 */
const TAG_MAX_COUNT = 8;
const TAG_MAX_LEN = 12;

// 把输入的一串文字拆成标签：支持中英文逗号、顿号、分号或空格分隔，可带 # 前缀
function splitTagText(raw) {
  return String(raw == null ? '' : raw)
    .split(/[,，、;；\s]+/)
    .map((t) => t.replace(/^[#＃]+/, '').trim().slice(0, TAG_MAX_LEN))
    .filter(Boolean);
}

// 全店已经用过的标签，按使用次数从多到少排（排除当前作品已选的）
function popularTags(exclude) {
  const used = new Set((exclude || []).map((t) => String(t).toLowerCase()));
  const map = new Map();
  S.works.forEach((w) => {
    (w.tags || []).forEach((raw) => {
      const tag = String(raw || '').trim();
      const key = tag.toLowerCase();
      if (!tag || used.has(key)) return;
      const it = map.get(key) || { tag, count: 0 };
      it.count++;
      map.set(key, it);
    });
  });
  return [...map.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

const fmtTime = (iso) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`;
};

function readWish() {
  try {
    const arr = JSON.parse(localStorage.getItem(WISH_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

/* ---------------------------------------------------------- 图标 */
const icon = (inner, extra) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra || ''}>${inner}</svg>`;

const I = {
  heart: icon('<path d="M12 20.3c-1-.7-7.3-4.6-7.3-9.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.3 3.3c0 4.8-6.3 8.7-7.3 9.4Z"/>'),
  heartFill: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.3c-1-.7-7.3-4.6-7.3-9.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.3 3.3c0 4.8-6.3 8.7-7.3 9.4Z"/></svg>`,
  search: icon('<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.4 15.4 4.2 4.2"/>'),
  note: icon('<path d="M9 18V6.6l10-2.1v11"/><circle cx="6.4" cy="18" r="2.6"/><circle cx="16.4" cy="15.5" r="2.6"/>'),
  sliders: icon('<path d="M4 7.5h8M17 7.5h3M4 16.5h4M13 16.5h7"/><circle cx="14.5" cy="7.5" r="2.2"/><circle cx="10.5" cy="16.5" r="2.2"/>'),
  grid: icon('<rect x="3.2" y="3.2" width="7.2" height="7.2" rx="1.8"/><rect x="13.6" y="3.2" width="7.2" height="7.2" rx="1.8"/><rect x="3.2" y="13.6" width="7.2" height="7.2" rx="1.8"/><rect x="13.6" y="13.6" width="7.2" height="7.2" rx="1.8"/>'),
  user: icon('<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20.2c.9-3.7 3.9-5.6 7.2-5.6s6.3 1.9 7.2 5.6"/>'),
  close: icon('<path d="M6 6l12 12M18 6 6 18"/>'),
  share: icon('<path d="M12 3.5v11.2"/><path d="M8.3 7.2 12 3.5l3.7 3.7"/><path d="M5.5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-6.5"/>'),
  chev: icon('<path d="M9.5 5.8 15.7 12l-6.2 6.2"/>'),
  back: icon('<path d="M14.5 5.8 8.3 12l6.2 6.2"/>'),
  plus: icon('<path d="M12 5v14M5 12h14"/>'),
  edit: icon('<path d="M4 20h4.2L20 8.2 15.8 4 4 15.8V20Z"/><path d="M13.6 6.2 17.8 10.4"/>'),
  trash: icon('<path d="M4.2 6.8h15.6"/><path d="M9.5 6.8V4.6h5v2.2"/><path d="M6.2 6.8 7.3 20h9.4l1.1-13.2"/>'),
  up: icon('<path d="M6 14.5 12 8.5l6 6"/>'),
  down: icon('<path d="M6 9.5 12 15.5l6-6"/>'),
  eye: icon('<path d="M2.5 12S6.1 5.8 12 5.8 21.5 12 21.5 12 17.9 18.2 12 18.2 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.6"/>'),
  phone: icon('<path d="M6.2 3.8h2.9l1.7 4.3-2 1.3a11.4 11.4 0 0 0 5.8 5.8l1.3-2 4.3 1.7v2.9a1.9 1.9 0 0 1-1.9 1.9A16.4 16.4 0 0 1 4.3 5.7a1.9 1.9 0 0 1 1.9-1.9Z"/>'),
  chat: icon('<path d="M4 5.5h16v10.2H9.4L4 19.8V5.5Z"/><path d="M8 9.4h8M8 12.4h5.5"/>'),
  copy: icon('<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="1.8"/><path d="M15.5 8.5v-3a1.5 1.5 0 0 0-1.5-1.5H5.5A1.5 1.5 0 0 0 4 5.5v8.5a1.5 1.5 0 0 0 1.5 1.5h3"/>'),
  check: icon('<path d="M5 12.8 9.4 17 19 6.8"/>'),
  flower: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="12" cy="12" r="2.3"/><path d="M12 9.7c0-3.1 1.6-5 3-4.3 1.4.7.4 3.5-3 4.3Z"/><path d="M14.3 12c3.1 0 5 1.6 4.3 3-.7 1.4-3.5.4-4.3-3Z"/><path d="M12 14.3c0 3.1-1.6 5-3 4.3-1.4-.7-.4-3.5 3-4.3Z"/><path d="M9.7 12c-3.1 0-5-1.6-4.3-3 .7-1.4 3.5-.4 4.3 3Z"/></svg>`,
  botanical: `<svg class="botanical" viewBox="0 0 140 140" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M72 136c0-38-4-64-20-88"/>
    <path d="M69 104c-15-2-26-11-32-24 17-2 28 5 32 24Z"/>
    <path d="M73 82c15-4 24-14 28-28-17 0-27 9-28 28Z"/>
    <path d="M52 48v16"/>
    <circle cx="48" cy="38" r="11"/>
    <circle cx="60" cy="27" r="7.5"/>
    <circle cx="37" cy="31" r="6"/>
    <path d="M84 40c8-4 16-3 22 2"/>
  </svg>`,
};

/* ---------------------------------------------------------- 状态 */
function readStory() {
  try {
    return Object.assign({ to: '', style: '', size: '', budget: '' }, JSON.parse(localStorage.getItem('fshop.story') || '{}'));
  } catch (e) {
    return { to: '', style: '', size: '', budget: '' };
  }
}

function saveStory() {
  try { localStorage.setItem('fshop.story', JSON.stringify(S.story)); } catch (e) { /* ignore */ }
}
const S = {
  shop: { name: '花店', slogan: '', intro: '', phone: '', wechat: '', musicTrack: '', musicAuto: false },
  categories: [],
  works: [],
  requests: [],
  tab: 'home',
  cat: 'all',
  view: 'customer',
  admin: false,
  adminTab: 'works',
  adminQ: '',
  adminSort: localStorage.getItem('fshop.adminSort') || 'recent',
  token: localStorage.getItem(TOKEN_KEY) || '',
  wish: new Set(readWish()),
  q: '',
  facets: new Set(),
  ready: false,
  detailId: '',
  selected: new Set(),
  story: readStory(),
};

/* ---------------------------------------------------------- 请求 */
async function api(path, opts) {
  opts = opts || {};
  if (STATIC) {
    if (path === '/api/bootstrap') {
      const res = await fetch('data.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('作品数据加载失败');
      return res.json();
    }
    if (path === '/api/requests' && (opts.method || 'GET') === 'POST') {
      return { ok: true, request: Object.assign({ id: 'local', createdAt: new Date().toISOString() }, opts.body) };
    }
    throw new Error('线上展示版不支持这个操作');
  }
  const headers = { 'Content-Type': 'application/json; charset=utf-8' };
  if (S.token) headers['x-token'] = S.token;
  let res;
  try {
    res = await fetch(path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
    });
  } catch (e) {
    throw new Error('连不上服务器，请确认店里的小电脑还开着');
  }
  let data = {};
  try {
    data = await res.json();
  } catch (e) {
    /* ignore */
  }
  if (!res.ok) {
    if (res.status === 401 && S.token) {
      S.token = '';
      S.admin = false;
      localStorage.removeItem(TOKEN_KEY);
    }
    const err = new Error(data.error || '操作失败了，再试一次');
    err.status = res.status;
    throw err;
  }
  return data;
}

function applyBoot(boot) {
  S.shop = boot.shop || S.shop;
  S.categories = (boot.categories || []).slice().sort((a, b) => a.order - b.order);
  S.works = (boot.works || []).slice().sort((a, b) => a.order - b.order);
  S.admin = !!boot.admin;
  S.passcodeDefault = !!(boot.shop && boot.shop.passcodeDefault);
  S.ready = true;
  // 清掉已经被删除/隐藏的心愿
  [...S.wish].forEach((id) => {
    const w = S.works.find((x) => x.id === id);
    if (!w || w.hidden) S.wish.delete(id);
  });
  localStorage.setItem(WISH_KEY, JSON.stringify([...S.wish]));
  if (S.cat !== 'all' && !S.categories.some((c) => c.id === S.cat)) S.cat = 'all';

  const wasPlaying = music.playing;
  if (music.el && music.el.dataset.src !== musicSrc()) {
    pauseMusic();
    music.el = null;
    music.playing = false;
    if (wasPlaying && musicSrc()) playMusic();
  }
}

async function loadAll() {
  S.selected.clear();
  const boot = await api('/api/bootstrap');
  applyBoot(boot);
  if (boot.admin) {
    const st = await api('/api/admin/state');
    S.shop = st.shop || S.shop;
    S.categories = (st.categories || []).slice().sort((a, b) => a.order - b.order);
    S.works = (st.works || []).slice().sort((a, b) => a.order - b.order);
    S.requests = st.requests || [];
  }
}

/* ---------------------------------------------------------- 吐司 / 弹层 */
let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

let sheetEl = null;
let sheetTimer = null;
function openSheet(html) {
  clearTimeout(sheetTimer);
  const root = $('#sheet-root');
  root.innerHTML = '<div class="sheet" id="sheet">' + html + '</div>';
  const el = root.firstElementChild;
  document.body.classList.add('locked');
  sheetEl = el;
  void el.offsetHeight;
  requestAnimationFrame(() => el.classList.add('open'));
  return el;
}
function closeSheet() {
  if (S.detailId) {
    S.detailId = '';
    setWorkURL('');
    resetPageMeta();
  }
  if (!sheetEl) {
    $('#sheet-root').innerHTML = '';
    return;
  }
  const el = sheetEl;
  sheetEl = null;
  el.classList.remove('open');
  document.body.classList.remove('locked');
  sheetTimer = setTimeout(() => {
    if (!sheetEl) $('#sheet-root').innerHTML = '';
  }, 380);
}

function confirmSheet(opts) {
  return new Promise((resolve) => {
    const sh = openSheet(`
      <div class="sheet-head">
        <span style="width:34px"></span>
        <span class="title">请确认</span>
        <button type="button" data-confirm="no" aria-label="关闭">${I.close}</button>
      </div>
      <div class="form sheet-body with-head">
        <div class="form-title">${esc(opts.title)}</div>
        <div class="form-sub" style="margin-top:10px;line-height:1.85">${esc(opts.text || '')}</div>
        <div class="form-actions">
          <button type="button" class="btn btn-block" data-confirm="no">取消</button>
          <button type="button" class="btn ${opts.danger === false ? 'btn-primary' : 'btn-dark'} btn-block" data-confirm="yes">${esc(opts.ok || '确定')}</button>
        </div>
      </div>`);
    sh.addEventListener('click', (e) => {
      const b = e.target.closest('[data-confirm]');
      if (!b) return;
      resolve(b.dataset.confirm === 'yes');
      closeSheet();
    });
  });
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('已复制');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand('copy');
      toast('已复制');
    } catch (err) {
      toast('复制失败，请手动长按选择');
    }
    ta.remove();
  }
}

function setMeta(name, content) {
  let el = document.querySelector(`meta[property="${name}"]`) || document.querySelector(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(name.startsWith('og:') ? 'property' : 'name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content || '');
}

function setWorkURL(id) {
  const u = new URL(location.href);
  if (id) u.searchParams.set('work', id);
  else u.searchParams.delete('work');
  history.replaceState({ work: id || null }, '', u.pathname + (u.search || ''));
}

function updateDetailMeta(w) {
  document.title = w.title + ' · ' + (S.shop.name || '作品集');
  const desc = w.desc || S.shop.slogan || '';
  setMeta('description', desc);
  setMeta('og:title', document.title);
  setMeta('og:description', desc);
  const img = (w.images || [])[0];
  if (img) setMeta('og:image', new URL(img, location.href).href);
}

function resetPageMeta() {
  document.title = (S.shop.name || '作品集') + ' · 作品集';
  setMeta('description', S.shop.slogan || '');
  setMeta('og:title', document.title);
  setMeta('og:description', S.shop.slogan || '');
}

async function shareApp() {
  const current = S.detailId ? S.works.find((w) => w.id === S.detailId) : null;
  const url = current
    ? location.origin + location.pathname + '?work=' + encodeURIComponent(current.id)
    : location.origin + '/';
  const data = current
    ? { title: current.title + ' · ' + S.shop.name, text: current.desc || S.shop.slogan || '来看看这束花', url }
    : { title: S.shop.name + ' · 作品集', text: S.shop.slogan || '来看看我的手作花艺', url };
  if (navigator.share) {
    try {
      await navigator.share(data);
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  await copyText(url);
}


/* ---------------------------------------------------------- 背景音乐 */
const music = { el: null, playing: false, chosen: null };

const MUSIC_TRACKS = [
  { file: 'track01.mp3', name: '晨光钢琴' },
  { file: 'track02.mp3', name: '花园八音盒' },
  { file: 'track03.mp3', name: '午后咖啡' },
  { file: 'track04.mp3', name: '白色花房' },
  { file: 'track05.mp3', name: '慢慢' },
  { file: 'track06.mp3', name: '春日小步' },
  { file: 'track07.mp3', name: '奶油色' },
  { file: 'track08.mp3', name: '晚风' },
  { file: 'track09.mp3', name: '木质清晨' },
  { file: 'track10.mp3', name: '微光' },
];

function musicSrc() {
  if (!S.shop.musicTrack) return '';
  if (!music.chosen) {
    music.chosen = MUSIC_TRACKS[Math.floor(Math.random() * MUSIC_TRACKS.length)];
  }
  return (STATIC ? '' : '/') + 'music/' + music.chosen.file;
}

function musicEnsure() {
  const src = musicSrc();
  if (!src) {
    if (music.el) {
      try {
        music.el.pause();
      } catch (e) {
        /* ignore */
      }
    }
    music.el = null;
    music.playing = false;
    return null;
  }
  if (!music.el || music.el.dataset.src !== src) {
    if (music.el) {
      try {
        music.el.pause();
      } catch (e) {
        /* ignore */
      }
    }
    const a = new Audio(src);
    a.loop = true;
    a.volume = 0.3;
    a.preload = 'none';
    a.dataset.src = src;
    a.addEventListener('playing', () => {
      music.playing = true;
      syncMusicBtn();
    });
    a.addEventListener('pause', () => {
      music.playing = false;
      syncMusicBtn();
    });
    a.addEventListener('error', () => {
      music.playing = false;
      syncMusicBtn();
    });
    music.el = a;
  }
  return music.el;
}

function playMusic() {
  const a = musicEnsure();
  if (!a) return;
  const p = a.play();
  if (p && typeof p.catch === 'function') {
    p.catch(() => {
      music.playing = false;
      syncMusicBtn();
    });
  }
}

function pauseMusic() {
  if (music.el) {
    try {
      music.el.pause();
    } catch (e) {
      /* ignore */
    }
  }
}

function toggleMusic() {
  if (!musicSrc()) {
    toast('店主还没有选背景音乐');
    return;
  }
  if (music.playing) {
    pauseMusic();
    localStorage.setItem('fshop.music', 'off');
    toast('背景音乐已关闭');
  } else {
    musicSrc();
    playMusic();
    localStorage.setItem('fshop.music', 'on');
    toast('背景音乐已开启' + (music.chosen ? ' · ' + music.chosen.name : ''));
  }
}

function syncMusicBtn() {
  const btn = document.querySelector('.music-btn');
  if (!btn) return;
  btn.classList.toggle('on', music.playing);
  btn.setAttribute('aria-pressed', String(music.playing));
  btn.setAttribute('aria-label', music.playing ? '关闭背景音乐' : '打开背景音乐');
}

function musicBoot() {
  if (!musicSrc()) return;
  const pref = localStorage.getItem('fshop.music');
  if (pref === 'off') return;
  if (pref === 'on' || S.shop.musicAuto) {
    const once = (e) => {
      document.removeEventListener('pointerdown', once, true);
      document.removeEventListener('touchstart', once, true);
      if (e.target && e.target.closest && e.target.closest('.music-btn')) return;
      if (!music.playing) playMusic();
    };
    document.addEventListener('pointerdown', once, true);
    document.addEventListener('touchstart', once, true);
  }
}

/* ---------------------------------------------------------- 心愿单 */
function toggleWish(id) {
  if (S.wish.has(id)) {
    S.wish.delete(id);
    toast('已移出心愿单');
  } else {
    S.wish.add(id);
    toast('已加入心愿单');
  }
  localStorage.setItem(WISH_KEY, JSON.stringify([...S.wish]));
  render();
  syncDetailWish();
}

function syncDetailWish() {
  const btn = $('#detailWish');
  if (!btn) return;
  const on = S.wish.has(btn.dataset.id);
  btn.className = 'btn btn-block ' + (on ? '' : 'btn-primary');
  btn.innerHTML = on ? I.heartFill.replace('<svg', '<svg style="width:17px;height:17px"') + ' 已加入心愿单' : I.heart + ' 加入心愿单';
}

function wishItems() {
  return [...S.wish].map((id) => S.works.find((w) => w.id === id)).filter(Boolean);
}

function wishText(items, req) {
  const lines = ['【' + S.shop.name + '】心愿单', ''];
  items.forEach((w, i) => lines.push(`${i + 1}. ${w.title}${w.price ? '  ¥' + w.price : ''}`));
  if (req) {
    lines.push('');
    if (req.name) lines.push('称呼：' + req.name);
    if (req.contact) lines.push('联系方式：' + req.contact);
    if (req.wantTime) lines.push('期望时间：' + req.wantTime);
    if (req.note) lines.push('备注：' + req.note);
  }
  return lines.join('\n');
}

/* ---------------------------------------------------------- 渲染：骨架 */
function render() {
  const app = $('#app');
  if (!app) return;
  document.title = S.shop.name + ' · 作品集';
  if (S.view === 'admin' && S.admin) {
    app.classList.remove('has-cta');
    app.innerHTML = adminHTML();
    return;
  }
  const wishN = wishItems().length;
  app.classList.toggle('has-cta', S.tab === 'wish' && wishN > 0);
  app.innerHTML =
    topbarHTML() +
    (S.tab === 'home'
      ? galleryHTML()
      : S.tab === 'story'
      ? storyHTML()
      : S.tab === 'wish'
      ? wishHTML()
      : mineHTML()) +
    (S.tab === 'wish' && wishN ? wishCtaHTML() : '') +
    tabbarHTML();
  if (S.tab === 'story') document.title = '鏁呬簨鑺辨潫 路 ' + S.shop.name;
  if (S.tab === 'mine') {
    const ver = $('#ver');
    if (ver) ver.textContent = S.shop.name + ' · 作品集 v1.0';
  }
}

function topbarHTML() {
  return `<header class="topbar">
    <div class="topbar-left"><span class="mark">${I.flower}</span><span class="topbar-name">${esc(S.shop.name)}</span></div>
    <div class="topbar-actions">
      ${
        S.shop.musicTrack
          ? `<button class="icon-ghost music-btn ${music.playing ? 'on' : ''}" type="button" data-act="music" aria-label="${music.playing ? '关闭背景音乐' : '打开背景音乐'}" aria-pressed="${music.playing}">${I.note}</button>`
          : ''
      }
      <button class="icon-ghost" type="button" data-act="share" aria-label="分享">${I.share}</button>
    </div>
  </header>`;
}

/* ---------------------------------------------------------- 故事花束 */
const STORY_TO = ['恋人', '家人', '朋友', '自己', '同事', '长辈'];
const STORY_STYLES = ['奶油色', '复古', '清冷', '热烈', '森系', '极简'];
const STORY_SIZES = [
  { v: 'S', t: '小束', d: '一人捧' },
  { v: 'M', t: '日常', d: '两人抱' },
  { v: 'L', t: '隆重', d: '生日 / 节日' },
  { v: 'XL', t: '场景', d: '开业 / 求婚' },
];

function storyBudgets() {
  const arr = Array.isArray(S.shop.budgetOptions) ? S.shop.budgetOptions.filter(Boolean) : [];
  return arr.length ? arr : ['198', '298', '398', '598'];
}

function storySizeLabel(v) {
  const s = STORY_SIZES.find((x) => x.v === v);
  return s ? s.t : '';
}

function storySummaryText() {
  const st = S.story;
  const parts = [];
  if (st.to) parts.push('送给' + st.to);
  if (st.style) parts.push(st.style);
  if (st.size) parts.push(st.size + (storySizeLabel(st.size) ? '（' + storySizeLabel(st.size) + '）' : ''));
  if (st.budget) parts.push('预算 ¥' + st.budget);
  return parts.length ? parts.join(' · ') : '还没有选择';
}

function storyHTML() {
  const st = S.story;
  const pick = (k, v, label, desc) => `<button class="story-chip ${st[k] === v ? 'on' : ''}" type="button" data-act="story-pick" data-k="${k}" data-v="${esc(v)}">${esc(label === undefined ? v : label)}${desc ? `<span>${esc(desc)}</span>` : ''}</button>`;
  const budgets = storyBudgets();
  return `<main class="story-page">
    <section class="story-hero">
      <div class="eyebrow">STORY BOUQUET</div>
      <h1 class="story-title">故事花束</h1>
      <p class="story-sub">告诉我这束花要讲的故事，我来配花。</p>
      <div class="rule"></div>
      <div class="story-botanical" aria-hidden="true">${I.botanical}</div>
    </section>

    <section class="story-step">
      <div class="step-head"><span class="step-no">01</span><h3>这束花送给谁？</h3></div>
      <div class="story-chips">${STORY_TO.map((v) => pick('to', v)).join('')}</div>
    </section>

    <section class="story-step">
      <div class="step-head"><span class="step-no">02</span><h3>喜欢什么风格？</h3></div>
      <div class="story-chips">${STORY_STYLES.map((v) => pick('style', v)).join('')}</div>
    </section>

    <section class="story-step">
      <div class="step-head"><span class="step-no">03</span><h3>花束大小</h3></div>
      <div class="story-chips">${STORY_SIZES.map((x) => pick('size', x.v, x.v + ' · ' + x.t, x.d)).join('')}</div>
    </section>

    <section class="story-step">
      <div class="step-head"><span class="step-no">04</span><h3>预算</h3></div>
      <div class="story-chips">${budgets.map((v) => pick('budget', String(v), '¥' + v)).join('')}</div>
      <input class="input story-budget" id="storyBudget" inputmode="numeric" maxlength="8" value="${budgets.includes(String(st.budget)) ? '' : esc(st.budget)}" placeholder="其他金额，可留空">
    </section>

    <div class="story-summary" id="storySummary">
      <div class="ss-label">你的故事花束</div>
      <div class="ss-text">${esc(storySummaryText())}</div>
    </div>

    <button class="btn btn-primary btn-block story-share" type="button" data-act="story-share">把故事发给店主<span class="story-arrow">→</span></button>
    <p class="story-note">点下面按钮会生成一张故事图片，保存后发店主微信即可。店主会按你的故事配色、配花。</p>
    <button class="link-btn story-reset" type="button" data-act="story-reset">清空重选</button>
  </main>`;
}

async function shareStory() {
  const st = S.story;
  if (!st.to) return toast('先选一下这束花送给谁');
  if (!st.style) return toast('选一个喜欢的风格');
  if (!st.size) return toast('选一下花束的大小');
  const text = '【故事花束】\n' +
    '送给：' + st.to + '\n' +
    '风格：' + st.style + '\n' +
    '大小：' + st.size + (storySizeLabel(st.size) ? '（' + storySizeLabel(st.size) + '）' : '') + '\n' +
    '预算：' + (st.budget ? '¥' + st.budget : '面议') + '\n' +
    '—— ' + S.shop.name;
  if (!STATIC) {
    try {
      await api('/api/story', { method: 'POST', body: { to: st.to, style: st.style, size: st.size, budget: st.budget } });
    } catch (e) { /* ignore */ }
  }
  toast('正在生成故事图片…');
  let blob = null;
  try { blob = await buildStoryCard(st); } catch (e) { blob = null; }
  if (!blob) {
    await copyText(text);
    toast('已复制，发给店主微信即可');
    return;
  }
  showImageSheet(blob, {
    title: '故事花束已生成',
    sub: '长按保存图片，发给店主微信即可；她会按故事配色、配花。',
    text,
    filename: 'story.png',
  });
}

/* ---------------------------------------------------------- 渲染：作品集 */
const FACET_GROUPS = [
  {
    name: '颜色',
    items: [
      { id: 'c-red', label: '红', words: ['红'] },
      { id: 'c-pink', label: '粉', words: ['粉'] },
      { id: 'c-white', label: '白', words: ['白'] },
      { id: 'c-blue', label: '蓝', words: ['蓝'] },
      { id: 'c-purple', label: '紫', words: ['紫'] },
      { id: 'c-yellow', label: '黄', words: ['黄'] },
      { id: 'c-green', label: '绿', words: ['绿', '尤加利', '芦苇'] },
      { id: 'c-orange', label: '橘', words: ['橘', '橙'] },
      { id: 'c-champagne', label: '香槟', words: ['香槟', '奶油'] },
    ],
  },
  {
    name: '花材',
    items: [
      { id: 'f-rose', label: '玫瑰', words: ['玫瑰'] },
      { id: 'f-lily', label: '百合', words: ['百合'] },
      { id: 'f-hydrangea', label: '绣球', words: ['绣球'] },
      { id: 'f-sunflower', label: '向日葵', words: ['向日葵'] },
      { id: 'f-carnation', label: '康乃馨', words: ['康乃馨'] },
      { id: 'f-pingpong', label: '乒乓菊', words: ['乒乓菊'] },
      { id: 'f-orchid', label: '蝴蝶兰', words: ['蝴蝶兰'] },
      { id: 'f-tulip', label: '郁金香', words: ['郁金香'] },
      { id: 'f-lisianthus', label: '洋桔梗', words: ['洋桔梗'] },
      { id: 'f-peony', label: '洋牡丹', words: ['洋牡丹'] },
      { id: 'f-delphinium', label: '飞燕草', words: ['飞燕草'] },
      { id: 'f-green', label: '叶材', words: ['尤加利', '芦苇', '绿植', '森系'] },
    ],
  },
  {
    name: '场合',
    items: [
      { id: 's-wedding', label: '婚礼', words: ['婚礼', '囍', '领证', '伴娘', '手捧', '胸花'] },
      { id: 's-lover', label: '送恋人', words: ['恋人'] },
      { id: 's-birthday', label: '生日', words: ['生日'] },
      { id: 's-car', label: '车内惊喜', words: ['车内', '后备箱'] },
      { id: 's-gift', label: '礼盒定制', words: ['礼盒', '水果', '巧克力', '零食'] },
    ],
  },
  {
    name: '风格',
    items: [
      { id: 'y-small', label: '小束', words: ['小束'] },
      { id: 'y-big', label: '大束', words: ['大束'] },
      { id: 'y-forest', label: '森系', words: ['森系', '极简', '绿植', '尤加利', '芦苇'] },
      { id: 'y-retro', label: '复古', words: ['复古', '牛皮纸'] },
      { id: 'y-sweet', label: '温柔清新', words: ['温柔', '清新', '纯洁', '优雅'] },
    ],
  },
];

function workCategoryIds(w) {
  if (Array.isArray(w.categoryIds)) return w.categoryIds;
  return w.categoryId ? [w.categoryId] : [];
}

function workCategories(w) {
  const ids = workCategoryIds(w);
  return S.categories.filter((c) => ids.includes(c.id));
}

function workText(w) {
  const cats = workCategories(w).map((c) => c.name);
  return [w.title, w.desc, (w.tags || []).join(' '), cats.join(' ')].join(' ').toLowerCase();
}

function matchFacet(w, item) {
  const text = workText(w);
  return item.words.some((word) => text.includes(word.toLowerCase()));
}

function queryOk(w) {
  const q = S.q.trim().toLowerCase();
  if (!q) return true;
  const words = q.split(/[\s,，、]+/).filter(Boolean);
  const text = workText(w);
  return words.every((t) => text.includes(t));
}

function queryWorks() {
  return S.works.filter(queryOk);
}

function isSearching() {
  return S.q.trim() !== '' || S.facets.size > 0;
}

function filteredWorks() {
  let list = queryWorks();
  for (const g of FACET_GROUPS) {
    const chosen = g.items.filter((it) => S.facets.has(it.id));
    if (chosen.length) list = list.filter((w) => chosen.some((it) => matchFacet(w, it)));
  }
  return list;
}

function facetCounts() {
  const base = queryWorks();
  const map = {};
  for (const g of FACET_GROUPS) for (const it of g.items) map[it.id] = base.filter((w) => matchFacet(w, it)).length;
  return map;
}

function activeFacetItems() {
  const out = [];
  for (const g of FACET_GROUPS) for (const it of g.items) if (S.facets.has(it.id)) out.push(it);
  return out;
}

function galleryHTML() {
  return `<section class="hero">
      ${I.botanical}
      <div class="hero-eyebrow">FLOWER ATELIER</div>
      <h1>${esc(S.shop.name)}</h1>
      ${S.shop.slogan ? `<p class="slogan">${esc(S.shop.slogan)}</p>` : ''}
      ${S.shop.intro ? `<p class="intro">${esc(S.shop.intro)}</p>` : ''}
      <div class="rule"></div>
    </section>
    ${searchRowHTML()}
    <div id="listArea">${listAreaHTML()}</div>`;
}

function searchRowHTML() {
  const n = S.facets.size;
  return `<div class="searchrow">
    <label class="searchbox">${I.search}
      <input id="searchInput" type="search" value="${esc(S.q)}" placeholder="搜花名、花材、标签，比如：温柔" autocomplete="off" enterkeyhint="search" aria-label="搜索作品">
    </label>
    <button class="filter-btn ${n ? 'on' : ''}" type="button" data-act="open-filter" aria-label="按特征筛选">${I.sliders}筛选${n ? `<b>${n}</b>` : ''}</button>
  </div>`;
}

function listAreaHTML() {
  if (isSearching()) return searchSummaryHTML() + gridHTML(filteredWorks());
  return chipsHTML() + gridHTML(S.cat === 'all' ? S.works : S.works.filter((w) => workCategoryIds(w).includes(S.cat)));
}

function chipsHTML() {
  const countOf = (id) => S.works.filter((w) => workCategoryIds(w).includes(id)).length;
  return `<div class="chips">
      <button class="chip ${S.cat === 'all' ? 'active' : ''}" type="button" data-act="cat" data-id="all">全部<span class="n">${S.works.length}</span></button>
      ${S.categories
        .map(
          (c) =>
            `<button class="chip ${S.cat === c.id ? 'active' : ''}" type="button" data-act="cat" data-id="${c.id}">${esc(c.name)}<span class="n">${countOf(c.id)}</span></button>`
        )
        .join('')}
    </div>`;
}

function searchSummaryHTML() {
  const active = activeFacetItems();
  const list = filteredWorks();
  return `<div class="search-summary">
      <span>找到 <b>${list.length}</b> 件${S.q.trim() ? ` · 「${esc(S.q.trim())}」` : ''}</span>
      <button class="link-btn" type="button" data-act="clear-search">清除</button>
    </div>
    ${
      active.length
        ? `<div class="active-facets">${active
            .map(
              (it) =>
                `<button class="fchip" type="button" data-act="remove-facet" data-id="${it.id}">${esc(it.label)}${I.close}</button>`
            )
            .join('')}</div>`
        : ''
    }`;
}

function gridHTML(list) {
  if (!list.length) {
    const searching = isSearching();
    return `<div class="empty">
        ${I.flower}
        <h3>${searching ? '没有找到这样的花' : S.cat === 'all' ? '作品集还空着' : '这个分类还没有作品'}</h3>
        <p>${
          searching
            ? '换个词试试，比如「玫瑰」「粉色」「婚礼」。'
            : S.admin
            ? '点底部「我的 → 进入管理后台」，上传第一件作品吧。'
            : '店主正在准备新的花，过几天再来看看。'
        }</p>
        ${
          searching
            ? `<div style="display:flex;gap:9px;justify-content:center;margin-top:18px">
                 <button class="btn btn-sm" type="button" data-act="clear-search">清除搜索</button>
                 <button class="btn btn-sm btn-primary" type="button" data-act="open-filter">按特征找</button>
               </div>`
            : S.admin
            ? '<button class="btn btn-primary" style="margin-top:18px" type="button" data-act="new-work">＋ 上传作品</button>'
            : ''
        }
      </div>`;
  }
  return `<div class="grid">${list.map(cardHTML).join('')}</div>`;
}

function facetAreaHTML() {
  const counts = facetCounts();
  return FACET_GROUPS.map(
    (g) =>
      `<div class="facet-title">${g.name}</div><div class="facet-chips">${g.items
        .map((it) => {
          const n = counts[it.id] || 0;
          return `<button class="fopt ${S.facets.has(it.id) ? 'on' : ''}" type="button" data-act="facet" data-id="${it.id}" ${n ? '' : 'disabled'}>${it.label}<span class="n">${n}</span></button>`;
        })
        .join('')}</div>`
  ).join('');
}

function refreshFacetUI() {
  const area = $('#facetArea');
  if (area) area.innerHTML = facetAreaHTML();
  const btn = $('[data-act="apply-facets"]');
  if (btn) btn.textContent = '查看 ' + filteredWorks().length + ' 件结果';
}

function refreshList() {
  const area = $('#listArea');
  if (area) area.innerHTML = listAreaHTML();
  const btn = $('.filter-btn');
  if (btn) {
    btn.classList.toggle('on', S.facets.size > 0);
    btn.innerHTML = I.sliders + '筛选' + (S.facets.size ? `<b>${S.facets.size}</b>` : '');
  }
}

function openFilter() {
  return openSheet(`
    <div class="sheet-head">
      <button type="button" data-act="close" aria-label="关闭">${I.close}</button>
      <span class="title">按特征找花</span>
      <button class="link-btn" type="button" data-act="reset-facets">重置</button>
    </div>
    <div class="form sheet-body with-head">
      <div class="form-title">挑几个特征</div>
      <div class="form-sub">同一组内可以多选，不同组之间是「都要满足」。比如：粉色 + 玫瑰。</div>
      <div id="facetArea">${facetAreaHTML()}</div>
      <button class="btn btn-primary btn-block" type="button" data-act="apply-facets" style="margin-top:24px">查看 ${filteredWorks().length} 件结果</button>
    </div>`);
}

function thumbOf(src) {
  if (!src) return '';
  if (!/\.(jpe?g|png)(\?|$)/i.test(src)) return src;
  if (/\/uploads\//.test(src)) return src.replace(/\/uploads\//, '/uploads/thumbs/');
  if (/^uploads\//.test(src)) return src.replace(/^uploads\//, 'uploads/thumbs/');
  return src;
}

function cardHTML(w) {
  const wished = S.wish.has(w.id);
  const allTags = Array.isArray(w.tags) ? w.tags : [];
  const tags =
    allTags
      .slice(0, 3)
      .map((t) => `<span class="tag">${esc(t)}</span>`)
      .join('') + (allTags.length > 3 ? `<span class="tag tag-more">+${allTags.length - 3}</span>` : '');
  return `<article class="card ${w.hidden ? 'off' : ''}" data-act="work" data-id="${w.id}" tabindex="0" role="button" aria-label="${esc(w.title)}">
    <div class="thumb-wrap">
      <img class="thumb" src="${esc(thumbOf((w.images || [])[0] || ''))}" alt="${esc(w.title)}" loading="lazy" decoding="async">
      ${w.hidden ? '<span class="pin">已隐藏</span>' : ''}
      ${wished ? `<span class="wished">${I.heartFill}</span>` : ''}
    </div>
    <div class="meta">
      <div class="name">${esc(w.title)}</div>
      ${w.price ? `<div class="price">${priceHTML(w.price)}</div>` : ''}
      <div class="tags">${tags}</div>
    </div>
  </article>`;
}

/* ---------------------------------------------------------- 渲染：心愿单 */
function wishHTML() {
  const items = wishItems();
  const head = `<div class="section-head">
      <h2>心愿单</h2>
      <p>${items.length ? '挑好的作品会整理成一张清单，发给店主就好' : '看到喜欢的花，点进去加入心愿单'}</p>
    </div>`;

  if (!items.length) {
    return (
      head +
      `<div class="empty">
        ${I.heart}
        <h3>还没有挑花</h3>
        <p>逛一逛作品集，把心动的花束收进来。</p>
        <button class="btn btn-primary" style="margin-top:18px" type="button" data-act="tab" data-tab="home">去看看作品</button>
      </div>`
    );
  }

  return (
    head +
    `<div class="wish-list">${items
      .map(
        (w) => `<div class="wish-item">
          <img src="${esc(thumbOf((w.images || [])[0] || ''))}" alt="" data-act="work" data-id="${w.id}" loading="lazy">
          <div class="w-main" data-act="work" data-id="${w.id}">
            <div class="w-name">${esc(w.title)}</div>
            ${w.price ? `<div class="w-price">${priceHTML(w.price)}</div>` : ''}
            <div class="w-desc">${esc(w.desc || '')}</div>
          </div>
          <button class="rm" type="button" data-act="unwish" data-id="${w.id}" aria-label="移除">${I.close}</button>
        </div>`
      )
      .join('')}</div>
    <div class="wish-note">共 ${items.length} 件 · ${STATIC ? '点下方「生成清单」，复制后发给店主微信，她会按清单留花材。' : '提交后店主会收到这份清单，方便提前准备花材。'}价格与档期以店主确认为准。</div>`
  );
}

function wishCtaHTML() {
  return `<div class="fixed-actions"><div class="inner">
    <button class="btn btn-block" type="button" data-act="tab" data-tab="home">继续挑</button>
    <button class="btn btn-primary btn-block" type="button" data-act="request">${STATIC ? '生成心愿单' : '发送心愿单'}</button>
  </div></div>`;
}

/* ---------------------------------------------------------- 渲染：我的 */
function mineHTML() {
  const nWorks = S.works.filter((w) => !w.hidden).length;
  return `<section class="profile">
      <div class="label">FLOWER ATELIER</div>
      <h2>${esc(S.shop.name)}</h2>
      ${S.shop.slogan ? `<p class="p-slogan">${esc(S.shop.slogan)}</p>` : ''}
      ${S.shop.intro ? `<p class="p-intro">${esc(S.shop.intro)}</p>` : ''}
      <div class="contact">
        <button class="btn btn-sm" type="button" data-act="tel">${I.phone} 打电话</button>
        <button class="btn btn-sm" type="button" data-act="wechat">${I.chat} 加微信</button>
        <button class="btn btn-sm" type="button" data-act="share">${I.share} 分享</button>
      </div>
    </section>

    <div class="group">
      <div class="group-title">作品集</div>
      <button class="row" type="button" data-act="tab" data-tab="home">
        <span>全部作品<span class="sub">${nWorks} 件</span></span><span class="chev">${I.chev}</span>
      </button>
      <button class="row" type="button" data-act="tab" data-tab="wish">
        <span>我的心愿单<span class="sub">${wishItems().length} 件</span></span><span class="chev">${I.chev}</span>
      </button>
    </div>

    ${S.admin ? requestsHomeHTML() : ''}
    <div class="group">
      <div class="group-title">店主</div>
      ${
        STATIC
          ? ''
          : `<button class="row" type="button" data-act="admin">
        <span>${S.admin ? '进入管理后台' : '店主管理'}<span class="sub">${S.admin ? '已登录' : '上传作品 · 分类 · 顾客清单'}</span></span>
        <span class="chev">${I.chev}</span>
      </button>`
      }
      <button class="row" type="button" data-act="help">
        <span>使用说明</span><span class="chev">${I.chev}</span>
      </button>
      ${
        STATIC
          ? '<p class="admin-note" style="padding:16px 0 0">线上展示版：作品由店主在店里更新，改完重新发布一次即可同步到这里。</p>'
          : ''
      }
    </div>

    <p class="footnote" id="ver"></p>`;
}

function requestsHomeHTML() {
  const list = (S.requests || []).slice();
  const pending = list.filter((r) => r.status !== 'done').length;
  return `<div class="group">
    <div class="group-title">顾客清单<span class="n">${list.length}</span></div>
    ${
      list.length
        ? list.slice(0, 3).map(reqHomeCard).join('') +
          `<button class="row" type="button" data-act="req-all"><span>查看全部<span class="sub">${pending} 条待处理</span></span><span class="chev">${I.chev}</span></button>`
        : `<div class="req-empty">还没有顾客清单<span>顾客发送心愿单后会出现在这里</span></div>`
    }
  </div>`;
}

function reqHomeCard(r) {
  const done = r.status === 'done';
  const items = r.items || [];
  return `<button class="req-home" type="button" data-act="req-open" data-id="${esc(r.id)}">
    <div class="req-home-head">
      <span class="req-home-name">${esc(r.name || '未留名')}</span>
      <span class="pill ${done ? 'done' : 'new'}">${done ? '已处理' : '待处理'}</span>
      <span class="req-home-time">${fmtTime(r.createdAt)}</span>
      <span class="req-home-chev">${I.chev}</span>
    </div>
    <div class="req-home-contact">${esc(r.contact || '未留联系方式')}${r.wantTime ? ' · 期望 ' + esc(r.wantTime) : ''}${items.length ? ' · ' + items.length + ' 件' : ''}</div>
    ${
      items.length
        ? `<div class="req-home-items">${items
            .slice(0, 3)
            .map((it) => `<span class="req-thumb"><img src="${esc(thumbOf(it.image || ''))}" alt="">${esc(it.title)}</span>`)
            .join('')}${items.length > 3 ? `<span class="req-thumb more">+${items.length - 3}</span>` : ''}</div>`
        : ''
    }
    ${r.note ? `<div class="req-home-note">${esc(r.note)}</div>` : ''}
  </button>`;
}

function openRequestDetail(id) {
  const r = (S.requests || []).find((x) => x.id === id);
  if (!r) return;
  const done = r.status === 'done';
  const items = r.items || [];
  const contact = r.contact || '';
  const phone = contact.replace(/[^\d+]/g, '');
  const sh = openSheet(`
    <div class="sheet-head">
      <button type="button" data-act="close" aria-label="关闭">${I.close}</button>
      <span class="title">顾客清单</span>
      <span style="width:34px"></span>
    </div>
    <div class="form sheet-body with-head">
      <div class="req-detail-top">
        <div>
          <div class="req-detail-name">${esc(r.name || '未留名')}</div>
          <div class="form-sub">${fmtTime(r.createdAt)}</div>
        </div>
        <span class="pill ${done ? 'done' : 'new'}">${done ? '已处理' : '待处理'}</span>
      </div>
      <div class="panel" style="margin-top:16px;padding:14px">
        <div class="req-detail-row"><span>联系方式</span><b>${esc(contact || '未留')}</b></div>
        ${r.wantTime ? `<div class="req-detail-row"><span>期望时间</span><b>${esc(r.wantTime)}</b></div>` : ''}
        ${r.note ? `<div class="req-detail-note">${esc(r.note)}</div>` : ''}
      </div>
      <div class="req-detail-items">
        ${items
          .map(
            (it) => `<div class="req-detail-item">
              <img src="${esc(thumbOf(it.image || ''))}" alt="">
              <div class="req-detail-it-main"><div>${esc(it.title)}</div><div class="form-sub">${it.price ? '¥' + esc(it.price) : '价格面议'}</div></div>
            </div>`
          )
          .join('')}
      </div>
      <div class="req-detail-actions">
        ${contact ? `<button class="btn btn-sm" type="button" id="reqCopy">复制联系方式</button>` : ''}
        ${phone ? `<a class="btn btn-sm" href="tel:${esc(phone)}">打电话</a>` : ''}
        <button class="btn btn-sm" type="button" id="reqToggle">${done ? '标记待处理' : '标记已处理'}</button>
        <button class="btn btn-sm" type="button" id="reqDel" style="color:#a2544c">删除</button>
      </div>
    </div>`);
  const copy = sh.querySelector('#reqCopy');
  if (copy) copy.addEventListener('click', () => copyText(contact));
  sh.querySelector('#reqToggle').addEventListener('click', async () => {
    const status = done ? 'new' : 'done';
    await api('/api/requests/status', { method: 'POST', body: { id: r.id, status } });
    r.status = status;
    render();
    openRequestDetail(r.id);
    toast(status === 'done' ? '已标记为已处理' : '已标记为待处理');
  });
  sh.querySelector('#reqDel').addEventListener('click', async () => {
    const yes = await confirmSheet({ title: '删除这条顾客清单？', text: '删除后无法恢复。', ok: '删除' });
    if (!yes) return;
    await api('/api/requests/delete', { method: 'POST', body: { id: r.id } });
    S.requests = S.requests.filter((x) => x.id !== r.id);
    closeSheet();
    render();
    toast('已删除');
  });
}

function openRequestsAll() {
  let filter = 'pending';
  const sh = openSheet(`
    <div class="sheet-head">
      <button type="button" data-act="close" aria-label="关闭">${I.close}</button>
      <span class="title">顾客清单</span>
      <span style="width:34px"></span>
    </div>
    <div class="form sheet-body with-head">
      <div class="filter-chips" id="reqFilters">
        <button class="fchip on" type="button" data-f="pending">待处理</button>
        <button class="fchip" type="button" data-f="done">已处理</button>
        <button class="fchip" type="button" data-f="all">全部</button>
      </div>
      <div id="reqAllList"></div>
    </div>`);
  const draw = () => {
    const list = (S.requests || []).filter((r) =>
      filter === 'all' ? true : filter === 'done' ? r.status === 'done' : r.status !== 'done'
    );
    sh.querySelector('#reqAllList').innerHTML = list.length
      ? list.map(reqHomeCard).join('')
      : `<div class="req-empty">这里还没有清单</div>`;
  };
  sh.querySelectorAll('#reqFilters .fchip').forEach((b) =>
    b.addEventListener('click', () => {
      filter = b.dataset.f;
      sh.querySelectorAll('#reqFilters .fchip').forEach((x) => x.classList.toggle('on', x === b));
      draw();
    })
  );
  draw();
}

function tabbarHTML() {
  const n = wishItems().length;
  const tab = (id, label, ic) =>
    `<button class="tab ${S.tab === id ? 'active' : ''}" type="button" data-act="tab" data-tab="${id}">
      ${ic}<span>${label}</span>${id === 'wish' && n ? `<span class="badge">${n > 99 ? '99+' : n}</span>` : ''}
    </button>`;
  return `<nav class="tabbar">
    ${tab('home', '作品集', I.grid)}
    ${tab('story', '故事花束', I.flower)}
    ${tab('wish', '心愿单', I.heart)}
    ${tab('mine', '我的', I.user)}
  </nav>`;
}

/* ---------------------------------------------------------- 详情弹层 */
function openDetail(id) {
  const w = S.works.find((x) => x.id === id);
  if (!w) return;
  S.detailId = w.id;
  setWorkURL(w.id);
  updateDetailMeta(w);
  const images = (w.images && w.images.length ? w.images : ['']).filter(Boolean);
  const cats = workCategories(w);
  const on = S.wish.has(w.id);

  const html = `
    <div class="sheet-head">
      <button type="button" data-act="close" aria-label="返回">${I.back}</button>
      <button type="button" data-act="share" aria-label="分享">${I.share}</button>
    </div>
    <div class="sheet-body">
      <div class="gallery-wrap">
        <div class="gallery" id="gal">
          ${images.map((src, i) => `<img src="${esc(src)}" alt="${esc(w.title)} 第 ${i + 1} 张">`).join('')}
        </div>
        ${images.length > 1 ? `<div class="dots" id="dots">${images.map((_, i) => `<span class="dot ${i === 0 ? 'on' : ''}"></span>`).join('')}</div>` : ''}
      </div>
      <div class="detail">
        ${cats.length ? `<div class="cat">${cats.map((c) => esc(c.name)).join(' / ')}</div>` : ''}
        <h2>${esc(w.title)}</h2>
        ${w.price ? `<div class="price-lg">${priceHTML(w.price)}</div>` : ''}
        ${(w.tags || []).length ? `<div class="tagrow">${w.tags.map((t) => `<button class="tag" type="button" data-act="search-tag" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
        ${w.desc ? `<p class="desc">${esc(w.desc)}</p>` : ''}
        <div class="hint-line">${I.flower}<span>喜欢就放进心愿单，店主会按清单帮你留花材。<br>尺寸、配色和档期都可以再沟通。</span></div>
      </div>
    </div>
    <div class="cta-bar">
      <button class="btn btn-block ${on ? '' : 'btn-primary'}" type="button" id="detailWish" data-act="wish" data-id="${w.id}">
        ${on ? I.heartFill + ' 已加入心愿单' : I.heart + ' 加入心愿单'}
      </button>
      <button class="btn btn-square" type="button" data-act="tab-wish" aria-label="心愿单">${I.heart}</button>
    </div>`;

  const sh = openSheet(html);
  const gal = $('#gal', sh);
  const dots = $$('.dot', sh);
  if (gal && dots.length) {
    gal.addEventListener(
      'scroll',
      () => {
        const i = Math.round(gal.scrollLeft / Math.max(1, gal.clientWidth));
        dots.forEach((d, k) => d.classList.toggle('on', k === i));
      },
      { passive: true }
    );
  }
}

/* ---------------------------------------------------------- 顾客提交心愿单 */
/* ---------------------------------------------------------- 生成分享图片 */
const CARD = {
  paper: '#f6f3ee',
  ink: '#161310',
  muted: '#8d7a70',
  line: '#d8cec0',
  serif: '"Songti SC", "STSong", "SimSun", serif',
  sans: '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
};

function loadImg(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    setTimeout(() => finish(null), 6000);
    img.src = src;
  });
}

function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  String(text || '').split('').forEach((ch) => {
    if (ch === '\n') { lines.push(line); line = ''; return; }
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = ch; }
    else line = test;
  });
  if (line) lines.push(line);
  return lines;
}

function cardHeader(ctx, W, title) {
  ctx.fillStyle = CARD.paper;
  ctx.fillRect(0, 0, W, 5000);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = CARD.muted;
  ctx.font = '15px ' + CARD.sans;
  ctx.fillText('F L O W E R   A T E L I E R', 60, 64);
  ctx.fillStyle = CARD.ink;
  ctx.font = '46px ' + CARD.serif;
  ctx.fillText(S.shop.name, 58, 124);
  ctx.fillStyle = CARD.muted;
  ctx.font = '17px ' + CARD.sans;
  ctx.fillText('花艺作品集', 61, 158);
  ctx.strokeStyle = CARD.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, 186);
  ctx.lineTo(W - 60, 186);
  ctx.stroke();
  ctx.fillStyle = CARD.ink;
  ctx.font = '32px ' + CARD.serif;
  ctx.fillText(title, 60, 240);
}

async function buildWishCard(items, req) {
  const W = 750;
  const rows = items.slice(0, 6);
  const hasReq = !!(req && (req.name || req.contact || req.wantTime || req.note));
  const H = 300 + rows.length * 156 + (hasReq ? 300 : 0) + 150;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  cardHeader(ctx, W, '心愿单');

  const imgs = await Promise.all(rows.map((w) => loadImg(thumbOf((w.images || [])[0] || ''))));
  const qr = await loadImg('uploads/qr.png');
  let y = 290;
  rows.forEach((w, i) => {
    const img = imgs[i];
    ctx.fillStyle = '#eae4da';
    ctx.fillRect(60, y, 110, 138);
    if (img) {
      const r = Math.max(110 / img.width, 138 / img.height);
      const dw = img.width * r;
      const dh = img.height * r;
      ctx.save();
      ctx.beginPath();
      ctx.rect(60, y, 110, 138);
      ctx.clip();
      ctx.drawImage(img, 60 + (110 - dw) / 2, y + (138 - dh) / 2, dw, dh);
      ctx.restore();
    }
    ctx.fillStyle = CARD.ink;
    ctx.font = '23px ' + CARD.serif;
    const lines = wrapLines(ctx, w.title, 470).slice(0, 2);
    lines.forEach((line, k) => ctx.fillText(line, 192, y + 48 + k * 32));
    ctx.fillStyle = CARD.muted;
    ctx.font = '16px ' + CARD.sans;
    ctx.fillText(w.price ? '¥' + w.price : '面议', 192, y + 48 + lines.length * 32 + 22);
    ctx.strokeStyle = CARD.line;
    ctx.beginPath();
    ctx.moveTo(60, y + 152);
    ctx.lineTo(W - 60, y + 152);
    ctx.stroke();
    y += 156;
  });

  if (items.length > 6) {
    ctx.fillStyle = CARD.muted;
    ctx.font = '16px ' + CARD.sans;
    ctx.fillText('还有 ' + (items.length - 6) + ' 件，完整清单可在网站上查看', 60, y + 8);
    y += 30;
  }

  if (hasReq) {
    y += 44;
    const lines = [];
    if (req.name) lines.push('称呼：' + req.name);
    if (req.contact) lines.push('联系方式：' + req.contact);
    if (req.wantTime) lines.push('期望时间：' + req.wantTime);
    if (req.note) lines.push('备注：' + req.note);
    ctx.fillStyle = CARD.muted;
    ctx.font = '16px ' + CARD.sans;
    let ly = y;
    lines.forEach((line) => {
      wrapLines(ctx, line, W - 120).slice(0, 2).forEach((l) => {
        ctx.fillText(l, 60, ly);
        ly += 30;
      });
    });
  }

  const fy = H - 180;
  ctx.strokeStyle = CARD.ink;
  ctx.beginPath();
  ctx.moveTo(60, fy);
  ctx.lineTo(W - 60, fy);
  ctx.stroke();
  ctx.fillStyle = CARD.ink;
  ctx.font = '18px ' + CARD.serif;
  ctx.fillText('长按保存图片 · 发给店主', 60, fy + 44);
  ctx.fillStyle = CARD.muted;
  ctx.font = '14px ' + CARD.sans;
  ctx.fillText('喜遇花咖 · 花艺作品集', 60, fy + 74);
  if (qr) {
    ctx.drawImage(qr, W - 156, fy + 10, 96, 96);
    ctx.fillStyle = CARD.muted;
    ctx.font = '13px ' + CARD.sans;
    ctx.fillText('扫码看作品', W - 156, fy + 130);
  }

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 0.95));
}

async function buildStoryCard(st) {
  const W = 750;
  const H = 1020;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  cardHeader(ctx, W, '故事花束');
  const qr = await loadImg('uploads/qr.png');
  const rows = [
    ['送给', st.to],
    ['风格', st.style],
    ['大小', st.size + (storySizeLabel(st.size) ? ' · ' + storySizeLabel(st.size) : '')],
    ['预算', st.budget ? '¥' + st.budget : '面议'],
  ];
  let y = 330;
  rows.forEach(([k, v]) => {
    ctx.fillStyle = CARD.muted;
    ctx.font = '16px ' + CARD.sans;
    ctx.fillText(k, 60, y + 24);
    ctx.fillStyle = CARD.ink;
    ctx.font = '32px ' + CARD.serif;
    ctx.fillText(v || '—', 170, y + 26);
    ctx.strokeStyle = CARD.line;
    ctx.beginPath();
    ctx.moveTo(60, y + 62);
    ctx.lineTo(W - 60, y + 62);
    ctx.stroke();
    y += 100;
  });
  ctx.fillStyle = CARD.ink;
  ctx.font = '22px ' + CARD.serif;
  ctx.fillText('把想说的话，交给一束花。', 60, 800);
  ctx.strokeStyle = CARD.ink;
  ctx.beginPath();
  ctx.moveTo(60, 840);
  ctx.lineTo(W - 60, 840);
  ctx.stroke();
  ctx.fillStyle = CARD.muted;
  ctx.font = '14px ' + CARD.sans;
  ctx.fillText('长按保存图片 · 发给店主', 60, 880);
  ctx.fillText('喜遇花咖 · 花艺作品集', 60, 908);
  if (qr) {
    ctx.drawImage(qr, W - 156, 860, 96, 96);
    ctx.fillStyle = CARD.muted;
    ctx.font = '13px ' + CARD.sans;
    ctx.fillText('扫码看作品', W - 156, 982);
  }
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 0.95));
}

function showImageSheet(blob, opts) {
  const url = URL.createObjectURL(blob);
  const sh = openSheet(`
    <div class="sheet-head">
      <button type="button" data-act="close" aria-label="返回">${I.close}</button>
      <span class="title">${esc(opts.title)}</span>
      <span style="width:34px"></span>
    </div>
    <div class="form sheet-body with-head">
      <div class="form-sub">${esc(opts.sub || '')}</div>
      <img src="${url}" alt="${esc(opts.title)}" style="width:100%;display:block;margin-top:12px;border-radius:10px;border:1px solid #e4dcd1">
      <p class="admin-note" style="text-align:center;margin-top:10px">长按图片可以保存到相册，或在电脑上右键保存。</p>
      <div class="form-actions" style="margin-top:14px">
        <button type="button" class="btn btn-block" id="saveCard">保存图片</button>
        <button type="button" class="btn btn-primary btn-block" id="shareCard">发给店主</button>
      </div>
      <button type="button" class="link-btn" id="copyCardText" style="margin-top:14px;display:block;width:100%">复制文字版</button>
    </div>`);
  sh.querySelector('#saveCard').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = url;
    a.download = opts.filename || 'card.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('图片已生成，去相册或下载里查看');
  });
  sh.querySelector('#shareCard').addEventListener('click', async () => {
    const file = new File([blob], opts.filename || 'card.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: opts.title, text: opts.text || '' });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    if (opts.text) await copyText(opts.text);
    toast('图片请长按保存，再发到微信');
  });
  if (opts.text) {
    sh.querySelector('#copyCardText').addEventListener('click', () => copyText(opts.text));
  } else {
    sh.querySelector('#copyCardText').style.display = 'none';
  }
}

function openRequest() {
  const items = wishItems();
  if (!items.length) {
    toast('先挑几件喜欢的作品吧');
    return;
  }
  const total = items.reduce((s, w) => s + (parseFloat(String(w.price).replace(/[^\d.]/g, '')) || 0), 0);

  const html = `
    <div class="sheet-head">
      <button type="button" data-act="close" aria-label="返回">${I.close}</button>
      <span class="title">${STATIC ? '生成心愿单' : '发送心愿单'}</span>
      <span style="width:34px"></span>
    </div>
    <form class="form sheet-body with-head" id="reqForm">
      <div class="form-title">${STATIC ? '把心愿整理成清单' : '把清单发给店主'}</div>
      <div class="form-sub">留下联系方式，店主会尽快确认花材与档期。</div>

      <div class="panel" style="margin-top:16px;padding:12px 13px">
        ${items
          .map(
            (w) => `<div style="display:flex;gap:9px;align-items:center;padding:5px 0">
              <img src="${esc(thumbOf((w.images || [])[0] || ''))}" alt="" style="width:34px;height:42px;object-fit:cover;border-radius:6px" loading="lazy">
              <span style="flex:1;font-size:12.5px">${esc(w.title)}</span>
              <span style="font-size:11.5px;color:var(--ink)">${w.price ? '¥' + esc(w.price) : ''}</span>
            </div>`
          )
          .join('')}
        <div style="display:flex;justify-content:space-between;padding-top:9px;margin-top:4px;border-top:1px dashed var(--line-2);font-size:12px">
          <span style="color:#8d7a70">共 ${items.length} 件</span>
          <span style="font-family:var(--serif);color:var(--ink)">${total ? '参考 ¥' + total : ''}</span>
        </div>
      </div>

      <div class="field-row">
        <div class="field"><label>称呼</label><input class="input" id="rName" maxlength="20" placeholder="怎么称呼你"></div>
        <div class="field"><label>联系方式</label><input class="input" id="rContact" maxlength="40" placeholder="微信 / 手机号"></div>
      </div>
      <div class="field"><label>希望用花的时间</label><input class="input" id="rTime" maxlength="40" placeholder="例如：12 月 20 日 下午"></div>
      <div class="field"><label>想说的话（选填）</label><textarea class="textarea" id="rNote" maxlength="200" placeholder="送给谁、喜欢的颜色、预算范围…"></textarea></div>
      <div class="form-actions">
        <button type="button" class="btn btn-block" data-act="close">再想想</button>
        <button type="submit" class="btn btn-primary btn-block">${STATIC ? '生成清单图片' : '生成图片发给店主'}</button>
      </div>
    </form>`;

  const sh = openSheet(html);
  $('#reqForm', sh).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const payload = {
      items: items.map((w) => ({ workId: w.id })),
      name: $('#rName', sh).value.trim(),
      contact: $('#rContact', sh).value.trim(),
      wantTime: $('#rTime', sh).value.trim(),
      note: $('#rNote', sh).value.trim(),
    };
    if (!payload.name) return toast('留个称呼吧');
    if (!payload.contact) return toast('留个联系方式，店主才找得到你');
    btn.disabled = true;
    btn.textContent = '发送中…';
    try {
      const r = await api('/api/requests', { method: 'POST', body: payload });
      requestDone(items, r.request);
      if (S.admin) S.requests = [r.request].concat(S.requests);
    } catch (err) {
      toast(err.message);
      btn.disabled = false;
      btn.textContent = '发给店主';
    }
  });
}

async function requestDone(items, req) {
  const text = wishText(items, req);
  toast('正在生成心愿单图片…');
  let blob = null;
  try { blob = await buildWishCard(items, req); } catch (e) { blob = null; }
  if (!blob) {
    const sh = openSheet(`
      <div class="sheet-head">
        <span style="width:34px"></span>
        <span class="title">已生成</span>
        <button type="button" data-act="close" aria-label="关闭">${I.close}</button>
      </div>
      <div class="form sheet-body with-head">
        <div class="form-title">清单已经整理好了</div>
        <div class="form-sub">把下面的文字复制给店主即可。</div>
        <div class="panel" style="margin-top:18px;padding:14px;font-size:12.5px;line-height:1.95;color:#6b5a51;white-space:pre-wrap">${esc(text)}</div>
        <div class="form-actions">
          <button type="button" class="btn btn-primary btn-block" id="copyWish">${I.copy} 复制清单</button>
          <button type="button" class="btn btn-block" data-act="close">好的</button>
        </div>
      </div>`);
    sh.querySelector('#copyWish').addEventListener('click', () => copyText(text));
    return;
  }
  showImageSheet(blob, {
    title: '心愿单已生成',
    sub: '长按保存图片，发给店主微信即可；店主会按清单留花材、确认价格。',
    text,
    filename: 'wishlist.png',
  });
}

/* ---------------------------------------------------------- 店主登录 */
function openLogin() {
  const sh = openSheet(`
    <div class="sheet-head">
      <button type="button" data-act="close" aria-label="关闭">${I.close}</button>
      <span class="title">店主登录</span>
      <span style="width:34px"></span>
    </div>
    <form class="form sheet-body with-head" id="loginForm">
      <div class="form-title">欢迎回来</div>
      <div class="form-sub">输入管理口令，管理作品与分类。</div>
      <div class="field">
        <label>管理口令</label>
        <input class="input" id="passInput" type="password" inputmode="numeric" autocomplete="off" placeholder="请输入口令">
      </div>
      <div class="hint-line">${I.flower}<span>${S.passcodeDefault ? '初始口令是 8888，登录后可在「店铺设置」里改成自己的。' : '输入你在「店铺设置」里改过的管理口令。'}</span></div>
      <button class="btn btn-primary btn-block" type="submit" style="margin-top:22px">进入管理</button>
    </form>`);
  const input = $('#passInput', sh);
  setTimeout(() => input.focus(), 320);
  $('#loginForm', sh).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const r = await api('/api/login', { method: 'POST', body: { passcode: input.value.trim() } });
      S.token = r.token;
      localStorage.setItem(TOKEN_KEY, r.token);
      await loadAll();
      closeSheet();
      S.view = 'admin';
      S.adminTab = 'works';
      render();
      window.scrollTo(0, 0);
      toast('欢迎回来');
    } catch (err) {
      toast(err.message);
      btn.disabled = false;
    }
  });
}

/* ---------------------------------------------------------- 管理后台 */
function adminHTML() {
  const tabs = [
    ['works', '作品', S.works.length],
    ['cats', '分类', S.categories.length],
    ['requests', '顾客清单', S.requests.filter((r) => r.status !== 'done').length],
    ['settings', '店铺设置', 0],
  ];
  const body =
    S.adminTab === 'works'
      ? worksAdminHTML()
      : S.adminTab === 'cats'
      ? catsAdminHTML()
      : S.adminTab === 'requests'
      ? requestsAdminHTML()
      : settingsAdminHTML();

  return `<div class="admin-top">
      <button class="back-btn" type="button" data-act="preview" aria-label="返回顾客视角">${I.back}</button>
      <div style="flex:1;min-width:0">
        <div class="a-title">管理后台</div>
        <div class="a-sub">${esc(S.shop.name)}</div>
      </div>
      <button class="btn btn-sm btn-primary" type="button" data-act="publish" data-label="同步发布" aria-label="同步发布到两个网站" style="margin-right:8px">同步发布</button>
      <button class="btn btn-sm" type="button" data-act="logout">退出</button>
    </div>
    <div class="segmented">
      ${tabs
        .map(
          ([id, label, n]) =>
            `<button class="seg ${S.adminTab === id ? 'active' : ''}" type="button" data-act="admin-tab" data-tab="${id}">${label}${n ? `<span class="n">${n}</span>` : ''}</button>`
        )
        .join('')}
    </div>
    <div class="admin-body">${body}</div>`;
}

function adminWorkMatches(w) {
  const q = S.adminQ.trim().toLowerCase();
  if (!q) return true;
  const catNames = workCategories(w).map((c) => c.name);
  const text = [w.title, (w.tags || []).join(' '), catNames.join(' '), w.price].join(' ').toLowerCase();
  return q
    .split(/[\s,，、]+/)
    .filter(Boolean)
    .every((t) => text.includes(t));
}

function adminRowsHTML() {
  const filtering = S.adminQ.trim() !== '';
  const recent = S.adminSort !== 'manual';
  let list = S.works.filter(adminWorkMatches);
  if (recent) {
    list = list.slice().sort((a, b) => {
      const ta = a.updatedAt || a.createdAt || '';
      const tb = b.updatedAt || b.createdAt || '';
      return String(tb).localeCompare(String(ta));
    });
  }
  if (!list.length) {
    return `<div class="empty" style="padding:40px 24px">${I.flower}<h3>没有匹配的作品</h3><p>换个词试试，或者清空搜索框。</p></div>`;
  }
  return list
    .map((w) => {
      const i = S.works.indexOf(w);
      const catNames = workCategories(w).map((c) => c.name);
      const meta = [catNames.length ? catNames.join(' / ') : '未分类', w.price ? '¥' + w.price : '', (w.images || []).length + ' 图'].filter(Boolean).join(' · ');
      const edited = recent && w.updatedAt ? ' · 编辑于 ' + fmtTime(w.updatedAt) : '';
      return `<div class="arow">
            <label class="pick"><input type="checkbox" data-select="${w.id}" ${S.selected.has(w.id) ? 'checked' : ''}></label>
            <img src="${esc(thumbOf((w.images || [])[0] || ''))}" alt="" loading="lazy">
            <div class="a-main">
              <div class="a-name" style="${w.hidden ? 'opacity:.5' : ''}">${esc(w.title)}</div>
              <div class="a-meta">${esc(meta)}${esc(edited)}${w.hidden ? ' · 已隐藏' : ''}</div>
              ${(w.tags || []).length ? `<div class="a-tags">${w.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
            </div>
            <div class="a-tools">
              ${
                filtering || recent
                  ? ''
                  : `<button class="icon-btn" type="button" data-act="move-work" data-id="${w.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="上移">${I.up}</button>
                     <button class="icon-btn" type="button" data-act="move-work" data-id="${w.id}" data-dir="1" ${i === S.works.length - 1 ? 'disabled' : ''} aria-label="下移">${I.down}</button>`
              }
              <button class="icon-btn" type="button" data-act="edit-work" data-id="${w.id}" aria-label="编辑">${I.edit}</button>
              <button class="icon-btn danger" type="button" data-act="del-work" data-id="${w.id}" aria-label="删除">${I.trash}</button>
            </div>
          </div>`;
    })
    .join('');
}

function worksAdminHTML() {
  return `<div class="bulkbar" id="bulkBar" ${S.selected.size ? '' : 'hidden'}>
      <label class="bulk-all"><input type="checkbox" id="bulkAll"> 全选</label>
      <span id="bulkCount">已选 ${S.selected.size} 件</span>
      <span style="flex:1"></span>
      <button class="btn btn-sm" type="button" data-act="bulk-hide">隐藏</button>
      <button class="btn btn-sm" type="button" data-act="bulk-show">显示</button>
      <button class="btn btn-sm" type="button" data-act="bulk-del">删除</button>
    </div>
    <div class="admin-search">
      <input class="input" id="adminSearch" value="${esc(S.adminQ)}" placeholder="搜作品名、标签或分类（共 ${S.works.length} 件）" autocomplete="off">
    </div>
    <div class="sortbar">
      <span class="sort-label">排序</span>
      <button class="fchip ${S.adminSort !== 'manual' ? 'on' : ''}" type="button" data-act="admin-sort" data-sort="recent">最近编辑</button>
      <button class="fchip ${S.adminSort === 'manual' ? 'on' : ''}" type="button" data-act="admin-sort" data-sort="manual">手动排序</button>
    </div>
    <div class="panel" id="adminList">${adminRowsHTML()}</div>
    <div class="sticky-add"><button class="btn btn-primary btn-block" type="button" data-act="new-work">${I.plus} 上传新作品</button></div>
    <p class="admin-note">默认按最近编辑排序，刚改完的作品会排在最前面；切到「手动排序」可以用上下箭头调整顾客看到的顺序。</p>`;
}

function catsAdminHTML() {
  const rows = S.categories
    .map((c, i) => {
      const n = S.works.filter((w) => workCategoryIds(w).includes(c.id)).length;
      return `<div class="cat-row">
        <div class="c-name">${esc(c.name)}<span class="c-n">${n} 件</span></div>
        <div class="a-tools">
          <button class="icon-btn" type="button" data-act="move-cat" data-id="${c.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="上移">${I.up}</button>
          <button class="icon-btn" type="button" data-act="move-cat" data-id="${c.id}" data-dir="1" ${i === S.categories.length - 1 ? 'disabled' : ''} aria-label="下移">${I.down}</button>
          <button class="icon-btn" type="button" data-act="rename-cat" data-id="${c.id}" aria-label="改名">${I.edit}</button>
          <button class="icon-btn danger" type="button" data-act="del-cat" data-id="${c.id}" aria-label="删除">${I.trash}</button>
        </div>
      </div>`;
    })
    .join('');

  return `<div class="panel">${rows || `<div class="empty" style="padding:34px 22px">${I.flower}<h3>还没有分类</h3><p>先在下面新建一个，比如「花束」「婚礼」。</p></div>`}</div>
    <form id="catAddForm" class="panel" style="margin-top:12px;padding:12px;display:flex;gap:8px;align-items:center">
      <input class="input" id="newCatName" maxlength="16" placeholder="新分类名，例如：永生花" style="flex:1">
      <button class="btn btn-dark btn-sm" type="submit" style="flex:0 0 auto">新建</button>
    </form>
    <p class="admin-note">一个作品可以同时放进多个分类（编辑作品时点选）；分类改名后作品会跟着更新；删除分类不会删除作品，只是把作品从该分类移出，只在这个分类的作品会变成「未分类」。</p>`;
}

function requestsAdminHTML() {
  if (!S.requests.length) {
    return `<div class="empty" style="padding:56px 24px">${I.heart}<h3>还没有顾客清单</h3><p>顾客挑好作品发送后，会出现在这里。</p></div>`;
  }
  return `<div class="panel">${S.requests
    .map((r) => {
      const done = r.status === 'done';
      const story = r.type === 'story';
      return `<div class="req-card">
        <div class="req-head">
          <span class="req-name">${esc(r.name || '未留名')}</span>
          <span class="pill ${done ? 'done' : 'new'}">${done ? '已处理' : '待处理'}</span>
          <span class="req-time">${fmtTime(r.createdAt)}</span>
        </div>
        <div class="req-contact">${esc(r.contact || '未留联系方式')}${r.wantTime ? ' · 期望 ' + esc(r.wantTime) : ''}</div>
        <div class="req-items">
          ${(r.items || [])
            .map(
              (it) => `<span class="req-item"><img src="${esc(thumbOf(it.image || ''))}" alt="">${esc(it.title)}${it.price ? ' ¥' + esc(it.price) : ''}</span>`
            )
            .join('')}
        </div>
        ${r.note ? `<div class="req-note">${esc(r.note)}</div>` : ''}
        <div class="req-foot">
          <button class="btn btn-sm" type="button" data-act="req-status" data-id="${r.id}" data-status="${done ? 'new' : 'done'}">${done ? '标记待处理' : '标记已处理'}</button>
          ${r.contact ? `<button class="btn btn-sm" type="button" data-act="copy-contact" data-text="${esc(r.contact)}">复制联系方式</button>` : ''}
          <button class="btn btn-sm" type="button" data-act="del-req" data-id="${r.id}" style="margin-left:auto;color:#a2544c">删除</button>
        </div>
      </div>`;
    })
    .join('')}</div>`;
}

function settingsAdminHTML() {
  const f = (id, label, val, ph, max) =>
    `<div class="field"><label>${label}</label><input class="input" id="${id}" value="${esc(val || '')}" maxlength="${max || 40}" placeholder="${esc(ph || '')}"></div>`;
  return `<form id="shopForm" class="panel" style="padding:14px 14px 16px">
      <div class="form-title" style="font-size:16px">店铺信息</div>
      <div class="form-sub">顾客在首页和「我的」看到的内容。</div>
      ${f('sName', '店名', S.shop.name, '例如：喜遇花咖', 24)}
      ${f('sSlogan', '一句话标语', S.shop.slogan, '把想说的话，交给一束花', 40)}
      ${f('sIntro', '介绍 / 营业信息', S.shop.intro, '提前 2 天预订，同城当日可送', 60)}
      ${f('sBudget', '故事花束预算档位（逗号分隔）', (S.shop.budgetOptions || []).join(','), '198,298,398,598', 60)}
      <div class="field-row">
        <div class="field"><label>电话</label><input class="input" id="sPhone" value="${esc(S.shop.phone || '')}" maxlength="30" placeholder="方便顾客打给你"></div>
        <div class="field"><label>微信号</label><input class="input" id="sWechat" value="${esc(S.shop.wechat || '')}" maxlength="40" placeholder="用于复制"></div>
      </div>
      <div class="field">
        <label>背景音乐</label>
        <select class="select" id="sMusic">
          <option value="" ${!S.shop.musicTrack ? 'selected' : ''}>不播放</option>
          <option value="random" ${S.shop.musicTrack ? 'selected' : ''}>随机播放（10 首）</option>
        </select>
        <div class="form-sub" style="margin-top:7px;line-height:1.7">曲库：晨光钢琴、花园八音盒、午后咖啡、白色花房、慢慢、春日小步、奶油色、晚风、木质清晨、微光。每次打开随机换一首。</div>
      </div>
      <div class="switch">
        <div>
          <div class="sw-txt">顾客打开后自动播放</div>
          <div class="sw-sub">浏览器要求先点一下页面才会出声，会等顾客第一次点屏幕</div>
        </div>
        <button type="button" class="sw ${S.shop.musicAuto ? 'on' : ''}" data-act="toggle-music-auto" aria-pressed="${!!S.shop.musicAuto}" aria-label="自动播放"></button>
      </div>
      <button class="btn btn-primary btn-block" type="submit" style="margin-top:18px">保存店铺信息</button>
    </form>

    <form id="passForm" class="panel" style="margin-top:12px;padding:14px">
      <div class="form-title" style="font-size:16px">管理口令</div>
      <div class="form-sub">改完请记牢，这是进入后台的唯一钥匙。</div>
      ${f('pNew', '新口令（至少 4 位）', '', '输入新口令', 20)}
      <button class="btn btn-dark btn-block" type="submit" style="margin-top:14px">修改口令</button>
    </form>

    <div class="panel" style="margin-top:12px;padding:14px">
      <div class="form-title" style="font-size:16px">同步发布到两个网站</div>
      <div class="form-sub">一次操作，同时更新腾讯云主站和 GitHub Pages 备用站，约 1–4 分钟，电脑需要开着。</div>
      <button class="btn btn-primary btn-block btn-sm" type="button" data-act="publish" data-label="立即同步发布" style="margin-top:12px">立即同步发布</button>
      <div id="publishState" class="form-sub" style="margin-top:9px;line-height:1.7"></div>
    </div>

    <div class="panel" style="margin-top:12px;padding:14px">
      <div class="form-title" style="font-size:16px">数据备份</div>
      <div class="form-sub">作品信息存成一个小文件，换电脑时可以还原。</div>
      <div style="display:flex;gap:9px;margin-top:14px">
        <button class="btn btn-block btn-sm" type="button" data-act="export">导出备份</button>
        <button class="btn btn-block btn-sm" type="button" data-act="import">导入备份</button>
      </div>
      <input type="file" id="importFile" accept="application/json,.json" hidden>
    </div>

    <p class="admin-note">提示：作品图片会自动压缩后存在本机，不需要网盘；顾客的清单也只保存在这里。</p>`;
}

/* ---------------------------------------------------------- 发布到网上 */
async function publishSite(btn) {
  const yes = await confirmSheet({
    title: '同步发布到两个网站？',
    text: '会同时更新腾讯云主站和 GitHub Pages 备用站，约 1–4 分钟，电脑需要开着。',
    ok: '开始同步',
  });
  if (!yes) return;
  try {
    await api('/api/publish', { method: 'POST' });
    toast('开始同步发布…');
    if (btn) {
      btn.dataset.label = btn.dataset.label || btn.textContent;
      btn.disabled = true;
      btn.textContent = '同步中…';
    }
    pollPublish(btn);
  } catch (err) {
    toast(err.message || '发布失败');
  }
}

async function pollPublish(btn) {
  try {
    const st = await api('/api/publish/status');
    const el = document.getElementById('publishState');
    if (el) {
      if (st.running) {
        el.textContent = '同步中…（约 1–4 分钟）';
      } else if (st.ok) {
        const alt = st.alt ? ' · <a href="' + esc(st.alt) + '" target="_blank" rel="noopener">备用站</a>' : '';
        el.innerHTML = '已同步发布：<a href="' + esc(st.url) + '" target="_blank" rel="noopener">腾讯云主站</a>' + alt;
      } else {
        el.textContent = '发布失败，请重试（详细日志见电脑窗口）';
      }
    }
    if (st.running) {
      setTimeout(() => pollPublish(btn), 2000);
      return;
    }
    if (btn && btn.isConnected) {
      btn.disabled = false;
      btn.textContent = btn.dataset.label || '发布';
    }
    toast(st.ok ? '已同步发布到两个网站' : '发布失败，请看电脑窗口日志');
  } catch (e) {
    setTimeout(pollPublish, 3000);
  }
}

async function bulkAction(action) {
  const ids = [...S.selected];
  if (!ids.length) return;
  if (action === 'delete') {
    const yes = await confirmSheet({ title: '删除选中的作品？', text: '共 ' + ids.length + ' 件，删除后无法恢复。', ok: '删除' });
    if (!yes) return;
  }
  await api('/api/works/bulk', { method: 'POST', body: { ids, action } });
  S.selected.clear();
  await loadAll();
  render();
  toast(action === 'delete' ? '已删除' : action === 'hide' ? '已隐藏' : '已显示');
}

function updateBulkBar() {
  const bar = document.getElementById('bulkBar');
  if (!bar) return;
  bar.hidden = S.selected.size === 0;
  const c = document.getElementById('bulkCount');
  if (c) c.textContent = '已选 ' + S.selected.size + ' 件';
  const all = document.getElementById('bulkAll');
  if (all) {
    const list = S.works.filter(adminWorkMatches);
    all.checked = S.selected.size > 0 && S.selected.size === list.length;
  }
}

/* ---------------------------------------------------------- 编辑作品 */
function pickerHTML(draft) {
  const items = draft.images
    .map(
      (src, i) => `<div class="imgpick">
        <img src="${esc(src)}" alt="">
        ${i === 0
          ? '<span class="cover-tag">封面</span>'
          : `<button type="button" class="cover-btn" data-img="cover" data-i="${i}" aria-label="设为封面">设为封面</button>`}
        <button type="button" class="x" data-img="del" data-i="${i}" aria-label="删除这张">✕</button>
        ${
          draft.images.length > 1
            ? `<div class="mv">
                <button type="button" data-img="left" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="前移">‹</button>
                <button type="button" data-img="right" data-i="${i}" ${i === draft.images.length - 1 ? 'disabled' : ''} aria-label="后移">›</button>
              </div>`
            : ''
        }
      </div>`
    )
    .join('');
  return `<div class="imgpicker" id="picker">${items}${
    draft.images.length < 9
      ? `<button type="button" class="addimg" id="addImg">${I.plus}<span>添加图片</span></button>`
      : ''
  }</div>`;
}

function tagEditorHTML(draft) {
  const tags = draft.tags || [];
  const chips = tags.length
    ? tags
        .map(
          (t, i) =>
            `<button type="button" class="ed-tag" data-tag-remove="${i}" aria-label="移除标签 ${esc(t)}">${esc(t)}<span class="ed-tag-x" aria-hidden="true">×</span></button>`
        )
        .join('')
    : '<span class="ed-tag-empty">还没有标签，可以输入新标签，或点下面的常用标签</span>';
  const sugg = popularTags(tags).slice(0, 12);
  return `<div class="ed-tags">${chips}</div>
    <div class="ed-tag-count">已添加 <b>${tags.length}</b>/${TAG_MAX_COUNT} 个标签</div>
    ${
      sugg.length
        ? `<div class="ed-tag-suggest"><span class="ed-tag-suggest-label">常用标签</span>${sugg
            .map((s) => `<button type="button" class="ed-tag-add" data-tag-add="${esc(s.tag)}">＋ ${esc(s.tag)}</button>`)
            .join('')}</div>`
        : ''
    }`;
}

function catPickerHTML(draft) {
  const chosen = new Set(draft.categoryIds || []);
  if (!S.categories.length) return '<span class="ed-tag-empty">还没有分类，可以先去后台「分类」里新建。</span>';
  return `<div class="ed-cats">${S.categories
    .map(
      (c) =>
        `<button type="button" class="ed-cat ${chosen.has(c.id) ? 'on' : ''}" data-cat-toggle="${esc(c.id)}" role="checkbox" aria-checked="${chosen.has(c.id)}">${esc(c.name)}</button>`
    )
    .join('')}</div>
    <div class="ed-cat-count">已选 <b>${chosen.size}</b> 个分类</div>`;
}

function openEditor(work, preset) {
  const draft = {
    id: work ? work.id : '',
    images: work ? (work.images || []).slice() : [],
    hidden: work ? !!work.hidden : false,
    tags: work ? (work.tags || []).map((t) => String(t).trim()).filter(Boolean).slice(0, TAG_MAX_COUNT) : [],
    categoryIds: work
      ? workCategoryIds(work).filter((id) => S.categories.some((c) => c.id === id))
      : preset && preset.categoryId
      ? [preset.categoryId]
      : [],
  };

  const html = `
    <div class="sheet-head">
      <button type="button" data-act="close" aria-label="关闭">${I.close}</button>
      <span class="title">${work ? '编辑作品' : '上传作品'}</span>
      <span style="width:34px"></span>
    </div>
    <form class="form sheet-body with-head" id="workForm">
      <div class="form-title">${work ? esc(work.title) : '新作品'}</div>
      <div class="form-sub">图片会自动压缩，清晰又省空间。</div>

      <div class="field">
        <label>作品图片 · 第一张为封面（最多 9 张）</label>
        ${pickerHTML(draft)}
        <input type="file" id="fileInput" accept="image/*" multiple hidden>
      </div>

      <div class="field"><label>作品名称</label><input class="input" id="fTitle" maxlength="40" value="${esc(work ? work.title : '')}" placeholder="例如：落日玫瑰"></div>

      <div class="field"><label>价格（选填）</label><input class="input" id="fPrice" maxlength="20" inputmode="decimal" value="${esc(work ? work.price : '')}" placeholder="328"></div>

      <div class="field">
        <label>所属分类 · 可同时选多个</label>
        <div class="ed-catbox" id="catPicker">${catPickerHTML(draft)}</div>
        <div class="ed-tag-tip">点一下选中，再点一下取消；一个作品可以同时放进多个分类，不选就是「未分类」。</div>
      </div>

      <div class="field">
        <label>作品标签 · 可同时添加多个</label>
        <div class="ed-tagbox" id="tagEditor">${tagEditorHTML(draft)}</div>
        <div class="ed-tagrow">
          <input class="input" id="fTagInput" maxlength="80" placeholder="输入标签，比如：温柔" autocomplete="off" enterkeyhint="done">
          <button type="button" class="btn btn-sm" id="addTagBtn">添加</button>
        </div>
        <div class="ed-tag-tip">按回车或点「添加」；点标签上的 × 可移除。可加多个标签，如「粉玫瑰、温柔、送恋人」。</div>
      </div>

      <div class="field"><label>作品介绍</label><textarea class="textarea" id="fDesc" maxlength="300" placeholder="用了什么花材、适合什么场合、尺寸…">${esc(work ? work.desc : '')}</textarea></div>

      <div class="switch">
        <div>
          <div class="sw-txt">暂时隐藏</div>
          <div class="sw-sub">隐藏后顾客看不到，适合还没上架的作品</div>
        </div>
        <button type="button" class="sw ${draft.hidden ? 'on' : ''}" id="swHidden" aria-pressed="${draft.hidden}"></button>
      </div>

      <div class="form-actions">
        <button type="button" class="btn btn-block" data-act="close">取消</button>
        <button type="submit" class="btn btn-primary btn-block">保存</button>
      </div>
    </form>`;

  const sh = openSheet(html);

  const refreshCats = () => {
    const box = $('#catPicker', sh);
    if (box) box.innerHTML = catPickerHTML(draft);
  };
  const tagInput = $('#fTagInput', sh);
  const refreshTags = () => {
    const box = $('#tagEditor', sh);
    if (box) box.innerHTML = tagEditorHTML(draft);
  };
  // 添加一个或多个标签；返回是否已满/是否有新增，方便保存时拦住未加入的输入
  const addTags = (raw) => {
    const tokens = splitTagText(raw);
    let added = 0;
    let dup = '';
    let full = false;
    for (const t of tokens) {
      if (draft.tags.some((x) => x.toLowerCase() === t.toLowerCase())) {
        dup = t;
        continue;
      }
      if (draft.tags.length >= TAG_MAX_COUNT) {
        full = true;
        break;
      }
      draft.tags.push(t);
      added++;
    }
    if (added) refreshTags();
    if (full) toast('最多添加 ' + TAG_MAX_COUNT + ' 个标签');
    else if (!added && dup) toast('「' + dup + '」已经添加过了');
    return { added, full };
  };
  const commitTagInput = () => {
    const raw = tagInput.value;
    if (!raw.trim()) return { added: 0, full: false };
    const r = addTags(raw);
    tagInput.value = '';
    return r;
  };
  tagInput.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' || e.key === ',' || e.key === '，' || e.key === '、') {
      e.preventDefault();
      commitTagInput();
    } else if (e.key === 'Backspace' && !tagInput.value && draft.tags.length) {
      draft.tags.pop();
      refreshTags();
    }
  });
  tagInput.addEventListener('input', () => {
    if (/[,，、;；\n]/.test(tagInput.value)) {
      const parts = tagInput.value.split(/[,，、;；\n]/);
      const tail = parts.pop();
      addTags(parts.join('、'));
      tagInput.value = tail;
    }
  });
  $('#addTagBtn', sh).addEventListener('click', () => {
    commitTagInput();
    tagInput.focus();
  });

  const refreshPicker = () => {
    const box = $('#picker', sh);
    if (box) box.outerHTML = pickerHTML(draft);
  };

  sh.addEventListener('click', (e) => {
    const catBtn = e.target.closest('[data-cat-toggle]');
    if (catBtn) {
      const cid = catBtn.dataset.catToggle;
      const idx = draft.categoryIds.indexOf(cid);
      if (idx >= 0) draft.categoryIds.splice(idx, 1);
      else if (S.categories.some((c) => c.id === cid)) draft.categoryIds.push(cid);
      refreshCats();
      return;
    }
    const tagAdd = e.target.closest('[data-tag-add]');
    if (tagAdd) {
      addTags(tagAdd.dataset.tagAdd);
      tagInput.focus();
      return;
    }
    const tagRm = e.target.closest('[data-tag-remove]');
    if (tagRm) {
      const idx = Number(tagRm.dataset.tagRemove);
      if (idx >= 0 && idx < draft.tags.length) {
        draft.tags.splice(idx, 1);
        refreshTags();
      }
      return;
    }
    if (e.target.closest('#addImg')) {
      const fi = $('#fileInput', sh);
      if (fi) fi.click();
      return;
    }
    const b = e.target.closest('[data-img]');
    if (!b) return;
    const i = Number(b.dataset.i);
    const kind = b.dataset.img;
    if (kind === 'del') draft.images.splice(i, 1);
    if (kind === 'cover' && i > 0) {
      const [img] = draft.images.splice(i, 1);
      draft.images.unshift(img);
    }
    if (kind === 'left' && i > 0) [draft.images[i - 1], draft.images[i]] = [draft.images[i], draft.images[i - 1]];
    if (kind === 'right' && i < draft.images.length - 1)
      [draft.images[i + 1], draft.images[i]] = [draft.images[i], draft.images[i + 1]];
    refreshPicker();
  });

  $('#swHidden', sh).addEventListener('click', (e) => {
    draft.hidden = !draft.hidden;
    e.currentTarget.classList.toggle('on', draft.hidden);
    e.currentTarget.setAttribute('aria-pressed', String(draft.hidden));
  });

  $('#fileInput', sh).addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    let added = 0;
    for (const f of files) {
      if (draft.images.length >= 9) {
        toast('最多 9 张图片');
        break;
      }
      if (!/^image\//.test(f.type)) {
        toast('只能选图片文件');
        continue;
      }
      toast('正在处理图片…');
      try {
        const dataUrl = await compressImage(f, 1600, 0.86);
        const thumbUrl = await compressImage(f, 480, 0.78);
        const up = await api('/api/upload', { method: 'POST', body: { dataUrl, thumbUrl } });
        draft.images.push(up.url);
        added++;
        refreshPicker();
      } catch (err) {
        toast(err.message);
      }
    }
    if (added) toast('已添加 ' + added + ' 张图片');
  });

  $('#workForm', sh).addEventListener('submit', async (e) => {
    e.preventDefault();
    // 输入框里还有没按回车的标签，保存时一起加上；超出上限就先提醒，不丢用户的输入
    if (commitTagInput().full) return;
    const btn = e.target.querySelector('button[type="submit"]');
    if (!draft.images.length) return toast('至少上传一张图片');
    const title = $('#fTitle', sh).value.trim();
    if (!title) return toast('给作品起个名字吧');
    btn.disabled = true;
    btn.textContent = '保存中…';
    try {
      await api('/api/works', {
        method: 'POST',
        body: {
          id: draft.id || undefined,
          title,
          price: $('#fPrice', sh).value.trim(),
          categoryIds: draft.categoryIds.slice(),
          categoryId: draft.categoryIds[0] || '',
          tags: draft.tags.slice(),
          desc: $('#fDesc', sh).value.trim(),
          images: draft.images,
          hidden: draft.hidden,
        },
      });
      closeSheet();
      await loadAll();
      render();
      toast(draft.id ? '作品已更新' : '作品已上传');
    } catch (err) {
      toast(err.message);
      btn.disabled = false;
      btn.textContent = '保存';
    }
  });
}

/* ---------------------------------------------------------- 图片压缩 */
function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('读取图片失败'));
    r.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('这张图片打不开，换一张试试'));
    img.src = src;
  });
}

async function compressImage(file, max, quality) {
  const raw = await readFileAsDataURL(file);
  const img = await loadImage(raw);
  const limit = max || 1600;
  const scale = Math.min(1, limit / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round((img.width || 1) * scale));
  const h = Math.max(1, Math.round((img.height || 1) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality || 0.86);
}

/* ---------------------------------------------------------- 分类操作 */
function openCatEdit(cat) {
  const sh = openSheet(`
    <div class="sheet-head">
      <button type="button" data-act="close" aria-label="关闭">${I.close}</button>
      <span class="title">修改分类名</span>
      <span style="width:34px"></span>
    </div>
    <form class="form sheet-body with-head" id="catForm">
      <div class="form-title">${esc(cat.name)}</div>
      <div class="form-sub">改名后，这个分类下的作品会自动跟着更新。</div>
      <div class="field"><label>新的分类名</label><input class="input" id="catName" maxlength="16" value="${esc(cat.name)}"></div>
      <div class="form-actions">
        <button type="button" class="btn btn-block" data-act="close">取消</button>
        <button type="submit" class="btn btn-primary btn-block">保存</button>
      </div>
    </form>`);
  const input = $('#catName', sh);
  setTimeout(() => {
    input.focus();
    input.select();
  }, 320);
  $('#catForm', sh).addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return toast('分类名不能为空');
    try {
      await api('/api/categories/rename', { method: 'POST', body: { id: cat.id, name } });
      closeSheet();
      await loadAll();
      render();
      toast('分类名已更新');
    } catch (err) {
      toast(err.message);
    }
  });
}

/* ---------------------------------------------------------- 行为 */
async function moveWork(id, dir) {
  const list = S.works.slice();
  const i = list.findIndex((w) => w.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  S.works = list;
  render();
  try {
    await api('/api/works/order', { method: 'POST', body: { ids: list.map((w) => w.id) } });
  } catch (e) {
    toast(e.message);
  }
}

async function moveCat(id, dir) {
  const list = S.categories.slice();
  const i = list.findIndex((c) => c.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  S.categories = list;
  render();
  try {
    await api('/api/categories/order', { method: 'POST', body: { ids: list.map((c) => c.id) } });
  } catch (e) {
    toast(e.message);
  }
}

async function deleteWork(id) {
  const w = S.works.find((x) => x.id === id);
  const yes = await confirmSheet({
    title: '删除这件作品？',
    text: `「${w ? w.title : ''}」的图片和介绍都会被移除，无法恢复。如果只是暂时不想展示，可以在编辑里选择「暂时隐藏」。`,
    ok: '删除',
  });
  if (!yes) return;
  try {
    await api('/api/works/delete', { method: 'POST', body: { id } });
    await loadAll();
    render();
    toast('已删除');
  } catch (e) {
    toast(e.message);
  }
}

async function deleteCat(cat) {
  const n = S.works.filter((w) => workCategoryIds(w).includes(cat.id)).length;
  const yes = await confirmSheet({
    title: `删除分类「${cat.name}」？`,
    text: n ? `这个分类下有 ${n} 件作品，删除后它们会从这个分类移出，仍保留在其他分类里；只在这个分类的作品会变成「未分类」，作品本身不会丢。` : '这个分类下还没有作品。',
    ok: '删除分类',
  });
  if (!yes) return;
  try {
    await api('/api/categories/delete', { method: 'POST', body: { id: cat.id } });
    await loadAll();
    render();
    toast('分类已删除');
  } catch (e) {
    toast(e.message);
  }
}

async function logout() {
  try {
    await api('/api/logout', { method: 'POST', body: {} });
  } catch (e) {
    /* ignore */
  }
  S.token = '';
  localStorage.removeItem(TOKEN_KEY);
  S.admin = false;
  S.requests = [];
  S.view = 'customer';
  S.tab = 'mine';
  try {
    await loadAll();
  } catch (e) {
    /* ignore */
  }
  render();
  toast('已退出管理');
}

function openHelp() {
  openSheet(`
    <div class="sheet-head">
      <button type="button" data-act="close" aria-label="关闭">${I.close}</button>
      <span class="title">使用说明</span>
      <span style="width:34px"></span>
    </div>
    <div class="form sheet-body with-head">
      <div class="form-title">怎么用</div>
      <div class="form-sub">给店主的三步，也给顾客的一句话。</div>

      <div class="panel" style="margin-top:16px;padding:14px 16px;font-size:12.5px;line-height:1.9;color:#6b5a51">
        <p style="margin:0 0 10px"><b style="font-family:var(--serif)">店主</b></p>
        <p style="margin:0 0 8px">${STATIC ? '① 这是线上展示版，作品由店主在店里电脑上更新。' : '① 在「我的 → 店主管理」输入管理口令（初始是 8888）进入后台。'}</p>
        <p style="margin:0 0 8px">② 「作品」里上传图片、写名字与介绍；「分类」里新建或改名（例如：花束、婚礼）。</p>
        <p style="margin:0 0 8px">③ 把网址发给顾客，或在微信里分享。顾客挑好的作品会出现在「顾客清单」。</p>
        <p style="margin:12px 0 10px"><b style="font-family:var(--serif)">顾客</b></p>
        <p style="margin:0 0 8px">按分类看作品，或用搜索框搜「玫瑰」「粉色」「婚礼」这类关键词，也可以点「筛选」按颜色、花材、场合组合找 → 点开看大图 → 加入心愿单 → 填写联系方式发送给店主。右上角的音符按钮可以开关背景音乐。</p>
        <p style="margin:10px 0 0;color:#a3908a">域名、手机访问和微信分享的问题，可以问帮你搭这套东西的人。</p>
      </div>
      <div class="form-actions"><button type="button" class="btn btn-primary btn-block" data-act="close">知道了</button></div>
    </div>`);
}

function enterAdmin() {
  if (!S.admin) {
    openLogin();
    return;
  }
  S.view = 'admin';
  S.adminTab = 'works';
  render();
  window.scrollTo(0, 0);
}

/* ---------------------------------------------------------- 图片兜底 */
const IMG_FALLBACK = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 400'><rect width='300' height='400' fill='#eae4da'/><text x='150' y='215' font-size='44' text-anchor='middle' fill='#b3a99c'>❀</text></svg>");
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!img || img.tagName !== 'IMG' || img.dataset.fallback) return;
  img.dataset.fallback = '1';
  img.classList.add('is-loaded');
  img.src = IMG_FALLBACK;
}, true);
document.addEventListener('load', (e) => {
  const img = e.target;
  if (img && img.tagName === 'IMG') img.classList.add('is-loaded');
}, true);

/* ---------------------------------------------------------- 全局事件 */
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const act = el.dataset.act;
  try {
    switch (act) {
      case 'close':
        closeSheet();
        break;
      case 'tab':
        closeSheet();
        S.view = 'customer';
        S.tab = el.dataset.tab;
        render();
        window.scrollTo(0, 0);
        break;
      case 'tab-wish':
        closeSheet();
        S.view = 'customer';
        S.tab = 'wish';
        render();
        window.scrollTo(0, 0);
        break;
      case 'open-filter':
        openFilter();
        break;
      case 'clear-search':
        S.q = '';
        S.facets.clear();
        render();
        window.scrollTo(0, 0);
        break;
      case 'facet':
        if (S.facets.has(el.dataset.id)) S.facets.delete(el.dataset.id);
        else S.facets.add(el.dataset.id);
        render();
        refreshFacetUI();
        break;
      case 'reset-facets':
        S.facets.clear();
        render();
        refreshFacetUI();
        break;
      case 'apply-facets':
        closeSheet();
        break;
      case 'remove-facet':
        S.facets.delete(el.dataset.id);
        render();
        break;
      case 'search-tag':
        S.q = el.dataset.tag || '';
        closeSheet();
        render();
        window.scrollTo(0, 0);
        break;
      case 'cat':
        S.cat = el.dataset.id;
        render();
        break;
      case 'work':
        openDetail(el.dataset.id);
        break;
      case 'wish':
        toggleWish(el.dataset.id);
        break;
      case 'unwish':
        toggleWish(el.dataset.id);
        break;
      case 'music':
        toggleMusic();
        break;
      case 'story-pick': {
        const k = el.dataset.k;
        const v = el.dataset.v;
        S.story[k] = S.story[k] === v ? '' : v;
        saveStory();
        document.querySelectorAll('[data-act="story-pick"][data-k="' + k + '"]').forEach((b) => {
          b.classList.toggle('on', b.dataset.v === S.story[k]);
        });
        if (k === 'budget') {
          const input = document.getElementById('storyBudget');
          if (input) input.value = '';
        }
        const box = document.getElementById('storySummary');
        if (box) box.querySelector('.ss-text').textContent = storySummaryText();
        break;
      }
      case 'story-share':
        await shareStory();
        break;
      case 'story-reset':
        S.story = { to: '', style: '', size: '', budget: '' };
        saveStory();
        render();
        break;
      case 'toggle-music-auto':
        S.shop.musicAuto = !S.shop.musicAuto;
        el.classList.toggle('on', S.shop.musicAuto);
        el.setAttribute('aria-pressed', String(S.shop.musicAuto));
        break;
      case 'share':
        shareApp();
        break;
      case 'tel':
        if (S.shop.phone) location.href = 'tel:' + S.shop.phone;
        else toast('还没有填写电话，店主可在「店铺设置」补充');
        break;
      case 'wechat':
        if (S.shop.wechat) copyText(S.shop.wechat);
        else toast('还没有填写微信号');
        break;
      case 'request':
        openRequest();
        break;
      case 'help':
        openHelp();
        break;
      case 'admin':
        enterAdmin();
        break;
      case 'preview':
        S.view = 'customer';
        S.tab = 'home';
        render();
        window.scrollTo(0, 0);
        break;
      case 'logout':
        await logout();
        break;
      case 'admin-tab':
        S.adminTab = el.dataset.tab;
        S.selected.clear();
        render();
        break;
      case 'new-work':
        openEditor(null);
        break;
      case 'edit-work':
        openEditor(S.works.find((w) => w.id === el.dataset.id));
        break;
      case 'admin-sort':
        S.adminSort = el.dataset.sort === 'manual' ? 'manual' : 'recent';
        localStorage.setItem('fshop.adminSort', S.adminSort);
        render();
        break;
      case 'del-work':
        await deleteWork(el.dataset.id);
        break;
      case 'move-work':
        await moveWork(el.dataset.id, Number(el.dataset.dir));
        break;
      case 'rename-cat': {
        const cat = S.categories.find((c) => c.id === el.dataset.id);
        if (cat) openCatEdit(cat);
        break;
      }
      case 'del-cat': {
        const cat = S.categories.find((c) => c.id === el.dataset.id);
        if (cat) await deleteCat(cat);
        break;
      }
      case 'move-cat':
        await moveCat(el.dataset.id, Number(el.dataset.dir));
        break;
      case 'req-open':
        openRequestDetail(el.dataset.id);
        break;
      case 'req-all':
        openRequestsAll();
        break;
      case 'req-status':
        await api('/api/requests/status', { method: 'POST', body: { id: el.dataset.id, status: el.dataset.status } });
        await loadAll();
        render();
        toast(el.dataset.status === 'done' ? '已标记为已处理' : '已标记为待处理');
        break;
      case 'del-req': {
        const yes = await confirmSheet({ title: '删除这条顾客清单？', text: '删除后无法恢复。', ok: '删除' });
        if (!yes) return;
        await api('/api/requests/delete', { method: 'POST', body: { id: el.dataset.id } });
        await loadAll();
        render();
        toast('已删除');
        break;
      }
      case 'copy-contact':
        copyText(el.dataset.text || '');
        break;
      case 'export':
        location.href = '/api/export?token=' + encodeURIComponent(S.token);
        break;
      case 'import':
        $('#importFile') && $('#importFile').click();
        break;
      case 'publish':
        await publishSite(el);
        break;
      case 'bulk-hide':
        await bulkAction('hide');
        break;
      case 'bulk-show':
        await bulkAction('show');
        break;
      case 'bulk-del':
        await bulkAction('delete');
        break;
      default:
        break;
    }
  } catch (err) {
    toast(err.message || '出错了');
  }
});

let searchTimer = null;
document.addEventListener('change', (e) => {
  if (e.target && e.target.id === 'bulkAll') {
    const list = S.works.filter(adminWorkMatches);
    if (e.target.checked) list.forEach((w) => S.selected.add(w.id));
    else S.selected.clear();
    document.querySelectorAll('[data-select]').forEach((cb) => {
      cb.checked = S.selected.has(cb.dataset.select);
    });
    updateBulkBar();
    return;
  }
  const cb = e.target && e.target.closest && e.target.closest('[data-select]');
  if (cb) {
    if (cb.checked) S.selected.add(cb.dataset.select);
    else S.selected.delete(cb.dataset.select);
    updateBulkBar();
  }
});

document.addEventListener('input', (e) => {
  if (e.target && e.target.id === 'searchInput') {
    S.q = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(refreshList, 120);
  } else if (e.target && e.target.id === 'storyBudget') {
    S.story.budget = e.target.value.replace(/[^\d]/g, '').slice(0, 8);
    saveStory();
    document.querySelectorAll('[data-act="story-pick"][data-k="budget"]').forEach((b) => b.classList.remove('on'));
    const box = document.getElementById('storySummary');
    if (box) box.querySelector('.ss-text').textContent = storySummaryText();
  } else if (e.target && e.target.id === 'adminSearch') {
    S.adminQ = e.target.value;
    const box = document.querySelector('#adminList');
    if (box) box.innerHTML = adminRowsHTML();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeSheet();
});

/* 分类新建 / 设置保存（这些表单在后台页面里，重新渲染后重新绑定） */
document.addEventListener('submit', async (e) => {
  const form = e.target;
  try {
    if (form.id === 'catAddForm') {
      e.preventDefault();
      const input = $('#newCatName', form);
      const name = input.value.trim();
      if (!name) return toast('先写下分类名');
      await api('/api/categories', { method: 'POST', body: { name } });
      await loadAll();
      render();
      toast('分类已添加');
      return;
    }
    if (form.id === 'shopForm') {
      e.preventDefault();
      const body = {
        name: $('#sName', form).value.trim(),
        slogan: $('#sSlogan', form).value.trim(),
        intro: $('#sIntro', form).value.trim(),
        phone: $('#sPhone', form).value.trim(),
        wechat: $('#sWechat', form).value.trim(),
        musicTrack: $('#sMusic', form).value,
        musicAuto: !!S.shop.musicAuto,
        budgetOptions: $('#sBudget', form) ? $('#sBudget', form).value : '',
      };
      if (!body.name) return toast('店名不能为空');
      await api('/api/shop', { method: 'POST', body });
      await loadAll();
      render();
      toast('店铺信息已保存');
      return;
    }
    if (form.id === 'passForm') {
      e.preventDefault();
      const passcode = $('#pNew', form).value.trim();
      if (passcode.length < 4) return toast('口令至少 4 位');
      await api('/api/shop', { method: 'POST', body: { passcode } });
      toast('口令已修改，请记牢');
      form.reset();
      return;
    }
  } catch (err) {
    toast(err.message);
  }
});

document.addEventListener('change', async (e) => {
  if (e.target.id !== 'importFile') return;
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const yes = await confirmSheet({
      title: '用备份覆盖现在的数据？',
      text: '现有的作品、分类和顾客清单会被备份文件替换。建议先导出一次当前的备份。',
      ok: '覆盖',
    });
    if (!yes) return;
    await api('/api/import', { method: 'POST', body: data });
    await loadAll();
    render();
    toast('备份已导入');
  } catch (err) {
    toast(err.message || '备份文件读不出来');
  }
});

/* ---------------------------------------------------------- 启动 */
(async function boot() {
  try {
    await loadAll();
    render();
    musicBoot();
    const deepWork = new URLSearchParams(location.search).get('work');
    if (deepWork && S.works.some((w) => w.id === deepWork)) openDetail(deepWork);
  } catch (e) {
    $('#app').innerHTML = `<div class="empty" style="padding-top:34vh">
      <h3>花店暂时没开门</h3>
      <p>${esc(e.message)}</p>
      <button class="btn btn-primary" style="margin-top:18px" type="button" onclick="location.reload()">重新加载</button>
    </div>`;
  }
})();
