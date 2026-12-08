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

// 统一后台管理员鉴权（与 admin-auth.js / save-app-config 一致）
const ADMIN_USER_ID = '15160029349'
const ADMIN_PASSWORD = '123456'

function checkAdmin(body) {
  const { adminUserId, adminPassword } = body || {}
  return String(adminUserId || '') === ADMIN_USER_ID && String(adminPassword || '') === ADMIN_PASSWORD
}

// ===== 七牛（华南 z2），仅用于删除 poses/ 前缀下的原图 =====
const QINIU_AK = process.env.QINIU_ACCESS_KEY || '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
const QINIU_SK = process.env.QINIU_SECRET_KEY || 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'
const QINIU_BUCKET = process.env.QINIU_BUCKET || 'posterbg'
const QINIU_DOMAIN = 'https://7ncdn.peacelove.top'

function qiniuSafe64(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_')
}

function qiniuManageSign(pathAndQuery) {
  const sign = qiniuSafe64(crypto.createHmac('sha1', QINIU_SK).update(pathAndQuery + '\n').digest())
  return `QBox ${QINIU_AK}:${sign}`
}

// 从七牛原图 URL 提取 key，仅允许 poses/ 前缀（防误删其它资源）
function keyFromImageUrl(url) {
  const s = String(url || '')
  if (!s.startsWith(QINIU_DOMAIN + '/')) return ''
  const key = decodeURIComponent(s.slice(QINIU_DOMAIN.length + 1).split('?')[0])
  if (!key.startsWith('poses/') || key.includes('..')) return ''
  return key
}

