/**
 * cert-renew — 七牛 CDN 域名 HTTPS 证书自动续期
 *
 * 链路：定时触发（每月 1 号 03:30）
 *   1. 检查上次签发时间（< 45 天跳过，避免 Let's Encrypt 重复证书限流）
 *   2. ACME DNS-01：调 DNSPod API 写 _acme-challenge TXT 记录
 *   3. Let's Encrypt 签发证书（acme-client）
 *   4. 上传七牛 POST fusion.qiniuapi.com/v2/cert/sslcert → certId
 *   5. 换绑 PUT api.qiniu.com/domain/<域名>/httpsconf
 *   6. 结果存云数据库 cert_bot 集合（账户密钥/证书历史）
 *
 * 手动触发：云接入 HTTP 调用 ?key=<RENEW_KEY>&force=1
 */
const cloud = require('wx-server-sdk')
const crypto = require('crypto')
const https = require('https')
const querystring = require('querystring')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// ===== 配置（环境变量优先，fallback 与项目内其他云函数一致） =====
const DOMAIN = process.env.CERT_DOMAIN || '7ncdn.peacelove.top'      // 证书域名 = CDN 域名
const DNS_DOMAIN = process.env.CERT_DNS_DOMAIN || 'peacelove.top'    // DNSPod 里的主域名
const LE_EMAIL = process.env.CERT_EMAIL || 'admin@peacelove.top'
const QINIU_AK = process.env.QINIU_ACCESS_KEY || '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
const QINIU_SK = process.env.QINIU_SECRET_KEY || 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'
const DNSPOD_ID = process.env.DNSPOD_ID || ''
const DNSPOD_TOKEN = process.env.DNSPOD_TOKEN || ''
const RENEW_KEY = process.env.CERT_RENEW_KEY || 'pd-renew-2026'
const RENEW_INTERVAL_DAYS = 45   // 距上次签发不足 45 天自动跳过（LE 同证书每周限 5 张）
const CERT_COLLECTION = 'cert_bot'

// ===== 通用 =====
function log(...args) { console.log(new Date().toISOString(), ...args) }

function httpsReq(url, { method = 'GET', headers = {}, body = null, timeout = 30000 } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    const req = https.request({
      hostname: u.hostname, port: 443, path: u.pathname + u.search, method,
      headers: Object.assign({ Host: u.hostname }, headers)
    }, res => {
      let data = ''
      res.on('data', c => (data += c))
      res.on('end', () => {
        try { resolve({ status: res.statusCode, headers: res.headers, json: JSON.parse(data), text: data }) }
        catch (e) { resolve({ status: res.statusCode, headers: res.headers, text: data }) }
      })
    })
    req.setTimeout(timeout, () => req.destroy(new Error('请求超时')))
    req.on('error', reject)
    if (body) req.write(body)
    req.end()
  })
}

async function withCollection(name, fn) {
  try { return await fn() }
  catch (e) {
    const notExist = e.errCode === 'DATABASE_COLLECTION_NOT_EXIST' ||
      (e.message && (e.message.includes('collection not exists') || e.message.includes('DATABASE_COLLECTION_NOT_EXIST')))
    if (!notExist) throw e
    await db.createCollection(name)
    return await fn()
  }
}

// ===== 七牛签名 =====
// 七牛要求 URL 安全 Base64（+ → -，/ → _，保留 =）
function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_')
}

// fusion.qiniuapi.com 用 QBox 鉴权：签名原文仅 path+query+换行（JSON body 不参与）
function qiniuQBoxSign(pathWithQuery) {
  const sign = b64url(crypto.createHmac('sha1', QINIU_SK).update(`${pathWithQuery}\n`).digest())
  return `QBox ${QINIU_AK}:${sign}`
}

// api.qiniu.com 用 Qiniu 鉴权（签名 v2）：Method Path\nHost\nContent-Type\nX-Qiniu-Date\n\nBody
function qiniuV2Sign(method, pathWithQuery, contentType, body) {
  let data = `${method} ${pathWithQuery}`
  data += `\nHost: api.qiniu.com`
  if (body != null && contentType) data += `\nContent-Type: ${contentType}`
  const qdate = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  data += `\nX-Qiniu-Date: ${qdate}\n\n`
  if (body != null) data += body
  const sign = b64url(crypto.createHmac('sha1', QINIU_SK).update(data).digest())
  return { token: `${QINIU_AK}:${sign}`, qdate }
}

