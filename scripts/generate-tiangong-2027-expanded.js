/**
 * Editable bilingual conference deck. All text, charts and diagrams are native
 * PowerPoint objects. Data notes identify sources and claim boundaries.
 */
const fs = require('fs');
const path = require('path');
const PptxGenJS = require('pptxgenjs');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'tiangong-2027');
const FILE = path.join(OUT, 'Peefit_TianGong_2027_Expanded_Bilingual_Talk.pptx');
const LOGO = path.join(ROOT, 'assets', 'brand-mark.png');
const pptx = new PptxGenJS();
pptx.defineLayout({ name: 'WIDE', width: 13.333333, height: 7.5 });
pptx.layout = 'WIDE';
pptx.author = 'Precious Ogbonna Nwakama';
pptx.company = 'Obimo (Suzhou) Technology Co., Ltd.';
pptx.subject = 'TianGong Ceremony 2027 | AI in Pharma & Healthcare';
pptx.title = '用人工智能将医疗健康价值链融入日常生活 | Bringing the Healthcare Value Chain into Everyday Life with AI';
pptx.lang = 'zh-CN';
pptx.theme = { headFontFace: 'Microsoft YaHei', bodyFontFace: 'Arial', lang: 'zh-CN' };

const C = { cream: 'FAF8F3', ink: '17233A', navy: '0B162B', purple: '6F3FE3', lavender: 'EEE8FF', cyan: '31C6D4', mint: 'D6F4EC', green: '0E786C', gray: '667085', pale: 'E8ECF4', white: 'FFFFFF', coral: 'FF8F70' };
const S = pptx.ShapeType;
const notes = [];
let count = 0;

function addText(slide, text, x, y, w, h, size, color = C.ink, bold = false, opt = {}) {
  slide.addText(text, { x, y, w, h, margin: 0, fontFace: /[\u3400-\u9fff]/.test(text) ? 'Microsoft YaHei' : 'Arial', fontSize: size, color, bold, breakLine: false, fit: 'shrink', valign: 'mid', paraSpaceAfterPt: 0, ...opt });
}
function rect(slide, x, y, w, h, fill = C.white, radius = .12, line = fill) {
  slide.addShape(radius ? S.roundRect : S.rect, { x, y, w, h, rectRadius: radius, radius, fill: { color: fill }, line: { color: line, transparency: line === fill ? 100 : 0, width: .7 } });
}
function line(slide, x1, y1, x2, y2, color = C.pale, width = 1) {
  slide.addShape(S.line, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), flipH: x2 < x1, flipV: y2 < y1, line: { color, width } });
}
function circle(slide, x, y, d, fill, lineColor = fill) {
  slide.addShape(S.ellipse, { x, y, w: d, h: d, fill: { color: fill }, line: { color: lineColor, transparency: lineColor === fill ? 100 : 0 } });
}
function bilingual(slide, zh, en, x, y, w, zhSize = 20, enSize = 11, color = C.ink, enColor = C.gray) {
  addText(slide, zh, x, y, w, .39, zhSize, color, true);
  addText(slide, en, x, y + .48, w, .26, enSize, enColor);
}
function footer(slide, no, dark = false) {
  const tone = dark ? '9BA7BD' : C.gray;
  line(slide, .65, 7.03, 12.68, 7.03, dark ? '31405B' : C.pale, .7);
  addText(slide, 'PEEFIT', .65, 7.13, 1.1, .18, 9, dark ? C.white : C.purple, true, { charSpacing: 1.7 });
  addText(slide, 'TIANGONG CEREMONY · AI IN PHARMA & HEALTHCARE', 1.85, 7.13, 8.5, .18, 8.1, tone);
  addText(slide, `${String(no).padStart(2, '0')} / 13`, 11.72, 7.13, .95, .18, 8.5, tone, false, { align: 'right' });
}
function slide(section, zh, en, dark = false) {
  const s = pptx.addSlide(); count += 1; s.background = { color: dark ? C.navy : C.cream };
  footer(s, count, dark);
  addText(s, section, .65, .34, 8.8, .18, 9, dark ? 'AEB8CC' : C.gray, true, { charSpacing: 1.1 });
  addText(s, 'PEEFIT', 11.35, .34, 1.32, .18, 10, dark ? C.white : C.purple, true, { align: 'right', charSpacing: 1.6 });
  addText(s, zh, .65, .9, 12.03, .54, 29, dark ? C.white : C.ink, true);
  addText(s, en, .65, 1.62, 12.03, .29, 14.5, dark ? 'B9C4D7' : C.gray);
  return s;
}
function cite(slide, value, dark = false) { addText(slide, value, .65, 6.76, 12.03, .14, 7.5, dark ? '9BA7BD' : C.gray); }
function note(slide, text) { slide.addNotes([text]); }
function logo(slide, x, y, d) { if (fs.existsSync(LOGO)) slide.addImage({ path: LOGO, x, y, w: d, h: d }); }
function chip(slide, zh, en, x, y, w, fill = C.lavender, color = C.purple) { rect(slide, x, y, w, .58, fill, .12); addText(slide, zh, x + .13, y + .07, w - .26, .2, 10.5, color, true); addText(slide, en, x + .13, y + .31, w - .26, .16, 7.7, color); }

