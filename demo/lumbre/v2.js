/* Lumbre · maqueta en vivo, sol de Rosario y planos. Sin librerías. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Sol: posición real para Rosario (32,95° S, 60,66° O, UTC-3) ----------
   Ejes de la maqueta: x = sur, y = arriba, z = oeste (hacia donde miran los balcones) */
const DIAS = { junio: 172, marzo: 80, diciembre: 355 };
function sol(hora, mes) {
  const n = DIAS[mes], r = Math.PI / 180, lat = -32.95 * r;
  const B = 2 * Math.PI * (n - 81) / 364;
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const dec = 23.44 * r * Math.sin(2 * Math.PI * (284 + n) / 365);
  const H = (hora + (4 * (-60.66 + 45) + eot) / 60 - 12) * 15 * r;
  const y = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const norte = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(H);
  return { d: [-norte, y, Math.cos(dec) * Math.sin(H)], alt: Math.asin(y) / r };
}
const hhmm = h => { const m = Math.round(h * 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };

/* ---------- El edificio: una sola fuente de datos para maqueta, planos y obra ---------- */
const PB = 3.4, ALTO = 2.9, RETIRO = 5.6, ANCHO = 14.25;
const VENTAS = { A: 'vddrddd', B: 'vrdvvdd' };
const U = [];
for (let p = 1; p <= 7; p++) for (const t of ['A', 'B']) {
  const w = t === 'A' ? 8.5 : 5.75, x = t === 'A' ? 0 : 8.5, impar = p % 2 === 1;
  U.push({
    id: U.length + 1, nombre: p + t, tipo: t, piso: p, x, w, estado: VENTAS[t][p - 1],
    ventanas: t === 'A' ? [[.4, 4.9], [5.8, 8]] : [[.35, 2.75], [3.4, 5.3]],
    balcon: t === 'A' ? (impar ? [0, 5.6] : [2.9, 8.5]) : (impar ? [0, 4.4] : [1.35, 5.75]),
    texto: t === 'A' ? '2 dormitorios, 68 m² y balcón de 8\u00a0m²' : '1 dormitorio, 46 m² y balcón de 6\u00a0m²'
  });
}
for (const i of [0, 1]) U.push({ id: U.length + 1, nombre: 'PH' + (i + 1), tipo: 'PH', piso: 8, x: i * ANCHO / 2, w: ANCHO / 2, estado: 'd',
  ventanas: [[.4, 6.7]], balcon: [0, ANCHO / 2], texto: '3 dormitorios, 112 m² y terraza de\u00a040\u00a0m²' });
const base = p => PB + (p - 1) * ALTO;
const ESTADO = { d: 'Disponible', r: 'Reservada', v: 'Vendida' };

/* ---------- Matrices ---------- */
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const uni = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const mirar = (e, t, up = [0, 1, 0]) => { const z = uni(sub(e, t)), x = uni(cruz(up, z)), y = cruz(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
const persp = (f, a, n, l) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (l + n) / (n - l), -1, 0, 0, 2 * l * n / (n - l), 0]); };
const orto = (s, n, l) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (l - n), 0, 0, 0, -(l + n) / (l - n), 1]);

