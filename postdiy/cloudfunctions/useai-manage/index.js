const cloud = require('wx-server-sdk')
const crypto = require('crypto')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// CORS（管理后台网页走 HTTP 网关调用）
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

// 统一后台管理员鉴权（与 admin-auth.js / sleep-manage 一致）
const ADMIN_USER_ID = process.env.ADMIN_USER || '15160029349'
const ADMIN_PASSWORD = process.env.ADMIN_PASS || '123456'

function checkAdmin(body) {
  const { adminUserId, adminPassword } = body || {}
  return String(adminUserId || '') === ADMIN_USER_ID && String(adminPassword || '') === ADMIN_PASSWORD
}

const now = () => Date.now()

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

const COLS = {
  categories: 'useai_categories',
  prompts: 'useai_prompts'
}

function genId(prefix) {
  return prefix + Date.now().toString(36) + crypto.randomBytes(2).toString('hex')
}

async function removeById(col, id) {
  const r = await withCollection(col, () => db.collection(col).where({ id }).get())
  if (!r.data || !r.data.length) return false
  await db.collection(col).doc(r.data[0]._id).remove()
  return true
}

async function chunkAdd(col, items) {
  const CH = 20
  let ok = 0
  for (let i = 0; i < items.length; i += CH) {
    const part = items.slice(i, i + CH)
    const rs = await Promise.all(part.map(item =>
      withCollection(col, () => db.collection(col).add({ data: item }))
    ))
    ok += rs.length
  }
  return ok
}

