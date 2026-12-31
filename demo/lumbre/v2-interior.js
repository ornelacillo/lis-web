/* Lumbre · recorrido por dentro. Levanta el plano en 3D y calcula cómo rebota la luz. Sin librerías. */
window.LumbreInterior = (() => {
'use strict';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const uni = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const H = 2.6;
/* Materiales */
const M = { MURO: 0, PISO: 1, HORM: 2, OSCURA: 3, CLARA: 4, TELA: 5, MARMOL: 6, METAL: 7, LADRILLO: 8, CERAM: 9, LUZ: 10, ALFOMBRA: 11, LINO: 12, HOJA: 13, BALCON: 14, NEGRO: 15, CUADRO: 16, CORTINA: 17, LOZA: 18, ESPEJO: 19, PLAFON: 20 };
const ALBEDO = [.8, .4, .5, .13, .36, .46, .74, .04, .42, .58, .85, .55, .82, .13, .45, .03, .6, .85, .85, .1, .85];

/* ================= Escena ================= */
/* x = a lo ancho, y = altura, z = del fondo a la fachada oeste */
function Escena(u, arriba, P, tx) {
  const cajas = [], parches = [], lamparas = [], trabas = [], vidrios = [];
  const ph = u.tipo === 'PH', W = P.w;
  let azar = 11; const rnd = () => (azar = azar * 16807 % 2147483647) / 2147483647;
  const parche = (f, lu, lv, gu, gv, mat, caja = -1, cara = 0) => parches.push({ f, lu, lv, gu, gv, mat, caja, cara, w: clamp(Math.ceil(lu / tx) + 1, 2, 500), h: clamp(Math.ceil(lv / tx) + 1, 2, 500) });
  const cortes = (l, r) => { if (!r) return [0, 1]; const o = [], N = r > .03 ? 4 : 1; for (let i = 0; i <= N; i++) o.push(r * i / N / l); if (l - 2 * r > .01) o.push(.5); for (let i = N; i >= 0; i--) o.push(1 - r * i / N / l); return [...new Set(o)].sort((a, b) => a - b); };
  /* caja: o = { r: redondeo, fantasma: no tapa luz, giro: [eje, ángulo], nav: false } */
  const caja = (x0, y0, z0, x1, y1, z1, mat, o = {}) => {
    const a = [x0, y0, z0], b = [x1, y1, z1], id = cajas.length, c = a.map((v, i) => (v + b[i]) / 2), r = Math.min(o.r || 0, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2);
    if (!o.fantasma) cajas.push({ a, b, tipo: 0, mat, caras: Array(6).fill(0).map(() => [0, 0, 0, 0]), nav: o.nav });
    for (let eje = 0; eje < 3; eje++) for (const s of [0, 1]) {
      const U = eje === 0 ? 2 : 0, V = eje === 1 ? 2 : 1, lu = b[U] - a[U], lv = b[V] - a[V];
      const f = (q, t) => {
        let p = [0, 0, 0], n = [0, 0, 0]; p[eje] = s ? b[eje] : a[eje]; p[U] = lerp(a[U], b[U], q); p[V] = lerp(a[V], b[V], t); n[eje] = s ? 1 : -1;
        if (r) { const i = p.map((v, k) => clamp(v, a[k] + r, b[k] - r)); n = uni(p.map((v, k) => v - i[k])); p = i.map((v, k) => v + n[k] * r); }
        if (o.giro) { const [e, g] = o.giro, A = (e + 1) % 3, B = (e + 2) % 3, co = Math.cos(g), si = Math.sin(g), d = p.map((v, k) => v - c[k]); p[A] = c[A] + d[A] * co - d[B] * si; p[B] = c[B] + d[A] * si + d[B] * co; n = n.slice(); const nA = n[A], nB = n[B]; n[A] = nA * co - nB * si; n[B] = nA * si + nB * co; }
        return [p, n];
      };
      parche(f, lu, lv, cortes(lu, r), cortes(lv, r), mat, o.fantasma ? -1 : id, eje * 2 + s);
    }
  };
  const cil = (cx, cz, r, y0, y1, mat, o = {}) => {
    const id = cajas.length; if (!o.fantasma) cajas.push({ a: [cx - r, y0, cz - r], b: [cx + r, y1, cz + r], tipo: 1, mat, caras: Array(6).fill(0).map(() => [0, 0, 0, 0]), nav: o.nav });
    const r1 = o.r1 || r, k = o.fantasma ? -1 : id, N = r < .03 ? 10 : 36, g = [...Array(N + 1)].map((_, i) => i / N);
    parche((q, t) => { const a = q * 2 * Math.PI, R = lerp(r, r1, t); return [[cx + Math.cos(a) * R, lerp(y0, y1, t), cz + Math.sin(a) * R], [Math.cos(a), 0, Math.sin(a)]]; }, 2 * Math.PI * r, y1 - y0, g, [0, 1], mat, k, 0);
    if (r > .012) for (const s of [0, 1]) { const R = s ? r1 : r; parches.push({ f: (q, t) => [[cx + (2 * q - 1) * R, s ? y1 : y0, cz + (2 * t - 1) * R], [0, s ? 1 : -1, 0]], disco: N, lu: 2 * R, lv: 2 * R, mat, caja: k, cara: 2 + s, w: clamp(Math.ceil(2 * R / tx) + 1, 3, 200), h: clamp(Math.ceil(2 * R / tx) + 1, 3, 200) }); }
  };
  /* muro recto con huecos [desde, hasta, y0, y1] */
  const muro = (eje, c0, c1, a, b, huecos = [], mat = M.MURO, alto = H + .04) => {
    const q = (s, e, y0, y1) => { if (e - s < .005 || y1 - y0 < .05) return; eje === 'x' ? caja(c0, y0, s, c1, y1, e, mat) : caja(s, y0, c0, e, y1, c1, mat); };
    let k = a; for (const [s, e, y0, y1] of huecos) { q(k, s, -.04, alto); q(s, e, y1, alto); q(s, e, -.04, y0); k = e; } q(k, b, -.04, alto);
  };
  const PTA = 2.05, tab = .05, pv = (x, a, b, h = [], m) => muro('x', x - tab, x + tab, a, b, h.map(k => [...k, 0, PTA]), m), phz = (z, a, b, h = [], m) => muro('z', z - tab, z + tab, a, b, h.map(k => [...k, 0, PTA]), m);

  /* ---- Mobiliario, en coordenadas propias: a = ancho, b = de atrás hacia adelante ---- */
  const local = (x0, z0, x1, z1, fr) => (a0, b0, a1, b1, y0, y1, mat, o) => {
    if (fr === '+x') caja(x0 + b0, y0, z0 + a0, x0 + b1, y1, z0 + a1, mat, o); else if (fr === '-x') caja(x1 - b1, y0, z0 + a0, x1 - b0, y1, z0 + a1, mat, o);
    else if (fr === '+z') caja(x0 + a0, y0, z0 + b0, x0 + a1, y1, z0 + b1, mat, o); else caja(x0 + a0, y0, z1 - b1, x0 + a1, y1, z1 - b0, mat, o);
  };
  const giroDe = (fr, g) => fr === '+x' ? [2, g] : fr === '-x' ? [2, -g] : fr === '+z' ? [0, -g] : [0, g];
  const sofa = (x0, z0, x1, z1, fr) => {
    const l = local(x0, z0, x1, z1, fr), A = fr[1] === 'x' ? z1 - z0 : x1 - x0, B = fr[1] === 'x' ? x1 - x0 : z1 - z0, n = A > 2 ? 3 : 2, w = (A - .28) / n;
    l(0.02, .03, A - .02, B - .02, .1, .27, M.TELA, { r: .03 }); l(0, 0, .14, B, .1, .56, M.TELA, { r: .055 }); l(A - .14, 0, A, B, .1, .56, M.TELA, { r: .055 }); l(.1, 0, A - .1, .2, .1, .72, M.TELA, { r: .07 });
    for (let i = 0; i < n; i++) { l(.142 + i * w, .16, .138 + (i + 1) * w, B + .03, .26, .44, M.TELA, { r: .06 }); l(.15 + i * w, .16, .13 + (i + 1) * w, .36, .43, .8, M.TELA, { r: .09, fantasma: 1, giro: giroDe(fr, .16) }); }
    l(.2, .34, .62, .48, .44, .84, M.LINO, { r: .065, fantasma: 1, giro: giroDe(fr, .34) }); l(A - .64, .35, A - .22, .49, .44, .82, M.OSCURA, { r: .065, fantasma: 1, giro: giroDe(fr, .36) });
    for (const a of [.08, A - .12]) for (const b of [.06, B - .1]) l(a, b, a + .04, b + .04, 0, .1, M.METAL, { fantasma: 1 });
  };
  const cama = (x0, z0, x1, z1, fr, doble = true) => {
    const l = local(x0, z0, x1, z1, fr), A = fr[1] === 'x' ? z1 - z0 : x1 - x0, B = fr[1] === 'x' ? x1 - x0 : z1 - z0;
    l(-.12, 0, A + .12, .05, 0, 1.05, M.OSCURA, { r: .012 }); l(.03, .05, A - .03, B, .08, .26, M.OSCURA, { r: .012 }); l(0, .06, A, B, .26, .48, M.LINO, { r: .06 });
    l(-.03, .62, A + .03, B + .03, .3, .56, M.LINO, { r: .075 }); l(-.04, B * .66, A + .04, B + .04, .3, .585, M.TELA, { r: .08 });
    const n = doble ? 2 : 1, w = A / n; for (let i = 0; i < n; i++) { l(i * w + .07, .12, (i + 1) * w - .07, .52, .5, .66, M.LINO, { r: .075, fantasma: 1, giro: giroDe(fr, -.2) }); l(i * w + .11, .06, (i + 1) * w - .11, .22, .54, .96, M.LINO, { r: .075, fantasma: 1, giro: giroDe(fr, .22) }); }
  };
  const velador = (x, z, y = 0) => { cil(x, z, .055, y, y + .02, M.METAL, { fantasma: 1 }); cil(x, z, .009, y, y + .22, M.METAL, { fantasma: 1 }); cil(x, z, .1, y + .2, y + .37, M.LUZ, { r1: .075, fantasma: 1 }); lamparas.push([x, y + .28, z, .34]); };
  const mesita = (x, z, conLuz = true) => { cil(x, z, .19, .4, .43, M.OSCURA); cil(x, z, .018, 0, .4, M.METAL, { fantasma: 1 }); cil(x, z, .14, 0, .012, M.METAL, { fantasma: 1 }); if (conLuz) velador(x, z, .43); };
  const colgante = (x, z, y = 1.62) => { cil(x, z, .004, y + .16, H, M.METAL, { fantasma: 1 }); cil(x, z, .15, y, y + .16, M.LUZ, { r1: .05, fantasma: 1 }); lamparas.push([x, y + .02, z, .85]); };
  const pie = (x, z) => { cil(x, z, .14, 0, .02, M.METAL, { nav: false }); cil(x, z, .011, 0, 1.5, M.METAL, { fantasma: 1 }); cil(x, z, .2, 1.36, 1.66, M.LUZ, { r1: .15, fantasma: 1 }); lamparas.push([x, 1.5, z, 1.15]); };
  const banqueta = (x, z) => { cil(x, z, .17, .63, .67, M.CLARA); cil(x, z, .014, 0, .63, M.METAL, { fantasma: 1 }); cil(x, z, .16, 0, .014, M.METAL, { fantasma: 1 }); cil(x, z, .12, .24, .252, M.METAL, { fantasma: 1 }); };
  const silla = (x, z, fr) => { const l = local(x - .22, z - .23, x + .22, z + .23, fr); l(.01, .04, .43, .44, .42, .47, M.TELA, { r: .022 }); l(.02, 0, .42, .05, .58, .84, M.OSCURA, { r: .022 }); for (const a of [.03, .39]) { l(a, .01, a + .022, .032, 0, .82, M.OSCURA, { fantasma: 1 }); l(a, .4, a + .022, .422, 0, .43, M.OSCURA, { fantasma: 1 }); } };
  const mesaRedonda = (x, z, r, y, mat = M.OSCURA) => { cil(x, z, r, y - .035, y, mat); cil(x, z, r * .16, .02, y - .035, mat, { r1: r * .1 }); cil(x, z, r * .5, 0, .025, mat, { fantasma: 1 }); };
  const libros = (x, z, y) => { caja(x - .15, y, z - .11, x + .15, y + .032, z + .11, M.LINO, { r: .003, fantasma: 1 }); caja(x - .13, y + .032, z - .1, x + .12, y + .058, z + .09, M.NEGRO, { r: .003, fantasma: 1 }); };
  const jarron = (x, z, y, k = 1) => { cil(x, z, .05 * k, y, y + .09 * k, M.LOZA, { r1: .085 * k, fantasma: 1 }); cil(x, z, .085 * k, y + .09 * k, y + .2 * k, M.LOZA, { r1: .03 * k, fantasma: 1 }); cil(x, z, .03 * k, y + .2 * k, y + .25 * k, M.LOZA, { r1: .036 * k, fantasma: 1 }); };
  const planta = (x, z, alto = 1.7, nh = 130) => { trabas.push([x - .22, x + .22, z - .22, z + .22]);
    cil(x, z, .15, 0, .34, M.LOZA, { r1: .19 }); cil(x, z, .17, .3, .325, M.NEGRO, { fantasma: 1 }); for (const [dx, dz] of [[0, 0], [.03, .02], [-.025, .03]]) cil(x + dx, z + dz, .011, .3, alto * .72, M.OSCURA, { fantasma: 1 });
    for (let i = 0; i < nh; i++) {
      const t = rnd(), a = rnd() * 6.283, y = lerp(alto * .42, alto, t), R = .36 * Math.sin(Math.PI * clamp(t * .8 + .16, 0, 1)) * Math.sqrt(rnd()), c = [x + Math.cos(a) * R, y, z + Math.sin(a) * R], g = a + (rnd() - .5) * 1.6, cae = rnd() * .9 - .15, L = .13 + rnd() * .1, an = L * .23;
      const d = uni([Math.cos(g), -cae, Math.sin(g)]), s = [-Math.sin(g), 0, Math.cos(g)], n = uni([s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]]), nn = n[1] < 0 ? n.map(v => -v) : n;
      parche((q, v) => { const w = an * Math.sin(Math.PI * Math.pow(v, .8)) * (2 * q - 1); return [[0, 1, 2].map(k => c[k] + d[k] * v * L + s[k] * w - (k === 1 ? v * v * L * .35 : 0) + (k === 1 ? Math.abs(2 * q - 1) * .008 : 0)), nn]; }, .05, .05, [0, .5, 1], [0, .25, .5, .75, 1], M.HOJA);
    }
  };
  const cuadro = (eje, c, s, e, y0, y1, lado) => { const g = .034, m = .022, f = .028; eje === 'x' ? caja(lado > 0 ? c : c - f, y0 - m, s - m, lado > 0 ? c + f : c, y1 + m, e + m, M.OSCURA, { fantasma: 1 }) : caja(s - m, y0 - m, lado > 0 ? c : c - f, e + m, y1 + m, lado > 0 ? c + f : c, M.OSCURA, { fantasma: 1 }); eje === 'x' ? caja(lado > 0 ? c : c - g, y0, s, lado > 0 ? c + g : c, y1, e, M.CUADRO, { fantasma: 1 }) : caja(s, y0, lado > 0 ? c : c - g, e, y1, lado > 0 ? c + g : c, M.CUADRO, { fantasma: 1 }); };
  const cortina = (x0, x1, z = 7.87) => { const l = x1 - x0, n = Math.round(l / .085), G = [...Array(n * 8 + 1)].map((_, i) => i / (n * 8)); parche((q, t) => { const a = q * n * 2 * Math.PI, k = .035 * (1.15 - .3 * t); return [[x0 + q * l, .015 + t * (H - .03), z + Math.sin(a) * k], uni([-Math.cos(a) * k * n * 2 * Math.PI / l, 0, 1])]; }, l * 2.5, H, G, [0, 1], M.CORTINA); };
  const cocina = (z0, z1) => { // sobre la pared x = 0
    caja(0, .08, z0, .6, .88, z1, M.CLARA); caja(0, 0, z0, .54, .08, z1, M.NEGRO, { fantasma: 1 }); caja(0, .88, z0, .63, .92, z1, M.MARMOL, { r: .004 }); caja(0, .92, z0, .015, 1.5, z1, M.MARMOL, { fantasma: 1 });
    caja(0, 1.5, z0, .34, H, z1, M.OSCURA); caja(.05, 1.492, z0 + .05, .3, 1.5, z1 - .05, M.LUZ, { fantasma: 1 }); lamparas.push([.3, 1.45, lerp(z0, z1, .3), .3], [.3, 1.45, lerp(z0, z1, .75), .3]);
    const m = lerp(z0, z1, .68); caja(.1, .92, m - .3, .52, .926, m + .3, M.NEGRO, { fantasma: 1 }); const g = lerp(z0, z1, .28); caja(.12, .915, g - .27, .5, .922, g + .27, M.METAL, { fantasma: 1 }); cil(.08, g, .012, .92, 1.22, M.METAL, { fantasma: 1 }); caja(.07, 1.2, g - .012, .28, 1.222, g + .012, M.METAL, { r: .008, fantasma: 1 });
    jarron(.3, z0 + .16, .92, .8);
  };
  const banio = (x0, z0, x1, z1, puerta) => { // vanitory y espejo contra x1, inodoro, ducha al fondo
    caja(x0, 0, z0, x1, .012, z1, M.CERAM, { fantasma: 1 }); const zc = (z0 + z1) / 2;
    caja(x1 - .45, .45, zc - .1, x1, .8, z1 - .1, M.CLARA, { r: .004 }); caja(x1 - .47, .8, zc - .12, x1, .84, z1 - .08, M.MARMOL, { r: .004 }); caja(x1 - .012, 1.05, zc, x1, 1.95, z1 - .2, M.ESPEJO, { fantasma: 1 }); cil(x1 - .24, (zc + z1) / 2, .17, .84, .95, M.LOZA, { r1: .2, fantasma: 1 });
    caja(x1 - .55, .05, z0 + .18, x1 - .02, .42, z0 + .54, M.LOZA, { r: .09 }); lamparas.push([(x0 + x1) / 2, H - .15, zc, -.6]); cil((x0 + x1) / 2, zc, .14, H - .05, H, M.PLAFON, { fantasma: 1 });
  };
  const puerta = (x0, x1) => { caja(x0, 0, 0, x1, PTA, .035, M.OSCURA, { r: .004 }); caja(x0 + .08, .98, .035, x0 + .1, 1.12, .07, M.METAL, { r: .008, fantasma: 1 }); };

  /* ---- Cáscara ---- */
  const zf = ph ? 13.6 : 9.6, [b0, b1] = u.balcon, hayEsc = ph, EX = 6.2, EZ0 = 3.25, EZ1 = 6.35;
  caja(-.2, -.2, -.2, W + .2, 0, 8.2, M.PISO, { nav: false });
  if (hayEsc) { caja(-.2, H, -.2, EX, H + .3, 8.2, M.HORM); caja(EX, H, -.2, W + .2, H + .3, EZ0, M.HORM); caja(EX, H, EZ1, W + .2, H + .3, 8.2, M.HORM); caja(EX - .1, H + .3, EZ0 - .1, EX, 5.4, EZ1, M.MURO); caja(EX, H + .3, EZ1, W, 5.4, EZ1 + .1, M.MURO); caja(EX, H + .3, EZ0 - .1, W, 5.4, EZ0, M.MURO); caja(W, H, EZ0, W + .15, 5.4, EZ1, M.MURO); caja(EX, 5.4, EZ0, W, 5.6, EZ1, M.MURO); lamparas.push([6.66, 5, 4.6, .9]); }
  else caja(-.2, H, -.2, W + .2, H + .3, 8.2, M.HORM);

  muro('x', -.2, 0, -.2, 8.2, u.tipo === 'A' ? [[.8, 2.4, .9, 2.2]] : [], M.MURO); muro('x', W, W + .2, -.2, 8.2, [], ph ? M.LADRILLO : M.MURO);
  muro('z', -.2, 0, 0, W); muro('z', 8, 8.2, 0, W, u.ventanas.map(v => [...v, 0, 2.4]));
  u.ventanas.forEach(([a, b], k) => {
    const n = Math.max(2, Math.round((b - a) / 1.15)); for (let i = 0; i <= n; i++) { const x = clamp(lerp(a, b, i / n), a + .022, b - .022); caja(x - .022, 0, 8.07, x + .022, 2.4, 8.14, M.METAL); }
    caja(a, 2.355, 8.07, b, 2.4, 8.14, M.METAL, { fantasma: 1 }); caja(a, 0, 8.07, b, .03, 8.14, M.METAL, { fantasma: 1 });
    const libre = k ? -1 : ph ? 2 : Math.floor(n / 2); for (let i = 0; i < n; i++) if (i !== libre) { const p = lerp(a, b, i / n), q = lerp(a, b, (i + 1) / n); vidrios.push([p, 0, 8.105, q, 2.4]); trabas.push([p, q, 8.05, 8.15]); }
    const c = Math.min(.62, (b - a) * .2); cortina(a - .1, a - .1 + c); cortina(b + .08 - c, b + .08);
  });
  /* balcón o terraza, y el balcón de arriba, que hace sombra */
  if (ph) { caja(0, -.2, 8.2, W, -.01, 13.6, M.HORM, { nav: false }); caja(0, 0, 13.42, W, .12, 13.6, M.HORM); caja(-.2, 0, 8.2, 0, 1.9, 13.6, M.HORM); caja(W, 0, 8.2, W + .2, 1.9, 13.6, M.HORM); }
  else caja(b0, -.2, 8.2, b1, -.01, 9.6, M.BALCON, { nav: false });
  const camino = []; if (ph) camino.push([.02, 13.51], [W - .02, 13.51]); else { const K = 1.19, L = b0 + .06, Q = b1 - .06, z = 9.54; camino.push([L, 8.2]); for (let i = 0; i <= 12; i++) { const a = Math.PI - i / 12 * Math.PI / 2; camino.push([L + K + K * Math.cos(a), z - K + K * Math.sin(a)]); } for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 - i / 12 * Math.PI / 2; camino.push([Q - K + K * Math.cos(a), z - K + K * Math.sin(a)]); } camino.push([Q, 8.2]); }
  const largo = [0]; for (let i = 1; i < camino.length; i++) largo.push(largo[i - 1] + Math.hypot(camino[i][0] - camino[i - 1][0], camino[i][1] - camino[i - 1][1])); const LT = largo[largo.length - 1];
  const en = s => { let i = 1; while (i < largo.length - 1 && largo[i] < s) i++; const t = (s - largo[i - 1]) / (largo[i] - largo[i - 1] || 1), A = camino[i - 1], B = camino[i], d = uni([B[0] - A[0], 0, B[1] - A[1]]); return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), d]; };
  const y00 = ph ? .12 : -.01; for (const [y, r] of [[1.05, .02], [y00 + .07, .012]]) for (let i = 1; i < camino.length; i++) parche((q, t) => { const [x, z, d] = en(lerp(largo[i - 1], largo[i], clamp(q, .001, .999))), a = t * 2 * Math.PI, n = [-d[2] * Math.cos(a), Math.sin(a), d[0] * Math.cos(a)]; return [[x + n[0] * r, y + n[1] * r, z + n[2] * r], n]; }, largo[i] - largo[i - 1], .12, [0, 1], [0, .125, .25, .375, .5, .625, .75, .875, 1], M.METAL);
  for (let s = .05; s < LT; s += .11) { const [x, z] = en(s); parche((q, t) => { const a = q * 2 * Math.PI; return [[x + Math.cos(a) * .0075, lerp(y00, 1.04, t), z + Math.sin(a) * .0075], [Math.cos(a), 0, Math.sin(a)]]; }, .05, .3, [0, .17, .33, .5, .67, .83, 1], [0, 1], M.METAL); }
  if (arriba) caja(arriba[0], H + .08, 8.2, arriba[1], H + .3, 9.6, M.BALCON);

  let inicio;
  if (u.tipo === 'A') {
    pv(3, 0, 3); phz(3, 0, 5.3, [[2, 2.8]]); pv(4.9, 0, 3, [[1.1, 1.9]]); pv(5.3, 3.9, 8, [], M.LADRILLO); phz(3.9, 5.3, 8.5, [[5.5, 6.3], [7.1, 7.8]]); pv(6.5, 0, 3.9, [[.6, 1.4]]); phz(2.1, 6.5, 8.5); puerta(5.2, 6.1);
    cocina(3.4, 5.9); caja(1.75, .08, 3.85, 3.65, .88, 4.5, M.OSCURA, { r: .004 }); caja(1.7, .88, 3.72, 3.7, .92, 4.65, M.MARMOL, { r: .004 }); for (const x of [2.1, 2.7, 3.3]) banqueta(x, 4.88); colgante(2.2, 4.2); colgante(3.2, 4.2); jarron(3.4, 4.05, .92);
    caja(1.35, 0, 5.35, 4.75, .014, 7.45, M.ALFOMBRA, { fantasma: 1 }); sofa(1.45, 5.35, 2.35, 7.35, '+x'); mesaRedonda(3.25, 6.45, .42, .33, M.OSCURA); mesaRedonda(3.62, 5.86, .25, .44, M.MARMOL); libros(3.18, 6.5, .33); jarron(3.62, 5.86, .44, .7);
    caja(4.87, .16, 5.1, 5.23, .5, 7.1, M.OSCURA, { r: .006 }); libros(5.04, 5.5, .5); jarron(5.05, 6.85, .5, 1.1); cuadro('x', 5.25, 5.55, 6.65, .85, 2.05, -1); pie(1.12, 7.4); planta(4.86, 7.42);
    cama(6.62, 4.72, 8.45, 6.42, '-x'); mesita(8.22, 4.42); mesita(8.22, 6.72); caja(6.15, 0, 4.35, 7.7, .014, 6.8, M.ALFOMBRA, { fantasma: 1 }); cuadro('z', 3.95, 6.4, 7, 1.1, 1.9, 1);
    cama(.12, .1, 1.05, 2.05, '+z', false); mesita(1.32, .3); caja(3.15, .72, .06, 4.75, .75, .62, M.CLARA, { r: .004 }); caja(3.17, 0, .08, 3.2, .72, .6, M.METAL); caja(4.7, 0, .08, 4.73, .72, .6, M.METAL); silla(3.95, .95, '-z'); velador(3.35, .25, .75); libros(4.3, .3, .75); cuadro('z', .05, 3.6, 4.3, 1.15, 2, 1);
    banio(6.55, 0, 8.5, 2.05); banio(6.55, 2.15, 8.5, 3.85); lamparas.push([5.7, 2.45, 1.6, -.5]); cil(5.7, 1.6, .1, H - .04, H, M.PLAFON, { fantasma: 1 });
    inicio = [4.55, 4.35, Math.atan2(-1.9, 3), -.05];
  } else if (u.tipo === 'B') {
    pv(3.05, 0, 8, [[.5, 1.3], [2.6, 3.4], [4.4, 5.2]]); phz(2, 3.05, 5.75); phz(4, 3.05, 5.75); puerta(1, 1.9);
    cocina(1.5, 4); mesaRedonda(1.78, 4.72, .47, .74, M.OSCURA); silla(1.78, 4.05, '+z'); silla(1.78, 5.4, '-z'); silla(2.45, 4.72, '-x'); colgante(1.78, 4.72, 1.5); jarron(1.7, 4.68, .74, .9);
    caja(.75, 0, 5.75, 2.75, .014, 7.5, M.ALFOMBRA, { fantasma: 1 }); sofa(.05, 5.75, .92, 7.45, '+x'); mesaRedonda(1.62, 6.6, .36, .34, M.OSCURA); libros(1.6, 6.62, .34); pie(.3, 5.5); cuadro('x', 0, 6, 7.2, 1.15, 2.05, 1); caja(2.7, .16, 5.6, 3, .48, 7, M.OSCURA, { r: .006 }); jarron(2.85, 6.7, .48, 1.1); libros(2.85, 5.95, .48); planta(2.7, 7.42, 1.6, 110);
    cama(3.75, 4.72, 5.7, 6.42, '-x'); mesita(5.48, 4.42); mesita(5.48, 6.72); caja(3.45, 0, 4.4, 5, .014, 6.8, M.ALFOMBRA, { fantasma: 1 });
    banio(3.1, 2.05, 5.75, 3.95); caja(3.3, 0, .02, 5.7, 2.4, .6, M.CLARA); lamparas.push([1.5, 2.45, .8, -.5]); cil(1.5, .8, .1, H - .04, H, M.PLAFON, { fantasma: 1 });
    inicio = [2.45, 3.6, Math.atan2(-.75, 3), -.06];
  } else {
    pv(3.6, 0, 3.2, [[.6, 2.4]]); phz(3.2, 0, .5); pv(5.5, 0, 3.2, [[1.2, 2]]); phz(3.2, 5.5, W); puerta(4.1, 5);
    cocina(.1, 2.9); caja(1.62, .08, .95, 2.48, .88, 2.7, M.OSCURA, { r: .004 }); caja(1.55, .88, .9, 2.65, .92, 2.75, M.MARMOL, { r: .004 }); for (const z of [1.25, 1.85, 2.45]) banqueta(2.86, z); colgante(2.1, 1.4); colgante(2.1, 2.25); jarron(1.9, 2.5, .92);
    caja(3.1, .7, 3.95, 5.1, .74, 4.85, M.OSCURA, { r: .006 }); for (const x of [3.35, 4.8]) caja(x, 0, 4.05, x + .05, .7, 4.75, M.OSCURA); for (const x of [3.6, 4.1, 4.6]) { silla(x, 3.68, '+z'); silla(x, 5.12, '-z'); } colgante(3.7, 4.4, 1.55); colgante(4.5, 4.4, 1.55); jarron(4.1, 4.4, .74, 1.1);
    caja(.7, 0, 5.35, 4.3, .014, 7.6, M.ALFOMBRA, { fantasma: 1 }); sofa(.12, 5.3, 1.05, 7.5, '+x'); mesaRedonda(2.1, 6.55, .48, .33, M.OSCURA); mesaRedonda(2.62, 6, .27, .44, M.MARMOL); libros(2.05, 6.6, .33); pie(.35, 5.02); cuadro('x', 0, 5.7, 7.1, 1.2, 2.2, 1); planta(5.6, 7.35, 1.9, 150);
    caja(3.5, .1, 6.1, 4.25, .4, 6.85, M.TELA, { r: .09 }); caja(4.07, .1, 6.1, 4.27, .76, 6.85, M.TELA, { r: .08 });
    for (let i = 0; i < 16; i++) { const y = (i + 1) * 2.9 / 17, z = 7.3 - i * .25; if (z - .27 > EZ0 - .02) caja(EX + .02, y - .05, z - .28, W, y, z, M.CLARA, { nav: true }); }
    banio(5.55, 0, W, 3.15); caja(1, .22, 9.6, 1.7, .32, 11.5, M.CLARA, { r: .02 }); caja(1, .32, 9.6, 1.7, .42, 11.5, M.LINO, { r: .045 }); caja(2.2, .22, 9.6, 2.9, .32, 11.5, M.CLARA, { r: .02 }); caja(2.2, .32, 9.6, 2.9, .42, 11.5, M.LINO, { r: .045 }); caja(4.4, .12, 12.2, 6.8, .4, 13, M.LINO, { r: .06 }); planta(6.7, 8.75, 1.7, 90); planta(.35, 12.9, 1.8, 90);
    lamparas.push([4.5, 2.45, .8, -.5]); cil(4.5, .8, .1, H - .04, H, M.PLAFON, { fantasma: 1 });
    inicio = [4.9, 3.35, Math.atan2(-2.4, 4), -.05];
  }
  return { cajas, parches, lamparas: lamparas.slice(0, 14), trabas, vidrios, inicio, W, zf, ph, arriba, balcon: u.balcon, piso: u.piso };
}

