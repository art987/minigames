/* =========================
   一、官方行业模板：独立保留
========================= */
const INDUSTRIES={
 beauty:{name:"美容美业",tasks:{
  open:["检查门店门头、玻璃及接待区域清洁","开启灯光、空调及背景音乐","检查美容床、仪器及护理用品","确认毛巾、床单及一次性用品充足","检查预约信息与顾客档案","整理前台、产品展示区及价目表"],
  during:["顾客到店后及时接待并核对预约","服务前确认项目、时长及注意事项","护理过程中关注顾客体验","服务用品使用后及时清洁消毒","及时整理使用过的房间与床位","记录顾客反馈及后续服务需求"],
  close:["清点当日收款及消费记录","清洁美容床、仪器和操作区域","清洗并整理使用过的毛巾","关闭仪器、空调及非必要电源","检查门窗、用水及消防安全","整理次日预约和待办事项"],
  weekly:["检查护理产品库存与有效期","维护美容仪器及设备","深度清洁储物柜及公共区域","检查员工服务流程与操作规范","复盘顾客反馈及服务质量"]
 }},
 food:{name:"餐饮美食",tasks:{
  open:["检查门店环境、桌椅及地面卫生","检查冷藏冷冻设备温度","检查食材新鲜度与保质期","准备当日菜单及备餐物料","检查餐具、厨具及消毒情况","确认收银系统及点餐设备正常"],
  during:["及时响应顾客点单及需求","按标准流程制作和出餐","及时清理餐桌及公共区域","关注食材使用及存放规范","检查食品制作区域卫生","记录缺货、退菜及顾客反馈"],
  close:["核对当日营业额及订单","处理剩余食材并规范储存","清洗厨房、餐具及操作台","关闭燃气、电器及用水设备","清理垃圾并检查门窗","整理次日采购与备货清单"],
  weekly:["深度清洁厨房设备及排烟设施","检查库存及食材损耗","检查消防设施和燃气安全","检查菜单价格及物料","复盘营业数据与顾客评价"]
 }},
 retail:{name:"零售商店",tasks:{
  open:["检查门店环境与陈列整洁","开启照明及展示设备","检查商品陈列和价格标签","检查收银设备及备用物料","整理试用商品与展示样品","确认当日活动及促销信息"],
  during:["及时接待进店顾客","保持货架整齐及商品补货","检查商品标签与实际价格一致","及时整理试穿或试用区域","记录缺货及顾客需求","保持收银区域整洁"],
  close:["核对当日销售与收款记录","整理商品并检查货架","清点重点商品及库存","关闭展示设备和照明","检查门窗及安全设施","整理次日补货清单"],
  weekly:["盘点重点商品库存","检查商品有效期及品质","更新商品陈列与橱窗","检查促销物料和价格标签","复盘销售数据与滞销商品"]
 }},
 photo:{name:"摄影工作室",tasks:{
  open:["整理拍摄区域与背景布景","检查相机、镜头及灯光设备","检查存储卡、电池及备用配件","确认当日拍摄预约与方案","整理服装、道具及化妆用品","检查客户接待区域"],
  during:["拍摄前确认客户需求与风格","拍摄过程中及时备份重要素材","保持拍摄现场整洁有序","检查灯光及设备工作状态","记录客户选片与修图要求","及时整理已使用道具"],
  close:["备份当日拍摄原始文件","归还并整理摄影器材","清洁背景及拍摄区域","检查客户素材交付进度","关闭设备及照明电源","确认次日拍摄安排"],
  weekly:["检查相机及镜头维护情况","整理存储空间和素材归档","维护灯光及支架设备","清洁服装、道具及背景","更新作品展示与样片"]
 }},
 fitness:{name:"健身运动",tasks:{
  open:["检查运动区域地面及卫生","开启照明、空调及通风设备","检查器械安全与运行状态","整理训练器材及辅助用品","确认课程表和会员预约","检查淋浴间及更衣区域"],
  during:["关注会员训练安全","及时整理使用后的器械","检查运动区域秩序","按计划开展课程和指导","补充饮水及清洁用品","记录设备异常及会员反馈"],
  close:["清洁器械及训练区域","整理哑铃、垫子和辅助器材","关闭运动设备及空调","检查淋浴间和更衣室","核对课程与会员记录","检查门窗及安全设施"],
  weekly:["检查器械维护及安全状态","深度清洁地垫和公共区域","检查急救用品","整理会员反馈与课程安排","检查消耗品库存"]
 }},
 pet:{name:"宠物服务",tasks:{
  open:["清洁门店地面及宠物活动区域","检查笼舍、围栏及通风设备","准备清洁用品和护理工具","检查宠物预约及服务记录","确认消毒用品和耗材充足","检查宠物饮水及环境温度"],
  during:["接待时核对宠物信息","服务前确认项目及注意事项","持续关注宠物状态与安全","及时清理排泄物及污渍","护理工具按规范清洁消毒","记录服务过程及异常情况"],
  close:["清洁并消毒宠物活动区域","整理护理工具及用品","核对宠物交接和服务记录","检查水电及设备","清理垃圾并检查门窗","整理次日预约"],
  weekly:["检查宠物用品库存及有效期","深度清洁笼舍与活动设施","检查消毒及安全用品","维护护理设备","复盘服务反馈与客户记录"]
 }},
 education:{name:"教育培训",tasks:{
  open:["检查教室卫生及桌椅摆放","开启照明、空调及教学设备","检查白板、投影及教学用品","确认当天课程与教师安排","核对学生签到及预约信息","整理前台及家长等候区"],
  during:["做好学生签到及到离记录","按教学计划开展课程","关注课堂秩序及学生安全","及时整理教学用品","做好家长沟通及反馈记录","保持教室整洁"],
  close:["整理教学资料及学生作品","清洁教室和公共区域","关闭教学设备及空调","核对课程消耗及考勤记录","检查门窗及安全设施","确认次日课程安排"],
  weekly:["检查教学设备与耗材","整理学生学习记录","检查消防及安全设施","维护教室环境","复盘课程反馈与教学安排"]
 }},
 service:{name:"生活服务",tasks:{
  open:["检查服务区域卫生","开启照明及相关设备","检查工具、耗材及用品","确认当日预约和服务安排","整理接待区及展示物料","检查收银及登记设备"],
  during:["及时接待并确认客户需求","服务前确认项目与收费标准","按标准流程开展服务","使用工具后及时清洁整理","记录服务情况及客户反馈","保持现场整洁有序"],
  close:["整理当日服务及收款记录","清洁工具和操作区域","检查用品库存","关闭设备及非必要电源","检查门窗及安全设施","整理次日预约"],
  weekly:["检查设备运行及维护状态","盘点服务用品及耗材","深度清洁工作区域","检查服务流程和收费信息","复盘顾客反馈"]
 }},
 general:{name:"综合门店",tasks:{
  open:["检查门店门窗及整体环境","开启照明、空调及必要设备","整理前台及接待区域","检查商品、服务用品及库存","确认当日预约和工作安排","检查收银系统及网络设备"],
  during:["及时接待进店顾客","保持门店环境整洁","检查商品和服务状态","及时处理顾客需求","记录异常情况及顾客反馈","保持设备正常运行"],
  close:["核对当日营业及收款记录","整理商品、工具及服务区域","清洁门店公共区域","关闭电器及非必要电源","检查门窗、用水及安全","整理次日工作计划"],
  weekly:["检查设备及设施维护情况","盘点商品与日常耗材","深度清洁门店环境","检查经营数据及客户反馈","更新门店公告和宣传物料"]
 }}
};

