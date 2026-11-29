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

exports.main = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: HEADERS, body: '' }
  }

  try {
    const [cats, secs, vidCount] = await Promise.all([
      db.collection('cnpv_categories').orderBy('order', 'asc').limit(200).get(),
      db.collection('cnpv_sections').orderBy('order', 'asc').limit(500).get(),
      db.collection('cnpv_videos').where({ online: true }).count()
    ])

    // 视频超过单次查询上限（1000），分页拉全
    let vids = []
    const PAGE = 1000
    for (let skip = 0; skip < vidCount.total; skip += PAGE) {
      const page = await db.collection('cnpv_videos').where({ online: true })
        .orderBy('order', 'asc').skip(skip).limit(PAGE).get()
      vids = vids.concat(page.data)
    }

    const sectionsByCat = {}
    for (const s of secs.data || []) {
      (sectionsByCat[s.categoryId] = sectionsByCat[s.categoryId] || []).push(s)
    }
    const videosBySec = {}
    for (const v of vids) {
      (videosBySec[v.sectionId] = videosBySec[v.sectionId] || []).push(v)
    }

    let maxUpdated = 0
    const catalog = (cats.data || []).map(c => ({
      name: c.name,
      pwd: c.pwd || '',   // 访问密码的 SHA256，空 = 无密码
      sections: (sectionsByCat[c._id] || []).map(s => ({
        id: s._id,
        title: s.title,
        pwd: s.pwd || '',   // 栏目级密码，空 = 无密码（沿用类目级）
        items: (videosBySec[s._id] || []).map(v => {
          if (v.updatedAt && v.updatedAt > maxUpdated) maxUpdated = v.updatedAt
          if (c.updatedAt && c.updatedAt > maxUpdated) maxUpdated = c.updatedAt
          if (s.updatedAt && s.updatedAt > maxUpdated) maxUpdated = s.updatedAt
          return {
            t: v.type || 'v',
            s: v.r2Url,      // 主源：R2
            f: v.qiniuUrl,   // 备用：七牛
            l: v.title,
            p: v.thumbUrl || '', // 封面图（抽帧缩略图，空 = 前台实时抽帧兜底）
            x: v.type === 'x' ? (v.r2Url || '') : '' // 文本卡片内容地址（R2 .txt）
          }
        })
      }))
    }))

    // 版本号：内容数量 + 最新更新时间，前台用于 localStorage 缓存判断
    const version = `${cats.data.length}-${secs.data.length}-${vids.length}-${maxUpdated}`

    return response(true, { version, catalog })
  } catch (e) {
    console.error('[cnpv-catalog] error', e)
    return response(false, '获取目录失败: ' + e.message)
  }
}
