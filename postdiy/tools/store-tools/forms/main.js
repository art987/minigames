/* =========================
   一、表单库数据（合并去重自三份模板）
========================= */
const CATEGORIES=[
 {id:"staff",name:"员工管理",forms:[
  {id:"schedule",name:"员工排班表",desc:"安排员工每周工作班次、岗位和休息时间。",cols:["序号","员工姓名","岗位","周一","周二","周三","周四","周五","周六","周日","备注"],rawMeta:true,meta:["排班周期：____月____日 — ____月____日","制定人：____________"],notes:"班次说明：早班________  中班________  晚班________  休息：休",noSign:true},
  {id:"attendance",name:"员工考勤记录表",desc:"记录员工每日上下班时间、迟到早退及出勤情况。",cols:["序号","员工姓名","日期","上班时间","下班时间","迟到/早退","请假情况","出勤确认","备注"],rawMeta:true,meta:["考勤月份：____年____月","部门：____________"],notes:"考勤说明：________________________________________________________________",noSign:true},
  {id:"daily",name:"员工每日工作安排表",desc:"明确每日工作任务、完成标准及责任人员。",cols:["序号","工作时间","工作任务","具体要求/标准","责任员工","完成情况","检查人","备注"],rawMeta:true,meta:["工作日期：____年____月____日","当日负责人：____________"],notes:"当日重点事项：____________________________________________________________",noSign:true},
  {id:"performance",name:"员工绩效考核表",desc:"从工作表现、服务质量、执行能力等维度进行评价。",cols:["考核项目","考核标准","分值","实际得分","表现记录/评价"],rawMeta:true,meta:["考核月份：____年____月","员工姓名：____________"],notes:"综合评价：________________________________________________________________",noSign:true},
  {id:"meeting",name:"员工会议记录表",desc:"记录会议主题、讨论事项、会议决定及任务落实。",cols:["序号","会议议题","讨论内容","会议决定","责任人","完成期限","跟进结果"],rawMeta:true,meta:["会议日期：____年____月____日","会议地点：____________"],notes:"会议总结：________________________________________________________________",noSign:true},
  {id:"reward",name:"员工奖惩记录表",desc:"记录员工奖励、表扬、违规及处理结果。",cols:["序号","日期","员工姓名","事项类型","具体事由","处理/奖励内容","经办人","员工签字"],rawMeta:true,meta:["记录月份：____年____月","负责人：____________"],notes:"补充说明：________________________________________________________________",noSign:true},
  {id:"suggestionstaff",name:"员工意见与沟通记录表",desc:"记录员工工作建议及管理沟通情况。",cols:["序号","日期","员工姓名","沟通主题","具体意见","处理意见","负责人","员工确认"]}
 ]},
 {id:"service",name:"客户服务与售后",forms:[
  {id:"appointment",name:"客户预约登记表",desc:"记录客户预约时间、项目及接待安排。",cols:["序号","预约日期","预约时间","客户姓名","联系电话","预约项目","接待人员","备注"]},
  {id:"arrival",name:"客户到店登记表",desc:"记录每日到店客户及到店目的。",cols:["序号","到店时间","客户姓名","联系电话","到店人数","到店目的","接待人员","离店时间"]},
  {id:"demand",name:"客户需求沟通记录表",desc:"记录客户具体需求与沟通结果。",cols:["序号","日期","客户姓名","需求内容","预算/要求","沟通人员","处理结果","客户确认"]},
  {id:"followup",name:"客户回访记录表",desc:"售后回访、服务体验及后续跟进。",cols:["序号","回访日期","客户姓名","联系方式","回访原因","客户反馈","跟进措施","回访人员"]},
  {id:"special",name:"特殊客户服务记录表",desc:"记录特殊需求、服务安排及注意事项。",cols:["序号","日期","客户姓名","特殊需求","服务安排","负责人","完成情况","备注"]},
  {id:"complaint",name:"顾客投诉处理记录表",desc:"记录顾客投诉内容、处理经过、结果及回访情况。",cols:["记录日期","顾客称呼（选填）","联系方式（选填）","涉及商品 / 服务","投诉内容","处理经过","处理结果","跟进人","顾客确认 / 回访"]},
  {id:"feedback",name:"顾客意见反馈表",desc:"收集顾客对商品、环境、服务等方面的意见建议。",cols:["反馈日期","反馈渠道","反馈类别","意见 / 建议内容","处理建议","跟进负责人","处理结果"]},
  {id:"exchange",name:"商品退换货登记表",desc:"登记商品退换原因、商品状态及处理结果。",cols:["序号","日期","商品名称","规格","数量","原订单 / 小票号","退换原因","处理方式","经办人","顾客确认"]},
  {id:"deposit",name:"顾客物品寄存登记表",desc:"登记顾客临时寄存物品及领取确认信息。",cols:["序号","寄存日期","寄存时间","物品描述","寄存凭证编号","顾客称呼","联系电话（选填）","领取时间","经办人","领取确认"]},
  {id:"lost",name:"客户遗失物品登记表",desc:"记录顾客遗失物品的发现、保管和领取。",cols:["序号","发现日期","物品名称","物品特征","发现地点","经手人","领取日期","领取人签字"]}
 ]},
 {id:"stock",name:"商品与库存",forms:[
  {id:"inventory",name:"商品库存盘点表",desc:"定期核对商品实际库存与账面数量，记录差异及处理结果。",cols:["序号","商品名称","规格 / 型号","单位","账面数量","实盘数量","差异","备注"]},
  {id:"purchasein",name:"商品进货登记表",desc:"记录每次采购商品的到货数量、单价及经手信息。",cols:["序号","进货日期","商品名称","规格","单位","数量","单价","金额","供应商","经手人"]},
  {id:"purchaseout",name:"商品出库登记表",desc:"记录销售领用、调拨等出库事项，便于追溯库存流向。",cols:["序号","出库日期","商品名称","规格","单位","数量","出库原因","领用 / 接收人","经办人"]},
  {id:"scrap",name:"商品损耗报废登记表",desc:"记录破损、过期、变质等损耗原因及审批确认情况。",cols:["序号","日期","商品名称","规格","数量","单位","损耗原因","处理方式","经办人","确认人"]}
 ]},
 {id:"finance",name:"财务与收支",forms:[
  {id:"revenue",name:"每日营业收入登记表",desc:"按支付方式记录每日营业收入，便于日结核对。",cols:["序号","日期","收入项目","现金","微信","支付宝","银行卡","其他","合计","收银员"]},
  {id:"expense",name:"日常支出登记表",desc:"记录门店日常零星支出及费用用途。",cols:["序号","日期","支出项目","用途说明","金额","支付方式","经办人","复核人"]},
  {id:"reimburse",name:"费用报销申请单",desc:"员工提交费用报销时填写，保留费用说明及审批签字。",cols:["报销人","所属部门 / 岗位","申请日期","费用类别","发生日期","金额","费用事由","票据张数","部门负责人","审批意见"]},
  {id:"pettycash",name:"备用金领用登记表",desc:"登记备用金领用、归还及余额变化。",cols:["序号","日期","领用人","领用事由","领用金额","归还金额","当前余额","经办人","确认人"]},
  {id:"cashhandover",name:"现金交接登记表",desc:"用于班次或每日现金交接，双方核对并签字确认。",cols:["交接日期","交班时间","接班时间","交班人","接班人","现金应有金额","实际金额","差额","差异说明","双方确认"]}
 ]},
 {id:"supply",name:"采购与供应商",forms:[
  {id:"purchasereq",name:"采购申请单",desc:"门店提出采购需求，记录申请原因、数量及审批意见。",cols:["申请部门","申请人","申请日期","预计到货日期","物品 / 商品名称","规格要求","申请数量","预计单价","采购用途","审批意见"]},
  {id:"supdelivery",name:"供应商送货验收单",desc:"供应商送货到店时核对品项、数量、质量并签字。",cols:["送货日期","供应商名称","送货单号","商品 / 物品名称","规格","单位","送货数量","实收数量","验收结果","异常说明"]},
  {id:"checkqty",name:"到货数量核对表",desc:"对照采购单与实际到货数量，记录短缺或多到情况。",cols:["序号","采购单号","商品名称","规格","单位","订购数量","实收数量","差异数量","差异说明","核对人"]},
  {id:"reconcile",name:"供应商对账确认单",desc:"用于双方核对一段周期内的供货金额及未结款项。",cols:["供应商名称","对账周期","对账日期","期初未结金额","本期采购金额","退货金额","已付款金额","应付余额","差异说明","双方确认签字"]},
  {id:"supplier",name:"供应商信息登记表",desc:"记录供应商基本信息及合作联系人。",cols:["序号","供应商名称","主营品类","联系人","联系电话","供货地址","合作方式","备注"]},
  {id:"sample",name:"采购样品确认记录表",desc:"记录采购样品规格、价格及确认意见。",cols:["序号","样品名称","供应商","规格型号","报价","样品情况","确认意见","确认人"]}
 ]},
 {id:"asset",name:"设备与物品",forms:[
  {id:"repair",name:"设备维修登记表",desc:"记录设备故障、维修过程、费用及验收结果。",cols:["序号","报修日期","设备名称","设备编号","故障现象","报修人","维修单位 / 人员","维修日期","维修费用","验收人"]},
  {id:"maintain",name:"设备保养记录表",desc:"按周期记录设备清洁、检查、润滑等保养事项。",cols:["设备名称","设备编号","保养周期","保养日期","保养项目","保养内容 / 结果","异常情况","执行人","复核人"]},
  {id:"tools",name:"工具领用归还登记表",desc:"记录门店工具借用、归还及状态核对。",cols:["序号","工具名称","规格 / 编号","数量","领用日期","领用人","计划归还日期","实际归还日期","归还状态","确认人"]},
  {id:"keys",name:"钥匙领用登记表",desc:"记录门店钥匙领用、归还及保管责任。",cols:["序号","钥匙名称 / 编号","领用日期","领用时间","领用人","用途","归还日期","归还时间","交接确认人"]},
  {id:"material",name:"门店物资领用申请表",desc:"员工申请领取门店日常物资。",cols:["序号","申请日期","物资名称","规格","申请数量","用途","申请人","审批结果"]}
 ]},
 {id:"safety",name:"安全与卫生",forms:[
  {id:"hygiene",name:"卫生清洁记录表",desc:"按区域记录日常清洁情况及检查确认。",cols:["日期","清洁区域","清洁内容","清洁时间","执行人","检查结果","检查人","备注"]},
  {id:"fire",name:"消防设施检查记录表",desc:"记录消防设施外观、状态及异常处理情况。",cols:["检查日期","检查区域","设施名称","检查项目","检查结果","异常情况","处理措施","检查人","复核人"]},
  {id:"hazard",name:"安全隐患排查登记表",desc:"登记经营场所发现的安全隐患及整改跟踪情况。",cols:["发现日期","隐患位置","隐患描述","风险情况","临时措施","整改责任人","计划完成日期","整改结果","复查人"]},
  {id:"disinfect",name:"消毒记录表",desc:"记录区域或用品消毒时间、方式及执行人员。",cols:["日期","消毒区域 / 物品","消毒方式 / 产品","开始时间","结束时间","执行人","检查人","备注"]}
 ]},
 {id:"dailyops",name:"交接与日常业务",forms:[
  {id:"express",name:"快递收发登记表",desc:"记录门店代收、寄出快递的基本信息及交接情况。",cols:["序号","日期","时间","快递公司","快递单号后四位","收 / 寄件人","物品简述","收发类型","经办人","领取 / 交接确认"]},
  {id:"itemhandover",name:"物品交接确认单",desc:"用于门店物品、资料或设备交接，明确双方责任。",cols:["交接日期","交接地点","交出方","接收方","交接物品 / 事项","数量 / 状态","注意事项","交出方签字","接收方签字"]},
  {id:"visitor",name:"外来人员来访登记表",desc:"登记外来访客来访目的、接待人员及离店时间。",cols:["序号","来访日期","来访时间","来访人员","单位 / 身份","联系电话（选填）","来访事由","接待人员","离店时间"]},
  {id:"handover",name:"重要事项交接确认表",desc:"用于岗位、人员变动时的重要事项交接。",cols:["序号","交接事项","当前情况","待办内容","交出人","接收人","确认日期","备注"]},
  {id:"confidential",name:"保密资料及文件签收表",desc:"记录内部文件、资料的发放和签收。",cols:["序号","文件名称","文件编号","发放日期","接收人","签收日期","归还情况","备注"]}
 ]},
 {id:"event",name:"活动与临时业务",forms:[
  {id:"gift",name:"礼品赠送登记表",desc:"记录活动或日常经营中的礼品发放数量及领取确认。",cols:["序号","发放日期","礼品名称","规格","发放数量","赠送原因 / 活动","领取对象 / 备注","经办人","确认人"]},
  {id:"eventmaterial",name:"活动物料领用登记表",desc:"登记活动前后宣传物料、用品的领用与归还情况。",cols:["序号","活动名称","物料名称","规格","单位","领用数量","归还数量","领用人","归还确认人"]}
 ]},
 {id:"review",name:"经营记录与复盘",forms:[
  {id:"dailyreview",name:"每日经营情况记录表",desc:"记录每日营业额、客流与经营情况。",cols:["日期","营业额","现金收入","线上收入","到店人数","成交人数","客单价","备注"]},
  {id:"salesanalysis",name:"商品销售统计表",desc:"统计商品销量、销售金额及库存变化。",cols:["序号","商品名称","规格","期初库存","销售数量","退货数量","期末库存","经手人"]},
  {id:"abnormal",name:"经营异常情况记录表",desc:"记录营业过程中出现的异常问题。",cols:["序号","发生日期","异常时间","异常事项","影响情况","临时处理","责任人员","后续措施"]},
  {id:"competitor",name:"周边市场观察记录表",desc:"记录周边竞品、价格及市场变化。",cols:["序号","日期","观察对象","主要产品/服务","价格情况","促销活动","观察内容","记录人"]},
  {id:"improvement",name:"门店问题改善跟踪表",desc:"对经营问题制定措施并跟踪落实。",cols:["序号","问题日期","问题描述","改善措施","责任人","计划完成日","实际完成日","验收结果"]},
  {id:"monthly",name:"月度经营复盘记录表",desc:"月度经营目标、实际表现与改进计划。",cols:["复盘项目","本月目标","实际完成","差异分析","存在问题","下月改进计划"]},
  {id:"activity",name:"经营活动效果评估表",desc:"复盘促销活动的投入、结果与经验。",cols:["评估项目","活动前计划","实际结果","差异说明","改进建议"]}
 ]},
 {id:"food",name:"餐饮美食",forms:[
  {id:"food-1",name:"食材验收记录表",desc:"记录每日食材进货、质量检查及验收结果。",cols:["序号","日期","供应商","食材名称","规格/单位","订购数量","实收数量","质量检查","验收结果","验收人"],notes:"验收时检查食材外观、新鲜程度、包装、生产日期及保质期。不合格食材应单独标记并及时处理。",sign:["采购人员","验收人员","负责人"]},
  {id:"food-2",name:"每日食材损耗记录表",desc:"记录食材加工、储存及经营过程中产生的损耗。",cols:["序号","日期","食材名称","原始数量","损耗数量","损耗原因","处理方式","记录人","复核人"],notes:"损耗原因可填写：加工损耗、变质、过期、操作失误、顾客退菜等。记录实际损耗数量。",sign:["记录人","厨师长","门店负责人"]},
  {id:"food-3",name:"冰箱温度检查记录表",desc:"用于冷藏、冷冻设备的日常温度巡检与确认。",cols:["序号","日期","检查时间","设备编号","设备名称","设定温度","实际温度","设备状态","异常处理","检查人"],notes:"建议根据门店食品安全管理制度设置温度标准。发现温度异常应及时处理并记录。",sign:["检查人员","复核人员","负责人"]}
 ]},
 {id:"beauty",name:"美容美业",forms:[
  {id:"beauty-1",name:"顾客护理服务记录表",desc:"记录顾客每次护理项目、服务过程及效果反馈。",cols:["序号","日期","顾客姓名","护理项目","服务部位","使用产品","服务时间","顾客反馈","服务人员"],notes:"本表用于门店内部服务登记。顾客个人信息及护理情况应妥善保管，未经同意不得公开。",sign:["服务人员","顾客确认","店长"]},
  {id:"beauty-2",name:"产品消耗登记表",desc:"登记护理产品、耗材的领用数量及实际使用情况。",cols:["序号","日期","产品名称","规格","期初数量","领用数量","实际使用","剩余数量","使用项目","领用人"],notes:"产品使用后及时登记，定期核对实际库存，发现异常消耗及时核查。",sign:["领用人","核对人","负责人"]},
  {id:"beauty-3",name:"仪器清洁消毒记录表",desc:"记录美容仪器、护理工具的清洁消毒及维护情况。",cols:["序号","日期","仪器/工具名称","设备编号","清洁时间","消毒方式","消毒用品","完成情况","操作人员","检查人"],notes:"按照设备说明书及适用的卫生规范执行清洁消毒，特殊设备应遵循专门操作要求。",sign:["操作人员","检查人员","负责人"]}
 ]},
 {id:"retail",name:"零售商店",forms:[
  {id:"retail-1",name:"商品进货验收表",desc:"登记供应商送货、商品数量、外观及质量验收情况。",cols:["序号","日期","供应商","商品名称","商品编码","规格","订购数量","实收数量","质量情况","验收人"],notes:"收货时核对商品名称、规格、数量及外包装。发现破损、错发、少发等情况应注明。",sign:["收货人","验收人","负责人"]},
  {id:"retail-2",name:"商品调拨记录表",desc:"记录商品在不同门店、仓库或区域之间的调拨。",cols:["序号","日期","商品名称","商品编码","规格","调出地点","调入地点","调拨数量","经办人","接收人"],notes:"商品调出、调入双方应核对实际数量及商品状态，完成后签字确认。",sign:["调出经办人","调入接收人","审核人"]},
  {id:"retail-3",name:"商品退换货登记表",desc:"登记顾客退换货申请、商品情况及处理结果。",cols:["序号","日期","顾客/订单","商品名称","商品数量","退换原因","商品状态","处理方式","经办人","确认人"],notes:"记录商品退换货原因及实际处理情况，按照门店售后政策办理。",sign:["顾客确认","经办人员","负责人"]}
 ]},
 {id:"pet",name:"宠物服务",forms:[
  {id:"pet-1",name:"宠物到店登记表",desc:"登记到店宠物基本信息、主人联系方式及服务需求。",cols:["序号","日期","宠物名称","宠物品种","年龄","主人姓名","联系电话","服务项目","特殊注意事项","接待人"],notes:"接待时确认宠物基本情况、性格特点及主人特别交代事项。紧急情况及时联系主人。",sign:["接待人员","宠物主人","负责人"]},
  {id:"pet-2",name:"宠物洗护服务记录表",desc:"记录宠物洗护项目、服务情况及交付确认。",cols:["序号","日期","宠物名称","主人姓名","洗护项目","毛发情况","皮肤情况","服务异常","服务人员","交付确认"],notes:"服务前检查宠物外观及状态，发现皮肤异常、外伤或其他问题时及时告知主人。",sign:["服务人员","宠物主人","店长"]},
  {id:"pet-3",name:"宠物寄养交接记录表",desc:"记录宠物寄养期间的物品、饮食、照护及交接情况。",cols:["序号","日期/时间","宠物名称","主人姓名","交接类型","饮食要求","随身物品","宠物状态","经办人员","双方签字"],notes:"交接时核对宠物状态、随身物品、饮食及特殊照护要求。寄养期间如有异常应及时联系主人。",sign:["交出人员","接收人员","宠物主人"]}
 ]},
 {id:"photo",name:"摄影工作室",forms:[
  {id:"photo-1",name:"拍摄订单确认表",desc:"确认拍摄内容、套餐、时间、地点及客户需求。",cols:["序号","日期","客户姓名","联系电话","拍摄类型","拍摄日期","拍摄地点","套餐内容","特别要求","接单人员"],notes:"拍摄前核对服务内容、拍摄时间、场地及客户特殊要求。涉及肖像使用的，应另行取得必要授权。",sign:["客户确认","摄影师","负责人"]},
  {id:"photo-2",name:"拍摄服装道具登记表",desc:"登记拍摄服装、道具的领取、使用及归还情况。",cols:["序号","日期","客户/订单","服装/道具名称","编号","领取数量","归还数量","物品状态","领取人","检查人"],notes:"领取和归还时检查物品数量及完整情况，如有损坏或遗失，应在备注中说明。",sign:["领取人员","归还人员","仓库管理"]},
  {id:"photo-3",name:"客户选片交付记录表",desc:"记录客户选片数量、修图要求及最终交付情况。",cols:["序号","日期","客户姓名","订单编号","拍摄主题","选片数量","精修数量","交付形式","交付日期","客户确认"],notes:"交付前核对照片数量、文件格式及客户约定的修图要求。客户素材应妥善保管。",sign:["选片人员","交付人员","客户签字"]}
 ]},
 {id:"education",name:"教育培训",forms:[
  {id:"education-1",name:"学生课堂表现记录表",desc:"记录学生课堂参与、学习表现及教师观察情况。",cols:["序号","日期","学生姓名","班级","课程名称","课堂参与","学习表现","待改进事项","教师评语","教师签字"],notes:"以客观、具体的课堂表现为记录依据，便于教师持续了解学生学习情况。",sign:["任课教师","教研负责人","复核人"]},
  {id:"education-2",name:"学生请假登记表",desc:"登记学生请假时间、原因、审批及返校情况。",cols:["序号","日期","学生姓名","班级","请假开始时间","请假结束时间","请假原因","家长联系方式","审批人","销假确认"],notes:"请假申请应按机构规定确认，涉及未成年人时应核实监护人信息及授权。",sign:["申请人/家长","审批人","销假确认人"]},
  {id:"education-3",name:"家长沟通记录表",desc:"记录教师与家长沟通的主要内容、反馈及后续跟进。",cols:["序号","日期","学生姓名","班级","沟通方式","沟通主题","教师反馈","家长意见","后续跟进","沟通人员"],notes:"沟通内容应客观准确，明确后续跟进事项及责任人员，注意保护学生和家庭隐私。",sign:["沟通教师","家长确认","负责人"]}
 ]},
 {id:"customer",name:"顾客维护与复购",forms:[
  {id:"cust-1",name:"老顾客回访计划表",desc:"规划回访对象、回访时间和跟进结果。",cols:["序号","顾客姓名","联系方式","上次消费","回访日期","回访内容","跟进结果","负责人"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]},
  {id:"cust-2",name:"沉睡顾客唤醒记录表",desc:"记录长期未到店顾客的联系与唤醒情况。",cols:["序号","顾客姓名","联系方式","最后到店日期","沉睡时长","联系方案","顾客反馈","是否复购"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]},
  {id:"cust-3",name:"会员生日及关怀记录表",desc:"记录生日、节日及重要节点的顾客关怀。",cols:["序号","顾客姓名","联系方式","生日日期","会员等级","关怀方式","执行日期","备注"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]}
 ]},
 {id:"marketing",name:"营销活动策划",forms:[
  {id:"mkt-1",name:"月度营销活动计划表",desc:"提前规划每月主题活动与推广安排。",cols:["序号","活动主题","活动时间","目标顾客","活动内容","优惠方案","预期目标","负责人"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]},
  {id:"mkt-2",name:"促销活动执行跟进表",desc:"跟踪活动准备、宣传、执行和现场情况。",cols:["序号","执行事项","具体要求","计划日期","完成日期","执行人员","完成情况","备注"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]},
  {id:"mkt-3",name:"营销活动效果复盘表",desc:"分析活动投入、到店人数、成交和实际收益。",cols:["活动名称","活动投入","到店人数","成交人数","成交金额","新增顾客","活动成本","活动总结"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]}
 ]},
 {id:"sales",name:"销售目标与业绩",forms:[
  {id:"sales-1",name:"月度营业目标分解表",desc:"把月度目标分解为每日及各项业务目标。",cols:["月份","月度目标","每日目标","已完成金额","剩余目标","完成率","差额","负责人"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]},
  {id:"sales-2",name:"每日销售目标追踪表",desc:"记录每日销售情况，及时发现目标差距。",cols:["日期","销售人员","每日目标","实际业绩","成交单数","客单价","完成率","备注"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]},
  {id:"sales-3",name:"员工销售目标跟进表",desc:"跟踪员工个人目标及阶段性业绩表现。",cols:["员工姓名","月度目标","本周目标","累计业绩","目标差额","完成率","待提升项目","主管签字"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]}
 ]},
 {id:"content",name:"宣传与内容运营",forms:[
  {id:"content-1",name:"每周朋友圈发布计划表",desc:"提前规划每周朋友圈宣传内容。",cols:["日期","发布主题","内容类型","配图准备","文案负责人","发布时间","是否发布","效果备注"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]},
  {id:"content-2",name:"门店拍摄素材清单",desc:"规划日常需要拍摄的产品、环境和服务场景。",cols:["序号","拍摄主题","拍摄场景","拍摄内容","拍摄要求","负责人","完成情况","素材位置"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]},
  {id:"content-3",name:"顾客好评与案例收集表",desc:"沉淀真实顾客反馈，积累宣传素材。",cols:["日期","顾客姓名","消费项目","反馈内容","评价渠道","是否授权展示","素材保存位置","备注"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]}
 ]},
 {id:"pricing",name:"商品定价与利润",forms:[
  {id:"price-1",name:"商品成本与定价核算表",desc:"记录商品成本、售价及预估毛利。",cols:["商品名称","进货成本","包装成本","其他成本","总成本","销售价格","毛利金额","毛利率"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]},
  {id:"price-2",name:"促销折扣利润测算表",desc:"测算不同折扣下的实际利润空间。",cols:["商品名称","原销售价","商品成本","优惠折扣","优惠后售价","单件毛利","预计销量","预计总毛利"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]},
  {id:"price-3",name:"畅销与滞销商品分析表",desc:"分析商品销售表现，优化商品组合。",cols:["商品名称","统计周期","销售数量","销售金额","库存数量","商品成本","销售表现","处理建议"],notes:"请根据门店实际经营情况填写，确保记录真实、完整。",sign:["填写人","审核人","日期"]}
 ]}
];

