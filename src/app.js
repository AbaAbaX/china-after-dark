try{seen=new Set(JSON.parse(localStorage.getItem('night-visits-v1')||'[]'))}catch{}
const openedHere=new Set();
const position=i=>{
 const size=Math.min(9,rooms.length-Math.floor(i/9)*9);
 return (size<=6?[4,0,8,2,6,3]:[0,1,2,3,4,5,6,7,8])[i%9];
};
const num=i=>String(3-Math.floor(position(i)/3))+'0'+(position(i)%3+1);
const address=i=>(blocks>1?(Math.floor(i/9)+1)+' 栋 · ':'')+num(i)+' 室';
function updateVisits(){
 const visited=rooms.filter(x=>seen.has(x.id)).length;
 const readLabel=model.live?'敲窗读故事':'随机敲窗';
 $('#random span').textContent=!rooms.length?'点亮第一扇窗':visited&&visited<rooms.length?'继续敲窗':readLabel;
 $('#progress span').textContent=visited===rooms.length?'已看完全部 '+rooms.length+' 扇窗':'已探访 '+visited+' / '+rooms.length;
 $('#progress div').replaceChildren();
 for(let j=0;j<windows.children.length;j++){
  const door=windows.children[j],room=rooms[block*9+j],lit=seen.has(room.id);
  const mark=document.createElement('i');mark.classList.toggle('lit',lit);
  $('#progress div').append(mark);
  door.querySelector('span').hidden=!lit;
  door.setAttribute('aria-label',door.dataset.label+(lit?'，已探访':''));
 }
}
function showBlock(value){
 block=(value+blocks)%blocks;
 const group=rooms.slice(block*9,block*9+9);
 paintBlock(group.map((_,i)=>position(block*9+i)));
 windows.replaceChildren();
 group.forEach((item,i)=>{
   const [x,y]=slot(position(block*9+i)),b=document.createElement('button'),canvas=paper(60,44),star=document.createElement('span');
   b.className='window';b.style.left=x/2.88+'%';b.style.top=y/2.88+'%';
   b.dataset.label=num(block*9+i)+' · '+(activeCity?item.time:item.city);
   b.addEventListener('click',()=>read(block*9+i));
   star.textContent='✦';star.className='seen';star.setAttribute('aria-hidden','true');
   paintRoom(canvas,item.scene);b.append(canvas,star);windows.append(b);
 });

 $('#paging').hidden=blocks===1;
 $('#world').classList.toggle('paged',blocks>1);
 $('#paging span').textContent='第 '+(block+1)+' / '+blocks+' 栋';
 updateVisits();
}
$('#prevBlock').onclick=()=>showBlock(block-1);
$('#nextBlock').onclick=()=>showBlock(block+1);
function display(id,title){
 for(const name of ['reader','compose','guide','authorView','topicView','successView'])$('#'+name).hidden=name!==id;
 $('#heading').textContent=title;
 if(!panel.open)panel.showModal();
 $('#dismiss').focus({preventScroll:true});panel.scrollTop=0;
}
function toggleMore(open){
 $('#moreStory').setAttribute('aria-expanded',String(open));
 $('#moreActions').hidden=!open;
}
$('#moreStory').onclick=()=>toggleMore($('#moreActions').hidden);
// Keep ordinary reading in the selected city. Crossing cities is always
// explicit. When revisiting the site, allow a fresh round even after all
// windows in the browser's persistent history have been opened.
function nextLocal(){
 for(const trail of [seen,openedHere]){
  for(let step=1;step<rooms.length;step++){
   const index=(current+step)%rooms.length;
   if(!trail.has(rooms[index].id))return index;
  }
 }
 return -1;
}
function nextAction(item,preview){
 const button=$('#next'),label=$('#next span');
 $('#readEnd').hidden=true;
 button.hidden=preview;
 if(preview)return;
 const next=nextLocal();
 if(next!==-1){
  label.textContent='下一扇窗';
  button.onclick=()=>read(next);
  return;
 }
 if(activeCity&&rooms.length===1){
  const available=library.filter(row=>!openedHere.has(row.id)&&row.cityId!==activeCity.id);
  const destination=findParallel(available)||available[0];
  if(destination){
   const city=byCity.get(destination.cityId);
   label.textContent=city?'去'+city.name+(city.name.length<=3?'读一篇':''):'去全国读一篇';
   button.onclick=()=>navigate(city||null,destination,city?item:null);
   $('#same').hidden=true;
   return;
  }
 }
 label.textContent=model.live&&$('#note').value.trim()?'继续写':'写下今夜';
 button.onclick=startStory;
 if(rooms.length>1){
  $('#readEnd').hidden=false;
  $('#readEnd span').textContent=(activeCity?'本城':'这里')+'的 '+rooms.length+' 扇窗都读过了';
  $('#reread').onclick=()=>{
   for(const room of rooms)openedHere.delete(room.id);
   read((current+1)%rooms.length);
  };
 }
}
function read(i,fromOther=null){
 toggleMore(false);
 $('#returnList').hidden=true;
 const custom=i===-1;
 current=i;
 if(!custom){
   if(block!==Math.floor(i/9))showBlock(Math.floor(i/9));
   seen.add(rooms[i].id);openedHere.add(rooms[i].id);
   try{localStorage.setItem('night-visits-v1',JSON.stringify(Array.from(seen)))}catch{}
   updateVisits();
 }
 const item=custom?draft:rooms[i],name=custom?'我的窗户':address(i);
 $('#door').textContent=name;
 const canVisit=!custom&&!activeCity&&!!item.cityId;
 $('#city').textContent=item.city+(canVisit?' ↗':'');
 $('#city').disabled=!canVisit;
 $('#city').onclick=()=>{if(canVisit)navigate(byCity.get(item.cityId))};
 $('#same').hidden=custom||!item.cityId||litCities.length<2;
 if(!$('#same').hidden){
   priorParallel=fromOther?.id||null;
   const destination=findParallel();
   $('#same').textContent='平行夜晚 · 去'+destination.city+' ↗';
 }
 $('#otherTime').hidden=!fromOther;
 if(fromOther){
  const d=distance(item.time,fromOther.time);
  $('#otherTime').textContent='从'+fromOther.city+' '+fromOther.time+' 来到'+item.city+'，'+(d?'两段夜晚相差 '+d+' 分钟。':'两个故事，写在同一分钟。');
 }

 $('time').textContent=item.time;
 $('#story').textContent=item.text;
 $('#edit').hidden=$('#contribute').hidden=!custom;
 nextAction(item,custom);
 $('#reader').classList.toggle('preview',custom);
 paintRoom($('#picture canvas'),item.scene);
 display('reader',name+' · '+item.city);
 if(model.live)renderInteraction(item,custom);

 if(custom&&model.live){measure('preview');saveTabDraft();$('#submitOnline').hidden=false;prepareCheck()}
}
function randomRoom(){
 if(!rooms.length)return startStory();
 const list=rooms.map((_,i)=>i).filter(i=>!seen.has(rooms[i].id));
 if(!list.length)rooms.forEach((row,i)=>{if(!openedHere.has(row.id))list.push(i)});
 if(!list.length){
  for(const row of rooms)openedHere.delete(row.id);
  rooms.forEach((_,i)=>{if(current!==i||rooms.length===1)list.push(i)});
 }
 read(list[Math.floor(Math.random()*list.length)]);
}
$('#random').onclick=$('#begin').onclick=randomRoom;
$('#guideLink').onclick=$('#about').onclick=()=>display('guide','关于本站');
$('#dismiss').onclick=()=>panel.close();
panel.addEventListener('click',e=>{if(e.target===panel)panel.close()});
panel.addEventListener('keydown',e=>{
 if($('#reader').hidden||current<0||rooms.length<2||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='ArrowRight'||e.key==='ArrowLeft')read((current+(e.key==='ArrowRight'?1:-1)+rooms.length)%rooms.length);
});
function choose(i){
 choice=i;
 $('#sceneName').textContent=styles[i][0];
 paintRoom($('#scenePicker canvas'),i);
 $('#scenePicker').open=false;
 Array.from($('#scenes').children).forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)));
}
styles.forEach(([label],i)=>{
 const b=document.createElement('button'),c=paper(60,44);b.type='button';b.setAttribute('aria-label',label);
 b.title=label;b.onclick=()=>{choose(i);if(model.live)saveTabDraft()};paintRoom(c,i);b.append(c);$('#scenes').append(b);
});
choose(0);
function openWrite(){
 if(!$('#note').value.trim()){
  writingCity=activeCity;updateField();
 }
 openForm();
}
function startStory(){
 if(model.live&&!$('#note').value.trim())setTopic(null);
 openWrite();
}
$('#write').onclick=$('#vacant').onclick=startStory;
$('#edit').onclick=openForm;
function openForm(){
 if(model.live){clearCheck()}
 const now=new Date();
 if(!$('#time').value)$('#time').value=[now.getHours(),now.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
 display('compose','写下今夜');
};
$('#note').oninput=()=>{
 const note=$('#note');
 note.setCustomValidity(note.value.trim()?'':'请写几个字吧');
 if(model.live&&note.value.trim())measure('write');
 $('#charCount').textContent=note.value.length+' / 200';
};
$('#compose').onsubmit=e=>{
 e.preventDefault();
 draft={cityId:writingCity?.id||null,city:writingCity?.name||'不显示城市',time:$('#time').value.slice(0,5),scene:choice,text:$('#note').value.trim().replace(/\s+/g,' ')};
 if(model.live&&!addDraftExtras())return;
 read(-1);
};
function download(blob,name){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),20000);
}
if($('#json'))$('#json').onclick=()=>download(new Blob([JSON.stringify(draft,null,2)+'\n'],{type:'application/json'}),'night-'+Date.now()+'.json');
$('#postcard').onclick=()=>{
 toggleMore(false);
 const item=current<0?draft:rooms[current];
 const extra=Math.max(0,Math.ceil((item.text.length-86)/16))*65;
 const c=paper(900,1300+extra),{g,r,grad}=brush(c);
 grad(0,0,900,c.height,['#211d40','#11132b']);const scene=paper(60,44);paintRoom(scene,item.scene);
 g.drawImage(scene,60,60,780,572);
 g.fillStyle='#ffda93';g.font='bold 30px sans-serif';g.fillText(item.city+'   ·   '+item.time,60,713);
 g.textAlign='right';g.fillText(current<0?'我的窗户':address(current),840,713);
 g.textAlign='left';g.fillStyle='#fff0dc';g.font='600 40px "Songti SC","SimSun",serif';
 let line='',y=811;const end=/[，。！？、：；」』”）…]/;
 for(const ch of item.text){
  if(g.measureText(line+ch).width>739&&!end.test(ch)||g.measureText(line+ch).width>780){g.fillText(line,60,y);line='';y+=65}
  line+=ch;
 }
 g.fillText(line,60,y);
 g.translate(0,extra);r(60,1158,780,2,'#48425b');r(60,1201,15,15,'#ffda93');r(80,1201,15,15,'#ffda93');r(60,1221,15,15,'#ffda93');r(80,1221,15,15,'#ffda93');
 g.fillStyle='#ffda93';g.font='bold 30px sans-serif';g.fillText('中国不眠之夜',115,1230);
 g.textAlign='right';g.font='28px "Songti SC",serif';g.fillText('这么晚了，谁还醒着？',840,1230);
 c.toBlob(blob=>{if(blob)download(blob,'中国不眠之夜-'+item.time.replace(':','')+'.png')});
};
if(model.repo)for(const id of ['#repo']){$(id).hidden=false;$(id).href=model.repo}
$('#weather').onclick=()=>{
 raining=!raining;
 $('#weather').setAttribute('aria-pressed',String(raining));$('#weather span').textContent=raining?'停雨':'下点雨';
 $('#rain').hidden=!raining;
 if(raining)moveSky(0,true);
};
function redraw(){paintSky();if(raining)moveSky(0,true)}
new ResizeObserver(redraw).observe($('#world'));
if(!model.live){indexStories();restore()}
let tick=0;
setInterval(()=>{
 if(document.hidden||quiet.matches||atlas.open)return;
 tick++;
 if(!panel.open)moveSky(tick,raining);
 if(tick%5!==0)return;
 if(!panel.open){
   Array.from(windows.children).forEach((b,i)=>paintRoom(b.firstChild,rooms[block*9+i].scene,tick/5));
 }else if(!$('#reader').hidden){
   paintRoom($('#picture canvas'),(current<0?draft:rooms[current]).scene,tick/5);
 }
},65);
