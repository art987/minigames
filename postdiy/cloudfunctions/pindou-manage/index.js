const cloud = require('wx-server-sdk')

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

// ===== 独立后台密码（与拼豆工具其他系统无关，可被环境变量覆盖） =====
const ADMIN_USER = process.env.PINDOU_ADMIN_USER || 'samlawer'
const ADMIN_PASS = process.env.PINDOU_ADMIN_PASS || '198610'

function checkAdmin(body) {
  const { adminUserId, adminPassword } = body || {}
  return String(adminUserId || '') === ADMIN_USER && String(adminPassword || '') === ADMIN_PASS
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

async function addDoc(collection, data) {
  return withCollection(collection, async () => {
    const r = await db.collection(collection).add({ data })
    return r._id
  })
}

async function updateDoc(collection, id, data) {
  return withCollection(collection, () =>
    db.collection(collection).doc(id).update({ data: { ...data, updatedAt: now() } }))
}

async function removeDoc(collection, id) {
  return withCollection(collection, () => db.collection(collection).doc(id).remove())
}

async function listAll(collection, where) {
  return withCollection(collection, async () => {
    const MAX = 1000
    let all = []
    let offset = 0
    // wx-server-sdk 单次 get 上限 1000，翻页取全量
    while (true) {
      let q = db.collection(collection)
      if (where) q = q.where(where)
      const r = await q.skip(offset).limit(MAX).get()
      all = all.concat(r.data || [])
      if (!r.data || r.data.length < MAX) break
      offset += MAX
    }
    return all
  })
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

  if (!checkAdmin(body)) {
    return response(false, '账号或密码错误')
  }

  const { action, actionData } = body || {}

  try {
    switch (action) {
      // ---------- 验证登录 ----------
      case 'verify':
        return response(true, { ok: true })

      // ---------- 分类 ----------
      case 'listCategories':
        return response(true, await listAll('pindou_categories'))
      case 'addCategory':
        return response(true, await addDoc('pindou_categories', {
          name: String(actionData.name || '').trim().slice(0, 30) || '未命名分类',
          order: Number(actionData.order) || 0,
          createdAt: now(), updatedAt: now()
        }))
      case 'updateCategory': {
        // 按需合并：只更新调用方传入的字段，避免部分更新时清空其它字段
        const catPatch = {}
        if (actionData.name != null) catPatch.name = String(actionData.name).trim().slice(0, 30) || '未命名分类'
        if (actionData.order != null) catPatch.order = Number(actionData.order) || 0
        return response(true, await updateDoc('pindou_categories', actionData.id, catPatch))
      }
      case 'deleteCategory': {
        // 分类删除：其下方案归属清空（方案记录保留）
        const projs = await listAll('pindou_projects', { categoryId: actionData.id })
        await withCollection('pindou_projects', () =>
          Promise.all(projs.map(p => db.collection('pindou_projects').doc(p._id)
            .update({ data: { categoryId: '', updatedAt: now() } }))))
        return response(true, await removeDoc('pindou_categories', actionData.id))
      }
      // 分类整体排序（[{id, order}]）
      case 'reorderCategories': {
        const list = Array.isArray(actionData.list) ? actionData.list : []
        await withCollection('pindou_categories', () =>
          Promise.all(list.map(it => db.collection('pindou_categories').doc(it.id)
            .update({ data: { order: Number(it.order) || 0, updatedAt: now() } }))))
        return response(true, { reordered: list.length })
      }

      // ---------- 方案 ----------
      // 全量方案（含私有），keyword 按名称过滤；附分类名
      case 'listProjects': {
        const all = await listAll('pindou_projects', {})
        const cats = await listAll('pindou_categories', {})
        const catName = Object.fromEntries(cats.map(c => [c._id, c.name]))
        const kw = String((actionData && actionData.keyword) || '').trim().toLowerCase()
        const hits = all
          .filter(p => !kw || String(p.name || '').toLowerCase().includes(kw) || String(p.id || '').toLowerCase().includes(kw))
          .sort((a, b) => (a.order || 0) - (b.order || 0) || (b.updatedAt || 0) - (a.updatedAt || 0))
          .slice(0, 500)
          .map(p => ({
            _id: p._id, id: p.id, name: p.name, intro: p.intro || '',
            categoryId: p.categoryId || '', categoryName: catName[p.categoryId] || '',
            order: p.order || 0, online: !!p.online, uploaded: !!p.uploaded,
            time: p.time || 0, cols: p.cols || 0, rows: p.rows || 0,
            colorCount: p.colorCount || 0, thumbUrl: p.thumbUrl || '', fileUrl: p.fileUrl || ''
          }))
        return response(true, hits)
      }
      case 'getProjectMeta': {
        const docs = await withCollection('pindou_projects', () =>
          db.collection('pindou_projects').doc(actionData._id).get())
        const p = docs.data || {}
        return response(true, {
          _id: p._id, id: p.id, name: p.name, intro: p.intro || '',
          categoryId: p.categoryId || '', order: p.order || 0,
          online: !!p.online, uploaded: !!p.uploaded,
          time: p.time || 0, cols: p.cols || 0, rows: p.rows || 0,
          colorCount: p.colorCount || 0, thumbUrl: p.thumbUrl || '', fileUrl: p.fileUrl || ''
        })
      }
      case 'updateProject': {
        // 按需合并：只更新调用方传入的字段，避免部分更新时清空其它字段
        const doc = await withCollection('pindou_projects', () =>
          db.collection('pindou_projects').doc(actionData._id).get())
        if (!doc.data) throw new Error('方案不存在')
        const patch = {}
        if (actionData.name != null) patch.name = String(actionData.name).trim().slice(0, 60) || '未命名方案'
        if (actionData.intro != null) patch.intro = String(actionData.intro).slice(0, 500)
        if (actionData.categoryId != null) patch.categoryId = actionData.categoryId
        if (actionData.order != null) patch.order = Number(actionData.order) || 0
        if (actionData.online != null) patch.online = !!actionData.online
        return response(true, await updateDoc('pindou_projects', actionData._id, patch))
      }
      // 方案整体排序（[{id(文档_id), order}]）
      case 'reorderProjects': {
        const list = Array.isArray(actionData.list) ? actionData.list : []
        await withCollection('pindou_projects', () =>
          Promise.all(list.map(it => db.collection('pindou_projects').doc(it.id)
            .update({ data: { order: Number(it.order) || 0, updatedAt: now() } }))))
        return response(true, { reordered: list.length })
      }
      case 'deleteProject':
        return response(true, await removeDoc('pindou_projects', actionData._id))

      default:
        return response(false, '未知 action: ' + action)
    }
  } catch (e) {
    console.error('[pindou-manage] error', action, e)
    return response(false, '操作失败: ' + e.message)
  }
}
