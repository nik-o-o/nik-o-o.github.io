/* A small model of Delhi with three metro lines, drawn in WebGL2.
   new City(canvas) -> { stops, notes, draw(p, time, options), project(x, y, z) } */
(function () {
'use strict';
const TAU = Math.PI * 2, hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const BLUE = '#0a5bd3', PINK = '#c2188a', YELLOW = '#ffb800', INK = '#1d1430', WHITE = '#ffffff';
const Y = 1.3;                       // height of the tracks
const PLAIN = 0, WINDOWS = 1, GLOW = 2, GLASS = 3, PAINT = 5;

/* The ride is one route: blue, then pink, then yellow. The extra tracks make it a network. */
const LINES = [
  { c: BLUE, p: [[-76, 10], [-14, 10], [-10, 6], [0, 6], [4, 10], [18, 10]] },
  { c: PINK, p: [[18, 10], [22, 10], [26, 6], [26, -5], [22, -9], [7, -9], [3, -13], [-14, -13]] },
  { c: YELLOW, p: [[-14, -13], [-20, -13], [-24, -9], [-24, -5], [-20, -1], [19.2, -1]] },
  { c: BLUE, p: [[18, 10], [46, 10]] }, { c: BLUE, p: [[10, 10], [10, -1]] }, { c: PINK, p: [[10, -9], [10, -1]] }, { c: PINK, p: [[-14, -13], [-14, -27]] }
];
/* id, station on the route, where to look, turn, tilt, distance, where the little scene stands (x, z, turn) */
const STOPS = [
  { id: 'start', at: [-30, 10], look: [0.5, -0.5], yaw: -0.24, pitch: 0.66, D: 50 },
  { id: 'telekom', at: [-20, 10], look: [-21.6, 8.2], yaw: -0.24, pitch: 0.34, D: 14, set: [-23.2, 6.7, -0.14], y: 1.8 },
  { id: 'infosys', at: [-7, 6], look: [-6.0, 8.9], yaw: -0.26, pitch: 0.50, D: 13, set: [-6.2, 10.3, -0.14], y: 1.0 },
  { id: 'businessnext', at: [10, 10], look: [12.2, 12.6], yaw: 0.30, pitch: 0.32, D: 15.5, set: [12.6, 13.6, 0.24], y: 2.5 },
  { id: 'voices', at: [26, 1], look: [28.8, 1.4], yaw: 0.92, pitch: 0.34, D: 13.5, set: [29.6, 1.6, 0.98], y: 1.7 },
  { id: 'papers', at: [18, -9], look: [20.4, -11.6], yaw: 0.20, pitch: 0.46, D: 13, set: [20.8, -12.9, 0.14], y: 1.5 },
  { id: 'tennis', at: [-24, -7], look: [-20.2, -7.0], yaw: 0.52, pitch: 0.60, D: 13.5, set: [-19.2, -6.9, 0.50], y: 0.8 },
  { id: 'discounts', at: [-15, -1], look: [-14.8, 2.4], yaw: 0.26, pitch: 0.36, D: 13, set: [-14.8, 3.6, 0.22], y: 2.0 },
  { id: 'isb', at: [10, -1], look: [13.4, 1.6], yaw: 0.34, pitch: 0.36, D: 16, set: [14.4, 3.4, 0.28], y: 2.2 },
  { id: 'team', at: [18.4, -1], look: [18.0, -0.8], yaw: 0.46, pitch: 0.32, D: 13.5, y: 1.6 }
];
/* Ordinary places the train passes without stopping, and plain platforms along the way. */
const PLACES = { films: [-7.2, -10.0, -0.16], flights: [-4.9, 2.3, 0.12], home: [2.1, 2.8, 0.26] };
const HALTS = [[18, 10], [10, -9], [-1, -13], [-8, -13], [-14, -13], [-7, -1], [1, -1]];
/* Light through the day: sky, light from above, light from below, sun, how much of night it is. */
const SKY = [
  [0, '#ffd6c2', [.68, .66, .65], [.57, .46, .47], [.48, .45, .41], 0],
  [2, '#fbe0cf', [.70, .68, .67], [.56, .48, .50], [.48, .46, .43], 0],
  [4, '#cfe4f6', [.68, .70, .73], [.48, .54, .62], [.46, .45, .42], 0],
  [5, '#d9e8f0', [.70, .70, .71], [.52, .54, .58], [.47, .45, .40], 0],
  [6, '#ffdda6', [.66, .60, .54], [.56, .44, .38], [.60, .47, .30], 0],
  [7, '#ffbd8f', [.62, .53, .51], [.52, .37, .38], [.62, .43, .28], .04],
  [7.45, '#ee8f86', [.52, .42, .50], [.44, .29, .40], [.52, .32, .28], .3],
  [7.75, '#54377c', [.33, .29, .50], [.25, .19, .40], [.24, .19, .30], .92],
  [8, '#1f1a4a', [.24, .24, .46], [.17, .15, .34], [.14, .16, .28], 1],
  [30, '#1f1a4a', [.24, .24, .46], [.17, .15, .34], [.14, .16, .28], 1]
].map((k) => [k[0], hex(k[1]), k[2], k[3], k[4], k[5]]);

/* Round the corners of a line, then walk it in even steps. */
const STEP = 0.2;
function walk(P) {
  const o = [P[0]];
  for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), d = Math.min(1.9, la / 2, lc / 2), s = [b[0] + (a[0] - b[0]) / la * d, b[1] + (a[1] - b[1]) / la * d], e = [b[0] + (c[0] - b[0]) / lc * d, b[1] + (c[1] - b[1]) / lc * d]; for (let k = 0; k <= 12; k++) { const t = k / 12; o.push([(1 - t) ** 2 * s[0] + 2 * t * (1 - t) * b[0] + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * b[1] + t * t * e[1]]); } }
  o.push(P[P.length - 1]); const out = []; let left = 0;
  for (let i = 1; i < o.length; i++) { const L = Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]); let s = left; while (s < L) { out.push([o[i - 1][0] + (o[i][0] - o[i - 1][0]) * s / L, o[i - 1][1] + (o[i][1] - o[i - 1][1]) * s / L]); s += STEP; } left = s - L; }
  return out;
}

