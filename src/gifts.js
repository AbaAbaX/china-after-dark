const giftDialog=$('#giftDialog'),giftForm=$('#giftForm'),giftCity=$('#giftCity');
const giftScene=$('#giftScene'),giftStatus=$('#giftStatus'),giftCreate=$('#giftCreate');
const giftOwners='night-gifts-v1';
let gifts=localList(giftOwners).filter(item=>item.expires>Date.now()/1000&&validSecret(item.owner));
let giftWidget=null,giftToken='',giftRun=0,giftBusy=false,giftDraft=null,delivering=null,receivedGift=null;
const giftId=()=>location.hash.match(/^#gift\/([a-f0-9]{32})$/)?.[1];
const giftUrl=id=>location.origin+'/#gift/'+id;

for(const city of cities){
 const item=new Option(city.name,city.id);
 giftCity.add(item);
}
function giftView(mode,title){
 giftForm.hidden=mode!=='write';
 $('#giftDelivery').hidden=mode!=='deliver';
 $('#giftReceive').hidden=mode!=='receive';
 $('#giftTitle').textContent=title;
 giftDialog.classList.remove('premiumGift');
 giftStatus.textContent='';
 if(!giftDialog.open)giftDialog.showModal();
 giftDialog.scrollTop=0;
}
function showGiftScene(scene=+giftScene.value){
 paintRoom($('#giftPicture'),scene,1);
}
function clearGiftCheck(){
 giftRun++;
 giftToken='';
 giftCreate.disabled=true;
 if(giftWidget!==null){window.turnstile.remove(giftWidget);giftWidget=null}
}
async function prepareGiftCheck(){
 clearGiftCheck();
 const run=giftRun;
 function retry(){
  if(run!==giftRun)return;
  giftToken='';
  giftCreate.disabled=true;
  giftStatus.replaceChildren('验证暂不可用。',makeButton('重新验证',prepareGiftCheck));
 }
 const key=sitekey||await fetch('/api/gifts?challenge',{signal:AbortSignal.timeout(10000)})
  .then(res=>res.ok?res.json():null).then(data=>data?.sitekey).catch(()=>null);
 if(run!==giftRun)return;
 if(!key){retry();return}
 giftStatus.textContent='';
 try{
  await challenge();
  if(run!==giftRun||!giftDialog.open)return;
  const target=$('#giftCheck');
  giftWidget=window.turnstile.render(target,{
   sitekey:key,theme:'dark',action:'create_gift',size:target.clientWidth<300?'compact':'flexible',
   callback:value=>{
    if(run!==giftRun)return;
    giftToken=value;
    giftCreate.disabled=giftBusy;
   },
   'error-callback':retry,'expired-callback':retry
  });
 }catch{retry()}
}
function composeGift(city=activeCity?.id||''){
 if(giftBusy)return;
 giftDraft={id:makeSecret().slice(0,32),owner:makeSecret()};
 giftForm.reset();
 giftCity.value=city;
 showGiftScene();
 giftView('write','送你一扇窗');
 prepareGiftCheck();
}
giftScene.onchange=()=>showGiftScene();
$('#giftEntry').onclick=()=>composeGift();
$('#giftFromStory').onclick=()=>composeGift(rooms[current]?.cityId||activeCity?.id||'');
$('#giftEntry').hidden=$('#giftFromStory').hidden=false;
function showDelivery(item){
 delivering=item;
 showGiftScene(item.scene);
 giftView('deliver','这扇窗为你亮好了');
 giftDialog.classList.toggle('premiumGift',!!item.premium);
 $('#giftLink').value=giftUrl(item.id);
 $('#giftShare').hidden=!navigator.share;
 const expires=new Date(item.expires*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
 giftStatus.textContent='北京时间 '+expires+' 熄灯。';
}
giftForm.onsubmit=async event=>{
 event.preventDefault();
 if(giftBusy||!giftToken)return;
 const text=$('#giftText').value.trim();
 if(!text){giftStatus.textContent='请留下一句话。';return}
 const gift={...giftDraft,cityId:giftCity.value,scene:+giftScene.value};
 giftBusy=true;
 giftCreate.disabled=$('#giftDismiss').disabled=true;
 giftStatus.textContent='正在点亮…';
 try{
  const {expires}=await nightPost('gifts',{...gift,action:'create',text,token:giftToken,visitor:meterKey||undefined});
  const item={...gift,expires};
  gifts=[item,...gifts.filter(row=>row.id!==item.id&&row.expires>Date.now()/1000)].slice(0,60);
  const saved=localWrite(giftOwners,gifts);
  clearGiftCheck();
  showDelivery(item);
  if(!saved)giftStatus.append(' 本机无法保存管理凭证，请保持本页打开。');
 }catch(error){
  giftStatus.textContent=error.message;
  clearGiftCheck();
  giftStatus.append(makeButton('重新验证',prepareGiftCheck));
 }finally{giftBusy=false;$('#giftDismiss').disabled=false}
};
const countedGifts=new Set();
function measureGift(action,id,newcomer=false){
 if(!meterKey||document.hidden)return;
 const key=beijingDay()+':'+action+':'+id;
 if(countedGifts.has(key))return;
 countedGifts.add(key);
 nightPost('gifts',{action,id,visitor:meterKey,newcomer}).catch(()=>countedGifts.delete(key));
}
$('#giftCopy').onclick=async()=>{
 const id=delivering.id;
 try{
  await navigator.clipboard.writeText(giftUrl(id));
  giftStatus.textContent='已复制链接，可以发给对方。';
  measureGift('shared',id);
 }catch{
  $('#giftLink').select();
  giftStatus.textContent='请手动复制上方链接。';
 }
};
$('#giftShare').onclick=async()=>{
 const id=delivering.id;
 try{
  await navigator.share({title:'有人为你留了一扇窗',url:giftUrl(id)});
  measureGift('shared',id);
 }catch(error){if(error.name!=='AbortError')giftStatus.textContent='分享暂不可用，可以复制链接。'}
};
$('#giftClose').onclick=async()=>{
 if(giftBusy)return;
 const {id,owner}=delivering;
 if(!window.confirm('提前熄灯后，对方将无法再打开这扇窗。'))return;
 giftBusy=true;
 $('#giftClose').disabled=true;
 $('#giftDismiss').disabled=true;
 try{
  await nightPost('gifts',{action:'close',id,owner});
  gifts=gifts.filter(item=>item.id!==id);
  localWrite(giftOwners,gifts);
  giftView('closed','这扇窗已提前熄灯');
 }catch(error){giftStatus.textContent=error.message}
 finally{giftBusy=false;$('#giftClose').disabled=$('#giftDismiss').disabled=false}
};
let giftLoad=0,lastGiftRoute;
const firstGiftVisit=hadMeterBefore?null:giftId();
function recordGiftOpen(){
 if(giftDialog.open&&!$('#giftReceive').hidden&&receivedGift)
  measureGift('opened',receivedGift.id,firstGiftVisit===receivedGift.id);
}
async function openGiftRoute(){
 const id=giftId();
 if(id===lastGiftRoute)return;
 lastGiftRoute=id;
 const run=++giftLoad;
 receivedGift=null;
 if(!id)return;
 clearGiftCheck();
 showGiftScene(0);
 giftView('load','正在打开这扇窗');
 try{
  const response=await fetch('/api/gifts?id='+id,{cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(response.status===404){
   if(run===giftLoad)giftView('closed','这扇窗已经熄灯');
   return;
  }
  if(!response.ok)throw Error();
  const item=await response.json();
  if(run!==giftLoad)return;
  const owner=gifts.find(saved=>saved.id===id);
  if(owner){showDelivery({...owner,...item});return}
  const city=byCity.get(item.cityId);
  receivedGift={id,city};
  showGiftScene(item.scene);
  $('#giftMessage').textContent=item.text;
  giftView('receive','有人在'+(city?.name||'这座城')+'为你留了一扇窗');
  giftDialog.classList.toggle('premiumGift',!!item.premium);
  recordGiftOpen();
 }catch{
  if(run!==giftLoad)return;
  giftView('error','暂时打不开这扇窗');
  giftStatus.append(makeButton('重新打开',()=>{lastGiftRoute=null;openGiftRoute()}));
 }
}
function removeGiftRoute(){
 if(!giftId())return;
 history.replaceState(null,'',cityRoute(activeCity));
 lastGiftRoute=null;
}
$('#giftSend').onclick=()=>{
 const city=receivedGift?.city?.id;
 removeGiftRoute();
 composeGift(city);
};
$('#giftCityVisit').onclick=()=>{
 const city=receivedGift?.city;
 if(loadedAt){removeGiftRoute();giftDialog.close();navigate(city||null)}
 else if(city){
  history.replaceState(null,'',cityRoute(city));
  location.reload();
 }
};
$('#giftDismiss').onclick=()=>{if(!giftBusy)giftDialog.close()};
giftDialog.addEventListener('cancel',event=>{if(giftBusy)event.preventDefault()});
giftDialog.addEventListener('close',()=>{
 giftLoad++;
 clearGiftCheck();
 removeGiftRoute();
});
window.addEventListener('hashchange',()=>{
 if(!giftId()&&lastGiftRoute&&giftDialog.open)giftDialog.close();
 openGiftRoute();
});
document.addEventListener('visibilitychange',recordGiftOpen);
openGiftRoute();

const supportDialog=$('#supportDialog'),supportQr=$('#supportQr'),supportStatus=$('#supportStatus');
const supportButtons=[...document.querySelectorAll('[data-open-support]')];
async function checkSupport(){
 try{
  const response=await fetch('/api/support',{cache:'no-store',signal:AbortSignal.timeout(8000)});
  const enabled=response.ok&&(await response.json()).enabled;
  supportButtons.forEach(button=>{button.hidden=!enabled});
 }catch{}
}
for(const button of supportButtons)button.onclick=()=>{
 supportStatus.textContent='正在读取收款码…';
 supportQr.hidden=true;
 supportDialog.showModal();
 supportQr.src='/api/support?qr&v='+Date.now();
};
supportQr.onload=()=>{
 supportQr.hidden=false;
 supportStatus.textContent='可使用收款工具扫码，或长按图片保存。';
};
supportQr.onerror=()=>{supportStatus.textContent='收款码暂不可用。'};
$('#supportDismiss').onclick=()=>supportDialog.close();
checkSupport();
