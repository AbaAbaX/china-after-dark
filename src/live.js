// Online-only layer. Local demos never include the submission interface.
const liveStatus=$('#liveStatus'),submitButton=$('#submitOnline'),verifyArea=$('#check');
let sitekey=null,token='',widget=null,sending=false;
async function loadLibrary(){
 try{
   const entries=[];let after=0,question;
   do {
     const res=await fetch('/api/stories?after='+after,{cache:'no-store'});
     if(!res.ok)throw Error();
     const data=await res.json();after=data.after;sitekey=data.sitekey;
     question=data.question||question;
     for(const row of data.rooms)entries.push({...row,city:byCity.get(row.cityId)?.name||'未标注城市'});
   }while(after);
   library=entries;
   indexStories();restore();showToday(question);
   liveStatus.hidden=true;
   $('#world').inert=false;
 }catch{
   liveStatus.textContent='暂时没能读到城市的夜晚，点此重试';
   liveStatus.onclick=loadLibrary;
 }
}
let loadScript;
function challenge(){
 if(window.turnstile)return Promise.resolve();
 if(!loadScript)loadScript=new Promise((resolve,reject)=>{
   const s=document.createElement('script');
   s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
   s.async=true;s.onload=resolve;s.onerror=()=>{loadScript=null;reject(Error())};document.head.append(s);
 });
 return loadScript;
}
function clearCheck(){
 if(widget!==null){window.turnstile.remove(widget);widget=null}
 token='';submitButton.disabled=true;
}
panel.addEventListener('close',clearCheck);
function feedback(text){$('#notice').textContent=text}
async function prepareCheck(){
 clearCheck();
 const preview=draft;
 if(!sitekey){feedback('暂未开放在线投稿。你仍然可以保存明信片。');return}
 $('#receiptBox').hidden=true;
 feedback('匿名投稿经人工审核后公开。请勿留下真实住址或联系方式。');
 try {
  await challenge();
  if(preview!==draft||!panel.open||$('#reader').hidden||current!==-1||sending)return;
  widget=window.turnstile.render(verifyArea,{
    sitekey,theme:'dark',action:'submit_story',size:'flexible',
    callback:value=>{token=value;submitButton.disabled=false},
    'expired-callback':()=>{token='';submitButton.disabled=true},
    'error-callback':()=>{feedback('暂时无法验证，请稍后重试。');token='';submitButton.disabled=true}
  });
 }catch{feedback('验证组件加载失败，请检查网络，重新预览后重试。')}
}
submitButton.onclick=async()=>{
 if(!token||sending||current!==-1||!draft)return;
 sending=true;submitButton.disabled=true;
 const item=draft;
 $('#edit').disabled=$('#dismiss').disabled=true;
 feedback('正在提交…');
 try{
  const res=await fetch('/api/stories',{method:'POST',headers:{'Content-Type':'application/json'},
   signal:AbortSignal.timeout(16000),body:JSON.stringify({...item,token})});
  const body=await res.json();
  if(!res.ok||body.status!=='pending')throw Error(body.error||'未能确认投稿状态');
  clearCheck();submitButton.hidden=true;$('#edit').hidden=true;
  feedback(item.cityId?'已收到。审核通过后，故事将在全国夜景和'+item.city+'公开。':'已收到。审核通过后，故事只在全国夜景公开。');
  saveReceipt(item);
  $('#receiptBox').hidden=false;$('#receiptReady').value=item.receipt;$('#copyReceipt').textContent='复制凭证';
  clearComposeExtras();
  $('#note').value='';$('#time').value='';writingCity=null;updateField();
 }catch(error){
  feedback(error.message||'未能确认投稿状态，草稿仍在。');token='';
  if(widget!==null)window.turnstile.reset(widget);
 }finally{sending=false;$('#edit').disabled=$('#dismiss').disabled=false}
};
panel.addEventListener('cancel',e=>{if(sending)e.preventDefault()});
panel.addEventListener('click',e=>{if(sending&&e.target===panel)e.stopImmediatePropagation()},true);
$('#copyReceipt').onclick=async()=>{
 const input=$('#receiptReady');input.select();
 try{await navigator.clipboard.writeText(input.value);$('#copyReceipt').textContent='已复制'}catch{}
};
$('#checkReceipt').onclick=()=>openAuthor($('#receiptReady').value);