// 删除七牛对象；612（文件不存在）视为成功
async function qiniuDelete(key) {
  const entry = qiniuSafe64(Buffer.from(`${QINIU_BUCKET}:${key}`))
  const path = `/delete/${entry}`
  try {
    const r = await fetch('http://rs.qbox.me' + path, {
      method: 'POST',
      headers: { Authorization: qiniuManageSign(path) }
    })
    if (!r.ok && r.status !== 612) {
      console.error('[poses-manage] qiniu delete fail', key, r.status, await r.text().catch(() => ''))
      return false
    }
    return true
  } catch (e) {
    console.error('[poses-manage] qiniu delete error', key, e.message)
    return false
  }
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

// ---------- 字段规整 ----------

function catFields(body, patch) {
  if (body.name != null) {
    const name = String(body.name).trim().slice(0, 30)
    if (!name) throw new Error('分类名称不能为空')
    patch.name = name
  }
  if (body.description != null) patch.description = String(body.description).trim().slice(0, 200)
  if (body.cover != null) patch.cover = String(body.cover).trim().slice(0, 600)
  if (body.sort != null) patch.sort = Number(body.sort) || 0
  if (body.enabled != null) patch.enabled = !!body.enabled
}

function groupFields(body, patch) {
  if (body.name != null) {
    const name = String(body.name).trim().slice(0, 30)
    if (!name) throw new Error('分组名称不能为空')
    patch.name = name
  }
  if (body.categoryId != null) {
    const cid = String(body.categoryId || '').trim()
    if (!cid) throw new Error('所属分类不能为空')
    patch.categoryId = cid
  }
  if (body.sort != null) patch.sort = Number(body.sort) || 0
  if (body.enabled != null) patch.enabled = !!body.enabled
  if (body.cover != null) patch.cover = String(body.cover).trim().slice(0, 600)
}

function imageFields(body, patch) {
  if (body.name != null) patch.name = String(body.name).trim().slice(0, 100) || '未命名'
  if (body.imageUrl != null) {
    const url = String(body.imageUrl).trim().slice(0, 600)
    if (!/^https:\/\//.test(url)) throw new Error('图片地址必须是 https 链接')
    patch.imageUrl = url
  }
  if (body.categoryId != null) {
    const cid = String(body.categoryId || '').trim()
    if (!cid) throw new Error('所属分类不能为空')
    patch.categoryId = cid
  }
  if (body.groupId != null) patch.groupId = String(body.groupId || '').trim()
  if (body.description != null) patch.description = String(body.description).trim().slice(0, 200)
  if (body.sort != null) patch.sort = Number(body.sort) || 0
  if (body.published != null) patch.published = !!body.published
}

// 删除图片记录并按需清理七牛原图
async function deleteImages(ids, deleteFile) {
  const clean = (Array.isArray(ids) ? ids : [ids]).map(String).filter(Boolean)
  if (!clean.length) return { deleted: 0, fileDeleted: 0, fileFailed: [] }
  const files = []
  for (const id of clean) {
    const docs = await withCollection('poses_images', () =>
      db.collection('poses_images').doc(id).get().catch(() => ({ data: null })))
    const doc = docs.data
    if (doc && doc.imageUrl) {
      const key = keyFromImageUrl(doc.imageUrl)
      if (key) files.push(key)
    }
    await withCollection('poses_images', () => db.collection('poses_images').doc(id).remove())
  }
  let fileDeleted = 0
  const fileFailed = []
  if (deleteFile) {
    for (const key of files) {
      if (await qiniuDelete(key)) fileDeleted++
      else fileFailed.push(key)
    }
  }
  return { deleted: clean.length, fileDeleted, fileFailed }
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

  const action = String((body || {}).action || '')

  try {
    // 后台全部接口都需要管理员鉴权
    if (!checkAdmin(body)) return response(false, '账号或密码错误')

    switch (action) {
      // ---------- 全量读取（后台管理用） ----------
      case 'all': {
        const [cats, groups, images] = await Promise.all([
          listAll('poses_categories'),
          listAll('poses_groups'),
          listAll('poses_images')
        ])
        const sortNum = (a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0)
        return response(true, {
          categories: cats.map(c => ({ id: c._id, name: c.name, description: c.description || '', cover: c.cover || '', sort: Number(c.sort) || 0, enabled: c.enabled !== false })),
          groups: groups.sort(sortNum).map(g => ({ id: g._id, name: g.name, categoryId: g.categoryId, cover: g.cover || '', sort: Number(g.sort) || 0, enabled: g.enabled !== false })),
          images: images.map(p => ({ id: p._id, name: p.name || '', imageUrl: p.imageUrl, categoryId: p.categoryId || '', groupId: p.groupId || '', description: p.description || '', sort: Number(p.sort) || 0, published: p.published !== false }))
        })
      }

      // ---------- 分类 ----------
      case 'category.save': {
        const patch = { updatedAt: now() }
        catFields(body, patch)
        const id = String(body.id || '').trim()
        if (id) {
          await withCollection('poses_categories', () => db.collection('poses_categories').doc(id).update({ data: patch }))
          return response(true, { id })
        }
        const r = await withCollection('poses_categories', () =>
          db.collection('poses_categories').add({ data: { ...patch, enabled: patch.enabled !== false, createdAt: now() } }))
        return response(true, { id: r._id })
      }
      case 'category.delete': {
        const id = String(body.id || '').trim()
        if (!id) return response(false, 'id 缺失')
        const imgs = await listAll('poses_images', { categoryId: id })
        if (imgs.length && !body.force) {
          return response(false, `该分类下还有 ${imgs.length} 张图片，请先移走或删除图片`)
        }
        const groups = await listAll('poses_groups', { categoryId: id })
        for (const g of groups) {
          await withCollection('poses_groups', () => db.collection('poses_groups').doc(g._id).remove())
        }
        await withCollection('poses_categories', () => db.collection('poses_categories').doc(id).remove())
        return response(true, { deletedCategory: 1, deletedGroups: groups.length })
      }

      // ---------- 分组 ----------
      case 'group.save': {
        const patch = { updatedAt: now() }
        groupFields(body, patch)
        const id = String(body.id || '').trim()
        if (id) {
          await withCollection('poses_groups', () => db.collection('poses_groups').doc(id).update({ data: patch }))
          return response(true, { id })
        }
        const r = await withCollection('poses_groups', () =>
          db.collection('poses_groups').add({ data: { ...patch, enabled: patch.enabled !== false, createdAt: now() } }))
        return response(true, { id: r._id })
      }
      case 'group.delete': {
        const id = String(body.id || '').trim()
        if (!id) return response(false, 'id 缺失')
        // 分组下的图片退回「无分组」，不删图
        await withCollection('poses_images', () =>
          db.collection('poses_images').where({ groupId: id }).update({ data: { groupId: '', updatedAt: now() } }))
        await withCollection('poses_groups', () => db.collection('poses_groups').doc(id).remove())
        return response(true, { deleted: 1 })
      }

      // ---------- 图片 ----------
      case 'image.add': {
        const patch = { published: true, sort: 0, groupId: '', description: '', updatedAt: now() }
        imageFields(body, patch)
        const r = await withCollection('poses_images', () =>
          db.collection('poses_images').add({ data: { ...patch, createdAt: now() } }))
        return response(true, { id: r._id })
      }
      case 'image.update': {
        const id = String(body.id || '').trim()
        if (!id) return response(false, 'id 缺失')
        const patch = { updatedAt: now() }
        imageFields(body, patch)
        await withCollection('poses_images', () => db.collection('poses_images').doc(id).update({ data: patch }))
        return response(true, { id })
      }
      case 'image.delete': {
        const r = await deleteImages(body.id, body.deleteFile !== false)
        return response(true, r)
      }
      case 'image.batchSet': {
        const ids = (Array.isArray(body.ids) ? body.ids : []).map(String).filter(Boolean)
        if (!ids.length) return response(false, '未选择图片')
        const patch = { updatedAt: now() }
        if (body.categoryId != null) {
          const cid = String(body.categoryId || '').trim()
          if (!cid) return response(false, '目标分类不能为空')
          patch.categoryId = cid
        }
        if (body.groupId != null) patch.groupId = String(body.groupId || '').trim()
        if (body.published != null) patch.published = !!body.published
        for (const id of ids) {
          await withCollection('poses_images', () => db.collection('poses_images').doc(id).update({ data: patch }))
        }
        return response(true, { updated: ids.length })
      }
      case 'image.batchDelete': {
        const ids = (Array.isArray(body.ids) ? body.ids : []).map(String).filter(Boolean)
        if (!ids.length) return response(false, '未选择图片')
        const r = await deleteImages(ids, body.deleteFile !== false)
        return response(true, r)
      }
      case 'image.reorder': {
        const items = Array.isArray(body.items) ? body.items : []
        for (const it of items) {
          if (!it || !it.id) continue
          await withCollection('poses_images', () =>
            db.collection('poses_images').doc(String(it.id)).update({ data: { sort: Number(it.sort) || 0, updatedAt: now() } }))
        }
        return response(true, { updated: items.length })
      }

      default:
        return response(false, '未知操作: ' + action)
    }
  } catch (e) {
    console.error('[poses-manage] error', action, e)
    return response(false, '操作失败: ' + e.message)
  }
}
