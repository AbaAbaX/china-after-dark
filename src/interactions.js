// Local keys keep their original names so existing readers retain their history.
function localRead(name,fallback){
 try{return JSON.parse(localStorage.getItem(name))??fallback}catch{return fallback}
}
function localWrite(name,value){
 try{localStorage.setItem(name,JSON.stringify(value));return true}catch{return false}
}
function localList(name){
 const items=localRead(name,[]);
 return Array.isArray(items)?items:[];
}
function makeSecret(){
 const bytes=crypto.getRandomValues(new Uint8Array(32));
 return Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
}
const validSecret=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const reader=localRead('night-reader-v1','');
const readerKey=validSecret(reader)?reader:makeSecret();
localWrite('night-reader-v1',readerKey);
const watches=new Set(localList('night-watches-v1'));
const readEndings=new Set(localList('night-endings-read-v1'));
let saved=localList('night-receipts-v1').filter(row=>validSecret(row?.receipt));
let todayQuestion,composeQuestion,draftVersion,receiptForDraft;
const stateNames={pending:'待审核',approved:'已公开',rejected:'未通过',hidden:'已下架'};

function makeButton(label,action){
 const button=document.createElement('button');
 button.type='button';
 button.textContent=label;
 button.onclick=action;
 return button;
}

function setTopic(item){
 composeQuestion=item;
 $('#topicHeading').hidden=!item;
 $('#composeTopic').textContent=item?.prompt||'';
 $('#writeLabel').textContent=item?'我的回答':'这么晚了，你为什么还没睡？';
 $('#note').placeholder=item?'从一件小事写起……':'刚刚，楼下的猫终于肯让我摸了。';
}
$('#removeTopic').onclick=()=>{setTopic(null);saveTabDraft()};
function setExtra(type,enabled){
 const poll=type==='Poll';
 const fields=$(poll?'#pollFields':'#endingFields');
 fields.hidden=!enabled;
 $('#add'+type).hidden=enabled;
 if(enabled){
  fields.querySelector('input,textarea').focus();
 }else{
  for(const input of fields.querySelectorAll('input,textarea'))input.value='';
 }
 $('#composeError').textContent='';
 const labels=[];
 if(!$('#pollFields').hidden)labels.push('投票');
 if(!$('#endingFields').hidden)labels.push('后续');
 $('#extrasLabel').textContent=labels.length?'已添加'+labels.join('和'):'添加投票或后续';
}
for(const type of ['Poll','Ending']){
 $('#add'+type).onclick=()=>{setExtra(type,true);saveTabDraft()};
 $('#remove'+type).onclick=()=>{setExtra(type,false);saveTabDraft()};
}
function addDraftExtras(){
 const [prompt,a,b]=['#choicePrompt','#choiceA','#choiceB'].map(sel=>$(sel).value.trim());
 const ending=$('#initialEnding').value.trim().replace(/\s+/g,' ');
 $('#composeError').textContent='';
 if(!$('#pollFields').hidden){
  if(!prompt||!a||!b||a===b){
   $('#composeExtras').open=true;
   $('#composeError').textContent='请写一个问题和两个不同的选项，或移除投票。';
   return false;
  }
  draft.poll={prompt,a,b};
 }
 if(!$('#endingFields').hidden){
  if(!ending){
   $('#composeExtras').open=true;
   $('#composeError').textContent='写下后来发生的事，或移除后续。';
   return false;
  }
  draft.ending=ending;
 }
 if(composeQuestion){
  draft.topicDay=composeQuestion.day;
  draft.topicPrompt=composeQuestion.prompt;
 }
 // A retry of the same preview keeps its receipt. Edits create a distinct submission.
 const version=JSON.stringify(draft);
 if(version!==draftVersion)receiptForDraft=makeSecret();
 draftVersion=version;
 draft.receipt=receiptForDraft;
 return true;
}
function clearComposeExtras(){
 setExtra('Poll',false);
 setExtra('Ending',false);
 $('#composeExtras').open=false;
 setTopic(null);
 draftVersion=receiptForDraft=null;
}
function showToday(question){
 todayQuestion=question;
 $('#today').hidden=!question;
 $('#todayPrompt').textContent=question?.prompt||'';
 repaintAuthorButton();
}
function writeToday(){
 if(!todayQuestion)return;
 if($('#note').value.trim()&&composeQuestion?.prompt!==todayQuestion.prompt&&
   !confirm('已有一份未寄出的草稿。要保留正文，用它回答今夜一问吗？'))return;
 setTopic(todayQuestion);
 openWrite();saveTabDraft();
}
function openPublicStory(story,back,label){
 const startCity=activeCity,startBlock=block,startScroll=panel.scrollTop;
 const destination=byCity.get(story.cityId)||null;
 if(destination===activeCity||!activeCity)read(rooms.findIndex(item=>item.id===story.id));
 else navigate(destination,story);
 const button=$('#returnList');
 button.hidden=false;
 button.textContent=label;
 button.onclick=()=>{
  if(startCity!==activeCity){
   history.replaceState(null,'','#city/'+startCity.id);
   loadCity(startCity);
  }
  if(block!==startBlock)showBlock(startBlock);
  back();
  panel.scrollTop=startScroll;
 };
}
function listRow(title,body,action){
 const button=makeButton('',action);
 const meta=document.createElement('small');
 const snippet=document.createElement('span');
 meta.textContent=title;
 snippet.textContent=body;
 button.append(meta,snippet);
 return button;
}
function openQuestion(){
 const list=library.filter(story=>story.topic?.day===todayQuestion.day&&story.topic?.prompt===todayQuestion.prompt);
 if(activeCity)list.sort((a,b)=>Number(b.cityId===activeCity.id)-Number(a.cityId===activeCity.id));
 const box=$('#topicAnswers');
 $('#topicTitle').textContent=todayQuestion.prompt;
 box.replaceChildren();
 for(const item of list){
  box.append(listRow(item.city+' · '+item.time,item.text,()=>openPublicStory(item,openQuestion,'返回回答')));
 }
 if(!list.length)box.textContent='还没有公开回答，等你写下第一句。';
 display('topicView','今夜一问');
}
$('#topicCompose').onclick=writeToday;
$('#today').onclick=openQuestion;

