/* =====================================================================
   LA GUERRE DE 1812 — animation de carte (canvas 1080x1920, 30 i/s)
   Tout est "déterministe" : render(t) dessine exactement l'image du
   temps t (en secondes). La page de prévisualisation et le script
   d'export utilisent la même fonction.
   ===================================================================== */
(function () {
  'use strict';

  const W = 1080, H = 1920, FPS = 30, DURATION = 45;

  // Zones sûres TikTok : 300 px en bas, 150 px à droite.
  const SAFE_RIGHT = 150, SAFE_BOTTOM = 300;
  const SAFE_W = W - SAFE_RIGHT;              // 930
  const FOCUS = { x: SAFE_W / 2, y: 1080 };   // point où la caméra "regarde"
  const TEXT_X = SAFE_W / 2;                  // centre horizontal des textes
  const TEXT_Y = 640;                         // centre vertical du gros texte
  const TEXT_MAXW = 820;

  const COL = {
    water: '#9CB8C9',
    waterDeep: '#5f7f93',
    canada: '#8B1E1E',
    usa: '#4A5568',
    other: '#6f6852',
    border: 'rgba(246,236,214,0.85)',
    coast: 'rgba(18,16,20,0.6)',
    blue: '#3D8BFF',
    blueDark: '#0b2a63',
    red: '#F0342B',
    redDark: '#3a0606',
    cream: '#F4E7C8',
    ink: '#203a4a',
  };

  /* ------------------------------------------------------------------ */
  /* Utilitaires                                                         */
  /* ------------------------------------------------------------------ */
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, e) => a + (b - a) * e;
  const norm = (t, t0, t1) => clamp((t - t0) / (t1 - t0));
  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const easeSine = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const easeBack = (x, s = 2.2) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Opacité d'un élément visible entre t0 et t1, avec fondus.
  function windowAlpha(t, t0, t1, fin = 0.3, fout = 0.4) {
    if (t < t0 || t > t1 + fout) return 0;
    return Math.min(clamp((t - t0) / fin), 1 - clamp((t - t1) / fout));
  }

  /* ------------------------------------------------------------------ */
  /* Données géographiques (Natural Earth 1:10m)                         */
  /* ------------------------------------------------------------------ */
  const G = window.GEO;
  const byA3 = (a3) => G.countries.features.filter((f) => f.properties.ADM0_A3 === a3);
  const canada = { type: 'FeatureCollection', features: byA3('CAN') };
  const usa = { type: 'FeatureCollection', features: byA3('USA') };
  const others = { type: 'FeatureCollection', features: G.countries.features.filter((f) => !['CAN', 'USA'].includes(f.properties.ADM0_A3)) };
  const allLand = G.countries;
  const michigan = G.states.features.find((f) => f.properties.name === 'Michigan');
  const florida = G.states.features.find((f) => f.properties.name === 'Florida');
  const graticule = d3.geoGraticule().step([5, 5]).extent([[-150, 0], [0, 85]])();

  /* ------------------------------------------------------------------ */
  /* Projection et caméra                                                */
  /* ------------------------------------------------------------------ */
  const proj = d3.geoConicConformal().parallels([38, 48]).rotate([75, 0]).scale(1).translate([0, 0]);
  // Échelle de base : la vue large montre de -92° à -56° de longitude.
  const a = proj([-92, 44]), b = proj([-56, 44]);
  const S0 = W / Math.hypot(b[0] - a[0], b[1] - a[1]);
  proj.scale(S0);
  const P0 = (lon, lat) => proj([lon, lat]);
  const path = d3.geoPath(proj);

  // Images-clés de la caméra : centre (lon, lat) + zoom k (1 = vue large).
  // ease : 'move' = mouvement fluide, 'drift' = dérive lente.
  const CAM = [
    { t: 0.0, lon: -84.0, lat: 38.0, k: 0.5 },                          // intro : tout le continent
    { t: 1.5, lon: -75.5, lat: 42.6, k: 1.1, ease: 'move' },            // plongée rapide vers l'est
    { t: 4.0, lon: -76.0, lat: 43.2, k: 1.32, ease: 'drift' },          // scène 1 : zoom lent
    { t: 5.2, lon: -77.4, lat: 43.6, k: 1.75, ease: 'move' },           // scène 2 : le plan
    { t: 9.0, lon: -77.4, lat: 43.7, k: 1.85, ease: 'drift' },
    { t: 10.4, lon: -82.75, lat: 42.35, k: 8.5, ease: 'move' },         // scène 3 : Détroit
    { t: 14.0, lon: -82.75, lat: 42.33, k: 9.0, ease: 'drift' },
    { t: 15.3, lon: -79.0, lat: 43.19, k: 24, ease: 'move' },           // scène 4 : Niagara
    { t: 18.0, lon: -79.0, lat: 43.19, k: 25, ease: 'drift' },
    { t: 19.3, lon: -78.15, lat: 43.75, k: 6.2, ease: 'move' },         // scène 5 : York
    { t: 23.0, lon: -78.15, lat: 43.75, k: 6.5, ease: 'drift' },
    { t: 24.6, lon: -74.75, lat: 44.95, k: 6.4, ease: 'move' },         // scène 6 : Montréal
    { t: 28.0, lon: -74.75, lat: 44.95, k: 6.8, ease: 'drift' },
    { t: 31.0, lon: -76.6, lat: 38.7, k: 6.0, ease: 'move' },          // scène 7 : vers Washington
    { t: 34.0, lon: -76.6, lat: 38.7, k: 6.4, ease: 'drift' },
    { t: 36.8, lon: -75.5, lat: 42.6, k: 1.1, ease: 'move' },           // scène 8 : retour vue large
    { t: 40.0, lon: -75.5, lat: 42.8, k: 1.14, ease: 'drift' },
    { t: 45.0, lon: -75.3, lat: 43.8, k: 1.3, ease: 'drift' },          // scène 9
  ];
  const camPts = CAM.map((c) => { const p = P0(c.lon, c.lat); return [p[0], p[1], W / c.k]; });

  function camera(t) {
    if (t <= CAM[0].t) return camPts[0];
    for (let i = 0; i < CAM.length - 1; i++) {
      if (t <= CAM[i + 1].t) {
        const e0 = norm(t, CAM[i].t, CAM[i + 1].t);
        const e = CAM[i + 1].ease === 'move' ? easeInOut(e0) : easeSine(e0);
        return d3.interpolateZoom(camPts[i], camPts[i + 1])(e);
      }
    }
    return camPts[camPts.length - 1];
  }
  let K = 1; // zoom courant
  function applyCamera(t) {
    const [cx, cy, w] = camera(t);
    K = W / w;
    proj.scale(S0 * K).translate([FOCUS.x - cx * K, FOCUS.y - cy * K])
      .clipExtent([[-100, -100], [W + 100, H + 100]]);
  }
  const P = (ll) => proj(ll);

  /* ------------------------------------------------------------------ */
  /* Texture de papier (générée une seule fois, déterministe)            */
  /* ------------------------------------------------------------------ */
  function makePaper() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const rnd = mulberry32(1812);
    g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
    // grosses taches
    for (let i = 0; i < 70; i++) {
      const x = rnd() * W, y = rnd() * H, r = 80 + rnd() * 380;
      const light = rnd() < 0.5;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const al = 0.05 + rnd() * 0.08;
      gr.addColorStop(0, light ? `rgba(255,255,255,${al})` : `rgba(0,0,0,${al})`);
      gr.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // fibres
    g.lineWidth = 1;
    for (let i = 0; i < 900; i++) {
      const x = rnd() * W, y = rnd() * H, l = 10 + rnd() * 40, an = rnd() * Math.PI;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke();
    }
    // grain fin
    const img = g.getImageData(0, 0, W, H), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rnd() - 0.5) * 46;
      d[i] = clamp(d[i] + n, 0, 255); d[i + 1] = clamp(d[i + 1] + n, 0, 255); d[i + 2] = clamp(d[i + 2] + n, 0, 255);
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  function makeVignette() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(W / 2, H * 0.45, H * 0.22, W / 2, H * 0.45, H * 0.72);
    gr.addColorStop(0, 'rgba(10,12,18,0)');
    gr.addColorStop(1, 'rgba(8,10,16,0.78)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    return c;
  }
  let PAPER = null, VIGNETTE = null;

  /* ------------------------------------------------------------------ */
  /* Étiquettes de la carte                                              */
  /* ------------------------------------------------------------------ */
  // type : region | water | city ; k : [zoom min, zoom max] de visibilité
  const LABELS = [
    { n: 'Upper Canada', ll: [-78.6, 45.35], type: 'region', size: 36, k: [0, 3.2] },
    { n: 'Lower Canada', ll: [-75.3, 48.35], type: 'region', size: 36, k: [0, 3.2] },
    { n: 'New Brunswick', ll: [-66.6, 46.65], type: 'region', size: 26, k: [0, 3.2] },
    { n: 'Nova Scotia', ll: [-63.0, 45.2], type: 'region', size: 26, k: [0, 3.2] },
    { n: 'UNITED STATES', ll: [-80.6, 40.2], type: 'region', size: 40, k: [0, 2.4], sp: 6 },
    { n: 'Spanish Florida', ll: [-82.0, 28.9], type: 'region', size: 28, k: [0, 1.6] },
    { n: 'Lake Superior', ll: [-87.6, 47.65], type: 'water', size: 26, k: [0, 3] },
    { n: 'Lake Michigan', ll: [-87.05, 43.6], type: 'water', size: 24, k: [1.6, 3], rot: -88 },
    { n: 'Lake Huron', ll: [-82.35, 44.75], type: 'water', size: 26, k: [1.6, 4] },
    { n: 'Lake Erie', ll: [-81.25, 42.2], type: 'water', size: 26, k: [1.6, 5] },
    { n: 'Lake Ontario', ll: [-77.75, 43.62], type: 'water', size: 26, k: [1.6, 14] },
    { n: 'Lake St. Clair', ll: [-82.6, 42.5], type: 'water', size: 26, k: [6, 99] },
    { n: 'Lake Erie', ll: [-82.6, 41.85], type: 'water', size: 30, k: [6, 99] },
    { n: 'Lake Champlain', ll: [-73.27, 44.45], type: 'water', size: 24, k: [4, 99], rot: -82 },
    { n: 'ATLANTIC OCEAN', ll: [-67.5, 38.0], type: 'water', size: 38, k: [0, 2.5], sp: 8 },
    { n: 'Chesapeake Bay', ll: [-76.05, 37.55], type: 'water', size: 28, k: [3, 99], rot: -70 },
    { n: 'St. Lawrence', ll: [-69.3, 48.55], type: 'water', size: 24, k: [1.6, 3], rot: -32 },
    { n: 'Detroit', ll: [-83.05, 42.33], type: 'city', size: 30, k: [0.8, 99], dx: -14, dy: -12, al: 'right', red: [11.9, 35.6], z: { dx: -58, dy: 0 } },
    { n: 'Amherstburg', ll: [-83.11, 42.10], type: 'city', size: 26, k: [5, 99], dx: -14, dy: 6, al: 'right', brit: true },
    { n: 'York', ll: [-79.38, 43.65], type: 'city', size: 30, k: [0.8, 99], dx: -14, dy: -12, al: 'right', brit: true, z: { dx: 0, dy: -78, al: 'center' } },
    { n: 'Niagara', ll: [-79.07, 43.255], type: 'city', size: 28, k: [5, 99], dx: 14, dy: -16, al: 'left', brit: true },
    { n: 'Niagara River', ll: [-78.98, 43.02], type: 'water', size: 26, k: [14, 99], rot: -72 },
    { n: 'Kingston', ll: [-76.48, 44.23], type: 'city', size: 26, k: [2.5, 99], dx: -12, dy: -12, al: 'right', brit: true },
    { n: 'Sackets Harbor', ll: [-76.12, 43.95], type: 'city', size: 24, k: [4, 99], dx: 24, dy: 44, al: 'right' },
    { n: 'Montreal', ll: [-73.57, 45.5], type: 'city', size: 30, k: [0.8, 99], dx: 14, dy: -12, al: 'left', brit: true, z: { dx: 14, dy: -24 } },
    { n: 'Quebec', ll: [-71.21, 46.81], type: 'city', size: 30, k: [0.8, 99], dx: -12, dy: -16, al: 'right', brit: true },
    { n: 'Halifax', ll: [-63.57, 44.65], type: 'city', size: 28, k: [0.8, 99], dx: 10, dy: 26, al: 'left', brit: true },
    { n: 'Plattsburgh', ll: [-73.45, 44.70], type: 'city', size: 24, k: [4, 99], dx: 12, dy: 18, al: 'left' },
    { n: 'New York', ll: [-74.0, 40.71], type: 'city', size: 26, k: [0.8, 99], dx: 12, dy: 22, al: 'left' },
    { n: 'Boston', ll: [-71.06, 42.36], type: 'city', size: 26, k: [0.8, 99], dx: 12, dy: 18, al: 'left' },
    { n: 'Baltimore', ll: [-76.61, 39.29], type: 'city', size: 26, k: [3, 99], dx: 12, dy: -10, al: 'left' },
    { n: 'Washington', ll: [-77.04, 38.90], type: 'city', size: 30, k: [0.8, 99], dx: -14, dy: 8, al: 'right', z: { dx: -72, dy: 24, al: 'right' } },
  ];

  function kAlpha(rng) {
    const [k0, k1] = rng;
    const fin = k0 <= 0 ? 1 : clamp((K - k0) / (k0 * 0.35));
    const fout = 1 - clamp((K - k1) / (k1 * 0.35));
    return Math.min(fin, fout);
  }
  const labelScale = () => 1 + 0.06 * Math.log2(K);

  function drawLabels(ctx, t) {
    ctx.save();
    ctx.textBaseline = 'middle';
    for (const L of LABELS) {
      const al = kAlpha(L.k) * (L.when ? windowAlpha(t, L.when[0], L.when[1]) : 1);
      if (al <= 0.01) continue;
      const p = P(L.ll);
      if (!p || p[0] < -200 || p[0] > W + 200 || p[1] < -200 || p[1] > H + 200) continue;
      const size = Math.round(L.size * labelScale());
      ctx.globalAlpha = al;
      ctx.font = `italic ${size}px "IM Fell English", Georgia, serif`;
      ctx.letterSpacing = (L.sp || (L.type === 'region' ? 2 : 1)) + 'px';
      if (L.type === 'city') {
        const isRed = L.brit || (L.red && t >= L.red[0] && t <= L.red[1]);
        // point
        ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, Math.PI * 2);
        ctx.fillStyle = isRed ? '#ff5a4a' : '#e8edf5'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#141014'; ctx.stroke();
        // décalage différent quand on est zoomé (pour ne pas être caché par une icône)
        const o = L.z && K > 4 ? Object.assign({}, L, L.z) : L;
        ctx.textAlign = o.al || 'left';
        const x = p[0] + (o.dx ?? 12), y = p[1] + (o.dy ?? 0);
        ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(15,12,14,0.85)';
        ctx.strokeText(L.n, x, y);
        ctx.fillStyle = COL.cream; ctx.fillText(L.n, x, y);
      } else {
        ctx.save();
        ctx.translate(p[0], p[1]);
        if (L.rot) ctx.rotate((L.rot * Math.PI) / 180);
        ctx.textAlign = 'center';
        if (L.type === 'water') {
          ctx.fillStyle = COL.ink;
        } else {
          ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(15,10,12,0.55)';
          ctx.strokeText(L.n, 0, 0);
          ctx.fillStyle = 'rgba(248,236,210,0.92)';
        }
        ctx.fillText(L.n, 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.letterSpacing = '0px';
  }

  /* ------------------------------------------------------------------ */
  /* Flèches                                                             */
  /* ------------------------------------------------------------------ */
  // from/to en [lon, lat]; bend = courbure (fraction de la longueur, + = à gauche)
  const ARROWS = [
    // Scène 2 — le plan américain
    { from: [-85.6, 40.5], to: [-81.5, 43.1], bend: 0.2, c: 'blue', t0: 5.3, d: 1.1, out: 8.9, w: 30 },
    { from: [-77.4, 41.9], to: [-80.1, 43.45], bend: -0.25, c: 'blue', t0: 5.7, d: 1.1, out: 8.9, w: 30 },
    { from: [-75.6, 42.6], to: [-76.75, 44.75], bend: -0.2, c: 'blue', t0: 6.1, d: 1.1, out: 8.9, w: 30 },
    { from: [-74.1, 42.2], to: [-73.55, 45.75], bend: 0.12, c: 'blue', t0: 6.5, d: 1.2, out: 8.9, w: 30 },
    // Scène 3 — Détroit : Hull entre au Haut-Canada, puis Brock & Tecumseh contre-attaquent
    { from: [-83.25, 42.25], to: [-82.65, 42.27], bend: 0.35, c: 'blue', t0: 9.9, d: 0.9, out: 11.3, w: 24, retract: [11.0, 0.55] },
    { from: [-82.85, 41.98], to: [-83.07, 42.32], bend: 0.3, c: 'red', t0: 10.9, d: 1.0, out: 13.6, w: 28 },
    // Scène 4 — Queenston Heights
    { from: [-78.82, 43.08], to: [-79.03, 43.158], bend: -0.25, c: 'blue', t0: 15.2, d: 0.9, out: 17.4, w: 26, retract: [16.7, 0.5] },
    { from: [-79.13, 43.27], to: [-79.065, 43.168], bend: 0.35, c: 'red', t0: 15.9, d: 0.9, out: 17.6, w: 28 },
    // Scène 5 — raid sur York (flotte partie de Sackets Harbor)
    { from: [-76.2, 43.88], to: [-79.25, 43.6], bend: 0.18, c: 'blue', t0: 19.4, d: 1.5, out: 22.6, w: 24 },
    // Scène 6 — campagne contre Montréal (1813)
    { from: [-76.05, 44.0], to: [-75.25, 44.86], bend: -0.12, c: 'blue', t0: 24.4, d: 1.3, out: 27.8, w: 24, stop: true },
    { from: [-73.55, 44.55], to: [-73.9, 45.17], bend: 0.3, c: 'blue', t0: 24.6, d: 1.3, out: 27.8, w: 24, stop: true },
    { from: [-76.35, 44.35], to: [-75.2, 44.97], bend: 0.18, c: 'red', t0: 25.2, d: 0.75, out: 27.8, w: 26 },
    { from: [-73.62, 45.45], to: [-73.88, 45.3], bend: 0.35, c: 'red', t0: 25.25, d: 0.7, out: 27.8, w: 26 },
    // Scène 7 — Chesapeake → Washington (1814)
    { from: [-75.2, 36.9], to: [-76.95, 38.84], bend: -0.22, c: 'red', t0: 29.6, d: 1.6, out: 33.6, w: 30 },
  ];

  function quad(p0, c, p1, s) {
    const u = 1 - s;
    return [u * u * p0[0] + 2 * u * s * c[0] + s * s * p1[0], u * u * p0[1] + 2 * u * s * c[1] + s * s * p1[1]];
  }

  function drawArrow(ctx, A, t) {
    let prog = easeInOut(norm(t, A.t0, A.t0 + A.d));
    if (A.stop) prog = norm(t, A.t0, A.t0 + A.d) < 1 ? easeOut(norm(t, A.t0, A.t0 + A.d)) * 1 : 1; // arrive vite et s'arrête net
    if (A.retract) prog *= 1 - A.retract[1] * easeInOut(norm(t, A.retract[0], A.retract[0] + 0.6));
    const alpha = 1 - clamp((t - A.out) / 0.45);
    if (prog <= 0.001 || alpha <= 0) return;
    const p0 = P(A.from), p1 = P(A.to);
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy);
    const c = [(p0[0] + p1[0]) / 2 - dy * A.bend, (p0[1] + p1[1]) / 2 + dx * A.bend];
    // échantillonnage
    const N = 80, pts = [];
    for (let i = 0; i <= N; i++) pts.push(quad(p0, c, p1, (i / N) * prog));
    // longueur cumulée
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = acc[acc.length - 1];
    const w = A.w;
    const headL = Math.min(w * 2.1, total * 0.6), headW = w * 1.25;
    // corps : demi-largeur croissante (effet "fuseau"), s'arrête à la base de la pointe
    const left = [], right = [];
    let tipDir = [1, 0];
    for (let i = 0; i < pts.length; i++) {
      if (acc[i] > total - headL * 0.85 && i > 0) break;
      const a2 = pts[Math.max(0, i - 1)], b2 = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b2[0] - a2[0], ty = b2[1] - a2[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const hw = (w / 2) * (0.45 + 0.55 * (acc[i] / Math.max(total, 1)));
      left.push([pts[i][0] - ty * hw, pts[i][1] + tx * hw]);
      right.push([pts[i][0] + ty * hw, pts[i][1] - tx * hw]);
    }
    const tip = pts[pts.length - 1];
    { const q = pts[Math.max(0, pts.length - 4)]; let tx = tip[0] - q[0], ty = tip[1] - q[1]; const tl = Math.hypot(tx, ty) || 1; tipDir = [tx / tl, ty / tl]; }
    const base = [tip[0] - tipDir[0] * headL, tip[1] - tipDir[1] * headL];
    const nx = -tipDir[1], ny = tipDir[0];
    const shape = [];
    left.forEach((p) => shape.push(p));
    shape.push([base[0] + nx * (w / 2), base[1] + ny * (w / 2)]);
    shape.push([base[0] + nx * headW, base[1] + ny * headW]);
    shape.push(tip);
    shape.push([base[0] - nx * headW, base[1] - ny * headW]);
    shape.push([base[0] - nx * (w / 2), base[1] - ny * (w / 2)]);
    right.reverse().forEach((p) => shape.push(p));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    shape.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7; ctx.strokeStyle = A.c === 'blue' ? COL.blueDark : COL.redDark; ctx.stroke();
    ctx.shadowColor = 'transparent';
    const gr = ctx.createLinearGradient(p0[0], p0[1], tip[0], tip[1]);
    if (A.c === 'blue') { gr.addColorStop(0, '#2a62c9'); gr.addColorStop(1, '#5aa2ff'); }
    else { gr.addColorStop(0, '#b81e18'); gr.addColorStop(1, '#ff4a3a'); }
    ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Icônes : batailles (épées croisées), flammes, onde de choc          */
  /* ------------------------------------------------------------------ */
  const ICONS = [
    { type: 'battle', ll: [-83.05, 42.33], t0: 11.85, out: 13.8, r: 44 },                     // Détroit
    { type: 'ring', ll: [-83.05, 42.33], t0: 11.9, out: 13.8, color: '#ff4a3a' },
    { type: 'battle', ll: [-79.05, 43.16], t0: 16.75, out: 17.8, r: 44, label: 'Queenston Heights', ldx: -60, ldy: 82 },
    { type: 'fire', ll: [-79.38, 43.65], t0: 20.6, out: 22.8, r: 46 },                        // York
    { type: 'battle', ll: [-75.15, 44.91], t0: 25.95, out: 27.8, r: 40, label: "Crysler's Farm", ldy: -70 },
    { type: 'battle', ll: [-73.93, 45.23], t0: 25.95, out: 27.8, r: 40, label: 'Châteauguay', ldx: -40, ldy: 72 },
    { type: 'fire', ll: [-77.04, 38.90], t0: 31.2, out: 34.2, r: 80 },                        // Washington
    { type: 'ring', ll: [-77.04, 38.90], t0: 31.2, out: 33.6, color: '#ffae3a' },
  ];

  function drawSwords(ctx, r) {
    // deux épées croisées dans un médaillon
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#1b1712'; ctx.fill();
    ctx.lineWidth = r * 0.12; ctx.strokeStyle = COL.cream; ctx.stroke();
    for (const s of [1, -1]) {
      ctx.save();
      ctx.scale(s, 1);
      ctx.rotate(Math.PI / 4);
      const L = r * 1.25;
      ctx.fillStyle = COL.cream;
      // lame
      ctx.beginPath();
      ctx.moveTo(-r * 0.075, L * 0.18);
      ctx.lineTo(-r * 0.075, -L * 0.52);
      ctx.lineTo(0, -L * 0.66);
      ctx.lineTo(r * 0.075, -L * 0.52);
      ctx.lineTo(r * 0.075, L * 0.18);
      ctx.closePath(); ctx.fill();
      // garde
      ctx.fillRect(-r * 0.3, L * 0.18, r * 0.6, r * 0.1);
      // poignée
      ctx.fillRect(-r * 0.055, L * 0.18 + r * 0.1, r * 0.11, r * 0.28);
      // pommeau
      ctx.beginPath(); ctx.arc(0, L * 0.18 + r * 0.43, r * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawFlame(ctx, r, t) {
    const f1 = Math.sin(t * 17) * 0.06 + Math.sin(t * 29 + 1) * 0.04;
    const f2 = Math.sin(t * 13 + 2) * 0.08;
    // lueur
    const glow = ctx.createRadialGradient(0, -r * 0.3, 0, 0, -r * 0.3, r * 2.2);
    glow.addColorStop(0, 'rgba(255,170,60,0.55)');
    glow.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -r * 0.3, r * 2.2, 0, Math.PI * 2); ctx.fill();
    const layer = (s, c1, c2, sway) => {
      ctx.save(); ctx.scale(s, s * (1 + f1));
      const g = ctx.createLinearGradient(0, r * 0.5, 0, -r * 1.4);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.55);
      ctx.bezierCurveTo(-r * 0.75, r * 0.5, -r * 0.85, -r * 0.2, -r * 0.35, -r * 0.65);
      ctx.bezierCurveTo(-r * 0.3, -r * 0.3, -r * 0.1, -r * 0.35, -r * 0.12, -r * 0.6);
      ctx.bezierCurveTo(-r * 0.1, -r * 0.95, r * (0.1 + sway), -r * 1.2, r * (0.05 + sway), -r * 1.45);
      ctx.bezierCurveTo(r * 0.55, -r * 1.05, r * 0.85, -r * 0.5, r * 0.62, -r * 0.05);
      ctx.bezierCurveTo(r * 0.7, r * 0.3, r * 0.45, r * 0.52, 0, r * 0.55);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 10;
    ctx.lineWidth = 6; ctx.strokeStyle = '#2a0a02';
    layer(1, '#d8280c', '#ff7b1c', f2 * 0.4);
    ctx.restore();
    layer(0.68, '#ff8a1e', '#ffd34a', -f2 * 0.3);
    layer(0.36, '#ffe07a', '#fff6c8', f2 * 0.2);
  }

  // Étincelles quand une bataille apparaît
  function drawSparks(ctx, age, r, seed) {
    if (age < 0 || age > 0.9) return;
    const rnd = mulberry32(seed * 977 + 13);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const an = rnd() * Math.PI * 2, sp = 260 + rnd() * 520, life = 0.35 + rnd() * 0.5;
      if (age > life) continue;
      const k2 = age / life;
      const d1 = r * 0.6 + sp * age * (1 - 0.45 * k2), d0 = Math.max(r * 0.5, d1 - 40 * (1 - k2));
      ctx.strokeStyle = `rgba(255,${180 + Math.floor(rnd() * 70)},90,${1 - k2})`;
      ctx.lineWidth = 4 * (1 - k2) + 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(an) * d0, Math.sin(an) * d0 + 60 * age * age);
      ctx.lineTo(Math.cos(an) * d1, Math.sin(an) * d1 + 60 * age * age);
      ctx.stroke();
    }
    // onde blanche
    const e = clamp(age / 0.45);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath(); ctx.arc(0, 0, r + e * r * 2.6, 0, Math.PI * 2);
    ctx.lineWidth = 8 * (1 - e); ctx.strokeStyle = `rgba(255,255,255,${0.85 * (1 - e)})`; ctx.stroke();
    ctx.restore();
  }

  // Fumée qui monte derrière les flammes (particules déterministes)
  function drawSmoke(ctx, t, I) {
    const rnd = mulberry32(Math.round(I.t0 * 100));
    const rate = 14, life = 2.6, S = I.r / 46;
    const n = Math.floor((t - I.t0) * rate);
    for (let i = Math.max(0, n - Math.ceil(life * rate)); i <= n; i++) {
      const r2 = mulberry32(i * 31 + Math.round(I.t0 * 100));
      const age = t - (I.t0 + i / rate);
      if (age < 0 || age > life) continue;
      const k2 = age / life;
      const x = (r2() - 0.5) * 30 * S + Math.sin(age * 1.5 + i) * 14 * S + age * 26 * S;
      const y = -I.r * 0.9 - age * 95 * S;
      const rad = (18 + age * 34) * S * (0.8 + r2() * 0.4);
      ctx.fillStyle = `rgba(40,36,34,${0.32 * (1 - k2) * Math.min(1, age * 4)})`;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
    void rnd;
  }

  // Braises qui s'envolent
  function drawEmbers(ctx, t, I) {
    const rate = 22, life = 1.4, S = I.r / 46;
    const n = Math.floor((t - I.t0) * rate);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = Math.max(0, n - Math.ceil(life * rate)); i <= n; i++) {
      const r2 = mulberry32(i * 17 + 7 + Math.round(I.t0 * 10));
      const age = t - (I.t0 + i / rate);
      if (age < 0 || age > life) continue;
      const k2 = age / life;
      const x = (r2() - 0.5) * I.r * 1.1 + Math.sin(age * 6 + i) * 10 * S + age * 20 * S;
      const y = -I.r * 0.4 - age * (110 + r2() * 90) * S;
      ctx.fillStyle = `rgba(255,${150 + Math.floor(r2() * 90)},60,${1 - k2})`;
      ctx.beginPath(); ctx.arc(x, y, (2 + r2() * 3) * S * (1 - k2 * 0.5), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawIcons(ctx, t) {
    for (const I of ICONS) {
      if (t < I.t0) continue;
      const alpha = 1 - clamp((t - I.out) / 0.4);
      if (alpha <= 0) continue;
      const p = P(I.ll);
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.globalAlpha = alpha;
      if (I.type === 'ring') {
        for (let j = 0; j < 2; j++) {
          const e = norm(t, I.t0 + j * 0.25, I.t0 + j * 0.25 + 0.9);
          if (e <= 0 || e >= 1) continue;
          ctx.beginPath(); ctx.arc(0, 0, 30 + e * 170, 0, Math.PI * 2);
          ctx.lineWidth = 10 * (1 - e); ctx.strokeStyle = I.color; ctx.globalAlpha = alpha * (1 - e); ctx.stroke();
        }
      } else {
        const e = norm(t, I.t0, I.t0 + 0.38);
        const s = e < 1 ? Math.max(0, easeBack(e, 2.6)) : 1;
        ctx.scale(s, s);
        if (I.type === 'battle') {
          ctx.save(); ctx.scale(1 / Math.max(s, 0.01), 1 / Math.max(s, 0.01));
          drawSparks(ctx, t - I.t0, I.r, ICONS.indexOf(I));
          // halo qui respire
          const br = 0.5 + 0.5 * Math.sin((t - I.t0) * 5);
          const hg = ctx.createRadialGradient(0, 0, I.r * 0.8, 0, 0, I.r * 1.9);
          hg.addColorStop(0, `rgba(255,90,60,${0.35 + 0.25 * br})`); hg.addColorStop(1, 'rgba(255,90,60,0)');
          ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, I.r * 1.9, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
          drawSwords(ctx, I.r);
        } else {
          ctx.save(); ctx.scale(1 / Math.max(s, 0.01), 1 / Math.max(s, 0.01));
          drawSmoke(ctx, t, I);
          ctx.restore();
          drawFlame(ctx, I.r, t);
          ctx.save(); ctx.scale(1 / Math.max(s, 0.01), 1 / Math.max(s, 0.01));
          drawEmbers(ctx, t, I);
          ctx.restore();
        }
        if (I.label) {
          ctx.shadowColor = 'transparent';
          ctx.font = 'italic 34px "IM Fell English", Georgia, serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(12,10,10,0.9)';
          ctx.strokeText(I.label, I.ldx || 0, I.ldy); ctx.fillStyle = '#fff3d6'; ctx.fillText(I.label, I.ldx || 0, I.ldy);
        }
      }
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Gros textes                                                         */
  /* ------------------------------------------------------------------ */
  const TEXTS = [
    { t0: 0.25, t1: 2.25, text: '1812', size: 300 },
    { t0: 2.3, t1: 4.75, text: 'LES ÉTATS-UNIS PENSAIENT QUE CE SERAIT *FACILE...*' },
    { t0: 5.3, t1: 8.85, text: 'LE PLAN : PRENDRE LE *CANADA*' },
    { t0: 10.4, t1: 13.85, text: 'AOÛT 1812 : *DÉTROIT* TOMBE', sub: 'Isaac Brock et Tecumseh' },
    { t0: 15.0, t1: 17.85, text: 'OCTOBRE 1812 : *QUEENSTON HEIGHTS*', sub: 'Les Américains sont repoussés' },
    { t0: 19.5, t1: 22.85, text: '1813 : LES AMÉRICAINS BRÛLENT *YORK*', sub: "(Toronto aujourd'hui)" },
    { t0: 25.0, t1: 27.85, text: '*MONTRÉAL* EST SAUVÉE', sub: 'Châteauguay et Crysler’s Farm, 1813' },
    { t0: 30.4, t1: 33.85, text: '1814 : LES BRITANNIQUES BRÛLENT *WASHINGTON*', sub: 'Même la Maison-Blanche' },
    { t0: 34.4, t1: 37.0, text: 'TRAITÉ DE *GAND* – DÉCEMBRE 1814' },
    { t0: 37.15, t1: 40.2, text: 'RÉSULTAT : *AUCUNE* FRONTIÈRE NE CHANGE' },
    { t0: 40.7, t1: 46, text: 'LE CANADA EST RESTÉ LE *CANADA*', flag: true },
  ];
  const FONT_BIG = '"Bebas Neue", Impact, "Arial Black", sans-serif';
  const layoutCache = new Map();

  function wrap(ctx, text, size) {
    ctx.font = `${size}px ${FONT_BIG}`;
    const words = text.split(' ');
    const lines = []; let cur = '';
    for (const w0 of words) {
      const test = cur ? cur + ' ' + w0 : w0;
      if (ctx.measureText(test).width <= TEXT_MAXW || !cur) cur = test;
      else { lines.push(cur); cur = w0; }
    }
    if (cur) lines.push(cur);
    // évite qu'un ":" ou "–" commence une ligne
    for (let i = 1; i < lines.length; i++) {
      if (/^[:–]/.test(lines[i])) {
        const parts = lines[i].split(' ');
        lines[i - 1] += ' ' + parts.shift();
        lines[i] = parts.join(' ');
      }
    }
    return lines.filter(Boolean);
  }

  // Les mots entre *étoiles* sont en jaune.
  function parse(text) {
    const raw = text.split(' ');
    let on = false;
    const words = raw.map((w) => {
      if (w.startsWith('*')) on = true;
      const hl = on;
      if (w.endsWith('*')) on = false;
      return { w: w.replace(/\*/g, ''), hl };
    });
    return words;
  }

  function layout(ctx, T) {
    if (layoutCache.has(T.text)) return layoutCache.get(T.text);
    const words = parse(T.text);
    const plain = words.map((x) => x.w).join(' ');
    let res;
    for (let size = T.size || 158; size >= 70; size -= 4) {
      const lines = wrap(ctx, plain, size);
      ctx.font = `${size}px ${FONT_BIG}`;
      const ok = lines.length <= 3 && lines.every((l) => ctx.measureText(l).width <= TEXT_MAXW);
      if (ok) { res = { size, lines }; break; }
    }
    if (!res) res = { size: 70, lines: wrap(ctx, plain, 70) };
    // position de chaque mot
    ctx.font = `${res.size}px ${FONT_BIG}`;
    const sp = ctx.measureText(' ').width;
    let idx = 0;
    res.rows = res.lines.map((line) => {
      const lw = ctx.measureText(line).width;
      let x = -lw / 2;
      return line.split(' ').map((w) => {
        const ww = ctx.measureText(w).width;
        const o = { w, cx: x + ww / 2, hl: words[idx] ? words[idx].hl : false, i: idx };
        idx++; x += ww + sp;
        return o;
      });
    });
    res.n = idx;
    layoutCache.set(T.text, res);
    return res;
  }

  function drawStrokedText(ctx, str, x, y, size, fill, strokeW) {
    ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = size * 0.18; ctx.shadowOffsetY = size * 0.06;
    ctx.lineWidth = strokeW; ctx.strokeStyle = '#000';
    ctx.strokeText(str, x, y);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = fill; ctx.fillText(str, x, y);
  }

  const WORD_GAP = 0.075; // délai entre deux mots (effet "mot par mot")

  function drawTexts(ctx, t) {
    for (const T of TEXTS) {
      if (t < T.t0 || t > T.t1 + 0.3) continue;
      const L = layout(ctx, T);
      const eout = norm(t, T.t1, T.t1 + 0.25);
      const gAlpha = 1 - eout;
      if (gAlpha <= 0) continue;
      const lh = L.size * 0.98;
      const subSize = 58;
      const blockH = lh * L.rows.length + (T.sub ? subSize * 1.3 : 0) + (T.flag ? 170 : 0);
      ctx.save();
      ctx.translate(TEXT_X, TEXT_Y);
      ctx.scale(1 + 0.08 * eout, 1 + 0.08 * eout);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let y = -blockH / 2 + lh / 2;
      ctx.font = `${L.size}px ${FONT_BIG}`;
      for (const row of L.rows) {
        for (const W0 of row) {
          const tw = T.t0 + W0.i * WORD_GAP;
          const e = norm(t, tw, tw + 0.22);
          if (e <= 0) continue;
          const sc = e < 1 ? lerp(1.7, 1, easeBack(e, 2.0)) : 1;
          ctx.save();
          ctx.globalAlpha = gAlpha * clamp(e * 4);
          ctx.translate(W0.cx, y);
          ctx.scale(sc, sc);
          ctx.rotate((1 - Math.min(1, e)) * (W0.i % 2 ? 0.12 : -0.12));
          drawStrokedText(ctx, W0.w, 0, 0, L.size, W0.hl ? '#FFD23F' : '#ffffff', Math.max(10, L.size * 0.13));
          ctx.restore();
        }
        y += lh;
      }
      const tEnd = T.t0 + L.n * WORD_GAP + 0.15;
      if (T.sub) {
        const es = norm(t, tEnd, tEnd + 0.25);
        ctx.globalAlpha = gAlpha * es;
        ctx.save();
        ctx.translate(0, y - lh / 2 + subSize * 0.85 + (1 - easeOut(es)) * 30);
        ctx.font = `${subSize}px ${FONT_BIG}`;
        ctx.letterSpacing = '2px';
        // bandeau derrière le sous-titre
        const sw = ctx.measureText(T.sub).width + 50;
        ctx.fillStyle = 'rgba(10,8,6,0.55)';
        ctx.beginPath(); ctx.roundRect(-sw / 2, -subSize * 0.62, sw, subSize * 1.2, 12); ctx.fill();
        drawStrokedText(ctx, T.sub, 0, 0, subSize, '#FFD98A', 8);
        ctx.letterSpacing = '0px';
        ctx.restore();
      }
      if (T.flag) {
        const ef = norm(t, tEnd + 0.1, tEnd + 0.5);
        if (ef > 0) {
          const s2 = ef < 1 ? Math.max(0, easeBack(ef, 2.4)) : 1;
          const wob = Math.sin((t - T.t0) * 3) * 0.05;
          ctx.globalAlpha = gAlpha;
          ctx.save();
          ctx.translate(0, y - lh / 2 + 95);
          ctx.rotate(wob);
          ctx.scale(s2, s2);
          // halo lumineux derrière le drapeau
          const hg = ctx.createRadialGradient(0, 0, 10, 0, 0, 170);
          hg.addColorStop(0, 'rgba(255,240,200,0.55)'); hg.addColorStop(1, 'rgba(255,240,200,0)');
          ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, 170, 0, Math.PI * 2); ctx.fill();
          ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
          ctx.font = '150px "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Emoji", sans-serif';
          ctx.fillText('🇨🇦', 0, 0);
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Frise chronologique (en haut)                                       */
  /* ------------------------------------------------------------------ */
  const STOPS = [
    { t: 0.0, label: '1812' },
    { t: 18.3, label: '1813' },
    { t: 28.3, label: '1814' },
    { t: 34.3, label: 'PAIX' },
  ];
  const TL = { x0: 150, x1: 780, y: 290 };
  function drawTimeline(ctx, t) {
    const a = clamp((t - 1.3) / 0.5);
    if (a <= 0) return;
    const n = STOPS.length - 1;
    const xs = STOPS.map((_, i) => TL.x0 + (i * (TL.x1 - TL.x0)) / n);
    // position du curseur (glisse en douceur pendant 0,8 s à chaque nouvelle année)
    let pos = 0;
    for (let i = 1; i < STOPS.length; i++) pos += easeInOut(norm(t, STOPS[i].t - 0.4, STOPS[i].t + 0.4));
    const xm = TL.x0 + (pos / n) * (TL.x1 - TL.x0);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.lineCap = 'round';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,8,6,0.65)';
    ctx.beginPath(); ctx.moveTo(TL.x0, TL.y); ctx.lineTo(TL.x1, TL.y); ctx.stroke();
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(244,231,200,0.35)';
    ctx.beginPath(); ctx.moveTo(TL.x0, TL.y); ctx.lineTo(TL.x1, TL.y); ctx.stroke();
    const grd = ctx.createLinearGradient(TL.x0, 0, TL.x1, 0);
    grd.addColorStop(0, '#ff6b4a'); grd.addColorStop(1, '#ffd23f');
    ctx.lineWidth = 6; ctx.strokeStyle = grd;
    ctx.beginPath(); ctx.moveTo(TL.x0, TL.y); ctx.lineTo(xm, TL.y); ctx.stroke();
    ctx.font = `44px ${FONT_BIG}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.letterSpacing = '2px';
    STOPS.forEach((S, i) => {
      const reached = pos >= i - 0.02;
      const e = i === 0 ? 1 : norm(t, S.t, S.t + 0.35);
      const r = reached ? 11 + 6 * (e < 1 ? Math.sin(e * Math.PI) : 0) : 8;
      ctx.beginPath(); ctx.arc(xs[i], TL.y, r, 0, Math.PI * 2);
      ctx.fillStyle = reached ? '#ffd23f' : '#3b3530'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#100c08'; ctx.stroke();
      ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(S.label, xs[i], TL.y - 42);
      ctx.fillStyle = reached ? '#fff' : 'rgba(255,255,255,0.45)';
      ctx.fillText(S.label, xs[i], TL.y - 42);
    });
    // curseur lumineux
    const g2 = ctx.createRadialGradient(xm, TL.y, 0, xm, TL.y, 34);
    g2.addColorStop(0, 'rgba(255,230,150,0.9)'); g2.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(xm, TL.y, 34, 0, Math.PI * 2); ctx.fill();
    ctx.letterSpacing = '0px';
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Légende (en haut à gauche)                                          */
  /* ------------------------------------------------------------------ */
  function drawLegend(ctx, t) {
    const a = clamp((t - 0.5) / 0.6);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a * 0.95;
    const x = 44, y = 1478, w = 430, h = 118;
    ctx.fillStyle = 'rgba(16,14,12,0.62)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(244,231,200,0.45)'; ctx.stroke();
    ctx.font = 'italic 31px "IM Fell English", Georgia, serif';
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const rows = [[COL.canada, 'British North America'], [COL.usa, 'United States']];
    rows.forEach(([c, n], i) => {
      const yy = y + 34 + i * 50;
      ctx.fillStyle = c; ctx.fillRect(x + 22, yy - 14, 40, 28);
      ctx.strokeStyle = 'rgba(244,231,200,0.8)'; ctx.lineWidth = 2; ctx.strokeRect(x + 22, yy - 14, 40, 28);
      ctx.fillStyle = COL.cream; ctx.fillText(n, x + 80, yy + 2);
    });
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Rendu d'une image                                                   */
  /* ------------------------------------------------------------------ */
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); // rendu CPU : beaucoup plus rapide en mode "headless"

  // Chocs : tremblement de caméra + flash (batailles et incendies)
  const IMPACTS = ICONS.filter((I) => I.type === 'battle' || I.type === 'fire')
    .map((I) => ({ t: I.t0, amp: I.type === 'fire' ? (I.r > 60 ? 26 : 14) : 18, flash: I.type === 'fire' ? 'rgba(255,150,60,' : 'rgba(255,255,255,' }))
    .filter((v, i, arr) => arr.findIndex((o) => Math.abs(o.t - v.t) < 0.01) === i);
  function shake(t) {
    let x = 0, y = 0;
    for (const im of IMPACTS) {
      const dt = t - im.t;
      if (dt < 0 || dt > 0.7) continue;
      const a = im.amp * Math.exp(-dt * 7);
      x += a * Math.sin(dt * 61); y += a * Math.cos(dt * 47);
    }
    return [x, y];
  }
  function drawFlash(ctx, t) {
    for (const im of IMPACTS) {
      const dt = t - im.t;
      if (dt < 0 || dt > 0.4) continue;
      ctx.fillStyle = im.flash + (0.38 * Math.exp(-dt * 11)) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }
  function makeGrain() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const img = g.createImageData(256, 256), d = img.data, rnd = mulberry32(99);
    for (let i = 0; i < d.length; i += 4) { const v = rnd() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    g.putImageData(img, 0, 0);
    return c;
  }
  let GRAIN = null, GRAIN_PAT = null;

  function render(t) {
    t = clamp(t, 0, DURATION);
    applyCamera(t);
    path.context(ctx);
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    // 1) Eau
    ctx.fillStyle = COL.water; ctx.fillRect(0, 0, W, H);
    const [shx, shy] = shake(t);
    ctx.save();
    ctx.translate(shx, shy);

    // 2) Graticule discret
    ctx.beginPath(); path(graticule);
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(40,60,80,0.16)'; ctx.stroke();

    // 3) "Lignes d'eau" façon carte ancienne autour des côtes
    ctx.beginPath(); path(allLand);
    for (const [lw, al] of [[30, 0.06], [18, 0.08], [9, 0.12]]) {
      ctx.lineWidth = lw; ctx.strokeStyle = `rgba(35,60,80,${al})`; ctx.stroke();
    }

    // 4) Terres
    ctx.beginPath(); path(others); ctx.fillStyle = COL.other; ctx.fill();
    ctx.beginPath(); path(usa); ctx.fillStyle = COL.usa; ctx.fill();
    ctx.beginPath(); path(florida); ctx.fillStyle = COL.other; ctx.fill();  // Floride espagnole en 1812

    // Canada (avec lueur à la fin)
    const glow = clamp((t - 40.3) / 1.2);
    ctx.save();
    ctx.beginPath(); path(canada);
    if (glow > 0) {
      const pulse = 0.65 + 0.35 * Math.sin((t - 40.3) * 3.2);
      ctx.shadowColor = `rgba(255,70,50,${0.9 * glow})`; ctx.shadowBlur = 40 * glow * pulse + 10;
      const mix = d3.interpolateRgb(COL.canada, '#B3261E')(glow * (0.5 + 0.5 * pulse));
      ctx.fillStyle = mix;
    } else ctx.fillStyle = COL.canada;
    ctx.fill();
    ctx.restore();

    // Michigan (territoire) passe aux Britanniques après Détroit, rendu au traité
    const mi = 1 - clamp((t - 35.2) / 1.6);
    const spread = easeOut(norm(t, 11.95, 13.1));
    if (spread > 0 && mi > 0) {
      ctx.save(); ctx.globalAlpha = mi;
      ctx.beginPath(); path(michigan); ctx.clip();
      const pd = P([-83.05, 42.33]);
      ctx.beginPath(); ctx.arc(pd[0], pd[1], spread * 1600, 0, Math.PI * 2);
      ctx.fillStyle = COL.canada; ctx.fill();
      ctx.restore();
      ctx.save(); ctx.globalAlpha = mi * spread;
      ctx.beginPath(); path(michigan);
      ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.strokeStyle = 'rgba(255,190,170,0.7)'; ctx.stroke();
      ctx.restore();
    }

    // 5) Lacs
    ctx.beginPath(); path(G.lakes); ctx.fillStyle = COL.water; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(25,30,40,0.55)'; ctx.stroke();

    // 6) Rivières
    ctx.beginPath(); path(G.rivers);
    ctx.lineWidth = Math.min(5, 1.2 * Math.sqrt(K)); ctx.strokeStyle = 'rgba(156,184,201,0.85)'; ctx.lineCap = 'round'; ctx.stroke();

    // 7) Côtes & frontières
    ctx.beginPath(); path(allLand); ctx.lineWidth = 1.4; ctx.strokeStyle = COL.coast; ctx.stroke();
    ctx.beginPath(); path(G.caninner); ctx.setLineDash([6, 6]); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(246,230,205,0.45)'; ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); path(G.borders); ctx.lineWidth = 1.8; ctx.strokeStyle = COL.border; ctx.stroke();
    // Scène 8 : la frontière brille (retour au statu quo)
    const bg = windowAlpha(t, 37.3, 39.9, 0.5, 0.8);
    if (bg > 0) {
      ctx.save();
      ctx.beginPath(); path(G.uscan);
      ctx.shadowColor = `rgba(255,245,220,${bg})`; ctx.shadowBlur = 18;
      ctx.lineWidth = 4.5; ctx.strokeStyle = `rgba(255,250,235,${bg})`;
      ctx.setLineDash([16, 10]); ctx.lineDashOffset = -t * 40; ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // fin du tremblement (carte)

    // 8) Texture papier + teinte sépia
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.55; ctx.drawImage(PAPER, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(214,196,160,0.35)'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // 9) Étiquettes, flèches, icônes
    ctx.save();
    ctx.translate(shx, shy);
    drawLabels(ctx, t);
    for (const A of ARROWS) drawArrow(ctx, A, t);
    drawIcons(ctx, t);
    ctx.restore();
    drawFlash(ctx, t);

    // 10) Vignette sombre + légende
    ctx.drawImage(VIGNETTE, 0, 0);
    drawLegend(ctx, t);
    drawTimeline(ctx, t);

    // grain de film animé (change à chaque image)
    const fr = Math.floor(Math.round(t * FPS) / 2); // change toutes les 2 images (fichier plus léger)
    const gr = mulberry32(fr + 1);
    GRAIN_PAT.setTransform(new DOMMatrix().translate(gr() * 256, gr() * 256));
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = GRAIN_PAT; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // 11) Gros textes
    drawTexts(ctx, t);
    ctx.restore();
  }

  const ready = (async () => {
    await Promise.all([
      document.fonts.load('100px "Bebas Neue"', 'AÉÛ'),
      document.fonts.load('italic 30px "IM Fell English"', 'Lake'),
    ]);
    await document.fonts.ready;
    PAPER = makePaper();
    VIGNETTE = makeVignette();
    GRAIN = makeGrain();
    GRAIN_PAT = ctx.createPattern(GRAIN, 'repeat');
    render(0);
  })();

  // Liste des moments clés, utilisée pour fabriquer les effets sonores (son.py)
  function events() {
    const ev = [];
    for (let i = 1; i < CAM.length; i++) if (CAM[i].ease === 'move') ev.push({ type: 'whoosh', t: CAM[i - 1].t, d: CAM[i].t - CAM[i - 1].t });
    for (const T of TEXTS) ev.push({ type: 'punch', t: T.t0, big: !!T.size });
    for (const A of ARROWS) ev.push({ type: 'swoosh', t: A.t0, d: A.d });
    for (const I of ICONS) {
      if (I.type === 'battle') ev.push({ type: 'boom', t: I.t0 });
      if (I.type === 'fire') ev.push({ type: 'fire', t: I.t0, d: I.out + 0.4 - I.t0, big: I.r > 60 });
    }
    for (let i = 1; i < STOPS.length; i++) ev.push({ type: 'tick', t: STOPS[i].t });
    const fl = TEXTS.find((T) => T.flag);
    if (fl) ev.push({ type: 'chime', t: fl.t0 + 0.9 });
    return ev.sort((a, b) => a.t - b.t);
  }

  window.VIDEO = { events, W, H, FPS, DURATION, render, ready, canvas, SAFE_RIGHT, SAFE_BOTTOM };
})();
