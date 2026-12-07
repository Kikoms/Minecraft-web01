/* =========================================================
 *  桃花仙境 — 官方網站腳本
 *  ─ 一般只需要修改下方 CONFIG ─
 * ========================================================= */
(() => {
  'use strict';

  const CONFIG = {
    serverName: '桃花仙境',
    serverNameEn: 'PEACH BLOSSOM REALM',
    // ↓↓↓ 改成你的伺服器 IP 或網域；非預設埠號請加上「:埠號」，例如 mc.example.tw:25570
    serverAddress: 'play.example.com',
    edition: 'java',                         // 'java' 或 'bedrock'
    version: 'Java 版 1.20.4 – 1.21.x',
    email: 'maplemoney30678@gmail.com',      // 客服信箱
    pointRate: 1,                            // 贊助比例：NT$1 = 1 點
    downloadUrl: 'https://www.minecraft.net/zh-hant/download',
    refreshSeconds: 60,                      // 線上人數自動更新間隔（秒）
    // 世界妖王時程（台灣時間）。days：0=週日、1=週一 … 6=週六
    bosses: [
      { name: '九尾妖狐', zone: '落英林', time: '20:00', days: [0, 1, 2, 3, 4, 5, 6] },
      { name: '蛟龍「滄溟」', zone: '雲夢澤', time: '22:00', days: [0, 1, 2, 3, 4, 5, 6] },
      { name: '熔岩巨獸「赤焱」', zone: '赤焰谷', time: '15:00', days: [0, 6] },
    ],
  };

  const PLACEHOLDER_ADDRESS = 'play.example.com';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = n => Number(n).toLocaleString('zh-TW');
  const toPoints = amount => Math.floor(amount * CONFIG.pointRate);

  /* ---------------- 像素圖示 ---------------- */
  const PAL = {
    k: '#14100c', w: '#f4f7fb', s: '#c9d3df', S: '#8a97a8',
    g: '#f6c544', G: '#b8860b', y: '#ffe08a', o: '#ff9a5a',
    b: '#9a6532', B: '#5e3b1c', r: '#ef5b5b', R: '#a8323a',
    c: '#4be3d8', C: '#1f9a91', p: '#c3a8ff', P: '#7a5bd6',
    e: '#7ed348', E: '#3f7d1f', n: '#4f9dff', N: '#2a5ca8',
    m: '#ff9fbd', M: '#d9587f',
  };
  const ICONS = {
    sword: ['........ss', '.......sws', '......sws.', '.....sws..', '..g.sws...', '...gws....', '...bg.....', '..b..g....', '.b........', 'G.........'],
    staff: ['......pp.y', '.....pwcp.', '.....pccp.', '......pp..', '.....b....', '....b.....', '...b......', '..b.......', '.b........', 'b.........'],
    bow: ['..bb......', '..w.b.....', '..w..b....', '..w...b...', 'r.w...b.S.', 'rrssssbsSS', 'r.w...b.S.', '..w..b....', '..w.b.....', '..bb......'],
    dagger: ['..........', '........w.', '.......ws.', '......ws..', '..p..ws...', '...pws....', '...Pp.....', '..P..p....', '.r........', '..........'],
    heart: ['.RR...RR.', 'RrrR.RrrR', 'RwrrRrrrR', 'RrrrrrrrR', 'RrrrrrrrR', '.RrrrrrR.', '..RrrrR..', '...RrR...', '....R....'],
    rune: ['...pppp...', '.pp....pp.', '.p..cc..p.', 'p..c..c..p', 'p.c.ww.c.p', 'p.c.ww.c.p', 'p..c..c..p', '.p..cc..p.', '.pp....pp.', '...pppp...'],
    shield: ['.gggggggg.', '.gnnnnnng.', '.gnnggnng.', '.gnggggng.', '.gnnggnng.', '.gnnggnng.', '..gnnnng..', '..gnnnng..', '...gnng...', '....gg....'],
    star: ['....gg....', '....gg....', '...gyyg...', 'gggyyyyggg', '.gyyyyyyg.', '..gyyyyg..', '..gyyyyg..', '.gyyggyyg.', '.gyg..gyg.', '.gg....gg.'],
    scroll: ['.BBBBBBBB.', 'BbbbbbbbbB', '.yyyyyyyy.', '.yBBBByyy.', '.yyyyyyyy.', '.yBBBBBBy.', '.yyyyyyyy.', '.yBBByyyy.', 'BbbbbbbbbB', '.BBBBBBBB.'],
    gate: ['ss..ss..ss', 'ssssssssss', 'sSssssssSs', 'ssssPPssss', 'sssPppPsss', 'ssSPppPSss', 'sssPppPsss', 'sSsPppPsSs', 'sssPppPsss', 'SSSPppPSSS'],
    skull: ['..wwwwww..', '.wwwwwwww.', 'wwwwwwwwww', 'wRRwwwwRRw', 'wRRwwwwRRw', 'wwwwSSwwww', '.wwwwwwww.', '..wSwwSw..', '..wwwwww..'],
    flag: ['g.........', 'bmmmmmmm..', 'bmmgmmmmm.', 'bmgggmmmm.', 'bmmgmmmmm.', 'bmmmmmmm..', 'b.........', 'b.........', 'b.........', 'BB........'],
    potion: ['....bb....', '...ssss...', '....ss....', '...s..s...', '..s....s..', '.smmmmmms.', '.swmmmmms.', '.smmmmMms.', '..smmMms..', '...ssss...'],
    anvil: ['..o...y...', '.y..o.....', 'ssssssss..', 'SSSSSSSSSs', '.SSSSSSSS.', '...SSSS...', '..SSSSSS..', '.SSSSSSSS.'],
    paw: ['..mm..mm..', '..mm..mm..', 'mm......mm', 'mm......mm', '..........', '...mmmm...', '..mmmmmm..', '.mmmmmmmm.', '.mmmmmmmm.', '..mm..mm..'],
    coin: ['..GGGGGG..', '.GyyggggG.', 'GyyggggggG', 'GygGGGGggG', 'GyggGGgggG', 'GyggGGgggG', 'GygGGGGggG', 'GggggggggG', '.GggggggG.', '..GGGGGG..'],
    trophy: ['..gggggg..', 'gggyyyyggg', 'g.gyyyyg.g', 'g.gyyyyg.g', '.ggyyyygg.', '...gyyg...', '....gg....', '....gg....', '...GGGG...', '..GGGGGG..'],
    gift: ['..rr..rr..', '...rrrr...', 'mmmmrrmmmm', 'mmmmrrmmmm', 'MMMMrrMMMM', '.mmmrrmmm.', '.mmmrrmmm.', '.mmmrrmmm.', '.mmmrrmmm.', '.MMMrrMMM.'],
    crown: ['y...y...y', 'gg.ggg.gg', 'ggggggggg', 'gcggrggcg', 'ggggggggg', 'GGGGGGGGG'],
    shirt: ['.mmm..mmm.', 'mmmmggmmmm', 'mmmmmmmmmm', 'MMmmmmmmMM', '..mmmmmm..', '..mmmmmm..', '..mmmmmm..', '..MMMMMM..'],
    mail: ['wwwwwwwwww', 'wMwwwwwwMw', 'wwMwwwwMww', 'wwwMwwMwww', 'wwwwMMwwww', 'wwwwwwwwww', 'wwwwwwwwww', 'SSSSSSSSSS'],
    download: ['...eeee...', '...eeee...', '...eeee...', 'eeeeeeeeee', '.eeeeeeee.', '..eeeeee..', '...eeee...', '....ee....', '..........', 'EEEEEEEEEE'],
  };

  // 地面方塊貼圖（草地＋桃花瓣）
  const TILE_PAL = { a: '#7ed348', A: '#5aa62a', h: '#9be86a', m: '#ffb3c8', d: '#8b5a2b', D: '#6e4520', l: '#a87142', x: '#4f311a' };
  const GROUND_TILE = [
    'aAahaaAamaAaahaA',
    'AaaaAaaahaAaamAa',
    'aaAamaAaaaaAaaaa',
    'AaAdAaAAdAaAAdaA',
    'dAddddAdddAddddd',
    'ddDddldddDddlddd',
    'dlddddDddddxdddD',
    'ddddDdddlddddDdd',
    'dDdxdddddDdddldd',
    'ddddddlddddddddx',
    'dldDddddDdxddddd',
    'ddddxddldddddDdd',
    'DddddddddlddxDdd',
    'ddlddDdddddDdddl',
    'dddddddxdddddddd',
    'DddDddddldddDddd',
  ];

  function pixelSVG(rows, palette = PAL) {
    const h = rows.length;
    const w = Math.max(...rows.map(r => r.length));
    let rects = '';
    rows.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        if (!palette[ch]) { x++; continue; }
        let run = 1;
        while (row[x + run] === ch) run++;
        rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${palette[ch]}"/>`;
        x += run;
      }
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${rects}</svg>`;
  }

  function renderIcons() {
    $$('[data-icon]').forEach(el => {
      const rows = ICONS[el.dataset.icon];
      if (rows) el.innerHTML = pixelSVG(rows);
    });
  }

  /* ---------------- 套用設定 ---------------- */
  function applyConfig() {
    $$('[data-cfg]').forEach(el => {
      const v = CONFIG[el.dataset.cfg];
      if (v !== undefined && v !== null && typeof v !== 'object') el.textContent = String(v);
    });
    $$('[data-cfg-href]').forEach(el => {
      const v = CONFIG[el.dataset.cfgHref];
      if (v) el.href = v;
    });
    $$('[data-year]').forEach(el => { el.textContent = String(new Date().getFullYear()); });
    document.title = `${CONFIG.serverName}｜Minecraft 仙俠 RPG 伺服器官方網站`;
  }

  /* ---------------- 信件 ---------------- */
  let currentAmount = 500;
  const SPONSOR_SUBJECT = '【贊助申請】遊戲 ID：';
  const SUPPORT_SUBJECT = '【客服】問題類型：';
  const SUPPORT_BODY = [
    '遊戲 ID：',
    '問題類型：（贊助點數／帳號／道具／BUG／檢舉／其他）',
    '發生時間：',
    '詳細描述：',
    '',
    '（如有截圖請附加於信件）',
  ].join('\r\n');

  const sponsorBody = amount => [
    '遊戲 ID：',
    `贊助金額：NT$ ${fmt(amount)}（${fmt(toPoints(amount))} 點）`,
    '預計付款方式：（例：ATM 轉帳、超商代碼）',
    '其他備註：',
  ].join('\r\n');

  function mailto(subject, body) {
    const q = [];
    if (subject) q.push('subject=' + encodeURIComponent(subject));
    if (body) q.push('body=' + encodeURIComponent(body));
    return `mailto:${CONFIG.email}${q.length ? '?' + q.join('&') : ''}`;
  }

  function updateMailtos() {
    $$('[data-mailto]').forEach(el => {
      const kind = el.dataset.mailto;
      if (kind === 'sponsor') el.href = mailto(SPONSOR_SUBJECT, sponsorBody(currentAmount));
      else if (kind === 'support') el.href = mailto(SUPPORT_SUBJECT, SUPPORT_BODY);
      else el.href = mailto();
    });
  }

  /* ---------------- 贊助試算 ---------------- */
  function setupCalc() {
    const input = $('#calcAmount');
    if (!input) { updateMailtos(); return; }
    const out = $('[data-calc="points"]');
    const tpl = $('#mailTemplate');
    const update = () => {
      let v = Math.floor(Number(input.value));
      if (!Number.isFinite(v) || v < 0) v = 0;
      if (v > 1000000) v = 1000000;
      currentAmount = v;
      if (out) out.textContent = fmt(toPoints(v));
      $$('[data-amount]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.amount) === v)));
      if (tpl) tpl.textContent = `主旨：${SPONSOR_SUBJECT}（填寫你的 ID）\n\n${sponsorBody(v).replace(/\r\n/g, '\n')}`;
      updateMailtos();
    };
    input.addEventListener('input', update);
    $$('[data-amount]').forEach(b => b.addEventListener('click', () => { input.value = b.dataset.amount; update(); }));
    update();
  }

  /* ---------------- 複製 & 提示 ---------------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  }

  function setupCopy() {
    document.addEventListener('click', async e => {
      const btn = e.target.closest('[data-copy]');
      if (!btn) return;
      const kind = btn.dataset.copy;
      const text = kind === 'ip' ? CONFIG.serverAddress
        : kind === 'email' ? CONFIG.email
        : kind === 'template' ? ($('#mailTemplate')?.textContent || '')
        : '';
      if (!text) return;
      const ok = await copyText(text);
      const done = { ip: `已複製伺服器 IP：${text}`, email: '已複製客服信箱', template: '已複製來信範本' }[kind];
      toast(ok ? done : '複製失敗，請手動選取文字');
    });
  }

  /* ---------------- 導覽列 ---------------- */
  function setupNav() {
    const toggle = $('.nav-toggle');
    const links = $('#navLinks');
    if (toggle && links) {
      const set = open => {
        links.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? '關閉選單' : '開啟選單');
      };
      toggle.addEventListener('click', () => set(!links.classList.contains('open')));
      links.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
    }

    const map = new Map();
    $$('.nav-links a[href^="#"]').forEach(a => {
      const sec = $(a.getAttribute('href'));
      if (sec) map.set(sec, a);
    });
    if ('IntersectionObserver' in window && map.size) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(en => {
          if (!en.isIntersecting) return;
          map.forEach(a => a.classList.remove('active'));
          map.get(en.target)?.classList.add('active');
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      map.forEach((_, sec) => io.observe(sec));
    }

    const header = $('.site-header');
    const onScroll = () => header?.classList.toggle('scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------------- 職業分頁 ---------------- */
  function setupTabs() {
    const list = $('.class-tabs');
    if (!list) return;
    const tabs = $$('[role="tab"]', list);
    const select = (tab, focus) => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', e => {
        let j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
        if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        if (e.key === 'Home') j = 0;
        if (e.key === 'End') j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); select(tabs[j], true); }
      });
    });
    select(tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0]);
  }

  /* ---------------- 伺服器即時狀態（真實人數） ---------------- */
  async function fetchJSON(url, ms = 8000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function queryServer(address, edition) {
    const addr = address.replace(/[^\w.\-:[\]]/g, '');
    const ed = edition === 'bedrock' ? 'bedrock' : 'java';
    try {
      // 主要來源：mcstatus.io
      const d = await fetchJSON(`https://api.mcstatus.io/v2/status/${ed}/${addr}`);
      return {
        online: !!d.online,
        players: d.players?.online ?? 0,
        max: d.players?.max ?? 0,
        version: d.version?.name_clean || d.version?.name || '',
      };
    } catch {
      // 備援來源：mcsrvstat.us
      const base = ed === 'bedrock' ? 'https://api.mcsrvstat.us/bedrock/3/' : 'https://api.mcsrvstat.us/3/';
      const d = await fetchJSON(base + addr);
      return {
        online: !!d.online,
        players: d.players?.online ?? 0,
        max: d.players?.max ?? 0,
        version: typeof d.version === 'string' ? d.version : '',
      };
    }
  }

  function setupStatus() {
    const els = name => $$(`[data-status="${name}"]`);
    const setText = (name, v) => els(name).forEach(e => { e.textContent = v; });
    let shown = 0;
    let timer = null;
    let lastManual = 0;

    const animateCount = to => {
      const from = shown;
      shown = to;
      if (reduceMotion || from === to) { setText('online', fmt(to)); return; }
      const start = performance.now();
      const dur = 900;
      const step = now => {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        setText('online', fmt(Math.round(from + (to - from) * eased)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    const render = (state, d) => {
      document.documentElement.dataset.server = state;
      setText('badge', { loading: '查詢中', online: '運行中', offline: '離線／維護', error: '暫時無法取得', unset: '未設定' }[state]);
      if (state === 'online') {
        animateCount(d.players);
        setText('max', fmt(d.max));
        setText('mini', `${fmt(d.players)} 人在線`);
        setText('version', d.version || CONFIG.version);
        els('bar').forEach(b => { b.style.width = (d.max ? Math.min(100, (d.players / d.max) * 100) : 0) + '%'; });
      } else {
        shown = 0;
        setText('online', '--');
        setText('max', '--');
        setText('version', CONFIG.version);
        els('bar').forEach(b => { b.style.width = '0%'; });
        setText('mini', { loading: '查詢中…', offline: '伺服器離線', error: '狀態未知', unset: '未設定 IP' }[state]);
      }
      if (state !== 'loading') {
        setText('time', new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false }));
      }
      const hint = $('[data-status="hint"]');
      if (hint) {
        const msg = {
          unset: '尚未設定伺服器位址：請到 js/main.js 將 CONFIG.serverAddress 改成你的伺服器 IP。',
          offline: '伺服器目前離線或維護中，請稍後再試。',
          error: '暫時無法連線到狀態查詢服務，稍後會自動重試。',
        }[state];
        hint.hidden = !msg;
        hint.textContent = msg || '';
      }
    };

    const isUnset = () => {
      const a = (CONFIG.serverAddress || '').trim();
      return !a || a === PLACEHOLDER_ADDRESS;
    };

    const refresh = async () => {
      if (isUnset()) { render('unset'); return; }
      try {
        const d = await queryServer(CONFIG.serverAddress.trim(), CONFIG.edition);
        render(d.online ? 'online' : 'offline', d);
      } catch {
        render('error');
      }
    };

    const stop = () => { if (timer) clearInterval(timer); timer = null; };
    const start = () => {
      stop();
      if (!isUnset()) timer = setInterval(refresh, Math.max(30, CONFIG.refreshSeconds) * 1000);
    };

    render('loading');
    refresh();
    start();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else { refresh(); start(); }
    });
    $$('[data-action="refresh"]').forEach(btn => btn.addEventListener('click', () => {
      if (Date.now() - lastManual < 10000) { toast('更新太頻繁，請稍候再試'); return; }
      lastManual = Date.now();
      refresh();
      toast('已重新查詢伺服器狀態');
    }));
  }

  /* ---------------- 世界妖王倒數 ---------------- */
  function setupBoss() {
    const nameEl = $('[data-boss="name"]');
    if (!nameEl || !CONFIG.bosses.length) return;
    const zoneEl = $('[data-boss="zone"]');
    const cdEl = $('[data-boss="countdown"]');
    const TZ = 8 * 3600 * 1000; // 台灣時間 UTC+8
    const WEEK = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

    const findNext = () => {
      const now = Date.now();
      const tw = new Date(now + TZ);
      let best = null;
      for (let d = 0; d < 8 && !best; d++) {
        for (const b of CONFIG.bosses) {
          const [hh, mm] = b.time.split(':').map(Number);
          const wall = Date.UTC(tw.getUTCFullYear(), tw.getUTCMonth(), tw.getUTCDate() + d, hh, mm);
          const dow = new Date(wall).getUTCDay();
          if (!b.days.includes(dow)) continue;
          const ts = wall - TZ;
          if (ts > now && (!best || ts < best.ts)) best = { ...b, ts, d, dow };
        }
      }
      return best;
    };

    const pad = n => String(n).padStart(2, '0');
    let target = findNext();
    const tick = () => {
      if (!target || target.ts <= Date.now()) target = findNext();
      if (!target) return;
      const day = target.d === 0 ? '今天' : target.d === 1 ? '明天' : WEEK[target.dow];
      nameEl.textContent = target.name;
      if (zoneEl) zoneEl.textContent = `${target.zone}・${day} ${target.time}`;
      let s = Math.max(0, Math.floor((target.ts - Date.now()) / 1000));
      const h = Math.floor(s / 3600); s -= h * 3600;
      const m = Math.floor(s / 60); s -= m * 60;
      if (cdEl) cdEl.textContent = `${pad(h)}:${pad(m)}:${pad(s)}`;
    };
    tick();
    setInterval(tick, 1000);
  }

  /* ---------------- 捲動淡入 ---------------- */
  function setupReveal() {
    const items = $$('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion) {
      items.forEach(i => i.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px' });
    items.forEach(i => io.observe(i));
  }

  /* ---------------- 首屏像素風景 ---------------- */
  const seeded = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

  function blossomTree(cx, groundY, u, rnd) {
    const canopy = [3, 5, 7, 7, 7, 5];
    const trunk = 3;
    const top = groundY - (canopy.length + trunk) * u;
    const pink = rnd() > .5 ? '#e9739d' : '#f28bb0';
    let r = '';
    canopy.forEach((wc, i) => {
      const y = top + i * u;
      r += `<rect x="${cx - (wc * u) / 2}" y="${y}" width="${wc * u}" height="${u}" fill="${pink}"/>`;
      if (i < 3) r += `<rect x="${cx - (wc * u) / 2}" y="${y}" width="${Math.max(1, wc - 2) * u / 2}" height="${u}" fill="#ffb3cb"/>`;
    });
    r += `<rect x="${cx - u / 2}" y="${top + canopy.length * u}" width="${u}" height="${trunk * u}" fill="#2a1630"/>`;
    return r;
  }

  function drawRidge(svg, W, o) {
    if (!svg) return;
    const H = svg.getBoundingClientRect().height || 200;
    const rnd = seeded(o.seed);
    let out = '';
    let lastTree = -999;
    for (let x = 0; x < W + o.step; x += o.step) {
      let h = o.base;
      for (const [a, f, p] of o.waves) h += a * Math.sin(x * f + p);
      h = Math.max(o.step, Math.round(h / o.step) * o.step);
      const y = H - h;
      out += `<rect x="${x}" y="${y}" width="${o.step}" height="${h}" fill="${o.color}"/>`;
      if (o.cap) out += `<rect x="${x}" y="${y}" width="${o.step}" height="${o.step}" fill="${o.cap}"/>`;
      if (o.trees && x - lastTree > 44 && rnd() < o.trees) {
        lastTree = x;
        out += blossomTree(x + o.step / 2, y + 4, 4, rnd);
      }
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = out;
  }

  function setupHeroArt() {
    const hero = $('.hero');
    if (!hero) return;
    const ground = $('.hero-ground', hero);
    if (ground) {
      ground.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(pixelSVG(GROUND_TILE, TILE_PAL))}")`;
    }

    const draw = () => {
      const W = Math.ceil(hero.getBoundingClientRect().width);
      const stars = $('.hero-stars', hero);
      if (stars) {
        const H = Math.ceil(stars.getBoundingClientRect().height) || 400;
        const rnd = seeded(11);
        const n = Math.round((W * H) / 7000);
        let s = '';
        for (let i = 0; i < n; i++) {
          const x = Math.floor((rnd() * W) / 4) * 4;
          const y = Math.floor((rnd() * H) / 4) * 4;
          const size = rnd() > .86 ? 4 : 2;
          const op = (0.2 + rnd() * 0.8 * (1 - y / H)).toFixed(2);
          const tw = rnd() > .7 ? ` class="tw" style="animation-delay:-${(rnd() * 3).toFixed(2)}s"` : '';
          s += `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#fff" opacity="${op}"${tw}/>`;
        }
        stars.setAttribute('viewBox', `0 0 ${W} ${H}`);
        stars.innerHTML = s;
      }
      drawRidge($('.ridge-far', hero), W, { seed: 3, step: 8, base: 170, waves: [[52, .0049, 1.2], [24, .0157, .3], [10, .041, 2.2]], color: '#4a3470', cap: '#7a5a9e' });
      drawRidge($('.ridge-mid', hero), W, { seed: 5, step: 8, base: 104, waves: [[26, .0081, 2.6], [12, .0213, 1.1], [6, .057, .4]], color: '#2f2150', cap: '#3e2c63' });
      drawRidge($('.ridge-near', hero), W, { seed: 9, step: 8, base: 44, waves: [[12, .011, .7], [7, .029, 2.9]], color: '#1a1230', trees: .26 });
    };
    draw();

    let lastW = hero.getBoundingClientRect().width;
    let t;
    window.addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const w = hero.getBoundingClientRect().width;
        if (Math.abs(w - lastW) > 1) { lastW = w; draw(); }
      }, 150);
    });

    const petals = $('.petals', hero);
    if (petals && !reduceMotion) {
      const rnd = seeded(21);
      const colors = ['#ffb3cb', '#ff8fb1', '#ffd6e2', '#f7a1bf'];
      let html = '';
      for (let i = 0; i < 28; i++) {
        const size = 4 + Math.floor(rnd() * 3) * 2;
        html += `<span style="--x:${(rnd() * 100).toFixed(1)}%;--s:${size}px;--c:${colors[i % colors.length]};--d:${(10 + rnd() * 10).toFixed(1)}s;--dl:-${(rnd() * 20).toFixed(1)}s;--dx:${Math.round(40 + rnd() * 120)}px"></span>`;
      }
      petals.innerHTML = html;
    }
  }

  /* ---------------- 啟動 ---------------- */
  function init() {
    renderIcons();
    applyConfig();
    setupCalc();
    setupCopy();
    setupNav();
    setupTabs();
    setupStatus();
    setupBoss();
    setupHeroArt();
    setupReveal();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