/* ================= Sombreadores ================= */
const COMUN = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uCajas; uniform int uN; uniform vec2 uAtlas; uniform vec3 uSol; uniform float uSolI, uCielo; uniform vec4 uBal; uniform float uPH;
const float PI = 3.14159265;
float cielo(vec3 d) { float L = uCielo * (1.15 - .5 * clamp(d.y, 0., 1.) + .9 * pow(max(dot(d, uSol), 0.), 6.)); return mix(uCielo * .3 + uSolI * .03, L, smoothstep(-.06, .0, d.y)); }
/* rayo contra todas las cajas y cilindros */
float rayo(vec3 o, vec3 d, float tm, out int id, out vec3 n) {
  id = -1; n = vec3(0.); d += vec3(equal(d, vec3(0.))) * 1e-6; vec3 inv = 1. / d; float t = tm;
  for (int i = 0; i < uN; i++) {
    vec4 a = texelFetch(uCajas, ivec2(0, i), 0); vec3 b = texelFetch(uCajas, ivec2(1, i), 0).xyz;
    vec3 p = (a.xyz - o) * inv, q = (b - o) * inv, lo = min(p, q), hi = max(p, q); float tn = max(max(lo.x, lo.y), lo.z), tf = min(min(hi.x, hi.y), hi.z);
    if (tn > tf || tf < 0. || tn > t) continue;
    if (a.w < .5) { if (tn > 0.) { t = tn; id = i; n = -sign(d) * vec3(greaterThanEqual(lo, vec3(tn))); } }
    else { vec2 c = (a.xz + b.xz) * .5, e = o.xz - c; float r = (b.x - a.x) * .5, A = dot(d.xz, d.xz), B = dot(e, d.xz), D = B * B - A * (dot(e, e) - r * r);
      if (D > 0.) { float s = (-B - sqrt(D)) / A, y = o.y + d.y * s; if (s > 0. && s < t && y > a.y && y < b.y) { t = s; id = i; n = vec3((e + d.xz * s) / r, 0.).xzy; }
        float ty = ((d.y > 0. ? a.y : b.y) - o.y) * inv.y; vec2 k = e + d.xz * ty; if (ty > 0. && ty < t && dot(k, k) < r * r) { t = ty; id = i; n = vec3(0., -sign(d.y), 0.); } } }
  }
  return id < 0 ? -1. : t;
}
bool tapado(vec3 o, vec3 d, float tm) { int i; vec3 n;
  d += vec3(equal(d, vec3(0.))) * 1e-6; vec3 inv = 1. / d;
  for (int i = 0; i < uN; i++) {
    vec4 a = texelFetch(uCajas, ivec2(0, i), 0); vec3 b = texelFetch(uCajas, ivec2(1, i), 0).xyz;
    vec3 p = (a.xyz - o) * inv, q = (b - o) * inv, lo = min(p, q), hi = max(p, q); float tn = max(max(lo.x, lo.y), lo.z), tf = min(min(hi.x, hi.y), hi.z);
    if (tn > tf || tn <= 0. || tn > tm) continue; if (a.w < .5) return true;
    vec2 c = (a.xz + b.xz) * .5, e = o.xz - c; float r = (b.x - a.x) * .5, A = dot(d.xz, d.xz), B = dot(e, d.xz), D = B * B - A * (dot(e, e) - r * r); if (D <= 0.) continue;
    float s = (-B - sqrt(D)) / A, y = o.y + d.y * s; if (s > 0. && s < tm && y > a.y && y < b.y) return true;
    float ty = ((d.y > 0. ? a.y : b.y) - o.y) * inv.y; vec2 k = e + d.xz * ty; if (ty > 0. && ty < tm && dot(k, k) < r * r) return true;
  } return false; }
