/** Editable conference talk. Native PowerPoint text, shapes, diagrams and UI illustrations. */
const fs=require('fs'),path=require('path'),PptxGenJS=require('pptxgenjs'),JSZip=require('jszip');
const ROOT=path.resolve(__dirname,'..'),OUT=path.join(ROOT,'docs','tiangong-2027');
const data=JSON.parse(fs.readFileSync(path.join(OUT,'talk-content.json'),'utf8'));
const pptx=new PptxGenJS();pptx.defineLayout({name:'STAGE',width:13.333333,height:7.5});pptx.layout='STAGE';
pptx.author=data.speaker;pptx.company=data.company;pptx.title=data.titleZh+' | '+data.titleEn;
pptx.subject='TianGong Ceremony · AI in Pharma & Healthcare · 20 November 2027';pptx.lang='zh-CN';
pptx.theme={headFontFace:'Microsoft YaHei',bodyFontFace:'Arial',lang:'zh-CN'};
pptx.revision='1';
const C={paper:'F6F2EB',ink:'271C35',purple:'713FE3',lav:'EAE0FC',muted:'746C7E',line:'DAD1E3',white:'FFFFFF',mint:'BFE4D5',teal:'296D59',dark:'20162D',light:'CDBFE1',peach:'F5B88D'};
const S=pptx.ShapeType,geometry=[],titles=[];
function record(slide,type,x,y,w,h){if([x,y,w,h].some(n=>!Number.isFinite(n)))throw Error('Invalid geometry');if(x<-.01||y<-.01||x+w>13.344||y+h>7.51)throw Error(`Out of slide: ${slide._slideNum} ${type} ${[x,y,w,h]}`);geometry.push({slide:slide._slideNum,type,x,y,w,h});}
function rect(s,x,y,w,h,fill,r=0,line){record(s,'shape',x,y,w,h);s.addShape(r?S.roundRect:S.rect,{x,y,w,h,rectRadius:r,radius:r,line:{color:line||fill,transparency:line?0:100,width:line?.7:0},fill:{color:fill},radius:r});}
function circle(s,x,y,d,fill,line,width=1){record(s,'circle',x,y,d,d);s.addShape(S.ellipse,{x,y,w:d,h:d,line:{color:line||fill,width,transparency:line?0:100},fill:{color:fill,transparency:fill===C.dark&&line?100:0}});}
function line(s,x1,y1,x2,y2,color=C.line,width=1,dash=false){record(s,'line',Math.min(x1,x2),Math.min(y1,y2),Math.abs(x2-x1),Math.abs(y2-y1));s.addShape(S.line,{x:Math.min(x1,x2),y:Math.min(y1,y2),w:Math.abs(x2-x1),h:Math.abs(y2-y1),flipH:x2<x1,flipV:y2<y1,line:{color,width,...(dash?{dashType:'dash'}:{})},beginArrowType:'none'});}
function t(s,text,x,y,w,h,size=18,color=C.ink,bold=false,extra={}){record(s,'text',x,y,w,h);s.addText(text,{x,y,w,h,fontFace:/[\u3400-\u9fff]/.test(text)?'Microsoft YaHei':'Arial',fontSize:size,color,bold,margin:0,breakLine:false,paraSpaceAfterPt:0,valign:'mid',isTextBox:true,...extra});}
function pair(s,zh,en,x,y,w,size=20,enSize=13,color=C.ink,enColor=C.muted){t(s,zh,x,y,w,.42,size,color,true);t(s,en,x,y+.5,w,.42,enSize,enColor,false,{valign:'top'});}
function footer(s,n,dark=false){const tone=dark?C.light:C.muted;line(s,.65,6.98,12.68,6.98,dark?'493A59':C.line,.7);t(s,'Peefit',.65,7.13,1.1,.2,11,dark?C.white:C.purple,true);t(s,'天工 · AI 与医药健康  /  AI IN PHARMA & HEALTHCARE',1.85,7.12,8.7,.22,8.5,tone);t(s,String(n).padStart(2,'0')+' / 10',11.68,7.11,1,.23,10,tone,false,{align:'right'});}
function base(n,dark=false){const s=pptx.addSlide();s.background={color:dark?C.dark:C.paper};footer(s,n,dark);t(s,data.slides[n-1].section,.65,.35,9.8,.3,10.5,dark?C.light:C.muted,true,{charSpacing:1.2});t(s,'PEEFIT',11.3,.35,1.38,.3,12,dark?C.white:C.purple,true,{align:'right',charSpacing:1.6});return s;}
function header(s,zh,en,dark=false){titles.push(zh);t(s,zh,.65,1.04,12.03,.68,30,dark?C.white:C.ink,true);t(s,en,.65,1.84,12.03,.4,16,dark?C.light:C.muted);}
function tag(s,zh,en,x,y,w,fill=C.lav,color=C.purple){rect(s,x,y,w,.65,fill,.13);t(s,zh,x+.12,y+.07,w-.24,.26,12,color,true);t(s,en,x+.12,y+.36,w-.24,.18,8.7,color);}
function dot(s,x,y,color=C.purple,d=.13){circle(s,x,y,d,color);}
function note(s,n){const d=data.slides[n-1],elapsed=data.slides.slice(0,n-1).reduce((a,b)=>a+b.seconds,0);const clock=v=>`${Math.floor(v/60)}:${String(v%60).padStart(2,'0')}`;s.addNotes([`SLIDE ${n} | ${clock(elapsed)}–${clock(elapsed+d.seconds)} | ${d.seconds} seconds\n\nENGLISH SPEAKER SCRIPT\n${d.notes}\n\nDELIVERY CUE\n${d.cue}\n\nSOURCE / CLAIM NOTES\n${n<=6?'Peefit product description checked against the local app code and store metadata. Interface illustrations and journeys are conceptual; no private data or user outcome statistics are presented.':''}${n===7?'The enterprise connection shown is proposed, not a deployed clinical integration. WHO supports the governance principle; HL7 defines FHIR as a health-data exchange standard. Neither source endorses Peefit.':''}${n===8?'90 days is a proposed pilot structure, not a result, signed agreement or guarantee of approval timelines. All metrics are prospective.':''}${n===9?'Founder perspective and local-design considerations, not a claim of existing international enterprise deployments.':''}${n===10?'Discussion question. No fundraising, clinical efficacy or adoption claims.':''}\n${(d.sources||[]).join('\n')}`]);}
// 01: editorial opening, with an editable woven-bridge motif.
{
 const s=base(1,true);t(s,'让医疗价值链',.65,1.28,8.5,.85,42,C.white,true);t(s,'延伸到每一天',.65,2.2,8.5,.88,42,C.white,true);
 t(s,data.titleEn,.68,3.36,7.65,.94,25,C.light,false,{valign:'top'});
 pair(s,'AI 主动健康与中国医疗创新的全球连接','Proactive health. Everyday connection. Global relevance.',.68,4.55,8.3,17,12,C.mint,C.light);
 t(s,data.speaker,.68,5.8,8.1,.34,19,C.white,true);
 t(s,'Obimotech 创始人兼首席执行官 · Peefit 创始人',.68,6.24,8.5,.29,12.5,C.light);
 t(s,'Founder and CEO, Obimotech · Founder, Peefit',.68,6.59,8.8,.22,10.5,C.light);
 // An institutional end and an everyday end, linked by five native ribbons.
 rect(s,9.1,1.35,3.4,.92,'39254F',.14);pair(s,'医疗交付','Healthcare delivery',9.33,1.5,2.95,17,11,C.white,C.light);
 rect(s,9.1,5.44,3.4,.92,C.mint,.14);pair(s,'日常支持','Everyday support',9.33,5.58,2.95,17,11,C.dark,C.teal);
 for(let i=0;i<5;i++){const x=9.4+i*.53;line(s,x,2.38,x+.27,3.32,i%2?C.peach:C.purple,13);line(s,x+.27,3.32,x,4.29,i%2?C.peach:C.purple,13);line(s,x,4.29,x+.27,5.22,i%2?C.peach:C.purple,13);}
 t(s,'20 NOV 2027 · SHANGHAI',9.1,6.62,3.4,.2,10,C.light,false,{align:'center'});note(s,1);
}
// 02: the familiar value chain, followed by the less visible everyday mile.
{
 const s=base(2);header(s,'药品到达之后，支持不能停止','The handover is complete. Everyday life continues.');
 const items=[['生产','Manufacturing'],['流通','Distribution'],['医疗服务','Care delivery'],['日常生活','Everyday life']];
 items.forEach(([zh,en],i)=>{const x=.65+i*3.1;rect(s,x,3.05,2.73,1.42,i===3?C.purple:C.white,.14);t(s,String(i+1).padStart(2,'0'),x+.18,3.2,.5,.28,11,i===3?C.light:C.muted);pair(s,zh,en,x+.18,3.66,2.3,22,13,i===3?C.white:C.ink,i===3?C.light:C.muted);if(i<3){line(s,x+2.77,3.76,x+3.04,3.76,C.purple,2);}});
 t(s,'已被设计的交付链',.65,2.53,8.55,.3,13,C.muted,true);t(s,'值得共同设计的日常连接',9.95,2.53,2.73,.3,12,C.purple,true);
 line(s,.65,5.05,12.68,5.05,C.line,1);
 pair(s,'下一步，谁来陪伴？','Who supports the next useful action?',.65,5.55,5.1,25,17);
 t(s,'一餐的选择 · 一次活动 · 一个问题 · 一次回顾',6.23,5.53,6.45,.4,17,C.purple,true);
 t(s,'A meal. A movement. A question. A moment to reflect.',6.23,6.1,6.45,.4,13,C.muted);note(s,2);
}
// 03: a clear four-part loop; no clinical efficacy claim.
{
 const s=base(3);header(s,'AI 的价值，是把记录变成下一步行动','From fragmented records to a useful next action.');
 const rows=[['记录','Capture','饮食与活动记录','Food & movement records'],['理解','Understand','结合目标与日常情境','Goals & everyday context'],['行动','Act','给出可执行的健康建议','Practical wellness guidance'],['回顾','Reflect','回看记录，调整下一步','Review, then adjust']];
 rows.forEach((r,i)=>{const x=.65+i*3.1;circle(s,x,2.65,.46,C.purple);t(s,String(i+1),x,2.7,.46,.25,13,C.white,true,{align:'center'});pair(s,r[0],r[1],x,3.39,2.73,27,16);pair(s,r[2],r[3],x,4.72,2.73,16,12);if(i<3)line(s,x+.65,2.88,x+2.85,2.88,C.line,2);});
 rect(s,.65,6.11,12.03,.57,C.mint,.12);t(s,'人始终在闭环中  /  Human judgment stays in the loop',.87,6.23,11.6,.28,15,C.teal,true);note(s,3);
}
function phone(s,x,y,mode){
 const w=2.72,h=3.53;rect(s,x,y,w,h,C.ink,.22);rect(s,x+.07,y+.09,w-.14,h-.18,C.white,.18);rect(s,x+.91,y+.19,.9,.09,C.ink,.05);
 t(s,'Peefit',x+.22,y+.39,2.27,.25,14,C.purple,true);
 if(mode===0){pair(s,'今日聚焦','Today’s focus',x+.22,y+.83,2.27,16,10);rect(s,x+.2,y+1.58,2.32,.8,C.lav,.12);t(s,'记录一餐，完成一次散步',x+.35,y+1.71,2.02,.28,11,C.purple,true);t(s,'Log a meal. Take a walk.',x+.35,y+2.09,2.02,.18,8.5,C.muted);pair(s,'回看我的记录','Review my records',x+.22,y+2.61,2.2,12,8.5);}
 if(mode===1){pair(s,'从记录到理解','Context from everyday records',x+.22,y+.83,2.27,15,9.3);[['饮食记录','Food log'],['活动记录','Activity log'],['个人目标','Personal goals']].forEach((r,i)=>{const yy=y+1.58+i*.48;dot(s,x+.24,yy+.08,C.purple,.1);t(s,r[0],x+.46,yy,1.8,.23,11,C.ink);t(s,r[1],x+.46,yy+.25,1.8,.17,8.1,C.muted);});}
 if(mode===2){pair(s,'让连接继续','Keep the connection going',x+.22,y+.83,2.27,15,9.3);[['健康交流','Wellness community'],['情境化指导','Contextual coaching'],['日常回顾','Everyday reflection']].forEach((r,i)=>{const yy=y+1.58+i*.48;circle(s,x+.23,yy,.22,i===1?C.mint:C.lav);t(s,r[0],x+.6,yy,1.7,.23,11,C.ink);t(s,r[1],x+.6,yy+.25,1.7,.17,8.1,C.muted);});}
}
// 04: the product case. Every UI item remains editable.
{
 const s=base(4);header(s,'Peefit：把健康管理放回日常','A wellness companion connecting food, movement, coaching and community.');
 const groups=[['看见今天','Focus on today'],['理解情境','Build context'],['持续连接','Stay connected']];
 groups.forEach(([zh,en],i)=>{const x=1.08+i*3.79;phone(s,x,2.45,i);t(s,zh,x,6.1,2.72,.3,18,C.ink,true);t(s,en,x,6.49,2.72,.23,12,C.muted);});
 tag(s,'5 个核心入口 · 1 个日常闭环','5 primary destinations · 1 daily loop',9.12,.89,3.55,C.lav,C.purple);
 t(s,'体验示意，非真实截图或用户数据  /  Editable interface illustrations; not screenshots or user data',.65,6.8,12.03,.14,8.7,C.muted);
 note(s,4);
}
// 05: the enterprise opportunity appears through a person's day, not a demo tour.
{
 const s=base(5);header(s,'一个普通人的一天，就是一条服务链','Design around everyday moments, then connect a useful service.');
 line(s,.93,3.03,12.1,3.03,C.line,3);
 const moments=[['早晨','Morning','明确今日目标','Set a daily focus'],['午间','Midday','记录饮食选择','Record a meal'],['傍晚','Evening','回顾活动与建议','Review movement & guidance'],['夜间','Night','回看记录与交流','Reflect and connect']];
 moments.forEach((r,i)=>{const x=.65+i*3.1;circle(s,x,2.78,.5,i%2?C.purple:C.teal);t(s,String(i+1),x,2.91,.5,.2,11,C.white,true,{align:'center'});pair(s,r[0],r[1],x,3.65,2.7,24,14);pair(s,r[2],r[3],x,4.99,2.72,17,12);});
 rect(s,.65,6.06,12.03,.57,C.lav,.1);t(s,'合作切入点：经审核的教育内容、明确的服务转介、专业团队的后续支持',.85,6.16,11.6,.26,13,C.purple,true);
 t(s,'Potential partner layer: approved education, defined referrals and professionally owned follow-up',.65,6.73,12.03,.16,8.8,C.muted);note(s,5);
}
// 06: practical builder lessons, not invented usage statistics.
{
 const s=base(6);header(s,'产品实践：用户要的不是更多数据','Three design lessons from building Peefit.');
 const rows=[['01','少一点操作','Less effort','让下一步更容易完成','Make the next action easier'],['02','多一点情境','More context','连接目标、记录与解释','Connect goals, records and explanations'],['03','看得见的反馈','Visible feedback','保留输入，让失败可恢复','Preserve inputs; make recovery clear']];
 rows.forEach((r,i)=>{const y=2.5+i*1.13;line(s,.65,y+1.02,12.68,y+1.02,C.line,.8);t(s,r[0],.65,y+.08,.65,.48,27,C.purple,true);pair(s,r[1],r[2],1.74,y+.09,4.6,23,14);pair(s,r[3],r[4],7.2,y+.13,5.48,19,12.5);});
 t(s,'已构建的能力，需要通过真实试点验证价值。',.65,6.22,12.03,.34,19,C.teal,true);
 t(s,'Built capability must be distinguished from measured engagement and clinical efficacy.',.65,6.67,12.03,.2,12,C.muted);note(s,6);
}
// 07: proposed integration with a visible control boundary.
{
 const s=base(7);header(s,'补上日常连接，接入既有服务体系','Start with a workflow and a permission boundary.');
 rect(s,.65,2.6,3.03,2.32,C.white,.16);pair(s,'个人端 · Peefit','Everyday wellness layer',.9,2.84,2.53,21,12);t(s,'饮食 · 活动 · 目标 · 交流',.9,4.13,2.5,.35,15,C.muted);
 rect(s,4.16,2.6,3.8,2.32,C.purple,.16);pair(s,'授权与接口','Consent + a defined interface',4.43,2.84,3.25,22,13,C.white,C.light);t(s,'目的、范围、责任先于数据交换',4.43,4.1,3.25,.45,14,C.white,true);
 rect(s,8.45,2.6,4.23,2.32,C.white,.16);pair(s,'机构端 · 专业团队','Institutional service workflow',8.72,2.84,3.69,21,12);t(s,'患者支持系统 / CRM / 医疗信息系统',8.72,4.12,3.69,.55,14,C.muted);
 t(s,'Food / movement / goals / community',.9,4.64,2.53,.18,8.8,C.muted);
 t(s,'Purpose, scope and responsibility come first',4.43,4.67,3.25,.17,8.8,C.light);
 t(s,'Patient support / CRM / health information systems',8.72,4.67,3.69,.17,8.8,C.muted);
 line(s,3.76,3.7,4.08,3.7,C.purple,2);line(s,8.04,3.7,8.37,3.7,C.purple,2);
 [['最少必要','Only what is needed'],['授权可撤回','Meaningful, revocable permission'],['人工复核','Named human responsibility']].forEach((r,i)=>pair(s,r[0],r[1],.65+i*4.1,5.36,3.8,19,11.5));
 t(s,'合作架构示意，尚非已部署的临床集成。FHIR 为可评估的交换标准之一。',.65,6.48,12.03,.24,10.5,C.muted);
 t(s,'Proposed architecture, not a deployed clinical integration.  [1] WHO, 2021  [2] HL7 FHIR',.65,6.79,12.03,.16,8.6,C.muted);note(s,7);
}
// 08: a pilot and measurable enterprise value, not a sales claim.
{
 const s=base(8);header(s,'从一个小试点，回答一个业务问题','One bounded service. One measurable decision.');
 pair(s,'合作场景','Potential partner programmes',.65,2.55,3.5,19,12);
 [['药企','经审核的患者教育','Pharma · approved education'],['医院','就诊间隔期的服务衔接','Hospital · between-visit support'],['药房服务','约定的后续支持','Pharmacy · defined follow-up']].forEach((r,i)=>{const y=3.63+i*.94;t(s,r[0],.65,y,1.1,.32,19,C.purple,true);t(s,r[1],1.85,y,2.8,.3,15,C.ink);t(s,r[2],.65,y+.4,4,.25,11,C.muted);});
 line(s,4.65,2.54,4.65,6.54,C.line,1);
 tag(s,'90 天试点构想','Illustrative 90-day pilot',5.03,2.5,3.18,C.mint,C.teal);
 const phases=[['共识','Define'],['运行','Run'],['评估','Review']];phases.forEach((r,i)=>{const x=5.03+i*2.63;rect(s,x,3.53,2.35,.84,i===1?C.purple:C.white,.12);pair(s,r[0],r[1],x+.15,3.61,2.05,19,10,i===1?C.white:C.ink,i===1?C.light:C.muted);});
 pair(s,'有效参与','Meaningful engagement',5.03,4.87,2.32,18,11.5);pair(s,'服务工时','Staff time',7.66,4.87,2.32,18,11.5);pair(s,'单位参与成本','Cost per engaged person',10.29,4.87,2.39,18,11.2);
 t(s,'先定义指标与比较方式，再决定是否扩大。',5.03,6.17,7.65,.35,17,C.teal,true);
 t(s,'Proposed measures, not reported results. Clinical outcomes require a separate appropriate protocol.',5.03,6.66,7.65,.23,9.7,C.muted);note(s,8);
}
// 09: global perspective in a contrasting dark editorial layout.
{
 const s=base(9,true);header(s,'出海，不是把中文换成英文','Build in China. Make the experience fit local lives.',true);
 t(s,'语言是起点',.65,2.78,5.3,.65,33,C.white,true);t(s,'适配才是连接',.65,3.59,5.3,.65,33,C.mint,true);t(s,'Language opens the door.\nLocal relevance builds the relationship.',.65,4.67,5.4,.93,21,C.light,false,{valign:'top'});
 const rows=[['饮食情境','Food and daily habits'],['服务路径','Local routes to support'],['信任与边界','Local governance and responsibility']];rows.forEach((r,i)=>{const y=2.76+i*1.2;line(s,6.65,y+1.03,12.68,y+1.03,'493A59',.8);t(s,'0'+(i+1),6.65,y+.04,.6,.32,14,C.peach,true);pair(s,r[0],r[1],7.65,y,5.03,23,14,C.white,C.light);});
 t(s,'国际创始人的视角：技术能力要与本地伙伴共同验证。',.65,6.49,12.03,.27,14,C.light);note(s,9);
}
// 10: the room's question, not a fundraising CTA.
{
 const s=base(10);t(s,'当患者离开医院、拿到药以后',.65,1.28,12.03,.68,30,C.ink,true);t(s,'谁来帮助他们',.65,2.22,12.03,.78,39,C.purple,true);t(s,'把健康建议变成日常行动？',.65,3.13,12.03,.78,39,C.purple,true);
 t(s,'After the visit and the prescription,\nwho helps turn health advice into everyday action?',.68,4.34,11.8,1.02,24,C.muted,false,{valign:'top'});
 [['连接日常','Connect everyday life'],['尊重边界','Respect the boundaries'],['用试点验证','Measure a bounded pilot']].forEach((r,i)=>tag(s,r[0],r[1],.65+i*4.1,5.98,3.83,i===1?C.mint:C.lav,i===1?C.teal:C.purple));
 note(s,10);
}