const GROUPS=[
 {id:"open",name:"开店前",desc:"营业开始前，逐项确认门店状态"},
 {id:"during",name:"营业中",desc:"营业期间持续关注服务与现场"},
 {id:"close",name:"闭店后",desc:"结束营业后，做好收尾与安全检查"},
 {id:"weekly",name:"每周维护",desc:"定期维护设备、环境与经营管理"}
];

const COLORS=[
 "#F04452","#E91E63","#FF4081","#FF6B6B","#FF7043","#FF5722","#FF8A00","#FFA000",
 "#FFD600","#F4D03F","#8BC34A","#4CAF50","#00C853","#00A878","#26A69A","#00BFA5",
 "#7CB342","#00BCD4","#03A9F4","#2196F3","#2962FF","#3F51B5","#536DFE","#673AB7",
 "#7E57C2","#9C27B0","#AB47BC","#D500F9","#F8BBD0","#F48FB1","#EC407A","#FF80AB",
 "#FFB6C1","#C19A6B","#D4A373","#A3B18A","#527B4F","#344E41","#607D8B","#455A64",
 "#252525"
];

const defaultState={
 name:"木野美学",english:"MUYE BEAUTY",industry:"beauty",
 hours:"10:00 - 22:00",days:"周一至周日",logo:"",
 brand:"#F04452",record:"both",
 manager:"请保持门店环境整洁，按标准完成每日检查。发现问题及时记录并反馈负责人。"
};
const STORAGE_KEY="store_checklist_custom_v3";