float baranda(vec3 o, vec3 d, float ancho) { if (d.z < .01) return 1.; float z = uPH > .5 ? 13.5 : 9.54, t = (z - o.z) / d.z; if (t < 0.) return 1.; vec3 p = o + d * t; if (p.y > 1.08 || p.y < .0 || p.x < uBal.x || p.x > uBal.y) return 1.; if (p.y > 1.03) return .1; float w = max(ancho, .004), k = abs(fract(p.x / .11) - .5) * .11; return 1. - smoothstep(-w, w, .0075 - k) * min(1., .0075 / w * 1.0 + .13); }
vec2 donde(int id, vec3 n, vec3 p, out vec4 R) {
  vec4 a = texelFetch(uCajas, ivec2(0, id), 0); vec3 b = texelFetch(uCajas, ivec2(1, id), 0).xyz, k = clamp((p - a.xyz) / max(b - a.xyz, 1e-4), 0., 1.), m = abs(n); int c; vec2 q;
  if (a.w > .5 && m.y < .5) { c = 0; q = vec2(fract(atan(n.z, n.x) / (2. * PI)), k.y); }
  else if (m.y >= m.x && m.y >= m.z) { c = n.y > 0. ? 3 : 2; q = k.xz; } else if (m.x >= m.z) { c = n.x > 0. ? 1 : 0; q = k.zy; } else { c = n.z > 0. ? 5 : 4; q = k.xy; }
  R = texelFetch(uCajas, ivec2(2 + c, id), 0); return (R.xy + .5 + q * (R.zw - 1.)) / uAtlas; }