/* 当前分类：来自目录页 ?cat= 参数 */
const catId=new URLSearchParams(location.search).get("cat");
const category=CATEGORIES.find(c=>c.id===catId)||CATEGORIES[0];
document.getElementById("catTitle").textContent="/ 表单库 · "+category.name;
document.title="门店经营工具 · "+category.name+"纸质表单";

/* 表头填写信息行：按原模板规则生成 */
function metaFields(f){
 const n=f.name;
 if(/库存|进货|出库|损耗|到货|退换|快递|礼品|工具/.test(n))return ["日期 / 周期","门店 / 部门","仓库 / 区域"];
 if(/每日营业|日常支出|备用金|现金交接/.test(n))return ["日期","班次","门店 / 收银点"];
 if(/供应商/.test(n))return ["供应商","对账 / 业务日期","经办部门"];
 if(/采购申请/.test(n))return ["申请部门","申请人","申请日期"];
 if(/设备|钥匙|物品交接|物资|样品/.test(n))return ["门店 / 区域","记录日期","责任部门"];
 if(/顾客|客户|投诉|遗失/.test(n))return ["门店名称","记录日期","记录编号"];
 if(/卫生|消防|安全|消毒/.test(n))return ["门店 / 区域","检查日期","检查班次"];
 if(/外来人员|来访/.test(n))return ["门店名称","登记日期","值班人员"];
 if(/报销/.test(n))return ["门店名称","申请部门","申请编号"];
 return ["门店 / 部门","记录日期","记录人"];
}
/* 底部签字行：按原模板规则生成 */
function signFields(f){
 const n=f.name;
 if(/报销/.test(n))return ["申请人签字","部门负责人","审批人"];
 if(/交接|验收|对账/.test(n))return ["经办人","交出 / 送货方","接收 / 验收方"];
 if(/安全|消防|卫生|消毒|保养/.test(n))return ["执行人","检查人","负责人"];
 if(/投诉|反馈|回访/.test(n))return ["记录人","处理负责人","回访确认"];
 if(/考核|绩效|培训/.test(n))return ["考核人","部门负责人","员工确认"];
 return ["经办人","复核人","负责人"];
}

