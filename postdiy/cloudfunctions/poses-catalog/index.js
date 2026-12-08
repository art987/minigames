const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// CORS 响应头（前台页面走 HTTP 网关调用）
const HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Cache-Control': 'no-cache'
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

// 集合不存在时（尚未初始化）返回空目录而不是报错
async function safeList(name, where, order) {
  try {
    const MAX = 1000
    const count = await db.collection(name).where(where || {}).count()
    let all = []
    for (let skip = 0; skip < count.total; skip += MAX) {
      const r = await db.collection(name).where(where || {})
        .orderBy(order || 'sort', 'asc').skip(skip).limit(MAX).get()
      all = all.concat(r.data || [])
    }
    return all
  } catch (e) {
    if (e.errCode === 'DATABASE_COLLECTION_NOT_EXIST' || (e.message && e.message.includes('DATABASE_COLLECTION_NOT_EXIST'))) {
      return []
    }
    throw e
  }
}

exports.main = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: HEADERS, body: '' }
  }

  try {
    const [cats, groupList, imgCount] = await Promise.all([
      safeList('poses_categories', { enabled: true }),
      safeList('poses_groups', { enabled: true }),
      db.collection('poses_images').where({ published: true }).count().catch(() => ({ total: 0 }))
    ])

    // 图片分页拉全量（已发布）
    let imgs = []
    const PAGE = 1000
    for (let skip = 0; skip < imgCount.total; skip += PAGE) {
      const r = await db.collection('poses_images').where({ published: true })
        .orderBy('sort', 'asc').skip(skip).limit(PAGE).get()
      imgs = imgs.concat(r.data || [])
    }

    let maxUpdated = 0
    const categories = (cats || []).map(c => {
      if (c.updatedAt && c.updatedAt > maxUpdated) maxUpdated = c.updatedAt
      return {
        id: c._id,
        name: c.name,
        description: c.description || '',
        cover: c.cover || ''
      }
    })
    const groups = (groupList || []).map(g => {
      if (g.updatedAt && g.updatedAt > maxUpdated) maxUpdated = g.updatedAt
      return { id: g._id, name: g.name, categoryId: g.categoryId, cover: g.cover || '' }
    })

    const images = (imgs || []).map(p => {
      if (p.updatedAt && p.updatedAt > maxUpdated) maxUpdated = p.updatedAt
      return {
        id: p._id,
        t: p.name || '',
        u: p.imageUrl,
        c: p.categoryId || '',
        g: p.groupId || '',
        d: p.description || ''
      }
    })

    // 版本号：数量 + 最新更新时间，前台用于缓存判断
    const version = `${categories.length}-${groups.length}-${images.length}-${maxUpdated}`

    return response(true, { version, categories, groups, images })
  } catch (e) {
    console.error('[poses-catalog] error', e)
    return response(false, '获取目录失败: ' + e.message)
  }
}