uint sem; float az() { sem = sem * 747796405u + 2891336453u; uint w = ((sem >> ((sem >> 28u) + 4u)) ^ sem) * 277803737u; return float((w >> 22u) ^ w) / 4294967296.; }
vec3 cosa(vec3 n, vec2 r) { float s = n.z >= 0. ? 1. : -1., a = -1. / (s + n.z), b = n.x * n.y * a; vec3 T = vec3(1. + s * n.x * n.x * a, s * b, -s * n.x), B = vec3(b, s + n.y * n.y * a, -n.y); float f = 2. * PI * r.x, q = sqrt(r.y); return normalize(T * cos(f) * q + B * sin(f) * q + n * sqrt(max(0., 1. - r.y))); }
`;
const VPASO = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;
/* un paso de cálculo de luz: cada punto de cada superficie tira rayos y junta lo que encuentra */
const FLUZ = COMUN + `
uniform sampler2D uPos, uNor, uAntes, uSuave; uniform vec4 uLamp[14]; uniform int uNL, uPaso, uRayos; uniform float uMezcla, uLam; out vec4 sale;
void main() {
  ivec2 tx = ivec2(gl_FragCoord.xy); vec4 P = texelFetch(uPos, tx, 0); if (P.w < .5) { sale = vec4(0.); return; }
  vec3 N = texelFetch(uNor, tx, 0).xyz, o = P.xyz + N * .006; sem = uint(tx.x) * 1973u + uint(tx.y) * 9277u + 26699u; vec2 giro = vec2(az(), az()); vec2 g3 = vec2(az(), az()); sem += uint(uPaso) * 7919u;
  float ind = 0., lam = 0., sol = 0.;
  for (int s = 0; s < uRayos; s++) {
    float k = float(uPaso * uRayos + s); vec2 r = fract(giro + k * vec2(.7548776662, .5698402910)); vec3 d = cosa(N, r), n; int id; float t = rayo(o, d, 200., id, n);
    if (id < 0) ind += PI * min(cielo(d), uCielo * 2.) * baranda(o, d, .05);
    else { vec4 R; vec2 q = donde(id, n, o + d * t, R); if (R.z > .5) { vec4 L = texture(uSuave, q); ind += texelFetch(uCajas, ivec2(1, id), 0).w * (L.x + L.y + L.z) / max(L.w, .02); } else ind += .25 * PI * uCielo + .2 * uSolI * max(uSol.y, 0.); }
  }
  float c = dot(N, uSol); vec3 j = vec3(az(), az(), az()) - .5;
  if (c > 0. && uSolI > 0.) { vec3 sd = normalize(uSol + j * .012); if (!tapado(o, sd, 200.)) sol = uSolI * c * baranda(o, sd, .02); }
  for (int i = 0; i < uNL; i++) { if (uLam <= 0. && uLamp[i].w > 0.) continue; vec3 l = uLamp[i].xyz + (vec3(az(), az(), az()) - .5) * .16 - o; float D = dot(l, l), q = sqrt(D); l /= q; float e = dot(N, l); if (e > 0. && !tapado(o, l, q - .05)) lam += (uLamp[i].w < 0. ? -uLamp[i].w * max(uLam, .7) : uLam * uLamp[i].w) * e / (D + .03); }
  vec4 a = texelFetch(uAntes, tx, 0); sale = vec4(mix(a.xyz, vec3(ind / float(uRayos), lam, sol), uMezcla), 1.);
}`;
/* quita el grano sin mezclar superficies distintas */
const FSUAVE = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uLuz, uPos, uNor; out vec4 sale;
void main() { ivec2 c = ivec2(gl_FragCoord.xy); vec4 P = texelFetch(uPos, c, 0); vec4 L = texelFetch(uLuz, c, 0); if (P.w < .5) { sale = vec4(0.); return; } vec3 N = texelFetch(uNor, c, 0).xyz; float s = 0., w = 0.; ivec2 M = textureSize(uLuz, 0) - 1;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { ivec2 q = clamp(c + ivec2(i, j), ivec2(0), M); vec4 p = texelFetch(uPos, q, 0); if (p.w < .5) continue; vec3 d = p.xyz - P.xyz; float k = exp(-dot(d, d) * 130.) * pow(max(dot(N, texelFetch(uNor, q, 0).xyz), 0.), 6.); s += texelFetch(uLuz, q, 0).x * k; w += k; }
  sale = vec4(w > 0. ? s / w : L.x, L.yz, 1.); }`;
