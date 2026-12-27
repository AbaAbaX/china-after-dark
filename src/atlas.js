const model = JSON.parse($('#data').textContent);
const cities = model.cities.map(([id,name,province,py,full])=>({
 id,name,province,full,pinyin:py.replaceAll(' ',''),initials:py.split(' ').map(a=>a[0]).join('')
}));
const byCity = new Map(cities.map(c=>[c.id,c]));
const byName = new Map(cities.map(c=>[c.name,c]));
let priorParallel=null;
const atlas=$('#atlas'),search=$('#findCity'),province=$('#province');
const panel=$('#panel'),windows=$('#windows'),quiet=matchMedia('(prefers-reduced-motion: reduce)');
let library=model.rooms,rooms=[],blocks=1,activeCity=null,writingCity=null,selectForPost=false;
let counts=new Map(),litCities=[],block=0,current=-1,choice=0,draft=null,raining=false,seen=new Set();
const normalize=value=>value.trim().toLowerCase().replace(/[\s’'-]/g,'').replace(/ü/g,'v');
for(const p of new Set(cities.map(c=>c.province)))province.add(new Option(p,p));
function indexStories(){
 counts=new Map();
 for(const r of library)if(r.cityId)counts.set(r.cityId,(counts.get(r.cityId)||0)+1);
 litCities=cities.filter(c=>counts.has(c.id)).sort((a,b)=>counts.get(b.id)-counts.get(a.id));
}
function selectCity(city){
 atlas.close();
 if(selectForPost){
  writingCity=city;updateField();if(model.live)saveTabDraft();
 }else{
  navigate(city);
 }
}
function updateField(){
 $('#place').textContent=(writingCity?.name||'不显示城市')+'  ⌄';
}
function showAtlas(post=false){
 selectForPost=post;
 $('#atlasTitle').textContent=post?'故事发生在哪座城市？':'今晚，去哪座城？';
 $('#allCities').textContent=post?'不显示城市':'返回全国夜景 ↗';
 province.value='';search.value='';listCities();
 atlas.showModal();$('.closeAtlas').focus({preventScroll:true});
}
function cityRow(city) {
 const b=document.createElement('button'),name=document.createElement('span'),info=document.createElement('span');
 const n=counts.get(city.id)||0;
 name.textContent=city.name;
 info.textContent=(n?n+' 扇窗':city.province);
 b.classList.toggle('litCity',n>0);
 b.setAttribute('aria-label',city.name+'，'+city.province+'，'+n+' 扇窗');
 b.append(name,info);b.onclick=()=>selectCity(city);
 return b;
}
function rank(c,query){
 if(!query)return 1;
 if([c.name,c.full,c.pinyin].includes(query))return 6;
 if(c.initials===query)return 5;
 if([c.name,c.full,c.pinyin,c.initials].some(s=>s.startsWith(query)))return 4;
 if([c.name,c.full,c.pinyin,c.province+c.name].some(s=>s.includes(query)))return 3;
 return 0;
}
function listCities(){
 const q=normalize(search.value),area=province.value,explore=!area&&!q;
 const decks=$('#destinations'),results=$('#results');
 results.replaceChildren();decks.replaceChildren();decks.hidden=!explore;
 $('#atlasBody').scrollTop=0;
 const list=cities.filter(c=>!area||c.province===area).map(c=>[c,rank(c,q)])
   .filter(row=>row[1]).sort((a,b)=>b[1]-a[1]||(counts.get(b[0].id)||0)-(counts.get(a[0].id)||0)||a[0].name.localeCompare(b[0].name,'zh-CN')).map(row=>row[0]);
 $('#cityCount').textContent=explore?litCities.length+' 城亮灯 · '+cities.length+' 个地点':'找到 '+list.length+' 个地点';
 if(explore){
  for(const key of Object.keys(featured)){
   const c=byName.get(key),b=cityRow(c);b.classList.add('destination');
   b.lastChild.textContent=counts.has(c.id)?counts.get(c.id)+' 扇窗':'等你点亮';
   b.prepend(destinationCard(c));decks.append(b);
  }
 }
 const others=explore?list.filter(c=>!featured[c.name]):list;
 const labels=new Set();
 for(const c of others){
  if(explore){
   const label=counts.has(c.id)?'更多亮灯的城市':'等待第一扇窗';
   if(!labels.has(label)){const h=document.createElement('h4');h.textContent=label;results.append(h);labels.add(label)}
  }
  results.append(cityRow(c));
 }
 if(!list.length){
   const p=document.createElement('p');p.className='hint';p.textContent='没有找到这个地点。试试城市简称，或将地区切回「全部地区」。';results.append(p);
 }
}
$('#allCities').onclick=()=>selectCity(null);
$('.closeAtlas').onclick=()=>atlas.close();
$('#travel').onclick=()=>showAtlas();
$('#place').onclick=()=>showAtlas(true);
atlas.addEventListener('click',e=>{if(e.target===atlas)atlas.close()});
search.oninput=province.onchange=listCities;
search.onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing&&search.value.trim()){
  e.preventDefault();$('#results button')?.click();
 }
};
const cityPages=new Map(model.pages?.map(page=>[page.id,page]));
function cityRoute(city){
 const hash=city?'#city/'+city.id:'#all';
 return model.live?cityPages.get(city?.id)?.path||'/'+hash:hash;
}
function updatePage(city){
 const title=city?city.name+'的不眠之夜 · 中国不眠之夜':'中国不眠之夜 · 今晚，谁还醒着？';
 if(!model.live){document.title=title;return}
 const guide=cityPages.get(city?.id),page=guide||cityPages.get(undefined);
 const canonical=$('link[rel=canonical]');
 const url=new URL(page.path,canonical.href).href;
 document.title=guide?.title||title;
 canonical.href=url;
 $('meta[name=description]').content=$('meta[property="og:description"]').content=page.description;
 $('meta[property="og:title"]').content=document.title;
 $('meta[property="og:url"]').content=url;
 const schema=$('#schema'),graph=JSON.parse(schema.textContent);
 Object.assign(graph['@graph'][1],{url,name:document.title,description:page.description});
 schema.textContent=JSON.stringify(graph);
 $('#nightLabel').textContent=guide?.label||city.name+' · 夜读';
 $('#nightTitle').textContent=page.heading;
 $('#nightIntro').textContent=page.intro;
 $('#nightPrompt').textContent=page.prompt;
 for(const link of document.querySelectorAll('#nightGuide a')){
  if(link.pathname===guide?.path)link.setAttribute('aria-current','page');
  else link.removeAttribute('aria-current');
 }
}
function navigate(city,item=null,fromOther=null){
 const route=cityRoute(city);
 if((model.live?location.pathname+location.hash:location.hash)!==route)history.pushState(null,'',route);
 loadCity(city);
 if(item)read(rooms.findIndex(r=>r.id===item.id),fromOther);
}
function loadCity(city){
 if(panel.open)panel.close();
 if(atlas.open)atlas.close();
 activeCity=city;
 rooms=city?library.filter(r=>r.cityId===city.id):library.slice();
 const name=city?.name,empty=!rooms.length;
 blocks=Math.max(1,Math.ceil(rooms.length/9));current=-1;
 updatePage(city);
 $('#back').hidden=!city;
 $('#titleLine').textContent=city?name+'的':'这么晚了，';
 $('#titleLine').style.fontSize=city&&name.length>3?Math.min(.94,4.15/(name.length+1))+'em':'';
 $('h1 em').textContent=city?'不眠之夜':'谁还醒着？';
 $('#count').textContent=city?(empty?'等待第一扇窗':rooms.length+' 扇窗亮着'):litCities.length+' 座城市 · '+rooms.length+' 扇窗';
 const lines=empty?(model.live?['写下今晚的一句话，','点亮这里的第一扇窗。']:['今晚的第一扇窗，','等你来点亮。']):
  featured[name]?.slice(3)||['点开一扇亮着的窗，',city?'读一段这座城的深夜故事。':'读一个陌生人还没睡的理由。'];
 $('#tagline').replaceChildren(lines[0],document.createElement('br'),lines[1]);
 $('#random svg').style.display=empty?'none':'';
 $('#vacant').hidden=!empty;
 $('#progress').hidden=empty;
 $('#travel').firstChild.textContent=city?'换座城':'城市漫游';
 $('#windows').setAttribute('aria-label',(name||'全国')+'的窗户');
 showBlock(0);redraw();
}
$('#home').onclick=$('#back').onclick=()=>navigate(null);
function restore(){
 const oldLink=location.hash.match(/^#city\/(\d{6})$/);
 const pathId=model.live&&location.pathname.match(/^\/city\/(\d{6})\/?$/)?.[1];
 const city=location.hash==='#all'?null:byCity.get(oldLink?.[1]||pathId)||null;
 if(model.live&&(oldLink||location.hash==='#all')&&cityPages.has(city?.id)){
  history.replaceState(null,'',cityRoute(city)+location.search);
 }
 loadCity(city);
}
window.addEventListener('popstate',restore);
window.addEventListener('hashchange',()=>{
 if(location.hash&&location.hash!==(activeCity?'#city/'+activeCity.id:'#all'))restore();
});
function minutes(time){const [h,m]=time.split(':').map(Number);return h*60+m}
function distance(a,b){const d=Math.abs(minutes(a)-minutes(b));return Math.min(d,1440-d)}
function findParallel(source=library){
 const from=rooms[current];
 const options=source.filter(r=>r.cityId&&from.cityId!==r.cityId);
 const sorted=options.sort((x,y)=>Number(x.id===priorParallel)-Number(y.id===priorParallel)||distance(x.time,from.time)-distance(y.time,from.time));
 return sorted[0];
}
$('#same').onclick=()=>{
 const target=findParallel();
 if(target)navigate(byCity.get(target.cityId),target,rooms[current]);
};
