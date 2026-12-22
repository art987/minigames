const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// CORS 响应头（网页端配置管理页走 HTTP 网关保存）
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

// 统一后台管理员鉴权（与 admin-auth.js / admin-vip-packages 等保持一致）
const ADMIN_USER_ID = '15160029349'
const ADMIN_PASSWORD = '123456'
// 兼容旧独立密钥通道（管理页已迁移至 sam 统一后台；也可用环境变量 ADMIN_KEY 覆盖）
const ADMIN_KEY = process.env.ADMIN_KEY || 'xm-postdiy-2026'

// 双通道校验：统一后台账号 或 旧独立密钥，任一通过即可
function checkAdmin(adminUserId, adminPassword, adminKey) {
  if (
    adminUserId && adminPassword &&
    String(adminUserId) === ADMIN_USER_ID && String(adminPassword) === ADMIN_PASSWORD
  ) return true
  if (adminKey && String(adminKey) === ADMIN_KEY) return true
  return false
}

// 与 get-app-config 一致的默认值/字段边界
const DEFAULT_CONFIG = {
  smsNotice: '验证码由 【上海探索好科技】发送，请注意查收',
  registerBonus: 5,
  brandBonus: {
    logo: 3,
    qrcode: 3,
    name: 1,
    promo: 3
  },
  loginSlogans: ['覆盖全年朋友圈节日节气海报', '自定义品牌 - 操作简单 - 原创模板授权'],
  noticeText: '会员服务由「闪喵海报」小程序提供，VIP会员开通已接入微信「小程序虚拟支付」，支付遇到问题请联系客服处理',
  showVpayBanner: true
}

function numOr(v, def) {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : def
}

function strArrayOr(v, def) {
  if (!Array.isArray(v)) return def
  const list = v
    .map((s) => String(s == null ? '' : s).trim().slice(0, 60))
    .filter(Boolean)
  return list.length > 0 ? list.slice(0, 6) : def
}

function boolOr(v, def) {
  return typeof v === 'boolean' ? v : def
}

// 小口袋工具规整：仅接受结构合法的数据；未配置/非法返回 null（不写入该字段）
function normalizePocketTools(v) {
  if (!v || typeof v !== 'object' || !Array.isArray(v.tools)) return null
  const tools = v.tools
    .filter((t) => t && typeof t === 'object' && typeof t.name === 'string' && t.name.trim())
    .slice(0, 50)
    .map((t, i) => ({
      id: typeof t.id === 'string' && t.id ? t.id.slice(0, 60) : 'tool_' + Date.now() + '_' + i,
      name: t.name.trim().slice(0, 30),
      icon: typeof t.icon === 'string' ? t.icon.trim().slice(0, 300) : '',
      desc: typeof t.desc === 'string' ? t.desc.trim().slice(0, 60) : '',
      link: typeof t.link === 'string' ? t.link.trim().slice(0, 300) : '',
      sort: Number.isFinite(Number(t.sort)) ? Math.floor(Number(t.sort)) : 0,
      visible: t.visible !== false
    }))
  return { enabled: v.enabled !== false, tools }
}

// 平替关键词数据规整：仅接受结构合法的数据；未配置/非法返回 null（不写入该字段）
function normalizeSubKeywords(v) {
  if (!v || typeof v !== 'object' || !Array.isArray(v.entries) || !v.entries.length) return null
  const str = (x, cap) => (typeof x === 'string' ? x.trim().slice(0, cap) : '')
  const strArr = (arr, cap, max) =>
    Array.isArray(arr)
      ? arr.map((s) => str(s, cap)).filter(Boolean).slice(0, max)
      : []
  const entries = v.entries
    .filter((e) => e && typeof e === 'object' && typeof e.original === 'string' && e.original.trim())
    .slice(0, 500)
    .map((e, i) => ({
      id: typeof e.id === 'string' && e.id ? e.id.slice(0, 60) : 'cw_' + Date.now() + '_' + i,
      original: str(e.original, 100),
      substitutes: strArr(e.substitutes, 60, 10),
      category: str(e.category, 30),
      subcategory: str(e.subcategory, 30),
      tags: strArr(e.tags, 30, 10),
      risk: str(e.risk, 30),
      risk_label: str(e.risk_label, 30),
      price_note: str(e.price_note, 60),
      tip: str(e.tip, 400),
      logic: str(e.logic, 400),
      dup_group: typeof e.dup_group === 'string' && e.dup_group.trim() ? e.dup_group.trim().slice(0, 60) : null
    }))
  if (!entries.length) return null
  const categories = Array.isArray(v.categories)
    ? v.categories
        .filter((c) => c && typeof c === 'object' && typeof c.name === 'string' && c.name.trim())
        .slice(0, 50)
        .map((c) => ({ name: str(c.name, 30), sub: strArr(c.sub, 30, 30) }))
    : []
  const riskLevels = Array.isArray(v.risk_levels)
    ? v.risk_levels
        .filter((r) => r && typeof r === 'object' && str(r.key, 30))
        .slice(0, 10)
        .map((r) => ({ key: str(r.key, 30), label: str(r.label, 30) }))
    : []
  return {
    schema_version: str(v.schema_version, 20) || '1.0',
    title: str(v.title, 60) || '平替关键词词条数据',
    note: str(v.note, 400),
    categories,
    tag_options: strArr(v.tag_options, 30, 30),
    risk_levels: riskLevels,
    entries
  }
}

