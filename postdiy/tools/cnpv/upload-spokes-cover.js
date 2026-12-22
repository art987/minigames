#!/usr/bin/env node
/**
 * 代言人视频封面图上传：双写（R2 主源 + 七牛备用源）
 * 用法：node tools/cnpv/upload-spokes-cover.js <图片路径>
 * 说明：key 固定 vip-video/v1/spokes-cover.jpg（新 key，不覆盖旧资源）
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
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

const COVER_KEY = 'vip-video/v1/spokes-cover.jpg';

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
    console.error('用法: node tools/cnpv/upload-spokes-cover.js <图片路径>');
    process.exit(1);
  }
  await r2Upload(src, COVER_KEY, 'image/jpeg');
  console.log(`R2 OK -> ${R2_PUBLIC_BASE}/${COVER_KEY}`);
  await qiniuUpload(src, COVER_KEY, 'image/jpeg');
  console.log(`七牛 OK -> https://7ncdn.peacelove.top/${COVER_KEY}`);
  console.log('DONE');
}

main().catch((e) => { console.error('FAIL:', e.message || e); process.exit(1); });
