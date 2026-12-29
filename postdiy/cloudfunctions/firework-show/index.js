/**
 * 商家定制烟花秀云函数（firework-show）：
 * - 集合：firework_show（一商一秀，按 ownerOpenId upsert）
 * - actions：
 *   saveShow（仅小程序，OPENID 鉴权）：商家提交定制 → 生成/沿用绑定码 → 返回专属网址
 *   myShow （仅小程序）           ：商家回看自己已保存的秀
 *   getShow（公开，H5 网页烟花页用）：按绑定码拉秀配置（不暴露 openid/merchantId）
 * - 网页端经 HTTP 网关调用（CORS 已开）；小程序端 callFunction 直调
 * - 集合懒创建：首次访问自动 createCollection（避免「集合不存在」报错）
 */
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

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

// 分享网址模板（H5 烟花页 + 绑定码）
const SHOW_URL_TMPL = 'https://peacelove.top/postdiy/tools/firework/?show='

/** 集合懒创建（并发安全：已存在时报错忽略；函数实例内只建一次） */
const _ensured = {}
async function ensureCol(name) {
  if (_ensured[name]) return
  try {
    await db.createCollection(name)
  } catch (e) { /* 已存在忽略 */ }
  _ensured[name] = true
}

/** 字符串安全读取 */
function str(v) {
  return v == null ? '' : String(v).trim()
}

/** 绑定码：6 位大写字母数字（去掉易混淆的 0/O/1/I） */
function genCode() {
  const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 6; i++) s += CHARS[Math.floor(Math.random() * CHARS.length)]
  return s
}

/** 生成不冲突的绑定码（重试 5 次） */
async function genUniqueCode() {
  await ensureCol('firework_show')
  const col = db.collection('firework_show')
  for (let i = 0; i < 5; i++) {
    const code = genCode()
    const dup = await col.where({ code }).count()
    if (!dup.total) return code
  }
  // 极端情况：时间戳兜底
  return 'S' + Date.now().toString(36).toUpperCase().slice(-6)
}

/** 查当前用户已认领的商家档案（与商家社区 merchant-comm 同源集合） */
async function getMyMerchant(openid) {
  try {
    const res = await db.collection('merchant')
      .where({ ownerOpenId: openid, status: 'active' })
      .limit(1)
      .get()
    return (res.data && res.data[0]) || null
  } catch (e) {
    return null
  }
}

/** 秀配置投影（公开字段） */
function publicShow(doc) {
  return {
    code: doc.code,
    brandName: doc.brandName || doc.merchantName || '',
    greet: doc.greet || '',
    logo: doc.logo || ''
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

  const action = String(body.action || '')
  const wxctx = cloud.getWXContext()
  const openid = wxctx.OPENID || ''

  /* ---------- saveShow：商家保存定制（仅小程序登录态） ---------- */
  if (action === 'saveShow') {
    if (!openid) return response(false, '请先登录')
    const mine = await getMyMerchant(openid)
    if (!mine) return response(false, '请先认领商家身份后再定制烟花秀')

    const brandName = str(body.brandName) || str(mine.name) || '该商家'
    const greet = str(body.greet).slice(0, 30)
    const logo = str(body.logo) || str(mine.logo)
    if (brandName.length > 12) return response(false, '品牌名建议 12 字以内')

    await ensureCol('firework_show')
    const col = db.collection('firework_show')
    const existed = await col.where({ ownerOpenId: openid }).limit(1).get()
    const now = Date.now()
    let code
    if (existed.data && existed.data[0]) {
      // 更新已有秀：绑定码保持不变（已分享出去的链接继续有效）
      code = existed.data[0].code
      await col.doc(existed.data[0]._id).update({
        data: { brandName, greet, logo, merchantId: mine._id, merchantName: str(mine.name), updatedAt: now }
      })
    } else {
      code = await genUniqueCode()
      await col.add({
        data: {
          code, brandName, greet, logo,
          merchantId: mine._id,
          merchantName: str(mine.name),
          ownerOpenId: openid,
          createdAt: now, updatedAt: now
        }
      })
    }
    return response(true, { code, url: SHOW_URL_TMPL + code, brandName, greet, logo })
  }

  /* ---------- myShow：商家回看自己的秀（仅小程序） ---------- */
  if (action === 'myShow') {
    if (!openid) return response(false, '请先登录')
    await ensureCol('firework_show')
    try {
      const res = await db.collection('firework_show').where({ ownerOpenId: openid }).limit(1).get()
      const doc = res.data && res.data[0]
      if (!doc) return response(true, { show: null })
      return response(true, { show: Object.assign(publicShow(doc), { url: SHOW_URL_TMPL + doc.code }) })
    } catch (e) {
      return response(true, { show: null })
    }
  }

  /* ---------- getShow：按绑定码公开拉取（H5 网页烟花页） ---------- */
  if (action === 'getShow') {
    const code = str(body.code).toUpperCase()
    if (!/^[A-Z0-9]{4,10}$/.test(code)) return response(false, '绑定码格式错误')
    await ensureCol('firework_show')
    try {
      const res = await db.collection('firework_show').where({ code }).limit(1).get()
      const doc = res.data && res.data[0]
      if (!doc) return response(false, '未找到对应的烟花秀')
      return response(true, publicShow(doc))
    } catch (e) {
      return response(false, '查询失败，请稍后重试')
    }
  }

  /* ---------- merchantBrief：公开拉取商家名称/Logo（门店手册等工具页预填用，仅暴露这两个字段） ---------- */
  if (action === 'merchantBrief') {
    const id = str(body.id)
    if (!/^[0-9a-f]{16,40}$/i.test(id)) return response(false, '商家ID格式错误')
    try {
      const doc = await db.collection('merchant').doc(id).get()
      const m = doc.data
      if (!m || m.status !== 'active') return response(false, '商家不存在')
      return response(true, { name: str(m.name), logo: str(m.logo) })
    } catch (e) {
      return response(false, '商家不存在')
    }
  }

  return response(false, '未知操作')
}
