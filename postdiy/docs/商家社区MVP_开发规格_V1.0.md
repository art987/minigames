shangc# 商家社区 MVP · 开发规格 V1.0

> 依据共识制定：绑定闪喵用户 / 互动仅「联系授权 + 举报」/ 先发后审（内容安全检测）/ TCB 复用现有架构 / 图片走云存储 CDN。
> 状态：待评审，未开工。

---

## 1. 背景与决策记录

| 决策点 | 结论 |
|---|---|
| 用户体系 | 复用闪喵用户（`wx-login` 云函数 + `users` 集合，storage key `postdiy_mini_user`），不建独立账号 |
| 互动深度 | 无评论/私信；连接方式 = 商家授权后查看联系方式（记录查看）+ 举报 |
| 审核机制 | 先发后审：发布时同步过 `msgSecCheck`（文本）+ `imgSecCheck`（图片，压缩后 ≤300KB） |
| 数据表 | 仅 3 张：`merchant` / `post` / `report` |
| 服务器压力 | 列表分页 10 条纯文本 + 封面缩略，图片全部走云存储（CDN 下载，不占服务器带宽），无轮询/实时 |

---

## 2. 页面与路由

新增 4 个页面（`app.config.ts` pages 注册）：

| 路径 | 职责 |
|---|---|
| `pages/merchant/index` | 社区首页：双 tab（找商家 / 社区）+ 筛选条 + 分页列表 |
| `pages/merchant/detail` | 商家主页：资料展示 + 「我能提供/正在寻找」+ 图片 + 联系方式授权查看 + 举报 |
| `pages/merchant/publish` | 发布页：帖子类型三选一（交流/找合作/需求求助）+ 地区 + 行业 + 正文 + 图片 + 有效期 |
| `pages/merchant/edit` | 入驻 / 商家资料编辑（同一页面，已有商家则回填） |

**入口**：`pages/pocket/index` 的工具卡片由后台 `get-app-config` 的 `pocketTools` 配置，新增一项 `{ name:'商家社区', link:'/pages/merchant/index', ... }`；本地兜底缓存同步加一项（后台没配也能进）。

**管理员面板**：不建独立页面，在 `pages/merchant/index` 内：当前 openid 命中管理员白名单时，列表项长按弹出管理菜单（下架帖子 / 删除商家 / 标记违规）。

---

## 3. 数据模型（云数据库集合）

### 3.1 `merchant` 商家

```js
{
  _id: '',
  ownerOpenId: '',            // 绑定 wx-login 的 openid，一人一个商家（MVP 限一个）
  userId: '',                 // users 集合 _id，便于后续按用户查询
  name: '',                   // 商家名称（必填，≤20 字）
  bizType: 'store|studio|company|provider|supplier',  // 经营主体类型（必填，字典 §5）
  industryCode: '',           // 一级行业码（必填，字典 §5）
  regionCode: '',             // 行政区划码（必填，省+市+区，如 440103），regionName 冗余存中文名
  address: '',                // 门店地址 / 服务范围（选填，≤60 字）
  intro: '',                  // 介绍（选填，≤200 字）
  provideText: '',            // 我能提供什么（建议填写，≤100 字）
  seekText: '',               // 我正在寻找什么（选填，≤100 字）
  images: ['cloud://...'],    // 可选，≤2 张 fileID，单张 ≤300KB（压缩后上传）
  contactPhone: '',           // 联系电话（选填，仅授权后可见）
  contactWechat: '',          // 微信号（选填，仅授权后可见）
  contactOpen: false,         // 联系方式授权开关（默认 false）
  contactViews: 0,            // 被查看次数（计数器，后续商业化数据）
  status: 'active|off|banned', // active 正常 / off 商家自己隐藏 / banned 违规封禁
  createdAt: 0, updatedAt: 0
}
```

### 3.2 `post` 帖子