/* ---------- Geometría ---------- */
const HORM = 0, VIDRIO = 1, SUELO = 2, ARBOL = 3, BARRIO = 4, METAL = 5, AGUA = 6;
function geometria() {
  const v = [];
  const p = (a, n, m, id) => v.push(a[0], a[1], a[2], n[0], n[1], n[2], m, id);
  const quad = (a, b, c, d, n, m, id) => { p(a, n, m, id); p(b, n, m, id); p(c, n, m, id); p(a, n, m, id); p(c, n, m, id); p(d, n, m, id); };
  const caja = (x0, y0, z0, x1, y1, z1, m = HORM, id = 0) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], m, id);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], m, id);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], m, id);
    quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], m, id);
    quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], m, id);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], m, id);
  };
  const prisma = (o, y0, y1, m, id) => {
    for (let i = 1; i < o.length - 1; i++) for (const [y, n] of [[y0, -1], [y1, 1]]) for (const q of [o[0], o[i], o[i + 1]]) p([q[0], y, q[1]], [0, n, 0], m, id);
    o.forEach((a, i) => { const b = o[(i + 1) % o.length], n = uni([b[1] - a[1], 0, a[0] - b[0]]).map(k => -k); quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n, m, id); });
  };
  const curva = (x0, x1, prof, r) => { const o = [[x0, 0]], N = 22; for (let i = 0; i <= N; i++) { const a = Math.PI - i / N * Math.PI / 2; o.push([x0 + r + r * Math.cos(a), prof - r + r * Math.sin(a)]); } for (let i = 0; i <= N; i++) { const a = Math.PI / 2 - i / N * Math.PI / 2; o.push([x1 - r + r * Math.cos(a), prof - r + r * Math.sin(a)]); } o.push([x1, 0]); return o; };
  const bola = (c, r, m) => { const A = 14, B = 9, q = (i, j) => { const t = i / B * Math.PI, f = j / A * 2 * Math.PI; return [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)]; }; const s = n => p([c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r], n, m, 0); for (let i = 0; i < B; i++) for (let j = 0; j < A; j++) [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]].forEach(k => s(q(...k))); };

  const PROF = -14, tope = base(8);
  // Planta baja: vidrio corrido y dos muros
  caja(0, 0, PROF, ANCHO, PB, -1.6); caja(.3, .1, -1.6, ANCHO - .3, PB - .45, -1.5, VIDRIO, 17);
  caja(0, 0, -1.6, .35, PB, 0); caja(ANCHO - .35, 0, -1.6, ANCHO, PB, 0); caja(8.3, 0, -1.5, 8.7, PB, 0); caja(0, PB - .45, -1.6, ANCHO, PB, 0);
  // Cuerpo
  caja(0, PB, PROF, ANCHO, tope, -.4);
  const bordes = [];
  for (const u of U.filter(u => u.tipo !== 'PH')) {
    const y = base(u.piso); let x = u.x;
    for (const [a, b] of [...u.ventanas, [u.w, u.w]]) { caja(x, y, -.4, u.x + a, y + ALTO, 0, HORM, u.id); x = u.x + b; }
    for (const [a, b] of u.ventanas) {
      caja(u.x + a, y + 2.4, -.4, u.x + b, y + ALTO, 0, HORM, u.id);
      caja(u.x + a, y + .05, -.39, u.x + b, y + 2.4, -.3, VIDRIO, u.id);
      const n = Math.round((b - a) / 1.1); for (let i = 0; i <= n; i++) { const k = u.x + a + (b - a) * i / n; caja(k - .03, y, -.3, k + .03, y + 2.4, -.22, METAL, 0); }
    }
    const o = curva(u.x + u.balcon[0], u.x + u.balcon[1], 1.6, 1.25);
    prisma(o, y - .22, y + .12, HORM, u.id); bordes.push([o, y + .12, u.id]);
  }
  // PH retirado, con terraza
  const y8 = base(8);
  caja(0, y8 - .22, PROF, ANCHO, y8 + .1, .12); caja(0, y8, PROF, ANCHO, y8 + 2 * ALTO, -RETIRO - .4);
  for (const u of U.filter(u => u.tipo === 'PH')) for (const k of [0, 1]) {
    const y = y8 + k * ALTO, W = k ? [[.5, 2.2], [2.75, 4.4], [4.95, 6.65]] : u.ventanas; let x = u.x;
    for (const [a, b] of [...W, [u.w, u.w]]) { caja(x, y, -RETIRO - .4, u.x + a, y + ALTO, -RETIRO, HORM, 0); x = u.x + b; }
    for (const [a, b] of W) { caja(u.x + a, y + 2.4, -RETIRO - .4, u.x + b, y + ALTO, -RETIRO, HORM, 0); caja(u.x + a, y + .05, -RETIRO - .39, u.x + b, y + 2.4, -RETIRO - .3, VIDRIO, u.id); const n = Math.round((b - a) / 1.1); for (let i = 0; i <= n; i++) { const q = u.x + a + (b - a) * i / n; caja(q - .03, y, -RETIRO - .3, q + .03, y + 2.4, -RETIRO - .22, METAL, 0); } }
  }
  caja(ANCHO / 2 - .12, y8, -RETIRO, ANCHO / 2 + .12, y8 + 1.8, 0);
  bordes.push([[[.05, -RETIRO], [.05, .05], [ANCHO - .05, .05], [ANCHO - .05, -RETIRO]], y8 + .1, 0]);
  const yt = y8 + 2 * ALTO;
  caja(-.1, yt, PROF - .1, ANCHO + .1, yt + .3, -RETIRO + .25);
  caja(8.6, yt, -13.6, 13.4, yt + 2.7, -10.2); caja(1.2, yt + .3, -11.6, 6.6, yt + .55, -7.6); caja(1.5, yt + .5, -11.3, 6.3, yt + .57, -7.9, AGUA);
  bordes.push([[[.1, -13.8], [.1, -RETIRO + .1], [ANCHO - .1, -RETIRO + .1], [ANCHO - .1, -13.8]], yt + .3, 0]);

  // Barrio de casas bajas
  let s = 11; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const lado of [-1, 1]) { let x = lado < 0 ? 0 : ANCHO; for (let i = 0; i < 6; i++) { const w = 7 + az() * 3.5, h = 3 + az() * 3.6, d = 9 + az() * 8, r = az() < .4 ? 1.8 : 0, a = lado < 0 ? x - w : x; caja(a, 0, -d - r, a + w, h, -r, BARRIO); if (az() < .55) caja(a + 1, h, -d - r + .6, a + w * .6, h + 2.6, -r - 3.5, BARRIO); if (r) caja(a, 0, -.2, a + w, 1.1, 0, BARRIO); x += lado * w; } }
  { let x = -46; while (x < 62) { const w = 7 + az() * 4, h = 3 + az() * 5; caja(x, 0, -44 + az() * 4, x + w, h, -27, BARRIO); x += w; } }
  caja(-60, 0, 0, 74, .12, 3.4, SUELO);
  quad([-150, 0, -150], [160, 0, -150], [160, 0, 120], [-150, 0, 120], [0, 1, 0], SUELO, 0);
  const conSombra = v.length / 8;
  // Barandas: se dibujan, pero no proyectan sombra
  for (const [o, y, id] of bordes) for (let i = 0; i < o.length - 1; i++) {
    const a = o[i], b = o[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / .17));
    const nx = -(b[1] - a[1]) / L * .025, nz = (b[0] - a[0]) / L * .025;
    prisma([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y + .98, y + 1.03, METAL, id);
    for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; caja(x - .009, y, z - .009, x + .009, y + .98, z + .009, METAL, id); }
  }
  return { datos: new Float32Array(v), conSombra };
}
let GEO;

const VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aM;
uniform mat4 uVP,uL;out vec3 vP,vN;out vec4 vS;flat out ivec2 vM;
void main(){vP=aP;vN=aN;vM=ivec2(aM+.5);vS=uL*vec4(aP+aN*.09,1.);gl_Position=uVP*vec4(aP,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;
in vec3 vP,vN;in vec4 vS;flat in ivec2 vM;
uniform sampler2DShadow uT;uniform vec3 uSol,uOjo;uniform float uFuerza,uDia,uLuz,uTam;uniform float uE[18];
out vec4 o;
float sombra(){vec3 q=vS.xyz*.5+.5;if(q.z>1.)return 1.;float s=0.;for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++)s+=texture(uT,vec3(q.xy+(vec2(i,j)-.5)*uTam,q.z-.0006));return s/16.;}
float az(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+1.),f.x),f.y);}
// Interior: se ve la profundidad del ambiente detras del vidrio
float interior(vec3 p,vec3 d,float id){
  float an=id>14.?7.125:4.25;vec3 q=vec3(mod(p.x,an),mod(p.y-3.4,2.9),0.);
  float tx=d.x>0.?(an-q.x)/d.x:-q.x/min(d.x,-1e-4),ty=d.y>0.?(2.55-q.y)/d.y:-q.y/min(d.y,-1e-4),tz=-4.6/min(d.z,-1e-4);
  float t=min(tx,min(ty,tz));vec3 k=q+d*t;float l;
  vec2 lam=vec2(an*.5,-2.3);
  if(t==ty)l=d.y>0.?.72+.5*exp(-1.6*length(k.xz-lam)):.34+.2*exp(-.8*length(k.xz-lam));
  else if(t==tz){l=.62+.3*exp(-.9*length(k.xy-vec2(an*.5,2.3)));l*=k.y<.85&&abs(k.x-an*.45)<1.15?.45:1.;l*=abs(k.x-an*.72)<.5&&k.y>1.&&k.y<1.9?.55:1.;}
  else l=.52+.3*exp(-.8*length(k.zy-vec2(-2.3,2.3)));
  float c=smoothstep(.62,.7,fract(q.x/an+az(vec2(id,2.))*.9));l=mix(l,.8+.09*sin(q.x*34.),c*.75);
  return l;}
void main(){
  vec3 N=normalize(vN),V=normalize(uOjo-vP);float s=sombra(),nd=max(dot(N,uSol),0.);int m=vM.x,id=vM.y;
  float lej=1.-smoothstep(26.,52.,length(vP.xz-vec2(7.,-6.)));
  if(m==2){float a=(1.-s)*uFuerza*smoothstep(0.,.12,uSol.y)*.42*lej;float g=s*uFuerza*.16*lej*smoothstep(0.,.1,uSol.y);o=vec4(vec3(g),max(a,g));return;}
  vec2 tex=abs(N.z)>.5?vP.xy:abs(N.x)>.5?vP.zy:vP.xz;float gr=(ruido(tex*vec2(.7,1.1))*.5+ruido(tex*4.)*.3+az(floor(tex*40.))*.2-.5);float junta=abs(N.y)<.5?smoothstep(0.,.025,abs(fract(tex.y/1.45+.45)-.5)*1.45-.0)*.12+.88:1.;
  float alb=m==0?(.86+gr*.13)*junta:m==3?.36:m==4?.42:m==5?.16:m==6?.3:.13;
  float amb=mix(.13,.26,uDia)*(.8+.2*N.y);
  float c=alb*(amb+uFuerza*nd*s*1.15);
  float e=id>0?uE[id]:0.;
  if(m==1){float f=pow(1.-max(dot(N,V),0.),3.);c=mix(.05,.10,uDia)+f*.3*uDia+uFuerza*s*nd*.14;
    float luz=id==17?.55:interior(vP,-V,float(id));c=mix(c,min(luz*(.3+.78*e),1.),clamp(e,0.,1.)*uLuz);}
  else if(id>0&&id<17){float z=max(vP.z,0.);c+=alb*e*uLuz*exp(-z*1.0)*(N.y<-.5?.62:N.y>.5?.75:.10);}
  if(m==6)c+=uLuz*.5;
  if(m!=1)c=c<.5?c:.5+.38*(1.-exp(-(c-.5)*1.9));
  float a=m==4||m==3||vP.x<-.2||vP.x>14.6?lej:1.;
  o=vec4(vec3(c)*a,a);
}`;
const VD = `#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uL;void main(){gl_Position=uL*vec4(aP,1.);}`;
const FD = `#version 300 es
precision mediump float;void main(){}`;