// 导入数据校验与规范化：{ image:[{id,name,items:[...]}], chat:[...] }
// 原始 JSON 两个模式的分类/口令 id 存在重复（都叫 cat1/01），统一加模式前缀保证全局唯一
function normalizeImport(data) {
  const cats = []
  const prompts = []
  const t = Date.now()
  for (const mode of ['image', 'chat']) {
    const list = Array.isArray(data && data[mode]) ? data[mode] : []
    list.forEach((cat, ci) => {
      if (!cat || !cat.name) return
      const catId = mode + '-' + String(cat.id || genId('c'))
      cats.push({
        id: catId,
        mode,
        name: String(cat.name).trim(),
        sort: Number(cat.sort || ci) || 0,
        enabled: cat.enabled === false ? false : true,
        createdAt: t, updatedAt: t
      })
      ;(Array.isArray(cat.items) ? cat.items : []).forEach((p, pi) => {
        if (!p || !p.title || !p.text) return
        prompts.push({
          id: mode + '-' + String(p.id || genId('p')),
          mode,
          categoryId: catId,
          categoryName: String(cat.name).trim(),
          title: String(p.title).trim(),
          desc: String(p.desc || ''),
          text: String(p.text),
          sort: Number(p.sort || pi) || 0,
          createdAt: t, updatedAt: t
        })
      })
    })
  }
  return { cats, prompts }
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

  // 用户端公开读取：返回与旧版静态数据同构的 {image:[{id,name,items}], chat:[...]}
  if (action === 'catalog') {
    try {
      const [cats, cons] = await Promise.all([
        listAll('useai_categories'),
        listAll('useai_prompts')
      ])
      const out = {}
      for (const mode of ['image', 'chat']) {
        out[mode] = cats
          .filter(c => c.mode === mode && c.enabled !== false)
          .sort((a, b) => (a.sort || 0) - (b.sort || 0))
          .map(c => ({
            id: c.id,
            name: c.name,
            items: cons
              .filter(p => p.categoryId === c.id)
              .sort((a, b) => (a.sort || 0) - (b.sort || 0))
              .map(p => ({ id: p.id, title: p.title, desc: p.desc || '', text: p.text || '' }))
          }))
      }
      return response(true, out)
    } catch (e) {
      console.error('[useai-manage] catalog', e)
      return response(false, '读取数据失败: ' + e.message)
    }
  }

  // ===== 管理接口：需管理员鉴权 =====
  if (!checkAdmin(body)) return response(false, '账号或密码错误')

  try {
    switch (action) {
      case 'list': {
        const [cats, cons] = await Promise.all([
          listAll('useai_categories'),
          listAll('useai_prompts')
        ])
        return response(true, {
          categories: cats.sort((a, b) => (a.sort || 0) - (b.sort || 0) || (b.createdAt || 0) - (a.createdAt || 0)),
          prompts: cons.sort((a, b) => (a.sort || 0) - (b.sort || 0) || (b.createdAt || 0) - (a.createdAt || 0))
        })
      }

      case 'save': {
        const type = String(body.type || '')
        const col = COLS[type]
        if (!col) return response(false, '未知的类型: ' + type)
        const item = { ...(body.item || {}) }
        const id = String(item.id || '')
        delete item._id

        if (type === 'categories') {
          item.name = String(item.name || '').trim()
          if (!item.name) return response(false, '分类名称不能为空')
          item.mode = String(item.mode || 'image')
          item.sort = Number(item.sort) || 0
          item.enabled = item.enabled === false ? false : true
        } else {
          item.title = String(item.title || '').trim()
          item.text = String(item.text || '')
          if (!item.title) return response(false, '口令标题不能为空')
          if (!item.text.trim()) return response(false, '口令内容不能为空')
          item.mode = String(item.mode || 'image')
          item.categoryId = String(item.categoryId || '')
          if (!item.categoryId) return response(false, '请选择所属分类')
          item.sort = Number(item.sort) || 0
          item.desc = String(item.desc || '')
        }

        if (id) {
          const r = await withCollection(col, () => db.collection(col).where({ id }).get())
          if (!r.data || !r.data.length) return response(false, '记录不存在')
          await db.collection(col).doc(r.data[0]._id).update({ data: { ...item, id, updatedAt: now() } })
          // 分类改名时同步口令的分类名冗余字段
          if (type === 'categories') {
            const old = r.data[0]
            if (old.name !== item.name) {
              await withCollection('useai_prompts', () =>
                db.collection('useai_prompts').where({ categoryId: id })
                  .update({ data: { categoryName: item.name, updatedAt: now() } }))
            }
          }
          return response(true, { id })
        }
        item.id = genId(type === 'categories' ? 'c' : 'p')
        await withCollection(col, () => db.collection(col).add({ data: { ...item, createdAt: now(), updatedAt: now() } }))
        return response(true, { id: item.id })
      }

      case 'del': {
        const type = String(body.type || '')
        const col = COLS[type]
        if (!col) return response(false, '未知的类型: ' + type)
        const id = String(body.id || '')
        if (!id) return response(false, '缺少 id')
        if (type === 'categories') {
          const used = await listAll('useai_prompts', { categoryId: id })
          if (used.length) return response(false, '该分类下还有 ' + used.length + ' 条口令，请先删除或移动这些口令')
        }
        const ok = await removeById(col, id)
        return ok ? response(true, { id }) : response(false, '记录不存在')
      }

      case 'toggle': {
        // 分类启用/停用
        const id = String(body.id || '')
        const r = await withCollection('useai_categories', () => db.collection('useai_categories').where({ id }).get())
        if (!r.data || !r.data.length) return response(false, '记录不存在')
        const patch = { enabled: r.data[0].enabled === false, updatedAt: now() }
        await db.collection('useai_categories').doc(r.data[0]._id).update({ data: patch })
        return response(true, patch)
      }

      // 全量导入（不传 data 时使用内置种子数据）
      case 'import': {
        const raw = body.data || require('./seed-data.json')
        const { cats, prompts } = normalizeImport(raw)
        if (!cats.length) return response(false, '没有可导入的数据（需包含 image/chat 分类与口令）')
        // 清空后重写
        const olds = await Promise.all([listAll('useai_categories'), listAll('useai_prompts')])
        for (const d of olds[0]) await db.collection('useai_categories').doc(d._id).remove()
        for (const d of olds[1]) await db.collection('useai_prompts').doc(d._id).remove()
        const nc = await chunkAdd('useai_categories', cats)
        const np = await chunkAdd('useai_prompts', prompts)
        return response(true, { categories: nc, prompts: np })
      }

      default:
        return response(false, '未知 action: ' + action)
    }
  } catch (e) {
    console.error('[useai-manage] error', e)
    return response(false, '操作失败: ' + e.message)
  }
}
