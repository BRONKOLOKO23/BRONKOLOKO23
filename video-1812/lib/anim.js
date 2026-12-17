/* =====================================================================
   LA GUERRE DE 1812 — animation de carte (canvas 1080x1920, 30 i/s)
   Tout est "déterministe" : render(t) dessine exactement l'image du
   temps t (en secondes). La page de prévisualisation et le script
   d'export utilisent la même fonction.
   ===================================================================== */
(function () {
  'use strict';

  const W = 1080, H = 1920, FPS = 30, DURATION = 70;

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
  const pathMain = d3.geoPath(proj);

  // Images-clés de la caméra : centre (lon, lat) + zoom k (1 = vue large).
  // ease : 'move' = mouvement fluide, 'drift' = dérive lente.
  const CAM = [
    { t: 4.6, lon: -75.5, lat: 42.6, k: 1.1 },                          // fin du globe -> vue large
    { t: 9.0, lon: -76.0, lat: 43.2, k: 1.32, ease: 'drift' },
    { t: 10.2, lon: -77.4, lat: 43.6, k: 1.75, ease: 'move' },          // le plan
    { t: 15.0, lon: -77.4, lat: 43.7, k: 1.85, ease: 'drift' },
    { t: 16.4, lon: -82.75, lat: 42.35, k: 8.5, ease: 'move' },         // Détroit
    { t: 21.0, lon: -82.75, lat: 42.33, k: 9.0, ease: 'drift' },
    { t: 22.3, lon: -79.0, lat: 43.19, k: 24, ease: 'move' },           // Queenston
    { t: 27.0, lon: -79.0, lat: 43.19, k: 25.5, ease: 'drift' },
    { t: 28.3, lon: -78.15, lat: 43.75, k: 6.2, ease: 'move' },         // York
    { t: 33.0, lon: -78.15, lat: 43.75, k: 6.5, ease: 'drift' },
    { t: 34.6, lon: -74.75, lat: 44.95, k: 6.4, ease: 'move' },         // Montréal
    { t: 39.0, lon: -74.75, lat: 44.95, k: 6.8, ease: 'drift' },
    { t: 42.0, lon: -76.6, lat: 38.7, k: 6.0, ease: 'move' },           // Washington
    { t: 45.0, lon: -76.75, lat: 38.78, k: 6.6, ease: 'drift' },
    { t: 49.2, lon: -76.85, lat: 38.82, k: 7.2, ease: 'drift' },        // tornade
    { t: 50.2, lon: -76.48, lat: 39.17, k: 12, ease: 'move' },          // Baltimore
    { t: 54.2, lon: -76.48, lat: 39.17, k: 13, ease: 'drift' },
    { t: 56.6, lon: -75.5, lat: 42.6, k: 1.1, ease: 'move' },           // traité : vue large
    { t: 60.0, lon: -75.5, lat: 42.8, k: 1.14, ease: 'drift' },
    { t: 61.4, lon: -89.3, lat: 30.3, k: 4.2, ease: 'move' },           // bonus : La Nouvelle-Orléans
    { t: 64.2, lon: -89.3, lat: 30.3, k: 4.5, ease: 'drift' },
    { t: 65.8, lon: -75.3, lat: 43.6, k: 1.15, ease: 'move' },          // final : le Canada
    { t: 70.0, lon: -75.3, lat: 44.4, k: 1.32, ease: 'drift' },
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
  let P = (ll) => proj(ll);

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
    { n: 'Detroit', ll: [-83.05, 42.33], type: 'city', size: 30, k: [0.8, 99], dx: -14, dy: -12, al: 'right', red: [17.9, 55.6], z: { dx: -58, dy: 0 } },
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
    { n: 'Baltimore', ll: [-76.61, 39.29], type: 'city', size: 26, k: [3, 99], dx: 12, dy: -10, al: 'left', z: { dx: -14, dy: -16, al: 'right' } },
    { n: 'New Orleans', ll: [-90.07, 29.95], type: 'city', size: 30, k: [2.5, 99], dx: -14, dy: -14, al: 'right' },
    { n: 'Fort McHenry', ll: [-76.58, 39.263], type: 'city', size: 26, k: [9, 99], dx: 14, dy: 26, al: 'left' },
    { n: 'Gulf of Mexico', ll: [-89.0, 28.4], type: 'water', size: 32, k: [2, 99], sp: 4 },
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
    // Le plan américain (1812)
    { from: [-85.6, 40.5], to: [-81.5, 43.1], bend: 0.2, c: 'blue', t0: 10.3, d: 1.1, out: 11.9, w: 30 },
    { from: [-77.4, 41.9], to: [-80.1, 43.45], bend: -0.25, c: 'blue', t0: 10.7, d: 1.1, out: 11.9, w: 30 },
    { from: [-75.6, 42.6], to: [-76.75, 44.75], bend: -0.2, c: 'blue', t0: 11.0, d: 1.0, out: 11.9, w: 30 },
    { from: [-74.1, 42.2], to: [-73.55, 45.75], bend: 0.12, c: 'blue', t0: 11.2, d: 0.9, out: 11.9, w: 30 },
    // Détroit : Hull entre au Haut-Canada, puis Brock & Tecumseh contre-attaquent
    { from: [-83.25, 42.25], to: [-82.65, 42.27], bend: 0.35, c: 'blue', t0: 15.9, d: 0.9, out: 17.3, w: 24, retract: [17.0, 0.55] },
    { from: [-82.85, 41.98], to: [-83.07, 42.32], bend: 0.3, c: 'red', t0: 16.9, d: 1.0, out: 20.7, w: 28 },
    // Queenston Heights
    { from: [-78.82, 43.08], to: [-79.03, 43.158], bend: -0.25, c: 'blue', t0: 22.2, d: 0.9, out: 24.4, w: 26, retract: [23.7, 0.5] },
    { from: [-79.13, 43.27], to: [-79.065, 43.168], bend: 0.35, c: 'red', t0: 22.9, d: 0.9, out: 24.6, w: 28 },
    // Raid sur York
    { from: [-76.2, 43.88], to: [-79.25, 43.6], bend: 0.18, c: 'blue', t0: 28.4, d: 1.6, out: 32.6, w: 18 },
    // Campagne contre Montréal
    { from: [-76.05, 44.0], to: [-75.25, 44.86], bend: -0.12, c: 'blue', t0: 34.4, d: 1.3, out: 38.8, w: 24, stop: true },
    { from: [-73.55, 44.55], to: [-73.9, 45.17], bend: 0.3, c: 'blue', t0: 34.6, d: 1.3, out: 38.8, w: 24, stop: true },
    { from: [-76.35, 44.35], to: [-75.2, 44.97], bend: 0.18, c: 'red', t0: 35.2, d: 0.75, out: 38.8, w: 26 },
    { from: [-73.62, 45.45], to: [-73.88, 45.3], bend: 0.35, c: 'red', t0: 35.25, d: 0.7, out: 38.8, w: 26 },
    // Chesapeake -> Washington
    { from: [-75.2, 36.9], to: [-76.95, 38.84], bend: -0.22, c: 'red', t0: 40.6, d: 1.6, out: 44.6, w: 26 },
    // La Nouvelle-Orléans : l'attaque britannique repoussée
    { from: [-89.2, 29.2], to: [-89.98, 29.9], bend: 0.25, c: 'red', t0: 61.5, d: 0.9, out: 64.3, w: 28, retract: [62.8, 0.55] },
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
    { type: 'battle', ll: [-83.05, 42.33], t0: 17.85, out: 20.8, r: 44 },                     // Détroit
    { type: 'ring', ll: [-83.05, 42.33], t0: 17.9, out: 20.8, color: '#ff4a3a' },
    { type: 'battle', ll: [-79.05, 43.16], t0: 23.75, out: 26.8, r: 44, label: 'Queenston Heights', ldx: -60, ldy: 82 },
    { type: 'fire', ll: [-79.38, 43.65], t0: 30.0, out: 32.8, r: 46 },                        // York
    { type: 'battle', ll: [-75.15, 44.91], t0: 35.95, out: 38.8, r: 40, label: "Crysler's Farm", ldy: -70 },
    { type: 'battle', ll: [-73.93, 45.23], t0: 35.95, out: 38.8, r: 40, label: 'Châteauguay', ldx: -40, ldy: 72 },
    { type: 'fire', ll: [-77.04, 38.90], t0: 42.2, out: 48.8, r: 80, die: [46.3, 47.6] },     // Washington
    { type: 'ring', ll: [-77.04, 38.90], t0: 42.2, out: 44.6, color: '#ffae3a' },
    { type: 'battle', ll: [-89.98, 29.9], t0: 62.25, out: 64.3, r: 44 },                      // La Nouvelle-Orléans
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
          const life = I.die ? 1 - easeInOut(norm(t, I.die[0], I.die[1])) : 1;
          if (life > 0.01) {
            ctx.save(); ctx.scale(life, life);
            drawFlame(ctx, I.r, t);
            ctx.restore();
            ctx.save(); ctx.scale(1 / Math.max(s, 0.01), 1 / Math.max(s, 0.01));
            ctx.globalAlpha *= life;
            drawEmbers(ctx, t, I);
            ctx.restore();
          }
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
    { t0: 0.2, t1: 3.05, text: 'ET SI LE CANADA ÉTAIT DEVENU *AMÉRICAIN* ?' },
    { t0: 3.3, t1: 5.25, text: '1812', size: 300 },
    { t0: 5.4, t1: 9.05, text: 'LES ÉTATS-UNIS PENSAIENT QUE CE SERAIT *FACILE...*' },
    { t0: 9.3, t1: 11.85, text: 'LE PLAN : PRENDRE LE *CANADA*' },
    { t0: 16.4, t1: 19.1, text: 'AOÛT 1812 : *DÉTROIT* TOMBE', sub: 'Isaac Brock et Tecumseh' },
    { t0: 19.2, t1: 21.2, text: '{n} AMÉRICAINS SE *RENDENT*', count: [0, 2500, 1.1] },
    { t0: 22.0, t1: 24.4, text: 'OCTOBRE 1812 : *QUEENSTON HEIGHTS*', sub: 'Les Américains sont repoussés' },
    { t0: 24.5, t1: 26.9, text: 'MAIS LE GÉNÉRAL *BROCK* Y LAISSE LA VIE' },
    { t0: 28.4, t1: 32.9, text: '1813 : LES AMÉRICAINS BRÛLENT *YORK*', sub: "(Toronto aujourd'hui)" },
    { t0: 35.0, t1: 38.9, text: '*MONTRÉAL* EST SAUVÉE', sub: 'Châteauguay et Crysler’s Farm, 1813' },
    { t0: 42.0, t1: 44.9, text: '1814 : LES BRITANNIQUES BRÛLENT *WASHINGTON*', sub: 'Même la Maison-Blanche' },
    { t0: 45.1, t1: 48.9, text: 'LE LENDEMAIN, UNE *TORNADE* ÉTEINT LES FLAMMES', sub: 'Vrai ! 25 août 1814' },
    { t0: 50.0, t1: 52.0, text: 'BALTIMORE *RÉSISTE*' },
    { t0: 52.1, t1: 54.2, text: 'NAISSANCE DE *L’HYMNE AMÉRICAIN*', sub: '« The Star-Spangled Banner »' },
    { t0: 54.4, t1: 57.0, text: 'TRAITÉ DE *GAND* – DÉCEMBRE 1814' },
    { t0: 57.1, t1: 60.0, text: 'RÉSULTAT : *AUCUNE* FRONTIÈRE NE CHANGE' },
    { t0: 60.2, t1: 64.3, text: 'BONUS : UNE BATAILLE *APRÈS* LA PAIX !', sub: 'La Nouvelle-Orléans, janvier 1815' },
    { t0: 64.6, t1: 71, text: 'LE CANADA EST RESTÉ LE *CANADA*', flag: true },
  ];
  const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  function countVal(T, t) {
    if (!T.count) return null;
    const [a, b, d] = T.count;
    return fmt(lerp(a, b, easeOut(norm(t, T.t0 + 0.1, T.t0 + 0.1 + d))));
  }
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
    const words = parse(T.count ? T.text.replace('{n}', fmt(T.count[1])) : T.text);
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
          const cv = countVal(T, t);
          const word = cv !== null && /\d/.test(W0.w) ? cv : W0.w;
          drawStrokedText(ctx, word, 0, 0, L.size, W0.hl ? '#FFD23F' : '#ffffff', Math.max(10, L.size * 0.13));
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
    { t: 3.3, label: '1812' },
    { t: 27.6, label: '1813' },
    { t: 39.6, label: '1814' },
    { t: 60.4, label: '1815' },
  ];
  const TL = { x0: 150, x1: 780, y: 290 };
  function drawTimeline(ctx, t) {
    const a = clamp((t - 4.4) / 0.5);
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
    const a = clamp((t - 4.4) / 0.6);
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

  /* ================================================================== */
  /* EFFETS SPÉCIAUX                                                     */
  /* ================================================================== */

  /* ---------- Drapeaux (dessinés, puis flottant au vent) ------------- */
  function starPath(g, cx, cy, r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.42 : r, an = -Math.PI / 2 + (i * Math.PI) / 5;
      g.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr);
    }
    g.closePath();
  }
  function makeUSFlag() {           // drapeau de 1812 : 15 étoiles, 15 bandes
    const w = 380, h = 200, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    for (let i = 0; i < 15; i++) { g.fillStyle = i % 2 ? '#f4efe6' : '#b22234'; g.fillRect(0, (i * h) / 15, w, h / 15 + 1); }
    const cw = w * 0.42, ch = (h * 8) / 15;
    g.fillStyle = '#2b3a78'; g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#f4efe6';
    for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) {
      const x = cw * ((k + (r % 2 ? 0.75 : 0.25) + 0.25) / 3.5), y = ch * ((r + 0.6) / 5.4);
      starPath(g, x + 8, y, 9); g.fill();
    }
    return c;
  }
  function makeUKFlag() {           // Union Jack (version 1801)
    const w = 400, h = 200, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#012169'; g.fillRect(0, 0, w, h);
    g.lineCap = 'butt';
    g.strokeStyle = '#fff'; g.lineWidth = 40;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
    g.strokeStyle = '#C8102E'; g.lineWidth = 13;
    g.beginPath(); g.moveTo(0, -7); g.lineTo(w / 2, h / 2 - 7); g.moveTo(w, h + 7); g.lineTo(w / 2, h / 2 + 7);
    g.moveTo(w + 7, 0); g.lineTo(w / 2 + 7, h / 2); g.moveTo(-7, h); g.lineTo(w / 2 - 7, h / 2); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(w / 2 - 33, 0, 66, h); g.fillRect(0, h / 2 - 33, w, 66);
    g.fillStyle = '#C8102E'; g.fillRect(w / 2 - 20, 0, 40, h); g.fillRect(0, h / 2 - 20, w, 40);
    return c;
  }
  let FLAG_US = null, FLAG_UK = null;
  // Dessine un drapeau qui ondule (x,y = coin haut-gauche)
  function drawWavingFlag(ctx, img, x, y, w, h, t, amp = 0.07, pole = false) {
    const N = 36, sw = img.width / N, dw = w / N;
    ctx.save();
    if (pole) {
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x - 6, y - 10, 6, h * 2.2);
      ctx.beginPath(); ctx.arc(x - 3, y - 12, 6, 0, Math.PI * 2); ctx.fillStyle = '#d8b25a'; ctx.fill();
    }
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
    for (let i = 0; i < N; i++) {
      const u = i / N;
      const ph = u * Math.PI * 2.4 - t * 7;
      const off = Math.sin(ph) * amp * h * (0.25 + u);
      ctx.drawImage(img, i * sw, 0, sw + 1, img.height, x + i * dw, y + off, dw + 1, h);
    }
    ctx.shadowColor = 'transparent';
    // ombrage des plis
    for (let i = 0; i < N; i++) {
      const u = i / N, ph = u * Math.PI * 2.4 - t * 7;
      const off = Math.sin(ph) * amp * h * (0.25 + u);
      const sh = Math.cos(ph);
      ctx.fillStyle = sh > 0 ? `rgba(255,255,255,${0.12 * sh})` : `rgba(0,0,0,${-0.22 * sh})`;
      ctx.fillRect(x + i * dw, y + off, dw + 1, h);
    }
    ctx.restore();
  }

  /* ---------- Globe d'introduction (projection qui se "déplie") ------ */
  const RAD = Math.PI / 180;
  let MORPH = 0;
  const rawO = d3.geoOrthographicRaw, rawC = d3.geoConicConformalRaw(38 * RAD, 48 * RAD);
  const projM = d3.geoProjection((x, y) => {
    const a2 = rawO(x, y), b2 = rawC(x, y);
    return [a2[0] + (b2[0] - a2[0]) * MORPH, a2[1] + (b2[1] - a2[1]) * MORPH];
  }).clipAngle(89.9);
  const pathM = d3.geoPath(projM);
  const GLOBE_END = 4.6;
  const world = G.world;
  const worldUS = { type: 'FeatureCollection', features: world.features.filter((f) => f.properties.ADM0_A3 === 'USA') };
  const worldCA = { type: 'FeatureCollection', features: world.features.filter((f) => f.properties.ADM0_A3 === 'CAN') };
  const worldOther = { type: 'FeatureCollection', features: world.features.filter((f) => !['USA', 'CAN'].includes(f.properties.ADM0_A3)) };
  const grat10 = d3.geoGraticule10();
  let STARS = null;
  function makeStars() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), rnd = mulberry32(7);
    const bgG = g.createRadialGradient(W / 2, H * 0.5, 50, W / 2, H * 0.5, H * 0.8);
    bgG.addColorStop(0, '#16213a'); bgG.addColorStop(1, '#03050b');
    g.fillStyle = bgG; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 420; i++) {
      const r = rnd() < 0.08 ? 2.2 : 0.6 + rnd() * 1.1;
      g.fillStyle = `rgba(255,${235 + rnd() * 20},${210 + rnd() * 45},${0.3 + rnd() * 0.7})`;
      g.beginPath(); g.arc(rnd() * W, rnd() * H, r, 0, Math.PI * 2); g.fill();
    }
    return c;
  }
  // Prépare la projection du globe pour le temps t (< GLOBE_END)
  function setupGlobe(t) {
    applyCamera(GLOBE_END);                       // cible : la vue large de la carte
    const Sk = proj.scale(), Tk = proj.translate();
    const spin = easeInOut(norm(t, 0, 3.2));
    MORPH = easeInOut(norm(t, 3.0, GLOBE_END));
    const lam = lerp(20, 75, spin);               // le globe tourne de l'Europe vers l'Amérique
    const phi = lerp(-38, 0, MORPH);
    const R0 = lerp(400, 470, easeOut(norm(t, 0, 3.0)));
    const sc = Math.exp(lerp(Math.log(R0), Math.log(Sk), easeInOut(MORPH)));
    const tx = lerp(FOCUS.x, Tk[0], MORPH), ty = lerp(1000, Tk[1], MORPH);
    projM.rotate([lam, phi]).scale(sc).translate([tx, ty]).clipExtent([[-100, -100], [W + 100, H + 100]]);
    K = sc / S0;
  }
  function drawGlobeLayers(ctx, t) {
    const sp = 1 - MORPH;
    // espace + étoiles
    ctx.globalAlpha = 1; ctx.drawImage(STARS, 0, 0);
    // atmosphère
    if (sp > 0) {
      const c0 = projM.translate(), r0 = projM.scale();
      const at = ctx.createRadialGradient(c0[0], c0[1], r0 * 0.95, c0[0], c0[1], r0 * 1.18);
      at.addColorStop(0, `rgba(120,180,255,${0.55 * sp})`); at.addColorStop(1, 'rgba(120,180,255,0)');
      ctx.fillStyle = at; ctx.beginPath(); ctx.arc(c0[0], c0[1], r0 * 1.2, 0, Math.PI * 2); ctx.fill();
    }
    pathM.context(ctx);
    ctx.beginPath(); pathM({ type: 'Sphere' }); ctx.fillStyle = COL.water; ctx.fill();
    ctx.beginPath(); pathM(grat10); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(40,60,80,0.25)'; ctx.stroke();
    ctx.beginPath(); pathM(worldOther); ctx.fillStyle = COL.other; ctx.fill();
    ctx.beginPath(); pathM(worldUS); ctx.fillStyle = COL.usa; ctx.fill();
    ctx.beginPath(); pathM(worldCA); ctx.fillStyle = COL.canada; ctx.fill();
    ctx.beginPath(); pathM(world); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(20,16,20,0.6)'; ctx.stroke();
    // ombre du globe (côté nuit)
    if (sp > 0) {
      const c0 = projM.translate(), r0 = projM.scale();
      const sh = ctx.createRadialGradient(c0[0] - r0 * 0.35, c0[1] - r0 * 0.35, r0 * 0.2, c0[0], c0[1], r0 * 1.05);
      sh.addColorStop(0, 'rgba(255,255,255,0.10)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, `rgba(0,0,10,${0.55 * sp})`);
      ctx.save(); ctx.beginPath(); pathM({ type: 'Sphere' }); ctx.clip();
      ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
  }

  /* ---------- Navires ------------------------------------------------- */
  const SHIPS = [
    { from: [-76.15, 43.9], to: [-79.3, 43.6], bend: 0.18, t0: 28.2, d: 1.9, out: 32.6, flag: 'us', n: 3, size: 30 },   // flotte américaine vers York
    { from: [-75.6, 37.0], to: [-76.5, 38.35], bend: -0.25, t0: 40.0, d: 2.2, out: 44.6, flag: 'uk', n: 3, size: 26 },  // flotte britannique (Chesapeake)
    { from: [-76.25, 39.04], to: [-76.38, 39.11], bend: 0.0, t0: 50.0, d: 0.9, out: 54.2, flag: 'uk', n: 3, size: 30, spread: 0.06 }, // Baltimore
  ];
  function drawShip(ctx, x, y, s, dir, flag, t, seed) {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 3 + seed) * 2);
    ctx.rotate(Math.sin(t * 2.3 + seed) * 0.06);
    ctx.scale(dir, 1);
    // sillage
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.5;
    for (let j = 1; j <= 3; j++) {
      ctx.globalAlpha = 0.5 / j;
      ctx.beginPath(); ctx.moveTo(-s * (1 + j * 0.7), s * 0.18 + j * 3); ctx.lineTo(-s * 0.9, s * 0.18); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    // coque
    ctx.fillStyle = '#3b2516';
    ctx.beginPath(); ctx.moveTo(-s, -s * 0.05); ctx.lineTo(s * 1.1, -s * 0.12);
    ctx.quadraticCurveTo(s * 0.8, s * 0.35, s * 0.4, s * 0.35); ctx.lineTo(-s * 0.7, s * 0.35);
    ctx.quadraticCurveTo(-s * 0.95, s * 0.25, -s, -s * 0.05); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#d9b26a'; ctx.fillRect(-s * 0.85, s * 0.05, s * 1.7, s * 0.07);
    // mâts et voiles
    for (const [mx, mh] of [[-s * 0.35, 1.25], [s * 0.35, 1.45]]) {
      ctx.fillStyle = '#2a1b10'; ctx.fillRect(mx - 1.5, -s * mh, 3, s * mh);
      for (const [yy, ww] of [[-s * mh * 0.92, 0.42], [-s * mh * 0.55, 0.55]]) {
        ctx.fillStyle = '#efe4c8';
        ctx.beginPath();
        ctx.moveTo(mx - s * ww * 0.5, yy); ctx.lineTo(mx + s * ww * 0.5, yy);
        ctx.quadraticCurveTo(mx + s * ww * 0.62, yy + s * 0.2, mx + s * ww * 0.5, yy + s * 0.34);
        ctx.lineTo(mx - s * ww * 0.5, yy + s * 0.34);
        ctx.quadraticCurveTo(mx - s * ww * 0.38, yy + s * 0.2, mx - s * ww * 0.5, yy);
        ctx.fill();
        ctx.strokeStyle = 'rgba(80,60,40,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    // pavillon
    const fx = s * 0.35, fy = -s * 1.45;
    if (flag === 'uk') { ctx.fillStyle = '#C8102E'; ctx.fillRect(fx, fy, s * 0.45, s * 0.26); ctx.fillStyle = '#012169'; ctx.fillRect(fx, fy, s * 0.2, s * 0.12); }
    else { for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#b22234'; ctx.fillRect(fx, fy + (i * s * 0.26) / 5, s * 0.45, s * 0.26 / 5 + 0.5); } ctx.fillStyle = '#2b3a78'; ctx.fillRect(fx, fy, s * 0.18, s * 0.14); }
    ctx.restore();
  }
  function drawShips(ctx, t) {
    SHIPS.forEach((S, si) => {
      const alpha = Math.min(clamp((t - S.t0) / 0.3), 1 - clamp((t - S.out) / 0.4));
      if (alpha <= 0) return;
      const p0 = P(S.from), p1 = P(S.to);
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
      const c = [(p0[0] + p1[0]) / 2 - dy * S.bend, (p0[1] + p1[1]) / 2 + dx * S.bend];
      ctx.save(); ctx.globalAlpha = alpha;
      for (let j = S.n - 1; j >= 0; j--) {
        const pr = easeInOut(clamp(norm(t, S.t0 + j * 0.25, S.t0 + j * 0.25 + S.d)));
        const along = clamp(pr - j * (S.spread ?? 0.1), 0, 1);
        const q = quad(p0, c, p1, along);
        const side = (j - (S.n - 1) / 2) * S.size * 1.1;
        const nl = Math.hypot(dx, dy) || 1;
        drawShip(ctx, q[0] - (dy / nl) * side, q[1] + (dx / nl) * side, S.size, dx >= 0 ? 1 : -1, S.flag, t, si * 3 + j);
      }
      ctx.restore();
    });
  }

  /* ---------- Fusées et bombes de Baltimore ------------------------- */
  const FORT = [-76.58, 39.263];
  const ROCKETS = Array.from({ length: 10 }, (_, i) => ({ t: 50.6 + i * 0.36, seed: i }));
  function drawRockets(ctx, t) {
    const pf = P(FORT);
    for (const R of ROCKETS) {
      const age = t - R.t;
      if (age < 0 || age > 1.6) continue;
      const rnd = mulberry32(R.seed * 91 + 5);
      const sh = SHIPS[2], ps = P(sh.to);
      const x0 = ps[0] + (rnd() - 0.5) * 60, y0 = ps[1] - 10;
      const x1 = pf[0] + (rnd() - 0.5) * 120, y1 = pf[1] - 70 - rnd() * 130;
      const fl = 0.85;
      const arc = (u) => [lerp(x0, x1, u), lerp(y0, y1, u) - Math.sin(u * Math.PI) * 160];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (age < fl) {
        const u = age / fl;
        for (let k = 0; k < 14; k++) {
          const uu = Math.max(0, u - k * 0.02), q = arc(uu);
          ctx.fillStyle = `rgba(255,${120 + k * 8},60,${(1 - k / 14) * 0.8})`;
          ctx.beginPath(); ctx.arc(q[0], q[1], 6 - k * 0.35, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        const e = (age - fl) / (1.6 - fl);
        const q = arc(1);
        const gl = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 90 * (0.3 + e));
        gl.addColorStop(0, `rgba(255,230,160,${0.9 * (1 - e)})`); gl.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(q[0], q[1], 90 * (0.3 + e), 0, Math.PI * 2); ctx.fill();
        for (let k = 0; k < 16; k++) {
          const an = (k / 16) * Math.PI * 2 + R.seed, d = 20 + e * 90;
          ctx.fillStyle = `rgba(255,${170 + (k % 3) * 30},90,${1 - e})`;
          ctx.beginPath(); ctx.arc(q[0] + Math.cos(an) * d, q[1] + Math.sin(an) * d + e * e * 40, 3.5 * (1 - e) + 1, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }
    // le drapeau du fort flotte toujours
    const a = Math.min(clamp((t - 50.3) / 0.4), 1 - clamp((t - 54.2) / 0.4));
    if (a > 0 && FLAG_US) {
      ctx.save(); ctx.globalAlpha = a;
      const sc = easeBack(clamp((t - 50.3) / 0.4), 2);
      drawWavingFlag(ctx, FLAG_US, pf[0] + 6, pf[1] - 130 * sc, 130 * sc, 68 * sc, t, 0.08, true);
      ctx.restore();
    }
  }

  /* ---------- Orage, pluie, éclairs et tornade ----------------------- */
  const STORM = [45.0, 49.0];
  const BOLTS = [45.35, 46.55, 47.85, 48.5];
  function stormAmount(t) { return windowAlpha(t, STORM[0], STORM[1], 0.6, 0.8); }
  function drawStorm(ctx, t) {
    const a = stormAmount(t);
    if (a <= 0) return;
    // assombrissement
    ctx.save();
    ctx.fillStyle = `rgba(8,12,26,${0.5 * a})`; ctx.fillRect(0, 0, W, H);
    // tornade (entonnoir qui tourne)
    const pw = P([lerp(-77.3, -76.75, norm(t, 45.0, 49.0)), lerp(38.7, 38.82, norm(t, 45.0, 49.0))]);
    const fa = a * windowAlpha(t, 45.6, 48.6, 0.6, 0.5);
    if (fa > 0) {
      for (let j = 0; j < 22; j++) {
        const h = j * 17, rx = 12 + j * j * 0.38, wob = Math.sin(t * 7 + j * 0.55) * (4 + j * 2);
        ctx.fillStyle = `rgba(${150 + j * 3},${150 + j * 3},${158 + j * 3},${0.45 * fa})`;
        ctx.beginPath(); ctx.ellipse(pw[0] + wob, pw[1] - h, rx, rx * 0.28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(210,215,225,${0.35 * fa})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(pw[0] + wob, pw[1] - h, rx, rx * 0.28, 0, t * 4 + j, t * 4 + j + 2.2); ctx.stroke();
      }
      // poussière au sol
      const dg = ctx.createRadialGradient(pw[0], pw[1], 0, pw[0], pw[1], 90);
      dg.addColorStop(0, `rgba(150,140,120,${0.45 * fa})`); dg.addColorStop(1, 'rgba(150,140,120,0)');
      ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(pw[0], pw[1], 90, 0, Math.PI * 2); ctx.fill();
    }
    // pluie
    ctx.strokeStyle = `rgba(190,210,240,${0.45 * a})`; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 260; i++) {
      const r = mulberry32(i * 13 + 1);
      const sp = 1700 + r() * 900;
      const x = ((r() * (W + 300) + t * 260) % (W + 300)) - 150;
      const y = ((r() * (H + 200) + t * sp) % (H + 200)) - 100;
      ctx.moveTo(x, y); ctx.lineTo(x - 10, y - 46);
    }
    ctx.stroke();
    // éclairs
    for (const bt of BOLTS) {
      const dt = t - bt;
      if (dt < 0 || dt > 0.3) continue;
      const r = mulberry32(Math.round(bt * 100));
      const fl = Math.exp(-dt * 14);
      ctx.fillStyle = `rgba(220,230,255,${0.5 * fl})`; ctx.fillRect(0, 0, W, H);
      let x = 120 + r() * 700, y = 0;
      const ty = 500 + r() * 500;
      ctx.strokeStyle = `rgba(255,255,255,${fl})`; ctx.lineWidth = 5; ctx.shadowColor = '#bcd4ff'; ctx.shadowBlur = 30;
      ctx.beginPath(); ctx.moveTo(x, y);
      while (y < ty) { x += (r() - 0.5) * 90; y += 30 + r() * 50; ctx.lineTo(x, y); }
      ctx.stroke(); ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  /* ---------- Carte "VS" : population ------------------------------- */
  const VS = { t0: 12.0, t1: 15.0 };
  function drawVS(ctx, t) {
    if (t < VS.t0 || t > VS.t1 + 0.35) return;
    const ein = norm(t, VS.t0, VS.t0 + 0.4), eout = norm(t, VS.t1, VS.t1 + 0.3);
    const sc = (ein < 1 ? lerp(0.5, 1, easeBack(ein, 1.8)) : 1) * (1 - 0.1 * eout);
    ctx.save();
    ctx.globalAlpha = clamp(ein * 3) * (1 - eout);
    ctx.translate(TEXT_X, 700); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(12,10,8,0.82)';
    ctx.beginPath(); ctx.roundRect(-420, -330, 840, 660, 30); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,210,63,0.8)'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `66px ${FONT_BIG}`; ctx.letterSpacing = '3px';
    drawStrokedText(ctx, 'POPULATION VERS 1812', 0, -265, 66, '#FFD23F', 8);
    ctx.letterSpacing = '0px';
    drawWavingFlag(ctx, FLAG_US, -385, -185, 300, 158, t, 0.06);
    drawWavingFlag(ctx, FLAG_UK, 85, -185, 300, 150, t + 0.7, 0.06);
    const pulse = 1 + 0.08 * Math.sin(t * 10);
    ctx.save(); ctx.translate(0, -105); ctx.scale(pulse, pulse); ctx.rotate(-0.08);
    ctx.font = `130px ${FONT_BIG}`;
    drawStrokedText(ctx, 'VS', 0, 0, 130, '#FFD23F', 14);
    ctx.restore();
    const ec = easeOut(norm(t, VS.t0 + 0.4, VS.t0 + 1.4));
    ctx.font = `92px ${FONT_BIG}`;
    drawStrokedText(ctx, '≈ ' + fmt(7200000 * ec), -235, 60, 92, '#ffffff', 10);
    drawStrokedText(ctx, '≈ ' + fmt(500000 * ec), 235, 60, 92, '#ffffff', 10);
    ctx.font = `44px ${FONT_BIG}`; ctx.letterSpacing = '2px';
    drawStrokedText(ctx, 'ÉTATS-UNIS', -235, 130, 44, '#cfd8e8', 6);
    drawStrokedText(ctx, 'CANADA BRITANNIQUE', 235, 130, 44, '#f3b4ac', 6);
    ctx.letterSpacing = '0px';
    const eb = norm(t, VS.t0 + 1.6, VS.t0 + 1.95);
    if (eb > 0) {
      const s2 = eb < 1 ? easeBack(eb, 2.6) : 1;
      ctx.save(); ctx.translate(0, 240); ctx.scale(s2, s2); ctx.rotate(0.03);
      ctx.fillStyle = '#b3261e'; ctx.beginPath(); ctx.roundRect(-330, -55, 660, 110, 18); ctx.fill();
      ctx.font = `84px ${FONT_BIG}`;
      drawStrokedText(ctx, '14 FOIS PLUS NOMBREUX !', 0, 4, 84, '#ffffff', 8);
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- Citation sur parchemin (machine à écrire) -------------- */
  const QUOTE = { t0: 6.4, t1: 9.05, text: '« La conquête du Canada sera une simple question de marche. »', by: '— Thomas Jefferson, août 1812' };
  function drawQuote(ctx, t) {
    if (t < QUOTE.t0 || t > QUOTE.t1 + 0.3) return;
    const ein = norm(t, QUOTE.t0, QUOTE.t0 + 0.35), eout = norm(t, QUOTE.t1, QUOTE.t1 + 0.3);
    ctx.save();
    ctx.globalAlpha = clamp(ein * 2) * (1 - eout);
    ctx.translate(TEXT_X, 1180 + (1 - easeOut(ein)) * 80);
    ctx.rotate(-0.025);
    const w = 820, h = 270;
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
    const pg = ctx.createRadialGradient(0, 0, 60, 0, 0, 470);
    pg.addColorStop(0, '#efe2c0'); pg.addColorStop(1, '#c8ad78');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 10); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(90,60,30,0.6)'; ctx.lineWidth = 3; ctx.strokeRect(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28);
    const n = Math.floor(norm(t, QUOTE.t0 + 0.3, QUOTE.t0 + 1.5) * QUOTE.text.length);
    const shown = QUOTE.text.slice(0, n);
    ctx.font = 'italic 50px "IM Fell English", Georgia, serif';
    ctx.fillStyle = '#3a2412'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    // retour à la ligne
    const words = QUOTE.text.split(' '), lines = []; let cur = '';
    for (const wd of words) { const tt = cur ? cur + ' ' + wd : wd; if (ctx.measureText(tt).width > w - 90 && cur) { lines.push(cur); cur = wd; } else cur = tt; }
    lines.push(cur);
    let used = 0;
    lines.forEach((ln, i) => {
      const part = shown.slice(used, used + ln.length); used += ln.length + 1;
      const lw = ctx.measureText(ln).width;
      ctx.fillText(part, -lw / 2, -h / 2 + 62 + i * 58);
    });
    const eb = norm(t, QUOTE.t0 + 1.55, QUOTE.t0 + 1.9);
    ctx.globalAlpha *= eb;
    ctx.font = 'italic 36px "IM Fell English", Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillStyle = '#6b3d1c'; ctx.fillText(QUOTE.by, w / 2 - 40, h / 2 - 42);
    ctx.restore();
  }

  /* ---------- Tampons "lieu + date" (machine à écrire) --------------- */
  const STAMPS = [
    { t0: 15.6, t1: 21.0, text: 'DÉTROIT · 16 AOÛT 1812' },
    { t0: 22.2, t1: 26.9, text: 'QUEENSTON · 13 OCTOBRE 1812' },
    { t0: 28.4, t1: 32.9, text: 'YORK · 27 AVRIL 1813' },
    { t0: 34.8, t1: 38.9, text: 'PRÈS DE MONTRÉAL · AUTOMNE 1813' },
    { t0: 41.8, t1: 48.9, text: 'WASHINGTON · 24-25 AOÛT 1814' },
    { t0: 50.0, t1: 54.2, text: 'FORT MCHENRY · 13-14 SEPT. 1814' },
    { t0: 54.4, t1: 60.0, text: 'GAND (BELGIQUE ACTUELLE) · 24 DÉC. 1814' },
    { t0: 60.6, t1: 64.3, text: 'LA NOUVELLE-ORLÉANS · 8 JANVIER 1815' },
  ];
  const TYPE_CPS = 30;
  function drawStamps(ctx, t) {
    for (const S of STAMPS) {
      if (t < S.t0 || t > S.t1 + 0.3) continue;
      const a = Math.min(clamp((t - S.t0) / 0.2), 1 - clamp((t - S.t1) / 0.3));
      const n = Math.min(S.text.length, Math.floor((t - S.t0 - 0.15) * TYPE_CPS));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `46px ${FONT_BIG}`; ctx.letterSpacing = '3px';
      const tw = ctx.measureText(S.text).width;
      const x = 44, y = 1392, h = 66;
      ctx.fillStyle = 'rgba(12,10,8,0.75)';
      ctx.beginPath(); ctx.roundRect(x, y, tw + 100, h, 12); ctx.fill();
      ctx.fillStyle = '#b3261e'; ctx.beginPath(); ctx.roundRect(x, y, 10, h, [12, 0, 0, 12]); ctx.fill();
      // épingle
      ctx.fillStyle = '#ff5a4a';
      ctx.beginPath(); ctx.arc(x + 40, y + 26, 12, Math.PI, 0); ctx.lineTo(x + 40, y + 52); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1a0f0c'; ctx.beginPath(); ctx.arc(x + 40, y + 26, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COL.cream; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const shown = S.text.slice(0, Math.max(0, n));
      ctx.fillText(shown, x + 66, y + h / 2 + 3);
      if (n < S.text.length || Math.floor(t * 3) % 2) {
        const cw = ctx.measureText(shown).width;
        ctx.fillRect(x + 70 + cw, y + 14, 4, h - 28);
      }
      ctx.letterSpacing = '0px';
      ctx.restore();
    }
  }

  /* ---------- Feuilles d'érable qui tombent (final) ------------------ */
  const LEAF = (() => {
    const r = [[0, -1], [0.12, -0.72], [0.27, -0.8], [0.22, -0.42], [0.46, -0.62], [0.5, -0.5], [0.76, -0.56], [0.64, -0.3], [0.78, -0.24], [0.44, 0.04], [0.5, 0.16], [0.07, 0.1], [0.05, 0.5]];
    return r.concat(r.slice().reverse().map(([x, y]) => [-x, y]));
  })();
  function drawLeaves(ctx, t) {
    if (t < 65.3) return;
    for (let i = 0; i < 46; i++) {
      const r = mulberry32(i * 7 + 3);
      const start = 65.3 + r() * 3.2, dur = 3.2 + r() * 2.2;
      const age = t - start;
      if (age < 0) continue;
      const u = age / dur;
      if (u > 1) continue;
      const x = r() * W + Math.sin(age * (1.5 + r()) + i) * 60;
      const y = -60 + u * (H + 120);
      const s = 18 + r() * 26;
      ctx.save();
      ctx.translate(x, y); ctx.rotate(age * (r() - 0.5) * 5 + i);
      ctx.scale(s * Math.cos(age * 2 + i) , s);
      ctx.beginPath(); LEAF.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath();
      const cols = ['#d62718', '#b3261e', '#e8452c', '#c0392b'];
      ctx.fillStyle = cols[i % 4]; ctx.globalAlpha = 0.92 * Math.min(1, (1 - u) * 6);
      ctx.fill();
      ctx.restore();
    }
  }

  /* ---------- Flou de mouvement + reflets de lumière ----------------- */
  let BLUR = null;
  function motionBlur(ctx, t) {
    if (t < GLOBE_END + 0.05) return;
    const c1 = camera(t), c2 = camera(t + 1 / FPS);
    const K1 = W / c1[2], K2 = W / c2[2];
    const dz = Math.log(K2 / K1);
    const dx = (c2[0] - c1[0]) * K1, dy = (c2[1] - c1[1]) * K1;
    const amt = clamp(Math.abs(dz) * 18 + Math.hypot(dx, dy) / 40, 0, 1);
    if (amt < 0.08) return;
    const bg = BLUR.getContext('2d');
    bg.globalCompositeOperation = 'copy'; bg.drawImage(canvas, 0, 0);
    ctx.save();
    for (let i = 1; i <= 4; i++) {
      const s = 1 + Math.sign(dz) * i * 0.018 * amt;
      ctx.globalAlpha = 0.22 * amt;
      ctx.setTransform(s, 0, 0, s, FOCUS.x * (1 - s) - dx * i * 0.35, FOCUS.y * (1 - s) - dy * i * 0.35);
      ctx.drawImage(BLUR, 0, 0);
    }
    ctx.restore();
  }
  function lightLeak(ctx, t) {
    for (let i = 1; i < CAM.length; i++) {
      if (CAM[i].ease !== 'move') continue;
      const t0 = CAM[i - 1].t, e = norm(t, t0, t0 + 1.1);
      if (e <= 0 || e >= 1) continue;
      const a = Math.sin(e * Math.PI) * 0.4;
      const x = lerp(-200, W + 200, e), y = 300 + (i % 3) * 400;
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(x, y, 0, x, y, 700);
      g.addColorStop(0, `rgba(255,170,90,${a})`); g.addColorStop(0.5, `rgba(255,80,40,${a * 0.4})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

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
    const globe = t < GLOBE_END;
    let path = pathMain;
    if (globe) { setupGlobe(t); path = pathM; } else applyCamera(t);
    P = globe ? (ll) => projM(ll) : (ll) => proj(ll);
    path.context(ctx);
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    // 1) Eau (ou l'espace + le globe pendant l'intro)
    if (globe) drawGlobeLayers(ctx, t);
    else { ctx.fillStyle = COL.water; ctx.fillRect(0, 0, W, H); }
    const [shx, shy] = shake(t);
    ctx.save();
    ctx.translate(shx, shy);
    if (globe) { ctx.save(); ctx.beginPath(); path({ type: 'Sphere' }); ctx.clip(); }

    // 2) Graticule discret
    ctx.beginPath(); path(globe ? grat10 : graticule);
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
    const glow = clamp((t - 65.0) / 1.2);
    ctx.save();
    ctx.beginPath(); path(canada);
    if (glow > 0) {
      const pulse = 0.65 + 0.35 * Math.sin((t - 65.0) * 3.2);
      ctx.shadowColor = `rgba(255,70,50,${0.9 * glow})`; ctx.shadowBlur = 40 * glow * pulse + 10;
      const mix = d3.interpolateRgb(COL.canada, '#B3261E')(glow * (0.5 + 0.5 * pulse));
      ctx.fillStyle = mix;
    } else ctx.fillStyle = COL.canada;
    ctx.fill();
    ctx.restore();

    // Michigan (territoire) passe aux Britanniques après Détroit, rendu au traité
    const mi = 1 - clamp((t - 55.2) / 1.6);
    const spread = easeOut(norm(t, 17.95, 19.1));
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
    const bg = windowAlpha(t, 57.3, 60.0, 0.5, 0.8);
    if (bg > 0) {
      ctx.save();
      ctx.beginPath(); path(G.uscan);
      ctx.shadowColor = `rgba(255,245,220,${bg})`; ctx.shadowBlur = 18;
      ctx.lineWidth = 4.5; ctx.strokeStyle = `rgba(255,250,235,${bg})`;
      ctx.setLineDash([16, 10]); ctx.lineDashOffset = -t * 40; ctx.stroke();
      ctx.restore();
    }

    if (globe) ctx.restore();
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
    if (!globe) {
      drawLabels(ctx, t);
      drawShips(ctx, t);
      for (const A of ARROWS) drawArrow(ctx, A, t);
      drawIcons(ctx, t);
      drawRockets(ctx, t);
    }
    ctx.restore();
    drawStorm(ctx, t);
    drawFlash(ctx, t);
    motionBlur(ctx, t);
    lightLeak(ctx, t);

    // 10) Vignette sombre + légende
    ctx.drawImage(VIGNETTE, 0, 0);
    drawLeaves(ctx, t);
    drawLegend(ctx, t);
    drawTimeline(ctx, t);
    drawStamps(ctx, t);
    drawQuote(ctx, t);
    drawVS(ctx, t);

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
    STARS = makeStars();
    FLAG_US = makeUSFlag(); FLAG_UK = makeUKFlag();
    BLUR = document.createElement('canvas'); BLUR.width = W; BLUR.height = H;
    GRAIN_PAT = ctx.createPattern(GRAIN, 'repeat');
    render(0);
  })();

  // Liste des moments clés, utilisée pour fabriquer les effets sonores (son.py)
  function events() {
    const ev = [];
    ev.push({ type: 'riser', t: 0.0, d: 3.3 });
    ev.push({ type: 'whoosh', t: 2.9, d: 1.8 });
    for (let i = 1; i < CAM.length; i++) if (CAM[i].ease === 'move') ev.push({ type: 'whoosh', t: CAM[i - 1].t, d: CAM[i].t - CAM[i - 1].t });
    for (const T of TEXTS) {
      ev.push({ type: 'punch', t: T.t0, big: !!T.size });
      if (T.count) for (let x = 0; x < T.count[2]; x += 0.07) ev.push({ type: 'tick', t: T.t0 + 0.1 + x, soft: true });
    }
    for (const A of ARROWS) ev.push({ type: 'swoosh', t: A.t0, d: A.d });
    for (const I of ICONS) {
      if (I.type === 'battle') ev.push({ type: 'boom', t: I.t0 });
      if (I.type === 'fire') ev.push({ type: 'fire', t: I.t0, d: (I.die ? I.die[1] : I.out + 0.4) - I.t0, big: I.r > 60 });
    }
    for (let i = 1; i < STOPS.length; i++) ev.push({ type: 'tick', t: STOPS[i].t });
    for (const S of SHIPS) ev.push({ type: 'waves', t: S.t0, d: Math.min(3, S.out - S.t0) });
    for (const R of ROCKETS) { ev.push({ type: 'whistle', t: R.t }); ev.push({ type: 'burst', t: R.t + 0.85 }); }
    ev.push({ type: 'rain', t: STORM[0], d: STORM[1] - STORM[0] });
    ev.push({ type: 'wind', t: 45.4, d: 3.5 });
    for (const b of BOLTS) ev.push({ type: 'thunder', t: b });
    for (const S of STAMPS) for (let k = 0; k < S.text.length; k++) if (S.text[k] !== ' ') ev.push({ type: 'type', t: S.t0 + 0.15 + k / TYPE_CPS });
    for (let k = 0; k < QUOTE.text.length; k += 2) ev.push({ type: 'type', t: QUOTE.t0 + 0.3 + (k / QUOTE.text.length) * 1.2 });
    ev.push({ type: 'punch', t: VS.t0, big: true });
    for (let x = 0; x < 1.0; x += 0.06) ev.push({ type: 'tick', t: VS.t0 + 0.4 + x, soft: true });
    ev.push({ type: 'boom', t: VS.t0 + 1.6, soft: true });
    const fl = TEXTS.find((T) => T.flag);
    if (fl) ev.push({ type: 'chime', t: fl.t0 + 0.9 });
    ev.push({ type: 'chime', t: 60.2, short: true });
    return ev.sort((a, b) => a.t - b.t);
  }

  window.VIDEO = { events, W, H, FPS, DURATION, render, ready, canvas, SAFE_RIGHT, SAFE_BOTTOM };
})();