function Maqueta(cv, op) {
  const gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) { cv.closest('[data-maqueta]').classList.add('sin-3d'); return null; }
  GEO = GEO || geometria();
  const prog = (a, b) => { const g = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(g, h); } gl.linkProgram(g); return g; };
  const P = prog(VS, FS), D = prog(VD, FD), loc = {}, u = n => loc[n] = loc[n] || gl.getUniformLocation(P, n), dl = gl.getUniformLocation(D, 'uL');
  const T = Math.min(innerWidth < 800 ? 2048 : 4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, GEO.datos, gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, of]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, of); });
  const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, T, T);
  for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['COMPARE_MODE', 'COMPARE_REF_TO_TEXTURE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tx, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const total = GEO.datos.length / 8, e = Object.assign({ hora: 17, mes: 'marzo', giro: -.5, alto: .16, dist: 78, mira: [7, 13, -5], corre: [0, 0], luz: 1, est: new Float32Array(18).fill(1) }, op);
  let sucio = true, visible = true, ultima = '', ojo, inv;
  function dibujar() {
    sucio = false;
    const dpr = Math.min(devicePixelRatio || 1, 2), W = Math.round(cv.clientWidth * dpr), Hh = Math.round(cv.clientHeight * dpr);
    if (!W || !Hh) return; if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
    const S = sol(e.hora, e.mes), fz = smooth(-.5, 7, S.alt) * smooth(-.02, .1, S.d[1]), dia = smooth(-7, 9, S.alt);
    const dir = uni([S.d[0], Math.max(S.d[1], .02), S.d[2]]), c = [7, 9, -8];
    const L = mul(orto(60, 1, 260), mirar(c.map((v, i) => v + dir[i] * 130), c));
    const clave = e.hora.toFixed(3) + e.mes;
    if (clave !== ultima && fz > 0) { ultima = clave; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, T, T); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(D); gl.uniformMatrix4fv(dl, false, L); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.drawArrays(gl.TRIANGLES, 0, GEO.conSombra); gl.disable(gl.POLYGON_OFFSET_FILL); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, Hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const ca = Math.cos(e.alto); ojo = [e.mira[0] + Math.sin(e.giro) * ca * e.dist, e.mira[1] + Math.sin(e.alto) * e.dist, e.mira[2] + Math.cos(e.giro) * ca * e.dist];
    const pr = persp(.48, W / Hh, 8, 420); pr[8] = -e.corre[0]; pr[9] = -e.corre[1];
    const vw = mirar(ojo, e.mira); inv = { pr, vw };
    gl.useProgram(P); gl.uniformMatrix4fv(u('uVP'), false, mul(pr, vw)); gl.uniformMatrix4fv(u('uL'), false, L); gl.uniform3fv(u('uSol'), dir); gl.uniform3fv(u('uOjo'), ojo);
    gl.uniform1f(u('uFuerza'), fz); gl.uniform1f(u('uDia'), dia); gl.uniform1f(u('uLuz'), e.luz * (1 - smooth(-2, 15, S.alt))); gl.uniform1f(u('uTam'), 1 / T); gl.uniform1fv(u('uE[0]'), e.est);
    gl.enable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, total);
  }
  const vuelta = () => { if (sucio && visible) dibujar(); requestAnimationFrame(vuelta); };
  new IntersectionObserver(x => { visible = x[0].isIntersecting; }, { rootMargin: '80px' }).observe(cv);
  new ResizeObserver(() => { op.alMedir && op.alMedir(e, cv); sucio = true; }).observe(cv);
  op.alMedir && op.alMedir(e, cv); requestAnimationFrame(vuelta);
  return {
    e, poner(o) { Object.assign(e, o); sucio = true; },
    elegir(cx, cy) { // qué unidad hay debajo del cursor
      if (!inv) return null; const r = cv.getBoundingClientRect(), nx = (cx - r.left) / r.width * 2 - 1, ny = 1 - (cy - r.top) / r.height * 2, { pr, vw } = inv;
      const q = [(nx + pr[8]) / pr[0], (ny + pr[9]) / pr[5], -1], d = [0, 1, 2].map(i => vw[i * 4] * q[0] + vw[i * 4 + 1] * q[1] + vw[i * 4 + 2] * q[2]);
      let mejor = null, tm = 1e9;
      for (const k of U) { const ph = k.tipo === 'PH', y = base(k.piso), a = [k.x, y - .2, -14], b = [k.x + k.w, y + (ph ? 2 * ALTO : ALTO - .2), ph ? 0 : 1.6]; let t0 = 0, t1 = 1e9; for (let i = 0; i < 3; i++) { const m = (a[i] - ojo[i]) / d[i], n = (b[i] - ojo[i]) / d[i]; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); } if (t0 < t1 && t0 < tm) { tm = t0; mejor = k; } }
      return mejor;
    }
  };
}
function girar(cv, m, lim, alTocar) { // arrastrar para girar, tocar para elegir
  let a = null; const g0 = m.e.giro;
  cv.addEventListener('pointerdown', ev => { m.e.g0 = g0; a = { x: ev.clientX, y: ev.clientY, g: m.e.giro, mov: 0 }; cv.setPointerCapture(ev.pointerId); });
  cv.addEventListener('pointermove', ev => { if (!a) return; a.mov = Math.max(a.mov, Math.hypot(ev.clientX - a.x, ev.clientY - a.y)); m.poner({ giro: clamp(a.g - (ev.clientX - a.x) * .006, g0 - lim, g0 + lim) }); });
  cv.addEventListener('pointerup', ev => { if (a && a.mov < 6 && alTocar) alTocar(ev); a = null; }); cv.addEventListener('pointercancel', () => { a = null; });
}


