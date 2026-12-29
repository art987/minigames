/* =========================
   一、表单库数据（合并去重自三份模板）
========================= */
const CATEGORIES=[
 {id:"staff",name:"员工管理",forms:[
  {id:"schedule",name:"员工排班表",desc:"安排员工每周工作班次、岗位和休息时间。",cols:["序号","员工姓名","岗位","周一","周二","周三","周四","周五","周六","周日","备注"],rows:10,rawMeta:true,meta:["排班周期：____月____日 — ____月____日","制定人：____________"],notes:"班次说明：早班________  中班________  晚班________  休息：休",noSign:true},
  {id:"attendance",name:"员工考勤记录表",desc:"记录员工每日上下班时间、迟到早退及出勤情况。",cols:["序号","员工姓名","日期","上班时间","下班时间","迟到/早退","请假情况","出勤确认","备注"],rows:12,rawMeta:true,meta:["考勤月份：____年____月","部门：____________"],notes:"考勤说明：________________________________________________________________",noSign:true},
  {id:"daily",name:"员工每日工作安排表",desc:"明确每日工作任务、完成标准及责任人员。",cols:["序号","工作时间","工作任务","具体要求/标准","责任员工","完成情况","检查人","备注"],rows:10,rawMeta:true,meta:["工作日期：____年____月____日","当日负责人：____________"],notes:"当日重点事项：____________________________________________________________",noSign:true},
  {id:"performance",name:"员工绩效考核表",desc:"从工作表现、服务质量、执行能力等维度进行评价。",cols:["考核项目","考核标准","分值","实际得分","表现记录/评价"],rows:9,rawMeta:true,meta:["考核月份：____年____月","员工姓名：____________"],notes:"综合评价：________________________________________________________________",noSign:true},
  {id:"meeting",name:"员工会议记录表",desc:"记录会议主题、讨论事项、会议决定及任务落实。",cols:["序号","会议议题","讨论内容","会议决定","责任人","完成期限","跟进结果"],rows:8,rawMeta:true,meta:["会议日期：____年____月____日","会议地点：____________"],notes:"会议总结：________________________________________________________________",noSign:true},
  {id:"reward",name:"员工奖惩记录表",desc:"记录员工奖励、表扬、违规及处理结果。",cols:["序号","日期","员工姓名","事项类型","具体事由","处理/奖励内容","经办人","员工签字"],rows:9,rawMeta:true,meta:["记录月份：____年____月","负责人：____________"],notes:"补充说明：________________________________________________________________",noSign:true},
  {id:"suggestionstaff",name:"员工意见与沟通记录表",desc:"记录员工工作建议及管理沟通情况。",cols:["序号","日期","员工姓名","沟通主题","具体意见","处理意见","负责人","员工确认"],rows:7}
 ]},
 {id:"service",name:"客户服务与售后",forms:[
  {id:"appointment",name:"客户预约登记表",desc:"记录客户预约时间、项目及接待安排。",cols:["序号","预约日期","预约时间","客户姓名","联系电话","预约项目","接待人员","备注"],rows:8},
  {id:"arrival",name:"客户到店登记表",desc:"记录每日到店客户及到店目的。",cols:["序号","到店时间","客户姓名","联系电话","到店人数","到店目的","接待人员","离店时间"],rows:9},
  {id:"demand",name:"客户需求沟通记录表",desc:"记录客户具体需求与沟通结果。",cols:["序号","日期","客户姓名","需求内容","预算/要求","沟通人员","处理结果","客户确认"],rows:7},
  {id:"followup",name:"客户回访记录表",desc:"售后回访、服务体验及后续跟进。",cols:["序号","回访日期","客户姓名","联系方式","回访原因","客户反馈","跟进措施","回访人员"],rows:8},
  {id:"special",name:"特殊客户服务记录表",desc:"记录特殊需求、服务安排及注意事项。",cols:["序号","日期","客户姓名","特殊需求","服务安排","负责人","完成情况","备注"],rows:7},
  {id:"complaint",name:"顾客投诉处理记录表",desc:"记录顾客投诉内容、处理经过、结果及回访情况。",cols:["记录日期","顾客称呼（选填）","联系方式（选填）","涉及商品 / 服务","投诉内容","处理经过","处理结果","跟进人","顾客确认 / 回访"],rows:8},
  {id:"feedback",name:"顾客意见反馈表",desc:"收集顾客对商品、环境、服务等方面的意见建议。",cols:["反馈日期","反馈渠道","反馈类别","意见 / 建议内容","处理建议","跟进负责人","处理结果"],rows:8},
  {id:"exchange",name:"商品退换货登记表",desc:"登记商品退换原因、商品状态及处理结果。",cols:["序号","日期","商品名称","规格","数量","原订单 / 小票号","退换原因","处理方式","经办人","顾客确认"],rows:10},
  {id:"deposit",name:"顾客物品寄存登记表",desc:"登记顾客临时寄存物品及领取确认信息。",cols:["序号","寄存日期","寄存时间","物品描述","寄存凭证编号","顾客称呼","联系电话（选填）","领取时间","经办人","领取确认"],rows:10},
  {id:"lost",name:"客户遗失物品登记表",desc:"记录顾客遗失物品的发现、保管和领取。",cols:["序号","发现日期","物品名称","物品特征","发现地点","经手人","领取日期","领取人签字"],rows:7}
 ]},
 {id:"stock",name:"商品与库存",forms:[
  {id:"inventory",name:"商品库存盘点表",desc:"定期核对商品实际库存与账面数量，记录差异及处理结果。",cols:["序号","商品名称","规格 / 型号","单位","账面数量","实盘数量","差异","备注"],rows:10},
  {id:"purchasein",name:"商品进货登记表",desc:"记录每次采购商品的到货数量、单价及经手信息。",cols:["序号","进货日期","商品名称","规格","单位","数量","单价","金额","供应商","经手人"],rows:10},
  {id:"purchaseout",name:"商品出库登记表",desc:"记录销售领用、调拨等出库事项，便于追溯库存流向。",cols:["序号","出库日期","商品名称","规格","单位","数量","出库原因","领用 / 接收人","经办人"],rows:10},
  {id:"scrap",name:"商品损耗报废登记表",desc:"记录破损、过期、变质等损耗原因及审批确认情况。",cols:["序号","日期","商品名称","规格","数量","单位","损耗原因","处理方式","经办人","确认人"],rows:8}
 ]},
 {id:"finance",name:"财务与收支",forms:[
  {id:"revenue",name:"每日营业收入登记表",desc:"按支付方式记录每日营业收入，便于日结核对。",cols:["序号","日期","收入项目","现金","微信","支付宝","银行卡","其他","合计","收银员"],rows:10},
  {id:"expense",name:"日常支出登记表",desc:"记录门店日常零星支出及费用用途。",cols:["序号","日期","支出项目","用途说明","金额","支付方式","经办人","复核人"],rows:10},
  {id:"reimburse",name:"费用报销申请单",desc:"员工提交费用报销时填写，保留费用说明及审批签字。",cols:["报销人","所属部门 / 岗位","申请日期","费用类别","发生日期","金额","费用事由","票据张数","部门负责人","审批意见"],rows:8},
  {id:"pettycash",name:"备用金领用登记表",desc:"登记备用金领用、归还及余额变化。",cols:["序号","日期","领用人","领用事由","领用金额","归还金额","当前余额","经办人","确认人"],rows:10},
  {id:"cashhandover",name:"现金交接登记表",desc:"用于班次或每日现金交接，双方核对并签字确认。",cols:["交接日期","交班时间","接班时间","交班人","接班人","现金应有金额","实际金额","差额","差异说明","双方确认"],rows:8}
 ]},
 {id:"supply",name:"采购与供应商",forms:[
  {id:"purchasereq",name:"采购申请单",desc:"门店提出采购需求，记录申请原因、数量及审批意见。",cols:["申请部门","申请人","申请日期","预计到货日期","物品 / 商品名称","规格要求","申请数量","预计单价","采购用途","审批意见"],rows:8},
  {id:"supdelivery",name:"供应商送货验收单",desc:"供应商送货到店时核对品项、数量、质量并签字。",cols:["送货日期","供应商名称","送货单号","商品 / 物品名称","规格","单位","送货数量","实收数量","验收结果","异常说明"],rows:8},
  {id:"checkqty",name:"到货数量核对表",desc:"对照采购单与实际到货数量，记录短缺或多到情况。",cols:["序号","采购单号","商品名称","规格","单位","订购数量","实收数量","差异数量","差异说明","核对人"],rows:10},
  {id:"reconcile",name:"供应商对账确认单",desc:"用于双方核对一段周期内的供货金额及未结款项。",cols:["供应商名称","对账周期","对账日期","期初未结金额","本期采购金额","退货金额","已付款金额","应付余额","差异说明","双方确认签字"],rows:8},
  {id:"supplier",name:"供应商信息登记表",desc:"记录供应商基本信息及合作联系人。",cols:["序号","供应商名称","主营品类","联系人","联系电话","供货地址","合作方式","备注"],rows:8},
  {id:"sample",name:"采购样品确认记录表",desc:"记录采购样品规格、价格及确认意见。",cols:["序号","样品名称","供应商","规格型号","报价","样品情况","确认意见","确认人"],rows:7}
 ]},
 {id:"asset",name:"设备与物品",forms:[
  {id:"repair",name:"设备维修登记表",desc:"记录设备故障、维修过程、费用及验收结果。",cols:["序号","报修日期","设备名称","设备编号","故障现象","报修人","维修单位 / 人员","维修日期","维修费用","验收人"],rows:10},
  {id:"maintain",name:"设备保养记录表",desc:"按周期记录设备清洁、检查、润滑等保养事项。",cols:["设备名称","设备编号","保养周期","保养日期","保养项目","保养内容 / 结果","异常情况","执行人","复核人"],rows:8},
  {id:"tools",name:"工具领用归还登记表",desc:"记录门店工具借用、归还及状态核对。",cols:["序号","工具名称","规格 / 编号","数量","领用日期","领用人","计划归还日期","实际归还日期","归还状态","确认人"],rows:10},
  {id:"keys",name:"钥匙领用登记表",desc:"记录门店钥匙领用、归还及保管责任。",cols:["序号","钥匙名称 / 编号","领用日期","领用时间","领用人","用途","归还日期","归还时间","交接确认人"],rows:8},
  {id:"material",name:"门店物资领用申请表",desc:"员工申请领取门店日常物资。",cols:["序号","申请日期","物资名称","规格","申请数量","用途","申请人","审批结果"],rows:8}
 ]},
 {id:"safety",name:"安全与卫生",forms:[
  {id:"hygiene",name:"卫生清洁记录表",desc:"按区域记录日常清洁情况及检查确认。",cols:["日期","清洁区域","清洁内容","清洁时间","执行人","检查结果","检查人","备注"],rows:8},
  {id:"fire",name:"消防设施检查记录表",desc:"记录消防设施外观、状态及异常处理情况。",cols:["检查日期","检查区域","设施名称","检查项目","检查结果","异常情况","处理措施","检查人","复核人"],rows:8},
  {id:"hazard",name:"安全隐患排查登记表",desc:"登记经营场所发现的安全隐患及整改跟踪情况。",cols:["发现日期","隐患位置","隐患描述","风险情况","临时措施","整改责任人","计划完成日期","整改结果","复查人"],rows:8},
  {id:"disinfect",name:"消毒记录表",desc:"记录区域或用品消毒时间、方式及执行人员。",cols:["日期","消毒区域 / 物品","消毒方式 / 产品","开始时间","结束时间","执行人","检查人","备注"],rows:8}
 ]},
 {id:"dailyops",name:"交接与日常业务",forms:[
  {id:"express",name:"快递收发登记表",desc:"记录门店代收、寄出快递的基本信息及交接情况。",cols:["序号","日期","时间","快递公司","快递单号后四位","收 / 寄件人","物品简述","收发类型","经办人","领取 / 交接确认"],rows:10},
  {id:"itemhandover",name:"物品交接确认单",desc:"用于门店物品、资料或设备交接，明确双方责任。",cols:["交接日期","交接地点","交出方","接收方","交接物品 / 事项","数量 / 状态","注意事项","交出方签字","接收方签字"],rows:8},
  {id:"visitor",name:"外来人员来访登记表",desc:"登记外来访客来访目的、接待人员及离店时间。",cols:["序号","来访日期","来访时间","来访人员","单位 / 身份","联系电话（选填）","来访事由","接待人员","离店时间"],rows:8},
  {id:"handover",name:"重要事项交接确认表",desc:"用于岗位、人员变动时的重要事项交接。",cols:["序号","交接事项","当前情况","待办内容","交出人","接收人","确认日期","备注"],rows:8},
  {id:"confidential",name:"保密资料及文件签收表",desc:"记录内部文件、资料的发放和签收。",cols:["序号","文件名称","文件编号","发放日期","接收人","签收日期","归还情况","备注"],rows:8}
 ]},
 {id:"event",name:"活动与临时业务",forms:[
  {id:"gift",name:"礼品赠送登记表",desc:"记录活动或日常经营中的礼品发放数量及领取确认。",cols:["序号","发放日期","礼品名称","规格","发放数量","赠送原因 / 活动","领取对象 / 备注","经办人","确认人"],rows:10},
  {id:"eventmaterial",name:"活动物料领用登记表",desc:"登记活动前后宣传物料、用品的领用与归还情况。",cols:["序号","活动名称","物料名称","规格","单位","领用数量","归还数量","领用人","归还确认人"],rows:10}
 ]},
 {id:"review",name:"经营记录与复盘",forms:[
  {id:"dailyreview",name:"每日经营情况记录表",desc:"记录每日营业额、客流与经营情况。",cols:["日期","营业额","现金收入","线上收入","到店人数","成交人数","客单价","备注"],rows:7},
  {id:"salesanalysis",name:"商品销售统计表",desc:"统计商品销量、销售金额及库存变化。",cols:["序号","商品名称","规格","期初库存","销售数量","退货数量","期末库存","经手人"],rows:8},
  {id:"abnormal",name:"经营异常情况记录表",desc:"记录营业过程中出现的异常问题。",cols:["序号","发生日期","异常时间","异常事项","影响情况","临时处理","责任人员","后续措施"],rows:7},
  {id:"competitor",name:"周边市场观察记录表",desc:"记录周边竞品、价格及市场变化。",cols:["序号","日期","观察对象","主要产品/服务","价格情况","促销活动","观察内容","记录人"],rows:7},
  {id:"improvement",name:"门店问题改善跟踪表",desc:"对经营问题制定措施并跟踪落实。",cols:["序号","问题日期","问题描述","改善措施","责任人","计划完成日","实际完成日","验收结果"],rows:7},
  {id:"monthly",name:"月度经营复盘记录表",desc:"月度经营目标、实际表现与改进计划。",cols:["复盘项目","本月目标","实际完成","差异分析","存在问题","下月改进计划"],rows:8},
  {id:"activity",name:"经营活动效果评估表",desc:"复盘促销活动的投入、结果与经验。",cols:["评估项目","活动前计划","实际结果","差异说明","改进建议"],rows:8}
 ]}
];

