/* 拍同款 · 实时瘦脸引擎（MediaPipe Face Landmarker + WebGL2 局部 warp）
 * 依赖：页面里的 <canvas id="camGL">；由 index.html 的拍照模式按需调用。
 * 生命周期：init() 只在用户第一次点「瘦脸」时调用（懒加载，带下载进度）；
 *   start/stop 跟随相机开关；人脸丢失时沿用上一帧把手，画面不跳变。 */
(function () {
  'use strict';
  if (window.CamBeauty) return; // 防脚本重复执行导致双份状态

  /* 模型源：本地目录优先（与页面同域部署），失败依次切七牛、npmmirror
     注意：base 不能带尾斜杠（拼出 // 会触发 301）；动态 import 相对路径必须以 ./ 开头 */
  var MP_SOURCES = [
    { label: '本地', bundle: './mp/vision_bundle.js', base: 'mp', model: 'mp' },
    { label: '七牛CDN', bundle: 'https://7ncdn.peacelove.top/poses/mp/vision_bundle.js', base: 'https://7ncdn.peacelove.top/poses/mp', model: 'https://7ncdn.peacelove.top/poses/mp' },
    { label: 'npmmirror', bundle: 'https://registry.npmmirror.com/@mediapipe/tasks-vision/0.10.14/files/vision_bundle.mjs', base: 'https://registry.npmmirror.com/@mediapipe/tasks-vision/0.10.14/files/wasm', model: 'https://7ncdn.peacelove.top/poses/mp' }
  ];

  var TRACK_IDX = [234, 454, 10, 152, 93, 172, 136, 323, 397, 365]; // 只平滑用到的关键点
  /* 每侧 3 个把手：颧骨下 93/323、下颌中 172/397、下颌低 136/365；rF=半径系数 dF=位移系数（按脸宽归一） */
  var SIDE_DEFS = [
    { idx: 93, rF: 0.46, dF: 0.090 }, { idx: 172, rF: 0.36, dF: 0.075 }, { idx: 136, rF: 0.27, dF: 0.058 },
    { idx: 323, rF: 0.46, dF: 0.090 }, { idx: 397, rF: 0.36, dF: 0.075 }, { idx: 365, rF: 0.27, dF: 0.058 }
  ];
  var MAX_HANDLES = 8;
  var DETECT_MS = 66; // 检测约 15 次/秒，渲染每帧走 GPU

  /* ---------- 艺术特效（Glyphbooth 风格三 pass：源 → 特效 → 后处理）
     shader 源码/字形图集/调色板/节拍检测都在 cam-glyph.js；0=无 1=ASCII 2=抖动 3=网点 4=盲文 5=像素 */
  var FX_NAMES = ['无', 'ASCII', '抖动', '网点', '盲文', '像素'];

  /* ---------- 滤镜预设（参数化 shader，不用 LUT/CSS）
     p = [曝光, 对比度, 饱和度, 色温, 色调, 褪色, 晕影, 高光, 阴影, 颗粒]（-1~1），bw = 黑白强度 */
  
  var FILTERS = [
    { name: '原图', p: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], bw: 0 },
    { name: '小清新', p: [0.93, 0.31, 0.3, -0.25, -0.14, -1, -0.19, 0.74, 0.09, 0], bw: 0.2 },
    { name: '奶油', p: [0.49, -0.04, 0.3, -0.04, -0.24, 0.34, -0.51, 0.12, 0.03, 0], bw: 0.18 },
    { name: '复古胶片', p: [0.07, 0.13, 0, 0.32, 0.14, -0.12, 0.3, 0.01, -0.22, 0.02], bw: 0 },
    { name: '文艺', p: [0.28, 0.06, -0.17, -0.61, 0.34, -0.34, -0.33, 0.07, -0.63, -0.1], bw: 0.11 },
    { name: '黑白艺术', p: [0.79, 0.72, -1, -1, -0.29, -0.01, 0.31, -0.07, -0.1, 0.07], bw: 0.6 },
    { name: '电影感', p: [0.15, 0.19, -0.42, -0.88, -0.02, 0.08, 0.06, 0.07, -0.21, -0.02], bw: 0.18 }
  ];


  /* ---------- One Euro Filter（关键点平滑，抑制轮廓抖动） ---------- */
  function LowPass() { this.init = false; this.y = 0; }
  LowPass.prototype.filter = function (x, alpha) {
    if (!this.init) { this.init = true; this.y = x; return x; }
    this.y = alpha * x + (1 - alpha) * this.y;
    return this.y;
  };
  function OneEuro(minCutoff, beta, dCutoff) {
    this.minCutoff = minCutoff || 1.2; this.beta = beta || 0.012; this.dCutoff = dCutoff || 1.0;
    this.x = new LowPass(); this.dx = new LowPass(); this.prev = 0; this.init = false;
  }
  OneEuro.prototype.alpha = function (cutoff, te) {
    var tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / te);
  };
  OneEuro.prototype.filter = function (x, dt) {
    if (!this.init) { this.init = true; this.prev = x; this.x.init = true; this.x.y = x; return x; }
    var te = Math.max(1 / 60, dt);
    var dValue = (x - this.prev) / te;
    this.prev = x;
    var edValue = this.dx.filter(dValue, this.alpha(this.dCutoff, te));
    var cutoff = this.minCutoff + this.beta * Math.abs(edValue);
    return this.x.filter(x, this.alpha(cutoff, te));
  };

  /* ---------- 状态 ---------- */
  var state = {
    loaded: false, loading: false,
    landmarker: null, gl: null, prog: null, tex: null, cv: null,
    video: null, mirror: false, strength: 10,
    raf: 0, lastVideoTime: -1, lastDetectT: 0,
    lastResult: null, lastHandles: [],
    filters: null, lastDetectWall: 0,
    filterIdx: 0, filterStrength: 80, // 滤镜：0=原图，强度 0~100
    fx: 0, // 0=无 1=ASCII 2=抖动 3=网点 4=盲文 5=像素
    fxSize: 0.3, fxBright: 0, fxCon: 1.15, // 尺寸 0~1 / 亮度 -0.4~0.4 / 对比度 0.3~2.0
    fxScan: 0.25, fxGrain: 0.15, fxGlitch: 0.5, fxFlash: 0, fxInvert: false, fxPal: 0,
    fxProg: null, postProg: null, fbo: null, fbo2: null, atlasTex: null, lutTex: null, _atlasRev: -1
  };
  function initFilters() {
    state.filters = TRACK_IDX.map(function () { return [new OneEuro(), new OneEuro()]; });
  }

  /* ---------- 瘦脸把手 ---------- */
  function buildHandles(lm, W, H, strength) {
    var p = function (i) { return { x: lm[i].x * W, y: lm[i].y * H }; };
    var l234 = p(234), l454 = p(454);
    var faceW = Math.abs(l454.x - l234.x);
    var centerX = (l234.x + l454.x) / 2;
    var s = strength / 100;
    var out = [];
    for (var k = 0; k < SIDE_DEFS.length; k++) {
      var def = SIDE_DEFS[k], q = p(def.idx);
      var r = faceW * def.rF;
      var d = (centerX - q.x) * s * def.dF * 6.2;
      d = (d > 0 ? 1 : -1) * Math.min(Math.abs(d), 0.66 * r); // |d| < 2r/3 保证不折叠
      out.push([q.x, q.y, r, d]);
    }
    return out;
  }

  /* ---------- WebGL2 ---------- */
  var VERT = '#version 300 es\n' +
    'in vec2 aPos; out vec2 vUV;\n' +
    'void main() { vUV = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }';
  var FRAG = '#version 300 es\n' +
    'precision highp float;\n' +
    'uniform sampler2D uTex;\n' +
    'uniform vec4 uHandles[' + MAX_HANDLES + '];\n' +
    'uniform int uCount;\n' +
    'uniform float uMirror;\n' +
    'uniform vec2 uRes;\n' +
    'uniform float uFStr;\n' +        // 滤镜强度 0~1
    'uniform vec3 uF1;\n' +           // 曝光 / 对比度 / 饱和度
    'uniform vec4 uF2;\n' +           // 色温 / 色调 / 褪色 / 晕影
    'uniform vec2 uF3;\n' +           // 高光 / 阴影
    'uniform float uGrain;\n' +       // 颗粒
    'uniform float uBW;\n' +          // 黑白强度
    'uniform float uBright;\n' +      // 特效亮度（仅特效管线使用）
    'uniform float uCon;\n' +         // 特效对比度
    'in vec2 vUV; out vec4 outColor;\n' +
    'void main() {\n' +
    '  vec2 uv = vUV;\n' +
    '  uv.x = mix(uv.x, 1.0 - uv.x, uMirror);\n' +   // 前置镜像与预览一致
    '  vec2 q = uv * uRes;\n' +                        // 像素空间做 warp
    '  for (int i = 0; i < ' + MAX_HANDLES + '; i++) {\n' +
    '    if (i >= uCount) break;\n' +
    '    vec4 h = uHandles[i];\n' +
    '    vec2 dv = q - h.xy;\n' +
    '    float dist = length(dv);\n' +
    '    if (dist < h.z && dist > 0.0001) {\n' +
    '      float t = dist / h.z;\n' +
    '      float fall = 1.0 - t * t * (3.0 - 2.0 * t);\n' + // 中心=1 边缘=0 且边缘平坦
    '      q -= vec2(h.w, 0.0) * fall;\n' +
    '    }\n' +
    '  }\n' +
    '  vec4 tc = texture(uTex, q / uRes);\n' +
    '  vec3 c = tc.rgb;\n' +
    '  float k = uFStr;\n' +
    '  if (k > 0.001) {\n' +
    '    c *= (1.0 + uF1.x * k);\n' +                                   // 曝光
    '    c = (c - 0.5) * (1.0 + uF1.y * k) + 0.5;\n' +                  // 对比度
    '    float lum = dot(c, vec3(0.299, 0.587, 0.114));\n' +
    '    c = mix(vec3(lum), c, 1.0 + uF1.z * k);\n' +                   // 饱和度
    '    c.r += uF2.x * 0.10 * k;\n' +
    '    c.b -= uF2.x * 0.10 * k;\n' +                                  // 色温（暖+）
    '    c.g += uF2.y * 0.08 * k;\n' +                                  // 色调（绿+）
    '    float hi = smoothstep(0.55, 1.0, lum);\n' +
    '    float lo = smoothstep(0.45, 0.0, lum);\n' +
    '    c += uF3.x * hi * 0.15 * k;\n' +                                // 高光
    '    c += uF3.y * lo * 0.20 * k;\n' +                                // 阴影
    '    c = mix(c, clamp(c * 0.9 + 0.08, 0.0, 1.0), uF2.z * k);\n' +    // 褪色
    '    vec2 vp = vUV - 0.5;\n' +
    '    c *= clamp(1.0 - uF2.w * k * dot(vp, vp) * 1.4, 0.0, 1.0);\n' + // 晕影
    '    float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);\n' +
    '    c += (n - 0.5) * uGrain * k * 0.18;\n' +                        // 颗粒
    '    c = mix(c, vec3(lum), uBW * k);\n' +                            // 黑白
    '  }\n' +
    '  c = (c - 0.5) * uCon + 0.5 + uBright;\n' +                        // 特效：亮度/对比度（非特效时为 1/0 恒等）
    '  outColor = vec4(clamp(c, 0.0, 1.0), tc.a);\n' +
    '}';

  /* Pass1 的 UV 已针对视频上传方向翻转 Y；FBO 纹理遵循 GL 渲染坐标，
     Pass2/Pass3 必须使用不翻转的 V，否则特效画面会上下颠倒（Sobel 也会反向） */
  var VERT_FX = '#version 300 es\n' +
    'in vec2 aPos; out vec2 vUV;\n' +
    'void main() { vUV = vec2(aPos.x * 0.5 + 0.5, aPos.y * 0.5 + 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }';
  /* 特效/后处理 fragment shader（common+effect+post）在 cam-glyph.js，initGL 里组装编译 */

  /* ---------- 特效 Pass2 shader（读 Pass1 结果做邻域运算） ---------- */
  function initGL() {
    var cv = document.getElementById('camGL');
    if (!cv) return false;
    var gl = cv.getContext('webgl2', { preserveDrawingBuffer: true });
    if (!gl) return false;
    function compile(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    state.aLoc = loc;
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    state.cv = cv; state.gl = gl; state.prog = prog; state.tex = tex;
    prog.u = {
      tex: gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0),
      handles: gl.getUniformLocation(prog, 'uHandles'),
      count: gl.getUniformLocation(prog, 'uCount'),
      mirror: gl.getUniformLocation(prog, 'uMirror'),
      res: gl.getUniformLocation(prog, 'uRes'),
      fstr: gl.getUniformLocation(prog, 'uFStr'),
      f1: gl.getUniformLocation(prog, 'uF1'),
      f2: gl.getUniformLocation(prog, 'uF2'),
      f3: gl.getUniformLocation(prog, 'uF3'),
      grain: gl.getUniformLocation(prog, 'uGrain'),
      bw: gl.getUniformLocation(prog, 'uBW'),
      bright: gl.getUniformLocation(prog, 'uBright'),
      con: gl.getUniformLocation(prog, 'uCon')
    };
    // 特效 Pass2/Pass3 程序（Glyphbooth 三 pass 管线，shader 在 cam-glyph.js，共享 buffer/纹理）
    try {
      var G = window.CamGlyph;
      if (!G) throw new Error('cam-glyph.js 未加载');
      var PRE = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
      function mkProg(fragSrc) {
        var p = gl.createProgram();
        gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT_FX));
        gl.attachShader(p, compile(gl.FRAGMENT_SHADER, PRE + G.common + '\n' + fragSrc));
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        return p;
      }
      var eprog = mkProg(G.effect);
      eprog.u = {
        src: gl.getUniformLocation(eprog, 'uSrc'),
        atlas: gl.getUniformLocation(eprog, 'uAtlas'),
        lut: gl.getUniformLocation(eprog, 'uLut'),
        res: gl.getUniformLocation(eprog, 'uRes'),
        srcres: gl.getUniformLocation(eprog, 'uSrcRes'),
        mode: gl.getUniformLocation(eprog, 'uMode'),
        cell: gl.getUniformLocation(eprog, 'uCell'),
        glyphpx: gl.getUniformLocation(eprog, 'uGlyphPx'),
        atlasgrid: gl.getUniformLocation(eprog, 'uAtlasGrid'),
        edgebase: gl.getUniformLocation(eprog, 'uEdgeBase'),
        edges: gl.getUniformLocation(eprog, 'uEdges'),
        ramp: gl.getUniformLocation(eprog, 'uRamp'),
        rampn: gl.getUniformLocation(eprog, 'uRampN'),
        color: gl.getUniformLocation(eprog, 'uColor'),
        invert: gl.getUniformLocation(eprog, 'uInvert'),
        dither: gl.getUniformLocation(eprog, 'uDither'),
        spread: gl.getUniformLocation(eprog, 'uSpread')
      };
      gl.useProgram(eprog);
      gl.uniform1i(eprog.u.src, 0);
      gl.uniform1i(eprog.u.atlas, 1);
      gl.uniform1i(eprog.u.lut, 2);
      state.fxProg = eprog;
      state.fxAloc = gl.getAttribLocation(eprog, 'aPos');
      var pprog = mkProg(G.post);
      pprog.u = {
        image: gl.getUniformLocation(pprog, 'uImage'),
        res: gl.getUniformLocation(pprog, 'uRes'),
        time: gl.getUniformLocation(pprog, 'uTime'),
        scan: gl.getUniformLocation(pprog, 'uScan'),
        grain: gl.getUniformLocation(pprog, 'uGrain'),
        glitch: gl.getUniformLocation(pprog, 'uGlitch'),
        beat: gl.getUniformLocation(pprog, 'uBeat'),
        flash: gl.getUniformLocation(pprog, 'uFlash')
      };
      gl.useProgram(pprog);
      gl.uniform1i(pprog.u.image, 0);
      state.postProg = pprog;
      state.postAloc = gl.getAttribLocation(pprog, 'aPos');
      gl.useProgram(prog);
      // 字形图集（mipmap 采样，cell 缩小后字符仍清晰）+ 256 项亮度 LUT
      var atlasTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      var lutTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, lutTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      state.atlasTex = atlasTex; state.lutTex = lutTex;
      state._atlasRev = -1;
      G.loadFont(); // JetBrains Mono 后台加载，就绪后重建图集
    } catch (e) {
      console.warn('[CamBeauty] 特效着色器初始化失败：', e && e.message); // 特效不可用但滤镜/瘦脸不受影响
      state.fxProg = null; state.postProg = null;
    }
    return true;
  }

  /* 离屏帧缓冲：key 区分 Pass1 源（mip=true，建 mipmap 供 textureLod 取 cell 均色）与 Pass2 特效输出 */
  function ensureFBO(key, w, h, mip) {
    var gl = state.gl;
    var cur = state[key];
    if (cur && cur.w === w && cur.h === h) return cur;
    if (cur) { gl.deleteTexture(cur.tex); gl.deleteFramebuffer(cur.fb); }
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    var fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    state[key] = { tex: tex, fb: fb, w: w, h: h };
    return state[key];
  }

  function renderGL() {
    var video = state.video;
    if (!video || !video.videoWidth) return;
    if (!state.cv || !state.gl || !state.prog) {
      if (!state._glWarned) {
        state._glWarned = true;
        console.error('[CamBeauty] 引擎已加载但 GL 未就绪：cv=' + !!state.cv + ' gl=' + !!state.gl + ' prog=' + !!state.prog);
      }
      return;
    }
    var gl = state.gl, W = video.videoWidth, H = video.videoHeight;
    if (state.cv.width !== W || state.cv.height !== H) { state.cv.width = W; state.cv.height = H; }
    var useFx = state.fx > 0 && state.fxProg && state.postProg;
    var glW = W, glH = H;
    if (useFx) { ensureFBO('fbo', W, H, true); ensureFBO('fbo2', W, H, false); }
    gl.viewport(0, 0, glW, glH);
    // Pass 1：瘦脸 warp + 色彩滤镜（有特效时渲染到离屏 FBO）
    gl.bindFramebuffer(gl.FRAMEBUFFER, useFx ? state.fbo.fb : null);
    gl.useProgram(state.prog);
    gl.enableVertexAttribArray(state.aLoc);
    gl.vertexAttribPointer(state.aLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, state.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    var packed = new Float32Array(MAX_HANDLES * 4);
    for (var i = 0; i < state.lastHandles.length; i++) packed.set(state.lastHandles[i], i * 4);
    gl.uniform4fv(state.prog.u.handles, packed);
    gl.uniform1i(state.prog.u.count, state.lastHandles.length);
    gl.uniform1f(state.prog.u.mirror, state.mirror ? 1 : 0);
    gl.uniform2f(state.prog.u.res, W, H);
    // 滤镜参数（uniform 切换，无 shader 重编译）
    var fp = FILTERS[state.filterIdx] || FILTERS[0];
    gl.uniform1f(state.prog.u.fstr, state.filterStrength / 100);
    gl.uniform3f(state.prog.u.f1, fp.p[0], fp.p[1], fp.p[2]);
    gl.uniform4f(state.prog.u.f2, fp.p[3], fp.p[4], fp.p[5], fp.p[6]);
    gl.uniform2f(state.prog.u.f3, fp.p[7], fp.p[8]);
    gl.uniform1f(state.prog.u.grain, fp.p[9]);
    gl.uniform1f(state.prog.u.bw, fp.bw || 0);
    gl.uniform1f(state.prog.u.bright, useFx ? state.fxBright : 0);
    gl.uniform1f(state.prog.u.con, useFx ? state.fxCon : 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // Pass 2：Glyphbooth 特效（源 FBO 建 mipmap → textureLod 一次取 cell 均色）→ 特效 FBO
    if (useFx) {
      var G = window.CamGlyph;
      gl.bindTexture(gl.TEXTURE_2D, state.fbo.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      var atlas = G.ensureAtlas();
      if (atlas.rev !== state._atlasRev) {
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.bindTexture(gl.TEXTURE_2D, state.atlasTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindTexture(gl.TEXTURE_2D, state.lutTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 1, 0, gl.RED, gl.UNSIGNED_BYTE, atlas.lut);
        state._atlasRev = atlas.rev;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, state.fbo2.fb);
      gl.viewport(0, 0, W, H);
      gl.useProgram(state.fxProg);
      gl.enableVertexAttribArray(state.fxAloc);
      gl.vertexAttribPointer(state.fxAloc, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, state.fbo.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, state.atlasTex);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, state.lutTex);
      var u = state.fxProg.u;
      var pal = G.palettes[state.fxPal] || G.palettes[0];
      var cs = G.cellSize(state.fx - 1, state.fxSize);
      var cellW = cs, cellH = state.fx === 1 ? cs * 80 / 48 : cs; // ASCII 字形 48x80，cell 竖向拉高
      gl.uniform2f(u.res, W, H);
      gl.uniform2f(u.srcres, W, H);
      gl.uniform1i(u.mode, state.fx - 1);
      gl.uniform2f(u.cell, cellW, cellH);
      gl.uniform2f(u.glyphpx, 48, 80);
      gl.uniform2f(u.atlasgrid, 16, Math.ceil(atlas.glyphs.length / 16));
      gl.uniform1i(u.edgebase, atlas.edgeBase);
      gl.uniform1i(u.edges, 1);
      var ramp = new Float32Array(24);
      var palCols = pal.src ? [] : pal.colors;
      for (var ri = 0; ri < palCols.length && ri < 8; ri++) {
        var rgb = G.hexToRgb(palCols[ri]);
        ramp[ri * 3] = rgb[0]; ramp[ri * 3 + 1] = rgb[1]; ramp[ri * 3 + 2] = rgb[2];
      }
      gl.uniform3fv(u.ramp, ramp);
      gl.uniform1i(u.rampn, Math.max(1, Math.min(8, palCols.length)));
      gl.uniform1i(u.color, pal.src ? 1 : 0);
      // 浅底调色板（如纸墨）对摄像头画面自动反转墨量：暗部出墨，像纸上印刷
      gl.uniform1f(u.invert, (state.fxInvert !== !!pal.light) ? 1 : 0);
      gl.uniform1i(u.dither, 0); // bayer8
      gl.uniform1f(u.spread, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // Pass 3：后处理（色差/切片故障/扫描线/暗角/颗粒/节拍闪白）→ 屏幕
      var nowMs2 = performance.now();
      var dt = Math.min(0.05, Math.max(0.001, (nowMs2 - (state._lastFxT || nowMs2)) / 1000));
      state._lastFxT = nowMs2;
      var bt = G.beat.update(dt, nowMs2);
      if (state.fxFlash > 0) G.beat.ensureAudio();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(state.postProg);
      gl.enableVertexAttribArray(state.postAloc);
      gl.vertexAttribPointer(state.postAloc, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, state.fbo2.tex);
      var pu = state.postProg.u;
      gl.uniform2f(pu.res, W, H);
      gl.uniform1f(pu.time, nowMs2 / 1000);
      gl.uniform1f(pu.scan, state.fxScan);
      gl.uniform1f(pu.grain, state.fxGrain);
      gl.uniform1f(pu.glitch, state.fxGlitch);
      gl.uniform1f(pu.beat, bt);
      gl.uniform1f(pu.flash, state.fxFlash * bt);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.activeTexture(gl.TEXTURE0); // 归位，Pass1 默认用单元 0
    }
  }

  /* ---------- 检测 + 渲染循环 ---------- */
  function loop() {
    state.raf = requestAnimationFrame(loop);
    var video = state.video;
    if (!video || !video.videoWidth) return;
    var nowMs = performance.now();
    if (state.landmarker && video.currentTime !== state.lastVideoTime && nowMs - state.lastDetectT > DETECT_MS) {
      state.lastVideoTime = video.currentTime;
      state.lastDetectT = nowMs;
      try {
        var res = state.landmarker.detectForVideo(video, nowMs);
        if (res && res.faceLandmarks && res.faceLandmarks.length) {
          var lm = res.faceLandmarks[0];
          var dt = state.lastDetectWall ? Math.min(0.5, (nowMs - state.lastDetectWall) / 1000) : 1 / 15;
          state.lastDetectWall = nowMs;
          var sm = {};
          for (var i = 0; i < TRACK_IDX.length; i++) {
            var idx = TRACK_IDX[i];
            sm[idx] = {
              x: state.filters[i][0].filter(lm[idx].x, dt),
              y: state.filters[i][1].filter(lm[idx].y, dt)
            };
          }
          state.lastResult = res;
          state.lastHandles = buildHandles(sm, video.videoWidth, video.videoHeight, state.strength);
          state._lastFaceT = nowMs;
        }
        // 检测失败/丢脸：沿用上一帧把手
      } catch (e) {
        if (!state._detWarned) { state._detWarned = true; console.warn('[CamBeauty] 检测异常：', e); }
      }
    }
    // 诊断：视频有帧但 3 秒都检测不到人脸
    if (video.videoWidth && state._lastFaceT && nowMs - state._lastFaceT > 3000 && !state._faceWarned) {
      state._faceWarned = true;
      console.warn('[CamBeauty] 3 秒未检测到人脸（帧在走但无关键点）');
    }
    renderGL();
  }

  /* ---------- 模型预下载（带进度） ---------- */
  function fetchModel(url, onProgress) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var total = +(r.headers.get('content-length') || 0);
      if (!r.body || !total) return r.blob().then(function (b) { onProgress(100); return b; });
      var reader = r.body.getReader(), got = 0, chunks = [];
      function step() {
        return reader.read().then(function (res) {
          if (res.done) {
            onProgress(100);
            return new Blob(chunks);
          }
          chunks.push(res.value);
          got += res.value.byteLength;
          onProgress(Math.min(99, Math.round(got / total * 100)));
          return step();
        });
      }
      return step();
    });
  }

  /* ---------- 引擎初始化（懒加载，幂等，线性可审计） ---------- */
  async function init(onProgress) {
    if (state.loaded && state.landmarker) return;
    if (state._p) return state._p;
    initFilters();
    if (!window.WebGL2RenderingContext) throw new Error('浏览器不支持 WebGL2');
    state.loading = true;
    state._p = (async function () {
      var lastErr = null;
      for (var i = 0; i < MP_SOURCES.length; i++) {
        try {
          await trySource(MP_SOURCES[i], onProgress);
          return; // 成功即停
        } catch (e) {
          lastErr = e;
          console.warn('[CamBeauty] 源失败（' + MP_SOURCES[i].label + '）：', e && e.message);
        }
      }
      throw lastErr || new Error('所有模型源加载失败');
    })().then(function () {
      // 终检：loaded=true 必须与检测器同时成立
      if (!state.landmarker || !state.cv) throw new Error('初始化完成但引擎组件缺失');
      state.loaded = true;
      state.loading = false;
    }).catch(function (e) {
      state.loading = false;
      state._p = null; // 失败后允许下次点击重试
      throw e;
    });
    return state._p;
  }

  async function trySource(s, onProgress) {
    console.info('[CamBeauty] ' + s.label + ': 下载模型…');
    var blob = await fetchModel(s.model + '/face_landmarker.task', onProgress);
    console.info('[CamBeauty] ' + s.label + ': 模型 ' + Math.round(blob.size / 1024) + 'KB，import 运行时…');
    var modelURL = URL.createObjectURL(blob);
    var vision = await import(s.bundle);
    var files = await vision.FilesetResolver.forVisionTasks(s.base);
    var mkOpts = function (delegate) {
      return {
        baseOptions: { modelAssetPath: modelURL, delegate: delegate },
        runningMode: 'VIDEO', numFaces: 1,
        outputFaceBlendshapes: false, outputFacialTransformationMatrixes: false
      };
    };
    console.info('[CamBeauty] ' + s.label + ': 创建检测器（GPU）…');
    var lm;
    try {
      lm = await vision.FaceLandmarker.createFromOptions(files, mkOpts('GPU'));
    } catch (e) {
      console.info('[CamBeauty] ' + s.label + ': GPU 失败，降级 CPU…');
      lm = await vision.FaceLandmarker.createFromOptions(files, mkOpts('CPU'));
    }
    if (!lm) throw new Error('检测器创建返回空实例'); // 防 null 混入状态
    state.landmarker = lm;
    if (!initGL()) throw new Error('WebGL2 初始化失败');
    console.info('[CamBeauty] ' + s.label + ': 引擎就绪 GL=' + (state.cv ? 'OK' : 'MISSING'));
  }

  /* ---------- 对外接口 ---------- */
  window.CamBeauty = {
    get loaded() { return state.loaded; },
    get loading() { return state.loading; },
    set loading(v) { state.loading = v; },
    init: init,
    /* 跟随相机开关：start 后 GL canvas 接管画面（页面给 .cam 加 gl-on 类）。
       GL 渲染层是滤镜/瘦脸共用的：只要 GL 就绪即可启动（纯滤镜模式无需检测器） */
    start: function (video, mirror) {
      state.video = video;
      state.mirror = !!mirror;
      var slimOk = !!state.loaded;
      if (state.loaded && !state.landmarker) {
        // 状态不一致兜底：标记已加载但检测器缺失 → 重置，允许重新初始化
        state.loaded = false;
        state._p = null;
        console.error('[CamBeauty] 状态不一致（loaded=true 但无检测器），已重置');
        slimOk = false;
      }
      if (!state.cv && !initGL()) return false; // GL 兜底：画布缺失时重建，失败则回退原相机路径
      if (slimOk) {
        state.lastVideoTime = -1; state.lastDetectT = 0;
        state._lastFaceT = performance.now(); state._faceWarned = false; state._detWarned = false;
      }
      cancelAnimationFrame(state.raf);
      loop();
      return true;
    },
    stop: function () {
      cancelAnimationFrame(state.raf);
      state.raf = 0;
      state.video = null;
      state.lastHandles = []; state.lastResult = null;
    },
    setMirror: function (m) { state.mirror = !!m; },
    setStrength: function (v) { state.strength = Math.max(0, Math.min(20, +v || 0)); },
    /* ---------- 滤镜（纯 GL 渲染层，不依赖检测器/模型） ---------- */
    get glActive() { return !!(state.cv && state.gl && state.prog); },
    get filterCount() { return FILTERS.length; },
    filterName: function (i) { return FILTERS[i] ? FILTERS[i].name : ''; },
    get filterIdx() { return state.filterIdx; },
    ensureGL: function () { // 点滤镜时调用：只初始化渲染层，不下载模型
      if (!state.cv && !initGL()) return false;
      return true;
    },
    setFilter: function (idx) { state.filterIdx = Math.max(0, Math.min(FILTERS.length - 1, +idx || 0)); },
    setFilterStrength: function (v) { state.filterStrength = Math.max(0, Math.min(100, +v || 0)); },
    /* 调参：实时改写滤镜预设（renderGL 每帧读取，预览即所见）；getFilters 供导出全部参数 */
    setFilterParam: function (idx, i, v) {
      var f = FILTERS[Math.max(0, Math.min(FILTERS.length - 1, +idx || 0))];
      if (f && i >= 0 && i < 10) f.p[i] = Math.max(-1, Math.min(1, +v || 0));
    },
    setFilterBw: function (idx, v) {
      var f = FILTERS[Math.max(0, Math.min(FILTERS.length - 1, +idx || 0))];
      if (f) f.bw = Math.max(0, Math.min(1, +v || 0));
    },
    getFilters: function () {
      return FILTERS.map(function (f) { return { name: f.name, p: f.p.slice(), bw: f.bw || 0 }; });
    },
    /* ---------- 艺术特效（Glyphbooth 三 pass，可与滤镜/瘦脸叠加） ---------- */
    get fxCount() { return FX_NAMES.length; },
    fxName: function (i) { return FX_NAMES[i] || ''; },
    get fx() { return state.fx; },
    setFx: function (i) { state.fx = Math.max(0, Math.min(FX_NAMES.length - 1, +i || 0)); },
    setFxSize: function (v) { state.fxSize = Math.max(0, Math.min(100, +v || 0)) / 100; },
    setFxBright: function (v) { state.fxBright = (Math.max(0, Math.min(100, +v || 0)) - 50) / 125; }, // ±0.4
    setFxCon: function (v) { state.fxCon = 0.3 + Math.max(0, Math.min(100, +v || 0)) / 100 * 1.7; },  // 0.3~2.0
    setFxScan: function (v) { state.fxScan = Math.max(0, Math.min(100, +v || 0)) / 100; },
    setFxGrain: function (v) { state.fxGrain = Math.max(0, Math.min(100, +v || 0)) / 100; },
    setFxGlitch: function (v) { state.fxGlitch = Math.max(0, Math.min(100, +v || 0)) / 100; },
    setFxFlash: function (v) {
      state.fxFlash = Math.max(0, Math.min(100, +v || 0)) / 100;
      if (state.fxFlash > 0 && window.CamGlyph) window.CamGlyph.beat.ensureAudio(); // 节拍：优先麦克风，失败退化为内置节拍器
    },
    setFxInvert: function (b) { state.fxInvert = !!b; },
    setFxPalette: function (i) {
      var n = window.CamGlyph ? window.CamGlyph.palettes.length : 1;
      state.fxPal = Math.max(0, Math.min(n - 1, +i || 0));
    },
    /* 拍照：从 GL 输出导出（含瘦脸+滤镜）。前置摄像头成片用真实方向（预览仍镜像），
       快照先画到离屏 canvas，避免导出期间 rAF 重绘预览帧造成竞争。
       crop 可选：GL 画布（=视频源像素）坐标下的裁切矩形（取景框模式） */
    shot: function (cb, crop) {
      if (!state.cv || !state.gl) { cb(null); return; }
      var prevMirror = state.mirror;
      state.mirror = false; // 成片不镜像
      renderGL();
      state.mirror = prevMirror;
      var cw = state.cv.width, ch = state.cv.height;
      var cx = crop && crop.w > 0 && crop.h > 0 ? {
        x: Math.max(0, Math.min(crop.x, cw - 1)),
        y: Math.max(0, Math.min(crop.y, ch - 1)),
        w: Math.min(crop.w, cw), h: Math.min(crop.h, ch)
      } : { x: 0, y: 0, w: cw, h: ch };
      var snap = document.createElement('canvas');
      snap.width = Math.round(cx.w); snap.height = Math.round(cx.h);
      snap.getContext('2d').drawImage(state.cv, cx.x, cx.y, cx.w, cx.h, 0, 0, snap.width, snap.height);
      snap.toBlob(function (blob) { cb(blob || null); }, 'image/jpeg', 0.92);
    }
  };
})();