/* ---------- Portada ---------- */
const hero = $('.portada'), rango = $('#hora'), reloj = $('#reloj');
let tono = '';
const mH = Maqueta($('#maqueta'), {
  hora: 16.6, mes: 'junio', giro: .52, alto: -.03,
  alMedir(e, cv) { const a = cv.clientWidth / cv.clientHeight; if (a < .9) { e.lejos = 88; e.corre = [.1, .12]; } else { e.lejos = 60; e.corre = [.4, 0]; } e.dist = e.lejos; }
});
function horaPortada(h, desdeRango) {
  if (mH) mH.poner({ hora: h });
  const g = Math.round(48 - 30 * smooth(16.2, 18.3, h));
  hero.style.setProperty('--fondo', `rgb(${g},${g},${g})`);
  if (!desdeRango) rango.value = h; reloj.textContent = hhmm(h); rango.setAttribute('aria-valuetext', hhmm(h));
}
let manual = false, horaIni = 17.55;
rango.addEventListener('input', () => { manual = true; horaPortada(+rango.value, true); });
function alBajar() {
  const r = hero.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight), 0, 1);
  if (p > .01 || !manual) { if (p > .01) manual = false; if (!intro) horaPortada(horaIni + (18.6 - horaIni) * p); }
  if (mH) mH.poner({ mira: [7, 14 + 5 * smooth(0, 1, p), -5], dist: mH.e.lejos * (1 - .14 * smooth(0, 1, p)), giro: mH.e.g0 !== undefined ? mH.e.giro : .52 - .3 * smooth(0, 1, p) });
  $('.portada-texto').style.opacity = 1 - smooth(.45, .8, p);
}
let intro = false;
if (!quieto && scrollY < 10) {
  intro = true; let t0; const paso = t => { t0 = t0 || t; const k = clamp((t - t0) / 4200, 0, 1); if (manual || scrollY > 30) { intro = false; alBajar(); return; } horaPortada(16.7 + (horaIni - 16.7) * (1 - Math.pow(1 - k, 3))); k < 1 ? requestAnimationFrame(paso) : intro = false; }; requestAnimationFrame(paso);
}
if (mH) girar($('#maqueta'), mH, .7);

/* ---------- Menú: toma el tono de lo que tiene debajo ---------- */
function nav() {
  const n = $('nav'), y = n.getBoundingClientRect().bottom - 4; let t = 'claro', enPortada = false;
  for (const s of $$('[data-tono]')) { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) { t = s.dataset.tono; enPortada = s === hero; } }
  if (enPortada) t = 'oscuro';
  n.dataset.t = t; n.classList.toggle('sobre', enPortada);
}

