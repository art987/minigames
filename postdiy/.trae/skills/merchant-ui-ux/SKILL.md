---
name: merchant-ui-ux
description: 按本项目设计规范系统性设计/重构商家社区（Taro weapp）页面 UI 与交互。当用户要求优化、重构、设计商圈/商家社区任何页面的界面、布局、交互、弹窗、组件样式时使用。Do not use for 云函数/数据逻辑。
---

# 商家社区 UI/UX 设计与重构

做设计负责人，不是改样式的工匠。每个页面先给设计判断，再动手。配合全局 `frontend-design` 技能的审美原则（避免模板化 AI 味：不要滥用 ALL-CAPS eyebrow、不要所有卡片同一圆角同一阴影、动效只在回应操作时用）。

## 先看规范再动手

- 设计令牌唯一来源：`wechat-mini/src/styles/comm.scss`（`$mc-*` 变量：色板/圆角/间距/字号/阴影）。禁止新增与之冲突的裸色值；新色值先进 comm.scss
- 视觉关键词：简洁、清晰、精致、可信赖、商业感；`$mc-brand` 红只用于主操作/选中/重要提示，一屏只留一个主按钮
- 样式用 CSS Modules（`*.module.scss`）+ rpx（1px=2rpx）；图标用 LinIcon（mask）/HubIcon（内联 svg），禁止 emoji 当图标

## 改版流程（每页必走）

1. 读目标页面 tsx + module.scss，列出当前信息层级问题（层级混乱/密度失衡/缺少反馈/触达不达标）
2. 给 3-5 句设计计划：信息层级、空间节奏、哪里是视觉焦点、删了什么
3. 实施：只动该页面的 tsx/scss，复用公共组件（BottomSheet/PostCard/MerchantCard/SmartTextarea/LinIcon），不要为单页新建平行组件
4. 自测：H5 dev server（localhost:10086）已热更新，用浏览器截图核对层级与对齐；发现错位继续修，不要让用户当测试员
5. 需要真机看效果时：`npm run build:weapp` 后用微信开发者工具 CLI 生成 preview 二维码

## 移动端 UX 硬性底线

- 可点区域 ≥ `$mc-touch`(88rpx)；主按钮高 `$mc-btn-h`(96rpx)
- 字号层级只用 `$mc-title/body-lg/body/hint2/hint`，同屏不超过 3 级
- 卡片圆角：普通 `$mc-radius`，容器 `$mc-radius-lg`；阴影只用 `$mc-shadow`，不叠加多层阴影
- 弹窗统一走 BottomSheet（底部抽屉）/居中弹窗（mcPop）体系，不混用第三种样式
- 空状态必须给「下一步做什么」的引导，不是只放一张灰图
- 每个可点元素有 hover/press 反馈（`hoverClass` + `hoverStayTime=80`）

## 文案

- 按钮写用户动作（「保存资料」不写「提交」）；同一动作全流程同名
- 空态/错误给方向：哪里失败、点什么能继续；错误不道歉不模糊
