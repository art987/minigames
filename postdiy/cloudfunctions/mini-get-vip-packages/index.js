// 小程序端 VIP 套餐查询云函数（mini-get-vip-packages）
// 与 get-vip-packages 同构，差异：增加 miniEnabled 小程序端开关过滤（关闭后小程序端不展示，网页端不受影响）
// 云端此前已部署过同名函数但无本地源码，本文件补齐源码以便后续用 tcb 重复部署维护
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

const HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
}

exports.main = async (event, context) => {
  // CORS 预检
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: HEADERS, body: '' }
  }

  try {
    let list = []

    try {
      const result = await db
        .collection('vip_packages_config')
        .where({ enabled: true, miniEnabled: true })
        .orderBy('sortOrder', 'asc')
        .limit(100)
        .get()
      list = result.data || []
      // 兼容旧数据：没有 miniEnabled 字段的记录视为开启（enabled=true 且非显式 false）
      const fallback = await db
        .collection('vip_packages_config')
        .where({ enabled: true, miniEnabled: db.command.neq(false) })
        .orderBy('sortOrder', 'asc')
        .limit(100)
        .get()
      const seen = new Set(list.map((it) => it._id))
      ;(fallback.data || []).forEach((it) => {
        if (!seen.has(it._id)) {
          seen.add(it._id)
          list.push(it)
        }
      })
      list.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
    } catch (e) {
      const isCollectionNotExist =
        e.errCode === 'DATABASE_COLLECTION_NOT_EXIST' ||
        (e.message && (e.message.includes('collection not exists') || e.message.includes('DATABASE_COLLECTION_NOT_EXIST')))
      if (isCollectionNotExist) {
        try {
          await db.createCollection('vip_packages_config')
        } catch (createErr) {
          console.error('创建集合失败:', createErr)
        }
        list = []
      } else {
        throw e
      }
    }

    // 仅暴露展示字段，过滤掉管理字段（createTime/updateTime 等）
    const safeList = list.map(pkg => ({
      _id: pkg._id,
      duration: pkg.duration,
      durationUnit: pkg.durationUnit === 'day' ? 'day' : 'month',
      // 次数卡字段：grantQuota>0 表示购买成功发放下载次数；purchaseLimit>0 表示限购次数
      grantQuota: Math.max(0, Math.floor(Number(pkg.grantQuota) || 0)),
      purchaseLimit: Math.max(0, Math.floor(Number(pkg.purchaseLimit) || 0)),
      title: pkg.title,
      price: pkg.price,
      originalPrice: pkg.originalPrice,
      saving: pkg.saving || '',
      badge: pkg.badge || '',
      featured: !!pkg.featured,
      sortOrder: pkg.sortOrder,
      promotionText: pkg.promotionText || '',
      taobaoEnabled: !!pkg.taobaoEnabled,
      taobaoUrl: pkg.taobaoUrl || '',
      taobaoPrice: Number(pkg.taobaoPrice) || 0
    }))

    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({
        success: true,
        data: { packages: safeList }
      })
    }
  } catch (error) {
    console.error('mini-get-vip-packages 执行失败:', error)
    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({
        success: false,
        message: error.message || '获取套餐失败',
        data: { packages: [] }
      })
    }
  }
}
