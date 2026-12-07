// Gradient waves: a soft, slowly rolling landscape seen in perspective, fading into the page
// colour at the horizon (Welcome, About Rhrome). Our own WebGL drawing of the look popularised
// by React Bits' "Gradient Waves" background; none of its code is used.
//
// The colours follow the theme: the accent colour shades the waves, and light or dark mode
// picks a white or a deep night sky. They update by themselves when the theme changes. The
// drawing pauses off screen and in hidden tabs; with reduced motion it shows one still frame.
'use strict';

const WAVES_VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

// A ray from a camera above the waves meets a height field made of a few slow, crossing sine
// swells; the hit point is lit softly and fogged towards the sky colour with distance.
const WAVES_FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uSky;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uHigh;
uniform vec3 uHue2;
uniform float uLight;

float swell(vec2 p, float t) {
  float h = 0.0;
  h += 0.62 * sin(p.x * 0.31 + t * 0.20 + 1.6 * sin(p.y * 0.19 - t * 0.09));
  h += 0.38 * sin(p.y * 0.47 - t * 0.16 + 1.3 * sin(p.x * 0.27 + t * 0.06));
  h += 0.16 * sin((p.x + p.y) * 0.79 + t * 0.24);
  h += 0.06 * sin((p.x * 1.3 - p.y * 1.0) + t * 0.31);
  return h * 1.05;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 ro = vec3(0.0, 2.35, -2.0);
  vec3 rd = normalize(vec3(uv.x, uv.y - 0.32, 1.2));
  float t = 0.0;
  float hit = 0.0;
  vec3 p = ro;
  for (int i = 0; i < 90; i++) {
    p = ro + rd * t;
    float d = p.y - swell(p.xz, uTime);
    if (d < 0.004) { hit = 1.0; break; }
    t += max(0.03, d * 0.45);
    if (t > 38.0) break;
  }
  // A ray that ran out of steps while still close skimmed the surface: it hit, not the sky.
  if (hit < 0.5 && t < 37.0) { hit = 1.0; p = ro + rd * t; }
  float up = clamp(uv.y + 0.22, 0.0, 1.0);
  vec3 col = mix(mix(uSky, uDeep, 0.22 * (1.0 - uLight)), uSky, up);
  if (hit > 0.5) {
    vec2 e = vec2(0.04, 0.0);
    float hx = swell(p.xz + e.xy, uTime) - swell(p.xz - e.xy, uTime);
    float hz = swell(p.xz + e.yx, uTime) - swell(p.xz - e.yx, uTime);
    vec3 n = normalize(vec3(-hx, 2.0 * e.x, -hz));
    // Real diffuse light from the side and far behind: ridges catch it, the backs of the
    // folds fall into shade, over a small ambient floor.
    vec3 L = normalize(vec3(0.7, 0.45, 0.55));
    float dif = clamp(dot(n, L), 0.0, 1.0);
    float rim = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
    float hgt = smoothstep(-0.9, 0.9, swell(p.xz, uTime));
    // The second hue drifts across the field and with height, so the ramp is never one tone.
    float drift = smoothstep(-0.6, 0.9, sin(p.x * 0.17 + p.z * 0.09 + uTime * 0.05) + hgt * 0.5);
    vec3 lit = mix(uMid, uHue2, drift * 0.8);
    vec3 base = mix(uDeep, lit, 0.2 + 0.8 * smoothstep(0.0, 0.7, dif));
    base = mix(base, uHigh, pow(dif, 2.2) * 0.85 + rim * 0.3 + hgt * 0.12);
    float fog = 1.0 - exp(-t * 0.07);
    col = mix(base, uSky, smoothstep(0.08, 0.95, fog));
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

function wavesHexOrRgb(s) {
  const m = /rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(s || '');
  if (m) return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255];
  const x = /^#?([0-9a-f]{6})$/i.exec((s || '').trim());
  if (x) return [0, 2, 4].map((i) => parseInt(x[1].slice(i, i + 2), 16) / 255);
  return [0.48, 0.35, 0.96];
}
const wavesMix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// The same colour turned `deg` degrees round the colour wheel (a neighbouring hue), kept lively.
function wavesShift([r, g, b], deg) {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  let hue = 0;
  const d = mx - mn;
  if (d > 1e-6) {
    if (mx === r) hue = ((g - b) / d) % 6;
    else if (mx === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
  }
  hue = (((hue * 60 + deg) % 360) + 360) % 360;
  const l = (mx + mn) / 2;
  const sat = Math.min(1, Math.max(0.5, d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))));
  const light = Math.min(0.7, Math.max(0.42, l));
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  const [r1, g1, b1] = hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  return [r1 + m, g1 + m, b1 + m];
}

