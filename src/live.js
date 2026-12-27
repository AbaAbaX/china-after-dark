// The online build loads only moderated stories from the configured site.
const liveStatus=$('#liveStatus');
const submitButton=$('#submitOnline');
let sitekey,sending=false,loadedAt=0,fetchingLibrary=false,refreshLater=false;
function refreshIfStale(){
 if(!loadedAt||fetchingLibrary||document.hidden)return;
 if(Date.now()-loadedAt<180000&&(!todayQuestion||beijingDay()===todayQuestion.day))return;
 if(panel.open||atlas.open){refreshLater=true;return}
 refreshLater=false;
 loadLibrary(true);
}
for(const dlg of [panel,atlas])dlg.addEventListener('close',()=>{if(refreshLater)refreshIfStale()});

async function loadLibrary(silent=false){
 if(fetchingLibrary)return;
 fetchingLibrary=true;
 try{
  const entries=[];
  let after=0,question,nextKey;
  do{
   const response=await fetch('/api/stories?after='+after,{cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error();
   const data=await response.json();
   after=data.after;
   nextKey=data.sitekey;
   question=data.question||question;
   for(const row of data.rooms)entries.push({...row,city:byCity.get(row.cityId)?.name||'未标注城市'});
  }while(after);
  if(silent&&(panel.open||atlas.open)){refreshLater=true;return}
  const previousBlock=block;
  sitekey=nextKey;
  library=entries;
  indexStories();
  restore();
  if(silent&&previousBlock&&previousBlock<blocks)showBlock(previousBlock);
  showToday(question);
  liveStatus.hidden=true;
  $('#nightWrite').hidden=false;
  $('#world').inert=false;
  loadedAt=Date.now();
  measure('visit');
 }catch{
  if(!silent){
   liveStatus.textContent='暂时没能读到城市的夜晚，点此重试';
   liveStatus.onclick=()=>loadLibrary();
  }
 }finally{fetchingLibrary=false}
}

async function nightPost(path,body){
 let response;
 try{
  response=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(body),signal:AbortSignal.timeout(16000)});
 }catch{throw Error('连接中断，请检查网络后重试。')}
 const data=await response.json().catch(()=>null);
 if(!data || !response.ok)throw Error(data?.error||'服务暂不可用，请重试。');
 return data;
}

let loadingScript;
function challenge(){
 if(window.turnstile)return Promise.resolve();
 if(!loadingScript)loadingScript=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.async=true;
  script.onload=resolve;
  script.onerror=()=>{loadingScript=null;script.remove();reject(Error())};
  document.head.append(script);
 });
 return loadingScript;
}

// Only one submission form is visible. Ignore callbacks from a previous preview.
let verification=0,widget=null,token='';
function clearCheck(){
 verification++;
 token='';
 $('#sendEnding').disabled=submitButton.disabled=true;
 if(widget!==null){window.turnstile.remove(widget);widget=null}
}
async function prepareCheck(ending=false){
 clearCheck();
 const revision=verification;
 const button=ending?$('#sendEnding'):submitButton;
 const status=ending?$('#endingStatus'):$('#notice');
 const target=ending?$('#endingCheck'):$('#check');
 function retry(){
  if(revision!==verification)return;
  token='';button.disabled=true;
  status.replaceChildren('验证暂不可用。',makeButton('重新验证',()=>prepareCheck(ending)));
 }
 if(!sitekey){status.textContent='暂未开放在线投稿。';return}
 status.textContent=ending?'后续将单独审核。':'匿名投稿经审核后公开。';
 try{
  await challenge();
  if(revision!==verification||!panel.open||sending)return;
  widget=window.turnstile.render(target,{
   sitekey,theme:'dark',action:'submit_story',size:target.clientWidth<300?'compact':'flexible',
   callback:value=>{
    if(revision!==verification||sending)return;
    token=value;button.disabled=false;
   },
   'expired-callback':retry,'error-callback':retry
  });
 }catch{retry()}
}
function busy(value){
 sending=value;
 for(const id of ['dismiss','edit','returnPosts'])$('#'+id).disabled=value;
 $('#newEnding').readOnly=value;
}
panel.addEventListener('cancel',event=>{if(sending)event.preventDefault()});
panel.addEventListener('click',event=>{if(sending&&event.target===panel)event.stopImmediatePropagation()},true);
panel.addEventListener('close',()=>{
 if(!panel.open){
  clearCheck();
  authorRevision++;
  interactionRevision++;
 }
});

submitButton.onclick=async()=>{
 if(!token||sending||current!==-1||!draft)return;
 const item=draft;
 busy(true);
 submitButton.disabled=true;
 $('#notice').textContent='正在提交…';
 try{
  const result=await nightPost('stories',{...item,token,visitor:visibleVisitor()});
  if(result.status!=='pending')throw Error('未能确认投稿状态');
  clearCheck();
  const persisted=saveReceipt(item);
  $('#delivery').textContent=item.cityId?'审核通过后，这扇窗会在全国夜景和'+item.city+'亮起。':'审核通过后，这扇窗会在全国夜景亮起。';
  $('#savedHint').textContent=persisted?'这篇投稿已存到「我的夜晚」。建议复制投稿码，换设备也能找回。':'这个浏览器无法保存投稿，请复制下方的投稿码。';
  $('#receiptBox').open=!persisted;
  $('#receiptReady').value=item.receipt;
  $('#copyReceipt').textContent='复制投稿码';
  emptyDraft();
  $('#backHome').textContent=rooms.some(row=>!seen.has(row.id))?'继续敲窗':'回到夜景';
  display('successView','今夜已寄出');
 }catch(error){
  clearCheck();
  $('#notice').replaceChildren(error.message+' ',makeButton('重新验证',()=>prepareCheck()));
 }finally{busy(false)}
};
$('#backHome').onclick=()=>rooms.some(row=>!seen.has(row.id))?randomRoom():panel.close();
$('#checkReceipt').onclick=()=>openAuthor($('#receiptReady').value);
function bindCopy(button,input){
 button.onclick=async()=>{
  input.select();
  try{await navigator.clipboard.writeText(input.value);button.textContent='已复制'}
  catch{button.textContent='已选中，请手动复制'}
 };
}
bindCopy($('#copyReceipt'),$('#receiptReady'));
bindCopy($('#backupCopy'),$('#backupValue'));

$('#nightWrite').onclick=startStory;
$('#nightGuide nav').addEventListener('click',event=>{
 const link=event.target.closest('a');
 if(!link||!loadedAt||event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 navigate(byCity.get(link.pathname.split('/')[2])||null);
 window.scrollTo(0,0);
 $('#random').focus({preventScroll:true});
});
