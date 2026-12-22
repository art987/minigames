#!/usr/bin/env node
/**
 * 代言人成片视频处理：压缩（faststart）→ 提取首帧海报 → 双写上传（R2 主源 + 七牛备用源）
 *
 * 用法：node tools/cnpv/upload-spokes-video.js "C:\Users\ThinkPad\Desktop\999.mp4"
 * 依赖：tools/cnpv/node_modules 的 @aws-sdk/client-s3、qiniu、dotenv；系统 imageio-ffmpeg（python）
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const qiniu = require('qiniu');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../../.env') });

const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_BUCKET = process.env.R2_BUCKET_NAME;
const R2_ENDPOINT = process.env.R2_ENDPOINT;
const R2_PUBLIC_BASE = 'https://pub-30c6f2f6d33a4cf0b874265d80d1e682.r2.dev';
const QINIU_AK = process.env.QINIU_ACCESS_KEY;
const QINIU_SK = process.env.QINIU_SECRET_KEY;

const VIDEO_KEY = 'vip-video/v1/spokes.mp4';
const POSTER_KEY = 'vip-video/v1/spokes-poster.jpg';
const TMP = path.join(require('os').tmpdir(), 'vip-voice-merge');
fs.mkdirSync(TMP, { recursive: true });

const ffmpeg = (() => {
  const out = execFileSync('python', ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'], { encoding: 'utf8' });
  return out.trim();
})();

function compress(src) {
  const out = path.join(TMP, 'spokes.mp4');
  // 720x1080 保持原分辨率；CRF 26 + 900k 上限控制体积；faststart 让流式播放秒起
  execFileSync(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-i', src,
    '-c:v', 'libx264', '-crf', '26', '-maxrate', '900k', '-bufsize', '1800k', '-preset', 'medium',
    '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', out], { stdio: 'inherit' });
  return out;
}

function makePoster(video) {
  const out = path.join(TMP, 'spokes-poster.jpg');
  execFileSync(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-ss', '0.5', '-i', video,
    '-frames:v', '1', '-q:v', '3', out]);
  return out;
}

function r2Upload(file, key, contentType) {
  const s3 = new S3Client({
    region: 'auto',
    endpoint: R2_ENDPOINT,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  });
  return s3.send(new PutObjectCommand({
    Bucket: R2_BUCKET, Key: key, Body: fs.readFileSync(file), ContentType: contentType,
  }));
}

function qiniuUpload(file, key, contentType) {
  // qiniu SDK FormUploader 分区对象异常，改用原生 HMAC token + https 表单上传（up-z2 华南）
  const mac = new qiniu.auth.digest.Mac(QINIU_AK, QINIU_SK);
  const putPolicy = new qiniu.rs.PutPolicy({ scope: `posterbg:${key}`, expires: 3600 });
  const token = putPolicy.uploadToken(mac);
  const boundary = 'qiniu-' + crypto.randomUUID();
  const data = fs.readFileSync(file);
  const body = [];
  for (const [k, v] of [['token', token], ['key', key]]) {
    body.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  }
  body.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="file"\r\nContent-Type: ${contentType}\r\n\r\n`));
  body.push(data);
  body.push(Buffer.from(`\r\n--${boundary}--\r\n`));
  return fetch('https://up-z2.qiniup.com', {
    method: 'POST',
    headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
    body: Buffer.concat(body),
  }).then(async (res) => {
    const text = await res.text();
    if (res.status !== 200) throw new Error(`七牛上传失败 ${res.status}: ${text}`);
    return text;
  });
}

async function main() {
  const src = process.argv[2];
  if (!src || !fs.existsSync(src)) {
    console.error('用法: node tools/cnpv/upload-spokes-video.js <视频路径>');
    process.exit(1);
  }
  console.log('压缩中…');
  const video = compress(src);
  console.log(`压缩完成: ${(fs.statSync(video).size / 1024 / 1024).toFixed(1)}MB`);
  const poster = makePoster(video);
  console.log(`首帧海报: ${Math.round(fs.statSync(poster).size / 1024)}KB`);

  console.log('上传 R2（主源）…');
  await r2Upload(video, VIDEO_KEY, 'video/mp4');
  await r2Upload(poster, POSTER_KEY, 'image/jpeg');
  console.log(`R2 OK -> ${R2_PUBLIC_BASE}/${VIDEO_KEY}`);

  console.log('上传七牛（备用源）…');
  await qiniuUpload(video, VIDEO_KEY, 'video/mp4');
  await qiniuUpload(poster, POSTER_KEY, 'image/jpeg');
  console.log(`七牛 OK -> https://7ncdn.peacelove.top/${VIDEO_KEY}`);
  console.log('DONE');
}

main().catch((e) => { console.error('FAIL:', e.message || e); process.exit(1); });