// 01
{
  const s = pptx.addSlide(); count += 1; s.background = { color: C.navy }; footer(s, count, true);
  logo(s, .68, .53, .48); addText(s, 'PEEFIT', 1.27, .65, 1.7, .18, 12, C.white, true, { charSpacing: 2 });
  addText(s, '用人工智能将医疗健康价值链融入日常生活', .68, 1.5, 8.8, 1.27, 36, C.white, true, { valign: 'top' });
  addText(s, 'Bringing the Healthcare Value Chain into Everyday Life with AI', .7, 2.95, 8.55, .75, 23, 'CBBEFF');
  addText(s, '中国构建 · 面向全球 · 从日常健康管理开始', .7, 4.1, 8.2, .3, 16, C.mint, true);
  addText(s, 'Built in China · Designed for everyday health · Ready to learn globally', .7, 4.55, 8.2, .25, 12, 'B9C4D7');
  addText(s, 'Precious Ogbonna Nwakama', .7, 5.55, 7.4, .25, 17, C.white, true);
  addText(s, 'Founder and CEO, Obimo (Suzhou) Technology Co., Ltd.  ·  Founder, Peefit', .7, 5.97, 8.8, .2, 10.5, 'B9C4D7');
  addText(s, '20 NOVEMBER 2027 · 14:30–14:45 · UIH Town, Jiading, Shanghai', .7, 6.43, 8.6, .2, 10, 'B9C4D7');
  rect(s, 9.65, 1.34, 2.34, .9, '263B61', .16); bilingual(s, '医疗服务', 'Healthcare services', 9.9, 1.53, 1.86, 17, 10, C.white, 'CBBEFF');
  rect(s, 9.65, 5.05, 2.34, .9, C.mint, .16); bilingual(s, '日常生活', 'Everyday life', 9.9, 5.24, 1.86, 17, 10, C.navy, C.green);
  [0, 1, 2, 3].forEach(i => { line(s, 10.05 + i * .48, 2.46, 10.28 + i * .48, 4.73, i % 2 ? C.coral : C.cyan, 6); });
  addText(s, 'A health value chain must remain useful after the clinic, the prescription and the supply chain handover.', 9.35, 6.25, 3.1, .55, 10.5, 'B9C4D7', false, { align: 'center', valign: 'top' });
  note(s, 'OPENING | 0:00–0:50\n\nChina has shown the world what digital services can look like when they fit everyday life. Peefit is built here with that lesson in mind. I want to discuss how AI can make the health value chain more useful between formal care encounters. This is a wellness technology perspective, not a clinical efficacy claim.');
}

