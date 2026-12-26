// Anonymous identifiers are kept on this device and never placed in URLs.
const localRead=(name,fallback)=>{
 try{return JSON.parse(localStorage.getItem(name))??fallback}catch{return fallback}
};
const localWrite=(name,value)=>{
 try{localStorage.setItem(name,JSON.stringify(value))}catch{}
};
const makeSecret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
const validSecret=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const reader=localRead('night-reader-v1','');
const readerKey=validSecret(reader)?reader:makeSecret();
localWrite('night-reader-v1',readerKey);
const watches=new Set(localRead('night-watches-v1',[]));
let saved=localRead('night-receipts-v1',[]).filter(x=>validSecret(x.receipt));
let todayQuestion,composeQuestion,receiptForDraft,authorReceipt;
const stateNames={pending:'待审核',approved:'已公开',rejected:'未通过',hidden:'已下架'};

async function nightPost(path,body){
 const res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify(body),signal:AbortSignal.timeout(16000)});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||'服务暂不可用');
 return data;
}
function setTopic(item){
 composeQuestion=item;
 $('#composeTopic').hidden=$('#removeTopic').hidden=!item;
 $('#composeTopic').textContent=item?'今夜的问题 · '+item.prompt:'';
}
$('#removeTopic').onclick=()=>setTopic(null);
function addDraftExtras(){
 const [prompt,a,b]=['#choicePrompt','#choiceA','#choiceB'].map(sel=>$(sel).value.trim());
 const ending=$('#initialEnding').value.trim().replace(/\s+/g,' ');
 $('#composeError').textContent='';
 if((prompt||a||b)&&(!prompt||!a||!b||a===b)){
  $('#pollFields').open=true;
  $('#composeError').textContent='请写一个问题和两个不同的选项。';
  return false;
 }
 if(prompt)draft.poll={prompt,a,b};
 if(ending)draft.ending=ending;
 if(composeQuestion){
  draft.topicDay=composeQuestion.day;
  draft.topicPrompt=composeQuestion.prompt;
 }
 receiptForDraft ||= makeSecret();
 draft.receipt=receiptForDraft;
 return true;
}
function clearComposeExtras(){
 for(const sel of ['#choicePrompt','#choiceA','#choiceB','#initialEnding'])$(sel).value='';
 $('#pollFields').open=$('#endingFields').open=false;
 setTopic(null);
 receiptForDraft=null;
}
function showToday(question){
 todayQuestion=question;
 $('#today').hidden=!question;
 $('#todayPrompt').textContent=question?.prompt||'';
 const n=question?topicStories().length:0;
 $('#browseToday').textContent=n?'看 '+n+' 份回答':'看看各城的回答';
 repaintAuthorButton();
}
function topicStories(){
 return library.filter(story=>story.topic?.day===todayQuestion?.day && story.topic?.prompt===todayQuestion?.prompt && story.topic)
  .sort((a,b)=>Number(b.cityId===activeCity?.id)-Number(a.cityId===activeCity?.id));
}
function writeToday(){
 if(!todayQuestion)return;
 setTopic(todayQuestion);
 openWrite();
}
function openPublicStory(story){
 navigate(byCity.get(story.cityId)||null,story);
}
function makeButton(label,action){
 const button=document.createElement('button');
 button.type='button';button.textContent=label;button.onclick=action;
 return button;
}
$('#answerToday').onclick=$('#topicCompose').onclick=writeToday;
$('#browseToday').onclick=()=>{
 const list=topicStories(),box=$('#topicAnswers');
 $('#topicTitle').textContent=todayQuestion.prompt;
 box.replaceChildren();
 for(const item of list)box.append(makeButton(item.city+' · '+item.time+'  '+item.text.slice(0,35),()=>openPublicStory(item)));
 if(!list.length)box.textContent='今晚还没有公开回答。';
 display('topicView','今夜，同一个问题');
};