// The palette of the waves from the page's accent colour and light/dark mode: the accent for
// the body, a hue pushed towards pink for the drift, pale highlights, a deep shade.
function wavesColors() {
  const root = document.documentElement;
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;width:0;height:0;color:var(--accent)';
  (document.body || root).append(probe);
  const accent = wavesHexOrRgb(getComputedStyle(probe).color);
  probe.remove();
  // The drift hue: the accent turned towards its neighbour on the wheel (violet gains pink,
  // teal gains blue), so every accent gets a ramp instead of one flat tone.
  const pink = wavesShift(accent, 38);
  const light = root.dataset.theme === 'light';
  if (light) {
    const white = [1, 1, 1];
    return {
      light: 1,
      sky: white,
      deep: wavesMix(white, accent, 0.5),
      mid: wavesMix(white, accent, 0.3),
      high: wavesMix(white, accent, 0.07),
      hue2: wavesMix(white, pink, 0.4),
    };
  }
  const night = [0.05, 0.04, 0.075];
  return {
    light: 0,
    sky: wavesMix(night, accent, 0.06),
    deep: wavesMix(accent, [0.02, 0.01, 0.06], 0.78),
    mid: wavesMix(accent, [0.05, 0.03, 0.1], 0.2),
    high: wavesMix(accent, [1, 0.88, 1], 0.55),
    hue2: wavesMix(pink, [0.05, 0.02, 0.1], 0.1),
  };
}

// A canvas drawing the waves. `opts.scale`: rendering resolution (lower is softer and lighter
// on the GPU). Returns the canvas; it draws while it is on screen.
function wavesCanvas(opts = {}) {
  let scale = opts.scale || 0.45;
  const canvas = h('canvas', { class: 'waves', 'aria-hidden': 'true' });
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) {
    canvas.classList.add('waves-fallback');
    return canvas;
  }
  // Without hardware acceleration WebGL runs on the CPU (Windows' software renderer): draw
  // smaller and at a lower rate there, it is only a background.
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  const soft = /basic render|swiftshader|llvmpipe|software/i.test(renderer);
  if (soft) scale = Math.min(scale, 0.26);
  const frameGap = soft ? 55 : 0;
  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, WAVES_VERTEX));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, WAVES_FRAGMENT));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    canvas.classList.add('waves-fallback');
    return canvas;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const u = (n) => gl.getUniformLocation(prog, n);
  const uRes = u('uRes');
  const uTime = u('uTime');
  const uSky = u('uSky');
  const uDeep = u('uDeep');
  const uMid = u('uMid');
  const uHigh = u('uHigh');
  const uHue2 = u('uHue2');
  const uLight = u('uLight');

  let colors = null;
  const recolor = () => {
    colors = wavesColors();
    draw();
  };
  // A quiet start: the waves begin mid-swell, so even a still frame has shape.
  let time = 37;
  let last = 0;
  let raf = 0;
  let onScreen = true;
  const still = () => document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wanted = () => !still() && !document.hidden && onScreen && canvas.isConnected;

  function draw() {
    if (!colors || !canvas.width) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, time);
    gl.uniform3fv(uSky, colors.sky);
    gl.uniform3fv(uDeep, colors.deep);
    gl.uniform3fv(uMid, colors.mid);
    gl.uniform3fv(uHigh, colors.high);
    gl.uniform3fv(uHue2, colors.hue2);
    gl.uniform1f(uLight, colors.light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    raf = 0;
    if (!wanted()) return;
    if (last && now - last < frameGap) {
      raf = requestAnimationFrame(frame);
      return;
    }
    if (last) time += Math.min(0.05, (now - last) / 1000);
    last = now;
    draw();
    raf = requestAnimationFrame(frame);
  }
  function update() {
    if (wanted() && !raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }
  function size() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * scale));
    const hh = Math.max(1, Math.round(r.height * scale));
    if (canvas.width !== w || canvas.height !== hh) {
      canvas.width = w;
      canvas.height = hh;
      draw();
    }
  }
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    update();
  }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  // The theme (accent, palette, light/dark) applies through attributes and inline styles on
  // the root element: redraw in the new colours whenever they change.
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme', 'data-palette', 'data-motion'] });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', update);
  requestAnimationFrame(() => {
    size();
    recolor();
    update();
  });
  canvas.recolor = recolor;
  return canvas;
}
