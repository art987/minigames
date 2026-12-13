/* Glyphbooth 风格实时字符/抖动特效包（架构参考 github.com/mrsarac/glyphbooth，MIT）
 * 纯数据 + 纯函数：shader 源码、字形图集（JetBrains Mono 预渲染 + 256 项亮度 LUT）、
 * 调色板、cell 尺寸映射、节拍检测。不持有 GL 状态；GL 三 pass 编排在 cam-beauty.js。
 * 管线：source pass（mipmap 取 cell 均色）→ effect pass（ASCII/抖动/网点/盲文/像素）→ post pass（色差/扫描线/颗粒/暗角/闪白） */
(function () {
  'use strict';
  if (window.CamGlyph) return; // 防脚本重复执行

  /* ---------- 公共 GLSL：哈希、Bayer/IGN 抖动阈值、亮度、Sobel 方向边 ---------- */
  var COMMON = `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// 经典 8x8 有序抖动矩阵，由 x/y 的比特位交错构成，返回 (0..63 + 0.5) / 64
float bayer8(ivec2 p) {
  int x = p.x & 7;
  int y = p.y & 7;
  int xr = x ^ y;
  int v = ((xr & 1) << 5) | ((y & 1) << 4) | ((xr & 2) << 2) | ((y & 2) << 1) | ((xr & 4) >> 1) | ((y & 4) >> 2);
  return (float(v) + 0.5) / 64.0;
}
// Interleaved gradient noise：近似蓝噪声的廉价阈值图案
float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}
// ASCII 方向边：3x3 cell 邻域 Sobel，返回方向桶 0..3（|、\\、-、/）或 -1。
// 只在强梯度处出字符（稀疏描边不糊满），且只落在本身有墨量的 cell 上。
const float EDGE_THRESHOLD = 1.4;
const float EDGE_MIN_TONE = 0.12;
int edgeBin(float tl, float tc, float tr, float ml, float t, float mr, float bl, float bc, float br) {
  float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
  float gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);
  if (t < EDGE_MIN_TONE || length(vec2(gx, gy)) < EDGE_THRESHOLD) return -1;
  return int(mod(floor(atan(gy, gx) / 0.7853982 + 0.5), 4.0));
}
`;

  /* ---------- Pass2 特效：每个模式都按 cell 读源图（mipmap textureLod 一次取均色） ---------- */
  var EFFECT = `
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uSrc;
uniform sampler2D uAtlas;
uniform sampler2D uLut;
uniform vec2 uRes;
uniform vec2 uSrcRes;
// 0 ascii 1 dither 2 halftone 3 braille 4 pixel
uniform int uMode;
uniform vec2 uCell;
uniform vec2 uGlyphPx;
uniform vec2 uAtlasGrid;
uniform int uEdgeBase;
uniform int uEdges;
uniform vec3 uRamp[8];
uniform int uRampN;
// 0 调色板 1 源图本色
uniform int uColor;
uniform float uInvert;
// 0 bayer 1 noise
uniform int uDither;
uniform float uSpread;
vec3 cellSample(vec2 centerPx, float sizePx) {
  float lod = log2(max(sizePx * uSrcRes.x / uRes.x, 1.0));
  return textureLod(uSrc, centerPx / uRes, lod).rgb;
}
float tone(vec3 c) {
  float t = clamp(luma(c), 0.0, 1.0);
  return uInvert > 0.5 ? 1.0 - t : t;
}
vec3 rampAt(float t) {
  float x = clamp(t, 0.0, 1.0) * float(uRampN - 1);
  int i = int(floor(x));
  int j = min(i + 1, uRampN - 1);
  return mix(uRamp[i], uRamp[j], fract(x));
}
vec3 rampStep(int i) {
  return uRamp[clamp(i, 0, uRampN - 1)];
}
vec3 inkColor(float t, vec3 src) {
  if (uColor == 1) {
    float m = max(max(src.r, src.g), src.b);
    return clamp(src / max(m, 0.08), 0.0, 1.0);
  }
  // 字符/网点只盖住 cell 的一部分，墨色从 ramp 后半段取才够黑够清楚
  return rampAt(mix(0.5, 1.0, t));
}
float threshold(vec2 cell) {
  float th = uDither == 0 ? bayer8(ivec2(cell)) : ign(cell);
  return 0.5 + (th - 0.5) * uSpread;
}
vec3 ascii(vec2 frag) {
  vec2 id = floor(frag / uCell);
  vec2 center = (id + 0.5) * uCell;
  vec3 src = cellSample(center, uCell.y);
  float t = tone(src);
  int glyph = int(texelFetch(uLut, ivec2(int(t * 255.0 + 0.5), 0), 0).r * 255.0 + 0.5);
  if (uEdges == 1) {
    vec2 dx = vec2(uCell.x, 0.0);
    vec2 dy = vec2(0.0, uCell.y);
    float tl = tone(cellSample(center - dx + dy, uCell.y));
    float tc = tone(cellSample(center + dy, uCell.y));
    float tr = tone(cellSample(center + dx + dy, uCell.y));
    float ml = tone(cellSample(center - dx, uCell.y));
    float mr = tone(cellSample(center + dx, uCell.y));
    float bl = tone(cellSample(center - dx - dy, uCell.y));
    float bc = tone(cellSample(center - dy, uCell.y));
    float br = tone(cellSample(center + dx - dy, uCell.y));
    int bin = edgeBin(tl, tc, tr, ml, t, mr, bl, bc, br);
    if (bin >= 0) glyph = uEdgeBase + bin;
  }
  vec2 local = clamp(fract(frag / uCell), 0.02, 0.98);
  vec2 slot = vec2(mod(float(glyph), uAtlasGrid.x), floor(float(glyph) / uAtlasGrid.x));
  vec2 atlasUv = (slot + vec2(local.x, 1.0 - local.y)) / uAtlasGrid;
  float lod = log2(max(uGlyphPx.y / uCell.y, 1.0));
  float coverage = textureLod(uAtlas, atlasUv, lod).r;
  return mix(uRamp[0], inkColor(t, src), coverage);
}
vec3 dither(vec2 frag) {
  float px = uCell.x;
  vec2 id = floor(frag / px);
  vec3 src = cellSample((id + 0.5) * px, px);
  float th = threshold(id);
  if (uColor == 1) {
    float levels = 3.0;
    return floor(clamp(src, 0.0, 1.0) * (levels - 1.0) + th) / (levels - 1.0);
  }
  float x = tone(src) * float(uRampN - 1);
  int index = int(floor(x)) + (fract(x) > th ? 1 : 0);
  return rampStep(index);
}
vec3 halftone(vec2 frag) {
  float s = uCell.x;
  float c = cos(0.7853982);
  float sn = sin(0.7853982);
  mat2 rot = mat2(c, sn, -sn, c);
  vec2 p = rot * frag;
  vec2 id = floor(p / s);
  vec2 center = (id + 0.5) * s;
  vec3 src = cellSample(transpose(rot) * center, s);
  float t = tone(src);
  float radius = sqrt(t) * s * 0.72;
  float coverage = 1.0 - smoothstep(radius - 0.8, radius + 0.8, length(p - center));
  return mix(uRamp[0], inkColor(t, src), coverage);
}
vec3 braille(vec2 frag) {
  float s = uCell.x;
  vec2 cell = vec2(s, s * 2.0);
  vec2 sub = vec2(s * 0.5);
  vec2 origin = floor(frag / cell) * cell;
  vec2 subIndex = min(floor((frag - origin) / sub), vec2(1.0, 3.0));
  // 点往 cell 中段收一点，让相邻盲文字符读起来是分开的
  vec2 center = origin + cell * 0.1 + (subIndex + 0.5) * sub * 0.8;
  vec3 src = cellSample(origin + (subIndex + 0.5) * sub, sub.x);
  float t = tone(src);
  vec2 globalSub = floor(origin / sub) + subIndex;
  float on = t > threshold(globalSub) ? 1.0 : 0.0;
  float radius = sub.x * 0.3;
  float dotMask = 1.0 - smoothstep(radius - 0.7, radius + 0.7, length(frag - center));
  float coverage = dotMask * mix(0.07, 1.0, on);
  return mix(uRamp[0], inkColor(max(t, 0.6), src), coverage);
}
vec3 pixel(vec2 frag) {
  float s = uCell.x;
  vec2 id = floor(frag / s);
  vec3 src = cellSample((id + 0.5) * s, s);
  float t = tone(src);
  vec3 col = uColor == 1 ? src : rampAt(t);
  if (s >= 6.0) {
    vec2 local = frag - id * s;
    float gap = step(local.x, 1.0) + step(local.y, 1.0);
    col = mix(col, uRamp[0], clamp(gap, 0.0, 1.0) * 0.7);
  }
  return col;
}
void main() {
  vec2 frag = gl_FragCoord.xy;
  vec3 col;
  if (uMode == 0) col = ascii(frag);
  else if (uMode == 1) col = dither(frag);
  else if (uMode == 2) col = halftone(frag);
  else if (uMode == 3) col = braille(frag);
  else col = pixel(frag);
  outColor = vec4(col, 1.0);
}
`;

  /* ---------- Pass3 后处理：色差、节拍切片故障、扫描线、暗角、颗粒、闪白 ---------- */
  var POST = `
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uTime;
uniform float uScan;
uniform float uGrain;
uniform float uGlitch;
uniform float uBeat;
uniform float uFlash;
void main() {
  vec2 uv = vUV;
  // 节拍触发的横向切片错位（24fps 步进，像数字信号毛刺）
  float frame = floor(uTime * 24.0);
  float slice = step(1.0 - uBeat * uGlitch * 0.12, hash12(vec2(floor(uv.y * 36.0), frame)));
  uv.x += slice * (hash12(vec2(frame, 3.0)) - 0.5) * 0.06;
  // RGB 色差：故障越强 / 节拍越猛，通道错开越大
  float split = uGlitch * (0.6 + uBeat * 5.0) / uRes.x;
  vec3 col = vec3(
    texture(uImage, uv + vec2(split, 0.0)).r,
    texture(uImage, uv).g,
    texture(uImage, uv - vec2(split, 0.0)).b
  );
  float line = 0.5 + 0.5 * cos(gl_FragCoord.y * 2.0943951);
  col *= 1.0 - uScan * 0.4 * line;
  vec2 q = vUV - 0.5;
  col *= 1.0 - dot(q, q) * 0.45;
  col += (hash12(gl_FragCoord.xy + fract(uTime * 7.13) * 500.0) - 0.5) * uGrain * 0.14;
  col += vec3(uFlash);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  /* ---------- 字形图集：字符按墨量排序预渲染成一张网格纹理，LUT 把 0..255 亮度映射到最接近的字符 ---------- */
  var GLYPH_W = 48, GLYPH_H = 80, ATLAS_COLUMNS = 16, GLYPH_WEIGHT = 800;
  var CHARSET = " .'`^\",:;Il!i><~+_-?][}{1)(|tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$░▒▓█";
  var EDGE_GLYPHS = ['|', '\\', '-', '/'];
  var FONT = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
  var SHADES = { '░': 1, '▒': 2, '▓': 3, '█': 4 };

  /* JetBrains Mono 懒加载：成功后重建图集；失败用系统等宽字体兜底 */
  var fontState = { tried: false, ready: false };
  function loadFont() {
    if (fontState.tried) return;
    fontState.tried = true;
    var urls = [
      'https://registry.npmmirror.com/@fontsource/jetbrains-mono/latest/files/files/jetbrains-mono-latin-800-normal.woff2',
      'https://cdn.jsdelivr.net/npm/@fontsource/jetbrains-mono@5/files/jetbrains-mono-latin-800-normal.woff2'
    ];
    (function tryAt(i) {
      if (i >= urls.length || typeof FontFace === 'undefined') return;
      var f = new FontFace('JBGlyphMono', 'url(' + urls[i] + ')', { weight: '800' });
      f.load().then(function (ff) {
        document.fonts.add(ff);
        fontState.ready = true; // cam-beauty 每帧调 ensureAtlas，字体重建自动生效
      }).catch(function () { tryAt(i + 1); });
    })(0);
  }

  function drawShade(ctx, level, x, y) {
    if (level >= 4) { ctx.fillRect(x, y, GLYPH_W, GLYPH_H); return; }
    for (var py = 0; py < GLYPH_H; py += 8) {
      for (var px = 0; px < GLYPH_W; px += 8) {
        var cx = (px / 8) % 2, cy = (py / 8) % 2;
        var on = level === 1 ? cx === 0 && cy === 0 : level === 2 ? cx === cy : !(cx === 1 && cy === 1);
        if (on) ctx.fillRect(x + px, y + py, 8, 8);
      }
    }
  }
  function drawGlyph(ctx, ch, x, y) {
    ctx.fillStyle = '#fff';
    if (SHADES[ch]) { drawShade(ctx, SHADES[ch], x, y); return; }
    // 粗笔画从 48x80 缩到 cell 时还认得出，常规字重会缩成发丝线
    ctx.font = GLYPH_WEIGHT + ' ' + Math.round(GLYPH_H * 0.7) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, x + GLYPH_W / 2, y + GLYPH_H / 2 + GLYPH_H * 0.04);
  }

  var atlasCache = null, atlasRev = 0;
  function ensureAtlas() {
    var fr = fontState.ready;
    if (atlasCache && atlasCache.fontReady === fr) return atlasCache;
    var chars = Array.prototype.slice.call(CHARSET);
    var measure = document.createElement('canvas');
    measure.width = GLYPH_W; measure.height = GLYPH_H;
    var mctx = measure.getContext('2d', { willReadFrequently: true });
    var coverage = chars.map(function (ch) {
      mctx.clearRect(0, 0, GLYPH_W, GLYPH_H);
      drawGlyph(mctx, ch, 0, 0);
      var data = mctx.getImageData(0, 0, GLYPH_W, GLYPH_H).data;
      var sum = 0;
      for (var i = 3; i < data.length; i += 4) sum += data[i];
      return sum / (255 * GLYPH_W * GLYPH_H);
    });
    // 按墨量排序、去重、剔除画不出东西的字符（空格除外）
    var seen = {}, items = [];
    chars.forEach(function (ch, i) {
      if (seen[ch]) return;
      seen[ch] = 1;
      if (ch !== ' ' && coverage[i] <= 0) return;
      items.push({ ch: ch, cov: coverage[i] });
    });
    items.sort(function (a, b) { return a.cov - b.cov; });
    var sorted = items.map(function (o) { return o.ch; });
    var sortedCov = items.map(function (o) { return o.cov; });
    var glyphs = sorted.concat(EDGE_GLYPHS);
    var edgeBase = sorted.length;
    // 256 项 LUT：每个亮度取墨量归一化后最接近的字符下标
    var lut = new Uint8Array(256);
    if (sortedCov.length) {
      var min = sortedCov[0], max = sortedCov[sortedCov.length - 1], span = max - min || 1;
      var norm = sortedCov.map(function (c) { return (c - min) / span; });
      for (var t = 0; t < 256; t++) {
        var target = t / 255, best = 0, bd = Infinity;
        norm.forEach(function (v, idx) {
          var d = Math.abs(v - target);
          if (d < bd) { bd = d; best = idx; }
        });
        lut[t] = best;
      }
    }
    var canvas = document.createElement('canvas');
    canvas.width = GLYPH_W * ATLAS_COLUMNS;
    canvas.height = GLYPH_H * Math.ceil(glyphs.length / ATLAS_COLUMNS);
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    glyphs.forEach(function (ch, i) {
      drawGlyph(ctx, ch, (i % ATLAS_COLUMNS) * GLYPH_W, Math.floor(i / ATLAS_COLUMNS) * GLYPH_H);
    });
    atlasRev++;
    atlasCache = { canvas: canvas, glyphs: glyphs, edgeBase: edgeBase, lut: lut, fontReady: fr, rev: atlasRev };
    return atlasCache;
  }

  /* ---------- 调色板（从空到全墨；light=浅底，墨量取反） ---------- */
  function hexToRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  var palettes = [
    { id: 'src', name: '源色', src: true },
    { id: 'phosphor', name: '磷光', colors: ['#020c06', '#0a3a1a', '#16802f', '#4cff7a', '#d4ffe0'] },
    { id: 'amber', name: '琥珀', colors: ['#0d0700', '#3d1f00', '#a65c00', '#ffaa1d', '#ffe9bd'] },
    { id: 'onebit', name: '1-bit', colors: ['#000000', '#ffffff'] },
    { id: 'gameboy', name: 'GB', colors: ['#0f380f', '#306230', '#8bac0f', '#c4d97a'] },
    { id: 'blueprint', name: '蓝图', colors: ['#0a2552', '#22549e', '#8fbaf5', '#f4f9ff'] },
    { id: 'magma', name: '岩浆', colors: ['#000004', '#3b0f70', '#8c2981', '#de4968', '#fe9f6d', '#fcfdbf'] },
    { id: 'paper', name: '纸墨', colors: ['#f1eadb', '#b9b1a0', '#5c5750', '#151413'], light: true }
  ];

  /* ---------- cell 尺寸映射（size 0..1 → 像素），与 Glyphbooth 一致 ---------- */
  function cellSize(mode, size) {
    var s = Math.max(0, Math.min(1, size));
    switch (mode) {
      case 0: return Math.round(6 + s * 26);   // ascii
      case 1: return Math.max(1, Math.round(1 + s * 7)); // dither
      case 2: return Math.round(4 + s * 28);   // halftone
      case 3: return Math.round(4 + s * 14);   // braille
      default: return Math.round(3 + s * 37);  // pixel
    }
  }

  /* ---------- 节拍检测：优先麦克风低频能量 onset，失败退化为 0.6s 节拍器 ---------- */
  var beat = {
    ctx: null, analyser: null, data: null, stream: null,
    avg: 0.08, env: 0, failed: false,
    ensureAudio: function () {
      if (beat.ctx || beat.failed) return;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { beat.failed = true; return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { st.getTracks().forEach(function (t) { t.stop(); }); beat.failed = true; return; }
        var ctx = new AC();
        var analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(st).connect(analyser);
        beat.ctx = ctx; beat.analyser = analyser;
        beat.data = new Uint8Array(analyser.frequencyBinCount);
        beat.stream = st;
      }).catch(function () { beat.failed = true; });
    },
    /* dt 秒；返回 0..1 的节拍包络（快速起音、指数衰减） */
    update: function (dt, nowMs) {
      if (beat.analyser) {
        beat.analyser.getByteFrequencyData(beat.data);
        var s = 0;
        for (var i = 1; i <= 6; i++) s += beat.data[i]; // 低频段≈鼓点
        var e = s / (6 * 255);
        beat.avg = beat.avg * 0.97 + e * 0.03;
        if (e > beat.avg * 1.35 + 0.015) beat.env = 1;
      } else {
        var ph = (nowMs / 1000) % 0.6;
        if (ph < 0.1) beat.env = 1;
      }
      beat.env *= Math.exp(-dt * 7);
      return beat.env;
    }
  };

  window.CamGlyph = {
    common: COMMON,
    effect: EFFECT,
    post: POST,
    palettes: palettes,
    hexToRgb: hexToRgb,
    cellSize: cellSize,
    ensureAtlas: ensureAtlas,
    loadFont: loadFont,
    beat: beat
  };
})();