// 02
{
  const s = slide('WHY DIGITAL HEALTH', '健康发生在医院之外', 'Health happens between clinical encounters');
  const columns = [['吃', 'Food choices', 'What people eat changes every day'], ['动', 'Movement', 'Activity patterns change every day'], ['睡', 'Sleep & recovery', 'Wellness signals change every day'], ['问', 'Questions', 'People need support between visits']];
  columns.forEach((v, i) => { const x = .65 + i * 3.05; circle(s, x, 2.52, .54, i === 3 ? C.purple : C.mint); addText(s, v[0], x, 2.66, .54, .28, 15, i === 3 ? C.white : C.green, true, { align: 'center' }); bilingual(s, v[1], v[1], x, 3.28, 2.54, 19, 10.5); addText(s, v[2], x, 4.32, 2.55, .46, 12.5, C.gray, false, { valign: 'top' }); });
  line(s, .65, 5.2, 12.68, 5.2, C.pale, 1);
  bilingual(s, '数字健康的作用：把日常记录、健康指导与适当的服务连接起来', 'Digital health can connect everyday records, wellness guidance and appropriate services', .65, 5.68, 11.6, 22, 14, C.purple, C.gray);
  addText(s, 'NOT a replacement for clinicians. A companion for the moments before, between and after care.', .65, 6.42, 11.6, .24, 11.5, C.green, true);
  note(s, '0:50–1:45\n\nProactive health begins in ordinary decisions. Hospitals, pharma companies and supply chains remain essential, but a person spends most of life outside those systems. A useful digital layer can support everyday engagement without pretending to replace clinical judgment.');
}

// 03
{
  const s = slide('GLOBAL CONTEXT', '糖尿病负担跨越市场与收入水平', 'Diabetes burden spans markets and income levels');
  addText(s, '成年糖尿病人数（20–79岁，百万）', .65, 2.32, 4.5, .2, 14, C.ink, true); addText(s, 'Adults living with diabetes (20–79 years, millions)', .65, 2.61, 5.3, .18, 10.5, C.gray);
  const values = [{zh:'中国',en:'China',v:148,kind:'country'},{zh:'欧洲地区',en:'Europe region',v:65.6,kind:'region'},{zh:'美国',en:'United States',v:38.5,kind:'country'},{zh:'非洲地区',en:'Africa region',v:24.6,kind:'region'}];
  values.forEach((d,i)=>{ const y=3.12+i*.66; addText(s,d.zh,x=.65,y,1.0,.18,12,C.ink,true); addText(s,d.en,1.74,y,1.3,.18,9,C.gray); rect(s,3.1,y+.02,6.35*(d.v/148),.27,i===0?C.purple:(i===2?C.cyan:C.mint),.07); addText(s,`${d.v}m`,9.5,y,.75,.18,12,C.ink,true,{align:'right'}); });
  rect(s,10.55,2.48,1.68,2.45,C.navy,.15); addText(s,'588.7m',10.7,2.88,1.38,.36,24,C.white,true,{align:'center'}); addText(s,'全球估算\nGlobal estimate',10.7,3.4,1.38,.48,11,'CBBEFF',true,{align:'center'}); addText(s,'成年人\n20–79',10.7,4.13,1.38,.32,9.5,'B9C4D7',{align:'center'});
  chip(s,'同一问题，不同的服务环境','One need, different service environments',.65,5.95,4.2,C.lavender,C.purple);
  addText(s,'对企业而言，问题不仅是疾病负担，更是如何支持人在日常生活中持续参与。',.65,6.52,11.6,.2,11.5,C.green,true);
  cite(s,'Source: International Diabetes Federation, Diabetes Atlas 11th edition (2025), 2024 estimates. China and USA are countries; Europe and Africa are IDF regions.');
  note(s, '1:45–2:50\n\nThis chart uses IDF 2024 estimates. It does not compare like-for-like populations because China and the United States are countries while Europe and Africa are regions. Its purpose is to show the scale and diversity of the challenge. It is not a prevalence ranking or a claim that Peefit treats diabetes.\n\nSource: IDF Diabetes Atlas 11th Edition, 2025, Table 3.3–3.4. https://diabetesatlas.org');
}

