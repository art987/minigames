/* 前端日志浮窗：收集 JS 报错/资源加载失败/关键节点日志（window.TLOG），
   左下角「📋 日志」按钮点开面板一键复制，用于远程排查问题。 */
(function () {
  var logs = window.__TLOGS = [];
  function ts() {
    var d = new Date();
    return d.toTimeString().slice(0, 8) + '.' + ('00' + d.getMilliseconds()).slice(-3);
  }
  window.TLOG = function (msg) {
    try {
      logs.push('[' + ts() + '] ' + msg);
      var b = document.getElementById('tlogBtn');
      if (b) { b.textContent = '📋 日志(' + logs.length + ')'; b.style.display = 'inline-block'; }
    } catch (e) { /* 日志组件自身异常不影响页面 */ }
  };
  // 资源加载失败（script/link/img，捕获阶段才能拿到 e.target）
  window.addEventListener('error', function (e) {
    if (e.target && (e.target.src || e.target.href)) {
      TLOG('资源加载失败: ' + (e.target.src || e.target.href) + ' <' + (e.target.tagName || '') + '>');
    } else {
      TLOG('JS报错: ' + e.message + ' @ ' + (e.filename || '') + ':' + (e.lineno || ''));
    }
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    TLOG('Promise拒绝: ' + ((e.reason && e.reason.message) || e.reason));
  });
  var origErr = console.error.bind(console);
  console.error = function () {
    var parts = Array.prototype.slice.call(arguments).map(function (a) {
      try { return typeof a === 'object' ? JSON.stringify(a).slice(0, 300) : String(a); } catch (e) { return String(a); }
    });
    TLOG('console.error: ' + parts.join(' '));
    origErr.apply(console, arguments);
  };
  function buildUI() {
    var btn = document.createElement('button');
    btn.id = 'tlogBtn';
    btn.textContent = '📋 日志(0)';
    btn.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:99999;display:none;padding:6px 10px;'
      + 'border:1px solid #999;border-radius:8px;background:#fff;font-size:12px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25)';
    var panel = document.createElement('div');
    panel.id = 'tlogPanel';
    panel.style.cssText = 'display:none;position:fixed;left:10px;bottom:44px;z-index:99999;width:min(760px,94vw);'
      + 'background:#111;color:#9fe19f;padding:10px;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.5)';
    panel.innerHTML = '<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">'
      + '<b style="color:#fff">页面日志</b>'
      + '<button id="tlogCopy" style="padding:4px 10px;cursor:pointer">复制全部</button>'
      + '<button id="tlogClear" style="padding:4px 10px;cursor:pointer">清空</button>'
      + '<button id="tlogClose" style="padding:4px 10px;cursor:pointer;margin-left:auto">关闭</button>'
      + '</div><textarea id="tlogArea" readonly style="width:100%;height:40vh;font:11px/1.5 Consolas,monospace;'
      + 'background:#000;color:#9fe19f;border:none;resize:vertical"></textarea>';
    document.body.appendChild(btn);
    document.body.appendChild(panel);
    btn.addEventListener('click', function () {
      var open = panel.style.display === 'none';
      panel.style.display = open ? 'block' : 'none';
      if (open) document.getElementById('tlogArea').value = logs.join('\n');
    });
    document.getElementById('tlogCopy').addEventListener('click', function () {
      var ta = document.getElementById('tlogArea');
      ta.value = logs.join('\n');
      ta.select();
      if (navigator.clipboard) navigator.clipboard.writeText(ta.value);
      else document.execCommand('copy');
      ta.blur();
    });
    document.getElementById('tlogClear').addEventListener('click', function () {
      logs.length = 0;
      btn.textContent = '📋 日志(0)';
      btn.style.display = 'none';
      document.getElementById('tlogArea').value = '';
    });
    document.getElementById('tlogClose').addEventListener('click', function () { panel.style.display = 'none'; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildUI);
  else buildUI();
})();