let renderedStory,interactionRevision=0;
function renderInteraction(item,preview){
 renderedStory=preview?null:item;
 const marker=++interactionRevision;
 $('#picture').classList.remove('dawn');
 $('#savedWatch').textContent='';
 $('#interact').hidden=!item.poll&&!item.ending;
 $('#reactionError').textContent=$('#pollResult').textContent=$('#lampCount').textContent='';
 $('#lamp').hidden=preview;
 $('#lamp').disabled=true;
 $('#lamp').setAttribute('aria-pressed','false');
 $('#lamp span').textContent='留盏灯';
 $('#roomTopic').hidden=!item.topic&&!item.topicPrompt;
 $('#roomTopic').textContent=item.topic?.prompt||item.topicPrompt||'';
 $('#endingText').hidden=!preview||!item.ending;
 $('#endingText').textContent=item.ending||'';
 $('#later').hidden=!item.ending||preview;
 $('#later').setAttribute('aria-expanded','false');
 $('#later').textContent='后来呢？';
 $('#watch').hidden=preview;
 updateWatch(item.id);
 $('#roomPoll').hidden=!item.poll;
 $('#roomPoll').open=!!item.poll&&preview;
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
  const data=await nightPost('reactions',{id:item.id,reader:readerKey,action,value,visitor:action==='read'?visibleVisitor():undefined});
  if(marker!==interactionRevision)return;
  $('#lamp').setAttribute('aria-pressed',String(!!data.lit));
  $('#lamp span').textContent=data.lit?'已留灯':'留盏灯';
  $('#lampCount').textContent=data.lamps?String(data.lamps):'';
  $('#lamp').disabled=!!data.lit;
  for(const [i,button] of choices.entries()){
   button.disabled=!!data.vote;
   button.dataset.chosen=String(data.vote===i+1);
  }
  if(data.votes){
   const total=data.votes[0]+data.votes[1];
   const share=total?Math.round(data.votes[0]*100/total):0;
   choices[0].textContent=item.poll.a+' · '+share+'%';
   choices[1].textContent=item.poll.b+' · '+(100-share)+'%';
   $('#pollResult').textContent='共 '+total+' 票';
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
 if(open&&renderedStory){
  readEndings.add(renderedStory.id);
  localWrite('night-endings-read-v1',Array.from(readEndings));
  repaintAuthorButton();
  $('#endingText').scrollIntoView({block:'nearest'});
 }
};
function updateWatch(id){
 $('#watch span').textContent=watches.has(id)?'取消收藏':'收藏';
 $('#watch').setAttribute('aria-pressed',String(watches.has(id)));
}
$('#watch').onclick=()=>{
 if(!renderedStory)return;
 const {id}=renderedStory;
 if(watches.has(id))watches.delete(id);
 else watches.add(id);
 const stored=localWrite('night-watches-v1',Array.from(watches));
 $('#reactionError').textContent=stored?'':'浏览器未允许保存，收藏仅在本次打开时有效。';
 updateWatch(id);
 if(stored){
  toggleMore(false);
  $('#savedWatch').textContent=watches.has(id)?'已收藏，有新后续时「我的夜晚」会亮起。':'已取消收藏。';
 }
 repaintAuthorButton();
};
function unreadEnding(item){
 return watches.has(item.id)&&item.ending&&!readEndings.has(item.id);
}
function repaintAuthorButton(){
 const hasUpdates=library.some(unreadEnding);
 $('#myStory i').hidden=!hasUpdates;
 $('#myStory').setAttribute('aria-label',hasUpdates?'我的夜晚，有新后续':'我的夜晚');
 $('#myWatches').textContent=hasUpdates?'收藏 · 有新后续':'收藏';
}
function saveReceipt(item){
 const label=(item.city||byCity.get(item.cityId)?.name||'未标注城市')+' · '+item.time;
 const entry={receipt:item.receipt,label};
 saved=[entry,...saved.filter(row=>row.receipt!==item.receipt)].slice(0,30);
 return localWrite('night-receipts-v1',saved);
}
function showSaved(favorites){
 $('#myPosts').setAttribute('aria-pressed',String(!favorites));
 $('#myWatches').setAttribute('aria-pressed',String(favorites));
 $('#postsSection').hidden=favorites;
 $('#watchedStories').hidden=!favorites;
 const container=$('#savedReceipts'),waiting=$('#watchedStories');
 container.replaceChildren();
 waiting.replaceChildren();
 const hasPosts=saved.length>0;
 $('#savedNote').hidden=container.hidden=!hasPosts;
 $('#emptyPosts').hidden=hasPosts;
 for(const row of saved){
  const label=typeof row.label==='string'?row.label.replace(/^不显示城市(?=\s*·)/,'未标注城市'):'匿名投稿';
  container.append(makeButton(label,()=>lookup(row.receipt)));
 }
 for(const story of library.filter(item=>watches.has(item.id))){
  const label=unreadEnding(story)?'新后续 · ':'';
  waiting.append(listRow(label+story.city+' · '+story.time,story.text,
   ()=>openPublicStory(story,()=>openAuthor('',true),'返回收藏')));
 }
 if(!waiting.childElementCount)waiting.append('在故事的「•••」里收藏喜欢的窗。',makeButton('回到夜景',()=>panel.close()));
}
let authorReceipt,authorRevision=0;
const endingDrafts=new Map();
const importButton=$('#restorePost'),importInput=$('#receiptInput'),importFeedback=$('#receiptFeedback');
function resetImport(clearInput=true){
 if(clearInput)importInput.value='';
 importInput.removeAttribute('aria-invalid');
 importInput.readOnly=false;
 importFeedback.textContent='';
 importButton.disabled=false;
}
function resetLookup(){
 if(authorReceipt&&!$('#endingForm').hidden)endingDrafts.set(authorReceipt,$('#newEnding').value);
 authorRevision++;
 clearCheck();
 authorReceipt=null;
 $('#newEnding').value='';
 resetImport();
 $('#backupValue').value='';
 $('#authorStory').textContent=$('#authorStatus').textContent='';
 $('#authorStory').hidden=$('#endingForm').hidden=$('#backup').hidden=$('#writeEnding').hidden=true;
 $('#backup').open=$('#importReceipt').open=$('#privacy').open=false;
}
function openAuthor(receipt='',favorites=false){
 resetLookup();
 $('#postDetail').hidden=true;
 $('#shelf').hidden=false;
 showSaved(favorites);
 display('authorView','我的夜晚');
 if(receipt)lookup(receipt);
}
$('#myStory').hidden=$('#composeExtras').hidden=false;
$('#myStory').onclick=()=>openAuthor('',library.some(unreadEnding));
$('#myPosts').onclick=()=>showSaved(false);
$('#myWatches').onclick=()=>{
 if(importButton.disabled){authorRevision++;resetImport(false)}
 showSaved(true);
};
$('#writeFirst').onclick=startStory;
$('#returnPosts').onclick=()=>openAuthor();
function renderAuthor(data){
 const {story,ending,lamps}=data;
 $('#authorStory').hidden=false;
 $('#authorStory').textContent=story.text+(ending?'\n\n后来 · '+stateNames[ending.state]+'\n'+ending.text:'');
 $('#authorStatus').textContent=stateNames[story.state]+' · '+lamps+' 盏灯';
 const canWrite=story.state==='approved'&&!['approved','pending'].includes(ending?.state);
 $('#writeEnding').hidden=!canWrite;
 $('#endingForm').hidden=true;
 $('#backup').hidden=false;
 $('#backupCopy').textContent='复制投稿码';
 $('#backupValue').value=authorReceipt;
}
function showPostDetail(){
 $('#shelf').hidden=true;
 $('#postDetail').hidden=false;
 panel.scrollTop=0;
 $('#returnPosts').focus({preventScroll:true});
}
async function lookup(receipt,fromForm=false){
 if(fromForm){
  if(importButton.disabled)return;
  if(!validSecret(receipt)){
   importInput.setAttribute('aria-invalid','true');
   importFeedback.textContent='请粘贴完整的投稿码。';
   importInput.focus();
   return;
  }
  importInput.removeAttribute('aria-invalid');
  importButton.disabled=importInput.readOnly=true;
  importFeedback.textContent='正在找回投稿…';
 }else{
  resetLookup();
  showPostDetail();
  $('#authorStatus').textContent='正在查询…';
 }
 const revision=++authorRevision;
 const currentLookup=()=>revision===authorRevision&&panel.open&&!$('#authorView').hidden;
 try{
  const data=await nightPost('author',{receipt});
  if(!currentLookup())return;
  authorReceipt=receipt;
  if(!saved.some(row=>row.receipt===receipt))saveReceipt({...data.story,receipt});
  if(fromForm){
   resetImport();
   $('#importReceipt').open=false;
   showPostDetail();
  }
  renderAuthor(data);
 }catch(error){
  if(currentLookup()){
   if(fromForm){
    importFeedback.textContent=error.message;
    importInput.focus();
   }else $('#authorStatus').textContent=error.message;
  }
 }finally{
  if(fromForm&&currentLookup())importButton.disabled=importInput.readOnly=false;
 }
}
$('#receiptForm').onsubmit=event=>{
 event.preventDefault();
 lookup(importInput.value.trim().toLowerCase(),true);
};
importInput.oninput=()=>{
 if(!importButton.disabled)resetImport(false);
};
$('#writeEnding').onclick=()=>{
 $('#newEnding').value=endingDrafts.get(authorReceipt)||'';
 $('#endingForm').hidden=false;
 $('#writeEnding').hidden=true;
 $('#newEnding').focus();
 prepareCheck(true);
};
$('#endingForm').onsubmit=async event=>{
 event.preventDefault();
 if(!token||!authorReceipt||sending)return;
 const revision=authorRevision;
 const receipt=authorReceipt;
 const ending=$('#newEnding').value.trim().replace(/\s+/g,' ');
 if(!ending){$('#endingStatus').textContent='请先写下后续。';return}
 busy(true);
 $('#sendEnding').disabled=true;
 try{
  const data=await nightPost('author',{receipt,ending,token});
  if(revision!==authorRevision)return;
  endingDrafts.delete(receipt);
  $('#newEnding').value='';
  clearCheck();
  renderAuthor(data);
  $('#authorStatus').textContent+=' · 后续已送审';
 }catch(error){
  if(revision===authorRevision){
   clearCheck();
   $('#endingStatus').replaceChildren(error.message+' ',makeButton('重新验证',()=>prepareCheck(true)));
  }
 }finally{busy(false)}
};
