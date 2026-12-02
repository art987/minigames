const cloud = require('wx-server-sdk')
const crypto = require('crypto')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// CORS 响应头（工具页走 HTTP 网关调用）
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

// 独立后台密码（与 pindou-manage 一致，可被环境变量覆盖）
const ADMIN_USER = process.env.PINDOU_ADMIN_USER || 'samlawer'
const ADMIN_PASS = process.env.PINDOU_ADMIN_PASS || '198610'

// ===== 七牛（华南 z2） =====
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
    deadline: Math.floor(Date.now() / 1000) + 3600
  })
  const encoded = qiniuSafe64(Buffer.from(putPolicy))
  const sign = qiniuSafe64(crypto.createHmac('sha1', QINIU_SK).update(encoded).digest())
  return `${QINIU_AK}:${sign}:${encoded}`
}

function fileUrl(key) {
  return `${QINIU_DOMAIN}/${key.split('/').map(encodeURIComponent).join('/')}`
}

// 七牛管理凭证（QBox 签名，用于 fusion 缓存刷新 API）
function qiniuManageSign(pathAndQuery) {
  const sign = qiniuSafe64(crypto.createHmac('sha1', QINIU_SK).update(pathAndQuery + '\n').digest())
  return `QBox ${QINIU_AK}:${sign}`
}

// 覆盖上传后 URL 不变，CDN 边缘节点会继续返回旧缓存（默认缓存一年）：
// 保存/覆盖完成后主动刷新 CDN 缓存，保证商城立即拿到最新版本。刷新失败不阻断保存。
async function cdnRefresh(urls) {
  try {
    const r = await fetch('https://fusion.qiniuapi.com/v2/tune/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: qiniuManageSign('/v2/tune/refresh') },
      body: JSON.stringify({ urls })
    })
    if (!r.ok) console.error('[pindou-upload-token] cdn refresh http', r.status, await r.text().catch(() => ''))
  } catch (e) {
    console.error('[pindou-upload-token] cdn refresh fail', e.message)
  }
}

async function withCollection(name, fn) {
  try {
    return await fn()
  } catch (e) {
    const notExist =
      e.errCode === 'DATABASE_COLLECTION_NOT_EXIST' ||
      (e.message && (e.message.includes('collection not exists') || e.message.includes('DATABASE_COLLECTION_NOT_EXIST')))
    if (!notExist) throw e
    await db.createCollection(name)
    return await fn()
  }
}

const now = () => Date.now()

// 与 pindou-manage 一致的辅助：全量拉取（分页兜底）与新增文档
async function listAll(name, where) {
  const MAX = 1000
  const batch = await withCollection(name, () =>
    where ? db.collection(name).where(where).limit(MAX).get() : db.collection(name).limit(MAX).get())
  return batch.data
}
async function addDoc(name, data) {
  const res = await withCollection(name, () => db.collection(name).add({ data }))
  return { id: data.id || (res && res._id) || '', ...data }
}

// 方案的两组文件 key
function projKeys(id) {
  return { projKey: `pindou/proj/${id}.json`, thumbKey: `pindou/thumb/${id}.jpg` }
}

