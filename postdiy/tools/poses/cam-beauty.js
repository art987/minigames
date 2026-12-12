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
    filters: null, lastDetectWall: 0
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
    '  outColor = texture(uTex, q / uRes);\n' +
    '}';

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
      res: gl.getUniformLocation(prog, 'uRes')
    };
    return true;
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
    if (state.cv.width !== W || state.cv.height !== H) { state.cv.width = W; state.cv.height = H; gl.viewport(0, 0, W, H); }
    gl.useProgram(state.prog);
    gl.bindTexture(gl.TEXTURE_2D, state.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    var packed = new Float32Array(MAX_HANDLES * 4);
    for (var i = 0; i < state.lastHandles.length; i++) packed.set(state.lastHandles[i], i * 4);
    gl.uniform4fv(state.prog.u.handles, packed);
    gl.uniform1i(state.prog.u.count, state.lastHandles.length);
    gl.uniform1f(state.prog.u.mirror, state.mirror ? 1 : 0);
    gl.uniform2f(state.prog.u.res, W, H);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* ---------- 检测 + 渲染循环 ---------- */
  function loop() {
    state.raf = requestAnimationFrame(loop);
    var video = state.video;
    if (!video || !video.videoWidth) return;
    var nowMs = performance.now();
    if (video.currentTime !== state.lastVideoTime && nowMs - state.lastDetectT > DETECT_MS) {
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
    /* 跟随相机开关：start 后 GL canvas 接管画面（页面给 .cam 加 gl-on 类） */
    start: function (video, mirror) {
      state.video = video;
      state.mirror = !!mirror;
      if (!state.loaded) return false;
      if (!state.landmarker) {
        // 状态不一致兜底：标记已加载但检测器缺失 → 重置，允许重新初始化
        state.loaded = false;
        state._p = null;
        console.error('[CamBeauty] 状态不一致（loaded=true 但无检测器），已重置');
        return false;
      }
      if (!state.cv && !initGL()) return false; // GL 兜底：画布缺失时重建，失败则回退原相机路径
      state.lastVideoTime = -1; state.lastDetectT = 0;
      state._lastFaceT = performance.now(); state._faceWarned = false; state._detWarned = false;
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
    /* 拍照：从 GL 输出导出（含瘦脸）。前置摄像头成片用真实方向（预览仍镜像），
       快照先画到离屏 canvas，避免导出期间 rAF 重绘预览帧造成竞争。
       crop 可选：GL 画布（=视频源像素）坐标下的裁切矩形（取景框模式） */
    shot: function (cb, crop) {
      if (!state.loaded || !state.cv || !state.gl) { cb(null); return; }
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