// 04
{
  const s = slide('DIGITAL READINESS', '数字连接已广泛存在，但健康服务体验并不相同', 'Digital access is widespread. Health support still varies.');
  addText(s, '互联网使用者占人口比例（最近可得年份）', .65, 2.34, 5.5, .2, 14, C.ink, true); addText(s, 'Individuals using the Internet (% of population, latest available year)', .65, 2.62, 6.4, .18, 10.5, C.gray);
  const v = [['中国 China',92,'2025'],['美国 USA',95,'2024'],['英国 UK',95,'2024'],['德国 Germany',93,'2024'],['法国 France',89,'2024'],['意大利 Italy',89,'2024'],['南非 South Africa',78,'2024'],['尼日利亚 Nigeria',41,'2024'],['肯尼亚 Kenya',35,'2024']];
  v.forEach((d,i)=>{const col=i<5?0:1,row=i<5?i:i-5,x=.65+col*6.15,y=3.12+row*.56;addText(s,d[0],x,y,1.7,.18,11.2,C.ink,true);rect(s,x+1.83,y+.02,2.75*(d[1]/100),.22,col===0?C.purple:C.cyan,.05);addText(s,`${d[1]}%`,x+4.72,y, .55,.18,11.2,C.ink,true,{align:'right'});addText(s,d[2],x+5.39,y,.45,.18,8.5,C.gray);});
  rect(s,.65,6.04,12.03,.52,C.mint,.1);addText(s,'数字接入是起点，不等于公平的医疗服务、可信的数据治理或持续的健康参与。',.85,6.14,11.6,.22,13,C.green,true);
  cite(s,'Source: World Bank World Development Indicators, IT.NET.USER.ZS, sourced from ITU. Latest data year differs by country.');
  note(s, '2:50–3:55\n\nDigital access is not the same as equitable healthcare access. The chart is deliberately not a scorecard of countries. It shows why a global product cannot assume one user journey, one language or one route into care. China, the USA, Europe and African markets all require local service design.\n\nSource: World Bank World Development Indicators, Individuals using the Internet (% of population), ITU data, accessed November 2026.');
}

// 05
{
  const s = slide('CHINA, GLOBAL LEARNING', '从中国出发，服务不同的日常生活', 'Built in China, adapted for different everyday lives');
  const cards=[['中国','China','高频数字服务\nHigh-frequency digital services','把健康放进人们已经使用的日常行为中\nMeet people in existing daily habits'],['美国','United States','多元系统\nFragmented systems','关注跨服务的连续性与清晰授权\nFocus on continuity and clear consent'],['欧洲','Europe','隐私与互操作\nPrivacy and interoperability','尊重治理边界与本地服务路径\nRespect governance and local care pathways'],['非洲市场','African markets','多样化接入\nDiverse access conditions','低负担体验、本地语言、适当的服务连接\nLow-friction design, language and service fit']];
  cards.forEach((d,i)=>{const x=.65+(i%2)*6.15,y=2.45+Math.floor(i/2)*1.87;rect(s,x,y,5.78,1.53,i===0?C.navy:C.white,.15);bilingual(s,d[0],d[1],x+.23,y+.2,1.55,20,10,i===0?C.white:C.ink,i===0?'CBBEFF':C.gray);addText(s,d[2],x+1.92,y+.22,3.55,.52,14,i===0?C.mint:C.purple,true,{valign:'top'});addText(s,d[3],x+1.92,y+.8,3.55,.47,10.2,i===0?'D8E0F0':C.gray,{valign:'top'});});
  addText(s,'中国创新的全球价值，来自对本地生活、信任机制与服务边界的认真适配。',.65,6.47,12.03,.27,16,C.green,true);
  note(s, '3:55–4:55\n\nPeefit is built in China and inspired by China’s ability to make digital services part of daily life. Going global does not mean exporting a Chinese interface unchanged. It means listening to local users, respecting local governance and working with local partners.');
}

