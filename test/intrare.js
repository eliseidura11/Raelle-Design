// ================================================================
// INTRAREA: holul verde, ușile duble și bucătăria din spatele lor
//
// E o scenă 3D desenată cu WebGL, fără nicio bibliotecă. Pentru fiecare pixel trimitem o rază din ochiul
// vizitatorului și vedem ce lovește: peretele, podeaua, tocul, un canat de ușă sau fotografia bucătăriei.
// Peretele, ușa și podeaua au fost modelate și luminate în Blender, apoi salvate ca texturi (img/intrare/).
//
// Măsuri în metri. x = stânga/dreapta, y = înălțime, z = spre vizitator (peretele e la z = 0, bucătăria la z < 0).
// Funcția pornește scena și întoarce un obiect cu draw(progres, cursorX, cursorY), sau null dacă nu există WebGL.
// ================================================================

const VERTEX = `#version 300 es
in vec2 p; out vec2 ndc; void main(){ ndc = p; gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 ndc; out vec4 color;
uniform sampler2D wallT, leafT, floorT, spillT, roomT;
uniform vec3 eye;        // poziția vizitatorului
uniform vec2 lens;       // cât vede, pe orizontală și pe verticală, la un metru distanță
uniform float shift;     // deplasarea verticală a imaginii, ca la obiectivele de arhitectură
uniform float angle;     // cât sunt deschise ușile, în radiani
uniform float light;     // aprinderea luminilor la încărcare, 0..1
uniform vec4 photo;      // fotografia bucătăriei, văzută de la un metru: centru x, y și jumătate de lățime, înălțime
uniform float px;        // mărimea unui pixel la un metru distanță

const float OW = .95, OH = 2.80, DEEP = .24, WALL = 5.2, CEIL = 4.2;
const vec3 WARM = vec3(1., .86, .66);

vec3 room(vec2 d, float lod){
  vec2 uv = (d - photo.xy) / photo.zw * .5 + .5;
  uv.y = 1. - uv.y;
  return lod < 0. ? texture(roomT, uv).rgb : textureLod(roomT, uv, lod).rgb;
}

// Sticla riflată: fiecare riflu e o lentilă îngustă care împinge imaginea din spate în lateral
vec3 glass(vec2 d, float s, float foot, float turn, float y){
  const float PITCH = .0185;
  float detail = 1. - smoothstep(.35, 1.1, foot / PITCH);
  vec3 sum = vec3(0.);
  float shine = 0.;
  for (int i = 0; i < 5; i++){
    float u = (s + (float(i) - 2.) * .2 * foot) / PITCH;
    float f = fract(u) * 2. - 1.;
    sum += room(d + vec2(f * .034 * turn, f * f * .004), 2.6);
    shine += smoothstep(.62, .98, abs(f)) * -.30 + smoothstep(.22, 0., abs(f + .42)) * .16;
  }
  vec3 soft = room(d, 5.2);
  vec3 c = mix(soft, sum / 5., .35 + .65 * detail);
  return c * (.90 + shine / 5. * detail) + vec3(.030, .034, .026);
}

// Un canat. Primește raza deja oglindită, deci calculăm mereu canatul din dreapta.
vec4 leaf(vec3 o, vec3 d, vec2 seen, out float t){
  vec2 h = vec2(OW, -DEEP), a = vec2(-cos(angle), -sin(angle));
  float det = d.x * a.y - d.z * a.x;
  vec2 q = h - o.xz;
  t = (q.x * a.y - q.y * a.x) / det;
  float s = (q.x * d.z - q.y * d.x) / det;   // distanța de la balama
  float y = o.y + t * d.y;
  float foot = abs(t) * px / max(.12, abs(det));
  float fy = abs(t) * px;
  float edge = smoothstep(-foot, foot, s) * smoothstep(-foot, foot, OW - s) * smoothstep(-fy, fy, y - .006) * smoothstep(-fy, fy, OH - y);
  if (t < .02) edge = 0.;
  vec4 c = texture(leafT, vec2(1. - s / OW, 1. - y / OH));
  c.rgb *= mix(vec3(1.), WARM * 1.55, sin(angle) * .75);
  // cât sunt ușile închise, bucătăria e în penumbră; se luminează când le deschizi
  c.rgb += (1. - c.a) * mix(.62, 1., smoothstep(.1, .8, sin(angle))) * glass(seen, s, foot, max(.15, abs(cos(angle))), y);
  c.a = 1.;
  return c * edge;
}

vec3 behind(vec3 o, vec3 d){
  vec3 c = room(d.xy, -1.);
  // parchetul continuă puțin dincolo de prag, sub canaturi
  float t0 = -o.y / min(d.y, -1e-4);
  vec3 g = o + d * t0;
  vec3 near = textureLod(floorT, vec2(g.x / (2. * WALL) + .5, .06 - (g.z + .24) * .16), 1.).rgb * (.8 + .9 * sin(angle));
  c = mix(c, near, step(d.y, -1e-4) * smoothstep(-1., -.30, g.z) * step(0., t0) * (1. - smoothstep(.5, 1.2, angle)));
  // colțurile camerei se sting ușor, ca să se simtă adâncimea dincolo de prag
  c *= mix(.62, 1., smoothstep(.0, .8, sin(angle)));
  float t1, t2;
  vec4 r = leaf(o, d, d.xy, t1);
  vec4 l = leaf(vec3(-o.x, o.yz), vec3(-d.x, d.yz), d.xy, t2);
  c = mix(c, r.rgb / max(r.a, .001), r.a);
  c = mix(c, l.rgb / max(l.a, .001), l.a);
  return c;
}

vec3 paint(vec2 at, float k){ return textureLod(wallT, at, 5.).rgb * k; }

void main(){
  vec3 o = eye, d = vec3(ndc.x * lens.x, ndc.y * lens.y + shift, -1.);
  vec3 c = behind(o, d);
  float open = sin(min(angle, 1.5708));

  if (o.z > -DEEP){
    // tocul ușii: fețele interioare, între perete și canaturi
    vec3 k = o + d * (o.z + DEEP);
    float w = (o.z + DEEP) * px;
    float side = smoothstep(-w, w, abs(k.x) - OW), top = smoothstep(-w, w, k.y - OH), low = smoothstep(-w, w, -k.y);
    float tx = (OW - abs(o.x) * sign(o.x * d.x)) / max(abs(d.x), 1e-4);
    float depth = clamp((tx - o.z) / DEEP, 0., 1.);
    vec3 jamb = paint(vec2(.57, .62), .62 + .25 * smoothstep(.75, 1., depth) - .3 * smoothstep(.0, .12, depth) * smoothstep(.2, .12, depth));
    jamb += WARM * paint(vec2(.57, .62), 1.) * open * depth * 1.5;
    c = mix(c, jamb, side);
    c = mix(c, paint(vec2(.57, .62), .42) * (1. + open * .8), top * (1. - side));
    vec3 sill = textureLod(floorT, vec2(.5, .97), 4.).rgb * (.7 + open * 1.1);
    c = mix(c, sill, low * (1. - side));
  }
  if (o.z > 0.){
    vec3 h = o + d * o.z;
    float ax = abs(h.x); ax = ax > WALL ? 2. * WALL - ax : ax;
    vec4 wall = texture(wallT, vec2(ax / WALL, 1. - clamp(h.y, 0., CEIL) / CEIL));
    c = wall.rgb + c * (1. - wall.a);
    float w = o.z * px;

    // podeaua: parchetul, dâra de lumină din bucătărie și reflexia peretelui
    float fl = smoothstep(w, -w, h.y);
    if (fl > 0.){
      float t = -o.y / min(d.y, -1e-4);
      vec3 g = o + d * t;
      vec2 fuv = vec2(g.x / (2. * WALL) + .5, (g.z + .3) / 6.3);
      vec2 gx = vec2(t * px / (2. * WALL), 0.), gy = vec2(0., t * t * px / o.y / 6.3);
      vec3 f = textureGrad(floorT, fuv, gx, gy).rgb;
      f += textureLod(spillT, fuv, 1.).rgb * f * mix(.8, 2.9, open);
      vec3 r = vec3(d.x, -d.y, -1.);
      vec3 hit = vec3(g.x, 0., g.z) + r * g.z;
      vec4 m = textureLod(wallT, vec2(min(abs(hit.x), WALL) / WALL, 1. - clamp(hit.y, 0., CEIL) / CEIL), 3.6);
      vec3 mirror = m.rgb + (1. - m.a) * room(vec2(r.x, r.y), 5.) * mix(.45, .95, open);
      float fres = mix(.05, .55, pow(1. - clamp(-d.y / length(d), 0., 1.), 4.));
      f = mix(f, mirror, fres * .55);
      c = mix(c, f, fl);
    }
    // tavanul, în aceeași culoare cu peretele
    float up = smoothstep(-w, w, h.y - CEIL);
    if (up > 0.){
      float t = (CEIL - o.y) / max(d.y, 1e-4);
      float z = o.z - t;
      c = mix(c, paint(vec2(.5, .06), mix(.95, .55, clamp(z / 4., 0., 1.))), up);
    }
  }
  c *= light;
  // o granulație fină, ca zonele întunecate să nu facă dungi
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  color = vec4(c + (n - .5) / 170., 1.);
}`;