/* ---------- Unidades ---------- */
let actual = U.find(u => u.nombre === '3A'), sobre = null, hora = 18, mes = 'marzo';
const mU = Maqueta($('#maqueta-unidades'), {
  hora: 18.6, mes: 'junio', giro: .3, alto: -.02, mira: [7.1, 16.5, -4],
  alMedir(e, cv) { const a = cv.clientWidth / cv.clientHeight; e.dist = Math.max(72, 46 / a); }
});
function luces() { if (!mU) return; const est = new Float32Array(18); for (const u of U) est[u.id] = u === actual ? 1.3 : u === sobre ? 1 : u.estado === 'd' ? .72 : 0; est[17] = .35; if (actual.estado !== 'd') est[actual.id] = .28; mU.poner({ est }); }
$('#lista').innerHTML = ['A', 'B', 'PH'].map(t => `<div class="grupo"><p>${{ A: '2 dormitorios', B: '1 dormitorio', PH: '3 dormitorios' }[t]}</p><div>${U.filter(u => u.tipo === t).map(u => `<button type="button" data-u="${u.id}" class="${u.estado}" aria-label="${u.nombre}, ${ESTADO[u.estado].toLowerCase()}">${u.nombre}</button>`).join('')}</div></div>`).join('');
$('#lista').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) elegir(U[b.dataset.u - 1]); });
if (mU) {
  const cv = $('#maqueta-unidades');
  girar(cv, mU, .8, ev => { const u = mU.elegir(ev.clientX, ev.clientY); if (u) elegir(u); });
  cv.addEventListener('pointermove', ev => { if (ev.buttons || ev.pointerType === 'touch') return; const u = mU.elegir(ev.clientX, ev.clientY); if (u !== sobre) { sobre = u; cv.style.cursor = u ? 'pointer' : 'grab'; $('#cartelito').textContent = u ? `${u.nombre}, ${ESTADO[u.estado].toLowerCase()}` : 'Tocá una ventana o girá el edificio'; luces(); } });
}
function elegir(u) {
  actual = u; $$('#lista button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.u === u.id));
  $('#u-nombre').textContent = u.nombre; $('#u-texto').textContent = u.texto; $('#u-estado').textContent = ESTADO[u.estado] + (u.tipo === 'PH' ? ', pisos 8\u00a0y\u00a09' : `, piso ${u.piso}`);
  $('#u-consulta').textContent = u.estado === 'd' ? `Consultar por ${u.tipo === 'PH' ? 'el' : 'la'} ${u.nombre}` : 'Ver una disponible';
  $('#u-consulta').onclick = ev => { if (u.estado !== 'd') { ev.preventDefault(); elegir(U.find(k => k.tipo === u.tipo && k.estado === 'd')); } };
  const im = $('#u-foto img'), src = `/demo/lumbre/img/v2-unidad-${u.tipo.toLowerCase()}.jpg`;
  im.alt = `Imagen ilustrativa del interior, ${u.texto.split(',')[0]}`;
  if (!im.src.endsWith(src)) { im.style.opacity = 0; const n = new Image(); n.onload = n.onerror = () => { if (actual === u || actual.tipo === u.tipo) { im.src = src; im.style.opacity = 1; } }; n.src = src; }
  entrar.textContent = `Entrar ${u.tipo === 'PH' ? 'al' : 'a la'} ${u.nombre}`; plano(); luces();
}

/* ---------- Planos en metros. y = 0 es el fondo (este), y = 8 la fachada oeste ---------- */
const PLANOS = {
  A: { w: 8.5, alto: 9.6, amb: [[0, 3, 5.3, 8], [5.3, 3.9, 8.5, 8]],
    muros: 'M0 0H5.2M6.1 0H8.5V8H8M5.8 8H4.9M.4 8H0V2.4M0 .8V0', tab: 'M3 0V3M0 3H2M2.8 3H5.3V2.8M4.9 0V1.1M4.9 1.9V3M5.3 3.9V8M5.3 3.9H5.5M6.3 3.9H7.1M7.8 3.9H8.5M6.5 0V.6M6.5 1.4V3.9M6.5 2.1H8.5',
    vid: 'M.4 8H4.9M5.8 8H8M0 .8V2.4', muebles: 'M.1 3.5H.7V6H.1M.1 4.2H.7M.1 5H.7M1.7 3.7H3.7V4.6H1.7ZM1.6 7.2V5.4H2.4V7.2ZM3.2 5.8H4.2V6.8H3.2ZM6.7 4.6H8.4V6.6H6.7ZM8 4.6V6.6M.2 .2H1.2V2.1H.2ZM.2 .6H1.2M3.2 .2H4.7V.9H3.2ZM6.7 2.3H7.5V3.1H6.7ZM6.7 .2H7.3V.8H6.7Z',
    rot: [['Living', 2.65, 6.45, 3.9, 7.55], ['Dormitorio', 0, 0, 6.95, 7.5], ['Dormitorio', 0, 0, 1.95, 2.65]] },
  B: { w: 5.75, alto: 9.6, amb: [[0, 1.4, 3.05, 8], [3.05, 4, 5.75, 8]],
    muros: 'M0 0H1M1.9 0H5.75V8H5.3M3.4 8H2.75M.35 8H0V0', tab: 'M3.05 0V.5M3.05 1.3V2.6M3.05 3.4V4.4M3.05 5.2V8M3.05 2H5.75M3.05 4H5.75', vid: 'M.35 8H2.75M3.4 8H5.3',
    muebles: 'M.1 1.6H.7V4H.1M.1 2.3H.7M.1 3.2H.7M1.2 4.4H2.2V5.4H1.2ZM.2 5.7H.95V7.4H.2ZM3.9 4.6H5.6V6.5H3.9ZM5.2 4.6V6.5M4.9 2.2H5.6V3.8H4.9ZM3.3 .2H5.6V.7H3.3Z',
    rot: [['Living', 0, 0, 1.9, 7.55], ['Dormitorio', 0, 0, 4.4, 7.5], ['Baño', 0, 0, 4.05, 3.15]] },
  PH: { w: 7.125, alto: 13.6, amb: [[0, 3.2, 7.125, 8]],
    muros: 'M0 0H4.1M5 0H7.125V8H6.7M.4 8H0V0', tab: 'M3.6 0V.6M3.6 2.4V3.2M0 3.2H.5M5.5 0V1.2M5.5 2V3.2H7.125', vid: 'M.4 8H6.7',
    muebles: 'M.1 .2H.7V2.9H.1M.1 .9H.7M.1 2H.7M1.55 .9H2.65V2.75H1.55ZM6.6 .2H7.05V.6H6.6ZM6.65 1.5H7.05V3H6.65ZM6.2 3.3V7.3'+[...Array(17)].map((_,i)=>`M6.2 ${(3.3+i*.25).toFixed(2)}H7.05`).join('')+'M3.1 3.95H5.1V4.85H3.1ZM.12 5.3H1.05V7.5H.12ZM1.62 6.07H2.58V7.03H1.62ZM3.5 6.1H4.27V6.85H3.5ZM1 9.6H1.7V11.5H1ZM2.2 9.6H2.9V11.5H2.2ZM4.4 12.2H6.8V13H4.4Z',
    rot: [['Living', 0, 0, 3.05, 5.75], ['Cocina', 0, 0, 2, 3.05], ['Terraza', 0, 0, 4.9, 10.8]] }
};
const trazoBalcon = u => { const [b0, b1] = u.balcon; return u.tipo === 'PH' ? `M.05 8V13.55H${PLANOS.PH.w - .05}V8` : `M${b0 + .03} 8V8.35A1.25 1.25 0 0 0 ${b0 + 1.25} 9.6H${b1 - 1.25}A1.25 1.25 0 0 0 ${b1 - .03} 8.35V8`; };
const cvS = $('#plano-sol'), svg = $('#plano-lineas');
function plano() {
  const P = PLANOS[actual.tipo], m = .25, W = P.w + 2 * m, H = P.alto + 2 * m, ph = actual.tipo === 'PH';
  const caja = $('#plano'); caja.style.aspectRatio = `${W} / ${H}`; caja.style.setProperty('--w', ph ? '58%' : actual.tipo === 'B' ? '64%' : '88%');
  svg.setAttribute('viewBox', `${-m} ${-m} ${W} ${H}`);
  const fs = 16 / (caja.clientWidth / W || 50), bal = trazoBalcon(actual);
  svg.innerHTML = `<path d="${P.muebles}" stroke-width=".025" opacity=".6"/><path d="${bal}" stroke-width=".05"/><path d="${P.vid}" stroke-width=".05"/><path d="${P.tab}" stroke-width=".06"/><path d="${P.muros}" stroke-width=".15" stroke-linecap="square"/>` +
    P.rot.map(r => `<text x="${r[3]}" y="${r[4]}" font-size="${fs}" text-anchor="middle">${r[0]}</text>`).join('');
  svg.setAttribute('aria-label', `Plano de ${actual.nombre}: ${actual.texto}`); luzPlano();
}
function luzPlano() {
  const P = PLANOS[actual.tipo], m = .25, q = 44, W = Math.round((P.w + 2 * m) * q), H = Math.round((P.alto + 2 * m) * q), ph = actual.tipo === 'PH', S = sol(hora, mes), [sx, sy, sz] = S.d;
  cvS.width = W; cvS.height = H; const c = cvS.getContext('2d'), im = c.createImageData(W, H); let fondo = 0, afuera = false;
  const arriba = !ph && actual.piso < 7 ? U[actual.id + 1].balcon : null, [b0, b1] = actual.balcon, fz = smooth(0, 5, S.alt);
  const tapa = (x, y) => { if (!arriba) return false; const t = 2.9 / sy, X = x + sx * t, Y = y + sz * t; return Y < 9.6 && X > arriba[0] && X < arriba[1]; };
  if (S.alt > .3 && sz > 0) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i + .5) / q - m, y = (j + .5) / q - m; let luz = false;
    if (y > 8) { luz = (ph ? x > .05 && x < P.w - .05 && y < 13.55 : x > b0 && x < b1 && y < 9.6 && (() => { const dx = Math.max(b0 + 1.25 - x, x - b1 + 1.25, 0), dy = Math.max(y - 8.35, 0); return dx * dx + dy * dy < 1.5625; })()) && !tapa(x, y); if (luz) afuera = true; }
    else for (const [x0, y0, x1, y1] of P.amb) if (x > x0 && x < x1 && y > y0 && y < y1) { const t = (8 - y) / sz, h = t * sy, X = x + sx * t; if (h < 2.4 && X > x0 && X < x1 && actual.ventanas.some(v => X > v[0] && X < v[1]) && !tapa(x, y)) { luz = true; if (x0 === 0) fondo = Math.max(fondo, 8 - y); } break; }
    if (luz) { const k = (j * W + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 244; im.data[k + 3] = 255 * (.35 + .65 * fz); }
  }
  c.putImageData(im, 0, 0);
  const cuando = `A las ${hhmm(hora)} de ${mes}`, met = fondo.toFixed(1).replace('.', ',');
  $('#u-sol').textContent = S.alt <= .3 ? `${cuando} el sol ya se puso y quedan prendidas las luces de casa.` : fondo > .25 ? `${cuando} el sol entra ${met} metros en el living.` : afuera ? `${cuando} el sol ya llega ${ph ? 'a la terraza' : 'al balcón'}, pero todavía no entra al living.` : `${cuando} el sol todavía no da en esta fachada.`;
  $('#reloj-plano').textContent = hhmm(hora); $('#hora-plano').setAttribute('aria-valuetext', hhmm(hora));
}
$('#hora-plano').addEventListener('input', ev => { hora = +ev.target.value; luzPlano(); });
const ponerMes = m => { mes = m; $$('[data-mes]').forEach(k => k.setAttribute('aria-pressed', k.dataset.mes === m)); luzPlano(); };
$$('[data-mes]').forEach(b => b.addEventListener('click', () => ponerMes(b.dataset.mes)));