```js
{
  _id: '',
  ownerOpenId: '', ownerName: '', ownerMerchantId: '',  // 冗余商家信息，展示用
  type: 'talk|coop|need',     // 交流 / 找合作 / 需求求助
  title: '',                  // 标题（必填，≤30 字）
  body: '',                   // 正文（必填，≤500 字）
  industryCode: '',           // 行业码（必填）
  regionCode: '', regionName: '',  // 地区码（必填）
  images: ['cloud://...'],    // 可选，≤2 张 fileID，单张 ≤300KB（压缩后上传）
  expireAt: 0,                // 有效期毫秒时间戳；talk 类型为 0（永久），coop/need 必填（7/15/30 天三档）
  status: 'checking|active|expired|removed|banned',
  // checking 仅图片异步审核期间短暂出现，文本通过即 active
  reportCount: 0,
  createdAt: 0
}
```

### 3.3 `report` 举报

```js
{
  _id: '',
  target: 'merchant|post',
  targetId: '',
  reason: 'fake|contact|ad|illegal|other',  // 字典化原因，other 时附 note（≤100 字）
  note: '',
  reporterOpenId: '',         // 同一 openid 对同一对象仅记一次（查重）
  status: 'open|resolved',
  createdAt: 0
}
```

**索引**（TCB 控制台建）：
- `merchant`: `ownerOpenId` 唯一；`(status, regionCode)`、`(status, industryCode)`、`(name)` 
- `post`: `(status, expireAt, createdAt)`、`(status, regionCode, type)`、`(status, industryCode, type)`、`ownerOpenId`
- `report`: `(status, createdAt)`

---

## 4. 云函数设计

新建**单函数** `merchant-comm`（多 action 路由，减少函数数量），入参 `{ action, ...payload }`，返回沿用现有 `unwrap` 约定的 `{ success, message, data }`。

| action | 入参 | 返回 / 说明 |
|---|---|---|
| `createMerchant` | merchant 全量字段 | 校验必填 → msgSecCheck(name/intro/provide/seek) → 查重 ownerOpenId → 写入，status=active |
| `updateMerchant` | _id + 可改字段 | 仅 ownerOpenId 本人；正文类字段同样过 msgSecCheck |
| `setContactOpen` | _id, contactOpen | 仅本人；关闭即对外隐藏 |
| `listMerchants` | scope(all|province|city)+industryCode+keyword+page | 投影：name/bizType/industryCode/regionName/intro截断80/provide/seek/封面1张/contactOpen；status=active；10 条/页 |
| `getMerchant` | _id | 全量（联系方式字段仅 contactOpen=true 时返回，否则返回 null） |
| `viewContact` | merchantId | contactOpen=true 才允许；`contactViews+1`（原子自增）；返回联系方式 |
| `createPost` | post 字段 | 必填+有效期校验 → msgSecCheck(title/body) 同步 → 写入 active；images 若有 → `mediaCheckAsync` 异步审图 |
| `listPosts` | type?+scope+industryCode+page | 投影：type/title/body截断120/封面1张/ownerName/expireAt/createdAt；过滤 `status=='active' && (expireAt==0 \|\| expireAt>now)`；10 条/页 |
| `closePost` | postId | 仅本人；status=removed（主动关闭） |
| `myStuff` | - | 我的商家 + 我的帖子列表（本人可见 removed/expired） |
| `report` | target/targetId/reason/note | 查重后写入；`reportCount+1`；≥5 时自动置 status=removed（阈值可调） |
| `adminAct` | act(delPost/banMerchant/resolveReport)+id | 校验 openid ∈ 管理员白名单（函数环境变量 `ADMIN_OPENIDS`） |

**定时任务**（`merchant-comm/config.json` triggers，每日 03:00）：`expireAt>0 && expireAt<now && status=='active'` 批量置 `expired`。

