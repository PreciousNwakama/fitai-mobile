const fs=require('fs'),path=require('path'),JSZip=require('jszip');
const out=path.resolve(__dirname,'../docs/tiangong-2027');
const info=JSON.parse(fs.readFileSync(path.join(out,'talk-content.json'),'utf8'));
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const p=(text,style='Normal',pageBreak=false)=>`<w:p><w:pPr><w:pStyle w:val="${style}"/>${pageBreak?'<w:pageBreakBefore/>':''}</w:pPr><w:r><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
const zh=[
 '以 Peefit 为例，探讨 AI 如何连接日常健康与医疗服务。',
 '从饮食、运动和健康记录出发，呈现主动健康的应用路径。',
 '聚焦药企患者支持、医院院外服务与中国医疗创新出海。',
 '提出以授权、人工复核和可衡量价值为基础的合作试点。'
];
const en=[
 'Using Peefit as a case, this talk explores AI-powered proactive health in everyday life.',
 'Food, movement and wellness records illustrate connections to patient-support services.',
 'It examines pharma and hospital partnerships and Chinese digital-health innovation going global.',
 'It proposes consent-led, human-supervised pilots with clearly defined measures of value.'
];
let body=p('演讲题目与摘要','Title')+p('中文版本','Subtitle')+
 p('演讲题目','Heading1')+p(info.titleZh,'TalkTitle')+
 p('摘要','Heading1')+zh.map(x=>p(x,'Abstract')).join('')+
 p('演讲者信息','Heading1')+p('姓名：'+info.speaker)+
 p('正式职务：Obimotech 创始人兼首席执行官')+
 p('注册公司名称：'+info.company)+
 p('产品关联：Peefit 创始人')+
 p('Talk Title and Abstract','Title',true)+p('English version','Subtitle')+
 p('Talk title','Heading1')+p(info.titleEn,'TalkTitle')+
 p('Abstract','Heading1')+en.map(x=>p(x,'Abstract')).join('')+
 p('Speaker information','Heading1')+p('Name: '+info.speaker)+
 p('Official title: '+info.title)+p('Registered company name: '+info.company)+p('Product affiliation: Founder, Peefit');
// Retain the exact supplied registered name in both versions; do not invent a Chinese legal name.
const style=(id,size,color='271C35',bold=false,before=0,after=120)=>`<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${id}"/><w:pPr><w:spacing w:before="${before}" w:after="${after}" w:line="290" w:lineRule="auto"/>${['Title','Heading1','Subtitle'].includes(id)?'<w:keepNext/>':''}</w:pPr><w:rPr><w:sz w:val="${size}"/><w:color w:val="${color}"/>${bold?'<w:b/>':''}</w:rPr></w:style>`;
async function main(){const zip=new JSZip();
 zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
 zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 zip.file('word/_rels/document.xml.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
 zip.file('word/styles.xml','<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Microsoft YaHei"/><w:sz w:val="22"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:rPrDefault></w:docDefaults>'+style('Normal',22)+style('Title',38,'713FE3',true,0,180)+style('Subtitle',22,'746C7E',false,0,240)+style('Heading1',24,'713FE3',true,240,130)+style('TalkTitle',30,'271C35',true,0,200)+style('Abstract',21,'271C35',false,0,40)+'</w:styles>');
 zip.file('word/document.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1200" w:right="1000" w:bottom="1200" w:left="1000"/></w:sectPr></w:body></w:document>');
 const file=path.join(out,'Peefit_TianGong_Submission_ZH_EN.docx');fs.writeFileSync(file,await zip.generateAsync({type:'nodebuffer'}));console.log(file);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
