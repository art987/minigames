const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// CORS 响应头（网页端配置管理页/网页编辑器直接走 HTTP 网关读取）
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

// 默认配置：app_config.main 缺失/字段损坏时的兜底值（前端、云函数保持同一套默认值；
// 管理后台保存后此处的值仅作为缺省兜底，实际以云端保存值为准）
const DEFAULT_CONFIG = {
  // 发送验证码成功后的提示文案
  smsNotice: '验证码由 【上海探索好科技】发送，请注意查收',
  // 新用户注册赠送下载次数
  registerBonus: 5,
  // 完善品牌信息分项奖励（每项终身限领一次）
  brandBonus: {
    logo: 3,   // 商家 Logo
    qrcode: 3, // 商家二维码
    name: 1,   // 商家名称
    promo: 3   // 商家引流文案
  },
  // 登录页品牌区轮播文案（多条时定时轮番切换）
  loginSlogans: ['覆盖全年朋友圈节日节气海报', '自定义品牌 - 操作简单 - 原创模板授权'],
  // VIP 页底部服务说明文案（一段，超长自动换行）
  noticeText: '会员服务由「闪喵海报」小程序提供，VIP会员开通已接入微信「小程序虚拟支付」，支付遇到问题请联系客服处理',
  // VIP 页虚拟支付声明横幅是否显示
  showVpayBanner: true
}

// 数值字段规整：非负整数，非法回退默认值
function numOr(v, def) {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : def
}

// 字符串规整：去首尾空格，空值回退默认
function strOr(v, def) {
  const s = String(v == null ? '' : v).trim()
  return s || def
}

// 字符串数组规整：去空格/去空项/每条限 60 字/最多 6 条
function strArrayOr(v, def) {
  if (!Array.isArray(v)) return def
  const list = v
    .map((s) => String(s == null ? '' : s).trim().slice(0, 60))
    .filter(Boolean)
  return list.length > 0 ? list.slice(0, 6) : def
}

// 布尔字段规整：仅接受 true/false，非法回退默认值
function boolOr(v, def) {
  return typeof v === 'boolean' ? v : def
}

// 小口袋工具规整：与 save-app-config 同一规则；未配置/非法返回 null（不下发该字段）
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

// 平替关键词数据规整：与 save-app-config 同一规则；未配置/非法返回 null（不下发该字段）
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

// 拍摄灵感任务数据规整：与 save-app-config 同一规则；未配置/非法返回 null（不下发该字段）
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

// 虚拟人讲解条目规整：数组（可为空）；与 save-app-config 保持一致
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

// 读取并规整配置；集合/文档不存在时自动建集合并返回默认值
async function readConfig() {
  try {
    const res = await db.collection('app_config').doc('main').get()
    const c = (res && res.data) || {}
    const bb = c.brandBonus && typeof c.brandBonus === 'object' ? c.brandBonus : {}
    const out = {
      smsNotice:
        typeof c.smsNotice === 'string' && c.smsNotice.trim()
          ? c.smsNotice
          : DEFAULT_CONFIG.smsNotice,
      registerBonus: numOr(c.registerBonus, DEFAULT_CONFIG.registerBonus),
      brandBonus: {
        logo: numOr(bb.logo, DEFAULT_CONFIG.brandBonus.logo),
        qrcode: numOr(bb.qrcode, DEFAULT_CONFIG.brandBonus.qrcode),
        name: numOr(bb.name, DEFAULT_CONFIG.brandBonus.name),
        promo: numOr(bb.promo, DEFAULT_CONFIG.brandBonus.promo)
      },
      loginSlogans: strArrayOr(c.loginSlogans, DEFAULT_CONFIG.loginSlogans),
      noticeText: strOr(c.noticeText, DEFAULT_CONFIG.noticeText),
      showVpayBanner: boolOr(c.showVpayBanner, DEFAULT_CONFIG.showVpayBanner)
    }
    // 小口袋工具：库里有合法结构才下发（历史文档无此字段时保持不带，前端自行走空态）
    const pt = normalizePocketTools(c.pocketTools)
    if (pt) out.pocketTools = pt
    // 平替关键词词条数据：库里有合法结构才下发（前端自行走内置兜底）
    const sk = normalizeSubKeywords(c.subKeywords)
    if (sk) out.subKeywords = sk
    // 拍摄灵感任务数据：库里有合法结构才下发（前端自行走内置兜底）
    const pi = normalizePhotoIdeas(c.photoIdeas)
    if (pi) out.photoIdeas = pi
    // 虚拟人讲解条目：库里有合法数组才下发（历史文档无此字段时不带，前端走内置兜底）
    const se = normalizeSpokesEntries(c.spokesEntries)
    if (se) out.spokesEntries = se
    return out
  } catch (e) {
    // 集合不存在 → 创建后返回默认值；其它异常（含文档不存在）也返回默认值
    const isCollectionNotExist =
      e.errCode === 'DATABASE_COLLECTION_NOT_EXIST' ||
      (e.message && (e.message.includes('collection not exists') || e.message.includes('DATABASE_COLLECTION_NOT_EXIST')))
    if (isCollectionNotExist) {
      try {
        await db.createCollection('app_config')
      } catch (createErr) {
        console.error('创建 app_config 集合失败:', createErr)
      }
    }
    console.error('读取 app_config 失败（返回默认配置）:', e)
    return JSON.parse(JSON.stringify(DEFAULT_CONFIG))
  }
}

exports.main = async (event) => {
  // CORS 预检
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: HEADERS, body: '' }
  }

  try {
    const config = await readConfig()
    return response(true, config)
  } catch (error) {
    console.error('get-app-config 错误:', error)
    return response(false, '读取配置失败，请稍后重试')
  }
}
