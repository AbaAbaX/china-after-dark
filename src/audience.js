// An independent random browser key. No IP, city, article text or author
// receipt is required for the daily counters. A disabled store opts out.
const meterStore='night-stats-v1';
const hadMeterBefore=localRead(meterStore,null)!==null;
const privacySignal=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1';
let meterKey='',meterDay='',storeBlocked=false;
const eventsSent=new Set();
function syncMeter(){
 const stored=localRead(meterStore,null);
 if(privacySignal||storeBlocked||stored===false)meterKey='';
 else if(validSecret(stored))meterKey=stored;
 else{
  const newKey=makeSecret();
  storeBlocked=!localWrite(meterStore,newKey);
  meterKey=storeBlocked?'':newKey;
 }
 eventsSent.clear();
 $('#measureToggle').checked=!!meterKey;
 $('#measureToggle').disabled=privacySignal||storeBlocked;
 $('#measureState').textContent=privacySignal?'已遵循浏览器的隐私偏好':storeBlocked?'本机无法保存设置，统计已关闭':meterKey?'已开启':'已关闭';
}
function beijingDay(){
 return new Date(Date.now()+8*3600000).toISOString().slice(0,10);
}
function visibleVisitor(){
 return !document.hidden&&liveStatus.hidden&&meterKey?meterKey:undefined;
}
function measure(event){
 const visitor=visibleVisitor();
 if(!visitor)return;
 const day=beijingDay();
 if(day!==meterDay){eventsSent.clear();meterDay=day}
 if(eventsSent.has(event))return;
 eventsSent.add(event);
 // A new event can arrive before the first page-view request. The server
 // merges steps by maximum progress and never needs a client timestamp.
 fetch('/api/activity',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({event,visitor}),keepalive:true,signal:AbortSignal.timeout(10000)
 }).then(res=>{if(!res.ok)throw Error()}).catch(()=>{
  setTimeout(()=>{if(meterDay===day)eventsSent.delete(event)},15000);
 });
}
$('#measureToggle').onchange=()=>{
 if(!localWrite(meterStore,$('#measureToggle').checked?makeSecret():false)){
  storeBlocked=true;meterKey='';
 }
 syncMeter();
 measure('visit');
};
window.addEventListener('storage',event=>{
 if(event.key===meterStore||event.key===null)syncMeter();
});
function checkPresence(){
 if(document.hidden||!liveStatus.hidden)return;
 measure('visit');
 refreshIfStale();
}
document.addEventListener('visibilitychange',checkPresence);
window.addEventListener('pageshow',checkPresence);
for(const event of ['pointerdown','keydown']){
 window.addEventListener(event,()=>{
  if(!visibleVisitor())return;
  if(beijingDay()!==meterDay||!eventsSent.has('visit'))measure('visit');
 },{passive:true});
}
syncMeter();