window.City = class {
  constructor(canvas) {
    this.cv = canvas; this.stops = STOPS; this.notes = []; this.W = this.H = 0; this.res = 1; 
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]shot/.test(location.search) }); if (!gl) return;
    this.paths = LINES.map((l) => walk(l.p)); this.route = [...this.paths[0], ...this.paths[1], ...this.paths[2]]; this.turns = [this.paths[0].length, this.paths[0].length + this.paths[1].length];
    let from = 0; STOPS.forEach((s) => { let best = 1e9, at = from; for (let i = from; i < this.route.length; i++) { const d = Math.hypot(this.route[i][0] - s.at[0], this.route[i][1] - s.at[1]); if (d < best - 1e-6) { best = d; at = i; } } s.s = from = at; });
    this.program(); this.build();
  }

  program() {
    const gl = this.gl;
    const vs = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c;
layout(location=3) in vec3 iP; layout(location=4) in vec3 iS; layout(location=5) in vec2 iR; layout(location=6) in vec4 iC;
uniform mat4 V; uniform vec3 L; uniform float S; out vec3 vn,vw,vl,ln; out vec4 vc; flat out float sd;
vec3 turn(vec3 a){ float c=cos(iR.y),s=sin(iR.y); a=vec3(a.x,c*a.y-s*a.z,s*a.y+c*a.z); c=cos(iR.x); s=sin(iR.x); return vec3(c*a.x+s*a.z,a.y,-s*a.x+c*a.z); }
void main(){ vl=p*iS; ln=n; vn=turn(n/iS); vec3 w=turn(vl)+iP; if(S>.5){ w-=L*(w.y/L.y); w.y=.03; } vw=w; vc=vec4(c.rgb*iC.rgb,c.a+iC.a); sd=iP.x*3.7+iP.z*9.1; gl_Position=V*vec4(w,1.); }`;
    const fs = `#version 300 es
precision highp float; in vec3 vn,vw,vl,ln; in vec4 vc; flat in float sd; out vec4 o;
uniform vec3 L,E,B,A,G,Q; uniform float S,K,N;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  float d=length(vw-E), f=smoothstep(K,K+52.,d); int m=int(vc.a+.5);
  if(S>.5){ o=vec4(B*vec3(.40,.30,.40),mix(.27,.34,N)*(1.-f)); return; }
  if(m==5){ o=vec4(mix(mix(vc.rgb*(A+Q*.7),mix(B,vec3(1.),.42*(1.-N)+.035),step(.999,min(vc.r,min(vc.g,vc.b)))),B,f),1.); return; }
  vec3 n=normalize(vn), e=normalize(E-vw); float l=max(dot(n,L),0.), s=pow(max(dot(n,normalize(L+e)),0.),44.);
  vec3 c=vc.rgb, col=c*(mix(G,A,n.y*.5+.5)+Q*l)+Q*s*.42;
  col*=mix(.86,1.,smoothstep(0.,.9,vw.y));
  if(m==1 && abs(ln.y)<.5){
    vec2 u=vec2(abs(ln.x)>.5?vl.z:vl.x,vl.y)/vec2(.27,.31), w=fwidth(u), g=abs(fract(u)-.5), a=smoothstep(vec2(.27)+w,vec2(.27)-w,g);
    float far=1.-smoothstep(.35,.9,max(w.x,w.y)), win=a.x*a.y*far*step(.12,vl.y), on=step(.52,h(floor(u)+sd));
    col=mix(col,col*vec3(.72,.77,.90),win*(1.-N)); col=mix(col,vec3(1.,.76,.38),win*on*N);
    col+=vec3(1.,.66,.30)*(1.-far)*N*.16;
  }
  if(m==2) col=mix(col,c*1.02,N);
  if(m==3) col=mix(col,vec3(1.,.84,.52),N);
  o=vec4(mix(min(col,1.),B,f),1.);
}`;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
    const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(P)); gl.useProgram(P);
    this.U = {}; ['V', 'L', 'E', 'B', 'A', 'G', 'Q', 'S', 'K', 'N'].forEach((n) => { this.U[n] = gl.getUniformLocation(P, n); });
    const m = Math.hypot(0.50, 0.80, 0.40); gl.uniform3f(this.U.L, 0.50 / m, 0.80 / m, 0.40 / m);
    gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.polygonOffset(-1, -2);
  }

  build() {
    const gl = this.gl; let V = [], F = null, seed = 41; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const col = {}; const C = (h, m = 0) => { const k = h + m; return col[k] || (col[k] = [...hex(h), m]); };
    /* ---- shapes made of triangles ---- */
    const push = (p, n, c) => { if (F) { V.push(F.c * p[0] + F.s * p[2] + F.x, p[1], -F.s * p[0] + F.c * p[2] + F.z, F.c * n[0] + F.s * n[2], n[1], -F.s * n[0] + F.c * n[2], c[0], c[1], c[2], c[3]); } else V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], c[3]); };
    const tri = (a, b, c, na, nb, nc, k) => { push(a, na, k); push(b, nb, k); push(c, nc, k); };
    const quad = (a, b, c, d, n, k) => { tri(a, b, c, n, n, n, k); tri(a, c, d, n, n, n, k); };
    const box = (x, y, z, w, h, d, k) => { const X = x + w / 2, Z = z + d / 2, U = y + h; x -= w / 2; z -= d / 2; quad([x, U, z], [x, U, Z], [X, U, Z], [X, U, z], [0, 1, 0], k); quad([x, y, z], [x, y, Z], [X, y, Z], [X, y, z], [0, -1, 0], k); quad([x, y, Z], [X, y, Z], [X, U, Z], [x, U, Z], [0, 0, 1], k); quad([X, y, z], [x, y, z], [x, U, z], [X, U, z], [0, 0, -1], k); quad([X, y, Z], [X, y, z], [X, U, z], [X, U, Z], [1, 0, 0], k); quad([x, y, z], [x, y, Z], [x, U, Z], [x, U, z], [-1, 0, 0], k); };
    const cyl = (x, y, z, r, h, k, r1 = r, N = 36) => { const t = (r - r1) / h; for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU, p = (q, rr, yy) => [x + Math.cos(q) * rr, yy, z + Math.sin(q) * rr], n = (q) => { const l = Math.hypot(1, t); return [Math.cos(q) / l, t / l, Math.sin(q) / l]; }; tri(p(a, r, y), p(b, r1, y + h), p(b, r, y), n(a), n(b), n(b), k); tri(p(a, r, y), p(a, r1, y + h), p(b, r1, y + h), n(a), n(a), n(b), k); tri([x, y + h, z], p(b, r1, y + h), p(a, r1, y + h), [0, 1, 0], [0, 1, 0], [0, 1, 0], k); tri([x, y, z], p(a, r, y), p(b, r, y), [0, -1, 0], [0, -1, 0], [0, -1, 0], k); } };
    const ball = (N, M, k) => { const p = (i, j) => { const a = i / N * TAU, b = j / M * Math.PI; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; }; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)], w = q.map((v) => v.map((e) => e / 2)); tri(w[0], w[2], w[1], q[0], q[2], q[1], k); tri(w[0], w[3], w[2], q[0], q[3], q[2], k); } };
    /* a flat outline pulled along z, or along x when side is true; soft rounds the edges' light */
    const pull = (P, a, b, k, side, soft) => { const m = (p, t) => side ? [t, p[1], p[0]] : [p[0], p[1], t], cx = P.reduce((s, p) => s + p[0], 0) / P.length, cy = P.reduce((s, p) => s + p[1], 0) / P.length, nn = P.map((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; const mx = (p[0] + q[0]) / 2 - cx, my = (p[1] + q[1]) / 2 - cy; if (!soft && soft !== 0) return n; if (n[0] * mx + n[1] * my < 0) n = [-n[0], -n[1]]; return n; }); const v = (n) => side ? [0, n[1], n[0]] : [n[0], n[1], 0]; for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, pr = nn[(i - 1 + P.length) % P.length], nx = nn[j], av = (s, t) => { const l = Math.hypot(s[0] + t[0], s[1] + t[1]) || 1; return [(s[0] + t[0]) / l, (s[1] + t[1]) / l]; }, n0 = soft ? v(av(pr, nn[i])) : v(nn[i]), n1 = soft ? v(av(nn[i], nx)) : v(nn[i]); tri(m(P[i], a), m(P[j], a), m(P[j], b), n0, n1, n1, k); tri(m(P[i], a), m(P[j], b), m(P[i], b), n0, n1, n0, k); if (i && j) { const c = side ? [1, 0, 0] : [0, 0, 1], d = c.map((q) => -q); tri(m(P[0], b), m(P[i], b), m(P[j], b), c, c, c, k); tri(m(P[0], a), m(P[i], a), m(P[j], a), d, d, d, k); } } };
    /* a wall with a round-topped opening */
    const arch = (x, y, z, w, h, d, r, spring, k) => { const N = 18; [[-1], [1]].forEach(([s]) => box(x + s * (r + (w / 2 - r) / 2), y, z, w / 2 - r, h, d, k)); for (let i = 0; i < N; i++) { const a = -r + 2 * r * i / N, b = -r + 2 * r * (i + 1) / N, ya = y + spring + Math.sqrt(Math.max(0, r * r - a * a)), yb = y + spring + Math.sqrt(Math.max(0, r * r - b * b)), T = y + h, f = z + d / 2, g = z - d / 2; quad([x + a, ya, f], [x + b, yb, f], [x + b, T, f], [x + a, T, f], [0, 0, 1], k); quad([x + a, ya, g], [x + b, yb, g], [x + b, T, g], [x + a, T, g], [0, 0, -1], k); quad([x + a, ya, f], [x + b, yb, f], [x + b, yb, g], [x + a, ya, g], [0, -1, 0], k); quad([x + a, T, f], [x + b, T, f], [x + b, T, g], [x + a, T, g], [0, 1, 0], k); } };
    const flat = (x, z, w, d, k, y = 0.012) => { w /= 2; d /= 2; quad([x - w, y, z - d], [x - w, y, z + d], [x + w, y, z + d], [x + w, y, z - d], [0, 1, 0], k); };
    const disc = (x, z, r, k, y = 0.012) => { for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, b = (i + 1) / 40 * TAU, n = [0, 1, 0]; tri([x, y, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], n, n, n, k); } };
    const rounded = (w, h, r, y0 = 0) => { const o = []; [[1, 1], [-1, 1]].forEach(([s], q) => { for (let i = 0; i <= 6; i++) { const a = (q ? Math.PI / 2 : 0) + i / 6 * Math.PI / 2; o.push([(w / 2 - r) * s + Math.cos(a) * r, y0 + h - r + Math.sin(a) * r]); } }); o.push([-w / 2, y0], [w / 2, y0]); return o; };

    const M = this.M = {}; const mesh = (name, fn) => { const a = V.length / 10; fn(); M[name] = [a, V.length / 10 - a]; };
    const wt = C(WHITE), ink = C(INK), navy = C('#28406b', GLASS);
    mesh('box', () => box(0, 0, 0, 1, 1, 1, wt));
    mesh('cyl', () => cyl(0, 0, 0, 0.5, 1, wt));
    mesh('ball', () => ball(24, 16, wt));
    mesh('leaf', () => ball(8, 6, wt));
    mesh('coach', () => { pull(rounded(0.44, 0.50, 0.12), -0.74, 0.74, wt, true, true); box(0, 0.22, 0, 1.36, 0.15, 0.448, navy); [-1, 1].forEach((s) => box(s * 0.742, 0.20, 0, 0.012, 0.19, 0.32, navy)); [-0.37, 0.37].forEach((x) => box(x, 0.03, 0, 0.16, 0.36, 0.452, C('#dfe4ee'))); });
    mesh('stripe', () => { box(0, 0.075, 0, 1.484, 0.06, 0.449, wt); box(0, 0.40, 0, 1.40, 0.03, 0.430, wt); });
    mesh('car', () => { box(0, 0.03, 0, 0.30, 0.07, 0.15, wt); box(-0.02, 0.10, 0, 0.16, 0.06, 0.13, navy); });
    mesh('lock', () => { pull(rounded(0.84, 0.66, 0.10), -0.13, 0.13, C(YELLOW, GLOW), false, true); box(0, 0.22, 0.135, 0.10, 0.22, 0.02, ink); const R = 0.25, r = 0.065, y0 = 0.80; const ring = (a) => Array.from({ length: 11 }, (_, k) => { const t = k / 10 * TAU, n = [Math.cos(a) * Math.cos(t), Math.sin(a) * Math.cos(t), Math.sin(t)]; return [[Math.cos(a) * R + n[0] * r, y0 + Math.sin(a) * R + n[1] * r, n[2] * r], n]; }); for (let i = 0; i < 18; i++) { const a = ring(i / 18 * Math.PI), b = ring((i + 1) / 18 * Math.PI); for (let k = 0; k < 10; k++) { tri(a[k][0], b[k][0], b[k + 1][0], a[k][1], b[k][1], b[k + 1][1], ink); tri(a[k][0], b[k + 1][0], a[k + 1][0], a[k][1], b[k + 1][1], a[k + 1][1], ink); } } [-R, R].forEach((x) => cyl(x, 0.6, 0, r, 0.22, ink, r, 12)); });
    mesh('plane', () => { const N = 14; for (let i = 0; i < N; i++) for (let j = 0; j < 12; j++) { const q = (u, a) => { const t = -1 + 2 * u, r = 0.21 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), t > 0 ? 3.2 : 2.2)), 0.6); return [[t * 1.15, r * Math.cos(a) + (t < 0 ? -t * 0.09 : 0), r * Math.sin(a)], [t * 0.2, Math.cos(a), Math.sin(a)]]; }; const a = q(i / N, j / 12 * TAU), b = q((i + 1) / N, j / 12 * TAU), c = q((i + 1) / N, (j + 1) / 12 * TAU), d = q(i / N, (j + 1) / 12 * TAU); tri(a[0], b[0], c[0], a[1], b[1], c[1], wt); tri(a[0], c[0], d[0], a[1], c[1], d[1], wt); } const wing = (x, z, w, y, c, back) => [-1, 1].forEach((s) => { const a = [x + c / 2, y, 0], b = [x - c / 2, y, 0], e = [x - back - c * 0.18, y + 0.05, s * z], g = [x - back + w, y + 0.05, s * z]; quad(a, b, e, g, [0, 1, 0], C(BLUE)); quad(a, b, e, g, [0, 1, 0], C(BLUE)); }); wing(0.12, 1.15, 0.05, -0.03, 0.52, 0.55); wing(-0.92, 0.46, 0.04, 0.10, 0.28, 0.24); pull([[-0.78, 0.12], [-1.12, 0.62], [-1.24, 0.62], [-1.10, 0.10]], -0.02, 0.02, C(BLUE), false); });

    /* ---- the city: open ground around the lines and the little scenes, houses everywhere else ---- */
    const near = (x, z) => { let m = 99; for (const P of this.paths) for (let i = 0; i < P.length; i += 3) { const d = Math.abs(P[i][0] - x) > m ? m : Math.hypot(P[i][0] - x, P[i][1] - z); if (d < m) m = d; } return m; };
    const GATE = [-12.4, -5.2], MINAR = [-3.4, -5.6], clear = [...STOPS.filter((s) => s.set).map((s) => [s.set[0], s.set[1], 3.7]), ...Object.values(PLACES).map((q) => [q[0], q[1], 3.7]), [...GATE, 2.6], [...MINAR, 1.5], [18.6, -1, 3.4]];
    const open = (x, z) => clear.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2]), focus = (x, z) => Math.min(...STOPS.filter((s) => s.D < 20).map((s) => Math.hypot(s.look[0] - x, s.look[1] - z)));
    const river = (z) => 36.5 + Math.sin(z * 0.20) * 1.9 - z * 0.06, water = C('#7fbde8', PAINT), road = C(WHITE, PAINT), lawn = C('#8fcf97', PAINT);
    const S = {}; const add = (name, x, y, z, sx, sy, sz, k, yaw = 0) => (S[name] = S[name] || []).push(x, y, z, sx, sy, sz, yaw, 0, k[0], k[1], k[2], k[3]);
    const X0 = -83.75, Z0 = -27, G = 1.75, NX = 78, NZ = 42, gx = (i) => X0 + i * G, gz = (j) => Z0 + j * G;
    this.roads = [];
    mesh('ground', () => {
      for (let i = 2; i < NX; i += 5) { flat(gx(i) + G / 2, 6, 0.62, 78, road); if (gx(i) < 33 && gx(i) > -40) this.roads.push([gx(i) + G / 2, 1]); }
      for (let j = 3; j < NZ; j += 5) { flat(-20, gz(j) + G / 2, 130, 0.62, road, 0.013); this.roads.push([gz(j) + G / 2, 0]); }
      clear.slice(0, -1).forEach((q) => disc(q[0], q[1], q[2] - 0.1, C('#f7efe9', PAINT), 0.016));
      disc(GATE[0], GATE[1], 2.5, lawn, 0.018); const tn = STOPS.find((s) => s.id === 'tennis').set; disc(tn[0], tn[1], 3.6, lawn, 0.018); const hs = PLACES.home; disc(hs[0], hs[1], 2.9, lawn, 0.018);
      for (let z = -40; z < 50; z += 0.6) { const a = river(z), b = river(z + 0.6); quad([a - 2.1, 0.022, z], [b - 2.1, 0.022, z + 0.6], [b + 2.1, 0.022, z + 0.6], [a + 2.1, 0.022, z], [0, 1, 0], water); }
    });
    const walls = ['#ffffff', '#fff3ec', '#fde9df', '#f4eef8', '#ffe7d2'].map((h) => C(h, WINDOWS)), leaf = [C('#3f9a5b'), C('#57b06d'), C('#2f8a55')];
    const tree = (x, z, r) => { const k = leaf[Math.floor(rnd() * 3)]; add('leaf', x, r * 0.95, z, r * 2, r * 2.1, r * 2, k); };
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const a = rnd(), b = rnd(), c = rnd(), e = rnd(), g = rnd(), x = gx(i) + 0.3 + a * 0.4, z = gz(j) + 0.3 + b * 0.4, cx = x + 0.55, cz = z + 0.55, d = near(cx, cz);
      if (i % 5 === 2 || j % 5 === 3 || d < 1.65 || open(cx, cz) || Math.abs(river(cz) - cx) < 2.9) continue;
      if (c < 0.17) { for (let k = 0; k < 4; k++) tree(x + rnd() * 1.1, z + rnd() * 1.1, 0.22 + rnd() * 0.17); continue; }
      const fo = focus(cx, cz), rim = cx > 39 || cz < -21 || cx < -58, cap = Math.min(fo < 5.5 ? 0.85 : fo < 9 ? 1.5 : 6, d < 3 ? 1.15 : 6, cz > 11 ? 1.0 : 6), h = Math.min(cap, 0.4 + e * e * 1.7 + (rim ? 0.8 + g * 3.6 : g > 0.9 ? 1.8 : 0)), w = 0.85 + g * 0.45, q = 0.85 + a * 0.45, k = walls[Math.floor(b * 5)];
      add('box', x + w / 2, 0, z + q / 2, w, h, q, k); if (h > 1.5) add('box', x + w * 0.45, h, z + q * 0.45, w * 0.5, 0.2, q * 0.5, C(WHITE)); else if (e > 0.5) add('box', x + w * 0.7, h, z + q * 0.3, 0.16, 0.12, 0.16, C('#28282f'));
    }

    /* ---- tracks, stations and landmarks, in one piece ---- */
    mesh('fixed', () => {
      const HW = 0.60, HT = 0.13, N = 16;
      this.paths.forEach((P, n) => {
        const k = C(LINES[n].c, GLOW); for (let i = 7; i < P.length - 3; i += 13) { box(P[i][0], 0, P[i][1], 0.24, Y - 0.1, 0.24, C('#efe3dc')); }
        const ring = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; return Array.from({ length: N }, (_, q) => { const t = (q + 0.5) / N * TAU, cx = Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), 0.35), cy = Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), 0.5), nn = [s[0] * Math.cos(t) ** 3, Math.sin(t), s[1] * Math.cos(t) ** 3], nl = Math.hypot(...nn); return [[p[0] + s[0] * cx * HW, Y - Math.max(0, n - 2) * 0.03 + cy * HT, p[1] + s[1] * cx * HW], nn.map((v) => v / nl)]; }); });
        for (let i = 0; i < ring.length - 1; i++) for (let q = 0; q < N; q++) { const a = ring[i][q], b = ring[i + 1][q], c = ring[i + 1][(q + 1) % N], d = ring[i][(q + 1) % N]; tri(a[0], b[0], c[0], a[1], b[1], c[1], k); tri(a[0], c[0], d[0], a[1], c[1], d[1], k); }
      });
      // a station: platforms either side, and a round roof that is also the dot on the map
      const top = Y + HT; this.roof = top + 1.02;
      const station = (x, z, yaw, r) => { F = { x, z, c: Math.cos(yaw), s: Math.sin(yaw) }; [-1, 1].forEach((s) => { box(0, Y - 0.12, s * 0.86, r * 2.6, 0.34, 0.44, wt); box(0, 0, s * 0.86, 0.3, Y, 0.3, C('#efe3dc')); [-0.62, 0.62].forEach((q) => box(q * r, top, s * 0.80, 0.09, 1.02, 0.09, ink)); }); cyl(0, this.roof, 0, r, 0.20, ink, r, 48); cyl(0, this.roof + 0.20, 0, r * 0.72, 0.05, C(WHITE, GLOW), r * 0.72, 48); F = null; };
      const done = {}; STOPS.forEach((s) => { const k = s.at.join(); if (done[k] || !s.set) return; done[k] = 1; const a = this.route[Math.max(0, s.s - 3)], b = this.route[Math.min(this.route.length - 1, s.s + 3)]; station(s.at[0], s.at[1], Math.atan2(-(b[1] - a[1]), b[0] - a[0]), s.id === 'isb' ? 1.55 : 1.2); });
      HALTS.forEach(([x, z]) => { let b = 0, m = 1e9; this.route.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < m) { m = d; b = i; } }); const u = this.route[Math.max(0, b - 3)], v = this.route[b + 3], yaw = Math.atan2(-(v[1] - u[1]), v[0] - u[0]); F = { x, z, c: Math.cos(yaw), s: Math.sin(yaw) }; [-1, 1].forEach((k) => { box(0, Y - 0.12, k * 0.86, 2.9, 0.34, 0.44, wt); box(0, 0, k * 0.86, 0.3, Y, 0.3, C('#efe3dc')); }); F = null; });
      // the last stop has a glass roof
      { const x = 18.4, z = -1, R = 1.75; for (let i = 0; i < 9; i++) { const X = x - 3.0 + i * 0.75; for (let q = 0; q < 16; q++) { const a = q / 16 * Math.PI, b = (q + 1) / 16 * Math.PI, p = (t, r, u) => [u, top - 0.15 + Math.sin(t) * r, z + Math.cos(t) * r], n = (t) => [0, Math.sin(t), Math.cos(t)]; [[R, 1], [R - 0.13, -1]].forEach(([r, s]) => { const na = n(a).map((v) => v * s), nb = n(b).map((v) => v * s); tri(p(a, r, X - 0.07), p(b, r, X - 0.07), p(b, r, X + 0.07), na, nb, nb, C(WHITE, GLOW)); tri(p(a, r, X - 0.07), p(b, r, X + 0.07), p(a, r, X + 0.07), na, nb, na, C(WHITE, GLOW)); }); [X - 0.07, X + 0.07].forEach((u) => quad(p(a, R, u), p(b, R, u), p(b, R - 0.13, u), p(a, R - 0.13, u), [u > X ? 1 : -1, 0, 0], C(WHITE, GLOW))); } } [0.14, 0.5, 0.86].forEach((q) => { const t = q * Math.PI; box(x, top - 0.18 + Math.sin(t) * R, z + Math.cos(t) * R, 6.2, 0.07, 0.07, C(WHITE, GLOW)); }); [-1, 1].forEach((s) => { box(x, Y - 0.12, z + s * 1.15, 6.8, 0.34, 0.9, wt); [-2.6, 0, 2.6].forEach((q) => box(x + q, 0, z + s * 1.25, 0.34, Y, 0.34, C('#efe3dc'))); }); }
      // India Gate
      { const [x, z] = GATE, s = C('#eac79b'), s2 = C('#dcb07e'); box(x, 0, z, 3.0, 0.14, 1.9, s2); arch(x, 0.14, z, 2.3, 2.1, 1.0, 0.52, 1.0, s); box(x, 2.24, z, 2.5, 0.12, 1.16, s2); box(x, 2.36, z, 1.9, 0.30, 0.86, s); box(x, 2.66, z, 1.4, 0.16, 0.66, s2); box(x, 2.82, z, 0.9, 0.12, 0.5, s); }
      // Qutub Minar
      { const [x, z] = MINAR, s = C('#d4825c'), t = C('#e9ae86'); let y = 0; cyl(x, 0, z, 0.86, 0.16, t, 0.86); y = 0.16; [[1.75, 0.62, 0.50], [1.15, 0.47, 0.39], [0.9, 0.36, 0.30], [0.72, 0.28, 0.23], [0.55, 0.21, 0.17]].forEach(([h, a, b]) => { cyl(x, y, z, a, h, s, b); y += h; cyl(x, y, z, b * 1.45, 0.09, t, b * 1.45); y += 0.09; }); cyl(x, y, z, 0.13, 0.2, t, 0.02); }
      /* ---- the little scenes: the parts that stay still ---- */
      const set = {}; STOPS.forEach((s) => { if (s.set) set[s.id] = this.frame(s.set); }); for (const k in PLACES) set[k] = this.frame(PLACES[k]); this.set = set;
      const inSet = (id, fn) => { F = set[id]; fn(); F = null; };
      inSet('telekom', () => { [-1.6, 1.6].forEach((x) => box(x, 0, -0.1, 0.16, 1.2, 0.16, ink)); box(0, 0.95, 0, 5.0, 2.7, 0.18, ink); box(0, 1.08, 0.08, 4.74, 2.44, 0.06, C(WHITE, GLOW)); box(0, 1.36, 0.12, 4.1, 0.05, 0.04, ink); });
      inSet('infosys', () => { box(0, 0.42, 0, 7.4, 0.26, 1.05, ink); [-3.2, -1.1, 1.1, 3.2].forEach((x) => box(x, 0, 0, 0.2, 0.42, 0.8, C('#8f8aa3'))); [-1, 1].forEach((s) => box(-0.7, 0, s * 0.72, 0.5, 2.0, 0.2, C(BLUE))); box(-0.7, 1.72, 0, 0.5, 0.34, 1.64, C(BLUE)); const b = C('#d23f31'); box(2.0, 0, 2.62, 2.0, 0.55, 0.1, b); box(2.0, 0, 1.46, 2.0, 0.55, 0.1, b); box(1.0, 0, 2.04, 0.1, 0.55, 1.2, b); box(3.0, 0, 2.04, 0.1, 0.55, 1.2, b); [[1.35, 0.05, 1.8, 0.3], [2.0, 0.05, 2.25, 0.9], [2.6, 0.05, 1.85, 0.2], [1.75, 0.42, 1.95, 0.6]].forEach(([x, y, z, a]) => { const h = 0.27, c = Math.cos(a) * h, q = Math.sin(a) * h, P = [[x + c - q, z + q + c], [x - c - q, z - q + c], [x - c + q, z - q - c], [x + c + q, z + q - c]], k = C('#e5452f', GLOW), n = [[-q, c], [-c, -q], [q, -c], [c, q]]; P.forEach((u, i) => { const v = P[(i + 1) % 4]; quad([u[0], y, u[1]], [v[0], y, v[1]], [v[0], y + 2 * h, v[1]], [u[0], y + 2 * h, u[1]], [n[i][0] / h, 0, n[i][1] / h], k); }); quad(...P.map((u) => [u[0], y + 2 * h, u[1]]), [0, 1, 0], k); }); });
      inSet('businessnext', () => { box(-1.35, 0, 0, 2.2, 0.12, 2.2, wt); box(1.65, 0, 0, 2.2, 0.12, 2.2, wt); });
      inSet('voices', () => { box(0, 0, 0, 8.4, 0.10, 0.9, wt); });
      inSet('papers', () => { box(0, 0, 0, 6.0, 0.5, 2.9, wt); box(0.95, 0.5, 0.25, 3.0, 0.12, 1.9, C('#c9cede')); box(0.95, 0.62, 0.35, 2.7, 0.02, 1.1, C('#8f97b0')); for (let i = 0; i < 9; i++) box(-1.9 + hash(i) * 0.08, 0.5 + i * 0.07, 0.2 + hash(i + 40) * 0.08, 1.15, 0.06, 1.5, C(i % 2 ? '#ffffff' : '#ece4f0')); });
      inSet('films', () => { [-2.2, 2.2].forEach((x) => box(x, 0, 0, 0.18, 0.9, 0.18, ink)); box(0, 0.8, 0, 6.0, 2.7, 0.18, ink); box(0, 0.94, 0.08, 5.74, 2.42, 0.05, C('#f4ecfb', GLOW)); for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 0.62, z = 1.7 + r * 0.72; box(x, 0, z, 0.44, 0.22, 0.4, C(PINK)); box(x, 0.2, z + 0.18, 0.44, 0.34, 0.09, C(PINK)); } });
      inSet('tennis', () => { const g = C('#3f9d63'), w = C(WHITE); box(0, 0, 0, 6.2, 0.06, 3.5, g); box(0, 0.06, 0, 5.0, 0.01, 2.3, C('#4fb375')); [[0, 1.15, 5.04, 0.05], [0, -1.15, 5.04, 0.05], [0, 0.86, 5.04, 0.04], [0, -0.86, 5.04, 0.04], [2.5, 0, 0.05, 2.34], [-2.5, 0, 0.05, 2.34], [1.35, 0, 0.04, 1.72], [-1.35, 0, 0.04, 1.72], [0, 0, 2.7, 0.04]].forEach(([x, z, a, b]) => box(x, 0.066, z, a, 0.012, b, w)); box(0, 0.07, 0, 0.03, 0.42, 2.7, w); [-1, 1].forEach((s) => box(0, 0, s * 1.4, 0.07, 0.56, 0.07, ink)); });
      inSet('discounts', () => { box(0, 0, -1.75, 5.4, 1.9, 1.4, C('#fff3ec')); box(-1.7, 0, -1.04, 0.7, 1.25, 0.04, ink); box(0.7, 0.45, -1.04, 2.9, 0.85, 0.04, C('#bfe0f5', GLASS)); for (let i = 0; i < 12; i++) { const x = -2.475 + i * 0.45, k = C(i % 2 ? '#ffffff' : PINK); quad([x - 0.225, 1.72, -1.05], [x + 0.225, 1.72, -1.05], [x + 0.225, 1.40, -0.40], [x - 0.225, 1.40, -0.40], [0, 0.9, 0.44], k); quad([x - 0.225, 1.40, -0.40], [x + 0.225, 1.40, -0.40], [x + 0.225, 1.26, -0.40], [x - 0.225, 1.26, -0.40], [0, 0, 1], k); } [-1.95, 0, 1.95].forEach((x) => box(x, 0, 0.75, 1.15, 0.08, 1.15, wt)); box(3.05, 0, 0.9, 0.08, 1.5, 0.08, ink); box(3.05, 1.3, 0.92, 0.95, 0.7, 0.07, C(YELLOW, GLOW)); box(3.05, 1.72, 0.97, 0.62, 0.08, 0.02, ink); box(3.05, 1.52, 0.97, 0.42, 0.08, 0.02, ink); });
      inSet('flights', () => { box(0, 0, 0.5, 6.0, 0.05, 1.2, C('#4a4560')); for (let i = 0; i < 7; i++) box(-2.25 + i * 0.75, 0.05, 0.5, 0.4, 0.01, 0.07, wt); cyl(2.1, 0, -1.6, 0.26, 1.7, wt, 0.2); cyl(2.1, 1.7, -1.6, 0.36, 0.42, C('#28406b', GLASS), 0.5); cyl(2.1, 2.12, -1.6, 0.56, 0.10, wt, 0.5); box(-1.2, 0, -1.8, 3.6, 0.75, 1.0, C(WHITE, WINDOWS)); box(-1.2, 0.75, -1.8, 3.9, 0.10, 1.3, C(YELLOW)); });
      inSet('home', () => { box(0, 0, 0, 2.5, 1.35, 1.9, wt); pull([[-1.5, 1.32], [1.5, 1.32], [0, 2.35]], -1.12, 1.12, C('#e2574c'), false); box(-0.55, 0, 0.955, 0.5, 0.92, 0.03, C(BLUE)); box(0.55, 0.5, 0.955, 0.75, 0.5, 0.03, C('#bfe0f5', GLASS)); box(-0.55, 0, 1.6, 0.6, 0.04, 1.3, C('#efe3dc')); box(0.75, 1.7, -0.3, 0.26, 0.75, 0.26, C('#efe3dc')); });
      inSet('isb', () => { [0, 1, 2].forEach((i) => box(0, i * 0.12, 0, 5.8 - i * 0.24, 0.12, 2.9 - i * 0.24, C('#f3e7df'))); box(0, 0.36, -0.35, 4.8, 1.5, 1.5, C(WHITE, WINDOWS)); for (let i = 0; i < 7; i++) cyl(-2.1 + i * 0.7, 0.36, 0.72, 0.12, 1.5, wt, 0.10, 18); box(0, 1.86, 0.0, 5.1, 0.18, 2.0, wt); pull([[-1.5, 2.04], [1.5, 2.04], [0, 2.62]], 0.55, 0.98, C(PINK), false); });
    });
    for (const [id, x, z, r] of [['home', -2.0, 0.6, 0.42], ['home', 2.0, 0.9, 0.36], ['home', 1.9, -1.1, 0.46]]) { const f = this.set[id]; tree(f.c * x + f.s * z + f.x, -f.s * x + f.c * z + f.z, r); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.4; tree(GATE[0] + Math.cos(a) * 2.2, GATE[1] + Math.sin(a) * 1.9, 0.26); }

    /* labels that belong to a scene */
    const note = (id, x, y, z, text, cls, hook = 0.5) => { const f = this.set[id]; this.notes.push({ stop: STOPS.findIndex((s) => s.id === id), x: f.c * x + f.s * z + f.x, y, z: -f.s * x + f.c * z + f.z, text, cls, hook }); };
    note('telekom', 0, 3.95, 0, 'Which advert is working?'); note('infosys', 2.0, 1.3, 2.4, 'Mistakes', 'red');
    note('businessnext', -1.35, 5.15, 0, 'Before: 20 hours'); note('businessnext', 1.65, 0.75, 0, 'Now: 1 hour', 'hot'); note('voices', 0.8, 3.7, 0, 'A person checks this part', 'hot');
    note('papers', 0.95, 3.35, 0, 'Stays on your computer'); note('discounts', -1.95, 2.35, 0.75, 'Normal price', '', 0.78); note('discounts', 0, 3.02, 0.75, '34% more'); note('discounts', 1.95, 3.50, 0.75, 'With a sign: 57% more', 'hot', 0.2); note('isb', 0, 4.75, 0, '95.6 out of 100', 'hot');

    const g = (d, u) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, u); return b; };
    this.vb = g(new Float32Array(V), gl.STATIC_DRAW); add('fixed', 0, 0, 0, 1, 1, 1, [1, 1, 1, 0]); add('ground', 0, 0, 0, 1, 1, 1, [1, 1, 1, 0]);
    const order = Object.keys(S), all = []; this.still = order.map((k) => { const a = all.length / 12; for (const v of S[k]) all.push(v); return [k, a, S[k].length / 12]; }); this.sb = g(new Float32Array(all), gl.STATIC_DRAW);
    this.db = g(new Float32Array(4), gl.DYNAMIC_DRAW); this.dyn = new Float32Array(12 * 900);
    this.vao = [this.sb, this.db].map((b) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); }); [3, 4, 5, 6].forEach((l) => { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); }); return [v, b]; });
    this.C = C; this.size = V.length / 10;
  }
  frame([x, z, yaw]) { return { x, z, yaw, c: Math.cos(yaw), s: Math.sin(yaw) }; }

  /* ---- everything that moves, written fresh for each picture ---- */
  moving(p, T, still) {
    const C = this.C, D = this.lists || (this.lists = {}); for (const k in D) D[k].length = 0; let F = null;
    const put = (name, x, y, z, sx, sy, sz, k, yaw = 0, tilt = 0) => { if (F) { const a = F.c * x + F.s * z + F.x; z = -F.s * x + F.c * z + F.z; x = a; yaw += F.yaw; } (D[name] || (D[name] = [])).push(x, y, z, sx, sy, sz, yaw, tilt, k[0], k[1], k[2], k[3]); };
    const wt = C(WHITE), ink = C(INK), on = (id, fn) => { F = this.set[id]; fn(); F = null; };
    const spot = (P, s) => { s = clamp(s, 0, P.length - 1.001); const i = Math.floor(s), t = s - i, a = P[i], b = P[i + 1], q = P[Math.max(0, i - 3)], r = P[Math.min(P.length - 1, i + 4)], l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (r[0] - q[0]) / l, (r[1] - q[1]) / l]; };
    const top = Y + 0.13, train = (P, head, n, side, k) => { for (let q = 0; q < n; q++) { const s = head - q * 7.7; if (s < 1 || s > P.length - 2) continue; const [x, z, dx, dz] = spot(P, s), yaw = Math.atan2(-dz, dx); put('coach', x - dz * side, top, z + dx * side, 1, 1, 1, wt, yaw); put('stripe', x - dz * side, top, z + dx * side, 1, 1, 1, k, yaw); } };
    // your train, moved by scrolling, and the rest of the traffic on the other track
    const you = this.at(p); this.you = you; train(this.route, you.s + 11.5, 4, 0.28, C(YELLOW, GLOW));
    this.paths.forEach((P, n) => { const L = P.length + 90, back = [...[0, 1]].slice(0, P.length > 90 ? 2 : 1); back.forEach((q) => { const s = (T * 11 + n * 53 + q * L / 2) % L; train(P, P.length + 25 - s, 4, -0.28, C(LINES[n].c, GLOW)); }); });
    // cars on the roads
    this.roads.forEach(([v, up], i) => { for (let q = 0; q < 3; q++) { const dir = q % 2 ? 1 : -1, sp = 0.8 + hash(i * 7 + q) * 0.8, L = up ? 50 : 68, u = ((T * sp + hash(i * 3 + q * 5) * L) % L - L / 2) * dir, k = C(['#ffffff', '#ffc93c', '#5b7fd1', '#e5695e'][(i + q) % 4]); up ? put('car', v + dir * 0.14, 0, u, 1, 1, 1, k, Math.PI / 2 * -dir) : put('car', u - 2, 0, v + dir * 0.14, 1, 1, 1, k, dir > 0 ? 0 : Math.PI); } });
    on('telekom', () => [[-1.35, 1.75, YELLOW], [0, 1.20, BLUE], [1.35, 0.55, BLUE]].forEach(([x, h, k], i) => put('box', x, 1.40, 0.14, 0.95, h * (1 + 0.10 * Math.sin(T * (1.1 + i * 0.5) + i * 2)), 0.20, C(k, GLOW))));
    on('infosys', () => { for (let i = 0; i < 10; i++) { const w = i * 0.76 + T * 0.62, u = w % 7.6 - 3.8, id = Math.floor(w / 7.6) * 10 + i * 3, bad = hash(id) < 0.34, e = bad ? clamp((u + 0.1) / 1.5) : 0, s = Math.min(1, (3.8 - Math.abs(u)) * 4) * (e > 0.96 ? 1 - (e - 0.96) * 25 : 1); if (s <= 0.01) continue; put('box', u, 0.68 + Math.sin(e * Math.PI) * 0.75 - e * 0.45, e * 2.04, 0.56 * s, 0.56 * s, 0.56 * s, C(bad && u > -0.7 ? '#e5452f' : '#fff3ec', bad && u > -0.7 ? GLOW : PLAIN), e * 1.2); } });
    on('businessnext', () => { const c = still ? 9 : T % 12, n = c > 11 ? 20 * (1 - ease(c - 11)) : clamp(c / 7) * 20; for (let i = 0; i < 20; i++) { const q = clamp(n - i); if (q <= 0) continue; const e = 1 - (1 - q) ** 3; put('box', -1.35, 0.12 + i * 0.245 + (c < 8 ? (1 - e) * 1.3 : 0), 0, 1.75 * e, 0.20, 1.75 * e, C(BLUE)); } put('box', 1.65, 0.12, 0, 1.75, 0.20, 1.75, C(YELLOW, GLOW)); });
    on('voices', () => { const c = still ? 5 : T % 10, share = c > 9 ? 8 + 48 * ease(c - 9) : 56 - 48 * ease((c - 1.2) / 2.2), N = 100; for (let i = 0; i < N; i++) { const u = i / N, a = Math.pow(Math.abs(Math.sin(u * 13 + Math.sin(u * 5) * 1.4)), 0.8), h = 0.16 + (0.2 + 0.8 * a) * (0.55 + 0.45 * Math.sin(u * 7.1 + 0.6) ** 2) * 2.7 * Math.min(1, u * 8 + 0.15, (1 - u) * 8 + 0.15) * (0.90 + 0.10 * Math.sin(T * 5 + i * 0.7)), hot = Math.abs(i + 0.5 - 60) * 2 < share + 1e-6 || (share > 80 && i < 0); put('box', (i - 49.5) * 0.08, 1.72 - h / 2, 0, 0.055, h, 0.34, C(hot ? YELLOW : PINK, GLOW)); } });
    on('papers', () => { put('box', 0.95, 0.60, -0.68, 3.0, 1.95, 0.10, C('#c9cede'), 0, -0.20); put('box', 0.95, 0.72, -0.625, 2.76, 1.70, 0.03, C('#3d2a63', GLOW), 0, -0.20); put('lock', 0.95, 1.05, -0.42, 1.0, 1.0, 1.0, wt, 0, -0.20); const c = still ? 0 : T % 2.8, e = ease(c / 1.7); if (c < 1.9) put('box', mix(-1.9, 0.95, e), 1.18 + Math.sin(e * Math.PI) * 1.25 - e * 0.5, mix(0.2, 0.15, e), 1.15 * (1 - e * 0.5), 0.05, 1.5 * (1 - e * 0.6), wt, 0, Math.sin(e * Math.PI) * 0.35); });
    on('films', () => { const n = 6, k = ['#0a5bd3', '#ffb800', '#e2574c', '#3f9a5b', '#c2188a', '#28406b']; for (let i = 0; i < n; i++) { const w = still ? i : (T * 0.45 + i), st = Math.floor(w), u = (st + ease((w - st) * 1.6) + 0) % n - 2.5 + (still ? -0.5 : 0), x = u * 1.05, edge = clamp((2.75 - Math.abs(x)) * 3), s = (0.72 + 0.42 * Math.exp(-x * x * 2.6)) * edge; if (s > 0.02) { put('box', x, 2.15 - 0.72 * s, 0.22 + (s > 0.8 ? 0.12 : 0), 0.92 * s, 1.44 * s, 0.09, C(k[i], GLOW)); } } });
    on('tennis', () => { const hit = 1.15, w = T / hit, n = Math.floor(w), t = w - n, dir = n % 2 ? -1 : 1, z0 = (hash(n) - 0.5) * 1.5, z1 = (hash(n + 1) - 0.5) * 1.5, x = dir * mix(-2.45, 2.45, t), z = mix(z0, z1, t), b = 0.72, y = t < b ? 0.42 + 1.05 * Math.sin(Math.PI * (t / b) * 0.94 + 0.06) - 0.40 * t / b : 0.08 + 0.55 * Math.sin(Math.PI * 0.5 * (t - b) / (1 - b)); put('ball', x, Math.max(0.17, y), z, 0.26, 0.26, 0.26, C(YELLOW, GLOW)); [[-2.75, n % 2 ? z1 : z0, n % 2 ? t : 1 - t, PINK], [2.75, n % 2 ? z0 : z1, n % 2 ? 1 - t : t, BLUE]].forEach(([px, pz, q, k]) => { const zz = pz * ease(q * 1.2); put('cyl', px, 0.06, zz, 0.34, 0.62, 0.34, C(k)); put('ball', px, 0.86, zz, 0.34, 0.34, 0.34, C('#c98f6b')); }); });
    on('discounts', () => [[-1.95, 100, 0], [0, 134, 0], [1.95, 157, 1]].forEach(([x, v, sign]) => { for (let i = 0; i < v / 10; i++) { const part = Math.min(1, v / 10 - i); put('box', x, 0.08 + i * 0.205, 0.75, 0.86, 0.17 * part, 0.86, C(i < 10 ? BLUE : YELLOW, i < 10 ? PLAIN : GLOW)); } }));
    on('flights', () => { const a = T * 0.55 + 0.4, r = 2.5; put('plane', Math.cos(a) * r, 2.75 + Math.sin(a * 2) * 0.25, Math.sin(a) * r * 0.85 - 0.2, 1.05, 1.05, 1.05, wt, Math.atan2(-Math.cos(a) * 0.85, -Math.sin(a)), -0.34); });
    on('isb', () => { const y = 3.35 + 0.08 * Math.sin(T * 1.4), a = T * 0.35; put('cyl', 0, y, 0.2, 1.05, 0.42, 1.05, C(PINK, GLOW)); put('box', 0, y + 0.42, 0.2, 1.75, 0.10, 1.75, C('#e23fae', GLOW), a); put('ball', 0, y + 0.54, 0.2, 0.16, 0.12, 0.16, C(YELLOW, GLOW)); const q = 0.86, x = Math.cos(a) * q + Math.sin(a) * q, z = -Math.sin(a) * q + Math.cos(a) * q; put('box', x, y - 0.12, 0.2 + z, 0.05, 0.60, 0.05, C(YELLOW, GLOW)); put('ball', x, y - 0.16, 0.2 + z, 0.15, 0.24, 0.15, C(YELLOW, GLOW)); });
    return D;
  }

  /* where the train and the camera are at p, a number that counts stops */
  at(p) {
    const i = clamp(Math.floor(p), 0, STOPS.length - 2), f = clamp(p - i), a = STOPS[i], b = STOPS[i + 1], e = ease(f), s = mix(a.s, b.s, e), R = this.route, n = clamp(Math.floor(s), 0, R.length - 2), t = s - n, x = mix(R[n][0], R[n + 1][0], t), z = mix(R[n][1], R[n + 1][1], t);
    const ox = mix(a.look[0] - a.at[0], b.look[0] - b.at[0], e), oz = mix(a.look[1] - a.at[1], b.look[1] - b.at[1], e), run = Math.sin(Math.PI * e), far = Math.max(a.D, b.D) > 24, leg = clamp((b.s - a.s - 90) / 160);
    return { s, x: x + ox, z: z + oz, y: mix(a.y || 1.2, b.y || 1.2, e), yaw: mix(a.yaw, b.yaw, e), pitch: mix(a.pitch, b.pitch, e) + (far ? 0 : run * mix(-0.05, 0.10, leg)), D: mix(a.D, b.D, e) + (far ? 0 : run * mix(-1.8, 9, leg)) };
  }
  light(p) { let i = 0; while (i < SKY.length - 2 && p >= SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], t = clamp((p - a[0]) / (b[0] - a[0])), v = (k) => a[k].map((q, j) => mix(q, b[k][j], t)); return { B: v(1), A: v(2), G: v(3), Q: v(4), N: mix(a[5], b[5], t) }; }

  resize(w, h, dpr) { this.W = w; this.H = h; const d = Math.min(2, dpr) * this.res; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); if (this.gl) this.gl.viewport(0, 0, this.cv.width, this.cv.height); }
  view(cam, o) {
    const asp = this.W / this.H, D = cam.D * clamp((cam.D > 24 ? 1.9 : 1.22) / asp, 1, cam.D > 24 ? 1.5 : 1.7), c = Math.cos(cam.pitch), yaw = cam.yaw + (o.turn || 0), E = [cam.x + Math.sin(yaw) * c * D, cam.y + Math.sin(cam.pitch) * D, cam.z + Math.cos(yaw) * c * D];
    const f = [cam.x - E[0], cam.y - E[1], cam.z - E[2]], l = Math.hypot(...f); f.forEach((v, i) => { f[i] = v / l; }); const r = [-f[2], 0, f[0]], rl = Math.hypot(r[0], r[2]); r[0] /= rl; r[2] /= rl; const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], dot = (a) => -(a[0] * E[0] + a[1] * E[1] + a[2] * E[2]);
    const V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, dot(r), dot(u), -dot(f), 1], k = 1 / Math.tan(0.30), n = 1, Z = 260;
    const P = [k / asp, 0, 0, 0, 0, k, 0, 0, -(o.shiftX || 0), -(o.shiftY || 0), (Z + n) / (n - Z), -1, 0, 0, 2 * Z * n / (n - Z), 0], out = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) out[j * 4 + i] = P[i] * V[j * 4] + P[4 + i] * V[j * 4 + 1] + P[8 + i] * V[j * 4 + 2] + P[12 + i] * V[j * 4 + 3];
    this.E = E; this.dist = D; return out;
  }
  draw(p, T, o) {
    const gl = this.gl; if (!gl || !this.W) return; const U = this.U, cam = this.cam = o.cam || this.at(p), V = this.VP = this.view(cam, o), K = this.light(p); this.sky = K;
    const D = this.moving(p, T, o.still), runs = []; let n = 0; for (const k in D) { const a = D[k]; if (!a.length) continue; if (n + a.length > this.dyn.length) { const big = new Float32Array((n + a.length) * 2); big.set(this.dyn); this.dyn = big; } this.dyn.set(a, n); runs.push([k, n / 12, a.length / 12]); n += a.length; }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.db); gl.bufferData(gl.ARRAY_BUFFER, this.dyn.subarray(0, n), gl.DYNAMIC_DRAW);
    gl.clearColor(...K.B, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.uniformMatrix4fv(U.V, false, V); gl.uniform3f(U.E, ...this.E); gl.uniform3f(U.B, ...K.B); gl.uniform3f(U.A, ...K.A); gl.uniform3f(U.G, ...K.G); gl.uniform3f(U.Q, ...K.Q); gl.uniform1f(U.N, K.N); gl.uniform1f(U.K, Math.max(26, this.dist * 0.92));
    const go = (shadow) => [[0, this.still], [1, runs]].forEach(([w, list]) => { gl.bindVertexArray(this.vao[w][0]); gl.bindBuffer(gl.ARRAY_BUFFER, this.vao[w][1]); list.forEach(([k, a, c]) => { if (shadow && k === 'ground') return; const b = a * 48; gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 48, b); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 48, b + 12); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, 48, b + 24); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 48, b + 32); gl.drawArraysInstanced(gl.TRIANGLES, this.M[k][0], this.M[k][1], c); }); });
    gl.uniform1f(U.S, 0); go(false);
    gl.enable(gl.BLEND); gl.enable(gl.STENCIL_TEST); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.uniform1f(U.S, 1); go(true);
    gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true);
  }
  project(x, y, z) { const V = this.VP, q = [0, 1, 3].map((r) => V[r] * x + V[4 + r] * y + V[8 + r] * z + V[12 + r]); return [(q[0] / q[2] * 0.5 + 0.5) * this.W, (0.5 - q[1] / q[2] * 0.5) * this.H, q[2]]; }
};
})();