**内容安全**：
- 文本：`cloud.openapi.security.msgSecCheck`（同步，发布/编辑时调用，version 2）；需在 `config.json` 的 `permissions.openapi` 声明。
- 图片：`cloud.openapi.security.mediaCheckAsync`（异步，结果回调里违规则 post/merchant 置 removed）；MVP 图片审核可先接回调函数 `merchant-comm-cb`，若嫌重可先仅文本同步审 + 举报兜底（二选一，开发时定）。

---

## 5. 字典（写死在前端常量 + 云函数共享常量文件）

**行业（一级，约 20 个）**：餐饮美食 / 零售百货 / 服装鞋包 / 美业个护 / 家居家装 / 建材五金 / 汽车服务 / 教育培训 / 文娱体育 / 医疗健康 / 物流运输 / 商务服务 / 广告设计 / IT互联网 / 农业生鲜 / 食品饮料 / 机械制造 / 纺织加工 / 电商微商 / 其他。

**主体类型**：实体门店 / 工作室 / 企业品牌 / 个人服务商 / 供应商批发。

**地区**：微信自带 `<picker mode="region">` 选择省市区，前端取编码映射（行政区划码常量表只存到市级，区县可存 name）；筛选粒度 = 省（前 2 位）/ 市（前 4 位）/ 全国。

**有效期档位**：7 天 / 15 天 / 30 天。

---

## 6. 图片方案（首版启用：可选上传，严格限制）

**规则**：商家主页与帖子均可选上传图片，**最多 2 张**，单张压缩至 **≤300KB** 后才上传，**禁止原图直接上传存储**。

1. 选图：`Taro.chooseMedia({ count: 2, mediaType:['image'], sizeType:['compressed'] })`，商家可选不上传；
2. 压缩：`Taro.compressImage` 按质量梯度（80→60→40）循环压，直到 ≤300KB；接口不可用或压不到时兜底 canvas 重绘缩放；**超过 300KB 的图一律拒绝上传**；
3. 上传：`wx.cloud.uploadFile`（cloudPath: `merchant/{openid}/{ts}-{rand}.jpg`）存 `fileID`（cloud://）；
4. 渲染：`<Image src="cloud://...">` 直接支持云文件ID，下载走云存储 CDN，不占服务器带宽；
5. 审核：云函数发布/保存时 `cloud.downloadFile` 拉回图片（云内下载，不耗外部带宽）→ `security.imgSecCheck` 同步检测（300KB < 1MB 限制，无需异步回调）→ 违规拒绝提交；`config.json` permissions.openapi 加 `security.imgSecCheck`；
6. 删除：表单内可删已上传图（前端 `wx.cloud.deleteFile` 清理）；每张展示上传进度。

---

## 7. 关键交互流程

**资料完善引导（核心增长机制）**：社区的价值来自资料完整度，首页必须持续引导认领与完善：
- 未登录 → 登录引导卡；
- 已登录未入驻 → 首页顶部大引导卡「认领商家身份」（列出权益：拥有主页、同城曝光、发布合作与需求、公开联系方式接生意），按钮进 `edit` 页；发布页对未入驻用户直接拦截并跳转入驻；
- 已入驻但资料不完整（缺 regionCode/address/provideText/seekText/contactOpen 任一）→ 首页顶部细横幅「完善资料，让同城商家找到你 →」进 `edit` 页；
- `edit` 页入驻表单按 10 秒能填完设计：名称 + 行业 + 地区三步必填，其余选填后补。

**联系授权查看**：
```
商家主页 [查看联系方式]
  ├─ contactOpen=false → 按钮置灰，显示"商家未公开联系方式"
  └─ contactOpen=true → 点击 → viewContact（云函数记录 +1 并返回）
       → 弹层展示 电话（可拨打）/ 微信号（可复制），每次打开弹层都调 viewContact（重复查看不查重，商家看到的"热度"更真实）
```

**发布**：发布页必填校验 → 提交 → 云函数同步文本审（msgSecCheck）+ 图片审（imgSecCheck）→ 通过即返回成功并跳回列表（先发后审）。

