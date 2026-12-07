/**
 * 价签工坊 → 小程序 模板数据同步脚本
 *
 * 读取网页端模板数据源，生成小程序 Canvas 渲染器可用的 manifest.json：
 *   1. assets/js/templates.js        → 行业列表 / 模板列表 / 口号池（eval 提取全部 TMPL_* 全局）
 *   2. assets/css/templates/*.css    → 每个模板的排版样式（mm 数值化解析）
 *   3. assets/css/style.css 头部     → 字体族映射（--font-* → 字体文件 URL）
 *
 * 产出：assets/sync/manifest.json（发布到 GitHub Pages 后小程序启动时拉取）
 *
 * 用法：node sync-manifest.js
 * 可选环境变量：TMPL_BASE_URL（默认 https://peacelove.top/postdiy/tools/tmplmaker/）
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const BASE_URL = (process.env.TMPL_BASE_URL || 'https://peacelove.top/postdiy/tools/tmplmaker/').replace(/\/?$/, '/');
const OUT_PATH = path.join(ROOT, 'assets', 'sync', 'manifest.json');

// 七牛 CDN 映射（sync-qiniu.js 生成）：命中则 bg / 字体直接下发 CDN 绝对地址
let QINIU_MAP = {};
try {
  QINIU_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'sync', 'qiniu-map.json'), 'utf8'));
} catch (e) { /* 无映射文件时走原 BASE_URL */ }
const cdnOf = (rel) => QINIU_MAP[rel] || (BASE_URL + rel);

// ---------- 1. templates.js：提取全部 TMPL_* 全局 ----------
function loadTemplatesMeta() {
  const code = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'templates.js'), 'utf8');
  const sandbox = {};
  // templates.js 是 IIFE 里往 window 上挂全局的形式，注入假 window 即可
  new Function('window', 'document', code)(sandbox, { fonts: { load() { return Promise.resolve(); } }, ready: Promise.resolve() });
  return sandbox;
}

// ---------- 2. 模板 CSS 解析 ----------
/** 提取 calc(var(--mm) * N) 或纯数字 → mm 数值；其余返回 null */
function mmVal(raw) {
  if (raw == null) return null;
  const m = String(raw).match(/calc\(\s*var\(--mm\)\s*\*\s*(-?[\d.]+)\s*\)/);
  if (m) return parseFloat(m[1]);
  const plain = String(raw).trim().match(/^(-?[\d.]+)$/);
  return plain ? parseFloat(plain[1]) : null;
}

const FONT_VAR_RE = /^var\(--font-([a-z]+)\)$/;
const RULE_RE = /\[data-tpl="([A-Za-z0-9]+)"\]\s*\.([A-Za-z-]+)\s*\{([^}]*)\}/g;

/** 模板 CSS 中出现的标签选择器 → manifest 内部键名 */
const CLASS_MAP = {
  'ptag-name': 'name',
  'ptag-price': 'priceBox',
  'ptag-num': 'num',
  'ptag-unit': 'unit',
  'ptag-slogan': 'slogan',
  'ptag-qr-name': 'qrName',
  'ptag-qr-slogan': 'qrSlogan',
  'ptag-qr': 'qrBox'
};

/** 解析单条规则体为结构化样式（只保留渲染器关心的属性，长度统一 mm 数值） */
function parseRuleBody(body) {
  const props = {};
  body.split(';').forEach((line) => {
    const idx = line.indexOf(':');
    if (idx < 0) return;
    const k = line.slice(0, idx).trim().toLowerCase();
    const v = line.slice(idx + 1).trim();
    if (!k || !v) return;
    props[k] = v;
  });

  const st = {};
  ['left', 'top', 'width', 'height', 'gap', 'padding-left', 'padding-right', 'font-size', 'letter-spacing']
    .forEach((k) => {
      const mm = mmVal(props[k]);
      if (mm != null) st[k] = mm;
    });
  if (props['color']) st.color = props['color'];
  if (props['font-weight']) st.weight = parseFloat(props['font-weight']) || 400;
  if (props['font-family']) {
    const fm = String(props['font-family']).match(FONT_VAR_RE);
    if (fm) st.font = fm[1];
  }
  if (props['opacity'] != null) st.opacity = parseFloat(props['opacity']);
  return st;
}