function deepCopy(obj){return JSON.parse(JSON.stringify(obj))}
function escapeHTML(str){
 return String(str??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

/* =========================
   二、本地数据与官方模板隔离
========================= */
function loadState(){
 try{
  const data=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}");
  return {...defaultState,...(data.state||{})};
 }catch(e){return {...defaultState}}
}
function loadOverrides(){
 try{
  const data=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}");
  if(data.taskOverrides)return data.taskOverrides;
  if(data.tasks)return {[data.state?.industry||"beauty"]:deepCopy(data.tasks)};
  return {};
 }catch(e){return {}}
}
let state=loadState();
let taskOverrides=loadOverrides();
let customTasks=getTasksForIndustry(state.industry);

function getOriginalTasks(industry){
 return INDUSTRIES[industry]?.tasks||INDUSTRIES.general.tasks;
}
function getTasksForIndustry(industry){
 return deepCopy(taskOverrides[industry]||getOriginalTasks(industry));
}
function saveAll(){
 taskOverrides[state.industry]=deepCopy(customTasks);
 localStorage.setItem(STORAGE_KEY,JSON.stringify({state,taskOverrides}));
}
function switchIndustry(key){
 taskOverrides[state.industry]=deepCopy(customTasks);
 state.industry=key;
 customTasks=getTasksForIndustry(key);
 saveAll();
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
 saveAll();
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
 saveAll();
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
   四、手册页面内容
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
  <div class="doc-tag">STORE CHECKLIST</div>
 </header>`;
}
function taskHTML(text){
 const showOwner=state.record!=="check";
 return `<div class="task-row">
  <span class="task-check"></span>
  <span class="task-text">${escapeHTML(text)}</span>
  ${showOwner?`<span class="task-owner">负责人：____</span>`:""}
 </div>`;
}
function footerHTML(index,total){
 return `<footer class="page-footer">
  <span>${escapeHTML(state.name||"我的门店")} · 门店经营管理手册</span>
  <span class="page-number">${index+1} / ${total}</span>
 </footer>`;
}

/* 封面：放大使用说明、管理要求和底部提示 */
function coverHTML(){
 return `${headerHTML()}
  <div class="cover-title">
   <div class="eyebrow">STORE OPERATION STANDARD</div>
   <h2>开店闭店<br>检查手册</h2>
   <p>规范日常经营 · 提升服务品质 · 落实门店管理</p>
  </div>
  <div class="info-strip">
   <div class="info-cell">
    <div class="info-label">所属行业</div>
    <div class="info-value">${escapeHTML(INDUSTRIES[state.industry]?.name||"综合门店")}</div>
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
  <div style="font-size:2.6cqw;line-height:1.9;color:#454B44">
   1. 每日按照检查项目逐项执行，完成后及时勾选。<br>
   2. 检查过程中发现异常，应及时处理并做好记录。<br>
   3. 每日检查由当班负责人落实，管理人员定期复核。<br>
   4. 每周维护项目应按计划执行，保持设备与环境良好。
  </div>
  <div class="section-heading">门店管理要求</div>
  <div style="font-size:2.6cqw;line-height:1.9;color:#454B44;overflow-wrap:anywhere">${escapeHTML(state.manager)}</div>
  <div style="margin-top:auto;padding:2.3cqw;background:#F6F8F4;border-left:.4cqw solid var(--brand);font-size:2.4cqw;line-height:1.8;color:#454B44">
   标准化不是增加负担，而是让每一件重要的小事，都有人负责、有据可查。
  </div>`;
}

/* 检查页：加大日期栏、负责人填写区、异常记录和签字空间 */
function groupPageHTML(group,items,continued){
 return `${headerHTML()}
  <div style="margin:8% 0 5%;flex-shrink:0">
   <div style="font-size:2.2cqw;color:var(--brand);letter-spacing:.22cqw">DAILY CHECKLIST</div>
   <h2 style="font-size:6.6cqw;margin:1.2cqw 0">${group.name}${continued?" · 续页":""}</h2>
   <div style="font-size:2.4cqw;color:#747B72">${group.desc}</div>
  </div>
  <div style="border:1px solid var(--line);padding:2.3cqw 2cqw;margin-bottom:2cqw;display:flex;justify-content:space-between;align-items:center;gap:1.7cqw;font-size:2.4cqw;color:#555D54;min-height:8.3cqw;flex-shrink:0">
   <span style="white-space:nowrap">日期：<span style="display:inline-block;min-width:3.6cqw;border-bottom:1px solid #AEB5AA">&nbsp;</span>年<span style="display:inline-block;min-width:2.6cqw;border-bottom:1px solid #AEB5AA">&nbsp;</span>月<span style="display:inline-block;min-width:2.6cqw;border-bottom:1px solid #AEB5AA">&nbsp;</span>日</span>
   <span style="white-space:nowrap;display:flex;align-items:center;gap:5px">负责人：<span style="display:inline-block;width:15cqw;height:3.2cqw;border-bottom:1px solid #AEB5AA"></span></span>
  </div>
  <div class="task-list">${items.map(taskHTML).join("")}</div>
  <div style="margin-top:2.6cqw;font-size:2.4cqw;color:#60665F;flex-shrink:0">
   <div style="margin-bottom:1.2cqw;font-weight:700">异常情况及处理记录</div>
   <div style="height:7.9cqw;border:1px solid #DDE2D9;padding:1.2cqw"></div>
  </div>
  <div style="margin-top:2.4cqw;padding:1.7cqw 1.4cqw;border:1px solid #E5E8E2;display:flex;justify-content:space-between;gap:2.6cqw;font-size:2.4cqw;color:#555D54;flex-shrink:0">
   <div style="flex:1;white-space:nowrap">检查人签字：<span style="display:inline-block;width:9.4cqw;height:4cqw;vertical-align:middle;border-bottom:1px solid #AEB5AA"></span></div>
   <div style="flex:1;white-space:nowrap">复核人签字：<span style="display:inline-block;width:9.4cqw;height:4cqw;vertical-align:middle;border-bottom:1px solid #AEB5AA"></span></div>
  </div>`;
}/* =========================
   五、A4 智能分页
   按实际 A4 比例建立隐藏测量页。
   每条检查事项作为完整单元分页，不拆开。
========================= */
function createMeasurePage(content){
 const host=document.getElementById("measureHost");
 const shell=document.createElement("div");
 shell.className="page-shell";
 shell.innerHTML=`<article class="page">
  ${content}
  <footer class="page-footer">
   <span>${escapeHTML(state.name||"我的门店")} · 门店经营管理手册</span>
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

 /* 页脚上方预留空间，防止正文与页脚挤在一起 */
 const safeBottom=footerRect.top-pageRect.top-14;

 let maxBottom=0;
 [...page.children].forEach(el=>{
  if(el===footer)return;
  const rect=el.getBoundingClientRect();
  maxBottom=Math.max(maxBottom,rect.bottom-pageRect.top);
 });
 return maxBottom<=safeBottom;
}
function paginateGroup(group){
 const all=customTasks[group.id]||[];
 const pages=[];
 let current=[];

 for(const item of all){
  const candidate=[...current,item];
  const html=groupPageHTML(group,candidate,pages.length>0);

  if(fitsPage(html)){
   current=candidate;
  }else{
   if(current.length){
    pages.push(groupPageHTML(group,current,pages.length>0));
    current=[item];

    /* 如果单条项目本身过高，独立放到一页 */
    if(!fitsPage(groupPageHTML(group,current,true))){
     pages.push(groupPageHTML(group,current,true));
     current=[];
    }
   }else{
    pages.push(groupPageHTML(group,[item],pages.length>0));
    current=[];
   }
  }
 }
 if(current.length||!pages.length){
  pages.push(groupPageHTML(group,current,pages.length>0));
 }
 return pages;
}
function buildDocumentPages(){
 const host=document.getElementById("measureHost");
 host.innerHTML="";
 const pages=[];
 const cover=coverHTML();

 if(fitsPage(cover)){
  pages.push(cover);
 }else{
  const compactCover=cover.replace(
   /<div class="section-heading">门店管理要求<\/div>[\s\S]*?(?=<div style="margin-top:auto)/,
   ""
  );
  pages.push(compactCover);

  const managerPage=`${headerHTML()}
   <div style="margin:8% 0 5%;flex-shrink:0">
    <div style="font-size:2.2cqw;color:var(--brand);letter-spacing:.22cqw">STORE MANAGEMENT</div>
    <h2 style="font-size:6.6cqw;margin:1.2cqw 0">门店管理要求</h2>
   </div>
   <div style="font-size:2.6cqw;line-height:1.9;color:#454B44;overflow-wrap:anywhere">${escapeHTML(state.manager)}</div>`;
  pages.push(managerPage);
 }

 GROUPS.forEach(group=>{
  pages.push(...paginateGroup(group));
 });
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
let latestPages=[];
function renderPages(){
 clearTimeout(renderTimer);
 renderTimer=setTimeout(()=>{
  latestPages=buildDocumentPages();
  const container=document.getElementById("previewPages");
  container.innerHTML=latestPages.map((p,i)=>createPage(p,i,latestPages.length)).join("");

  const indicator=document.getElementById("pageIndicator");
  indicator.textContent=`第 1 页 / 共 ${latestPages.length} 页 · 左右滑动查看`;
  container.scrollLeft=0;

  container.onscroll=()=>{
   const shells=[...container.querySelectorAll(".page-shell")];
   const center=container.scrollLeft+container.clientWidth/2;
   let current=0,min=Infinity;
   shells.forEach((el,i)=>{
    const d=Math.abs(el.offsetLeft+el.offsetWidth/2-center);
    if(d<min){min=d;current=i}
   });
   indicator.textContent=`第 ${current+1} 页 / 共 ${latestPages.length} 页 · 左右滑动查看`;
  };
 },80);
}

/* 打印时直接使用已经生成的手册页面，不在 beforeprint 中重建 DOM */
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
  document.getElementById("managerMask").classList.remove("show");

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
   六、定制向导
========================= */
let wizardStep=0;
const WIZARD_STEPS=["门店资料","选择行业","品牌形象","完成设置"];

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
 document.getElementById("stepCaption").textContent=`第 ${wizardStep+1} 步，共 4 步`;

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
   </div>`;
 }else if(wizardStep===1){
  content.innerHTML=`
   <div class="field">
    <label>选择最符合门店的行业类型</label>
    <div class="choice-grid">
     ${Object.entries(INDUSTRIES).map(([key,v])=>
      `<button class="choice ${state.industry===key?"active":""}" onclick="chooseIndustry('${key}',this)">${v.name}</button>`
     ).join("")}
    </div>
   </div>
   <p style="font-size:11px;color:#92978F;line-height:1.8">
    系统将根据行业匹配开店前、营业中、闭店后及每周维护事项。你可以继续编辑这些内容。
   </p>`;
 }else if(wizardStep===2){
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
 }else{
  content.innerHTML=`
   <div class="field">
    <label>检查记录方式</label>
    <div class="choice-grid">
     <button class="choice ${state.record==="both"?"active":""}" onclick="chooseRecord('both')">勾选 + 负责人</button>
     <button class="choice ${state.record==="check"?"active":""}" onclick="chooseRecord('check')">仅勾选</button>
     <button class="choice ${state.record==="sign"?"active":""}" onclick="chooseRecord('sign')">负责人 + 签字</button>
    </div>
   </div>
   <div class="field">
    <label>门店管理说明</label>
    <input id="fManager" value="${escapeHTML(state.manager)}">
   </div>`;
 }

 document.getElementById("prevBtn").style.visibility=wizardStep===0?"hidden":"visible";
 document.getElementById("nextBtn").textContent=wizardStep===3?"完成并查看手册":"下一步";
}
function chooseRecord(v){
 state.record=v;
 saveAll();
 renderWizard();
}
function chooseIndustry(key,el){
 switchIndustry(key);
 document.querySelectorAll(".choice").forEach(x=>x.classList.remove("active"));
 el.classList.add("active");
}
function saveCurrentStep(){
 if(wizardStep===0){
  state.name=document.getElementById("fName").value.trim()||"我的门店";
  state.english=document.getElementById("fEnglish").value.trim();
  state.hours=document.getElementById("fHours").value.trim();
  state.days=document.getElementById("fDays").value.trim();
 }
 if(wizardStep===3){
  state.manager=document.getElementById("fManager").value.trim();
 }
 saveAll();
}
function nextStep(){
 saveCurrentStep();
 if(wizardStep<3){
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
 saveAll();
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
   八、检查事项管理
========================= */
function showManager(){
 document.getElementById("managerMask").classList.add("show");
 renderManager();
}
function closeManager(){
 document.getElementById("managerMask").classList.remove("show");
 renderPages();
}
function saveAndReturn(){
 saveAll();
 closeManager();
}
function renderManager(){
 const group=document.getElementById("managerGroup").value;
 const list=customTasks[group]||[];
 const original=getOriginalTasks(state.industry)[group]||[];

 document.getElementById("taskEditor").innerHTML=`
  <div class="manager-info">
   当前行业：${escapeHTML(INDUSTRIES[state.industry].name)}<br>
   官方原版已单独保存。以下编辑只修改你的本地副本，不会影响官方模板。<br>
   原版事项数量：${original.length} 条　当前事项数量：${list.length} 条
  </div>
  ${list.map((t,i)=>`
   <div class="task-editor">
    <div class="task-editor-head">
     <span class="task-index">${String(i+1).padStart(2,"0")}</span>
     <span style="font-size:11px;color:#A0A49E">检查事项</span>
    </div>
    <input
     id="taskInput_${i}"
     value="${escapeHTML(t)}"
     aria-label="检查事项"
     onchange="editTask('${group}',${i},this.value)"
     onkeydown="if(event.key==='Enter'){this.blur()}"
    >
    <div class="task-editor-actions">
     <button class="small-btn" onclick="moveTask('${group}',${i},-1)" ${i===0?"disabled":""}>↑ 上移</button>
     <button class="small-btn" onclick="moveTask('${group}',${i},1)" ${i===list.length-1?"disabled":""}>↓ 下移</button>
     <button class="small-btn" onclick="restoreOneTask('${group}',${i})">恢复原版</button>
     <button class="small-btn" onclick="deleteTask('${group}',${i})">删除</button>
    </div>
   </div>
  `).join("")}
  <button class="secondary" style="width:100%;margin-top:12px;padding:13px" onclick="addTask()">＋ 新增检查事项</button>
 `;
}
function editTask(group,index,value){
 if(!value.trim()){
  alert("检查事项不能为空");
  renderManager();
  return;
 }
 customTasks[group][index]=value.trim();
 saveAll();
 renderPages();
}
function addTask(){
 const group=document.getElementById("managerGroup").value;
 customTasks[group].push("新检查事项");
 saveAll();
 renderManager();
 renderPages();

 const input=document.getElementById(`taskInput_${customTasks[group].length-1}`);
 if(input){
  input.focus();
  input.select();
 }
}
function deleteTask(group,index){
 if(!confirm("确定删除这条检查事项吗？"))return;
 customTasks[group].splice(index,1);
 saveAll();
 renderManager();
 renderPages();
}
function moveTask(group,index,dir){
 const next=index+dir;
 if(next<0||next>=customTasks[group].length)return;

 [customTasks[group][index],customTasks[group][next]]=
 [customTasks[group][next],customTasks[group][index]];

 saveAll();
 renderManager();
 renderPages();
}
function restoreOneTask(group,index){
 const original=getOriginalTasks(state.industry)[group]||[];
 const current=customTasks[group]||[];

 if(index>=original.length){
  if(!confirm("这条是新增事项，恢复原版将删除它。确定吗？"))return;
  current.splice(index,1);
 }else{
  if(!confirm("确定将此位置的事项恢复为官方原版内容吗？"))return;
  current[index]=original[index];
 }
 saveAll();
 renderManager();
 renderPages();
}
function restoreTasks(){
 const group=document.getElementById("managerGroup").value;
 if(!confirm("确定恢复整个分组的官方原版吗？当前分组的本地修改将被替换。"))return;

 customTasks[group]=deepCopy(getOriginalTasks(state.industry));
 saveAll();
 renderManager();
 renderPages();
}

/* =========================
   十、商家信息自动带入（?m=商家ID）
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
  // Logo：有新 logo 即同步到手册页眉
  if(m.logo&&m.logo!==state.logo){
   state.logo=m.logo;
   changed=true;
  }
  if(changed){
   saveAll();
   renderPages();
  }
 }catch(e){}
})();

document.addEventListener("keydown",e=>{
 if(e.key==="Escape"){
  closeWizard();
  closeManager();
  closeCrop();
 }
});