const load = (src) => new Promise((ok, no) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = no;
  img.crossOrigin = 'anonymous'; // WebGL refuză imaginile venite de pe alt domeniu fără asta (ex. linkurile de previzualizare)
  img.src = src;
});

window.Intrare = async (canvas) => {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([type, source]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  });
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const u = (name) => gl.getUniformLocation(program, name);
  const at = Object.fromEntries(['eye', 'lens', 'shift', 'angle', 'light', 'photo', 'px'].map((n) => [n, u(n)]));

  // Pe ecrane mici ajung texturile mici
  const small = Math.min(innerWidth, innerHeight) * devicePixelRatio < 1300 ? '-s' : '';
  const dir = canvas.dataset.dir;
  const names = ['perete', 'usa', 'podea', 'lumina', 'bucatarie'];
  const images = await Promise.all(names.map((n) => load(`${dir}${n}${n === 'lumina' ? '' : small}.webp`)));
  const soft = gl.getExtension('EXT_texture_filter_anisotropic');
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  images.forEach((img, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    // fotografia bucătăriei se continuă în oglindă dincolo de margini: se vede doar prin sticlă, deformat
    const wrap = names[i] === 'bucatarie' ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (soft) gl.texParameterf(gl.TEXTURE_2D, soft.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.uniform1i(u(['wallT', 'leafT', 'floorT', 'spillT', 'roomT'][i]), i);
  });

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const span = (v, a, b) => clamp((v - a) / (b - a));
  const ease = (t) => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  const EYE = 1.5;     // înălțimea ochilor
  const FAR = 5.7;     // de unde pornești
  const END = -0.35;   // unde te oprești, puțin dincolo de prag
  const TALL = images[4].height / images[4].width;
  let quality = 1;
  let slow = 0;
  let before = 0;

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    // cel mult 2 pixeli de ecran pe punct și 5 milioane în total
    const k = Math.min(devicePixelRatio, 2, Math.sqrt(5e6 / (w * h))) * quality;
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();

  return {
    resize,
    /** p: cât ai mers, 0..1 · intro: aprinderea luminilor, 0..1 · mx, my: cursorul, -1..1 */
    draw(p, intro, mx, my) {
      const now = performance.now();
      if (now - before < 100) {
        slow = slow * 0.9 + (now - before) * 0.1;
        // dacă placa video nu ține pasul, desenăm la o rezoluție puțin mai mică
        if (slow > 30 && quality > 0.5) { quality *= 0.8; slow = 0; resize(); }
      }
      before = now;

      const ratio = canvas.width / canvas.height;
      const seen = Math.max(3.5, 2.3 / ratio);  // câți metri de perete încap pe înălțime la început
      const ly = seen / 2 / FAR;
      const lx = ly * ratio;
      const walk = ease(span(p, 0, 0.8));
      const z = mix(FAR, END, walk);
      const away = 1 - walk;
      const x = mx * 0.16 * away;
      const y = EYE - my * 0.07 * away;
      const shift = (ratio < 1 ? 0.03 : 0.006) * away;
      const angle = (ease(intro) * 7 + ease(span(p, 0.02, 0.5)) * 93) * (Math.PI / 180);

      // Fotografia bucătăriei e un perete îndepărtat, așezat astfel încât la final să umple exact ecranul.
      const last = 1.03 * Math.max(lx, ly / (0.8 * TALL));
      const dist = z - END + 1.9 / last;
      const free = z + 0.24 + 0.95 * Math.sin(angle);             // capătul liber al canatului
      const needX = Math.min(lx, free > 0.05 ? 1.09 / free : 9) * 1.03 + Math.abs(x) / dist;
      const upTo = Math.min(ly + shift, z > -0.2 ? (2.8 - y) / (z + 0.24) : 9) * 1.03;
      const downTo = Math.min(ly - shift, z > -0.2 ? y / (z + 0.24) : 9) * 1.03;
      const line = mix(0.56, 0.6, walk);                          // ce punct din fotografie stă la linia ochilor
      const half = Math.max(1.9 / dist, needX, upTo / (line * 2 * TALL), downTo / ((1 - line) * 2 * TALL));
      const high = half * TALL;

      gl.uniform3f(at.eye, x, y, z);
      gl.uniform2f(at.lens, lx, ly);
      gl.uniform1f(at.shift, shift);
      gl.uniform1f(at.angle, angle);
      gl.uniform1f(at.light, mix(0.0, 1, ease(intro)));
      gl.uniform4f(at.photo, -x / dist, (2 * line - 1) * high - (y - EYE) / dist, half, high);
      gl.uniform1f(at.px, (2 * ly) / canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
};
