/* 特效管线测试钩子：仅当 URL 带 ?fxtest= 参数时激活（回归测试用，不影响正常使用）
 * 用测试图案 canvas.captureStream 模拟摄像头 → camVideo，启动 CamBeauty 渲染循环。
 * fxtest=1~5 固定模式（ASCII/抖动/网点/盲文/像素），fxtest=0 或缺省则每 4 秒轮换。
 * 暴露 window.__fps（每秒帧数）供测试脚本读取。 */
(function () {
  'use strict';
  if (!/[?&]fxtest=/.test(location.search)) return;

  function boot() {
    if (!window.CamBeauty || !window.CamGlyph) { setTimeout(boot, 100); return; }
    var cv = document.createElement('canvas');
    cv.width = 1280; cv.height = 720;
    var c = cv.getContext('2d');
    function draw(t) {
      var g = c.createLinearGradient(0, 0, 1280, 720);
      g.addColorStop(0, '#16233f'); g.addColorStop(0.55, '#b57f3f'); g.addColorStop(1, '#e9e1d2');
      c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
      c.fillStyle = 'rgba(18,18,24,0.92)';
      c.beginPath(); c.ellipse(640 + Math.sin(t * 0.8) * 90, 380, 170, 235, 0, 0, 6.3); c.fill();
      c.fillStyle = '#f2c23e';
      c.beginPath(); c.arc(640 + Math.sin(t * 0.8) * 90 - 55, 310, 42, 0, 6.3); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 6;
      c.beginPath(); c.arc(640 + Math.sin(t * 0.8) * 90, 430, 60, 0.2, 2.6); c.stroke();
      c.fillStyle = '#fff'; c.font = '700 64px monospace'; c.fillText('TEST 2026', 430, 660);
    }
    var stream = cv.captureStream(30);
    var video = document.getElementById('camVideo');
    video.muted = true;
    video.srcObject = stream;
    video.play().catch(function () {});
    (function raf() {
      draw(performance.now() / 1000);
      window.__frames = (window.__frames || 0) + 1;
      requestAnimationFrame(raf);
    })();
    // 打开相机 UI 并启动引擎（不走 getUserMedia，直接喂模拟流）
    document.getElementById('cam').classList.add('open', 'gl-on');
    CamBeauty.start(video, false);
    var m = parseInt((location.search.match(/fxtest=(\d)/) || [])[1] || '0', 10);
    function setMode() {
      var f = (m >= 1 && m <= 5) ? m : 1 + Math.floor((performance.now() / 4000) % 5);
      CamBeauty.setFx(f);
      if (f === 1) CamBeauty.setFxPalette(1); // ASCII 用磷光，字符更直观
    }
    setMode();
    setInterval(setMode, 500);
    setInterval(function () {
      window.__fps = Math.round((window.__frames || 0));
      window.__frames = 0;
    }, 1000);
  }
  if (document.readyState === 'complete') boot();
  else window.addEventListener('load', boot);
})();