function productPhone(slide, x, y, title, sub, items, accent) {
  rect(slide,x,y,3.4,3.78,C.navy,.22);rect(slide,x+.08,y+.08,3.24,3.62,C.white,.18);addText(slide,'PEEFIT',x+.3,y+.3,1.3,.18,11,C.purple,true,{charSpacing:1});bilingual(slide,title,sub,x+.3,y+.72,2.65,16,9.5);items.forEach((it,i)=>{const yy=y+1.48+i*.55;circle(slide,x+.31,yy+.02,.18,accent);addText(slide,it[0],x+.62,yy,2.3,.2,10.5,C.ink,true);addText(slide,it[1],x+.62,yy+.23,2.3,.15,7.8,C.gray);});
}

// 06
{
  const s = slide('PEEFIT CASE', 'Peefit：一个面向日常健康的整合式应用', 'Peefit: an all-in-one app for everyday health');
  productPhone(s,.86,2.25,'今日重点','TODAY FOCUS',[['早餐记录','Food log'],['饮水提醒','Water check-in'],['活动目标','Movement goal']],C.purple);
  productPhone(s,4.94,2.25,'AI 聊天教练','AI CHAT COACH',[['结合日常记录','Uses everyday context'],['提供健康指导','Wellness guidance'],['不作诊断','Not a diagnosis']],C.cyan);
  productPhone(s,9.02,2.25,'健康社区','HUB',[['交流与支持','Community & support'],['分享健康内容','Shared wellness content'],['持续参与','Sustained engagement']],C.green);
  chip(s,'不是功能堆砌，而是一个日常循环','Not disconnected features. One daily loop.',.65,6.24,4.25,C.mint,C.green);
  addText(s,'Today · Fuel · Move · HUB · Me',5.15,6.3,4.2,.2,13,C.purple,true,{align:'center'});
  cite(s,'Peefit feature description verified against local app code and store metadata. Product features are wellness features; no medical efficacy claim.');
  note(s, '4:55–6:05\n\nThis is Peefit. It has five primary areas: Today, Fuel, Move, HUB and Me. It helps a person bring food, water, movement, reflection, coaching and community into one daily experience. These are editable illustrations based on the app structure, not screenshots or private user data.');
}

// 07
{
  const s = slide('DAILY HEALTH LOOP', '为什么“全部都在一个应用里”很重要', 'Why an all-in-one daily health loop matters');
  const items=[['Fuel','饮食与饮水\nFood & water','Daily inputs become a personal record'],['Move','活动与训练\nMovement & workouts','Activity stays connected to the same goal'],['AI Reports','AI 生成报告\nAI-generated reports','A reflection layer across records'],['AI Coach','AI 聊天教练\nAI Chat Coach','Questions can start from personal context'],['HUB','社区与支持\nCommunity & support','Engagement can continue after a task']];
  items.forEach((d,i)=>{const x=.65+i*2.42;circle(s,x+.78,2.55,.78,i===3?C.purple:C.lavender);addText(s,String(i+1),x+.78,2.81,.78,.2,12,i===3?C.white:C.purple,true,{align:'center'});addText(s,d[0],x,3.62,2.35,.22,15,C.ink,true,{align:'center'});addText(s,d[1],x,4.04,2.35,.46,11.2,C.purple,true,{align:'center',valign:'top'});addText(s,d[2],x,4.82,2.35,.45,9.5,C.gray,{align:'center',valign:'top'});if(i<4)line(s,x+1.55,2.94,x+2.35,2.94,C.pale,1.5);});
  rect(s,.65,5.85,12.03,.6,C.navy,.12);addText(s,'个人每天看到的是一个简单体验；服务体系可以评估的是参与、服务触达和明确的下一步。',.9,5.98,11.55,.22,13,C.white,true);addText(s,'One simple experience for a person. A measurable engagement layer for a partner.',.65,6.58,12.03,.17,10.5,C.gray,{align:'center'});
  note(s, '6:05–7:15\n\nThe value comes from context. A food entry is more useful when it sits beside activity, a goal and a later reflection. An AI coach can use the person’s own wellness context to offer practical guidance. Peefit remains a wellness app: it must not diagnose, prescribe or replace a clinician.');
}