// Word organiser + rehearsal pack, intentionally separate from the ten-slide talk.
const xmlEscape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function paragraph(text,style='Normal'){return `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`;}
async function organiserPack(){
 const zip=new JSZip(),parts=[];const p=(x,style)=>parts.push(paragraph(x,style));
 p('天工活动演讲资料 / TianGong speaker pack','Title');p(data.titleZh,'Heading1');p(data.titleEn,'Subtitle');
 p('主办方可直接使用 / Ready for the organiser','Heading1');
 p('演讲者 / Speaker: '+data.speaker);p('正式职务 / Official title: '+data.title);p('注册公司英文名 / Registered company name: '+data.company);p('产品身份 / Product affiliation: Founder, Peefit');
 p('日期 / Date: 20 November 2027 — set to the year confirmed by the speaker.');p('时段 / Slot: 14:30–14:45 · 15 minutes. Arrive in Yulan Hall by 14:15.');p('会场 / Venue: Yulan Hall, 2F, Building 1, No. 188 Huiyuan Road, Jiading District, Shanghai.');
 p('分论坛 / Session: Sub-forum 2 · Digital Branch — AI in Pharma & Healthcare.');p('会议信息核对 / Programme check: The original invitation says “2026 Global Medical Supply Chain Conference (6th edition)”; the speaker confirms 2027. Ask the organiser to update or confirm the official year and edition before printing.');
 p('中文摘要（4 行）','Heading2');data.abstractZh.forEach(x=>p(x));p('English abstract (4 lines)','Heading2');data.abstractEn.forEach(x=>p(x));
 p('专业头像 / Professional headshot','Heading2');p('仍需演讲者提供正式头像原图。未生成或冒用个人照片。 / The speaker’s actual professional headshot is still needed. No substitute or fabricated portrait is included.');
 p('约 2–3 分钟的英文介绍 / Optional 2–3-minute spoken introduction','Heading1');p('此版本用于会前沟通或单独介绍，不要额外加入 15 分钟正式演讲。 / Use this separately; do not add it on top of the 15-minute talk.');p(data.introEn);
 p('15 分钟演讲排练稿 / 15-minute rehearsal script','Heading1');p('中文优先呈现；演讲以英文进行。幻灯片备注中也包含逐页讲稿。 / Chinese-first slides; present in English. The same per-slide script is embedded in PowerPoint speaker notes.');
 let elapsed=0;const clock=v=>`${Math.floor(v/60)}:${String(v%60).padStart(2,'0')}`;
 data.slides.forEach(s=>{p(`Slide ${s.n} · ${s.section} · ${clock(elapsed)}–${clock(elapsed+s.seconds)}`,'Heading2');p(s.notes);p('Delivery cue: '+s.cue);elapsed+=s.seconds;});
 p('事实边界与来源 / Claims and sources','Heading1');
 p('Peefit product case: checked against local app code, navigation and store metadata as of 27 October 2026. No verified usage, retention, revenue or clinical outcome figures were supplied. The only product count on screen is five primary destinations; one daily loop is the design narrative.');
 p('The phone panels are editable interface illustrations, not screenshots. The daily journey is illustrative, not a real participant record. Partnership architecture, institutional integrations and the 90-day pilot are proposals, not deployed partnerships or reported results. No medical diagnosis, treatment, adherence benefit, regulatory certification or global deployment is claimed.');
 p('[1] WHO. Ethics and governance of artificial intelligence for health (2021). Supports the general governance principle, not an endorsement of Peefit. https://www.who.int/publications/i/item/9789240029200');
 p('[2] HL7. Introducing HL7 FHIR, R5. Supports FHIR as a healthcare exchange standard, not a claim of existing Peefit interoperability. https://hl7.org/fhir/summary.html');
 p('修改与放映 / Editing and presenting','Heading1');p('PowerPoint is 16:9. All visible slide content is native editable text/shapes; no slide is flattened. Fonts: Microsoft YaHei for Chinese and Arial for English. Use Presenter View for notes and timing. Run through once on the venue computer to confirm CJK font display. The final slide ends by 14:45; no extra Q&A time is assumed.');
 p('Hostinger follow-up','Heading2');p('Return to external post-sharing links after the next Peefit app changes, as requested. This is a saved task follow-up, not a scheduled notification.');
 zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
 zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 zip.file('word/_rels/document.xml.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
 zip.file('word/styles.xml','<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Microsoft YaHei"/><w:sz w:val="21"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="130" w:line="290" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:color w:val="713FE3"/><w:sz w:val="40"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:rPr><w:color w:val="746C7E"/><w:sz w:val="26"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:keepNext/><w:spacing w:before="300" w:after="150"/></w:pPr><w:rPr><w:b/><w:color w:val="271C35"/><w:sz w:val="29"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:keepNext/><w:spacing w:before="230" w:after="120"/></w:pPr><w:rPr><w:b/><w:color w:val="713FE3"/><w:sz w:val="25"/></w:rPr></w:style></w:styles>');
 zip.file('word/document.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+parts.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1100" w:bottom="1000" w:left="1100"/></w:sectPr></w:body></w:document>');
 fs.writeFileSync(path.join(OUT,'Peefit_TianGong_2027_Speaker_Pack.docx'),await zip.generateAsync({type:'nodebuffer'}));
}
async function main(){
 await pptx.writeFile({fileName:path.join(OUT,'Peefit_TianGong_2027_Bilingual_Talk.pptx'),compression:true});await organiserPack();
 const words=s=>s.trim().split(/\s+/).length;
 const validation={slides:pptx._slides.length,totalSeconds:data.slides.reduce((n,s)=>n+s.seconds,0),editableElements:geometry.length,sourceCommit:'43f2e4c',scriptWords:data.slides.map(s=>({slide:s.n,words:words(s.notes),seconds:s.seconds})),totalScriptWords:data.slides.reduce((n,s)=>n+words(s.notes),0),introWords:words(data.introEn),fonts:['Microsoft YaHei','Arial'],date:data.date,notesOnAllSlides:true,geometry:'all elements inside slide bounds'};
 fs.writeFileSync(path.join(OUT,'build-verification.json'),JSON.stringify(validation,null,2)+'\n');console.log(JSON.stringify(validation));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
