const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// CORS 响应头（商城页走 HTTP 网关调用）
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

// ---------- 公开：拉取完整方案 JSON（浏览器直连七牛受 CORS 限制时的代理兜底） ----------
async function proxyProject(id) {
  const docs = await db.collection('pindou_projects').where({ id }).limit(1).get()
  if (!docs.data.length) throw new Error('方案不存在')
  const doc = docs.data[0]
  // 不要求 online：工具页「我的方案」载入私有方案也走此兜底（id 随机不可枚举，不上目录即不可见）
  if (!doc.uploaded || !doc.fileUrl) throw new Error('方案文件缺失')
  const r = await fetch(doc.fileUrl, { cache: 'no-store' })
  if (!r.ok) throw new Error('方案文件拉取失败: ' + r.status)
  const text = await r.text()
  let data
  try {
    data = JSON.parse(text)
  } catch (e) {
    throw new Error('方案文件内容异常')
  }
  return {
    project: data,
    meta: { id: doc.id, name: doc.name, intro: doc.intro || '', cols: doc.cols, rows: doc.rows, colorCount: doc.colorCount, thumbUrl: doc.thumbUrl || '' }
  }
}

exports.main = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: HEADERS, body: '' }
  }

  let body = {}
  try {
    body = typeof event.body === 'string' && event.body ? JSON.parse(event.body) : event.body || {}
  } catch (e) {
    body = {}
  }

  try {
    // 代理取方案 JSON（详情页兜底）
    if (body.action === 'getProject') {
      const id = String(body.id || '').trim()
      if (!id) return response(false, 'id 缺失')
      return response(true, await proxyProject(id))
    }

    // 默认：公开目录 = 全部分类 + 已上架（online && uploaded）方案
    const [cats, projCount] = await Promise.all([
      db.collection('pindou_categories').orderBy('order', 'asc').limit(200).get(),
      db.collection('pindou_projects').where({ online: true, uploaded: true }).count()
    ])

    let projs = []
    const PAGE = 1000
    for (let skip = 0; skip < projCount.total; skip += PAGE) {
      const page = await db.collection('pindou_projects').where({ online: true, uploaded: true })
        .orderBy('order', 'asc').skip(skip).limit(PAGE).get()
      projs = projs.concat(page.data || [])
    }

    let maxUpdated = 0
    const projects = projs.map(p => {
      if (p.updatedAt && p.updatedAt > maxUpdated) maxUpdated = p.updatedAt
      return {
        id: p.id,
        name: p.name,
        intro: p.intro || '',
        categoryId: p.categoryId || '',
        order: p.order || 0,
        time: p.time || 0,
        cols: p.cols || 0,
        rows: p.rows || 0,
        colorCount: p.colorCount || 0,
        thumbUrl: p.thumbUrl || ''
      }
    })

    const categories = (cats.data || []).map(c => {
      if (c.updatedAt && c.updatedAt > maxUpdated) maxUpdated = c.updatedAt
      return { id: c._id, name: c.name, order: c.order || 0 }
    })

    // 版本号：内容数量 + 最新更新时间，前台用于缓存判断
    const version = `${categories.length}-${projects.length}-${maxUpdated}`

    return response(true, { version, categories, projects })
  } catch (e) {
    console.error('[pindou-catalog] error', e)
    return response(false, '获取目录失败: ' + e.message)
  }
}