const FOJO = `#version 300 es
precision highp float; uniform sampler2D uLuz; uniform vec4 uZona; uniform float uFuera; out vec4 sale;
void main() { float s = 0., w = 0.; for (int j = 0; j < 16; j++) for (int i = 0; i < 16; i++) { vec2 q = uZona.xy + (vec2(i, j) + .5) / 16. * uZona.zw; vec4 L = texelFetch(uLuz, ivec2(q), 0); if (L.w > .5) { s += log(max(L.x + L.y + uFuera * .28 * L.z, 1e-4)); w += 1.; } } sale = vec4(exp(s / max(w, 1.)), 0., 0., 1.); }`;
const VVER = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aL; uniform mat4 uVP; uniform vec2 uJit; centroid out vec3 vP, vN; centroid out vec2 vL; flat out int vM;
void main() { vP = aP; vN = aN; vL = aL.xy; vM = int(aL.z + .5); gl_Position = uVP * vec4(aP, 1.); gl_Position.xy += uJit * gl_Position.w; }`;
const FVER = COMUN + `
centroid in vec3 vP, vN; centroid in vec2 vL; flat in int vM; uniform sampler2D uLuz; uniform vec3 uOjo, uMarca; uniform int uCuadro; uniform float uLam; out vec4 sale;
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ru(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { return ru(p) * .5 + ru(p * 2.03 + 7.1) * .25 + ru(p * 4.1 + 3.7) * .125 + ru(p * 8.2 + 1.3) * .0625; }
float raya(float x, float w) { float f = fwidth(x) + 1e-5; return smoothstep(w + f, w, abs(fract(x + .5) - .5)) * min(1., (w * 2.5) / f); }
vec2 plano(vec3 p, vec3 n) { vec3 m = abs(n); return m.y > m.x && m.y > m.z ? p.xz : m.x > m.z ? p.zy : p.xy; }
void main() {
  if (vM == ${M.BALCON}) { float dx = max(max(uBal.x + 1.25 - vP.x, vP.x - uBal.y + 1.25), 0.), dy = max(vP.z - 8.35, 0.); if (vP.y < .5 && dx * dx + dy * dy > 1.5625) discard; }
  vec3 N = normalize(vN), V = normalize(uOjo - vP); bool atras = dot(N, V) < 0.; if (atras) N = -N; vec2 p = plano(vP, vN), fw = fwidth(p); float px = max(fw.x, fw.y);
  float al = .8, f0 = 0., rug = .3, luzP = 0.; vec3 bN = N; float fino = smoothstep(.004, .0008, px);
  if (vM == ${M.MURO}) { al = .8 + (fb(p * 2.) - .47) * .03; }
  else if (vM == ${M.PISO}) { float c = p.x / .16, i = floor(c), z = p.y / 2.1 + h2(vec2(i, 3.)), j = floor(z), t = h2(vec2(i, j)); float v = fb(vec2(p.x * 34. + t * 90., p.y * 1.7 + t * 40.)), g = ru(vec2(p.x * 260., p.y * 7. + t * 9.)); al = .3 + .11 * t + .16 * (v - .45) + .06 * (g - .5) * fino; al *= 1. - .55 * max(raya(c, .009), raya(z, .0009)); f0 = .045; rug = .10 + .05 * v; }
  else if (vM == ${M.HORM} || vM == ${M.BALCON}) { al = .47 + (fb(p * 1.3) - .47) * .2 + (fb(p * 9.) - .47) * .08; al *= 1. - .16 * raya(p.x / .62, .004); }
  else if (vM == ${M.OSCURA} || vM == ${M.CLARA}) { vec2 q = abs(vN.y) > .5 ? p.yx : p; float v = fb(vec2(q.x * 26., q.y * 1.6 + floor(q.x / .6) * 5.)); bool o = vM == ${M.OSCURA}; al = o ? .1 + .09 * v : .3 + .16 * v; if (!o && abs(vN.y) < .5) al *= 1. - .75 * raya(p.x / .6, .0035); f0 = .04; rug = .16; }
  else if (vM == ${M.TELA}) { float w = sin(p.x * 900.) * sin(p.y * 900.); al = .44 + (fb(p * 7.) - .47) * .06 + w * .07 * fino; }
  else if (vM == ${M.MARMOL}) { vec2 q = p * 1.6 + vP.y; float w = fb(q * 1.4 + fb(q * 2.3) * 1.9); al = .78 - .42 * pow(1. - min(abs(w - .47) * 9., 1.), 3.) - .1 * fb(q * 3.); f0 = .05; rug = .03; }
  else if (vM == ${M.METAL}) { al = .035; f0 = .12; rug = .22; }
  else if (vM == ${M.LADRILLO}) { vec2 q = p / vec2(.255, .068); float f = floor(q.y); q.x += mod(f, 2.) * .5; float t = h2(vec2(floor(q.x), f)), m = max(raya(q.x, .02), raya(q.y, .075)); al = mix(.36 + .22 * t + (fb(p * 24.) - .47) * .16, .56, m); vec2 e = fract(q) - .5; float rel = smoothstep(.02, .003, px); vec3 T = abs(vN.x) > .5 ? vec3(0, 0, 1) : vec3(1, 0, 0); bN = normalize(N + rel * (T * smoothstep(.44, .5, abs(e.x)) * sign(e.x) * .5 + vec3(0, 1, 0) * smoothstep(.38, .5, abs(e.y)) * sign(e.y) * .7 + (vec3(ru(p * 60.), ru(p * 60. + 9.), ru(p * 60. + 5.)) - .5) * .25)); }
  else if (vM == ${M.CERAM}) { al = .56 + (fb(p * 2.2) - .47) * .22; al *= 1. - .3 * max(raya(p.x / .6, .003), raya(p.y / .6, .003)); f0 = .04; rug = .08; }
  else if (vM == ${M.LUZ}) { luzP = uLam; al = .85; }
  else if (vM == ${M.PLAFON}) { luzP = max(uLam, .7); al = .85; }
  else if (vM == ${M.ALFOMBRA}) { al = .56 + (ru(p * 420.) - .5) * .22 * fino + (fb(p * 5.) - .47) * .08; al *= 1. - .14 * raya(p.y / .3, .03); }
  else if (vM == ${M.LINO}) { al = .8 + (ru(p * vec2(700., 90.)) - .5) * .08 * fino + (fb(p * 6.) - .47) * .05; }
  else if (vM == ${M.HOJA}) { al = .12; f0 = .04; rug = .35; }
  else if (vM == ${M.NEGRO}) { al = .025; f0 = .05; rug = .05; }
  else if (vM == ${M.CUADRO}) { float b = vP.x * .0 + (abs(vN.x) > .5 ? vP.z : vP.x); al = smoothstep(-.004, .004, (vP.y - 1.42) + sin(b * 1.7 + 1.) * .42) * .76 + .1; al += (ru(p * 300.) - .5) * .05 * fino; }
  else if (vM == ${M.LOZA}) { al = .8; f0 = .04; rug = .12; }
  else if (vM == ${M.ESPEJO}) { al = .02; f0 = .9; rug = 0.; }
  vec4 L4 = texture(uLuz, vL); vec3 L = L4.xyz / max(L4.w, .02); float E = L.x + L.y; sem = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(uCuadro) * 26699u; az();
  vec3 j = uCuadro > 0 ? vec3(az(), az(), az()) - .5 : vec3(0.); vec3 o = vP + N * .006; if (vP.z < 8.05 && o.y > 2.59 && o.y < 2.65) o.y = 2.59; vec3 S = normalize(uSol + j * .011); float c = dot(bN, S);
  if (vM == ${M.CORTINA}) { float q = abs(dot(N, S)); float s = uSolI > 0. && !tapado(vP + S * .06, S, 200.) ? uSolI * q : 0.; E = E * .75 + uCielo * 1.1 + s * .4; al = .8 + .05 * (ru(p * 500.) - .5) * fino; }
  else if (vM == ${M.HOJA}) { float q = abs(dot(N, S)); if (uSolI > 0. && !tapado(vP + S * .02, S, 200.)) E += uSolI * (q * .8 + .1); }
  else if (uSolI > 0. && c > 0. && dot(N, uSol) > 0. && !tapado(o, S, 200.)) E += uSolI * c * baranda(o, S, px);
  if (bN != N) E *= clamp(.8 + .5 * dot(bN - N, vec3(0., 1., 0.)) + .2 * dot(bN, N), .5, 1.3);
  float col = al / PI * E + luzP * 1.7;
  if (f0 > 0.) { vec3 r = reflect(-V, normalize(N + (uCuadro > 0 ? cosa(N, vec2(az(), az())) - N : vec3(0.)) * rug)); if (dot(r, N) > .01) { float F = f0 + (1. - f0) * pow(1. - max(dot(N, V), 0.), 5.) * (1. - rug); int id; vec3 n; float t = rayo(o, r, 200., id, n), k; if (id < 0) k = cielo(r); else { vec4 R; vec2 q = donde(id, n, o + r * t, R); vec4 l = texture(uLuz, q); k = R.z > .5 ? texelFetch(uCajas, ivec2(1, id), 0).w / PI * (l.x + l.y + l.z) / max(l.w, .02) : uCielo * .3; } col = mix(col, k, F); } }
  if (uMarca.z > 0. && vN.y > .9 && vP.y < .05) { float d = length(vP.xz - uMarca.xy), w = max(px, .004); col = mix(col, col * .25 + E * .3, smoothstep(.014 + w, .012, abs(d - .2)) * uMarca.z); }
  sale = vec4(vec3(max(col, 0.)), 1.);
}`;
const FVID = COMUN + `
centroid in vec3 vP, vN; centroid in vec2 vL; flat in int vM; uniform sampler2D uLuz; uniform vec3 uOjo; out vec4 sale;
void main() { vec3 V = normalize(uOjo - vP), N = vec3(0., 0., V.z > 0. ? 1. : -1.), r = reflect(-V, N), n; float F = .06 + .94 * pow(1. - abs(V.z), 5.), k; int id; float t = rayo(vP + N * .05, r, 200., id, n); if (id < 0) k = cielo(r); else { vec4 R; vec2 q = donde(id, n, vP + r * t, R); vec4 l = texture(uLuz, q); k = R.z > .5 ? texelFetch(uCajas, ivec2(1, id), 0).w / PI * (l.x + l.y + l.z) / max(l.w, .02) : uCielo * .3; } sale = vec4(vec3(k), F); }`;
/* lo que se ve afuera: cielo parejo y las casas bajas del barrio */
const FCIELO = COMUN + `uniform mat4 uInv; uniform vec2 uTam; uniform vec3 uOjo; out vec4 sale; void main() { vec4 q = uInv * vec4(gl_FragCoord.xy / uTam * 2. - 1., 1., 1.); vec3 d = normalize(q.xyz / q.w - uOjo); sale = vec4(vec3(cielo(vec3(d.x, max(d.y, .0), d.z))), 1.); }`;
const FBARRIO = COMUN + `centroid in vec3 vP, vN; centroid in vec2 vL; flat in int vM; uniform vec3 uOjo; uniform float uLam; out vec4 sale; float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() { float d = length(uOjo - vP), a = vL.x, c = a / PI * (uSolI * max(dot(vN, uSol), 0.) * .8 + PI * uCielo * (.55 + .3 * vN.y)); vec2 q = abs(vN.x) > .5 ? vP.zy : vP.xy; if (abs(vN.y) < .5) { vec2 g = q / vec2(3.1, 2.9), f = fract(g); float w = step(.3, f.x) * step(f.x, .62) * step(.3, f.y) * step(f.y, .75), t = h2(floor(g) + vL.y * 9.); c = mix(c, c * .35 + uLam * step(.72, t) * .32, w * smoothstep(240., 60., d)); }
  c = mix(cielo(vec3(normalize(vP - uOjo).x, 0., normalize(vP - uOjo).z)), c, exp(-d / 210.)); sale = vec4(vec3(c), 1.); }`;
const FFIN = `#version 300 es
precision highp float; uniform sampler2D uImg, uOjoT; uniform vec2 uTam; uniform float uEntra, uSemilla; out vec4 sale;
void main() { float e = texelFetch(uOjoT, ivec2(0), 0).x, x = texture(uImg, gl_FragCoord.xy / uTam).x * .74 / pow(max(e, .002), .84); x = x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14); x = pow(clamp(x, 0., 1.), 1. / 2.2); x = mix(x, x * x * (3. - 2. * x), .45); vec2 v = gl_FragCoord.xy / uTam - .5; x *= 1. - .22 * dot(v, v);
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uSemilla, vec2(.06711056, .00583715)))); sale = vec4(vec3((x + (g - .5) * .012) * uEntra), 1.); }`;

/* ================= Motor ================= */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const CERCA = .06, LEJOS = 600;
const VS = VVER, SSF = `\nfloat ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }\n`;
function Motor(cv) {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  const prog = (v, f) => {
    f = f.replace(/smoothstep\(/g, 'ss(').replace(/(precision highp float;[^\n]*?)(?=uniform|\n)/, '$1' + SSF);
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); } return { p, u };
  };
  const tex = (w, h, inf, f, t, d, lin) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, inf, w, h, 0, f, t, d); const q = lin ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, q); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, q); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
  const lienzo = (w, h) => { const t = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, true), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h }; };
  const P = { luz: prog(VPASO, FLUZ), suave: prog(VPASO, FSUAVE), ojo: prog(VPASO, FOJO), ver: prog(VS, FVER), vid: prog(VS, FVID), cielo: prog(VPASO, FCIELO), barrio: prog(VS, FBARRIO), fin: prog(VPASO, FFIN),
    copia: prog(VPASO, `#version 300 es\nprecision highp float; uniform sampler2D uImg; out vec4 sale; void main() { sale = vec4(texelFetch(uImg, ivec2(gl_FragCoord.xy), 0).xyz, 1.); }`) };
  const vacio = gl.createVertexArray(), ojoT = lienzo(1, 1), unid = (n, t, l) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, n); };
  const malla = (v, ix) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); [0, 1, 2].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }); const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null); return { a, n: ix.length, tira() { gl.deleteVertexArray(a); gl.deleteBuffer(b); gl.deleteBuffer(e); } }; };
  let E = null, T = null;

  /* reparte las superficies en una sola imagen y anota qué punto del departamento es cada píxel */
  function cargar(esc) {
    if (T) { [T.pos, T.nor, T.caj, T.a.t, T.b.t, T.s.t].forEach(t => gl.deleteTexture(t)); [T.a, T.b, T.s].forEach(l => gl.deleteFramebuffer(l.f)); T.m.tira(); T.v.tira(); T.c.tira(); }
    E = esc; const C = esc.cajas, alto = (x, z) => esc.ph && x > 6.05 && z > 3.1 && z < 6.5 ? 5.42 : H + .02;
    const dentro = (p, yo) => { for (let i = 0; i < C.length; i++) { if (i === yo) continue; const { a, b, tipo } = C[i]; if (p[0] > a[0] && p[0] < b[0] && p[1] > a[1] && p[1] < b[1] && p[2] > a[2] && p[2] < b[2]) { if (!tipo) return true; const r = (b[0] - a[0]) / 2; if (Math.hypot(p[0] - a[0] - r, p[2] - a[2] - r) < r) return true; } } return false; };
    const sirve = p => p[1] > -.03 && (p[2] < 8.01 ? p[0] > -.19 && p[0] < esc.W + .19 && p[2] > -.05 && p[1] < alto(p[0], p[2]) : p[1] < 3.2 && p[0] > -1 && p[0] < esc.W + 1);
    const usa = esc.parches.filter(k => { if (k.caja < 0) return true; for (const q of [.02, .25, .5, .75, .98]) for (const t of [.02, .25, .5, .75, .98]) { const [p, n] = k.f(q, t), o = p.map((v, i) => v + n[i] * .015); if (sirve(o) && !dentro(o, k.caja)) return true; } return false; }).sort((a, b) => b.h - a.h);
    const AW = 1024; let x = 0, y = 0, f = 0; for (const k of usa) { if (x + k.w > AW) { x = 0; y += f; f = 0; } k.x = x; k.y = y; x += k.w; f = Math.max(f, k.h); } const AH = y + f;
    const pos = new Float32Array(AW * AH * 4), nor = new Float32Array(AW * AH * 4), V = [], I = []; let piso = null, afuera = null;
    for (const k of usa) {
      if (k.caja === 0 && k.cara === 3) piso = [k.x, k.y, k.w, k.h]; if (k.caja >= 0 && k.cara === 3 && C[k.caja].a[2] === 8.2 && C[k.caja].b[1] < 0) afuera = [k.x, k.y, k.w, k.h];
      if (k.caja >= 0) C[k.caja].caras[k.cara] = [k.x, k.y, k.w, k.h];
      const eu = Math.min(.45, .01 / k.lu), ev = Math.min(.45, .01 / k.lv), hoja = k.mat === M.HOJA || k.mat === M.CORTINA;
      for (let j = 0; j < k.h; j++) for (let i = 0; i < k.w; i++) { const [p, n] = k.f(clamp(i / (k.w - 1), eu, 1 - eu), clamp(j / (k.h - 1), ev, 1 - ev)), o = ((k.y + j) * AW + k.x + i) * 4; pos.set(p, o); nor.set(n, o); pos[o + 3] = hoja || !dentro([p[0] + n[0] * .006, p[1] + n[1] * .006, p[2] + n[2] * .006], k.caja) ? 1 : 0; }
      const b0 = V.length / 9, vert = (q, t) => { const [p, n] = k.f(q, t); V.push(...p, ...n, (k.x + .5 + q * (k.w - 1)) / AW, (k.y + .5 + t * (k.h - 1)) / AH, k.mat); };
      if (k.disco) { vert(.5, .5); for (let i = 0; i <= k.disco; i++) { const a = i / k.disco * 2 * Math.PI; vert(.5 + Math.cos(a) / 2, .5 + Math.sin(a) / 2); if (i) I.push(b0, b0 + i, b0 + i + 1); } }
      else { for (const t of k.gv) for (const q of k.gu) vert(q, t); const w = k.gu.length; for (let j = 0; j < k.gv.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = b0 + j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } }
    }
    const dc = new Float32Array(8 * C.length * 4); C.forEach((c, i) => { dc.set([...c.a, c.tipo, ...c.b, ALBEDO[c.mat]], i * 32); c.caras.forEach((r, j) => dc.set(r, i * 32 + 8 + j * 4)); });
    const vv = [], vi = []; for (const [x0, y0, z, x1, y1] of esc.vidrios) { const b = vv.length / 9; for (const [a, c] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) vv.push(a, c, z, 0, 0, 1, 0, 0, 0); vi.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    T = { AW, AH, piso, afuera, n: C.length, pos: tex(AW, AH, gl.RGBA32F, gl.RGBA, gl.FLOAT, pos), nor: tex(AW, AH, gl.RGBA32F, gl.RGBA, gl.FLOAT, nor), caj: tex(8, C.length, gl.RGBA32F, gl.RGBA, gl.FLOAT, dc), a: lienzo(AW, AH), b: lienzo(AW, AH), s: lienzo(AW, AH), m: malla(V, I), v: malla(vv, vi), c: barrio(esc.piso) };
    e.paso = 0; e.junta = 0; e.quieto = 0;
  }
  function barrio(piso) {
    const y0 = -(3.4 + (piso - 1) * 2.9), V = [], I = []; let s = 91; const az = () => (s = s * 16807 % 2147483647) / 2147483647;
    const q = (p, n, a, k) => { const b = V.length / 9; for (const c of p) V.push(...c, ...n, a, k, 0); I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    const caja = (x0, z0, x1, z1, h, a) => { const k = az(), y1 = y0 + h; q([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], a, k); q([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], a, k); q([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], a, k); q([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], a * .8, k); };
    q([[-500, y0, -300], [500, y0, -300], [500, y0, 560], [-500, y0, 560]], [0, 1, 0], .28, 0);
    for (let m = -3; m < 4; m++) for (let n = -1; n < 5; n++) { const X = m * 112 - 50, Z = 22 + n * 112; for (const fila of [0, 1, 2, 3, 4]) { let x = X; while (x < X + 94) { const w = 7 + az() * 5; if (n < 0 && x > -14 && x < 30) { x += w; continue; } if (az() > .1) caja(x, Z + fila * 20 + az() * 3, x + w - .3, Z + fila * 20 + 11 + az() * 7, az() > .94 ? 13 + az() * 14 : 3.4 + az() * 4.5, .3 + az() * .45); x += w; } } }
    return malla(V, I);
  }

  const e = { ojo: [1, 1.55, 1], giro: 0, alza: 0, sol: [0, 1, 0], solI: 5, cielo: 1, lam: 0, marca: [0, 0, 0], entra: 0, paso: 0, junta: 0, quieto: 0, escala: 1, sucio: true };
  let R = null, R2 = null; const TOPE = 150;
  function medir() {
    const w = Math.max(2, Math.round(cv.clientWidth * e.escala)), h = Math.max(2, Math.round(cv.clientHeight * e.escala)); if (R && R.w === w && R.h === h) return; cv.width = w; cv.height = h; e.quieto = 0; [R, R2] = [R2, R]; if (R && R.w === w && R.h === h) return;
    if (R) { gl.deleteFramebuffer(R.f); gl.deleteRenderbuffer(R.c); gl.deleteRenderbuffer(R.d); for (const l of [R.una, R.acu]) { gl.deleteTexture(l.t); gl.deleteFramebuffer(l.f); } }
    const S = Math.min(4, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0]))), f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, S, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, S, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    R = { w, h, f, c, d, una: lienzo(w, h), acu: lienzo(w, h) }; e.quieto = 0;
  }
  const comun = u => { unid(0, T.caj, u.uCajas); gl.uniform1i(u.uN, T.n); gl.uniform2f(u.uAtlas, T.AW, T.AH); gl.uniform3fv(u.uSol, e.sol); gl.uniform1f(u.uSolI, e.solI); gl.uniform1f(u.uCielo, e.cielo); gl.uniform4f(u.uBal, E.balcon[0], E.balcon[1], 0, 0); gl.uniform1f(u.uPH, E.ph ? 1 : 0); if (u.uLam) gl.uniform1f(u.uLam, e.lam); };
  const tri = () => { gl.bindVertexArray(vacio); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  function luz(rayos) {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.viewport(0, 0, T.AW, T.AH);
    let { p, u } = P.luz; gl.useProgram(p); comun(u); unid(1, T.pos, u.uPos); unid(2, T.nor, u.uNor); unid(3, T.a.t, u.uAntes); unid(4, T.s.t, u.uSuave);
    const L = new Float32Array(56); E.lamparas.forEach((l, i) => L.set(l, i * 4)); gl.uniform4fv(u.uLamp, L); gl.uniform1i(u.uNL, E.lamparas.length); gl.uniform1i(u.uPaso, e.paso % 4096); gl.uniform1i(u.uRayos, rayos); gl.uniform1f(u.uMezcla, 1 / (e.junta + 1));
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.b.f); tri(); [T.a, T.b] = [T.b, T.a]; e.paso++; e.junta++;
    ({ p, u } = P.suave); gl.useProgram(p); unid(1, T.pos, u.uPos); unid(2, T.nor, u.uNor); unid(3, T.a.t, u.uLuz); gl.bindFramebuffer(gl.FRAMEBUFFER, T.s.f); tri();
  }
  function adaptar() { // mide la luz del piso cerca de quien mira, como se acomoda el ojo
    const { p, u } = P.ojo, d = mirada(), fuera = e.ojo[2] > 8.15 && T.afuera; let z = T.afuera;
    if (!fuera) { const [x, y, w, h] = T.piso, W = E.W + .4, r = 1.25, cx = clamp((e.ojo[0] + d[0] * .7 + .2) / W, 0, 1) * w, cz = clamp((e.ojo[2] + d[2] * .7 + .2) / 8.4, 0, 1) * h, a = r / W * w, b = r / 8.4 * h, x0 = clamp(cx - a, 0, w - 2), z0 = clamp(cz - b, 0, h - 2); z = [x + x0, y + z0, Math.min(2 * a, w - x0 - 1), Math.min(2 * b, h - z0 - 1)]; }
    gl.disable(gl.DEPTH_TEST); gl.useProgram(p); unid(3, T.s.t, u.uLuz); gl.uniform4f(u.uZona, ...z); gl.uniform1f(u.uFuera, fuera ? 1 : 0); gl.bindFramebuffer(gl.FRAMEBUFFER, ojoT.f); gl.viewport(0, 0, 1, 1); if (e.paso > 12) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, .07); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } else gl.disable(gl.BLEND); tri(); gl.disable(gl.BLEND);
  }
  const mirada = () => [Math.sin(e.giro) * Math.cos(e.alza), Math.sin(e.alza), Math.cos(e.giro) * Math.cos(e.alza)];
  function campo() { const a = R.w / R.h; return a > 1 ? 1 / Math.tan(1.02 / 2) : 1 / Math.tan(1.16 / 2); }
  function base() { const d = mirada(), x = uni(cruz(d, [0, 1, 0])), y = cruz(x, d); return { d, x, y }; }
  function dibujar() {
    const { d, x, y } = base(), o = e.ojo, t = campo(), a = R.w / R.h, z = d.map(v => -v);
    const vw = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, o), -dot(y, o), -dot(z, o), 1]), pr = new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (LEJOS + CERCA) / (CERCA - LEJOS), -1, 0, 0, 2 * LEJOS * CERCA / (CERCA - LEJOS), 0]), vp = mul(pr, vw);
    const n = e.quieto, jx = n ? ((n * .7548777) % 1 - .5) * 2 / R.w : 0, jy = n ? ((n * .5698403) % 1 - .5) * 2 / R.h : 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); gl.viewport(0, 0, R.w, R.h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    let { p, u } = P.cielo; gl.useProgram(p); comun(u); gl.uniform2f(u.uTam, R.w, R.h); gl.uniform3fv(u.uOjo, [0, 0, 0]);
    // inversa de proyección por rotación
    gl.uniformMatrix4fv(u.uInv, false, new Float32Array([x[0] * a / t, x[1] * a / t, x[2] * a / t, 0, y[0] / t, y[1] / t, y[2] / t, 0, 0, 0, 0, 0, d[0], d[1], d[2], 1])); tri();
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    const pinta = (P, m) => { gl.useProgram(P.p); comun(P.u); gl.uniformMatrix4fv(P.u.uVP, false, vp); gl.uniform2f(P.u.uJit, jx, jy); gl.uniform3fv(P.u.uOjo, o); if (P.u.uLuz) unid(4, T.s.t, P.u.uLuz); if (P.u.uCuadro) gl.uniform1i(P.u.uCuadro, n); if (P.u.uMarca) gl.uniform3fv(P.u.uMarca, e.marca); gl.bindVertexArray(m.a); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };
    pinta(P.ver, T.m); pinta(P.barrio, T.c); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); if (T.v.n) pinta(P.vid, T.v); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.una.f); gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.acu.f); gl.blendColor(0, 0, 0, 1 / (n + 1)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); ({ p, u } = P.copia); gl.useProgram(p); unid(5, R.una.t, u.uImg); tri(); gl.disable(gl.BLEND); final();
  }
  function final() { const { p, u } = P.fin; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.w, R.h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(p); unid(5, R.acu.t, u.uImg); unid(6, ojoT.t, u.uOjoT); gl.uniform2f(u.uTam, R.w, R.h); gl.uniform1f(u.uEntra, e.entra); gl.uniform1f(u.uSemilla, 0); tri(); }
  return {
    e, gl, cargar, medir, mirada, base, campo,
    luzNueva() { e.junta = Math.min(e.junta, 5); e.quieto = 0; },
    /* devuelve false cuando ya no hace falta seguir dibujando */
    cuadro(movio, rayos) { medir(); const cuece = e.junta < TOPE; if (cuece) luz(rayos); adaptar(); if (movio) e.quieto = 0; else if (e.junta < 40) e.quieto = Math.min(e.quieto + 1, 8); else e.quieto++; if (e.quieto < 100) dibujar(); else final(); return e.quieto < 100 || cuece; }
  };
}

