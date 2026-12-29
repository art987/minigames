/**
 * 品牌经营文档云函数（brand-doc-pdf）v2：
 * - action 'pdf'   ：接收小程序端 canvas 绘制好的每页 JPG（fileIDs），pdf-lib 合成 A4 PDF
 *                    位图方案 100% 兼容微信内置 PDF 查看器（不依赖嵌入字体渲染）
 *                    内容指纹缓存：同内容只合成一次；临时图片合成后即删，不占存储
 *                    每日限额：单用户每天最多 15 次真实生成（缓存命中不计数）
 * - action 'pinyin'：商家名 → 大写拼音（英文名预填），小程序端不打包拼音词典，节省包体
 */
const cloud = require('wx-server-sdk')
const crypto = require('crypto')
const { PDFDocument } = require('pdf-lib')
const { pinyin } = require('pinyin-pro')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const CACHE_COL = 'brand_doc_cache'   // 内容指纹 → fileID（全局共享，同内容只生成一次）
const QUOTA_COL = 'brand_doc_quota'   // 每日生成限额（openid+日期 → 次数）
const DAILY_LIMIT = 15

function str(v) { return v == null ? '' : String(v).trim() }

/* =========================
   入口 & actions
========================= */
exports.main = async (event) => {
  // HTTP 网关调用时参数在 event.body（JSON 字符串）；小程序直调时在 event 上
  let payload = event || {}
  if (payload.body && typeof payload.body === 'string') {
    try { payload = JSON.parse(payload.body) } catch (e) { payload = {} }
  } else if (payload.body && typeof payload.body === 'object') {
    payload = payload.body
  }
  const action = str(payload.action)

  /* ---------- pinyin：商家名 → 大写拼音（公开轻量） ---------- */
  if (action === 'pinyin') {
    const name = str(payload.name)
    if (!name) return { success: false, message: '名称为空' }
    try {
      const py = pinyin(name, { toneType: 'none', type: 'array' }).join('').toUpperCase()
      return { success: true, data: { pinyin: py } }
    } catch (e) {
      return { success: false, message: '拼音转换失败' }
    }
  }

  /* ---------- pdf：位图合成 A4 PDF（登录态） ---------- */
  if (action === 'pdf') {
    const wxctx = cloud.getWXContext()
    const openid = (wxctx && wxctx.OPENID) || ''
    if (!openid) return { success: false, message: '请先登录' }

    const images = Array.isArray(payload.images) ? payload.images.filter((f) => typeof f === 'string' && f.startsWith('cloud://')) : []
    if (!images.length) return { success: false, message: '缺少页面数据，请重试' }
    if (images.length > 30) return { success: false, message: '页面数量超出限制' }
    const state = payload.state || {}
    const name = str(state.name) || '我的门店'
    const hash = crypto.createHash('sha1')
      .update(JSON.stringify({ images, state: { name, brand: state.brand, record: state.record, industry: state.industry, hours: state.hours, days: state.days }, v: 2 })).digest('hex')

    // 内容指纹缓存：同内容全局只合成一次
    try {
      const cached = await db.collection(CACHE_COL).doc(hash).get()
      if (cached && cached.data && cached.data.fileID) {
        // 临时图片已无用，清理
        cloud.deleteFile({ fileList: images }).catch(() => {})
        return { success: true, data: { fileID: cached.data.fileID, cached: true, pages: images.length } }
      }
    } catch (e) { /* 无缓存，继续合成 */ }

    // 集合懒创建
    for (const colName of [CACHE_COL, QUOTA_COL]) {
      try { await db.createCollection(colName) } catch (e) { /* 已存在忽略 */ }
    }

    // 每日生成限额（缓存命中不占额度）
    try {
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      const qid = `${openid}_${today}`
      const q = await db.collection(QUOTA_COL).doc(qid).get().catch(() => null)
      const used = (q && q.data && q.data.count) || 0
      if (used >= DAILY_LIMIT) {
        cloud.deleteFile({ fileList: images }).catch(() => {})
        return { success: false, message: `今日生成次数已达上限（${DAILY_LIMIT} 次），明天再来吧` }
      }
      await db.collection(QUOTA_COL).doc(qid).set({ data: { count: used + 1, updatedAt: Date.now() } }).catch(() => {})
    } catch (e) { /* 限额异常不阻断生成 */ }

    // 逐页下载位图 → 合成 A4 PDF
    const pdfDoc = await PDFDocument.create()
    pdfDoc.setTitle(`${name} · 开店闭店检查手册`)
    pdfDoc.setCreator('门店经营工具')
    for (const fileID of images) {
      const res = await cloud.downloadFile({ fileID })
      const img = await pdfDoc.embedJpg(res.fileContent)
      const page = pdfDoc.addPage([595.28, 841.89]) // 标准 A4 pt
      page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 })
    }
    const bytes = await pdfDoc.save()
    const buffer = Buffer.from(bytes)

    const up = await cloud.uploadFile({ cloudPath: `brand-doc/${hash}.pdf`, fileContent: buffer })
    if (!up || !up.fileID) return { success: false, message: 'PDF 上传失败，请重试' }
    await db.collection(CACHE_COL).doc(hash).set({ data: { fileID: up.fileID, createdAt: Date.now() } }).catch(() => {})
    // 临时位图清理
    cloud.deleteFile({ fileList: images }).catch(() => {})
    return { success: true, data: { fileID: up.fileID, cached: false, pages: images.length } }
  }

  return { success: false, message: '未知操作' }
}
