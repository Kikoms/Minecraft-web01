/* =========================================================
 *  桃花仙境 — 第一人稱地圖導覽
 *  以 three.js r128 繪製程式生成的方塊世界（示意地圖）。
 *  所有貼圖、場景與介面皆為原創像素風格。
 *
 *  網址參數：
 *    ?shot                         截圖模式（固定在觀景台視角、隱藏操作提示）
 *    ?view=x,y,z,yaw,pitch         指定視角（角度單位為度）
 * ========================================================= */
(() => {
  'use strict';

  const $ = s => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const SHOT = params.has('shot');
  if (SHOT) document.documentElement.classList.add('shot');

  const loadingEl = $('#loading');
  const fail = msg => {
    loadingEl.classList.add('error');
    loadingEl.querySelector('p').textContent = msg;
  };
  if (!window.THREE) { fail('無法載入 3D 引擎（three.js），請確認網路連線後重新整理。'); return; }
  const THREE = window.THREE;

  /* ================= 亂數與雜訊 ================= */
  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash2(x, z, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, z, s) {
    const xi = Math.floor(x), zi = Math.floor(z);
    const xf = x - xi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    const a = hash2(xi, zi, s), b = hash2(xi + 1, zi, s), c = hash2(xi, zi + 1, s), d = hash2(xi + 1, zi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z, s, oct = 4) {
    let sum = 0, amp = 1, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += vnoise(x * f, z * f, s + i * 31) * amp;
      norm += amp; amp *= 0.5; f *= 2;
    }
    return sum / norm;
  }

  /* ================= 世界資料 ================= */
  const SX = 192, SZ = 192, SY = 104, WATER = 24;
  const world = new Uint8Array(SX * SY * SZ);
  const I = (x, y, z) => x + SX * (z + SZ * y);
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < SX && y < SY && z < SZ;
  const get = (x, y, z) => (inside(x, y, z) ? world[I(x, y, z)] : 0);
  const set = (x, y, z, b) => { if (inside(x, y, z)) world[I(x, y, z)] = b; };
  const heights = new Int16Array(SX * SZ);
  const groundAt = (x, z) => {
    const gx = Math.max(0, Math.min(SX - 1, Math.floor(x)));
    const gz = Math.max(0, Math.min(SZ - 1, Math.floor(z)));
    return heights[gx + SX * gz];
  };

  const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, SAND = 4, WATER_B = 5, LOG = 6, BLOSSOM = 7, BLOSSOM2 = 8,
    RED = 9, ROOF = 10, GOLD = 11, PATH = 12, LANTERN = 13, MARBLE = 14, MOSS = 15, PLANK = 16, LEAF = 17, JADE = 18;
  const isLeaf = b => b === BLOSSOM || b === BLOSSOM2 || b === LEAF;

  /* 地標配置 */
  const LAKE = { x: 96, z: 82, rx: 36, rz: 27 };
  const ISLE = { x: 96, z: 80, r: 9 };
  const PLAZA = { x: 96, z: 128, top: 0 };
  const PAGODA = { x: 138, z: 74 };
  const FALLS = { x: 120, z: 56, r: 5 };
  const FLOAT1 = { x: 68, y: 66, z: 70, r: 10 };
  const FLOAT2 = { x: 138, y: 80, z: 40, r: 6 };
  const GATE_Z = 147;
  const pathX = z => (z <= 136 ? 96 : 96 + Math.sin((z - 136) / 9) * 4 * Math.min(1, (z - 136) / 10));
  const HOUSES = [
    { x: Math.round(pathX(157)) - 11, z: 157, w: 7, d: 7 },
    { x: Math.round(pathX(164)) + 11, z: 164, w: 7, d: 6 },
    { x: Math.round(pathX(177)) - 11, z: 177, w: 6, d: 6 },
    { x: Math.round(pathX(182)) + 12, z: 182, w: 8, d: 6 },
  ];
  const lakeDist = (x, z) => {
    const dx = (x - LAKE.x) / LAKE.rx, dz = (z - LAKE.z) / LAKE.rz;
    return Math.sqrt(dx * dx + dz * dz) + (fbm(x / 12, z / 12, 9, 2) - 0.5) * 0.22;
  };

  /* ================= 地形 ================= */
  function genTerrain() {
    for (let z = 0; z < SZ; z++) {
      for (let x = 0; x < SX; x++) {
        let h = 27 + (fbm(x / 46, z / 46, 1, 4) - 0.5) * 16;
        const cx = (x - 96) / 96, cz = (z - 92) / (z > 92 ? 120 : 96);
        const edge = Math.max(0, Math.hypot(cx, cz) - 0.6);
        h += edge * 90 * (0.5 + fbm(x / 22, z / 22, 7, 3));
        // 桃源村一帶整平（往南端再逐漸回升成山）
        if (z > 138) {
          const w = Math.exp(-Math.pow((x - 96) / 34, 2)) * Math.min(1, (z - 138) / 12) * Math.min(1, (192 - z) / 16);
          h = h * (1 - w) + (30 + (fbm(x / 20, z / 20, 5, 2) - 0.5) * 4) * w;
        }
        const dp = Math.hypot(x - PLAZA.x, z - PLAZA.z);
        h += 7 * Math.exp(-(dp * dp) / 260);
        const ld = lakeDist(x, z);
        if (ld < 1.2) {
          const t = Math.max(0, Math.min(1, (ld - 0.5) / 0.7));
          const bed = WATER - 7;
          h = bed + (h - bed) * (t * t * (3 - 2 * t));
        }
        const di = Math.hypot(x - ISLE.x, z - ISLE.z);
        if (di < ISLE.r) h = Math.max(h, WATER + 1 + (ISLE.r - di) * 0.35);
        else if (di < ISLE.r + 4) h = Math.max(h, WATER - (di - ISLE.r) * 1.2);
        heights[x + SX * z] = Math.max(4, Math.min(SY - 20, Math.round(h)));
      }
    }
    for (let z = 0; z < SZ; z++) {
      for (let x = 0; x < SX; x++) {
        const h = heights[x + SX * z];
        const ld = lakeDist(x, z);
        const beach = h <= WATER + 1 && ld < 1.3;
        const rocky = h > 58 + vnoise(x / 6, z / 6, 12) * 10;
        for (let y = 0; y <= h; y++) {
          let b;
          if (y === h) {
            if (h < WATER) b = vnoise(x / 4, z / 4, 13) > 0.55 ? DIRT : SAND;
            else if (beach) b = SAND;
            else if (rocky) b = hash2(x, z, 3) < 0.3 ? MOSS : STONE;
            else b = GRASS;
          } else if (y > h - 4) {
            b = beach || h < WATER ? SAND : rocky ? STONE : DIRT;
          } else {
            b = STONE;
          }
          world[I(x, y, z)] = b;
        }
        if (h < WATER && ld < 1.35) for (let y = h + 1; y <= WATER; y++) world[I(x, y, z)] = WATER_B;
      }
    }
  }

  /* ================= 建築與植物 ================= */
  function blob(cx, cy, cz, r, ry, kind, rnd) {
    const R = Math.ceil(r), RY = Math.ceil(ry);
    for (let dy = -RY; dy <= RY; dy++) {
      for (let dz = -R; dz <= R; dz++) {
        for (let dx = -R; dx <= R; dx++) {
          const d = (dx * dx + dz * dz) / (r * r) + (dy * dy) / (ry * ry);
          if (d > 1) continue;
          if (d > 0.62 && rnd() < 0.38) continue;
          const x = cx + dx, y = cy + dy, z = cz + dz;
          if (get(x, y, z) !== AIR) continue;
          let b;
          if (kind === 'green') b = LEAF;
          else if (kind === 'divine') b = dy > 0 && rnd() < 0.5 ? BLOSSOM2 : rnd() < 0.78 ? BLOSSOM : BLOSSOM2;
          else b = rnd() < 0.68 ? BLOSSOM : BLOSSOM2;
          set(x, y, z, b);
        }
      }
    }
  }

  function tree(x, g, z, kind, rnd, scale = 1) {
    const th = Math.round((3 + Math.floor(rnd() * 3)) * scale);
    for (let y = 1; y <= th + 1; y++) if (get(x, g + y, z) !== AIR) return false;
    for (let y = 1; y <= th; y++) set(x, g + y, z, LOG);
    if (rnd() < 0.6) set(x + (rnd() < 0.5 ? 1 : -1), g + th - 1, z, LOG);
    const r = (2 + (rnd() < 0.45 ? 1 : 0)) * scale;
    blob(x, g + th + 1, z, r + 0.4, r * 0.72 + 0.4, kind, rnd);
    return true;
  }

  function genPath() {
    for (let z = 111; z <= 190; z++) {
      const px = Math.round(pathX(z));
      for (let dx = -1; dx <= 1; dx++) {
        const x = px + dx;
        const h = groundAt(x, z);
        if (get(x, h, z) !== WATER_B) set(x, h, z, PATH);
      }
    }
  }

  function genPlaza() {
    const cx = PLAZA.x, cz = PLAZA.z;
    let top = 0;
    for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) top = Math.max(top, groundAt(cx + dx, cz + dz));
    top += 1;
    PLAZA.top = top;
    for (let dz = -5; dz <= 5; dz++) {
      for (let dx = -5; dx <= 5; dx++) {
        if (Math.abs(dx) === 5 && Math.abs(dz) === 5) continue;
        const x = cx + dx, z = cz + dz;
        for (let y = groundAt(x, z) + 1; y <= top; y++) set(x, y, z, MARBLE);
        set(x, top, z, (Math.abs(dx) === 4 || Math.abs(dz) === 4) ? PATH : MARBLE);
        heights[x + SX * z] = top;
      }
    }
    // 北側不設欄杆（保留眺望雲夢澤的視野），只在兩角立燈柱；東西兩側設欄杆
    for (const dx of [-4, 4]) { set(cx + dx, top + 1, cz - 5, RED); set(cx + dx, top + 2, cz - 5, LANTERN); }
    for (let dz = -4; dz <= 4; dz++) { set(cx - 5, top + 1, cz + dz, RED); set(cx + 5, top + 1, cz + dz, RED); }
    for (const [dx, dz] of [[-5, 0], [5, 0], [-5, 4], [5, 4]]) set(cx + dx, top + 2, cz + dz, LANTERN);
    // 南北階梯
    for (const dir of [-1, 1]) {
      for (let k = 1; k < 14; k++) {
        const z = cz + dir * (5 + k);
        const stepY = top - k;
        let any = false;
        for (let dx = -1; dx <= 1; dx++) {
          const x = cx + dx;
          const g = groundAt(x, z);
          if (g >= stepY) continue;
          any = true;
          for (let y = g + 1; y < stepY; y++) set(x, y, z, MARBLE);
          set(x, stepY, z, PATH);
          heights[x + SX * z] = stepY;
        }
        if (!any) break;
      }
    }
  }

  function genBridge() {
    const pts = [[96, 111], [96, 106], [100, 106], [100, 101], [92, 101], [92, 96], [96, 96], [96, 88]];
    const y = WATER + 1;
    const deck = new Set();
    const key = (x, z) => x + ',' + z;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const sx = Math.sign(bx - ax), sz = Math.sign(bz - az);
      let x = ax, z = az;
      for (;;) {
        for (let o = -1; o <= 1; o++) for (let p = -1; p <= 1; p++) deck.add(key(x + o, z + p));
        if (x === bx && z === bz) break;
        x += sx; z += sz;
      }
    }
    deck.forEach(k => {
      const [x, z] = k.split(',').map(Number);
      const b = get(x, y, z);
      if (b === AIR || b === WATER_B) set(x, y, z, PLANK);
    });
    deck.forEach(k => {
      const [x, z] = k.split(',').map(Number);
      if (z >= 110 || z <= 89) return;
      const edge = !deck.has(key(x + 1, z)) || !deck.has(key(x - 1, z)) || !deck.has(key(x, z + 1)) || !deck.has(key(x, z - 1));
      if (!edge || get(x, y, z) !== PLANK) return;
      set(x, y + 1, z, RED);
      if ((x * 7 + z * 3) % 11 === 0) set(x, y + 2, z, LANTERN);
    });
    pts.forEach(([x, z]) => { for (let yy = groundAt(x, z) + 1; yy < y; yy++) set(x, yy, z, RED); });
  }

  function genGate() {
    const z = GATE_Z;
    const cx = Math.round(pathX(z));
    const g = Math.max(groundAt(cx - 4, z), groundAt(cx + 4, z), groundAt(cx, z));
    for (const px of [cx - 4, cx + 4]) {
      for (let y = groundAt(px, z) + 1; y <= g + 7; y++) set(px, y, z, RED);
      set(px, g + 1, z - 1, MARBLE);
      set(px, g + 1, z + 1, MARBLE);
    }
    for (let x = cx - 5; x <= cx + 5; x++) set(x, g + 6, z, RED);
    for (let x = cx - 1; x <= cx + 1; x++) set(x, g + 7, z, GOLD);
    for (let x = cx - 6; x <= cx + 6; x++) for (let dz = -1; dz <= 1; dz++) set(x, g + 8, z + dz, ROOF);
    for (let x = cx - 5; x <= cx + 5; x++) set(x, g + 9, z, ROOF);
    set(cx - 7, g + 9, z, ROOF);
    set(cx + 7, g + 9, z, ROOF);
    set(cx, g + 10, z, GOLD);
    set(cx - 2, g + 5, z, LANTERN);
    set(cx + 2, g + 5, z, LANTERN);
    return { x: cx, top: g + 9 };
  }

  function genHouse(hs) {
    const x0 = hs.x - (hs.w >> 1), z0 = hs.z - (hs.d >> 1);
    const x1 = x0 + hs.w - 1, z1 = z0 + hs.d - 1;
    let base = 0;
    for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++) base = Math.max(base, groundAt(x, z));
    base += 1;
    for (let z = z0 - 1; z <= z1 + 1; z++) {
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        for (let y = groundAt(x, z) + 1; y <= base; y++) set(x, y, z, MARBLE);
        const rim = x < x0 || x > x1 || z < z0 || z > z1;
        set(x, base, z, rim ? PATH : PLANK);
      }
    }
    const doorX = hs.x < pathX(hs.z) ? x1 : x0;
    for (let y = base + 1; y <= base + 4; y++) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          const edgeX = x === x0 || x === x1, edgeZ = z === z0 || z === z1;
          if (!edgeX && !edgeZ) continue;
          const corner = edgeX && edgeZ;
          if (x === doorX && z === hs.z && y <= base + 2) continue;
          let b = corner ? RED : MARBLE;
          if (!corner && y === base + 4) b = PLANK;
          const win = (edgeZ && (x - x0) % 3 === 2) || (edgeX && (z - z0) % 3 === 2);
          if (!corner && win && (y === base + 2 || y === base + 3) && !(x === doorX && Math.abs(z - hs.z) <= 0)) b = JADE;
          set(x, y, z, b);
        }
      }
    }
    let rx0 = x0 - 1, rx1 = x1 + 1, rz0 = z0 - 1, rz1 = z1 + 1, y = base + 5;
    while (rx0 <= rx1 && rz0 <= rz1) {
      for (let z = rz0; z <= rz1; z++) for (let x = rx0; x <= rx1; x++) set(x, y, z, ROOF);
      rx0++; rx1--; rz0++; rz1--; y++;
    }
    for (const sx of [0, 1]) for (const sz of [0, 1]) set(sx ? x1 + 2 : x0 - 2, base + 6, sz ? z1 + 2 : z0 - 2, ROOF);
    const out = doorX === x1 ? 1 : -1;
    set(doorX + out, base + 3, hs.z - 1, LANTERN);
    set(doorX + out, base + 3, hs.z + 1, LANTERN);
  }

  function genPathLanterns() {
    for (let z = 112; z <= 188; z += 6) {
      if (z > 112 && z < 137) continue;
      if (Math.abs(z - GATE_Z) < 3) continue;
      const px = Math.round(pathX(z));
      const sides = z < 121 ? [-3, 3] : [(Math.floor(z / 6) % 2) ? 3 : -3];
      for (const sx of sides) {
        const x = px + sx;
        const g = groundAt(x, z);
        if (get(x, g, z) === WATER_B) continue;
        set(x, g + 1, z, RED);
        set(x, g + 2, z, LANTERN);
      }
    }
  }

  function genPagoda() {
    const cx = PAGODA.x, cz = PAGODA.z;
    let base = 0;
    for (let dz = -7; dz <= 7; dz++) for (let dx = -7; dx <= 7; dx++) base = Math.max(base, groundAt(cx + dx, cz + dz));
    base = Math.max(base, WATER + 1) + 1;
    for (let dz = -7; dz <= 7; dz++) {
      for (let dx = -7; dx <= 7; dx++) {
        const x = cx + dx, z = cz + dz;
        for (let y = groundAt(x, z) + 1; y <= base; y++) set(x, y, z, MARBLE);
        if (Math.abs(dx) === 7 || Math.abs(dz) === 7) set(x, base, z, PATH);
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { set(cx + sx * 7, base + 1, cz + sz * 7, RED); set(cx + sx * 7, base + 2, cz + sz * 7, LANTERN); }
    let y = base + 1;
    const RAD = [5, 5, 4, 4, 3, 3, 2];
    RAD.forEach((r, t) => {
      const wallH = t === 0 ? 4 : 3;
      for (let h = 0; h < wallH; h++) {
        for (let dz = -r; dz <= r; dz++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
            const corner = Math.abs(dx) === r && Math.abs(dz) === r;
            const mid = dx === 0 || dz === 0;
            if (t === 0 && mid && h < 2) continue; // 一樓四面開門
            let b = corner || (Math.abs(dx) + Math.abs(dz)) % 2 === 0 ? RED : PLANK;
            if (mid && h === 1) b = JADE;
            set(cx + dx, y + h, cz + dz, b);
          }
        }
      }
      const ry = y + wallH;
      for (let dz = -(r + 2); dz <= r + 2; dz++) for (let dx = -(r + 2); dx <= r + 2; dx++) set(cx + dx, ry, cz + dz, ROOF);
      for (let dz = -(r + 1); dz <= r + 1; dz++) for (let dx = -(r + 1); dx <= r + 1; dx++) set(cx + dx, ry + 1, cz + dz, ROOF);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          set(cx + sx * (r + 2), ry + 1, cz + sz * (r + 2), ROOF);
          set(cx + sx * (r + 3), ry + 2, cz + sz * (r + 3), ROOF);
          set(cx + sx * (r + 2), ry - 1, cz + sz * (r + 2), LANTERN);
        }
      }
      y = ry + 2;
    });
    for (let i = 0; i < 5; i++) set(cx, y + i, cz, GOLD);
    set(cx, y + 5, cz, LANTERN);
  }

  function topAt(x, z, fromY = SY - 1, skipLeaves = false) {
    for (let y = Math.min(SY - 1, fromY); y >= 0; y--) {
      const b = get(x, y, z);
      if (b !== AIR && !(skipLeaves && isLeaf(b))) return y;
    }
    return -1;
  }

  function waterfall(x, y, z, wx, wz, width) {
    for (let w = 0; w < width; w++) {
      const fx = x + wx * w, fz = z + wz * w;
      let yy = y;
      while (yy > 0 && get(fx, yy, fz) === AIR) { set(fx, yy, fz, WATER_B); yy--; }
      const hit = get(fx, yy, fz);
      if (yy > 0 && hit !== WATER_B) {
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          const b = get(fx + dx, yy, fz + dz);
          if (b === GRASS || b === SAND || b === DIRT || b === PATH) set(fx + dx, yy, fz + dz, WATER_B);
        }
      }
    }
  }

  function genPillar(p, rnd) {
    const R = Math.ceil(p.r + 2);
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        const x = p.x + dx, z = p.z + dz;
        if (x < 0 || z < 0 || x >= SX || z >= SZ) continue;
        const g = groundAt(x, z);
        const d = Math.hypot(dx, dz);
        let top = -1;
        for (let y = g + 1; y <= p.top; y++) {
          const f = (y - g) / Math.max(1, p.top - g);
          const rr = p.r * (1.08 - 0.2 * f) + (vnoise(x / 2.5 + y / 6, z / 2.5, 41) - 0.5) * 2.2;
          if (d <= rr) { set(x, y, z, rnd() < 0.16 + f * 0.25 ? MOSS : STONE); top = y; }
        }
        if (top >= p.top - 1) { set(x, top, z, GRASS); set(x, top - 1, z, DIRT); }
      }
    }
    const t = topAt(p.x, p.z, p.top + 2);
    if (t > 0 && get(p.x, t, p.z) === GRASS && !p.noTree) tree(p.x - 1, t, p.z, rnd() < 0.55 ? 'peach' : 'green', rnd, 1);
  }

  function genPillars() {
    const rnd = mulberry32(5);
    const list = [{ x: FALLS.x, z: FALLS.z, r: FALLS.r, top: WATER + 42, noTree: true }];
    for (let tries = 0; tries < 600 && list.length < 16; tries++) {
      const side = list.length > 11;
      const x = side ? (rnd() < 0.5 ? 8 + Math.floor(rnd() * 22) : 162 + Math.floor(rnd() * 22)) : 10 + Math.floor(rnd() * 172);
      const z = side ? 40 + Math.floor(rnd() * 80) : 6 + Math.floor(rnd() * 50);
      const r = 3 + Math.floor(rnd() * 4);
      if (lakeDist(x, z) < 1.25) continue;
      if (Math.hypot(x - PAGODA.x, z - PAGODA.z) < 18) continue;
      if (list.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r + 6)) continue;
      list.push({ x, z, r, top: Math.min(SY - 12, groundAt(x, z) + 26 + Math.floor(rnd() * 30)) });
    }
    list.forEach(p => genPillar(p, rnd));

    // 瀑布石峰：峰頂小溪＋飛瀑落入雲夢澤
    const t = topAt(FALLS.x, FALLS.z, WATER + 46);
    let ez = FALLS.z;
    while (ez < FALLS.z + 10 && get(FALLS.x, t, ez + 1) !== AIR) ez++;
    for (let z = FALLS.z; z <= ez; z++) for (let w = 0; w < 2; w++) set(FALLS.x + w, t, z, WATER_B);
    waterfall(FALLS.x, t, ez + 1, 1, 0, 2);
  }

  function genPavilion(cx, gy, cz) {
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, gy, cz + dz, MARBLE);
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) for (let y = 1; y <= 3; y++) set(cx + dx, gy + y, cz + dz, RED);
    for (let l = 0; l < 3; l++) {
      const r = 3 - l;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) set(cx + dx, gy + 4 + l, cz + dz, ROOF);
    }
    set(cx, gy + 7, cz, GOLD);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) set(cx + sx * 4, gy + 5, cz + sz * 4, ROOF);
    set(cx, gy + 3, cz, LANTERN);
  }

  function genFloatingIsland(fi, rnd) {
    const { x: cx, y: cy, z: cz, r } = fi;
    for (let dz = -r - 2; dz <= r + 2; dz++) {
      for (let dx = -r - 2; dx <= r + 2; dx++) {
        const x = cx + dx, z = cz + dz;
        const d = Math.hypot(dx, dz) + (vnoise(x / 3, z / 3, 77) - 0.5) * 2.4;
        if (d > r) continue;
        const depth = Math.round((r - d) * 1.5 + 1 + vnoise(x / 2, z / 2, 78) * 3);
        set(x, cy, z, GRASS);
        for (let k = 1; k <= depth; k++) set(x, cy - k, z, k <= 2 ? DIRT : rnd() < 0.22 ? MOSS : STONE);
      }
    }
  }

  function genIslands() {
    const rnd = mulberry32(31);
    genFloatingIsland(FLOAT1, rnd);
    genPavilion(FLOAT1.x + 3, FLOAT1.y, FLOAT1.z - 3);
    tree(FLOAT1.x - 4, FLOAT1.y, FLOAT1.z + 2, 'peach', rnd, 1.35);
    tree(FLOAT1.x - 1, FLOAT1.y, FLOAT1.z + 6, 'peach', rnd, 1);
    // 浮島溪流＋飛瀑
    const sz = FLOAT1.z + 1;
    let ex = FLOAT1.x;
    while (ex < FLOAT1.x + FLOAT1.r + 3 && get(ex + 1, FLOAT1.y, sz) === GRASS) ex++;
    for (let x = FLOAT1.x + 1; x <= ex; x++) for (let w = 0; w < 2; w++) if (get(x, FLOAT1.y, sz + w) === GRASS) set(x, FLOAT1.y, sz + w, WATER_B);
    waterfall(ex + 1, FLOAT1.y, sz, 0, 1, 2);

    genFloatingIsland(FLOAT2, rnd);
    tree(FLOAT2.x, FLOAT2.y, FLOAT2.z, 'peach', rnd, 1.2);
  }

  function genDivineTree() {
    const cx = ISLE.x, cz = ISLE.z;
    const g = groundAt(cx, cz);
    const rnd = mulberry32(7);
    for (let dz = -6; dz <= 6; dz++) {
      for (let dx = -6; dx <= 6; dx++) {
        const d = Math.hypot(dx, dz);
        if (d > 4.3 && d < 5.6) {
          const gy = groundAt(cx + dx, cz + dz);
          if (get(cx + dx, gy, cz + dz) !== WATER_B) set(cx + dx, gy, cz + dz, PATH);
        }
      }
    }
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
      const gy = groundAt(cx + dx, cz + dz);
      set(cx + dx, gy + 1, cz + dz, RED);
      set(cx + dx, gy + 2, cz + dz, LANTERN);
    }
    const TH = 13;
    for (let y = 1; y <= TH; y++) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (y > TH - 3 && Math.abs(dx) + Math.abs(dz) === 2) continue;
        set(cx + dx, g + y, cz + dz, LOG);
      }
    }
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 1], [-2, -1], [3, 0], [-3, 1]]) set(cx + dx, g + 1, cz + dz, LOG);
    const branches = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.72, 0.72], [-0.72, 0.72], [0.72, -0.72], [-0.72, -0.72]];
    const ends = [];
    branches.forEach(([bx, bz], i) => {
      const len = 5 + Math.floor(rnd() * 3);
      const y0 = g + TH - 4 + (i % 3);
      for (let s = 1; s <= len; s++) set(Math.round(cx + bx * s), y0 + Math.floor(s * 0.6), Math.round(cz + bz * s), LOG);
      ends.push([Math.round(cx + bx * len), y0 + Math.floor(len * 0.6), Math.round(cz + bz * len)]);
    });
    blob(cx, g + TH + 4, cz, 9.5, 6, 'divine', rnd);
    ends.forEach(([x, y, z]) => blob(x, y + 2, z, 5.2, 3.6, 'divine', rnd));
  }

  function isBlocked(x, z) {
    if (lakeDist(x, z) < 1.18) return true;
    if (z > 104 && Math.abs(x - pathX(Math.min(z, 191))) < 4) return true;
    if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < 10) return true;
    if (Math.abs(x - 96) < 18 && z > 104 && z < 127) return true; // 觀景台前方視野
    if (Math.hypot(x - PAGODA.x, z - PAGODA.z) < 13) return true;
    if (Math.abs(z - GATE_Z) < 3 && Math.abs(x - pathX(GATE_Z)) < 9) return true;
    for (const hs of HOUSES) if (Math.abs(x - hs.x) < hs.w / 2 + 3 && Math.abs(z - hs.z) < hs.d / 2 + 3) return true;
    return false;
  }

  function genForest() {
    const rnd = mulberry32(99);
    for (let z = 3; z < SZ - 3; z += 5) {
      for (let x = 3; x < SX - 3; x += 5) {
        const tx = x + Math.floor(rnd() * 3) - 1;
        const tz = z + Math.floor(rnd() * 3) - 1;
        if (isBlocked(tx, tz)) continue;
        const h = groundAt(tx, tz);
        if (get(tx, h, tz) !== GRASS) continue;
        const forest = tx < 84 && tz > 84 ? 0.78 : 0.5; // 落英林
        const p = h > 50 ? 0.18 : forest;
        if (rnd() > p) continue;
        const green = h > 46 ? rnd() < 0.6 : rnd() < 0.12;
        tree(tx, h, tz, green ? 'green' : 'peach', rnd, rnd() < 0.15 ? 1.3 : 1);
      }
    }
  }

  /* ================= 原創像素貼圖 ================= */
  const TS = 16, AC = 8, AR = 4;
  function makeAtlas() {
    const cv = document.createElement('canvas');
    cv.width = TS * AC;
    cv.height = TS * AR;
    const g = cv.getContext('2d');
    const rnd = mulberry32(20261208);
    const pick = a => a[(rnd() * a.length) | 0];
    const px = (t, x, y, c) => { g.fillStyle = c; g.fillRect((t % AC) * TS + x, ((t / AC) | 0) * TS + y, 1, 1); };
    const each = (t, fn) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) px(t, x, y, fn(x, y)); };
    const GR = ['#72c14c', '#68b545', '#7dcb57', '#61aa40', '#72c14c'];
    const DI = ['#8b5a2b', '#7d5027', '#966233', '#6e4520', '#8b5a2b'];
    const ST = ['#8e8f96', '#86878e', '#9798a0', '#7d7e85'];
    const PET = ['#ffb3c8', '#ff94b4', '#ffd0dd', '#ffffff'];
    const rp = () => (rnd() * TS) | 0;

    each(0, () => pick(GR));
    for (let i = 0; i < 11; i++) px(0, rp(), rp(), pick(PET));
    each(1, () => pick(DI));
    for (let x = 0; x < TS; x++) {
      const d = 3 + (rnd() < 0.5 ? 1 : 0) + (rnd() < 0.25 ? 1 : 0);
      for (let y = 0; y < d; y++) px(1, x, y, pick(GR));
    }
    px(1, 4, 0, '#ffb3c8'); px(1, 11, 1, '#ff94b4');
    each(2, () => pick(DI));
    each(3, () => pick(ST));
    for (let i = 0; i < 3; i++) {
      let x = rp(), y = rp();
      for (let k = 0; k < 5; k++) { px(3, x, y, '#6c6d74'); x = (x + (rnd() < 0.5 ? 1 : 0)) % TS; y = (y + 1) % TS; }
    }
    each(4, () => pick(['#ead9a8', '#e0cf9c', '#f2e3b6', '#d9c690']));
    each(5, (x, y) => ((y + (x >> 2)) % 5 === 0 ? '#9ad6f2' : pick(['#4aa0d8', '#4396d0', '#55aae0', '#3f8cc8'])));
    const bark = Array.from({ length: TS }, () => pick(['#4b3426', '#3f2b1f', '#56392a']));
    each(6, x => (rnd() < 0.2 ? pick(['#2f2018', '#634433']) : bark[x]));
    each(7, (x, y) => {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      if (d > 6.5) return '#4b3426';
      return Math.floor(d) % 2 ? '#a77b52' : '#8f6643';
    });
    each(8, () => pick(['#f6a5c0', '#f191b3', '#fab9cf', '#e87ba1', '#f6a5c0']));
    for (let i = 0; i < 12; i++) px(8, rp(), rp(), pick(['#fff0f5', '#c95c84']));
    each(9, () => pick(['#fcd3e1', '#f8bfd3', '#ffe4ee', '#f3abc6']));
    for (let i = 0; i < 6; i++) px(9, rp(), rp(), '#ffffff');
    const reds = Array.from({ length: TS }, () => pick(['#b8322d', '#ad2c28', '#c03932']));
    each(10, (x, y) => (y === 0 || y === 15 ? '#8a2420' : rnd() < 0.12 ? '#d0453d' : reds[x]));
    each(11, (x, y) => {
      if (y % 4 === 3) return '#232832';
      const off = (Math.floor(y / 4) % 2) * 2;
      if ((x + off) % 4 === 0) return '#2c323f';
      return pick(['#3d4556', '#373e4e', '#454e61']);
    });
    each(12, () => pick(['#e8b93a', '#f2c94c', '#d9a92e', '#f7d66b']));
    each(13, (x, y) => {
      const off = (Math.floor(y / 4) % 2) * 3;
      if (y % 4 === 3 || (x + off) % 6 === 5) return '#8d877c';
      return pick(['#c2bdb2', '#b6b0a4', '#cdc8bd', '#aca699']);
    });
    each(14, (x, y) => {
      if (x === 0 || x === 15 || y === 0 || y === 15) return '#5a1d17';
      if (y === 1 || y === 14) return '#a3291f';
      if (x === 5 || x === 10) return '#e08a2e';
      return pick(['#ffb347', '#ffc35e', '#ffa733', '#ffd27a']);
    });
    each(15, () => pick(['#eee9e1', '#e5e0d7', '#f5f2ec', '#dcd6cc']));
    each(16, () => (rnd() < 0.35 ? pick(['#5e8f3e', '#6a9d47', '#527f36']) : pick(ST)));
    each(17, (x, y) => {
      if (y % 4 === 3) return '#7d5530';
      if (x === [3, 11, 7, 14][Math.floor(y / 4)]) return '#8a5f36';
      return pick(['#b07a45', '#a56f3d', '#ba844f']);
    });
    each(18, () => pick(['#4f9a3a', '#468c33', '#5aa844', '#3f7f2d']));
    each(19, (x, y) => (x % 5 === 2 || y % 5 === 2 ? '#2f7f6a' : pick(['#5fc7a8', '#52b898', '#6fd4b6'])));

    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  const TILES = {
    [GRASS]: [0, 1, 2], [DIRT]: 2, [STONE]: 3, [SAND]: 4, [WATER_B]: 5, [LOG]: [7, 6, 7],
    [BLOSSOM]: 8, [BLOSSOM2]: 9, [RED]: 10, [ROOF]: 11, [GOLD]: 12, [PATH]: 13, [LANTERN]: 14,
    [MARBLE]: 15, [MOSS]: 16, [PLANK]: 17, [LEAF]: 18, [JADE]: 19,
  };

  /* ================= 網格建構（含環境光遮蔽） ================= */
  // 每個角：[x, y, z, u, v]；k：0 頂面、1 側面、2 底面；s：面的明暗
  const FACES = [
    { d: [-1, 0, 0], k: 1, s: 0.70, c: [[0, 1, 0, 0, 1], [0, 0, 0, 0, 0], [0, 1, 1, 1, 1], [0, 0, 1, 1, 0]] },
    { d: [1, 0, 0], k: 1, s: 0.90, c: [[1, 1, 1, 0, 1], [1, 0, 1, 0, 0], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]] },
    { d: [0, -1, 0], k: 2, s: 0.50, c: [[1, 0, 1, 1, 0], [0, 0, 1, 0, 0], [1, 0, 0, 1, 1], [0, 0, 0, 0, 1]] },
    { d: [0, 1, 0], k: 0, s: 1.00, c: [[0, 1, 1, 1, 1], [1, 1, 1, 0, 1], [0, 1, 0, 1, 0], [1, 1, 0, 0, 0]] },
    { d: [0, 0, -1], k: 1, s: 0.64, c: [[1, 0, 0, 0, 0], [0, 0, 0, 1, 0], [1, 1, 0, 0, 1], [0, 1, 0, 1, 1]] },
    { d: [0, 0, 1], k: 1, s: 0.86, c: [[0, 0, 1, 0, 0], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 1, 1, 1]] },
  ];
  FACES.forEach(f => {
    const axis = f.d.findIndex(v => v !== 0);
    const [t1, t2] = [0, 1, 2].filter(a => a !== axis);
    f.ao = f.c.map(c => {
      const o1 = [0, 0, 0], o2 = [0, 0, 0];
      o1[t1] = c[t1] ? 1 : -1;
      o2[t2] = c[t2] ? 1 : -1;
      return [...o1, ...o2];
    });
  });
  const AO = [0.5, 0.67, 0.84, 1];
  const solid = (x, y, z) => { const b = get(x, y, z); return b !== AIR && b !== WATER_B ? 1 : 0; };

  function aoAt(x, y, z, f, i) {
    const bx = x + f.d[0], by = y + f.d[1], bz = z + f.d[2];
    const o = f.ao[i];
    const s1 = solid(bx + o[0], by + o[1], bz + o[2]);
    const s2 = solid(bx + o[3], by + o[4], bz + o[5]);
    const cc = solid(bx + o[0] + o[3], by + o[1] + o[4], bz + o[2] + o[5]);
    return s1 && s2 ? 0 : 3 - (s1 + s2 + cc);
  }

  function emit(buf, x, y, z, b, f, tint) {
    const tl = TILES[b];
    const tile = Array.isArray(tl) ? tl[f.k] : tl;
    const tx = tile % AC, ty = (tile / AC) | 0;
    const e = 0.0015;
    const u0 = tx / AC + e, u1 = (tx + 1) / AC - e;
    const v0 = 1 - (ty + 1) / AR + e, v1 = 1 - ty / AR - e;
    const n = buf.p.length / 3;
    const a = [3, 3, 3, 3];
    const glow = b === LANTERN ? 1.6 : 1;
    const shade = b === LANTERN ? 1 : f.s;
    for (let i = 0; i < 4; i++) {
      const c = f.c[i];
      buf.p.push(x + c[0], y + c[1], z + c[2]);
      buf.u.push(c[3] ? u1 : u0, c[4] ? v1 : v0);
      if (b !== WATER_B && b !== LANTERN) a[i] = aoAt(x, y, z, f, i);
      const s = shade * AO[a[i]] * tint * glow;
      buf.c.push(s, s, s);
    }
    if (a[0] + a[3] > a[1] + a[2]) buf.i.push(n, n + 1, n + 3, n, n + 3, n + 2);
    else buf.i.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }

  const colTop = new Int16Array(SX * SZ);
  const yStart = new Int16Array(SX * SZ);
  const lanterns = [];

  function buildMeshes() {
    for (let z = 0; z < SZ; z++) {
      for (let x = 0; x < SX; x++) {
        const k = x + SX * z;
        colTop[k] = topAt(x, z);
        let m = heights[k];
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, nz = z + dz;
          m = Math.min(m, nx < 0 || nz < 0 || nx >= SX || nz >= SZ ? -1 : heights[nx + SX * nz]);
        }
        yStart[k] = Math.max(0, m - 1);
      }
    }
    const opq = { p: [], u: [], c: [], i: [] };
    const wat = { p: [], u: [], c: [], i: [] };
    for (let z = 0; z < SZ; z++) {
      for (let x = 0; x < SX; x++) {
        const k = x + SX * z;
        for (let y = yStart[k]; y <= colTop[k]; y++) {
          const b = world[I(x, y, z)];
          if (!b) continue;
          if (b === LANTERN) lanterns.push(x + 0.5, y + 0.5, z + 0.5);
          const tint = b === WATER_B ? 1 : 0.92 + hash2(x * 3 + y, z * 5 - y, 7) * 0.1;
          for (let fi = 0; fi < 6; fi++) {
            const f = FACES[fi];
            const ny = y + f.d[1];
            if (ny < 0) continue;
            const nb = get(x + f.d[0], ny, z + f.d[2]);
            if (b === WATER_B) {
              if (nb === AIR) emit(wat, x, y, z, b, f, 1);
            } else if (nb === AIR || nb === WATER_B) {
              emit(opq, x, y, z, b, f, tint);
            }
          }
        }
      }
    }
    return [toGeometry(opq), toGeometry(wat)];
  }

  function toGeometry(buf) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(buf.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(buf.c, 3));
    g.setIndex(buf.i);
    g.computeBoundingSphere();
    return g;
  }

  /* ================= 天空、雲、花瓣 ================= */
  const FOG = new THREE.Color('#f6cbd6');
  const SUN_DIR = new THREE.Vector3(0.55, 0.3, -0.78).normalize();

  function makeSky() {
    const geo = new THREE.SphereGeometry(450, 40, 24);
    const pos = geo.attributes.position;
    const cols = [];
    const v = new THREE.Vector3();
    const ZEN = new THREE.Color('#6f8fe0'), MID = new THREE.Color('#c4b2ea'), HOR = FOG.clone(), SUNC = new THREE.Color('#fff1cf');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize();
      const h = Math.max(0, v.y);
      const c = HOR.clone().lerp(MID, Math.min(1, h * 2.4));
      if (h > 0.4) c.lerp(ZEN, Math.min(1, (h - 0.4) / 0.6));
      const s = Math.max(0, v.dot(SUN_DIR));
      c.lerp(SUNC, Math.pow(s, 6) * 0.85);
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
    const sky = new THREE.Mesh(geo, mat);
    sky.renderOrder = -10;
    return sky;
  }

  function radialTexture(inner, outer) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, inner);
    gr.addColorStop(1, outer);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function makeSun() {
    const group = new THREE.Group();
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(170, 170),
      new THREE.MeshBasicMaterial({ map: radialTexture('rgba(255,236,200,0.75)', 'rgba(255,200,210,0)'), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })
    );
    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 34),
      new THREE.MeshBasicMaterial({ color: 0xfff6de, fog: false, depthWrite: false, transparent: true })
    );
    disc.position.z = 1;
    group.add(glow, disc);
    return group;
  }

  function makeClouds() {
    const CELL = 8, N = 60, Y = 94, H = 3;
    const off = 96 - (N * CELL) / 2;
    const on = (i, j) => i >= 0 && j >= 0 && i < N && j < N && vnoise(i / 4.2, j / 4.2, 91) * 0.7 + vnoise(i / 1.6, j / 1.6, 92) * 0.3 > 0.6;
    const p = [], c = [], idx = [];
    const quad = (pts, s) => {
      const n = p.length / 3;
      pts.forEach(q => { p.push(...q); c.push(s, s, s); });
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        if (!on(i, j)) continue;
        const x0 = off + i * CELL, x1 = x0 + CELL, z0 = off + j * CELL, z1 = z0 + CELL;
        quad([[x0, Y + H, z0], [x1, Y + H, z0], [x1, Y + H, z1], [x0, Y + H, z1]], 1);
        quad([[x0, Y, z0], [x1, Y, z0], [x1, Y, z1], [x0, Y, z1]], 0.86);
        if (!on(i - 1, j)) quad([[x0, Y, z0], [x0, Y + H, z0], [x0, Y + H, z1], [x0, Y, z1]], 0.92);
        if (!on(i + 1, j)) quad([[x1, Y, z0], [x1, Y + H, z0], [x1, Y + H, z1], [x1, Y, z1]], 0.92);
        if (!on(i, j - 1)) quad([[x0, Y, z0], [x1, Y, z0], [x1, Y + H, z0], [x0, Y + H, z0]], 0.95);
        if (!on(i, j + 1)) quad([[x0, Y, z1], [x1, Y, z1], [x1, Y + H, z1], [x0, Y + H, z1]], 0.95);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    m.frustumCulled = false;
    return m;
  }

  /* ================= 第一人稱手持：桃木劍 ================= */
  const SWORD = [
    '..............LL',
    '.............LML',
    '............LMD.',
    '...........LMD..',
    '..........LMD...',
    '.........LMD....',
    '........LMD.....',
    '.......LMD......',
    '......LMD.......',
    '..Y..LMD........',
    '...YLMD.........',
    '...RYD..........',
    '..R..Y..........',
    '.R..............',
    'TT..............',
    'TT..............',
  ];
  const SWORD_PAL = { L: '#e6b07c', M: '#c98c55', D: '#8f5a2e', R: '#b8322d', Y: '#f2c94c', T: '#ff5a6e' };

  function makeHeldItem() {
    const group = new THREE.Group();
    const box = new THREE.BoxGeometry(1, 1, 1);
    const mats = {};
    SWORD.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (!SWORD_PAL[ch]) return;
        mats[ch] = mats[ch] || new THREE.MeshLambertMaterial({ color: SWORD_PAL[ch] });
        const m = new THREE.Mesh(box, mats[ch]);
        m.position.set(x - 7.5, 7.5 - y, 0);
        group.add(m);
      });
    });
    group.scale.setScalar(0.03);
    return group;
  }

  /* ================= 主程式 ================= */
  const canvas = $('#view');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: SHOT });
  } catch (err) {
    fail('你的瀏覽器不支援 WebGL，無法顯示 3D 地圖。');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, SHOT ? 1 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.autoClear = false;
  renderer.setClearColor(FOG);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(FOG, 40, 235);
  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 700);
  camera.rotation.order = 'YXZ';

  const itemScene = new THREE.Scene();
  const itemCam = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 10);
  itemScene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const itemLight = new THREE.DirectionalLight(0xffffff, 0.55);
  itemLight.position.set(-1, 2, 1.5);
  itemScene.add(itemLight);
  const held = makeHeldItem();
  const HELD_POS = new THREE.Vector3(0.46, -0.37, -0.8);
  held.scale.setScalar(0.025);
  held.position.copy(HELD_POS);
  held.rotation.set(0.22, -0.78, Math.PI / 2);
  itemScene.add(held);

  let yaw = 0, pitch = -0.05;
  let tour = !SHOT;
  let ready = false;
  let tourCurve = null, targetCurve = null;
  const TOUR_SECONDS = 150;
  let tourTime = 0;
  let tourBlend = 1;
  let petalsObj = null, petalPos = null, petalPhase = null;
  let clouds = null, sun = null, sky = null;
  let minimapBase = null;
  let gateInfo = null;

  function build() {
    const t0 = performance.now();
    genTerrain();
    genPath();
    genPlaza();
    genBridge();
    gateInfo = genGate();
    HOUSES.forEach(genHouse);
    genPathLanterns();
    genPagoda();
    genPillars();
    genIslands();
    genDivineTree();
    genForest();

    const atlas = makeAtlas();
    const [opqGeo, watGeo] = buildMeshes();
    scene.add(new THREE.Mesh(opqGeo, new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true })));
    const water = new THREE.Mesh(watGeo, new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, transparent: true, opacity: 0.74, depthWrite: false }));
    water.renderOrder = 1;
    scene.add(water);

    sky = makeSky();
    scene.add(sky);
    sun = makeSun();
    scene.add(sun);
    clouds = makeClouds();
    scene.add(clouds);

    // 燈籠光暈
    if (lanterns.length) {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(lanterns, 3));
      const glow = new THREE.Points(lg, new THREE.PointsMaterial({
        size: 3.2, map: radialTexture('rgba(255,200,120,0.85)', 'rgba(255,150,80,0)'),
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      scene.add(glow);
    }

    // 飄落的桃花瓣
    const PN = 1500;
    const rnd = mulberry32(4);
    petalPos = new Float32Array(PN * 3);
    petalPhase = new Float32Array(PN);
    for (let i = 0; i < PN; i++) {
      petalPos[i * 3] = PLAZA.x + (rnd() - 0.5) * 80;
      petalPos[i * 3 + 1] = 40 + (rnd() - 0.5) * 40;
      petalPos[i * 3 + 2] = PLAZA.z + (rnd() - 0.5) * 80;
      petalPhase[i] = rnd() * Math.PI * 2;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
    petalsObj = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffb3cb, size: 0.17, transparent: true, opacity: 0.95, depthWrite: false }));
    petalsObj.frustumCulled = false;
    scene.add(petalsObj);

    buildTour();
    buildMinimap();
    buildCompass();
    placeInitialCamera();
    console.info(`[桃花仙境] 地圖生成完成：${Math.round(performance.now() - t0)} ms`);
  }

  /* ---------- 導覽路線 ---------- */
  const eyeAt = (x, z) => {
    const t = topAt(Math.floor(x), Math.floor(z), SY - 1, true);
    return t + 1 + 1.62;
  };

  function buildTour() {
    const P = (x, z) => [x + 0.5, eyeAt(x, z), z + 0.5];
    const px = z => Math.round(pathX(z));
    const K = [
      [P(px(186), 186), [px(170), eyeAt(px(170), 170) + 1, 170]],
      [P(px(168), 168), [gateInfo.x, gateInfo.top - 3, GATE_Z]],
      [P(px(152), 152), [gateInfo.x, gateInfo.top, GATE_Z]],
      [P(px(140), 140), [96, 40, 96]],
      [[96.5, PLAZA.top + 2.62, 124.5], [96, 38, 80]],
      [P(96, 116), [96, 40, 82]],
      [[100.5, WATER + 3.62, 104.5], [96, 44, 80]],
      [[96.5, WATER + 3.62, 91.5], [96, 52, 80]],
      [[110, 38, 82], [96, 44, 80]],
      [[104, 50, 64], [FLOAT1.x, FLOAT1.y, FLOAT1.z]],
      [[84, 74, 82], [FLOAT1.x, FLOAT1.y - 2, FLOAT1.z]],
      [[62, 80, 60], [FALLS.x, 56, FALLS.z]],
      [[90, 66, 58], [FALLS.x, 50, FALLS.z]],
      [[110, 54, 70], [PAGODA.x, 56, PAGODA.z]],
      [[154, 60, 90], [PAGODA.x, 50, PAGODA.z]],
      [[154, 50, 58], [PAGODA.x, 56, PAGODA.z]],
      [[124, 52, 106], [96, 40, 80]],
      [[104, 46, 152], [px(176), 30, 176]],
    ];
    tourCurve = new THREE.CatmullRomCurve3(K.map(k => new THREE.Vector3(...k[0])), true, 'centripetal');
    targetCurve = new THREE.CatmullRomCurve3(K.map(k => new THREE.Vector3(...k[1])), true, 'centripetal');
    tourTime = TOUR_SECONDS * (4 / K.length); // 從觀景台開始
  }

  function placeInitialCamera() {
    const v = params.get('view');
    if (v) {
      const [x, y, z, yd, pd] = v.split(',').map(Number);
      camera.position.set(x, y, z);
      yaw = ((yd || 0) * Math.PI) / 180;
      pitch = ((pd || 0) * Math.PI) / 180;
      tour = false;
    } else {
      camera.position.set(96.5, PLAZA.top + 2.62, 124.2);
      yaw = 0;
      pitch = -0.14;
    }
    camera.rotation.set(pitch, yaw, 0);
    updateModeButton();
  }

  /* ---------- 小地圖 ---------- */
  const MAPC = {
    [GRASS]: [114, 193, 76], [DIRT]: [139, 90, 43], [STONE]: [142, 143, 150], [SAND]: [234, 217, 168], [WATER_B]: [74, 160, 216],
    [LOG]: [75, 52, 38], [BLOSSOM]: [246, 165, 192], [BLOSSOM2]: [252, 211, 225], [RED]: [184, 50, 45], [ROOF]: [61, 69, 86],
    [GOLD]: [232, 185, 58], [PATH]: [194, 189, 178], [LANTERN]: [255, 179, 71], [MARBLE]: [238, 233, 225], [MOSS]: [106, 140, 86],
    [PLANK]: [176, 122, 69], [LEAF]: [79, 154, 58], [JADE]: [95, 199, 168],
  };
  function buildMinimap() {
    minimapBase = document.createElement('canvas');
    minimapBase.width = SX;
    minimapBase.height = SZ;
    const g = minimapBase.getContext('2d');
    const img = g.createImageData(SX, SZ);
    for (let z = 0; z < SZ; z++) {
      for (let x = 0; x < SX; x++) {
        const k = x + SX * z;
        const top = colTop[k];
        const b = world[I(x, top, z)];
        const col = MAPC[b] || [200, 200, 200];
        const hn = colTop[x + SX * Math.max(0, z - 1)];
        let s = 1 + (top - hn) * 0.06;
        s = Math.max(0.72, Math.min(1.28, s)) * (0.86 + Math.min(top, 90) / 90 * 0.24);
        if (b === WATER_B) s = 0.82 + Math.max(0, heights[k] - (WATER - 7)) * 0.03;
        const o = k * 4;
        img.data[o] = Math.min(255, col[0] * s);
        img.data[o + 1] = Math.min(255, col[1] * s);
        img.data[o + 2] = Math.min(255, col[2] * s);
        img.data[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }

  const mm = $('#minimap');
  const mctx = mm.getContext('2d');
  function drawMinimap() {
    if (!minimapBase) return;
    mctx.imageSmoothingEnabled = false;
    mctx.drawImage(minimapBase, 0, 0);
    const marks = [[ISLE.x, ISLE.z], [PAGODA.x, PAGODA.z], [FLOAT1.x, FLOAT1.z], [PLAZA.x, PLAZA.z]];
    mctx.fillStyle = '#ff4f87';
    marks.forEach(([x, z]) => mctx.fillRect(x - 2, z - 2, 4, 4));
    mctx.save();
    mctx.translate(camera.position.x, camera.position.z);
    mctx.rotate(-yaw);
    mctx.fillStyle = 'rgba(255,255,255,0.22)';
    mctx.beginPath();
    mctx.moveTo(0, 0);
    mctx.lineTo(-22, -34);
    mctx.lineTo(22, -34);
    mctx.closePath();
    mctx.fill();
    mctx.fillStyle = '#ffffff';
    mctx.strokeStyle = '#2a1230';
    mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.moveTo(0, -8);
    mctx.lineTo(6, 6);
    mctx.lineTo(0, 3);
    mctx.lineTo(-6, 6);
    mctx.closePath();
    mctx.stroke();
    mctx.fill();
    mctx.restore();
  }

  /* ---------- 指南針、座標、區域 ---------- */
  const compassEl = $('#compass');
  function buildCompass() {
    let html = '';
    for (let a = -180; a <= 540; a += 15) {
      const n = ((a % 360) + 360) % 360;
      const label = { 0: '北', 90: '東', 180: '南', 270: '西' }[n];
      html += label ? `<span class="major">${label}</span>` : `<span>${n % 45 === 0 ? n : '·'}</span>`;
    }
    compassEl.innerHTML = html;
  }

  const REGIONS = [
    { name: '蓬萊浮島', sub: '懸浮天際的仙島', test: (x, y, z) => Math.hypot(x - FLOAT1.x, z - FLOAT1.z) < 18 && y > 52 },
    { name: '千年神桃樹', sub: '雲夢澤・湖心島', test: (x, y, z) => Math.hypot(x - ISLE.x, z - ISLE.z) < 15 },
    { name: '七重桃花塔', sub: '雲夢澤・東岸', test: (x, y, z) => Math.hypot(x - PAGODA.x, z - PAGODA.z) < 20 },
    { name: '九曲紅橋', sub: '雲夢澤', test: (x, y, z) => Math.abs(x - 96) < 8 && z > 87 && z < 112 && y < WATER + 9 },
    { name: '觀景台', sub: '桃源村・北端', test: (x, y, z) => Math.hypot(x - PLAZA.x, z - PLAZA.z) < 9 },
    { name: '雲夢澤', sub: '霧氣繚繞的湖澤', test: (x, y, z) => lakeDist(x, z) < 1.15 },
    { name: '青嵐峰', sub: '北方石峰群', test: (x, y, z) => z < 60 },
    { name: '桃源村', sub: '新手村・主城', test: (x, y, z) => z > 136 && Math.abs(x - 96) < 34 },
    { name: '落英林', sub: '漫山桃花的森林', test: () => true },
  ];
  const locEl = $('#loc'), locName = $('#locName'), locSub = $('#locSub'), coordsEl = $('#coords');
  let currentRegion = '';
  function updateHud() {
    const { x, y, z } = camera.position;
    const r = REGIONS.find(rg => rg.test(x, y, z));
    if (r && r.name !== currentRegion) {
      currentRegion = r.name;
      locName.textContent = r.name;
      locSub.textContent = r.sub;
      locEl.classList.remove('flash');
      void locEl.offsetWidth;
      locEl.classList.add('flash');
    }
    coordsEl.textContent = `X ${Math.floor(x)} · Y ${Math.floor(y - 1.62)} · Z ${Math.floor(z)}`;
    drawMinimap();
  }

  /* ---------- 操作 ---------- */
  const keys = new Set();
  const modeBtn = $('#modeBtn');
  function updateModeButton() {
    modeBtn.innerHTML = tour ? '自動導覽中・<b>點此自由探索</b>' : '自由探索中・<b>點此自動導覽</b>';
  }
  function setTour(on) {
    if (tour === on) return;
    tour = on;
    if (on) tourBlend = 0;
    updateModeButton();
  }
  modeBtn.addEventListener('click', () => setTour(!tour));

  const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyE'];
  window.addEventListener('keydown', e => {
    if (e.code === 'KeyT') { setTour(!tour); return; }
    if (MOVE_KEYS.includes(e.code)) {
      keys.add(e.code);
      setTour(false);
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    }
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') keys.add('Sprint');
  });
  window.addEventListener('keyup', e => {
    keys.delete(e.code);
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') keys.delete('Sprint');
  });
  window.addEventListener('blur', () => keys.clear());

  let dragging = false, lastX = 0, lastY = 0;
  canvas.addEventListener('pointerdown', e => {
    dragging = true;
    lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
    setTour(false);
  });
  canvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    const sens = e.pointerType === 'mouse' ? 0.0042 : 0.006;
    yaw -= (e.clientX - lastX) * sens;
    pitch -= (e.clientY - lastY) * sens;
    pitch = Math.max(-1.5, Math.min(1.5, pitch));
    lastX = e.clientX; lastY = e.clientY;
  });
  const endDrag = () => { dragging = false; canvas.classList.remove('dragging'); };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  document.querySelectorAll('#touch button').forEach(btn => {
    const code = btn.dataset.key;
    const on = e => { e.preventDefault(); keys.add(code); btn.classList.add('on'); setTour(false); };
    const off = () => { keys.delete(code); btn.classList.remove('on'); };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointerleave', off);
    btn.addEventListener('pointercancel', off);
  });

  window.addEventListener('resize', () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = itemCam.aspect = w / h;
    camera.updateProjectionMatrix();
    itemCam.updateProjectionMatrix();
  });

  /* ---------- 移動與碰撞 ---------- */
  const fwd = new THREE.Vector3(), right = new THREE.Vector3();
  function pushOutOfGround(pos, terrainOnly) {
    for (let i = 0; i < 6; i++) {
      const fx = Math.floor(pos.x), fz = Math.floor(pos.z);
      const feet = pos.y - 1.62;
      if (terrainOnly) {
        const g = heights[Math.max(0, Math.min(SX - 1, fx)) + SX * Math.max(0, Math.min(SZ - 1, fz))];
        if (feet < g + 1) pos.y = g + 1 + 1.62;
        return;
      }
      if (solid(fx, Math.floor(feet), fz)) pos.y = Math.floor(feet) + 1 + 1.62;
      else return;
    }
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3();
  let moving = 0, bobT = 0, hudTimer = 0, elapsed = 0;

  function update(dt) {
    elapsed += dt;
    if (tour && tourCurve) {
      tourTime += dt;
      const t = (tourTime % TOUR_SECONDS) / TOUR_SECONDS;
      tourCurve.getPoint(t, tmpP);
      targetCurve.getPoint(t, tmpT);
      pushOutOfGround(tmpP, true);
      tourBlend = Math.min(1, tourBlend + dt * 0.5);
      const k = tourBlend >= 1 ? 1 : 1 - Math.exp(-dt * 2.5);
      camera.position.lerp(tmpP, k);
      const d = tmpT.sub(camera.position);
      const wantYaw = Math.atan2(-d.x, -d.z);
      const wantPitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
      const s = 1 - Math.exp(-dt * 2.2);
      yaw += wrapAngle(wantYaw - yaw) * s;
      pitch += (wantPitch - pitch) * s;
      moving = 0.6;
    } else if (!SHOT) {
      const speed = keys.has('Sprint') ? 28 : 11;
      fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const mv = new THREE.Vector3();
      if (keys.has('KeyW') || keys.has('ArrowUp')) mv.add(fwd);
      if (keys.has('KeyS') || keys.has('ArrowDown')) mv.sub(fwd);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mv.sub(right);
      if (keys.has('KeyD') || keys.has('ArrowRight')) mv.add(right);
      if (keys.has('Space') || keys.has('KeyQ')) mv.y += 1;
      if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE')) mv.y -= 1;
      moving = mv.lengthSq() > 0 ? 1 : 0;
      if (moving) camera.position.addScaledVector(mv.normalize(), speed * dt);
      camera.position.x = Math.max(1, Math.min(SX - 1, camera.position.x));
      camera.position.z = Math.max(1, Math.min(SZ - 1, camera.position.z));
      camera.position.y = Math.min(SY + 40, camera.position.y);
      pushOutOfGround(camera.position, false);
    }
    camera.rotation.set(pitch, yaw, 0);

    // 天空、太陽、雲跟隨
    sky.position.copy(camera.position);
    sun.position.copy(camera.position).addScaledVector(SUN_DIR, 420);
    sun.lookAt(camera.position);
    clouds.position.x = (elapsed * 0.8) % 120;

    // 花瓣飄落（以鏡頭為中心循環）
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (let i = 0; i < petalPhase.length; i++) {
      const o = i * 3;
      const ph = petalPhase[i];
      petalPos[o] += (Math.sin(elapsed * 0.9 + ph) * 0.8 + 0.5) * dt;
      petalPos[o + 1] -= (0.9 + (ph % 1) * 0.6) * dt;
      petalPos[o + 2] += Math.cos(elapsed * 0.7 + ph) * 0.5 * dt;
      if (petalPos[o] - cx > 40) petalPos[o] -= 80; else if (petalPos[o] - cx < -40) petalPos[o] += 80;
      if (petalPos[o + 2] - cz > 40) petalPos[o + 2] -= 80; else if (petalPos[o + 2] - cz < -40) petalPos[o + 2] += 80;
      if (petalPos[o + 1] - cy < -18) petalPos[o + 1] += 36; else if (petalPos[o + 1] - cy > 18) petalPos[o + 1] -= 36;
      // 太靠近鏡頭的花瓣會變成大色塊，推開
      const ddx = petalPos[o] - cx, ddy = petalPos[o + 1] - cy, ddz = petalPos[o + 2] - cz;
      if (ddx * ddx + ddy * ddy + ddz * ddz < 9) petalPos[o + 1] = cy + 3.5 + (ph % 1) * 4;
    }
    petalsObj.geometry.attributes.position.needsUpdate = true;

    // 手持物晃動
    bobT += dt * (0.5 + moving * 6);
    held.position.set(
      HELD_POS.x + Math.cos(bobT) * 0.012 * moving,
      HELD_POS.y + Math.abs(Math.sin(bobT)) * 0.016 * moving + Math.sin(elapsed * 1.6) * 0.004,
      HELD_POS.z
    );

    const heading = ((((-yaw * 180) / Math.PI) % 360) + 360) % 360;
    compassEl.style.transform = `translateX(${-(2 * (heading + 180) + 15)}px)`;

    hudTimer -= dt;
    if (hudTimer <= 0) { updateHud(); hudTimer = 0.2; }
  }

  function render() {
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(itemScene, itemCam);
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(() => setTimeout(() => {
    try {
      build();
    } catch (err) {
      console.error(err);
      fail('地圖生成失敗：' + err.message);
      return;
    }
    ready = true;
    update(0.016);
    render();
    loadingEl.classList.add('done');
    if (SHOT) { loadingEl.style.display = 'none'; document.title = 'READY'; }
    last = performance.now();
    requestAnimationFrame(loop);
  }, 30));
})();