async function qiniuUploadCert(pri, ca) {
  // 七牛要求 Nginx 格式私钥（PKCS1），acme-client 输出的是 PKCS8，转换一下
  let priPem = pri
  try {
    priPem = crypto.createPrivateKey(pri).export({ type: 'pkcs1', format: 'pem' }).toString()
  } catch (e) { log('私钥 PKCS1 转换失败(用原格式):', e.message) }
  const path = '/sslcert'
  const body = JSON.stringify({ name: `${DOMAIN}-${Date.now()}`, commonName: DOMAIN, pri: priPem, ca })
  const r = await httpsReq(`https://fusion.qiniuapi.com${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': qiniuQBoxSign(path) },
    body
  })
  if (r.status !== 200) throw new Error(`七牛上传证书失败 ${r.status}: ${r.text}`)
  log('七牛证书上传成功 certID=', r.json && r.json.certID)
  return r.json.certID
}

async function qiniuBindCert(certId) {
  const path = `/domain/${DOMAIN}/httpsconf`
  const body = JSON.stringify({ certId })
  const { token, qdate } = qiniuV2Sign('PUT', path, 'application/json', body)
  const r = await httpsReq(`https://api.qiniu.com${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Qiniu-Date': qdate, 'Authorization': `Qiniu ${token}` },
    body
  })
  if (r.status !== 200) throw new Error(`七牛换绑证书失败 ${r.status}: ${r.text}`)
  log('七牛 CDN 换绑成功', JSON.stringify(r.json || {}))
  return r.json
}