// 08
{
  const s = slide('AI WITH BOUNDARIES', 'AI 需要有用，也需要有边界', 'AI must be useful, accountable and bounded');
  const cols=[['AI Chat Coach','AI 聊天教练','从个人健康记录出发，回答日常健康问题\nUses personal wellness context for everyday questions'],['AI Reports','AI 生成报告','帮助用户回顾模式与目标，不替代医疗判断\nHelps people reflect on patterns and goals'],['Human support','人工专业支持','临床、药学和服务问题由指定专业团队负责\nNamed professionals own clinical and service questions']];
  cols.forEach((d,i)=>{const x=.65+i*4.1;rect(s,x,2.48,3.75,2.3,i===1?C.lavender:C.white,.14);addText(s,d[0],x+.25,2.8,3.25,.29,16,i===1?C.purple:C.ink,true);addText(s,d[1],x+.25,3.15,3.25,.2,12,C.purple,true);addText(s,d[2],x+.25,3.75,3.25,.66,11.5,C.gray,{valign:'top'});});
  const guardrails=[['Consent','明确同意'],['Data minimisation','最少必要数据'],['Human-in-the-loop','人工监督'],['Escalation','适当转介']];
  guardrails.forEach((d,i)=>chip(s,d[1],d[0],.65+i*3.05,5.45,2.7,i===2?C.mint:C.lavender,i===2?C.green:C.purple));
  cite(s,'Governance framing: WHO, Ethics and governance of AI for health (2021). Peefit is not presented as a clinical decision system.');
  note(s, '7:15–8:20\n\nFor this room, the important question is not simply whether an AI feature is attractive. It is who owns the decision, what data is necessary, what permission exists and when a human must take responsibility. Those are product requirements, not legal footnotes.\n\nSource: WHO, Ethics and governance of artificial intelligence for health, 2021.');
}

// 09
{
  const s = slide('PARTNER OPPORTUNITY', '将日常参与连接到合适的服务', 'Connect everyday engagement to appropriate services');
  const cols=[['药企','Pharma','经审查的疾病教育与患者支持项目\nApproved education and patient-support programmes'],['医院','Hospitals','院外阶段的健康教育、准备和服务衔接\nOut-of-hospital education, preparation and service continuity'],['服务网络','Care networks','在授权范围内提供本地化、可升级的支持\nLocal support with defined escalation paths']];
  cols.forEach((d,i)=>{const x=.65+i*4.1;rect(s,x,2.45,3.78,2.15,C.white,.15);circle(s,x+.28,2.77,.48,i===1?C.cyan:C.purple);addText(s,String(i+1),x+.28,2.9,.48,.16,10,C.white,true,{align:'center'});bilingual(s,d[0],d[1],x+.92,2.72,2.5,20,11);addText(s,d[2],x+.28,3.73,3.16,.54,11.2,C.gray,{valign:'top'});});
  rect(s,.65,5.22,12.03,1.15,C.navy,.14);bilingual(s,'合作并非“获取更多数据”，而是用更明确的同意、职责和服务路径，让日常参与产生可验证的价值','Partnership is not about collecting more data. It is about consent, responsibility and a service pathway that creates measurable value.',.95,5.37,11.45,18,11.2,C.white,'CBBEFF');
  cite(s,'Conceptual partner models, not current Peefit deployments or promises of integration.');
  note(s, '8:20–9:30\n\nThe opportunity for pharma and hospitals is a defined service pathway, not an uncontrolled data feed. A partner could test approved education, a specified support route and a carefully scoped measure of engagement. Any clinical care remains with the appropriate licensed team. These are partnership concepts, not existing integrations.');
}