// 拍摄灵感任务数据规整：仅接受结构合法的数据；未配置/非法返回 null（不写入该字段）
function normalizePhotoIdeas(v) {
  if (!v || typeof v !== 'object' || !Array.isArray(v.items) || !v.items.length) return null
  if (!Array.isArray(v.categories) || !v.categories.length) return null
  const str = (x, cap) => (typeof x === 'string' ? x.trim().slice(0, cap) : '')
  const FIELDS = ['id', 'cat', 'title', 'purpose', 'subject', 'method', 'angle', 'composition', 'lighting', 'tips', 'usage', 'goals']
  const fields = Array.isArray(v.fields) && v.fields.length ? v.fields : FIELDS
  // 任务行：兼容数组行（按 fields 顺序映射）与对象行两种格式（与网页原型一致）
  const items = []
  v.items.forEach((row) => {
    let o = null
    if (Array.isArray(row)) {
      o = {}
      fields.forEach((f, i) => { o[f] = row[i] })
    } else if (row && typeof row === 'object') {
      o = row
    }
    if (!o) return
    const title = str(o.title, 60)
    if (!title) return
    const tips = Array.isArray(o.tips)
      ? o.tips.map((s) => str(s, 200)).filter(Boolean).slice(0, 10)
      : str(o.tips, 400).split(/[；;，]/).map((s) => s.trim()).filter(Boolean).slice(0, 10)
    const goals = Array.isArray(o.goals)
      ? o.goals.map((g) => str(g, 30)).filter(Boolean).slice(0, 10)
      : []
    const idNum = Number(o.id)
    items.push({
      id: Number.isFinite(idNum) ? Math.floor(idNum) : items.length + 1,
      cat: str(o.cat, 30),
      title,
      purpose: str(o.purpose, 100),
      subject: str(o.subject, 400),
      method: str(o.method, 400),
      angle: str(o.angle, 200),
      composition: str(o.composition, 200),
      lighting: str(o.lighting, 200),
      tips,
      usage: str(o.usage, 100),
      goals
    })
  })
  if (!items.length) return null
  const categories = v.categories
    .filter((c) => c && typeof c === 'object' && str(c.id, 30) && str(c.name, 30))
    .slice(0, 50)
    .map((c) => ({ id: str(c.id, 30), name: str(c.name, 30) }))
  const goals = Array.isArray(v.goals)
    ? v.goals
        .filter((g) => g && typeof g === 'object' && str(g.id, 30) && str(g.name, 30))
        .slice(0, 50)
        .map((g) => ({ id: str(g.id, 30), name: str(g.name, 30) }))
    : []
  return {
    version: str(v.version, 20) || '1.0',
    total: items.length,
    categories,
    goals,
    items
  }
}

// 虚拟人讲解条目规整：数组（可为空，便于全部删除）；每条只保留已知字段
function normalizeSpokesEntries(v) {
  if (!Array.isArray(v)) return null
  const str = (x, cap) => (typeof x === 'string' ? x.trim().slice(0, cap) : '')
  // 页面路径：兼容旧简称 index/vip，统一归一为完整页面路径
  const normPage = (p) => {
    const s = str(p, 60)
    if (!s) return 'pages/index/index'
    if (s === 'index') return 'pages/index/index'
    if (s === 'vip') return 'pages/vip/index'
    return s
  }
  return v
    .filter((e) => e && typeof e === 'object')
    .slice(0, 10)
    .map((e, i) => ({
      id: str(e.id, 60) || 'spokes_' + Date.now() + '_' + i,
      page: normPage(e.page),
      enabled: e.enabled !== false,
      title: str(e.title, 30),
      summary: str(e.summary, 300),
      prefer: e.prefer === 'qiniu' ? 'qiniu' : 'r2',
      gifUrl: str(e.gifUrl, 300),
      // 封面是否为视频截帧自动生成：true/缺省 = 截帧（再次上传视频会覆盖）；false = 用户单独上传（保留不被截帧覆盖）
      coverIsAuto: e.coverIsAuto !== false,
      coverUrl: str(e.coverUrl, 300),
      videoR2Url: str(e.videoR2Url, 300),
      videoQiniuUrl: str(e.videoQiniuUrl, 300)
    }))
}