// ===== DNSPod API（legacy form 接口，零依赖） =====
async function dnspodApi(cmd, params) {
  if (!DNSPOD_ID || !DNSPOD_TOKEN) {
    throw new Error('缺少 DNSPod 凭据：请到 DNSPod 控制台「我的账号 → 密钥管理」创建 API Token，并将 DNSPOD_ID / DNSPOD_TOKEN 配置到云函数环境变量')
  }
  const body = querystring.stringify(Object.assign({
    login_token: `${DNSPOD_ID},${DNSPOD_TOKEN}`,
    format: 'json',
    domain: DNS_DOMAIN
  }, params))
  const r = await httpsReq(`https://dnsapi.cn/${cmd}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'postdiy-cert-renew/1.0 (admin@peacelove.top)'
    },
    body
  })
  const j = r.json || {}
  if (j.status && j.status.code !== '1') {
    throw new Error(`DNSPod ${cmd} 失败: ${j.status.code} ${j.status.message}`)
  }
  return j
}

async function dnspodCreateTXT(value) {
  const sub = `_acme-challenge.${DOMAIN.replace(`.${DNS_DOMAIN}`, '')}`
  try {
    const j = await dnspodApi('Record.Create', {
      sub_domain: sub, record_type: 'TXT', record_line: '默认',
      value, ttl: '600'
    })
    log('TXT 记录已创建 响应:', JSON.stringify(j).slice(0, 300))
    return (j.record && j.record.id) || null
  } catch (e) {
    if (e.message.includes('记录有重复')) {
      log('TXT 记录已存在(容忍)，查询已有记录 id')
      try {
        const j = await dnspodApi('Record.List', { sub_domain: sub, record_type: 'TXT' })
        const hit = (j.records || []).find(r => r.value === value)
        return hit ? hit.id : null
      } catch (e2) { log('TXT 查询失败(忽略):', e2.message); return null }
    }
    throw e
  }
}

async function dnspodDeleteTXT(recordId) {
  if (!recordId) return
  try { await dnspodApi('Record.Remove', { record_id: recordId }); log('TXT 记录已清理') }
  catch (e) { log('TXT 清理失败(忽略):', e.message) }
}

async function waitTxtPropagation(value, maxSec = 90) {
  const sub = `_acme-challenge.${DOMAIN.replace(`.${DNS_DOMAIN}`, '')}`
  for (let i = 0; i < maxSec / 6; i++) {
    try {
      const j = await dnspodApi('Record.List', { sub_domain: sub, record_type: 'TXT' })
      const rows = (j.records || []).filter(r => r.value === value)
      if (rows.length) { log(`TXT 已生效(等待 ${6 * (i + 1)}s)`); return }
    } catch (e) { log('TXT 查询中...', e.message) }
    await new Promise(r => setTimeout(r, 6000))
  }
  log('TXT 传播等待超时，交由 ACME 服务器继续轮询')
}

// ===== ACME 签发 =====
async function issueCert(accountKeyPem) {
  let acme
  try { acme = require('acme-client') } catch (e) { throw new Error('acme-client 未安装：' + e.message) }
  const { Client, crypto: acmeCrypto } = acme

  const client = new Client({
    directoryUrl: 'https://acme-v02.api.letsencrypt.org/directory',
    accountKey: accountKeyPem
  })

  let accountUrl = null
  try {
    const account = await client.createAccount({ termsOfServiceAgreed: true, contact: [`mailto:${LE_EMAIL}`] })
    accountUrl = account && account.uri
    log('LE 账户就绪', accountUrl)
  } catch (e) {
    // 账户密钥已注册时 getKeyUrl 场景，直接继续（auto 会复用）
    log('createAccount 返回:', e.message)
  }

  const [domainKeyPem, csrPem] = await acmeCrypto.createCsr({ commonName: DOMAIN })

  let txtRecordId = null
  // client.auto() 只返回证书（含中间证书链），域名私钥在 createCsr 时已生成
  const certPem = await client.auto({
    csr: csrPem,
    termsOfServiceAgreed: true,
    challengePriority: ['dns-01'],
    challengeCreateFn: async (authz, challenge, keyAuth) => {
      if (challenge.type !== 'dns-01') throw new Error('只支持 dns-01 验证')
      txtRecordId = await dnspodCreateTXT(keyAuth)
      await waitTxtPropagation(keyAuth)
    },
    challengeRemoveFn: async () => {
      try { await dnspodDeleteTXT(txtRecordId) } catch (e) { log('remove TXT 忽略:', e.message) }
    }
  })

  log('证书签发成功', DOMAIN)
  return { keyPem: domainKeyPem.toString(), certPem: certPem.toString() }
}

// ===== 主流程 =====
async function getLastRenew() {
  return withCollection(CERT_COLLECTION, async () => {
    const r = await db.collection(CERT_COLLECTION)
      .where({ kind: 'renew', domain: DOMAIN })
      .orderBy('issuedAt', 'desc').limit(1).get()
    return (r.data && r.data[0]) || null
  })
}

async function saveRenewRecord(rec) {
  await withCollection(CERT_COLLECTION, async () => {
    await db.collection(CERT_COLLECTION).add({ data: rec })
  })
}

async function getOrCreateAccountKey() {
  const acme = require('acme-client')
  const genKey = async () => (await acme.crypto.createPrivateRsaKey()).toString()
  return withCollection(CERT_COLLECTION, async () => {
    const r = await db.collection(CERT_COLLECTION)
      .where({ kind: 'account' }).orderBy('createdAt', 'desc').limit(1).get()
    const rec = r.data && r.data[0]
    if (rec && rec.pem) {
      // 先校验已存密钥能否解析（历史上存过序列化损坏的 key 会报 DECODER 错）
      try {
        crypto.createPrivateKey(rec.pem)
        return rec.pem
      } catch (e) {
        log('已存账户密钥无效，重新生成:', e.message)
        const pem = await genKey()
        await db.collection(CERT_COLLECTION).doc(rec._id).update({ data: { pem, updatedAt: Date.now() } })
        log('无效密钥已覆盖为新生成的密钥')
        return pem
      }
    }
    const pem = await genKey()
    await db.collection(CERT_COLLECTION).add({ data: { kind: 'account', pem, createdAt: Date.now() } })
    log('LE 账户密钥已生成并入库')
    return pem
  })
}

function checkHttpTrigger(event) {
  // 云接入 HTTP 手动触发：?key=<RENEW_KEY>&force=1
  const q = (event && (event.queryStringParameters || event.query)) || {}
  return String(q.key || '') === RENEW_KEY
}

async function runRenew(force) {
  const t0 = Date.now()
  const last = await getLastRenew()
  if (!force && last && Date.now() - last.issuedAt < RENEW_INTERVAL_DAYS * 86400000) {
    const days = Math.floor((Date.now() - last.issuedAt) / 86400000)
    log(`上次签发于 ${days} 天前（<${RENEW_INTERVAL_DAYS} 天），跳过`)
    return { skipped: true, reason: `上次签发于 ${days} 天前`, lastCertId: last.certId }
  }
  const accountKeyPem = await getOrCreateAccountKey()
  const { keyPem, certPem } = await issueCert(accountKeyPem)

  const certId = await qiniuUploadCert(keyPem, certPem)
  await qiniuBindCert(certId)

  // 解析证书有效期
  let expireAt = null
  try {
    const x509 = new crypto.X509Certificate(certPem)
    expireAt = new Date(x509.validTo).getTime()
  } catch (e) { log('解析有效期失败(忽略):', e.message) }

  await saveRenewRecord({
    kind: 'renew', domain: DOMAIN, certId,
    cert: certPem, key: keyPem,
    issuedAt: Date.now(), expireAt,
    tookMs: Date.now() - t0,
    previousCertId: last ? last.certId : null
  })
  log(`续期完成 certId=${certId} 耗时 ${Date.now() - t0}ms`)
  return { ok: true, certId, expireAt, tookMs: Date.now() - t0 }
}

exports.main = async (event, context) => {
  try {
    // DNSPod 调试/清理模式（不触发续期）
    if (event && event.action === 'dnstest') {
      const sub = `_acme-challenge.${DOMAIN.replace(`.${DNS_DOMAIN}`, '')}`
      // 直接抓原始响应，看真实返回内容/头
      const body = querystring.stringify({
        login_token: `${DNSPOD_ID},${DNSPOD_TOKEN}`, format: 'json', domain: DNS_DOMAIN,
        sub_domain: sub, record_type: 'TXT'
      })
      const raw = await httpsReq('https://dnsapi.cn/Record.List', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': String(Buffer.byteLength(body)),
          'User-Agent': 'postdiy-cert-renew/1.0 (admin@peacelove.top)'
        },
        body
      })
      return {
        success: true,
        status: raw.status,
        headers: JSON.stringify(raw.headers || {}),
        text: (raw.text || '').slice(0, 1000)
      }
    }

    // 登记一次外部完成的续期（如手动换绑），让 45 天防重签保护生效
    if (event && event.action === 'record') {
      const certId = String(event.certId || '')
      if (!certId) return { success: false, message: '缺少 certId' }
      await saveRenewRecord({
        kind: 'renew', domain: DOMAIN, certId,
        cert: '', key: '',
        issuedAt: Date.now(), expireAt: null,
        tookMs: 0, previousCertId: null, note: '外部登记'
      })
      return { success: true, certId }
    }

    // 状态查询模式（不触发续期）
    if (event && event.action === 'status') {
      const last = await getLastRenew().catch(() => null)
      const lastErr = await withCollection(CERT_COLLECTION, async () => {
        const r = await db.collection(CERT_COLLECTION)
          .where({ kind: 'error', domain: DOMAIN }).orderBy('at', 'desc').limit(1).get()
        return (r.data && r.data[0]) || null
      }).catch(() => null)
      return {
        success: true,
        lastRenew: last ? { certId: last.certId, issuedAt: new Date(last.issuedAt).toISOString(), expireAt: last.expireAt ? new Date(last.expireAt).toISOString() : null } : null,
        lastError: lastErr ? { message: lastErr.message, at: new Date(lastErr.at).toISOString() } : null
      }
    }

    // 定时触发 / 手动 HTTP 均进入同一流程；HTTP 需带 key 鉴权
    const isHttp = !!(event && (event.path || event.headers))
    if (isHttp && !checkHttpTrigger(event)) {
      return { statusCode: 403, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, message: 'key 无效' }) }
    }
    const q = (event && (event.queryStringParameters || event.query)) || {}
    const force = String(q.force || '') === '1'
    const result = await runRenew(force)
    const payload = { success: true, data: result }
    return isHttp
      ? { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }
      : payload
  } catch (e) {
    log('续期失败:', e.message)
    // 失败也留痕，便于 status 查询
    try {
      await db.collection(CERT_COLLECTION).add({
        data: { kind: 'error', domain: DOMAIN, message: String(e.message).slice(0, 500), at: Date.now() }
      })
    } catch (_) { /* 集合不存在等，忽略 */ }
    const payload = { success: false, message: e.message }
    const isHttp = !!(event && (event.path || event.headers))
    return isHttp
      ? { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }
      : payload
  }
}