/* ---------- Entrar al departamento: la maqueta se acerca a la ventana y se abre el recorrido ---------- */
const entrar = $('#u-entrar'); let guion = null;
const cargarGuion = () => guion = guion || new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/demo/lumbre/v2-interior.js?v=2'; s.onload = ok; s.onerror = () => { guion = null; s.remove(); no(); }; document.head.append(s); });
function acercar(a, ms) { if (!mU) return Promise.resolve(); const de = { mira: [...mU.e.mira], dist: mU.e.dist, giro: mU.e.giro }; if (quieto) ms = 1; return new Promise(ok => { let t0; const p = t => { t0 = t0 || t; const k = clamp((t - t0) / ms, 0, 1), s = k * k * (3 - 2 * k); mU.poner({ mira: de.mira.map((v, i) => v + (a.mira[i] - v) * s), dist: de.dist * Math.pow(a.dist / de.dist, s), giro: de.giro + (a.giro - de.giro) * s }); k < 1 ? requestAnimationFrame(p) : ok(); }; requestAnimationFrame(p); }); }
if (!window.WebGL2RenderingContext) entrar.hidden = true;
entrar.addEventListener('pointerenter', () => cargarGuion().catch(() => {}));
entrar.addEventListener('click', async () => {
  if (entrar.disabled) return; entrar.disabled = true; const u = actual, antes = mU && { mira: [...mU.e.mira], dist: mU.e.dist, giro: mU.e.giro };
  try {
    await Promise.all([cargarGuion(), acercar({ mira: [u.x + u.w * .45, base(u.piso) + 1.3, u.tipo === 'PH' ? -RETIRO : 0], dist: 13, giro: .06 }, 1100)]);
    const ok = LumbreInterior.abrir({ u, P: PLANOS[u.tipo], arriba: u.tipo !== 'PH' && u.piso < 7 ? U[u.id + 1].balcon : null, balcon: trazoBalcon(u), sol, hhmm, hora, mes, alSalir(h, m) { hora = Math.min(h, 20.25); $('#hora-plano').value = hora; ponerMes(m); if (antes) acercar(antes, 1300); entrar.focus({ preventScroll: true }); } });
    if (!ok) throw 0;
  } catch (x) { if (antes) acercar(antes, 500); entrar.textContent = 'Este dispositivo no puede mostrar el recorrido'; return; }
  entrar.disabled = false;
});
new ResizeObserver(() => plano()).observe($('.ficha'));