/** 解析一个模板 CSS 文件 → { tplId: { name, priceBox, num, unit, slogan, qrName, qrSlogan, qrBox } } */
function parseTemplateCss(cssText) {
  const out = {};
  let m;
  RULE_RE.lastIndex = 0;
  while ((m = RULE_RE.exec(cssText))) {
    const tplId = m[1];
    const key = CLASS_MAP[m[2]];
    if (!key) continue; // 乱入的其它选择器直接跳过
    const st = parseRuleBody(m[3]);
    if (!Object.keys(st).length) continue;
    out[tplId] = out[tplId] || {};
    // 同键出现多次时后面的覆盖前面的（与 CSS 层叠顺序一致）
    out[tplId][key] = Object.assign(out[tplId][key] || {}, st);
  }
  return out;
}

// ---------- 3. 字体映射（style.css @font-face + --font-* 变量） ----------
function loadFontMap() {
  const css = fs.readFileSync(path.join(ROOT, 'assets', 'css', 'style.css'), 'utf8');
  const varRe = /--font-([a-z]+):\s*"([^"]+)"[^;]*;/g;
  const varToFamily = {};
  let m;
  while ((m = varRe.exec(css))) varToFamily[m[1]] = m[2];

  const faceRe = /@font-face\s*\{\s*font-family:\s*"([^"]+)";\s*src:\s*url\("([^"]+)"\)/g;
  const familyToFile = {};
  while ((m = faceRe.exec(css))) familyToFile[m[1]] = m[2];

  const fonts = {};
  Object.keys(varToFamily).forEach((key) => {
    const file = familyToFile[varToFamily[key]];
    if (file) {
      const rel = 'assets/fonts/' + file.replace(/^.*fonts\//, '');
      fonts[key] = { family: varToFamily[key], url: cdnOf(rel) };
    }
  });
  return fonts;
}

// ---------- 主流程 ----------
function main() {
  const sandbox = loadTemplatesMeta();
  const industries = sandbox.TMPL_INDUSTRIES || [];
  const templates = sandbox.TMPL_TEMPLATES || [];
  if (!templates.length) throw new Error('templates.js 未解析到 TMPL_TEMPLATES');

  const cssDir = path.join(ROOT, 'assets', 'css', 'templates');
  const cssFiles = fs.readdirSync(cssDir).filter((f) => f.endsWith('.css'));
  const allStyles = {};
  cssFiles.forEach((f) => Object.assign(allStyles, parseTemplateCss(fs.readFileSync(path.join(cssDir, f), 'utf8'))));

  // 组装模板列表；qr 缺省块回退 price 同名块（模板 CSS 复制机制保证 qrName/qrSlogan 一般都有）
  const manTemplates = templates.map((t) => {
    const st = allStyles[t.id] || {};
    const price = {
      name: st.name || null,
      priceBox: st.priceBox || null,
      num: st.num || null,
      unit: st.unit || null,
      slogan: st.slogan || null
    };
    const qr = {
      name: st.qrName || st.name || null,
      slogan: st.qrSlogan || st.slogan || null,
      qrBox: st.qrBox || null
    };
    return {
      id: t.id, title: t.title, industry: t.industry, bg: QINIU_MAP[t.bg] || t.bg, slogans: t.slogans || [],
      price, qr
    };
  });

  const missing = manTemplates.filter((t) => !t.price.name || !t.price.num).map((t) => t.id);
  if (missing.length) console.warn('[sync] 警告：以下模板缺少关键样式（将回退渲染器默认值）：', missing.join(', '));

  const manifest = {
    v: Date.now(),
    generatedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    fonts: loadFontMap(),
    industries,
    sloganPools: sandbox.TMPL_SLOGAN_POOLS || {},
    qrSloganPools: sandbox.TMPL_QR_SLOGAN_POOLS || {},
    templates: manTemplates
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(manifest));
  const kb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
  console.log(`[sync] manifest.json 生成完成：${manTemplates.length} 个模板 / ${industries.length} 个行业 / ${cssFiles.length} 个 CSS 文件，共 ${kb} KB`);
  console.log(`[sync] 发布地址：${BASE_URL}assets/sync/manifest.json`);
}

main();
