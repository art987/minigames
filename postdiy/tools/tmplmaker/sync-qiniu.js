/**
 * 价签工坊 → 七牛 CDN 资源上传脚本
 *
 * 把小程序渲染所需的静态资源（模板背景图 + 字体文件）上传到七牛（bucket: posterbg），
 * 生成 assets/sync/qiniu-map.json（相对路径 → CDN 绝对地址）。
 * sync-manifest.js 会读取该映射：命中则 manifest 里的 bg / fonts.url 直接用 CDN 地址，
 * 小程序端下载更快，且不占 GitHub Pages 带宽。
 *
 * 用法：node sync-qiniu.js
 * 凭据与 pindou-upload-token 云函数一致（可被环境变量覆盖）。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const MAP_PATH = path.join(ROOT, 'assets', 'sync', 'qiniu-map.json');

const QINIU_AK = process.env.QINIU_ACCESS_KEY || '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb';
const QINIU_SK = process.env.QINIU_SECRET_KEY || 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O';
const QINIU_BUCKET = process.env.QINIU_BUCKET || 'posterbg';
const QINIU_DOMAIN = 'https://7ncdn.peacelove.top';
const QINIU_UPLOAD_URL = 'https://up-z2.qiniup.com';
const KEY_PREFIX = 'tmplmaker/';
const BASE_URL = 'https://peacelove.top/postdiy/tools/tmplmaker/';

function safe64(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
}

function makeToken(key) {
  const putPolicy = JSON.stringify({
    scope: `${QINIU_BUCKET}:${key}`,
    deadline: Math.floor(Date.now() / 1000) + 3600
  });
  const encoded = safe64(Buffer.from(putPolicy));
  const sign = safe64(crypto.createHmac('sha1', QINIU_SK).update(encoded).digest());
  return `${QINIU_AK}:${sign}:${encoded}`;
}

// ---------- 收集要上传的相对路径（与 sync-manifest.js 同源） ----------
function collectAssets() {
  const rels = new Set();

  // 模板背景图：直接用已生成 manifest 里的 bg（相对路径）
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'sync', 'manifest.json'), 'utf8'));
  manifest.templates.forEach((t) => {
    if (t.bg && !/^https?:/.test(t.bg)) rels.add(t.bg);
  });

  // 字体文件：manifest fonts.url 里剥出相对路径
  Object.values(manifest.fonts || {}).forEach((f) => {
    if (f && f.url && f.url.startsWith(BASE_URL)) {
      rels.add(f.url.slice(BASE_URL.length));
    }
  });

  return [...rels];
}

async function uploadOne(rel) {
  const local = path.join(ROOT, rel.replace(/\//g, path.sep));
  if (!fs.existsSync(local)) {
    console.warn(`[qiniu] 跳过（本地不存在）: ${rel}`);
    return null;
  }
  const key = KEY_PREFIX + rel;
  const token = makeToken(key);
  const buf = fs.readFileSync(local);
  const form = new FormData();
  form.append('token', token);
  form.append('key', key);
  form.append('file', new Blob([buf]), path.basename(rel));
  const res = await fetch(QINIU_UPLOAD_URL, { method: 'POST', body: form });
  if (!res.ok) {
    throw new Error(`${rel} → HTTP ${res.status} ${await res.text().catch(() => '')}`);
  }
  return `${QINIU_DOMAIN}/${key}`;
}

async function main() {
  const rels = collectAssets();
  console.log(`[qiniu] 待上传 ${rels.length} 个文件 → bucket ${QINIU_BUCKET} (${KEY_PREFIX}*)`);

  const map = {};
  try { Object.assign(map, JSON.parse(fs.readFileSync(MAP_PATH, 'utf8'))); } catch (e) { /* 首次为空 */ }

  let done = 0;
  let fail = 0;
  const CONCURRENCY = 4;
  const queue = rels.filter((rel) => !map[rel]); // 已在映射里的跳过（覆盖上传场景删掉 map 重跑即可）
  console.log(`[qiniu] 其中 ${rels.length - queue.length} 个已有映射，跳过`);

  async function worker() {
    while (queue.length) {
      const rel = queue.shift();
      try {
        const url = await uploadOne(rel);
        if (url) map[rel] = url;
        done++;
        if (done % 20 === 0) console.log(`[qiniu] 进度 ${done}/${rels.length}`);
      } catch (e) {
        fail++;
        console.error(`[qiniu] 上传失败: ${e.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  fs.mkdirSync(path.dirname(MAP_PATH), { recursive: true });
  fs.writeFileSync(MAP_PATH, JSON.stringify(map, null, 2));
  console.log(`[qiniu] 完成：成功 ${done}，失败 ${fail}，映射已写入 ${path.relative(ROOT, MAP_PATH)}`);
  if (fail > 0) process.exitCode = 1;
}

main();