/* ---------- Obra: la fachada se completa hasta donde va la estructura ---------- */
(() => {
  const Y = y => 31 - y, g = []; const R = (x, y, w, h, c) => g.push(`<rect x="${x}" y="${Y(y + h)}" width="${w}" height="${h}" class="${c}"/>`);
  R(0, 0, ANCHO, PB, 'hecho'); R(1, 0, 6.6, 2.7, 'hueco'); R(9.2, 0, 4, 2.7, 'hueco');
  for (const u of U) { const y = base(u.piso), ok = u.piso <= 4, ph = u.tipo === 'PH', h = ph ? 2 * ALTO : ALTO; R(u.x, y, u.w, h, ok ? 'hecho' : 'falta'); (ph ? [[.5, 2.2], [2.75, 4.4], [4.95, 6.65]].map(v => [...v, ALTO]).concat([[.4, 6.7, 0]]) : u.ventanas.map(v => [...v, 0])).forEach(v => R(u.x + v[0], y + v[2] + .12, v[1] - v[0], 2.28, ok ? 'hueco' : 'falta')); if (!ph) R(u.x + u.balcon[0], y - .1, u.balcon[1] - u.balcon[0], 1.05, ok ? 'baranda' : 'falta lleno'); }
  $('#obra').innerHTML = g.join('') + `<path d="M-3 31H17.25" class="piso"/>`;
})();

/* ---------- Plano del barrio ---------- */
(() => {
  let s = 77; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, g = [], L = 100, C = 118;
  for (let i = -1; i < 11; i++) for (let j = -1; j < 7; j++) {
    const x = i * C, y = j * C; if (i === 8 && j === 1) { g.push(`<rect x="${x}" y="${y}" width="${L}" height="${L}" class="verde"/><path d="M${x} ${y}L${x + L} ${y + L}M${x + L} ${y}L${x} ${y + L}" class="senda"/>`); for (let k = 0; k < 46; k++) { const a = az() * 92 + 4, b = az() * 92 + 4; if (Math.abs(a - b) > 9 && Math.abs(a + b - 100) > 9) g.push(`<circle cx="${x + a}" cy="${y + b}" r="${3.5 + az() * 4}" class="arbol"/>`); } continue; }
    for (const lado of [0, 1, 2, 3]) { let a = lado % 2 ? 30 : 0; const fin = lado % 2 ? 70 : L; while (a < fin - 3) { const w = Math.min(7 + az() * 6, fin - a), d = 14 + az() * (lado % 2 ? 22 : 26); if (az() > .06) { const q = lado === 0 ? [a, 0, w, d] : lado === 2 ? [a, L - d, w, d] : lado === 1 ? [L - d, a, d, w] : [0, a, d, w]; g.push(`<rect x="${(x + q[0]).toFixed(1)}" y="${(y + q[1]).toFixed(1)}" width="${(q[2] - .7).toFixed(1)}" height="${(q[3] - .7).toFixed(1)}"/>`); } a += w; } }
  }
  const lx = 6 * C + 2, ly = 2 * C + 40;
  $('#barrio').innerHTML = `<g transform="rotate(-9 560 330)">${g.join('')}<rect x="${lx - 4}" y="${ly - 4}" width="25" height="26" class="claro"/><rect x="${lx}" y="${ly}" width="17" height="18" class="lumbre"/></g>`;
})();

/* ---------- Fotos: la sombra se corre al bajar ---------- */
const fotos = $$('.sombra');
function sombras() { for (const f of fotos) { const r = f.getBoundingClientRect(); if (r.bottom < -100 || r.top > innerHeight + 100) continue; f.style.setProperty('--p', quieto ? 1 : smooth(0, 1, (innerHeight * 1.02 - r.top) / (innerHeight * .8)).toFixed(3)); } }
let pend = false; const mover = () => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; alBajar(); nav(); sombras(); }); };
addEventListener('scroll', mover, { passive: true }); addEventListener('resize', mover);
elegir(actual); if (!intro) horaPortada(horaIni); mover();
window.__lumbre = { sol, mH, mU, U };
})();