const COLORS=[
 "#F04452","#E91E63","#FF4081","#FF6B6B","#FF7043","#FF5722","#FF8A00","#FFA000",
 "#FFD600","#F4D03F","#8BC34A","#4CAF50","#00C853","#00A878","#26A69A","#00BFA5",
 "#7CB342","#00BCD4","#03A9F4","#2196F3","#2962FF","#3F51B5","#536DFE","#673AB7",
 "#7E57C2","#9C27B0","#AB47BC","#D500F9","#F8BBD0","#F48FB1","#EC407A","#FF80AB",
 "#C19A6B","#D4A373","#A3B18A","#527B4F","#344E41","#607D8B","#455A64",
 "#252525"
];

const defaultState={
 name:"木野美学",english:"MUYE BEAUTY",
 hours:"10:00 - 22:00",days:"周一至周日",logo:"",
 brand:"#F04452"
};
const SHARED_KEY="store_checklist_custom_v3";  /* 与检查手册共用商家资料 */

function escapeHTML(str){
 return String(str??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

/* =========================
   二、本地数据：商家资料与检查手册共用
========================= */
function loadState(){
 try{
  const data=JSON.parse(localStorage.getItem(SHARED_KEY)||"{}");
  return {...defaultState,...(data.state||{})};
 }catch(e){return {...defaultState}}
}
let state=loadState();

function saveState(){
 /* 读改写共享 key，保留检查手册的 taskOverrides 等字段 */
 try{
  const data=JSON.parse(localStorage.getItem(SHARED_KEY)||"{}");
  data.state=state;
  localStorage.setItem(SHARED_KEY,JSON.stringify(data));
 }catch(e){
  localStorage.setItem(SHARED_KEY,JSON.stringify({state}));
 }
}
document.documentElement.style.setProperty("--brand",state.brand);

/* =========================
   三、品牌颜色
========================= */
function hexToHsl(hex){
 let r=parseInt(hex.slice(1,3),16)/255;
 let g=parseInt(hex.slice(3,5),16)/255;
 let b=parseInt(hex.slice(5,7),16)/255;
 let max=Math.max(r,g,b),min=Math.min(r,g,b),h,s,l=(max+min)/2;
 if(max===min){h=s=0}else{
  let d=max-min;
  s=l>0.5?d/(2-max-min):d/(max+min);
  switch(max){
   case r:h=(g-b)/d+(g<b?6:0);break;
   case g:h=(b-r)/d+2;break;
   case b:h=(r-g)/d+4;break;
  }
  h/=6;
 }
 return {h:Math.round(h*360),s:Math.round(s*100),l:Math.round(l*100)};
}
function hslToHex(h,s,l){
 h/=360;s/=100;l/=100;
 let r,g,b;
 if(s===0){r=g=b=l}else{
  const hue=(p,q,t)=>{
   if(t<0)t+=1;if(t>1)t-=1;
   if(t<1/6)return p+(q-p)*6*t;
   if(t<1/2)return q;
   if(t<2/3)return p+(q-p)*(2/3-t)*6;
   return p;
  };
  let q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;
  r=hue(p,q,h+1/3);g=hue(p,q,h);b=hue(p,q,h-1/3);
 }
 const hex=x=>Math.round(x*255).toString(16).padStart(2,"0");
 return "#"+hex(r)+hex(g)+hex(b);
}
function setBrand(color){
 state.brand=color.toUpperCase();
 document.documentElement.style.setProperty("--brand",state.brand);
 saveState();
 renderPages();
}
/* 品牌色与白色按比例混合（表头底色 color-mix 等价实现） */
function mixWhite(hex,ratio){
 const c=i=>parseInt(hex.slice(i,i+2),16);
 const to=x=>Math.round(x).toString(16).padStart(2,"0");
 const w=1-ratio;
 return "#"+to(255*ratio+c(1)*w)+to(255*ratio+c(3)*w)+to(255*ratio+c(5)*w);
}
function adjustColor(){
 const h=+document.getElementById("hueRange").value;
 const s=+document.getElementById("satRange").value;
 const l=+document.getElementById("lightRange").value;
 const color=hslToHex(h,s,l).toUpperCase();
 state.brand=color;
 document.documentElement.style.setProperty("--brand",color);
 document.getElementById("hueValue").textContent=h+"°";
 document.getElementById("satValue").textContent=s+"%";
 document.getElementById("lightValue").textContent=l+"%";
 document.getElementById("colorPreview").style.background=color;
 document.getElementById("customHex").value=color;
 document.querySelectorAll(".swatch").forEach(el=>{
  el.classList.toggle("active",el.title.toUpperCase()===color);
 });
 saveState();
 renderPages();
}
function applyHex(){
 const input=document.getElementById("customHex");
 const value=input.value.trim();
 if(!/^#[0-9a-fA-F]{6}$/.test(value)){
  alert("请输入正确的 HEX 色值，例如 #F04452");
  return;
 }
 setBrand(value);
 renderWizard();
}
function toggleColorAdjust(){
 const panel=document.getElementById("colorAdjustPanel");
 const btn=document.getElementById("toggleColorAdjust");
 if(!panel||!btn)return;
 const willOpen=panel.hidden;
 panel.hidden=!willOpen;
 btn.textContent=willOpen?"收起微调":"微调";
}

/* =========================
   四、表单册页面内容
========================= */
function headerHTML(){
 return `<header class="page-header">
  <div class="brand-info">
   ${state.logo
    ?`<img class="brand-logo" src="${state.logo}" alt="门店 Logo">`
    :`<div class="brand-logo" style="display:grid;place-items:center;background:#F1F4EF;color:var(--brand);font-weight:800">LOGO</div>`}
   <div>
    <div class="brand-name">${escapeHTML(state.name||"我的门店")}</div>
    ${state.english?`<div class="brand-en">${escapeHTML(state.english)}</div>`:""}
   </div>
  </div>
  <div class="doc-tag">PAPER FORMS</div>
 </header>`;
}
function footerHTML(){
 return `<footer class="page-footer">
  <span>${escapeHTML(state.name||"我的门店")} · ${escapeHTML(category.name)}表单</span>
 </footer>`;
}

/* 封面 */
function coverHTML(){
 return `${headerHTML()}
  <div class="cover-title">
   <div class="eyebrow">PAPER FORM LIBRARY</div>
   <h2>${escapeHTML(category.name)}<br>纸质表单</h2>
   <p>规范记录 · 清晰交接 · 方便归档</p>
  </div>
  <div class="info-strip">
   <div class="info-cell">
    <div class="info-label">表单数量</div>
    <div class="info-value">${category.forms.length} 张</div>
   </div>
   <div class="info-cell">
    <div class="info-label">营业时间</div>
    <div class="info-value">${escapeHTML(state.hours)}</div>
   </div>
   <div class="info-cell">
    <div class="info-label">营业日期</div>
    <div class="info-value">${escapeHTML(state.days)}</div>
   </div>
  </div>
  <div class="section-heading">使用说明</div>
  <div class="cover-text">
   1. 本册收录「${escapeHTML(category.name)}」分类下全部纸质表单，自动套用门店抬头。<br>
   2. 每张表单的表格行数按 A4 版面自动排满，打印后逐项填写。<br>
   3. 字迹保持清晰，重要记录需经手人签字确认。<br>
   4. 表单按用途定期归档保存，方便查阅、盘点与工作交接。
  </div>
  <div class="cover-quote">记录真实 · 交接清楚 · 方便归档——让每一张表单都成为门店的经营档案。</div>`;
}

/* 表单页 */
function metaHTML(form){
 if(form.rawMeta){
  return form.meta.map(t=>`<div class="meta-item"><b>${escapeHTML(t)}</b></div>`).join("");
 }
 return metaFields(form).map(t=>`<div class="meta-item"><b>${escapeHTML(t)}：</b><span class="blank"></span></div>`).join("");
}
function signHTML(form){
 const list=form.noSign?[]:(form.sign||signFields(form));
 if(!list.length)return "";
 return `<div class="form-sigs">${list.map(t=>`<span>${escapeHTML(t)}：<span class="sigline"></span></span>`).join("")}</div>`;
}
/* 按列名推断列宽：长内容列加宽，数量/日期等短列收窄 */
function colWidths(form){
 const NARROW=/序号|日期|时间|数量|单位|单价|金额|年龄|分值|编号|票号|人数|班次|周期/;
 const WIDE=/项目|内容|说明|要求|事由|意见|备注|地址|描述|反馈|措施|原因|用途|情况|主题|标准|评价|纪要|经过|现象|建议|名称|姓名|产品|摘要|事项/;
 const units=form.cols.map(c=>{
  if(/序号/.test(c))return 2;
  let u=0;
  for(const ch of c.replace(/\s+/g,"")){
   u+=/[\u2E80-\u9FFF\uFF00-\uFFEF]/.test(ch)?1:0.55;
  }
  u+=1.6; /* 填写留白余量 */
  if(NARROW.test(c))u*=0.72;
  else if(WIDE.test(c))u*=1.45;
  return Math.max(u,2.4);
 });
 let pcts=units.map(u=>u/units.reduce((a,b)=>a+b,0)*100);
 pcts=pcts.map(p=>Math.min(Math.max(p,5),24));
 const sum=pcts.reduce((a,b)=>a+b,0);
 return pcts.map(p=>p/sum*100);
}
function tableHTML(form,from,to){
 const widths=colWidths(form);
 const colgroup=`<colgroup>${widths.map(w=>`<col style="width:${w.toFixed(2)}%">`).join("")}</colgroup>`;
 let body="";
 for(let r=from;r<to;r++){
  body+=`<tr>${form.cols.map((c,i)=>`<td>${i===0&&/序号/.test(c)?r+1:""}</td>`).join("")}</tr>`;
 }
 /* 表头字色按底色亮度自适应：品牌色很暗时混出的表头底色接近深色，改用白字保证可读 */
 const bg=mixWhite(state.brand,.14);
 const cc=i=>parseInt(bg.slice(i,i+2),16);
 const lum=(0.299*cc(1)+0.587*cc(3)+0.114*cc(5))/255;
 const ink=lum>=0.45?"#3A413A":"#FFFFFF";
 return `<table class="sheet">${colgroup}<thead><tr>${form.cols.map(c=>`<th style="color:${ink}">${escapeHTML(c)}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table>`;
}
function formPageHTML(form,rows){
 return `${headerHTML()}
  <div class="form-title-block">
   <div class="form-eyebrow">PAPER FORM</div>
   <h2>${escapeHTML(form.name)}</h2>
   <div class="form-desc">${escapeHTML(form.desc)}</div>
  </div>
  <div class="form-meta">${metaHTML(form)}</div>
  ${tableHTML(form,0,rows)}
  ${form.notes?`<div class="form-notes">${escapeHTML(form.notes)}</div>`:""}
  ${signHTML(form)}`;
}

/* =========================
   五、A4 智能排版
   与检查手册相同：按实际 A4 比例建立隐藏测量页。
   每张表单独占一页，表格行数自动排满 A4 版面。
========================= */
function createMeasurePage(content){
 const host=document.getElementById("measureHost");
 const shell=document.createElement("div");
 shell.className="page-shell";
 shell.innerHTML=`<article class="page">
  ${content}
  ${footerHTML()}
 </article>`;
 host.appendChild(shell);
 return shell.querySelector(".page");
}
function fitsPage(content){
 const host=document.getElementById("measureHost");
 host.innerHTML="";
 const page=createMeasurePage(content);
 const footer=page.querySelector(".page-footer");
 const pageRect=page.getBoundingClientRect();
 const footerRect=footer.getBoundingClientRect();
 const safeBottom=footerRect.top-pageRect.top-14;

 let maxBottom=0;
 [...page.children].forEach(el=>{
  if(el===footer)return;
  const rect=el.getBoundingClientRect();
  maxBottom=Math.max(maxBottom,rect.bottom-pageRect.top);
 });
 return maxBottom<=safeBottom;
}
/* 二分查找该表单在单页 A4 内能容纳的最大行数 */
function fillRows(form){
 let lo=1,hi=80,best=0;
 while(lo<=hi){
  const mid=(lo+hi)>>1;
  if(fitsPage(formPageHTML(form,mid))){best=mid;lo=mid+1}
  else hi=mid-1;
 }
 return best||1;
}
function buildDocumentPages(){
 const host=document.getElementById("measureHost");
 host.innerHTML="";
 const pages=[coverHTML()];
 category.forms.forEach(f=>pages.push(formPageHTML(f,fillRows(f))));
 host.innerHTML="";
 return pages;
}
function createPage(content){
 return `<div class="page-shell">
  <article class="page">
   ${content}
   ${footerHTML()}
  </article>
 </div>`;
}

let renderTimer=null;
function renderPages(){
 clearTimeout(renderTimer);
 renderTimer=setTimeout(()=>{
  const pages=buildDocumentPages();
  const container=document.getElementById("previewPages");
  container.innerHTML=pages.map(p=>createPage(p)).join("");

  const indicator=document.getElementById("pageIndicator");
  indicator.textContent=`第 1 页 / 共 ${pages.length} 页 · 左右滑动查看`;
  container.scrollLeft=0;

  container.onscroll=()=>{
   const shells=[...container.querySelectorAll(".page-shell")];
   const center=container.scrollLeft+container.clientWidth/2;
   let current=0,min=Infinity;
   shells.forEach((el,i)=>{
    const d=Math.abs(el.offsetLeft+el.offsetWidth/2-center);
    if(d<min){min=d;current=i}
   });
   indicator.textContent=`第 ${current+1} 页 / 共 ${pages.length} 页 · 左右滑动查看`;
  };
 },80);
}

/* 打印：直接使用已生成的表单册页面 */
let printing=false;
function downloadPDF(){
 if(printing)return;
 saveState();

 const runPrint=()=>{
  const pages=buildDocumentPages();
  const container=document.getElementById("previewPages");
  container.innerHTML=pages.map(p=>createPage(p)).join("");

  document.getElementById("wizardMask").classList.remove("show");
  document.getElementById("cropMask").classList.remove("show");

  document.getElementById("previewArea").style.display="block";
  document.getElementById("bottomBar").style.display="flex";

  printing=true;
  requestAnimationFrame(()=>{
   requestAnimationFrame(()=>{
    window.print();
   });
  });
 };

 if(renderTimer){
  clearTimeout(renderTimer);
  renderTimer=null;
 }
 runPrint();
}
window.addEventListener("afterprint",()=>{
 printing=false;
 renderPages();
});
window.addEventListener("resize",()=>{
 if(!printing)renderPages();
});

document.getElementById("previewPages").innerHTML="";
document.body.insertAdjacentHTML("beforeend",'<div class="measure-host" id="measureHost"></div>');
renderPages();

/* =========================
   六、定制向导（门店资料 + 品牌形象，与检查手册共用商家资料）
========================= */
let wizardStep=0;
const WIZARD_STEPS=["门店资料","品牌形象"];

function openWizard(){
 wizardStep=0;
 document.getElementById("wizardMask").classList.add("show");
 renderWizard();
}
function closeWizard(){
 document.getElementById("wizardMask").classList.remove("show");
}
function renderWizard(){
 document.getElementById("wizardTitle").textContent=WIZARD_STEPS[wizardStep];
 document.getElementById("progress").innerHTML=WIZARD_STEPS.map((s,i)=>
  `<span class="${i<=wizardStep?"active":""}"></span>`
 ).join("");
 document.getElementById("stepCaption").textContent=`第 ${wizardStep+1} 步，共 ${WIZARD_STEPS.length} 步`;

 const content=document.getElementById("wizardContent");

 if(wizardStep===0){
  content.innerHTML=`
   <div class="field">
    <label>门店中文名称</label>
    <input id="fName" value="${escapeHTML(state.name)}" placeholder="请输入门店名称">
   </div>
   <div class="field">
    <label>门店英文名称（选填）</label>
    <input id="fEnglish" value="${escapeHTML(state.english)}" placeholder="可不填写">
   </div>
   <div class="two-col">
    <div class="field">
     <label>营业时间</label>
     <input id="fHours" value="${escapeHTML(state.hours)}">
    </div>
    <div class="field">
     <label>营业日期</label>
     <input id="fDays" value="${escapeHTML(state.days)}">
    </div>
   </div>
   <p style="font-size:11px;color:#92978F;line-height:1.8">
    门店资料与「开店闭店检查手册」共用，修改后两个工具自动同步。
   </p>`;
 }else{
  const hsl=hexToHsl(state.brand);
  content.innerHTML=`
   <div class="field">
    <label>门店 Logo</label>
    <div class="upload-box">
     ${state.logo
      ?`<img class="logo-preview" src="${state.logo}">`
      :`<div class="logo-preview" style="display:grid;place-items:center;color:#A0A49E;font-size:11px">LOGO</div>`}
     <div>
      <label class="upload-label" for="logoFile">上传 Logo 并裁剪</label>
      <input id="logoFile" type="file" accept="image/*" onchange="uploadLogo(event)">
      <div style="font-size:11px;color:#969B94;margin-top:6px">建议使用清晰的正方形图片</div>
     </div>
    </div>
   </div>
   <div class="field">
    <label>选择品牌主题色</label>
    <div class="palette">
     ${COLORS.map(c=>
      `<button class="swatch ${state.brand.toUpperCase()===c.toUpperCase()?"active":""}" style="background:${c}" title="${c}" onclick="setBrand('${c}');renderWizard()"></button>`
     ).join("")}
    </div>
    <div class="color-hex">
     <input id="customHex" value="${state.brand}" placeholder="#F04452">
     <button class="secondary" onclick="applyHex()">应用色值</button>
     <button class="secondary" id="toggleColorAdjust" onclick="toggleColorAdjust()">微调</button>
    </div>
    <div class="color-adjust" id="colorAdjustPanel" hidden>
     <div class="color-adjust-head">
      <span class="color-adjust-title">精细调整颜色</span>
      <div class="color-current">
       当前颜色
       <span class="color-current-dot" id="colorPreview" style="background:${state.brand}"></span>
      </div>
     </div>
     <div class="adjust-row">
      <span>色相</span>
      <input id="hueRange" type="range" min="0" max="360" value="${hsl.h}" oninput="adjustColor()">
      <span class="adjust-value" id="hueValue">${hsl.h}°</span>
     </div>
     <div class="adjust-row">
      <span>饱和度</span>
      <input id="satRange" type="range" min="0" max="100" value="${hsl.s}" oninput="adjustColor()">
      <span class="adjust-value" id="satValue">${hsl.s}%</span>
     </div>
     <div class="adjust-row">
      <span>亮度</span>
      <input id="lightRange" type="range" min="0" max="100" value="${hsl.l}" oninput="adjustColor()">
      <span class="adjust-value" id="lightValue">${hsl.l}%</span>
     </div>
    </div>
   </div>`;
 }

 document.getElementById("prevBtn").style.visibility=wizardStep===0?"hidden":"visible";
 document.getElementById("nextBtn").textContent=wizardStep===WIZARD_STEPS.length-1?"完成并查看表单库":"下一步";
}
function saveCurrentStep(){
 if(wizardStep===0){
  state.name=document.getElementById("fName").value.trim()||"我的门店";
  state.english=document.getElementById("fEnglish").value.trim();
  state.hours=document.getElementById("fHours").value.trim();
  state.days=document.getElementById("fDays").value.trim();
  saveState();
 }
}
function nextStep(){
 saveCurrentStep();
 if(wizardStep<WIZARD_STEPS.length-1){
  wizardStep++;
  renderWizard();
  return;
 }
 closeWizard();
 renderPages();
}
function prevStep(){
 saveCurrentStep();
 if(wizardStep>0){
  wizardStep--;
  renderWizard();
 }
}

/* =========================
   七、Logo 裁剪
========================= */
let cropImage=null,cropRect=null,cropScale=1,cropOffset={x:0,y:0},cropDrag=null;
const cropCanvas=document.getElementById("cropCanvas");
const cropCtx=cropCanvas.getContext("2d");

function uploadLogo(event){
 const file=event.target.files?.[0];
 if(!file)return;
 if(!file.type.startsWith("image/")){
  alert("请选择图片文件");
  return;
 }
 const reader=new FileReader();
 reader.onload=e=>{
  const img=new Image();
  img.onload=()=>{
   cropImage=img;
   openCrop();
  };
  img.src=e.target.result;
 };
 reader.readAsDataURL(file);
}
function openCrop(){
 document.getElementById("cropMask").classList.add("show");
 const wrap=document.getElementById("cropWrap");
 const dpr=window.devicePixelRatio||1;
 cropCanvas.width=wrap.clientWidth*dpr;
 cropCanvas.height=wrap.clientHeight*dpr;
 cropScale=1;
 document.getElementById("cropZoom").value=1;
 const size=Math.min(cropCanvas.width,cropCanvas.height)*.68;
 cropRect={
  x:(cropCanvas.width-size)/2,
  y:(cropCanvas.height-size)/2,
  w:size,h:size
 };
 cropOffset={x:0,y:0};
 drawCrop();
}
function drawCrop(){
 if(!cropImage)return;
 const w=cropCanvas.width,h=cropCanvas.height;
 const dpr=window.devicePixelRatio||1;
 cropCtx.clearRect(0,0,w,h);
 cropCtx.fillStyle="#222";
 cropCtx.fillRect(0,0,w,h);

 const base=Math.max(w/cropImage.width,h/cropImage.height)*cropScale;
 const iw=cropImage.width*base,ih=cropImage.height*base;
 const ix=(w-iw)/2+cropOffset.x;
 const iy=(h-ih)/2+cropOffset.y;
 cropCtx.drawImage(cropImage,ix,iy,iw,ih);

 const r=cropRect;
 cropCtx.save();
 cropCtx.fillStyle="rgba(0,0,0,.56)";
 cropCtx.beginPath();
 cropCtx.rect(0,0,w,h);
 cropCtx.rect(r.x,r.y,r.w,r.h);
 cropCtx.fill("evenodd");
 cropCtx.strokeStyle="#fff";
 cropCtx.lineWidth=2*dpr;
 cropCtx.strokeRect(r.x,r.y,r.w,r.h);

 [[r.x,r.y],[r.x+r.w,r.y],[r.x,r.y+r.h],[r.x+r.w,r.y+r.h]].forEach(([x,y])=>{
  cropCtx.fillStyle="#fff";
  cropCtx.fillRect(x-6*dpr,y-6*dpr,12*dpr,12*dpr);
 });
 cropCtx.restore();
}
function setCropZoom(v){
 cropScale=Number(v);
 drawCrop();
}
function closeCrop(){
 document.getElementById("cropMask").classList.remove("show");
}
function confirmCrop(){
 if(!cropImage||!cropRect)return;
 const r=cropRect;
 const out=document.createElement("canvas");
 out.width=500;
 out.height=500;
 const ctx=out.getContext("2d");
 const base=Math.max(cropCanvas.width/cropImage.width,cropCanvas.height/cropImage.height)*cropScale;
 const iw=cropImage.width*base,ih=cropImage.height*base;
 const ix=(cropCanvas.width-iw)/2+cropOffset.x;
 const iy=(cropCanvas.height-ih)/2+cropOffset.y;
 const sx=(r.x-ix)/base;
 const sy=(r.y-iy)/base;
 const sw=r.w/base;
 const sh=r.h/base;
 ctx.drawImage(cropImage,sx,sy,sw,sh,0,0,500,500);
 state.logo=out.toDataURL("image/png");
 saveState();
 closeCrop();
 renderWizard();
}
cropCanvas.addEventListener("pointerdown",e=>{
 const rect=cropCanvas.getBoundingClientRect();
 const dpr=window.devicePixelRatio||1;
 const x=(e.clientX-rect.left)*dpr;
 const y=(e.clientY-rect.top)*dpr;
 const r=cropRect;
 const near=(a,b)=>Math.abs(a-b)<25*dpr;
 let corner=null;

 if(near(x,r.x)&&near(y,r.y))corner="tl";
 else if(near(x,r.x+r.w)&&near(y,r.y))corner="tr";
 else if(near(x,r.x)&&near(y,r.y+r.h))corner="bl";
 else if(near(x,r.x+r.w)&&near(y,r.y+r.h))corner="br";
 else if(x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)corner="move";

 cropDrag={x,y,rect:{...r},corner};
 cropCanvas.setPointerCapture(e.pointerId);
});
cropCanvas.addEventListener("pointermove",e=>{
 if(!cropDrag)return;
 const rect=cropCanvas.getBoundingClientRect();
 const dpr=window.devicePixelRatio||1;
 const x=(e.clientX-rect.left)*dpr;
 const y=(e.clientY-rect.top)*dpr;
 const dx=x-cropDrag.x,dy=y-cropDrag.y,r=cropDrag.rect;

 if(cropDrag.corner==="move"){
  cropRect={
   ...r,
   x:Math.max(0,Math.min(cropCanvas.width-r.w,r.x+dx)),
   y:Math.max(0,Math.min(cropCanvas.height-r.h,r.y+dy))
  };
 }else if(cropDrag.corner){
  const min=70*dpr;
  const size=Math.max(min,r.w+(cropDrag.corner.includes("r")?dx:-dx));
  let cx=r.x,cy=r.y;
  if(cropDrag.corner.includes("l"))cx=r.x+r.w-size;
  if(cropDrag.corner.includes("t"))cy=r.y+r.h-size;
  cropRect={x:cx,y:cy,w:size,h:size};
 }
 drawCrop();
});
cropCanvas.addEventListener("pointerup",()=>cropDrag=null);
cropCanvas.addEventListener("pointercancel",()=>cropDrag=null);

/* =========================
   八、商家信息自动带入（?m=商家ID，与检查手册一致）
========================= */
function loadPinyinLib(){
 return new Promise((resolve,reject)=>{
  if(window.pinyinPro)return resolve();
  const urls=[
   "https://cdn.jsdelivr.net/npm/pinyin-pro/dist/index.js",
   "https://unpkg.com/pinyin-pro/dist/index.js"
  ];
  const tryNext=i=>{
   if(i>=urls.length)return reject(new Error("拼音库加载失败"));
   const s=document.createElement("script");
   s.src=urls[i];
   s.onload=()=>window.pinyinPro?resolve():tryNext(i+1);
   s.onerror=()=>tryNext(i+1);
   document.head.appendChild(s);
  };
  tryNext(0);
 });
}
function toPinyin(name){
 try{
  return window.pinyinPro.pinyin(name,{toneType:"none",type:"array"}).join("").toUpperCase();
 }catch(e){return ""}
}
(async function applyMerchantInfo(){
 const id=new URLSearchParams(location.search).get("m");
 if(!id)return;
 try{
  const res=await fetch("https://api.peacelove.top/firework-show",{
   method:"POST",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({action:"merchantBrief",id})
  });
  const data=await res.json();
  const m=data&&data.success&&data.data;
  if(!m)return;
  let changed=false;
  let syncName=false;
  // 商家名称：与上次同步值不同才覆盖，保留用户的手工修改
  if(m.name&&m.name!==state.mName){
   state.mName=m.name;
   state.name=m.name;
   syncName=true;
   changed=true;
  }
  // 英文名：自动生成拼音；仅当商家名变更或英文名仍是上次自动生成的值时覆盖（保留手工修改）
  const py=await loadPinyinLib().then(()=>toPinyin(m.name)).catch(()=>"");
  if(py&&(syncName||state.english===state.enAuto)){
   state.english=py;
   state.enAuto=py;
   changed=true;
  }
  // Logo：有新 logo 即同步到表单页眉
  if(m.logo&&m.logo!==state.logo){
   state.logo=m.logo;
   changed=true;
  }
  if(changed){
   saveState();
   renderPages();
  }
 }catch(e){}
})();

document.addEventListener("keydown",e=>{
 if(e.key==="Escape"){
  closeWizard();
  closeCrop();
 }
});