// 规整入参配置：只接受已知字段，类型非法回退默认值（避免脏数据进库）
function normalizeConfig(input) {
  const src = input && typeof input === 'object' ? input : {}
  const bb = src.brandBonus && typeof src.brandBonus === 'object' ? src.brandBonus : {}
  const out = {
    smsNotice:
      typeof src.smsNotice === 'string' && src.smsNotice.trim()
        ? src.smsNotice.trim().slice(0, 100)
        : DEFAULT_CONFIG.smsNotice,
    registerBonus: numOr(src.registerBonus, DEFAULT_CONFIG.registerBonus),
    brandBonus: {
      logo: numOr(bb.logo, DEFAULT_CONFIG.brandBonus.logo),
      qrcode: numOr(bb.qrcode, DEFAULT_CONFIG.brandBonus.qrcode),
      name: numOr(bb.name, DEFAULT_CONFIG.brandBonus.name),
      promo: numOr(bb.promo, DEFAULT_CONFIG.brandBonus.promo)
    },
    loginSlogans: strArrayOr(src.loginSlogans, DEFAULT_CONFIG.loginSlogans),
    noticeText:
      typeof src.noticeText === 'string' && src.noticeText.trim()
        ? src.noticeText.trim().slice(0, 120)
        : DEFAULT_CONFIG.noticeText,
    showVpayBanner: boolOr(src.showVpayBanner, DEFAULT_CONFIG.showVpayBanner)
  }
  // 小口袋工具：结构合法才入库（历史版本无此字段时不写入，保持向后兼容）
  const pt = normalizePocketTools(src.pocketTools)
  if (pt) out.pocketTools = pt
  // 平替关键词词条数据：结构合法才入库
  const sk = normalizeSubKeywords(src.subKeywords)
  if (sk) out.subKeywords = sk
  // 拍摄灵感任务数据：结构合法才入库
  const pi = normalizePhotoIdeas(src.photoIdeas)
  if (pi) out.photoIdeas = pi
  // 虚拟人讲解条目：数组（含空数组，允许全部删除）才入库
  const se = normalizeSpokesEntries(src.spokesEntries)
  if (se) out.spokesEntries = se
  return out
}

exports.main = async (event) => {
  // CORS 预检
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: HEADERS, body: '' }
  }

  // 兼容两种入参：HTTP 网关（body 为 JSON 字符串）/ callFunction 直调（event 即参数）
  let body
  try {
    body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || event
  } catch (e) {
    return response(false, '参数解析失败')
  }

  const { adminKey, adminUserId, adminPassword, config } = body || {}
  if (!checkAdmin(adminUserId, adminPassword, adminKey)) {
    return response(false, '鉴权失败，请重新登录后台')
  }

  try {
    const data = normalizeConfig(config)
    // 服务端合并：读现有文档原始内容，规整后的入参字段叠加覆盖（入参未带的字段全部保留，
    // 含 newsPush 等其它模块直写的原始字段）。管理页只需提交自己的字段，避免整包超 HTTP 网关 payload 限制
    let existingRaw = {}
    try {
      const res = await db.collection('app_config').doc('main').get()
      existingRaw = (res && res.data) || {}
      // 剔除文档元字段（_id 不能通过 set 更新）
      delete existingRaw._id
    } catch (readErr) { /* 文档不存在时按空合并 */ }
    const merged = { ...existingRaw, ...data }
    // doc().set() 为 upsert：main 文档不存在时自动创建
    await db.collection('app_config').doc('main').set({
      data: { ...merged, updateTime: db.serverDate() }
    })
    return response(true, data)
  } catch (e) {
    // 集合不存在时自动创建后重试一次
    const isCollectionNotExist =
      e.errCode === 'DATABASE_COLLECTION_NOT_EXIST' ||
      (e.message && (e.message.includes('collection not exists') || e.message.includes('DATABASE_COLLECTION_NOT_EXIST')))
    if (isCollectionNotExist) {
      try {
        await db.createCollection('app_config')
        const data = normalizeConfig(config)
        await db.collection('app_config').doc('main').set({
          data: { ...data, updateTime: db.serverDate() }
        })
        return response(true, data)
      } catch (retryErr) {
        console.error('创建 app_config 集合后写入仍失败:', retryErr)
      }
    }
    console.error('save-app-config 错误:', e)
    return response(false, '保存失败，请稍后重试')
  }
}
