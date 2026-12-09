/* PoseThumb —— 缩略图加载状态管理
 * 负责：骨架屏显隐、加载超时兜底、失败默认占位图
 * watch(img, wrap?, onSettle?)
 *  - img  : <img> 元素（任意容器），加载完成后自动加 .loaded，失败/超时加 .thumb-broken
 *  - wrap : 可选，图片外层容器（如 .imgwrap）。成功加 .done（隐藏骨架屏），
 *           失败加 .broken（容器展示默认占位图）；img 自身也会挂 .thumb-loading / .thumb-broken
 *  - onSettle : 可选回调，加载结束（成功或失败）时触发一次
 * 测试钩子：PoseThumb.IMG_TIMEOUT 可写（默认 15000ms）
 */
(function () {
  'use strict';

  // 默认占位图：灰度线稿小人（与站内插画风格一致）
  var PLACEHOLDER = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 106 120'%3E%3Cg fill='none' stroke='%23c8c5be' stroke-width='3' stroke-linecap='round'%3E%3Ccircle cx='60' cy='34' r='11'/%3E%3Cpath d='M60 45v34M60 56l-20 12M60 56l18 6M60 79l-12 26M60 79l14 24'/%3E%3Crect x='72' y='58' width='12' height='9' rx='2'/%3E%3C/g%3E%3C/svg%3E\")";
  var PLACEHOLDER_SRC = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 106 120'%3E%3Cg fill='none' stroke='%23c8c5be' stroke-width='3' stroke-linecap='round'%3E%3Ccircle cx='60' cy='34' r='11'/%3E%3Cpath d='M60 45v34M60 56l-20 12M60 56l18 6M60 79l-12 26M60 79l14 24'/%3E%3Crect x='72' y='58' width='12' height='9' rx='2'/%3E%3C/g%3E%3C/svg%3E";

  var API = {
    IMG_TIMEOUT: 15000,

    watch: function (img, wrap, onSettle) {
      if (!img || img._poseThumb) return;
      img._poseThumb = true;

      img.classList.add('thumb-loading');
      if (wrap) wrap.classList.add('thumb-loading');

      var settled = false;
      var settle = function (ok) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        img.classList.remove('thumb-loading');
        if (wrap) wrap.classList.remove('thumb-loading');
        if (ok) {
          img.classList.add('loaded');           // 平滑淡入（CSS opacity 过渡）
          if (wrap) wrap.classList.add('done');  // 隐藏骨架屏/加载动画
        } else {
          img.classList.add('thumb-broken');
          img.style.visibility = 'hidden';       // 隐藏破图图标，露出容器占位图
          if (wrap) {
            wrap.classList.add('broken', 'done'); // 容器显示默认占位图，隐藏加载动画
          } else {
            // 无容器模式：直接把 src 换成占位图
            img.style.visibility = '';
            img.src = PLACEHOLDER_SRC;
          }
        }
        if (typeof onSettle === 'function') onSettle(ok);
      };

      var timer = setTimeout(function () { settle(false); }, API.IMG_TIMEOUT);

      if (img.complete && img.naturalWidth > 0) { settle(true); return; }
      img.addEventListener('load', function () { settle(true); });
      img.addEventListener('error', function () { settle(false); });
    },

    PLACEHOLDER_SRC: PLACEHOLDER_SRC
  };

  window.PoseThumb = API;
})();
