const cloud = require('wx-server-sdk')
const crypto = require('crypto')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// CORS 响应头（管理后台网页走 HTTP 网关调用）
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

// 统一后台管理员鉴权（与 admin-auth.js / poses-manage 一致）
const ADMIN_USER_ID = process.env.SLEEP_ADMIN_USER || '15160029349'
const ADMIN_PASSWORD = process.env.SLEEP_ADMIN_PASS || '123456'

function checkAdmin(body) {
  const { adminUserId, adminPassword } = body || {}
  return String(adminUserId || '') === ADMIN_USER_ID && String(adminPassword || '') === ADMIN_PASSWORD
}

// 集合不存在时自动创建后重试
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

async function listAll(name, where) {
  return withCollection(name, async () => {
    const MAX = 1000
    let all = []
    let offset = 0
    while (true) {
      let q = db.collection(name)
      if (where) q = q.where(where)
      const r = await q.skip(offset).limit(MAX).get()
      all = all.concat(r.data || [])
      if (!r.data || r.data.length < MAX) break
      offset += MAX
    }
    return all
  })
}

// 允许管理的集合
const COLS = {
  categories: 'sleep_categories',
  contents: 'sleep_contents',
  ambience: 'sleep_ambience',
  assets: 'sleep_assets'
}

function clean(item) {
  const c = { ...(item || {}) }
  delete c._id
  delete c.createdAt
  return c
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

  const { adminUserId, adminPassword, action } = body || {}

  // 用户端公开读取：仅返回已发布内容
  if (action === 'catalog') {
    try {
      const [cats, cons, amb, st] = await Promise.all([
        listAll('sleep_categories'),
        listAll('sleep_contents'),
        listAll('sleep_ambience'),
        withCollection('sleep_settings', () => db.collection('sleep_settings').limit(1).get()).catch(() => ({ data: [] }))
      ])
      const settings = (st.data && st.data[0]) || { siteName: '夜曲', siteDesc: '为每一个夜晚准备温柔的声音。' }
      return response(true, {
        categories: cats.filter(c => c.enabled !== false).sort((a, b) => (a.sort || 0) - (b.sort || 0)),
        contents: cons
          .filter(c => c.status === 'published')
          .sort((a, b) => (a.sort || 0) - (b.sort || 0) || (b.createdAt || 0) - (a.createdAt || 0)),
        ambience: amb.filter(a => a.enabled !== false),
        settings
      })
    } catch (e) {
      console.error('[sleep-manage] catalog', e)
      return response(false, '读取内容失败: ' + e.message)
    }
  }

  // ===== 管理接口：需管理员鉴权 =====
  if (!checkAdmin(body)) return response(false, '账号或密码错误')

  try {
    switch (action) {
      case 'list': {
        const type = String(body.type || 'all')
        const out = {}
        const types = type === 'all' ? Object.keys(COLS) : [type]
        for (const t of types) {
          if (!COLS[t]) return response(false, '未知的类型: ' + t)
          out[t] = (await listAll(COLS[t])).sort((a, b) => (a.sort || 0) - (b.sort || 0) || (b.createdAt || 0) - (a.createdAt || 0))
        }
        if (types.includes('categories') || type === 'all') {
          const st = await withCollection('sleep_settings', () => db.collection('sleep_settings').limit(1).get()).catch(() => ({ data: [] }))
          out.settings = (st.data && st.data[0]) || { siteName: '夜曲', siteDesc: '为每一个夜晚准备温柔的声音。' }
        }
        return response(true, out)
      }

      case 'save': {
        const type = String(body.type || '')
        const col = COLS[type]
        if (!col) return response(false, '未知的类型: ' + type)
        const item = clean(body.item)
        const id = body.item && body.item._id
        // 标题/名称校验仅对新建强制；按 id 补字段更新（如回填 textUrl）不强制
        if (type === 'contents' && !id && !String(item.title || '').trim()) return response(false, '内容标题不能为空')
        if (type === 'categories' && !id && !String(item.name || '').trim()) return response(false, '分类名称不能为空')
        if (type === 'ambience' && !id && !String(item.name || '').trim()) return response(false, '环境音名称不能为空')
        if (id) {
          await withCollection(col, () => db.collection(col).doc(id).update({ data: { ...item, updatedAt: now() } }))
          // 分类改名时同步内容的分类名冗余字段
          if (type === 'categories') {
            const old = await db.collection(col).doc(id).get().catch(() => ({ data: null }))
            const oldName = old.data && old.data.name
            if (oldName && item.name && oldName !== item.name) {
              await withCollection('sleep_contents', () =>
                db.collection('sleep_contents').where({ categoryId: id }).update({ data: { categoryName: item.name, updatedAt: now() } }))
            }
          }
          return response(true, { _id: id })
        }
        const r = await withCollection(col, () => db.collection(col).add({ data: { ...item, createdAt: now(), updatedAt: now() } }))
        return response(true, { _id: r._id })
      }

      case 'del': {
        const type = String(body.type || '')
        const col = COLS[type]
        if (!col) return response(false, '未知的类型: ' + type)
        const id = String(body.id || '')
        if (!id) return response(false, '缺少 id')
        if (type === 'categories') {
          const used = await listAll('sleep_contents', { categoryId: id })
          if (used.length) return response(false, '该分类下还有 ' + used.length + ' 条内容，请先调整内容所属分类')
        }
        await withCollection(col, () => db.collection(col).doc(id).remove())
        return response(true, { id })
      }

      case 'toggle': {
        const type = String(body.type || '')
        const col = COLS[type]
        if (!col) return response(false, '未知的类型: ' + type)
        const id = String(body.id || '')
        const r = await db.collection(col).doc(id).get().catch(() => ({ data: null }))
        if (!r.data) return response(false, '记录不存在')
        let patch
        if (type === 'contents') {
          // published → offline → published；draft → published
          const s = r.data.status
          patch = { status: s === 'published' ? 'offline' : 'published' }
        } else {
          patch = { enabled: r.data.enabled === false }
        }
        await db.collection(col).doc(id).update({ data: { ...patch, updatedAt: now() } })
        return response(true, patch)
      }

      case 'settings.save': {
        const data = { siteName: String(body.siteName || '夜曲'), siteDesc: String(body.siteDesc || ''), updatedAt: now() }
        const st = await withCollection('sleep_settings', () => db.collection('sleep_settings').limit(1).get())
        if (st.data && st.data[0]) {
          await db.collection('sleep_settings').doc(st.data[0]._id).update({ data })
          return response(true, { _id: st.data[0]._id })
        }
        const r = await db.collection('sleep_settings').add({ data: { ...data, createdAt: now() } })
        return response(true, { _id: r._id })
      }

      default:
        return response(false, '未知 action: ' + action)
    }
  } catch (e) {
    console.error('[sleep-manage] error', e)
    return response(false, '操作失败: ' + e.message)
  }
}
