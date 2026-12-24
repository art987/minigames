const cloud = require('wx-server-sdk')
const crypto = require('crypto')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

// CORS 响应头
const HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
}

function response(success, dataOrMessage) {
  return {
    statusCode: 200,
    headers: HEADERS,
    body: JSON.stringify(
      success
        ? { success: true, data: dataOrMessage }
        : { success: false, message: dataOrMessage }
    )
  }
}

// 统一后台管理员鉴权（与 admin-auth.js 一致）
const ADMIN_USER_ID = process.env.FIREWORK_ADMIN_USER || '15160029349'
const ADMIN_PASSWORD = process.env.FIREWORK_ADMIN_PASS || '123456'

// ===== 七牛（华南 z2），存 posterbg 桶 firework/ 前缀 =====
const QINIU_AK = process.env.QINIU_ACCESS_KEY || '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
const QINIU_SK = process.env.QINIU_SECRET_KEY || 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'
const QINIU_BUCKET = process.env.QINIU_BUCKET || 'posterbg'
const QINIU_DOMAIN = 'https://7ncdn.peacelove.top'
const QINIU_UPLOAD_URL = 'https://up-z2.qiniup.com'

function qiniuSafe64(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_')
}

function makeQiniuToken(key) {
  const putPolicy = JSON.stringify({
    scope: `${QINIU_BUCKET}:${key}`,
    deadline: Math.floor(Date.now() / 1000) + 3600,
    fsizeLimit: 30 * 1024 * 1024,
    mimeLimit: 'audio/*;image/png;image/jpeg;image/webp;image/gif'
  })
  const encoded = qiniuSafe64(Buffer.from(putPolicy))
  const sign = qiniuSafe64(crypto.createHmac('sha1', QINIU_SK).update(encoded).digest())
  return `${QINIU_AK}:${sign}:${encoded}`
}

function fileUrl(key) {
  return `${QINIU_DOMAIN}/${key.split('/').map(encodeURIComponent).join('/')}`
}

exports.main = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: HEADERS, body: '' }
  }

  let body
  try {
    body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || event
  } catch (e) {
    return response(false, '参数解析失败')
  }

  const { adminUserId, adminPassword, key } = body || {}
  if (!(String(adminUserId || '') === ADMIN_USER_ID && String(adminPassword || '') === ADMIN_PASSWORD)) {
    return response(false, '账号或密码错误')
  }

  // key 必须在 firework/ 前缀下，且不允许路径穿越
  const safeKey = String(key || '').trim()
  if (!safeKey.startsWith('firework/') || safeKey.includes('..') || safeKey.length > 400) {
    return response(false, '非法的文件 key，必须以 firework/ 开头')
  }

  try {
    return response(true, {
      key: safeKey,
      token: makeQiniuToken(safeKey),
      uploadUrl: QINIU_UPLOAD_URL,
      fileUrl: fileUrl(safeKey)
    })
  } catch (e) {
    console.error('[firework-upload-token] error', e)
    return response(false, '签发失败: ' + e.message)
  }
}