function issueTokens(id) {
  const { projKey, thumbKey } = projKeys(id)
  return {
    id,
    projKey,
    thumbKey,
    projToken: makeQiniuToken(projKey),
    thumbToken: makeQiniuToken(thumbKey),
    uploadUrl: QINIU_UPLOAD_URL,
    projUrl: fileUrl(projKey),
    thumbUrl: fileUrl(thumbKey)
  }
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

  const { action } = body || {}

  try {
    // ---------- 公开：新建方案档（工具页「保存方案」），默认私有 ----------
    // 任何人保存的方案默认私有；勾选「推送到商城」时直接 online=true
    if (action === 'createProject') {
      const id = 'pb' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
      const name = String(body.name || '未命名方案').trim().slice(0, 60) || '未命名方案'
      await withCollection('pindou_projects', () => db.collection('pindou_projects').add({
        data: {
          id,
          name,
          intro: String(body.intro || '').slice(0, 500),
          categoryId: String(body.categoryId || ''),
          order: 0,
          online: !!body.online,     // 默认私有；勾选推送商城时由前端传 true
          uploaded: false,
          time: Number(body.time) || now(),
          cols: Number(body.cols) || 0,
          rows: Number(body.rows) || 0,
          colorCount: Number(body.colorCount) || 0,
          thumbUrl: '',
          fileUrl: '',
          createdAt: now(), updatedAt: now()
        }
      }))
      return response(true, issueTokens(id))
    }

    // ---------- 公开：创建自定义分类（保存方案弹窗里随时新建，同名去重） ----------
    if (action === 'createCategory') {
      const name = String(body.name || '').trim().slice(0, 30)
      if (!name) return response(false, '分类名称不能为空')
      const cats = await listAll('pindou_categories')
      const dup = cats.find(c => c.name === name)
      if (dup) return response(true, { id: dup.id, name: dup.name, existed: true })
      const added = await addDoc('pindou_categories', { name, order: 0, createdAt: now(), updatedAt: now() })
      return response(true, added)
    }

    // ---------- 公开：为自己的方案重取上传凭证（「保存修改」覆盖原文件） ----------
    if (action === 'tokenForProject') {
      const id = String(body.id || '').trim()
      if (!id) return response(false, 'id 缺失')
      const docs = await withCollection('pindou_projects', () =>
        db.collection('pindou_projects').where({ id }).limit(1).get())
      if (!docs.data.length) return response(false, '方案不存在')
      return response(true, issueTokens(id))
    }

    // ---------- 公开：上传完成后回写元信息 ----------
    if (action === 'commitProject') {
      const id = String(body.id || '').trim()
      if (!id) return response(false, 'id 缺失')
      const docs = await withCollection('pindou_projects', () =>
        db.collection('pindou_projects').where({ id }).limit(1).get())
      if (!docs.data.length) return response(false, '方案不存在')
      const patch = { uploaded: true, updatedAt: now() }
      if (body.projUrl) patch.fileUrl = String(body.projUrl).slice(0, 600)
      if (body.thumbUrl) patch.thumbUrl = String(body.thumbUrl).slice(0, 600)
      if (body.name != null) patch.name = String(body.name).trim().slice(0, 60) || '未命名方案'
      if (body.intro != null) patch.intro = String(body.intro).slice(0, 500)
      if (body.categoryId != null) patch.categoryId = String(body.categoryId)
      if (body.online != null) patch.online = !!body.online
      if (body.cols != null) patch.cols = Number(body.cols) || 0
      if (body.rows != null) patch.rows = Number(body.rows) || 0
      if (body.colorCount != null) patch.colorCount = Number(body.colorCount) || 0
      await withCollection('pindou_projects', () =>
        db.collection('pindou_projects').doc(docs.data[0]._id).update({ data: patch }))
      // 刷新该方案相关文件的 CDN 缓存
      const refreshUrls = []
      const old = docs.data[0]
      refreshUrls.push(patch.fileUrl || old.fileUrl, patch.thumbUrl || old.thumbUrl)
      await cdnRefresh(refreshUrls.filter(Boolean))
      return response(true, { committed: true })
    }

    // ---------- 后台：为任意 pindou/ key 签发上传凭证（管理后台导入用） ----------
    const { adminUserId, adminPassword, key } = body || {}
    if (!(String(adminUserId || '') === ADMIN_USER && String(adminPassword || '') === ADMIN_PASS)) {
      return response(false, '账号或密码错误')
    }

    const safeKey = String(key || '').trim()
    if (!safeKey.startsWith('pindou/') || safeKey.includes('..') || safeKey.length > 400) {
      return response(false, '非法的文件 key，必须以 pindou/ 开头')
    }

    return response(true, {
      key: safeKey,
      token: makeQiniuToken(safeKey),
      uploadUrl: QINIU_UPLOAD_URL,
      fileUrl: fileUrl(safeKey)
    })
  } catch (e) {
    console.error('[pindou-upload-token] error', action, e)
    return response(false, '操作失败: ' + e.message)
  }
}