// 10
{
  const s = slide('INTEROPERABILITY', '互操作性从服务问题开始，不从接口开始', 'Interoperability starts with a service question, not an API');
  const row=[['1','服务目的','Service purpose','例如：患者教育后的下一步是什么？'],['2','授权范围','Consent scope','谁可以看到什么，持续多久？'],['3','最少数据','Minimum data','仅共享实现该服务所需的数据'],['4','责任归属','Named owner','谁回复、谁转介、谁承担责任？']];
  row.forEach((d,i)=>{const x=.65+i*3.04;circle(s,x,2.48,.46,C.purple);addText(s,d[0],x,2.61,.46,.16,10,C.white,true,{align:'center'});bilingual(s,d[1],d[2],x,3.2,2.63,19,10.5);addText(s,d[3],x,4.35,2.62,.48,10.3,C.gray,{valign:'top'});});
  rect(s,.65,5.47,12.03,.72,C.mint,.12);addText(s,'FHIR 可以作为评估健康数据交换的标准之一。标准服务于数据完整性、可追溯性和明确的工作流。',.88,5.6,11.55,.23,13,C.green,true);addText(s,'FHIR can be one standard to assess health-data exchange. It supports integrity, traceability and clear workflow design.',.88,5.94,11.55,.16,9.8,C.green);
  cite(s,'Source: HL7 FHIR Overview, R5. Mentioned as a standard to assess, not a claim of existing Peefit interoperability.');
  note(s, '9:30–10:35\n\nInteroperability must begin with a real service question. We should define purpose, consent, minimum data and a named owner before discussing any technical connection. HL7 FHIR offers a standard way to exchange healthcare information, but naming a standard does not equal an integration.\n\nSource: HL7 FHIR Overview, R5. https://hl7.org/fhir/overview.html');
}

// 11
{
  const s = slide('A PRACTICAL PILOT', '一个小而清晰的试点，比一个模糊的大愿景更有价值', 'A bounded pilot gives a clearer answer than a vague big vision');
  const stages=[['定义','Define','目标人群、同意文本、服务边界','Population, consent, service boundary'],['运行','Run','经审查内容与明确支持路径','Approved content and defined support path'],['回顾','Review','参与、服务接触、工作量和风险','Engagement, service contact, workload and risk']];
  stages.forEach((d,i)=>{const x=.65+i*4.07;rect(s,x,2.55,3.63,2.2,i===1?C.purple:C.white,.15);addText(s,`0${i+1}`,x+.25,2.81,.55,.22,14,i===1?'D9CEFF':C.purple,true);bilingual(s,d[0],d[1],x+.25,3.27,3.05,21,11,i===1?C.white:C.ink,i===1?'D9CEFF':C.gray);addText(s,d[2],x+.25,4.03,3.05,.38,10.8,i===1?'E2D9FF':C.gray,{valign:'top'});});
  chip(s,'有效参与','Meaningful engagement',.65,5.47,2.75,C.mint,C.green);chip(s,'服务触达','Service contact',3.66,5.47,2.75,C.lavender,C.purple);chip(s,'团队工作量','Staff workload',6.67,5.47,2.75,C.lavender,C.purple);chip(s,'安全与升级','Safety & escalation',9.68,5.47,2.75,C.mint,C.green);
  addText(s,'先定义成功标准，再决定是否扩大。任何临床结果需要单独、适当的研究方案。',.65,6.43,12.03,.23,13,C.green,true,{align:'center'});
  note(s, '10:35–11:40\n\nA practical partnership begins with a small, consent-led pilot. Before launch, agree what successful engagement means, how the service escalates concerns, what workload it creates and what would make the next decision credible. The measures on this slide are proposed measures, not Peefit results.');
}