let renderedStory,interactionRevision=0;
function renderInteraction(item,preview){
 const show=preview?(item.poll||item.ending):!!item;
 renderedStory=preview?null:item;
 const marker=++interactionRevision;
 $('#picture').classList.remove('dawn');
 $('#interact').hidden=!show;
 $('#reactionError').textContent=$('#pollResult').textContent=$('#lampCount').textContent='';
 $('#lamp').hidden=preview;
 $('#lamp').disabled=true;
 $('#lamp').setAttribute('aria-pressed','false');
 $('#lamp').textContent='我也醒着';
 $('#roomTopic').hidden=!item.topic&&!item.topicPrompt;
 $('#roomTopic').textContent=item.topic?.prompt||item.topicPrompt||'';
 $('#endingText').hidden=true;
 $('#endingText').textContent=item.ending||'';
 $('#later').hidden=!item.ending;
 $('#later').setAttribute('aria-expanded','false');
 $('#later').textContent='后来呢？';
 $('#watch').hidden=preview||!!item.ending;
 $('#watch').textContent=watches.has(item.id)?'取消等待':'等一个后来';
 $('#watch').setAttribute('aria-pressed',String(watches.has(item.id)));
 $('#roomPoll').hidden=!item.poll;
 $('#pollChoices').replaceChildren();
 if(item.poll){
  $('#pollPrompt').textContent=item.poll.prompt;
  for(const [i,label] of [item.poll.a,item.poll.b].entries()){
   const button=makeButton(label,()=>react('vote',i+1,marker));
   button.disabled=true;
   $('#pollChoices').append(button);
  }
 }
 if(!preview)react('read',null,marker);
}
async function react(action,value,marker=interactionRevision){
 const item=renderedStory;
 if(!item)return;
 const choices=Array.from($('#pollChoices').children);
 $('#reactionError').textContent='';
 $('#lamp').disabled=true;
 for(const button of choices)button.disabled=true;
 try{
  const data=await nightPost('reactions',{id:item.id,reader:readerKey,action,value});
  if(marker!==interactionRevision)return;
  $('#lamp').setAttribute('aria-pressed',String(!!data.lit));
  $('#lamp').textContent=data.lit?'已留灯':'我也醒着';
  $('#lampCount').textContent=data.lamps?data.lamps+' 位读者留了灯':'';
  $('#lamp').disabled=!!data.lit;
  for(const [i,button] of choices.entries()){
   button.disabled=!!data.vote;
   button.dataset.chosen=String(data.vote===i+1);
  }
  if(data.votes){
   const total=data.votes[0]+data.votes[1];
   const share=total?Math.round(data.votes[0]*100/total):0;
   $('#pollResult').textContent=item.poll.a+' '+share+'% · '+item.poll.b+' '+(100-share)+'% · '+total+' 票';
  }
 }catch(error){
  if(marker!==interactionRevision)return;
  $('#reactionError').textContent=error.message;
  $('#lamp').disabled=$('#lamp').getAttribute('aria-pressed')==='true';
  for(const button of choices)button.disabled=choices.some(el=>el.dataset.chosen==='true');
 }
}
$('#lamp').onclick=()=>react('lamp');
$('#later').onclick=()=>{
 const open=$('#endingText').hidden;
 $('#endingText').hidden=!open;
 $('#picture').classList.toggle('dawn',open);
 $('#later').setAttribute('aria-expanded',String(open));
 $('#later').textContent=open?'收起后来':'后来呢？';
};
$('#watch').onclick=()=>{
 if(!renderedStory)return;
 const {id}=renderedStory;
 if(watches.has(id))watches.delete(id);
 else watches.add(id);
 localWrite('night-watches-v1',Array.from(watches));
 $('#watch').textContent=watches.has(id)?'取消等待':'等一个后来';
 $('#watch').setAttribute('aria-pressed',String(watches.has(id)));
 repaintAuthorButton();
};
function repaintAuthorButton(){
 const count=library.filter(item=>watches.has(item.id)&&item.ending).length;
 $('#myStory').textContent=count?'查投稿 · '+count+' 篇有后续':'查投稿';
}
function saveReceipt(item){
 saved=[{receipt:item.receipt,label:item.city+' · '+item.time},...saved.filter(row=>row.receipt!==item.receipt)].slice(0,30);
 localWrite('night-receipts-v1',saved);
}
function showSaved(){
 const container=$('#savedReceipts'),waiting=$('#watchedStories');
 container.replaceChildren();
 waiting.replaceChildren();
 for(const row of saved)container.append(makeButton(row.label,()=>{
  $('#receiptInput').value=row.receipt;lookup(row.receipt);
 }));
 for(const story of library.filter(item=>watches.has(item.id))){
  waiting.append(makeButton((story.ending?'已有后续 · ':'等待后来 · ')+story.city+' '+story.time,()=>openPublicStory(story)));
 }
}
function openAuthor(receipt=''){
 clearCheck();clearEndingCheck();authorReceipt=null;
 $('#receiptInput').value=receipt;
 $('#authorStatus').textContent='输入投稿时收到的凭证，查看审核状态和留灯。';
 $('#authorStory').hidden=$('#endingForm').hidden=true;
 showSaved();
 display('authorView','查投稿');
 if(receipt)lookup(receipt);
}
$('#myStory').hidden=$('#composeExtras').hidden=false;
$('#myStory').onclick=()=>openAuthor();
let authorRevision=0,endingWidget=null,endingToken='',endingRequest=0;
function clearEndingCheck(){
 endingRequest++;
 if(endingWidget!==null){window.turnstile.remove(endingWidget);endingWidget=null}
 endingToken='';$('#sendEnding').disabled=true;
}
async function endingCheck(){
 clearEndingCheck();
 const marker=endingRequest;
 try{
  if(!sitekey)throw Error('暂未开放补写');
  await challenge();
  if(marker!==endingRequest||!panel.open||$('#authorView').hidden||$('#endingForm').hidden)return;
  endingWidget=window.turnstile.render($('#endingCheck'),{sitekey,theme:'dark',action:'submit_story',size:'flexible',
   callback:value=>{if(marker===endingRequest){endingToken=value;$('#sendEnding').disabled=false}},
   'expired-callback':()=>{endingToken='';$('#sendEnding').disabled=true},
   'error-callback':()=>{endingToken='';$('#sendEnding').disabled=true;$('#authorStatus').textContent='人机验证暂不可用，请重新查询后再试。'}
  });
 }catch(error){if(marker===endingRequest)$('#authorStatus').textContent=error.message||'验证加载失败，请重新查询。'}
}
function renderAuthor(data){
 const {story,ending,lamps}=data;
 $('#authorStory').hidden=false;
 $('#authorStory').textContent=story.text+(ending?'\n\n后来 · '+stateNames[ending.state]+'\n'+ending.text:'');
 $('#authorStatus').textContent=stateNames[story.state]+' · '+lamps+' 位读者留灯';
 const canWrite=story.state==='approved'&&!['approved','pending'].includes(ending?.state);
 $('#endingForm').hidden=!canWrite;
 if(canWrite)endingCheck();
}
async function lookup(receipt){
 const marker=++authorRevision;
 authorReceipt=null;clearEndingCheck();
 $('#authorStory').hidden=$('#endingForm').hidden=true;
 $('#authorStatus').textContent='正在查询…';
 try{
  const data=await nightPost('author',{receipt});
  if(marker!==authorRevision||!panel.open||$('#authorView').hidden)return;
  authorReceipt=receipt;renderAuthor(data);
 }catch(error){if(marker===authorRevision)$('#authorStatus').textContent=error.message}
}
$('#receiptForm').onsubmit=e=>{e.preventDefault();lookup($('#receiptInput').value.trim())};
$('#endingForm').onsubmit=async e=>{
 e.preventDefault();
 if(!endingToken||!authorReceipt||sending)return;
 const marker=authorRevision;
 sending=true;$('#sendEnding').disabled=true;$('#dismiss').disabled=true;
 try{
  const data=await nightPost('author',{receipt:authorReceipt,
   ending:$('#newEnding').value.trim().replace(/\s+/g,' '),token:endingToken});
  if(marker!==authorRevision)return;
  $('#newEnding').value='';clearEndingCheck();renderAuthor(data);
  $('#authorStatus').textContent+=' · 后续已送审';
 }catch(error){
  if(marker===authorRevision){$('#authorStatus').textContent=error.message;endingCheck()}
 }finally{sending=false;$('#dismiss').disabled=false}
};
panel.addEventListener('close',()=>{
 if(!panel.open){clearEndingCheck();authorRevision++;interactionRevision++}
});
