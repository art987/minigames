#!/usr/bin/env node
/**
 * 批量生成视频封面（抽帧）并上传 R2 + 回写数据库
 *
 * 用法：
 *   node gen-thumbs.js              # 只处理没有封面的视频（可断点续跑）
 *   node gen-thumbs.js --force      # 强制重新生成所有封面
 *   node gen-thumbs.js --dry-run    # 只列出将要处理的视频
 *
 * 依赖：ffmpeg（可用 FFMPEG 环境变量指定路径）、.env 中的 R2 配置
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const dotenv = require('dotenv');

dotenv.config();

const API = 'https://api.peacelove.top';
const AUTH = { adminUserId: '15160029349', adminPassword: '123456' };
const LOCAL_VIDEOS = path.resolve(__dirname, 'videos');          // 本地原始视频目录
const THUMB_STATE = path.resolve(__dirname, 'thumb-state.json'); // 断点续跑状态（已在 .gitignore）
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const CONCURRENCY = parseInt(process.env.CONCURRENCY || '3');
const SEEK = 3; // 抽帧位置（秒），视频短于该位置时退回首帧

const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const DRY = args.includes('--dry-run');

if (!process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY || !process.env.R2_ENDPOINT || !process.env.R2_BUCKET_NAME) {
  console.error('❌ 缺少 R2 配置，请检查 .env');
  process.exit(1);
}

const s3 = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

const call = async (fn, body) => {
  const r = await fetch(`${API}/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...AUTH, ...body }),
  });
  const j = await r.json();
  if (!j.success) throw new Error(j.message || 'API 调用失败');
  return j.data;
};

const loadState = () => {
  try { return JSON.parse(fs.readFileSync(THUMB_STATE, 'utf8')); } catch (e) { return {}; }
};
const saveState = (st) => fs.writeFileSync(THUMB_STATE, JSON.stringify(st));

function runFfmpeg(input, output, seek) {
  return new Promise((resolve) => {
    // -ss 放在 -i 前（快速定位），scale=480:-2 统一宽度 480，-q:v 5 高质量 JPEG
    execFile(FFMPEG, ['-y', '-ss', String(seek), '-i', input, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '5', output],
      { timeout: 60000, windowsHide: true }, (err) => resolve(!err));
  });
}

// 从 r2Url 推导公开访问前缀
function r2BaseOf(rec) {
  if (rec.r2Url && rec.fileKey && rec.r2Url.endsWith(rec.fileKey)) {
    return rec.r2Url.slice(0, rec.r2Url.length - rec.fileKey.length);
  }
  return process.env.R2_PUBLIC_BASE || 'https://pub-30c6f2f6d33a4cf0b874265d80d1e682.r2.dev/';
}

async function processOne(rec, tmpDir) {
  const rel = String(rec.fileKey || '').replace(/^(cnpv\/)?videos\//, '');
  if (!rel || rec.type === 'i' || rec.type === 'x') return { skip: true }; // 图片/文本卡片无封面
  const thumbKey = `cnpv/thumbs/${rel.replace(/\.[^.]+$/, '')}.jpg`;

  // 源视频：优先本地（若还在），否则从 R2 下载（该 ffmpeg 构建不支持非 ASCII 路径，统一用 ASCII 临时名）
  const tin = path.join(tmpDir, 'in.mp4');
  const tmpOut = path.join(tmpDir, 'out.jpg');
  const local = path.join(LOCAL_VIDEOS, rel);
  if (fs.existsSync(local)) {
    fs.copyFileSync(local, tin);
  } else if (rec.r2Url) {
    const res = await fetch(rec.r2Url);
    if (!res.ok) return { fail: 'R2 下载失败 ' + res.status };
    fs.writeFileSync(tin, Buffer.from(await res.arrayBuffer()));
  } else {
    return { skip: true, reason: '找不到源文件' };
  }

  // 抽帧：先取第 3 秒，失败（视频太短/定位失败）退回首帧
  let ok = await runFfmpeg(tin, tmpOut, SEEK);
  if (!ok) ok = await runFfmpeg(tin, tmpOut, 0);
  if (!ok || !fs.existsSync(tmpOut)) return { fail: '抽帧失败' };

  const body = await fs.promises.readFile(tmpOut);
  await s3.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: thumbKey,
    Body: body,
    ContentType: 'image/jpeg',
  }));
  const thumbUrl = r2BaseOf(rec) + thumbKey;
  await call('cnpv-manage', { action: 'updateVideo', actionData: { id: rec._id, thumbUrl } });
  return { ok: true, size: body.length };
}

async function main() {
  const all = await call('cnpv-manage', { action: 'listAllVideos', actionData: {} });
  const vids = all.filter(v => v.type !== 'i');
  const state = loadState();
  const targets = vids.filter(v => FORCE || (!v.thumbUrl && !state[v._id]));

  console.log(`========================================`);
  console.log(`  视频封面批量生成（抽帧 → R2 → 数据库）`);
  console.log(`========================================`);
  console.log(`视频总数: ${vids.length}，待处理: ${targets.length}（${FORCE ? '强制模式' : '增量模式'}）`);
  if (DRY) {
    targets.forEach(v => console.log(`  [待处理] ${v.fileKey}`));
    console.log('dry-run 结束，未实际处理');
    return;
  }
  if (!targets.length) { console.log('✅ 所有视频都已有封面'); return; }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cnpv-thumb-'));
  let done = 0, failed = 0, totalBytes = 0;

  const queue = [...targets];
  const worker = async () => {
    while (queue.length) {
      const rec = queue.shift();
      try {
        const r = await processOne(rec, tmpDir);
        if (r.skip) { console.log(`  ⏭ 跳过 ${rec.fileKey}${r.reason ? '（' + r.reason + '）' : ''}`); state[rec._id] = 'skip'; }
        else if (r.fail) { console.log(`  ❌ ${rec.fileKey} - ${r.fail}`); failed++; continue; } // 失败不记状态，下次重试
        else { done++; totalBytes += r.size; console.log(`  ✅ ${rec.fileKey} (${(r.size / 1024).toFixed(0)}KB) [${done + failed}/${targets.length}]`); state[rec._id] = 'ok'; }
      } catch (e) {
        console.log(`  ❌ ${rec.fileKey} - ${e.message}`);
        failed++;
        continue;
      }
      saveState(state);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  fs.rmSync(tmpDir, { recursive: true, force: true });

  console.log('========================================');
  console.log(`完成：成功 ${done}，失败 ${failed}，共上传 ${(totalBytes / 1024 / 1024).toFixed(2)}MB`);
  if (failed) console.log('失败的可直接重跑本脚本继续（失败项未记录状态）');
}

main().catch(e => { console.error('运行出错:', e.message); process.exit(1); });