// 12
{
  const s = slide('CHINA TO THE WORLD', '中国制造的不是同一套答案，而是一种服务日常的能力', 'China offers a capability for everyday services, not one universal answer', true);
  addText(s,'中国的经验',.65,2.42,3.7,.36,23,C.white,true);addText(s,'China’s lesson',.65,2.83,3.7,.2,11,'B9C4D7');
  addText(s,'让数字服务成为日常生活的一部分',.65,3.37,4.9,.3,18,C.mint,true);addText(s,'Make digital services part of everyday life',.65,3.78,4.9,.2,11,'CBBEFF');
  line(s,6.07,2.4,6.07,5.42,'40516E',1);
  addText(s,'全球化的责任',6.58,2.42,4.8,.36,23,C.white,true);addText(s,'Global responsibility',6.58,2.83,4.8,.2,11,'B9C4D7');
  addText(s,'尊重语言、文化、数据治理和服务路径',6.58,3.37,5.3,.3,18,C.mint,true);addText(s,'Respect language, culture, data governance and care pathways',6.58,3.78,5.3,.2,11,'CBBEFF');
  rect(s,.65,5.67,12.03,.62,'243A60',.12);addText(s,'Peefit 的方向：在中国构建，和全球伙伴共同学习，用更好的日常体验支持主动健康。',.9,5.8,11.5,.21,13,C.white,true);addText(s,'Peefit’s direction: build in China, learn with global partners, and support proactive health through better everyday experiences.',.65,6.43,12.03,.18,10.5,'B9C4D7',{align:'center'});
  note(s, '11:40–12:45\n\nAs an international founder building in China, I see China’s digital-service experience as an important starting point. The goal is not to impose one model elsewhere. The goal is to take the discipline of serving everyday life, then adapt it responsibly with local partners around the world.');
}

// 13
{
  const s = pptx.addSlide(); count += 1; s.background = { color: C.cream }; footer(s,count,false);logo(s,.67,.59,.52);
  addText(s,'最后的问题',.65,1.46,4.5,.53,31,C.ink,true);addText(s,'A question for this room',.65,2.07,5.5,.28,15,C.gray);
  addText(s,'当患者回到日常生活时，',.65,2.88,11.8,.55,31,C.purple,true);addText(s,'我们的医疗健康价值链如何继续提供有用的支持？',.65,3.65,11.8,.55,31,C.purple,true);
  addText(s,'When people return to daily life, how can the health value chain remain useful?',.68,4.55,10.8,.35,18,C.gray);
  chip(s,'中国构建','Built in China',.65,5.55,2.85,C.lavender,C.purple);chip(s,'授权为先','Consent-led',3.78,5.55,2.85,C.mint,C.green);chip(s,'人工监督','Human-supervised',6.91,5.55,2.85,C.lavender,C.purple);chip(s,'全球学习','Global learning',10.04,5.55,2.64,C.mint,C.green);
  addText(s,'Thank you  谢谢',.65,6.45,3.1,.26,17,C.ink,true);addText(s,'Precious Ogbonna Nwakama · Obimo (Suzhou) Technology Co., Ltd. · Peefit',4.2,6.49,8.48,.2,9.8,C.gray,{align:'right'});
  note(s,'12:45–15:00\n\nMy closing question is simple. When a person leaves the hospital, receives a medicine or finishes a consultation, how can the healthcare value chain remain useful in daily life? Peefit is our attempt to explore that question from China, with consent, human responsibility and measurable partnership at the centre. Thank you.');
}

async function main() {
  await pptx.writeFile({ fileName: FILE, compression: true });
  const verification = { file: path.relative(ROOT, FILE), slides: count, editable: 'All visible text, charts and diagrams are native PowerPoint objects.', fonts: ['Microsoft YaHei', 'Arial'], sourceNotes: 'Sources embedded in speaker notes and cited on data slides.', date: '20 November 2027' };
  fs.writeFileSync(path.join(OUT, 'expanded-deck-verification.json'), JSON.stringify(verification, null, 2) + '\n');
  console.log(JSON.stringify(verification));
}
main().catch(err => { console.error(err); process.exitCode = 1; });
