const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// CORS 响应头（网页端烟花页/管理后台走 HTTP 网关读写）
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

// 存储位置：app_config 集合 doc 'firework'（与主配置 main 文档互不影响）
const DOC_ID = 'firework'
// 配置体积上限（防止误传超大 payload）
const MAX_CFG_BYTES = 200 * 1024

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

  const action = String(body.action || (body.config ? 'set' : 'get'))

  // 读取配置：公开（烟花页前台拉取）
  if (action === 'get') {
    try {
      const res = await db.collection('app_config').doc(DOC_ID).get()
      const doc = (res && res.data) || {}
      return response(true, { cfg: doc.cfg || null, updateTime: doc.updateTime || null })
    } catch (e) {
      // 文档不存在 = 尚未同步过云端配置
      return response(true, { cfg: null, updateTime: null })
    }
  }

  // 写入配置：管理员鉴权
  if (action === 'set') {
    const { adminUserId, adminPassword, cfg } = body
    if (!(String(adminUserId || '') === ADMIN_USER_ID && String(adminPassword || '') === ADMIN_PASSWORD)) {
      return response(false, '账号或密码错误')
    }
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) {
      return response(false, '配置格式错误，需为对象')
    }
    const json = JSON.stringify(cfg)
    if (json.length > MAX_CFG_BYTES) {
      return response(false, '配置过大（>200KB），请精简后重试')
    }
    try {
      await db.collection('app_config').doc(DOC_ID).set({
        data: { cfg, updateTime: db.serverDate() }
      })
      return response(true, { synced: true, updateTime: Date.now() })
    } catch (e) {
      const isCollectionNotExist =
        e.errCode === 'DATABASE_COLLECTION_NOT_EXIST' ||
        (e.message && (e.message.includes('collection not exists') || e.message.includes('DATABASE_COLLECTION_NOT_EXIST')))
      if (isCollectionNotExist) {
        try {
          await db.createCollection('app_config')
          await db.collection('app_config').doc(DOC_ID).set({
            data: { cfg, updateTime: db.serverDate() }
          })
          return response(true, { synced: true, updateTime: Date.now() })
        } catch (retryErr) {
          console.error('[firework-config] 重试失败:', retryErr)
        }
      }
      console.error('[firework-config] 保存失败:', e)
      return response(false, '保存失败，请稍后重试')
    }
  }

  return response(false, '未知操作')
}