/* ================= Recorrido ================= */
const CSS = `
#recorrido{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;border:0;padding:0;background:#121212;color:#F4F4F4;overflow:hidden;opacity:0;transition:opacity .6s;overscroll-behavior:none}
#recorrido.va{opacity:1}#recorrido::backdrop{background:none}
#recorrido>canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab;outline:none}#recorrido>canvas:active{cursor:grabbing}
#recorrido::before,#recorrido::after{content:"";position:absolute;inset:0 0 auto;height:130px;background:linear-gradient(rgba(12,12,12,.5),transparent);z-index:1;pointer-events:none}#recorrido::after{inset:auto 0 0;height:230px;background:linear-gradient(transparent,rgba(12,12,12,.72))}
#recorrido .arriba{position:absolute;z-index:2;inset:clamp(16px,2.4vw,34px) var(--aire) auto;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none}
#recorrido h2{font-size:clamp(3rem,5.4vw,5.6rem);line-height:.86}#recorrido .arriba button{pointer-events:auto;background:rgba(18,18,18,.45);color:#fff;min-height:46px;padding:0 22px}#recorrido .arriba button:hover{background:#F4F4F4;color:#121212}
#recorrido .abajo{position:absolute;z-index:2;inset:auto var(--aire) clamp(18px,2.6vw,38px);display:flex;justify-content:space-between;align-items:flex-end;gap:32px;pointer-events:none}
#recorrido .hora{width:min(440px,100%);pointer-events:auto}#recorrido .hora output{display:block;font:300 clamp(3rem,4.4vw,4.4rem)/1 var(--tit);letter-spacing:-.05em;font-variant-numeric:tabular-nums}#recorrido .hora input{width:100%;margin-top:14px}
#recorrido .meses{display:flex;gap:26px;margin-top:4px}
#recorrido svg{pointer-events:auto;cursor:pointer;height:min(30vh,250px);width:auto;flex:none;fill:none;stroke:#fff;overflow:visible;touch-action:manipulation}
#recorrido .ayuda{position:absolute;z-index:2;left:50%;top:50%;transform:translate(-50%,-50%);width:max-content;max-width:86vw;text-align:center;font:300 clamp(1.5rem,2.3vw,2.2rem)/1.2 var(--tit);letter-spacing:-.025em;text-wrap:balance;padding:18px 26px;border-radius:5px;background:rgba(18,18,18,.72);pointer-events:none;transition:opacity .7s}
#recorrido .ayuda.no{opacity:0}
#recorrido .pasos-piso{position:absolute;z-index:2;left:50%;bottom:6px;width:250px;height:250px;margin-left:-125px;perspective:620px;pointer-events:none;transition:opacity .35s;opacity:0}#recorrido .pasos-piso.si{opacity:1}
#recorrido .pasos-piso>div{position:absolute;inset:0;transform:rotateX(52deg);transform-style:preserve-3d}
#recorrido .pasos-piso button{position:absolute;left:50%;top:50%;width:76px;height:76px;margin:-38px 0 0 -38px;padding:0;visibility:hidden}#recorrido .pasos-piso.si button{pointer-events:auto;visibility:visible}
#recorrido .pasos-piso button svg{width:100%;height:100%;margin:0;pointer-events:none;stroke:rgba(18,18,18,.55);stroke-width:2.5;stroke-linejoin:round;fill:#fff;fill-opacity:.9;transition:fill-opacity .2s}#recorrido .pasos-piso button:hover svg{fill-opacity:1}
@media(max-width:900px){#recorrido .abajo{gap:18px}#recorrido svg{height:118px;margin-bottom:22px}#recorrido .meses{gap:12px}#recorrido .meses button{font-size:16px}#recorrido .pasos-piso{bottom:124px}#recorrido::after{height:300px;background:linear-gradient(transparent,rgba(12,12,12,.82))}#recorrido .hora{min-width:0;flex:1}}
`;
let D = null, G = null, api = null;
function abrir(op) { // { u, arriba, P, balcon, sol, hhmm, hora, mes, alCambiar, alSalir }
  if (!D) {
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); D = document.createElement('dialog'); D.id = 'recorrido';
    D.innerHTML = `<canvas tabindex="0"></canvas><div class="arriba"><h2></h2><button type="button" class="btn linea">Salir</button></div><p class="ayuda">Arrastrá para mirar y&nbsp;tocá las flechas o el piso para&nbsp;caminar</p><div class="pasos-piso"><div></div></div><div class="abajo"><div class="hora"><output></output><input type="range" min="13" max="20.5" step="0.05" aria-label="Hora del día"><div class="meses">${['junio', 'marzo', 'diciembre'].map(m => `<button type="button" data-m="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div></div><svg role="img"></svg></div>`;
    document.body.append(D); try { G = Motor(D.querySelector('canvas')); } catch (x) { console.error(x); G = null; } if (!G) { D.remove(); D = null; return false; } api = Recorrido(D, G);
  }
  api.empezar(op); return true;
}
function Recorrido(D, G) {
  const q = s => D.querySelector(s), cv = q('canvas'), out = q('output'), rango = q('input'), svg = q('.abajo svg'), pasos = q('.pasos-piso'), disco = q('.pasos-piso>div'), ayuda = q('.ayuda'), e = G.e, movil = matchMedia('(pointer: coarse)').matches; let op, esc, vivo = false, camino = [], teclas = new Set(), mueve = false, tA = 0, lento = 0, cuadros = 0, vel = 0, gx = 0, ax = 0, grilla, liviana = 1, nitida = 1, reposo = 0;
  const PASO = .1, HOLG = .2;
  function armarGrilla() {
    const nx = Math.ceil(esc.W / PASO), nz = Math.ceil(esc.zf / PASO), g = new Uint8Array(nx * nz), [b0, b1] = esc.balcon;
    const ob = esc.cajas.filter(c => c.nav !== false && c.b[1] > .12 && c.a[1] < 1.65).map(c => [c.a[0], c.a[2], c.b[0], c.b[2]]).concat(esc.trabas.map(([a, b, c, d]) => [a, c, b, d]));
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = (i + .5) * PASO, z = (j + .5) * PASO; let no = x < HOLG || x > esc.W - HOLG || z < HOLG || z > esc.zf - (esc.ph ? .4 : .3) || (z > 8 && (x < b0 + .25 || x > b1 - .25)); if (!no) for (const [a, b, c, d] of ob) { const dx = Math.max(a - x, x - c, 0), dz = Math.max(b - z, z - d, 0); if (dx * dx + dz * dz < HOLG * HOLG) { no = true; break; } } g[j * nx + i] = no ? 1 : 0; }
    grilla = { nx, nz, g }; // solo cuenta lo que se alcanza caminando desde la entrada
    const s = cerca(esc.inicio[0], esc.inicio[1]), v = new Uint8Array(nx * nz), c = [s]; v[s] = 1; while (c.length) { const k = c.pop(); for (const d of [1, -1, nx, -nx]) { const m = k + d; if (m >= 0 && m < g.length && !g[m] && !v[m]) { v[m] = 1; c.push(m); } } } for (let i = 0; i < g.length; i++) if (!v[i]) g[i] = 1;
  }
  const libre = (x, z) => { const i = Math.floor(x / PASO), j = Math.floor(z / PASO); return i >= 0 && j >= 0 && i < grilla.nx && j < grilla.nz && !grilla.g[j * grilla.nx + i]; };
  function cerca(x, z) { let m = 0, d = 1e9; const { nx, nz, g } = grilla; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (!g[j * nx + i]) { const k = ((i + .5) * PASO - x) ** 2 + ((j + .5) * PASO - z) ** 2; if (k < d) { d = k; m = j * nx + i; } } return m; }
  const recta = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .04); for (let i = 0; i <= n; i++) if (!libre(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n))) return false; return true; };
  function ruta(ox, oz, x, z) {
    const { nx, g } = grilla, fin = cerca(x, z), ini = cerca(ox, oz), de = new Int32Array(g.length).fill(-1), c = new Float32Array(g.length).fill(1e9), ab = [ini], P = k => [(k % nx + .5) * PASO, (Math.floor(k / nx) + .5) * PASO], h = k => Math.hypot(k % nx - fin % nx, Math.floor(k / nx) - Math.floor(fin / nx)); c[ini] = 0;
    while (ab.length) { let m = 0; for (let i = 1; i < ab.length; i++) if (c[ab[i]] + h(ab[i]) < c[ab[m]] + h(ab[m])) m = i; const k = ab.splice(m, 1)[0]; if (k === fin) break; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = k + di + dj * nx; if (n < 0 || n >= g.length || g[n]) continue; if (di && dj && (g[k + di] || g[k + dj * nx])) continue; const v = c[k] + Math.hypot(di, dj); if (v < c[n] - 1e-4) { if (c[n] > 1e8) ab.push(n); c[n] = v; de[n] = k; } } }
    const r = []; for (let k = fin; k >= 0; k = de[k]) r.unshift(P(k)); if (libre(x, z)) r[r.length - 1] = [x, z];
    const s = []; let a = [ox, oz], i = 0; while (i < r.length) { let j = r.length - 1; while (j > i && !recta(a, r[j])) j--; a = r[j]; s.push(a); i = j + 1; } return s;
  }
  function ir(x, z) { const s = ruta(e.ojo[0], e.ojo[2], x, z); camino = s; e.marca = [s[s.length - 1][0], s[s.length - 1][1], 1]; ponerPasos(false); despierta(); }
  /* flechas en el piso: puntos de paso repartidos por el departamento, siempre conectados entre sí */
  const lejos = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); let nodos = [];
  function armarNodos() {
    const { nx, nz, g } = grilla, d = new Int16Array(g.length).fill(-1); let ola = []; for (let k = 0; k < g.length; k++) if (g[k]) { d[k] = 0; ola.push(k); }
    while (ola.length) { const o = []; for (const k of ola) for (const m of [k % nx ? k - 1 : -1, k % nx < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (m >= 0 && m < g.length && d[m] < 0) { d[m] = d[k] + 1; o.push(m); } ola = o; }
    const c = []; for (let k = 0; k < g.length; k++) if (d[k] >= 2) c.push(k); c.sort((a, b) => d[b] - d[a] || a - b); nodos = [];
    for (const k of c) { const p = [(k % nx + .5) * PASO, (Math.floor(k / nx) + .5) * PASO]; if (!nodos.some(n => lejos(n, p) < 1.35 && recta(n, p))) nodos.push(p); }
    for (let v = 0; v < 40; v++) {
      const gr = nodos.map((_, i) => i), raiz = i => gr[i] === i ? i : gr[i] = raiz(gr[i]), cruza = [];
      for (let i = 0; i < nodos.length; i++) for (let j = 0; j < i; j++) { const l = lejos(nodos[i], nodos[j]); if (l < 3 && recta(nodos[i], nodos[j])) gr[raiz(i)] = raiz(j); }
      for (let i = 0; i < nodos.length; i++) for (let j = 0; j < i; j++) if (raiz(i) !== raiz(j)) cruza.push([lejos(nodos[i], nodos[j]), i, j]); if (!cruza.length) break;
      let m = null; for (const [, i, j] of cruza.sort((a, b) => a[0] - b[0]).slice(0, 5)) { const r = [nodos[i], ...ruta(...nodos[i], ...nodos[j])]; let l = 0; for (let k = 1; k < r.length; k++) l += lejos(r[k], r[k - 1]); if (!m || l < m.l) m = { l, r }; }
      for (let k = 1; k < m.r.length; k++) { const a = m.r[k - 1], b = m.r[k], n = Math.ceil(lejos(a, b) / 2.4); for (let i = 1; i <= n; i++) { const p = [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]; if (!nodos.some(o => lejos(o, p) < .05)) nodos.push(p); } }
    }
  }
  function salidas(x, z) { // saca una flecha solo si otra, en la misma dirección, ya acerca a ese lugar
    const o = [x, z], dif = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), c = nodos.map(n => ({ n, l: lejos(n, o), g: Math.atan2(n[0] - x, n[1] - z) })).filter(k => k.l > .2 && k.l < 3.4 && recta(o, k.n)).sort((a, b) => a.l - b.l), r = [];
    const cubre = (m, k) => { const l = lejos(m.n, k.n); return l < .2 || (l < k.l - .1 && Math.abs(dif(m.g, k.g)) < 1.15 && recta(m.n, k.n)); };
    for (const k of c) if (k.l > .7 && !r.some(m => cubre(m, k))) r.push(k); for (const k of c) if (k.l <= .7 && !r.some(m => lejos(m.n, k.n) < 3.3 && recta(m.n, k.n))) r.push(k);
    if (!r.length) { const n = nodos.filter(n => lejos(n, o) > .2).sort((a, b) => lejos(a, o) - lejos(b, o))[0]; if (n) { const p = ruta(x, z, ...n)[0]; r.push({ n, l: 1, g: Math.atan2(p[0] - x, p[1] - z) }); } }
    const aca = nodos.find(n => lejos(n, o) < .15), extra = aca && vueltas.get(aca); if (extra && !r.some(k => k.n === extra)) { const p = ruta(x, z, ...extra)[0]; r.push({ n: extra, l: 1, g: Math.atan2(p[0] - x, p[1] - z) }); }
    for (const k of r) k.v = k.g; for (let v = 0; v < 30; v++) for (const a of r) for (const b of r) if (a !== b) { const d = dif(a.v, b.v), s = d < 0 || (d === 0 && r.indexOf(a) < r.indexOf(b)) ? -1 : 1, m = 1.02 - Math.abs(d); if (m > 0) { a.v += s * m / 2; b.v -= s * m / 2; } }
    return r;
  }
  /* si de algún punto no se puede volver, le suma la flecha de regreso */
  let vueltas = new Map();
  function asegurarVuelta() {
    vueltas = new Map(); const padre = new Map(), ini = salidas(esc.inicio[0], esc.inicio[1]).map(k => k.n), cola = [...ini]; for (const n of ini) padre.set(n, null);
    while (cola.length) { const n = cola.shift(); for (const k of salidas(...n)) if (!padre.has(k.n)) { padre.set(k.n, n); cola.push(k.n); } }
    const raiz = ini[0]; for (let v = 0; v < 60; v++) {
      const sal = new Map([...padre.keys()].map(n => [n, salidas(...n).map(k => k.n)])), llega = new Set([raiz]); for (let c = true; c;) { c = false; for (const [n, s] of sal) if (!llega.has(n) && s.some(m => llega.has(m))) { llega.add(n); c = true; } }
      const mal = [...padre.keys()].find(n => !llega.has(n)); if (!mal) break; let n = mal; while (padre.get(n) && !llega.has(padre.get(n))) n = padre.get(n); vueltas.set(n, padre.get(n) || raiz);
    }
  }
  let flechas = [], hayPasos = false;
  const gira = g => Math.atan2(Math.sin(g - e.giro), Math.cos(g - e.giro));
  function ponerPasos(si) {
    if (si === hayPasos) return; hayPasos = si; pasos.classList.toggle('si', si); if (!si) return;
    flechas = salidas(e.ojo[0], e.ojo[2]); disco.innerHTML = flechas.map(() => '<button type="button"><svg viewBox="0 0 84 76" aria-hidden="true"><path d="M42 14L72 44V62L42 34L12 62V44Z"/></svg></button>').join('');
    [...disco.children].forEach((b, i) => b.addEventListener('click', () => { const f = flechas[i], atras = Math.abs(gira(f.g)) > 2.36; vel = 0; ir(...f.n); if (atras) camino.mira = false; sacaAyuda(); cv.focus({ preventScroll: true }); })); girarPasos();
  }
  function girarPasos() { [...disco.children].forEach((b, i) => { const g = gira(flechas[i].v), l = Math.abs(g); b.style.transform = `rotate(${(-g * 180 / Math.PI).toFixed(1)}deg) translateY(-86px)`; b.setAttribute('aria-label', 'Caminar hacia ' + (l < .79 ? 'adelante' : l > 2.36 ? 'atrás' : g > 0 ? 'la izquierda' : 'la derecha')); }); }
  function rayo(ev) {
    const r = cv.getBoundingClientRect(), t = G.campo(), a = r.width / r.height, nx = (ev.clientX - r.left) / r.width * 2 - 1, ny = 1 - (ev.clientY - r.top) / r.height * 2, { d, x, y } = G.base(), v = uni([0, 1, 2].map(i => d[i] + x[i] * nx * a / t + y[i] * ny / t)), o = e.ojo; let m = v[1] < -.01 ? -o[1] / v[1] : 30, piso = v[1] < -.01;
    for (const c of esc.cajas) { let p = 0, s = 1e9; for (let i = 0; i < 3; i++) { const g = (c.a[i] - o[i]) / v[i], h = (c.b[i] - o[i]) / v[i]; p = Math.max(p, Math.min(g, h)); s = Math.min(s, Math.max(g, h)); } if (p > 0 && p < s && p < m - .01) { m = p; piso = false; } }
    return { x: o[0] + v[0] * m, z: o[2] + v[2] * m, piso };
  }
  /* arrastrar mira, tocar camina */
  let a = null;
  cv.addEventListener('pointerdown', ev => { if (a) return; a = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, g: e.giro, p: e.alza, m: 0, t: ev.timeStamp }; gx = ax = 0; cv.setPointerCapture(ev.pointerId); });
  cv.addEventListener('pointermove', ev => {
    if (!a) { if (ev.pointerType === 'mouse' && !camino.length) { const h = rayo(ev), v = h.piso && libre(h.x, h.z) ? 1 : 0; if (v || e.marca[2]) { e.marca = [h.x, h.z, v * .8]; mueve = true; despierta(); } } return; }
    if (ev.pointerId !== a.id) return; const dx = ev.clientX - a.x, dy = ev.clientY - a.y; a.m = Math.max(a.m, Math.hypot(dx, dy)); if (a.m < 6) return; const k = (movil ? 2.5 : 1.9) / Math.max(cv.clientHeight, 500), g = a.g + dx * k, p = clamp(a.p + dy * k, -.9, .8); gx = lerp(gx, g - e.giro, .5); ax = p - e.alza; e.giro = g; e.alza = p; a.libre = true; mueve = true; sacaAyuda(); despierta();
  });
  const suelta = ev => { if (!a || ev.pointerId !== a.id) return; if (ev.type === 'pointerup' && a.m < 7) { const h = rayo(ev); vel = 0; ir(h.x, h.z); sacaAyuda(); } else if (a.m >= 7) camino.mira = false; a = null; despierta(); };
  cv.addEventListener('pointerup', suelta); cv.addEventListener('pointercancel', suelta);
  const TEC = { ArrowUp: 'w', w: 'w', W: 'w', ArrowDown: 's', s: 's', S: 's', ArrowLeft: 'izq', ArrowRight: 'der', a: 'a', A: 'a', d: 'd', D: 'd' };
  D.addEventListener('keydown', ev => { if (ev.target === rango || !TEC[ev.key]) return; ev.preventDefault(); teclas.add(TEC[ev.key]); camino = []; e.marca = [0, 0, 0]; sacaAyuda(); despierta(); }); D.addEventListener('keyup', ev => teclas.delete(TEC[ev.key])); addEventListener('blur', () => teclas.clear());
  const sacaAyuda = () => ayuda.classList.add('no');
  function sol() {
    const s = op.sol(+rango.value, mes), alt = s.alt, f = Math.sin(Math.max(alt, 0) * Math.PI / 180); e.sol = s.d; e.solI = alt > .2 && s.d[1] > 0 ? 8.5 * Math.exp(-.07 / Math.max(f, .004)) * smooth(0, 2, alt) : 0; e.cielo = lerp(.012, .8, Math.pow(smooth(-7, 24, alt), 1.25)); e.lam = smooth(5, -2, alt) || (alt < -2 ? 1 : 0); if (alt < 5 && alt > -2) e.lam = 1 - smooth(-2, 5, alt);
    out.textContent = op.hhmm(+rango.value); rango.setAttribute('aria-valuetext', out.textContent); D.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mes)); G.luzNueva(); despierta();
  }
  let mes = 'marzo'; rango.addEventListener('input', sol); D.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => { mes = b.dataset.m; sol(); }));
  function mapa() {
    const P = op.P, m = .3, W = P.w + 2 * m, A = P.alto + 2 * m; svg.setAttribute('viewBox', `${-m} ${-m} ${W} ${A}`); svg.setAttribute('aria-label', `Plano de ${op.u.nombre}: tocá un ambiente para ir`);
    svg.innerHTML = `<rect x="${-m}" y="${-m}" width="${W}" height="${A}" fill="transparent" stroke="none"/><path d="${op.balcon}" stroke-width=".05"/><path d="${P.vid}" stroke-width=".05"/><path d="${P.tab}" stroke-width=".09"/><path d="${P.muros}" stroke-width=".18" stroke-linecap="square"/><g><path d="M0 0L-.95 1.7A1.95 1.95 0 0 0 .95 1.7Z" fill="#fff" fill-opacity=".32" stroke="none"/><circle r=".24" fill="#fff" stroke="none"/></g>`;
  }
  svg.addEventListener('click', ev => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse()); ir(clamp(p.x, .1, esc.W - .1), clamp(p.y, .1, esc.zf - .1)); sacaAyuda(); });
  let anda = false; const despierta = () => { if (vivo && !anda) { anda = true; tA = 0; requestAnimationFrame(vuelta); } };
  function vuelta(t) {
    if (!vivo) { anda = false; return; } const dt = Math.min(.05, tA ? (t - tA) / 1000 : .016), bruto = tA ? t - tA : 16; tA = t; let mov = mueve; mueve = false;
    if (!a && (Math.abs(gx) > 2e-4 || Math.abs(ax) > 2e-4)) { e.giro += gx; e.alza = clamp(e.alza + ax, -.9, .8); gx *= Math.exp(-dt * 7); ax *= Math.exp(-dt * 7); mov = true; }
    const o = e.ojo;
    if (camino.length) {
      const [x, z] = camino[0], dx = x - o[0], dz = z - o[2], d = Math.hypot(dx, dz); let falta = d; for (let i = 1; i < camino.length; i++) falta += Math.hypot(camino[i][0] - camino[i - 1][0], camino[i][1] - camino[i - 1][1]); vel = Math.min(vel + dt * 2.6, 1.9, .15 + falta * 2.2); const s = Math.min(d, vel * dt);
      if (d > 1e-4) { o[0] += dx / d * s; o[2] += dz / d * s; } if (!a && camino.mira !== false && falta > .5) { let g = Math.atan2(dx, dz) - e.giro; g = Math.atan2(Math.sin(g), Math.cos(g)); e.giro += g * (1 - Math.exp(-dt * 2.4)); e.alza += (-.05 - e.alza) * (1 - Math.exp(-dt * 1.5)); }
      if (d - s < .02) { camino.shift(); if (!camino.length) { vel = 0; e.marca = [0, 0, 0]; } } mov = true;
    } else if (teclas.size) {
      const g = (teclas.has('izq') ? 1 : 0) - (teclas.has('der') ? 1 : 0), f = (teclas.has('w') ? 1 : 0) - (teclas.has('s') ? 1 : 0), l = (teclas.has('a') ? 1 : 0) - (teclas.has('d') ? 1 : 0); e.giro += g * dt * 1.5; vel = Math.min(vel + dt * 5, 1.6);
      const mx = (Math.sin(e.giro) * f + Math.cos(e.giro) * l) * vel * dt, mz = (Math.cos(e.giro) * f - Math.sin(e.giro) * l) * vel * dt; if (libre(o[0] + mx, o[2])) o[0] += mx; if (libre(o[0], o[2] + mz)) o[2] += mz; mov = true;
    } else vel = 0;
    ponerPasos(!camino.length && !teclas.size); if (hayPasos) girarPasos();
    const g = svg.querySelector('g'); if (g) g.setAttribute('transform', `translate(${o[0].toFixed(3)} ${o[2].toFixed(3)}) rotate(${(-e.giro * 180 / Math.PI).toFixed(1)})`);
    if (e.paso > 10 && e.entra < 1) e.entra = Math.min(1, e.entra + dt * 1.1);
    // si la compu o el celular no llegan, baja un poco la resolución
    if (mov && cuadros++ > 12) { lento = lerp(lento, bruto, .08); if (cuadros > 40 && lento > 27 && liviana > .5) { liviana *= .8; cuadros = 0; lento = 0; } }
    if (mov || a) reposo = t; e.escala = t - reposo < 260 ? liviana : nitida;
    const sigue = G.cuadro(mov, movil ? 2 : 4); if (sigue || t - reposo < 300 || camino.length || teclas.size || mov || e.entra < 1) requestAnimationFrame(vuelta); else anda = false;
  }
  new ResizeObserver(() => { if (vivo) { mueve = true; despierta(); } }).observe(cv);
  q('.arriba button').addEventListener('click', () => salir()); D.addEventListener('cancel', ev => { ev.preventDefault(); salir(); });
  function salir() { if (!vivo) return; D.classList.remove('va'); op.alSalir(+rango.value, mes); setTimeout(() => { vivo = false; D.close(); document.documentElement.style.overflow = ''; }, 600); }
  return { empezar(o) {
    op = o; mes = o.mes; rango.value = o.hora; q('h2').textContent = o.u.nombre; cv.setAttribute('aria-label', `Interior de ${o.u.nombre} en 3D. Con las flechas caminás y girás.`); ayuda.classList.remove('no'); esc = Escena(o.u, o.arriba, o.P, movil ? .06 : .045); armarGrilla(); armarNodos(); asegurarVuelta(); hayPasos = false; pasos.classList.remove('si');
    nitida = Math.min(devicePixelRatio || 1, movil ? 1.6 : 1.5); liviana = Math.min(liviana, nitida); e.escala = liviana; e.ojo = [esc.inicio[0], 1.52, esc.inicio[1]]; e.giro = esc.inicio[2]; e.alza = esc.inicio[3]; e.entra = 0; e.marca = [0, 0, 0]; camino = []; teclas.clear(); cuadros = 0; lento = 0; a = null; gx = ax = 0; G.cargar(esc); mapa(); vivo = true; document.documentElement.style.overflow = 'hidden'; D.showModal(); cv.focus({ preventScroll: true }); requestAnimationFrame(() => D.classList.add('va')); sol(); despierta();
  }, ver: { e, G, ir, salidas, get nodos() { return nodos; }, libre: (x, z) => libre(x, z), get esc() { return esc; }, get grilla() { return grilla; }, despierta } };
}
return { abrir, get ver() { return api && api.ver; } };
})();