function findForm(id){
 for(const c of CATEGORIES){
  const f=c.forms.find(x=>x.id===id);
  if(f)return f;
 }
 return null;
}
const FORM_COUNT=CATEGORIES.reduce((n,c)=>n+c.forms.length,0);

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
 "#FFB6C1","#C19A6B","#D4A373","#A3B18A","#527B4F","#344E41","#607D8B","#455A64",
 "#252525"
];

const defaultState={
 name:"木野美学",english:"MUYE BEAUTY",
 hours:"10:00 - 22:00",days:"周一至周日",logo:"",
 brand:"#F04452"
};
const SHARED_KEY="store_checklist_custom_v3";  /* 与检查手册共用商家资料 */
const FORMS_KEY="store_forms_custom_v1";       /* 表单选择与行数，仅本工具使用 */

function escapeHTML(str){
 return String(str??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

/* =========================
   二、本地数据：商家资料与检查手册共用，表单选择独立
========================= */
function loadState(){
 try{
  const data=JSON.parse(localStorage.getItem(SHARED_KEY)||"{}");
  return {...defaultState,...(data.state||{})};
 }catch(e){return {...defaultState}}
}
/* 首次使用时预置一张常用表单组合 */
const STARTER=["inventory","revenue","expense","hygiene","express","meeting"];
function loadSel(){
 try{
  const raw=localStorage.getItem(FORMS_KEY);
  if(raw!=null){
   const data=JSON.parse(raw);
   return {...(data.selection||{})};
  }
 }catch(e){}
 const sel0={};
 STARTER.forEach(id=>{const f=findForm(id);if(f)sel0[id]=f.rows});
 return sel0;
}
let state=loadState();
let sel=loadSel();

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
function saveSel(){
 localStorage.setItem(FORMS_KEY,JSON.stringify({selection:sel}));
}
function saveAll(){
 saveState();
 saveSel();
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
function footerHTML(index,total){
 return `<footer class="page-footer">
  <span>${escapeHTML(state.name||"我的门店")} · 门店纸质表单库</span>
  <span class="page-number">${index+1} / ${total}</span>
 </footer>`;
}

/* 封面 */
function coverHTML(){
 const count=Object.keys(sel).length;
 return `${headerHTML()}
  <div class="cover-title">
   <div class="eyebrow">PAPER FORM LIBRARY</div>
   <h2>门店纸质<br>表单库</h2>
   <p>规范记录 · 清晰交接 · 方便归档</p>
  </div>
  <div class="info-strip">
   <div class="info-cell">
    <div class="info-label">已选表单</div>
    <div class="info-value">${count} 张</div>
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
   1. 在「选择表单」中按经营场景勾选需要的表单，自动生成专属表单册。<br>
   2. 每张表单自动套用门店名称、Logo 与品牌色，无需重复填写抬头。<br>
   3. 打印后按表格逐项填写，字迹保持清晰，重要记录需经手人签字确认。<br>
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
 const list=form.noSign?[]:signFields(form);
 if(!list.length)return "";
 return `<div class="form-sigs">${list.map(t=>`<span>${escapeHTML(t)}：<span class="sigline"></span></span>`).join("")}</div>`;
}
function tableHTML(form,from,to){
 let body="";
 for(let r=from;r<to;r++){
  body+=`<tr>${form.cols.map((c,i)=>`<td>${i===0&&/序号/.test(c)?r+1:""}</td>`).join("")}</tr>`;
 }
 return `<table class="sheet"><thead><tr>${form.cols.map(c=>`<th>${escapeHTML(c)}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table>`;
}
function formPageHTML(form,from,to,continued){
 if(continued){
  return `${headerHTML()}
   <div class="form-title-block cont">
    <div class="form-eyebrow">PAPER FORM · CONTINUED</div>
    <h2>${escapeHTML(form.name)}（续页）</h2>
   </div>
   ${tableHTML(form,from,to)}`;
 }
 return `${headerHTML()}
  <div class="form-title-block">
   <div class="form-eyebrow">PAPER FORM</div>
   <h2>${escapeHTML(form.name)}</h2>
   <div class="form-desc">${escapeHTML(form.desc)}</div>
  </div>
  <div class="form-meta">${metaHTML(form)}</div>
  ${tableHTML(form,from,to)}
  ${form.notes?`<div class="form-notes">${escapeHTML(form.notes)}</div>`:""}
  ${signHTML(form)}`;
}

/* =========================
   五、A4 智能分页
   与检查手册相同：按实际 A4 比例建立隐藏测量页，
   表格行作为完整单元分页，不拆开。
========================= */
function createMeasurePage(content){
 const host=document.getElementById("measureHost");
 const shell=document.createElement("div");
 shell.className="page-shell";
 shell.innerHTML=`<article class="page">
  ${content}
  <footer class="page-footer">
   <span>${escapeHTML(state.name||"我的门店")} · 门店纸质表单库</span>
   <span class="page-number">1 / 1</span>
  </footer>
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
function paginateForm(form){
 const total=sel[form.id]||form.rows;
 const pages=[];
 let done=0;
 while(done<total||!pages.length){
  const remaining=total-done;
  let lo=1,hi=Math.max(1,Math.min(remaining,60)),best=0;
  while(lo<=hi){
   const mid=(lo+hi)>>1;
   if(fitsPage(formPageHTML(form,done,done+mid,pages.length>0))){best=mid;lo=mid+1}
   else hi=mid-1;
  }
  if(!best)best=1;
  pages.push(formPageHTML(form,done,done+best,pages.length>0));
  done+=best;
  if(done>=total)break;
 }
 return pages;
}
function orderedSelected(){
 const out=[];
 CATEGORIES.forEach(c=>c.forms.forEach(f=>{
  if(sel[f.id]!=null)out.push(f);
 }));
 return out;
}
function buildDocumentPages(){
 const host=document.getElementById("measureHost");
 host.innerHTML="";
 const pages=[coverHTML()];
 orderedSelected().forEach(f=>pages.push(...paginateForm(f)));
 host.innerHTML="";
 return pages;
}
function createPage(content,index,total){
 return `<div class="page-shell">
  <article class="page">
   ${content}
   ${footerHTML(index,total)}
  </article>
 </div>`;
}

let renderTimer=null;
function renderPages(){
 clearTimeout(renderTimer);
 renderTimer=setTimeout(()=>{
  const pages=buildDocumentPages();
  const container=document.getElementById("previewPages");
  container.innerHTML=pages.map((p,i)=>createPage(p,i,pages.length)).join("");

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
 saveAll();

 const runPrint=()=>{
  const pages=buildDocumentPages();
  const container=document.getElementById("previewPages");
  container.innerHTML=pages.map((p,i)=>createPage(p,i,pages.length)).join("");

  document.getElementById("wizardMask").classList.remove("show");
  document.getElementById("cropMask").classList.remove("show");
  document.getElementById("pickerMask").classList.remove("show");

  document.getElementById("previewArea").style.display="block";
  document.getElementById("intro").style.display="block";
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
   八、选择表单
========================= */
function showPicker(){
 document.getElementById("pickerMask").classList.add("show");
 renderPicker();
}
function closePicker(){
 document.getElementById("pickerMask").classList.remove("show");
}
function saveAndReturn(){
 saveSel();
 closePicker();
 renderPages();
}
function renderPicker(){
 const catEl=document.getElementById("formCat");
 if(!catEl.options.length){
  catEl.innerHTML=CATEGORIES.map(c=>
   `<option value="${c.id}">${c.name}（${c.forms.length} 张）</option>`
  ).join("");
 }
 const group=CATEGORIES.find(c=>c.id===catEl.value)||CATEGORIES[0];
 document.getElementById("formPicker").innerHTML=group.forms.map(f=>{
  const active=sel[f.id]!=null;
  const rows=active?sel[f.id]:f.rows;
  return `<div class="pick-row ${active?"active":""}">
   <button class="pick-toggle ${active?"active":""}" onclick="toggleForm('${f.id}')" aria-label="选择 ${escapeHTML(f.name)}">${active?"✓":"＋"}</button>
   <div class="pick-info">
    <b>${escapeHTML(f.name)}</b>
    <p>${escapeHTML(f.desc)}</p>
   </div>
   ${active
    ?`<div class="pick-rows">
      <button onclick="stepRows('${f.id}',-2)" aria-label="减少行数">−</button>
      <span class="n">${rows} 行</span>
      <button onclick="stepRows('${f.id}',2)" aria-label="增加行数">＋</button>
     </div>`
    :`<span class="pick-hint">${f.rows} 行 · A4</span>`}
  </div>`;
 }).join("");
 document.getElementById("selCount").textContent=`已选 ${Object.keys(sel).length} 张表单`;
}
function toggleForm(id){
 if(sel[id]!=null){
  delete sel[id];
 }else{
  const f=findForm(id);
  if(!f)return;
  sel[id]=f.rows;
 }
 saveSel();
 renderPicker();
 renderPages();
}
function stepRows(id,delta){
 if(sel[id]==null)return;
 const f=findForm(id);
 const min=Math.min(4,f?f.rows:4);
 sel[id]=Math.max(min,Math.min(40,sel[id]+delta));
 saveSel();
 renderPicker();
 renderPages();
}

/* =========================
   九、商家信息自动带入（?m=商家ID，与检查手册一致）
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
  closePicker();
  closeCrop();
 }
});
