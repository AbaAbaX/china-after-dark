// The report consumes only aggregate counts. No browser or story identifiers
// are present in its response, chart, table or downloadable file.
let report=null,selectedDay='',rangeDays=7,updatedLocally=0;
const seriesNames={active:'日活访客',continued:'读到第二篇',submitted:'完成投稿',returning:'次日回访',shareOpened:'收件来访',shareNew:'首次来访'};
const icons={
 active:'M4 21V6h12v15M8 6V3h5v3M2 21h20M16 10h4v11M8 10h.5m3.5 0h.5M8 14h.5m3.5 0h.5M9 21v-3h2v3',
 continued:'M12 6C9 4 6 4 2 4v14c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2v14',
 submitted:'m4 16 12-12 4 4L8 20l-5 1 1-5Zm10-10 4 4M13 21h8',
 returning:'M5 10a8 8 0 1 1 1 8M5 4v6h6M13 8v5l3 2'
};
function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const path=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 24 24');
 svg.setAttribute('aria-hidden','true');
 path.setAttribute('d',icons[name]);
 svg.append(path);
 return svg;
}
const number=n=>n==null?'—':n.toLocaleString('zh-CN');
function rate(n,total){
 if(n==null||!total)return '—';
 const v=100*n/total;
 if(v>0&&v<.1)return '<0.1%';
 if(v>99.9&&v<100)return '>99.9%';
 return Number(v.toFixed(1))+'%';
}
const shortDate=day=>day.slice(5).replace('-','/');
const yesterdayOf=day=>new Date(Date.parse(day)-86400000).toISOString().slice(0,10);
const unit=(n,label='人')=>n==null?'—':number(n)+label;
function kpi(key,value,part,caption){
 const item=appendText($('#kpis'),'div','','kpi '+key);
 const top=appendText(item,'div',seriesNames[key],'kpiTitle');
 top.append(icon(key));
 const main=appendText(item,'div','','kpiNumber');
 main.classList.toggle('wide',value>=10000);
 main.classList.toggle('huge',value>=1000000);
 appendText(main,'strong',number(value));
 if(value!=null)appendText(main,'span','人');
 const foot=appendText(item,'div','','kpiCaption');
 if(part)appendText(foot,'b',part);
 appendText(foot,'span',caption);
}
function pathRows(box,steps){
 box.replaceChildren();
 const max=steps[0][1];
 for(const [name,count] of steps){
  const row=appendText(box,'div','','pathRow');
  appendText(row,'span',name);
  const rail=appendText(row,'div','','rail');
  const bar=appendText(rail,'i','');
  bar.style.width=(max?count/max*100:0)+'%';
  appendText(row,'strong',unit(count));
 }
}
function renderOverview(){
 const row=report.series.find(r=>r.day===selectedDay);
 const current=row.day===report.today;
 $('#reportLabel').textContent=current?'今日概览':'当日概览';
 $('#reportDate').textContent=row.day.replaceAll('-','.');
 $('#reportNow').hidden=current;
 $('#kpis').replaceChildren();
 renderShareOverview(row);
 const change=row.active-row.previous;
 kpi('active',row.active,row.previous==null?'':(change>0?'+':'')+number(change),row.previous==null?'统计首日':current?'较昨日':'较上一日');
 kpi('continued',row.continued,row.readers?rate(row.continued,row.readers):'',row.readers?'共 '+unit(row.readers)+'阅读':'暂无阅读');
 kpi('submitted',row.submitted,row.writers?rate(row.submitted,row.writers):'',row.writers?'共 '+unit(row.writers)+'动笔':'暂无动笔');
 kpi('returning',row.returning,row.previous?rate(row.returning,row.previous):'',
   row.previous?(current?'昨日 ':'上日 ')+unit(row.previous):row.previous==null?'次日开始统计':'上一日无访客');
 pathRows($('#readPath'),[['访问夜景',row.active],['打开故事',row.readers],['读到第二篇',row.continued]]);
 pathRows($('#writePath'),[['开始动笔',row.writers],['预览故事',row.previews],['完成投稿',row.submitted]]);
 $('#readInsight').textContent=row.readers?
  '有 '+rate(row.continued,row.readers)+' 的读者打开了另一篇故事。':'打开两篇不同的公开故事才计为连读。';
 $('#writeInsight').textContent='当天实收 '+unit(row.received,' 篇')+'原稿，含未参与统计的投稿。';
}
const shareFields=[['生成赠送窗','created'],['执行分享','shared'],['收件来访','opened'],['首次来访','newcomer']];
function renderShareOverview(row){
 const box=$('#shareKpis');
 box.replaceChildren();
 for(const [label,key] of shareFields){
  const card=appendText(box,'div','','shareMetric');
  appendText(card,'span',label);
  appendText(card,'strong',number(row.shares?.[key]));
 }
 $('#shareInsight').textContent=report.sharesUnavailable?'分享统计暂不可用，请稍后刷新。':
  row.shares?'按浏览器去重。分享操作与收件来访可发生在不同日期。':'该日暂无分享统计记录。';
}
function axisTop(n){
 const base=10**Math.floor(Math.log10(Math.max(1,n)));
 return [1,2,3,4,5,6,8,10].map(k=>k*base).find(k=>k>=n);
}
function drawTrend(){
 const key=$('#seriesChoice').value,plot=$('#trendPlot'),rows=report.series;
 plot.replaceChildren();
 plot.dataset.metric=key;
 plot.style.gridTemplateColumns='repeat('+rows.length+',minmax(0,1fr))';
 const available=rows.filter(row=>row[key]!=null);
 const max=axisTop(Math.max(...available.map(row=>row[key]),1));
 const steps=max%4===0?4:max%3===0?3:max%2===0?2:1;
 for(let i=0;i<=steps;i++){
  const line=appendText(plot,'div','','gridLine');
  line.style.bottom=100*i/steps+'%';
  line.setAttribute('aria-hidden','true');
  const n=max*i/steps;
  appendText(line,'span',n>=10000?Number((n/10000).toFixed(1))+'万':number(n));
 }
 const first=rows.findIndex(row=>row[key]!=null);
 if(first!==0){
  const gap=appendText(plot,'div',first<0?(key==='returning'?'明天开始统计次日回访':'等待首日数据'):first>=rows.length*.35?'尚未开始统计':'','unknownDays');
  gap.style.width=(first<0?100:first*100/rows.length)+'%';
 }
 const marked=new Set(rows.length===7?[0,1,2,3,4,5,6]:[1,4,8,11,15,18,22,25,29]);
 rows.forEach((row,i)=>{
  const value=row[key],exists=value!=null;
  const col=appendText(plot,'button','','dayColumn');
  col.type='button';
  col.disabled=!row.measured;
  const text=row.day+' · '+seriesNames[key]+' '+(exists?unit(value):'暂无数据');
  col.setAttribute('aria-label',text);
  col.setAttribute('aria-pressed',String(row.day===selectedDay));
  col.dataset.day=row.day;
  if(exists){
   const bar=appendText(col,'i','','bar');
   bar.style.height=value?'max(3px,'+100*value/max+'%)':'2px';
   if(!value)bar.classList.add('zero');
  }
  if(marked.has(i))appendText(col,'span',row.day===report.today?'今天':shortDate(row.day),rows.length===30&&i%7!==1?'tick minor':'tick');
  if(row.measured){
   const tip=appendText(col,'span',shortDate(row.day)+' · '+unit(value),'tip');
   if(i<rows.length*.2)tip.classList.add('left');
   if(i>=rows.length*.8)tip.classList.add('right');
   col.onclick=()=>selectDay(row.day);
   col.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const next=e.key==='ArrowLeft'?col.previousElementSibling:col.nextElementSibling;
    if(next?.dataset.day&&!next.disabled){next.focus();next.click()}
   };
  }
 });
 const measured=rows.filter(r=>r.measured);
 $('#rangeNote').textContent=report.hasVisits===false?'等待第一位参与统计的访客':
  measured.length<rows.length?'统计始于 '+report.since+' · 首日数据不完整':'点选日期查看当天数据';
}
function selectDay(day){
 selectedDay=day;
 renderOverview();
 for(const button of $('#trendPlot').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.day===day));
 for(const tr of $('#dailyRows').children)tr.classList.toggle('chosen',tr.dataset.day===day);
 const r=report.series.find(r=>r.day===day),key=$('#seriesChoice').value;
 $('#pointNote').textContent=shortDate(day)+' · '+seriesNames[key]+' '+unit(r[key]);
}
const fields=[
 ['日期',r=>r.day],['日活',r=>r.active],['读者',r=>r.readers],['第二篇',r=>r.continued],['连读率',r=>rate(r.continued,r.readers)],
 ['动笔',r=>r.writers],['预览',r=>r.previews],['投稿人数',r=>r.submitted],['完成率',r=>rate(r.submitted,r.writers)],
 ['实收篇数',r=>r.received],['上日活跃',r=>r.previous],['次日回访',r=>r.returning],['回访率',r=>rate(r.returning,r.previous)],
 ...shareFields.map(([label,key])=>[label,r=>r.shares?.[key]])
];
function drawTable(){
 const head=$('#dailyHeader'),body=$('#dailyRows');
 head.replaceChildren();body.replaceChildren();
 const header=appendText(head,'tr','');
 for(const [label] of fields)appendText(header,'th',label).scope='col';
 for(const r of report.series.filter(r=>r.measured).reverse()){
  const tr=appendText(body,'tr','');
  tr.dataset.day=r.day;
  for(const [label,get] of fields){
   const v=get(r);
   if(label==='日期'){
    const cell=appendText(tr,'th','');
    cell.scope='row';
    const button=appendText(cell,'button',shortDate(r.day));
    button.type='button';button.setAttribute('aria-label','查看 '+r.day);
    button.onclick=()=>{selectDay(r.day);$('#report').scrollIntoView({block:'start'})};
   }else appendText(tr,'td',typeof v==='string'?v:number(v));
  }
 }
}
$('#downloadStats').onclick=()=>{
 if(!report)return;
 const rows=report.series.filter(r=>r.measured);
 const data=[fields.map(([label])=>label).concat('数据范围'),...rows.map(r=>fields.map(([,get])=>get(r)??'').concat(
  r.day===report.today?'当日累计至 '+new Date(report.now+8*3600000).toISOString().slice(11,16):r.day===report.since?'统计首日':'全天'))];
 const url=URL.createObjectURL(new Blob(['\ufeff',data.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');
 a.href=url;a.download='中国不眠之夜-'+rows[0].day+'-至-'+report.today+'.csv';
 document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),10000);
};
function clearReport(){
 report=null;selectedDay='';
 $('#reportBody').hidden=true;
 for(const id of ['kpis','trendPlot','readPath','writePath','dailyRows','coverage','reportDate','reportUpdated','pointNote','rangeNote','readInsight','writeInsight','shareKpis','shareInsight'])$('#'+id).replaceChildren();
 $('#reportNow').hidden=true;
 $('#definitions').open=false;
}
async function loadReport(days=rangeDays){
 const marker=++revision;
 const refresh=$('#refreshReport');
 refresh.disabled=true;
 $('#message').textContent=report?'':'正在读取统计…';
 try{
  const data=await request('?stats='+days);
  if(marker!==revision)return;
  if(!data.series?.length)throw Error('大盘暂时不可用，请刷新。');
  unlock(data.counts,data.today);
  if(!report||selectedDay===report.today||!data.series.some(r=>r.day===selectedDay&&r.measured))selectedDay=data.today;
  rangeDays=days;
  for(const row of data.series){
   row.shareOpened=row.shares?.opened;
   row.shareNew=row.shares?.newcomer;
  }
  report=data;
  updatedLocally=Date.now();
  for(const button of document.querySelectorAll('[data-days]'))button.setAttribute('aria-pressed',String(+button.dataset.days===days));
  $('#reportUpdated').classList.remove('stale');
  $('#reportUpdated').textContent='北京时间 '+new Date(data.now+8*3600000).toISOString().slice(11,16)+' 更新 · 按浏览器去重';
  const originNote=data.hasVisits===false?'尚未收到匿名访问记录。':'从 '+data.since+' 开始，首日仅含启用后的访问。';
  $('#coverage').textContent=originNote+'访客数据只含参与统计的浏览器。按天保存匿名摘要，次日结束后在下次访问或打开大盘时汇总。统计表不含 IP、正文或凭证。';
  drawTrend();drawTable();selectDay(selectedDay);
  $('#reportBody').hidden=false;
  $('#message').textContent='';
 }catch(error){
  if(marker!==revision)return;
  if($('#tools').hidden){showSection('stories');await load(true,'大盘暂时无法读取，仍可审核稿件。');return}
  $('#reportUpdated').classList.add('stale');
  $('#reportUpdated').textContent='未能更新，请重试';
  $('#message').textContent='统计读取失败。'+(report?'保留上次数据。':'')+'请刷新重试。';
 }finally{if(marker===revision)refresh.disabled=false}
}
document.addEventListener('visibilitychange',()=>{
 if(section==='stats'&&report&&!document.hidden&&!$('#refreshReport').disabled&&Date.now()-updatedLocally>180000)loadReport();
});
$('#refreshReport').onclick=()=>loadReport();
$('#seriesChoice').onchange=()=>{if(report){drawTrend();selectDay(selectedDay)}};
$('#reportNow').onclick=()=>selectDay(report.today);
for(const button of document.querySelectorAll('[data-days]'))button.onclick=()=>loadReport(+button.dataset.days);