**举报**：帖子详情 / 商家主页右上角「···」→ 举报 → 字典原因选择 → report 写入。自动下架阈值：reportCount ≥ 5。

**免责声明**：发布页底部固定文案「信息由用户自行发布，请自行甄别真伪，平台不担保任何交易。涉及资金往来请谨慎。」社区首页底部同款。

---

## 8. 管理能力（低成本方案）

- 日常管理：TCB 云开发控制台直接查改 3 个集合；
- 高频操作：`pages/merchant/index` 管理员白名单长按菜单（下架 / 删商家 / 处理举报），调 `adminAct`；
- 举报处理：管理菜单里加「待处理举报」入口（adminAct 的 list/resolve）。

---

## 9. 带宽与成本控制

| 措施 | 说明 |
|---|---|
| 无原图 | 前端压缩至 ≤300KB 才上传，禁止原图；列表只传封面 1 张 fileID，卡片主视觉=行业色块+可选图 |
| 投影查询 | 列表不返回 body 全文 / 联系方式；纯文本字段，单条 <2KB |
| 分页 | 10 条/页，skip/limit（总量 <1 万时够用；后续量大改 cursor 分页） |
| 无实时 | 不用 watch/轮询，用户下拉刷新 |
| 限频 | 同一 openid 每日发帖 ≤5 条、举报 ≤10 条（云函数内计数，防刷） |

---

## 10. 扩展预留（不改表结构即可加）

| 未来功能 | 挂点 |
|---|---|
| 合作申请/响应 | 新增 `cooperation` 集合挂 postId；post 现有字段不动 |
| 多门店 | 新增 `store` 集合挂 merchantId；merchant 加 `hasStores` 标记 |
| 二级行业 / 商圈标签 | industryCode 加后缀（如 `cat-food`），字典文件加映射 |
| VIP 高级主页（更多图片、推荐位） | merchant 加 `vipBadge` 字段；listMerchants 按 `users.vipExpire` 排序加权 |
| 有效线索统计 | contactViews 计数器已在，后续按日拆表即可 |

---

## 11. 验收清单

- [ ] 未登录进入社区 → 触发微信快捷登录后再浏览；发布/入驻必须登录
- [ ] 入驻表单：必填校验、行业/地区字典选择、提交后主页生成；图片可选上传 ≤2 张、单张压缩 ≤300KB（构造 >300KB 原图实测被拒）、未选图可正常发布
- [ ] 「我能提供/正在寻找」在主页与商家卡片流中可见
- [ ] 商家卡片/帖子卡片为行业色块+图标+名称的纯文本样式（无图片），视觉统一
- [ ] 列表三档筛选（全国/同省/同城）+ 行业筛选 + 分页加载 + 空状态文案（诚实提示该地区暂无商家）
- [ ] 帖子发布：talk 无有效期 / coop-need 必选有效期；过期帖在列表不可见、本人"我的发布"可见（灰色）
- [ ] 联系方式：未授权不可看；授权后查看计数 +1；商家撤回授权后立即不可看
- [ ] msgSecCheck 拦截违规文本（构造敏感词实测）；举报 ≥5 自动下架
- [ ] 管理员长按菜单可用；白名单外的 openid 调 adminAct 被拒
- [ ] 定时任务：手动构造 expireAt 过去的帖子，触发后变 expired

---

## 12. 开发切分建议

1. **云函数 + 数据库**（merchant-comm 全部 action、索引、定时任务、msgSecCheck）；
2. **入驻 + 商家主页**（edit/detail 两页，先把供给侧跑通）；
3. **社区首页 + 发布页**（列表/筛选/分页/发帖）；
4. **联系授权 + 举报 + 管理菜单**；
5. 联调走自动化测试（沿用烟花页的 miniprogram-automator 流程），提审前核对「商家展示/信息发布」类目要求。
