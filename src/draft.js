// A per-tab safety net for an accidental reload. Never send a draft or
// store it in localStorage. The anonymous receipt survives an interrupted
// submission, so retrying the same preview cannot create another story.
const draftStore='night-tab-draft-v1';
const draftFields=['note','time','choicePrompt','choiceA','choiceB','initialEnding'];
let restoringDraft=false;
function updateDraftHint(hasNote,stored){
 $('#write span').textContent=hasNote?'继续写':'写下今夜';
 $('#draftLine').hidden=!hasNote;
 $('#draftNote').textContent=stored?'已暂存在此标签页':'已在本页保留，刷新会丢失';
}
function saveTabDraft(){
 if(restoringDraft)return;
 const text=$('#note').value;
 if(!text.trim()){
  try{sessionStorage.removeItem(draftStore)}catch{}
  updateDraftHint(false,false);
  return;
 }
 const fields=Object.fromEntries(draftFields.map(id=>[id,$('#'+id).value]));
 const snapshot={fields,city:writingCity?.id||null,room:choice,topic:composeQuestion,
  poll:!$('#pollFields').hidden,ending:!$('#endingFields').hidden,version:draftVersion,
  receipt:receiptForDraft,updated:Date.now()};
 let stored=false;
 try{sessionStorage.setItem(draftStore,JSON.stringify(snapshot));stored=true}catch{}
 updateDraftHint(true,stored);
}
function emptyDraft(){
 restoringDraft=true;
 clearComposeExtras();
 $('#note').value='';$('#note').setCustomValidity('');
 $('#charCount').textContent='0 / 200';
 $('#time').value='';writingCity=null;updateField();choose(0);
 restoringDraft=false;
 saveTabDraft();
}
function restoreTabDraft(){
 let copy;
 try{copy=JSON.parse(sessionStorage.getItem(draftStore))}catch{return}
 if(!copy)return;
 if(!Number.isFinite(copy.updated)||Date.now()-copy.updated>=86400000||
   !draftFields.every(id=>typeof copy.fields?.[id]==='string')||
   !Number.isInteger(copy.room)||copy.room<0||copy.room>=styles.length){
  emptyDraft();return;
 }
 restoringDraft=true;
 for(const id of draftFields){
  const field=$('#'+id);
  field.value=copy.fields[id].slice(0,field.maxLength>0?field.maxLength:5);
 }
 choose(copy.room);writingCity=byCity.get(copy.city)||null;updateField();
 if(copy.topic&&typeof copy.topic.prompt==='string'&&typeof copy.topic.day==='string')setTopic(copy.topic);
 if(copy.poll)setExtra('Poll',true);
 if(copy.ending)setExtra('Ending',true);
 if(validSecret(copy.receipt)&&typeof copy.version==='string'){
  receiptForDraft=copy.receipt;draftVersion=copy.version;
 }
 $('#charCount').textContent=$('#note').value.length+' / 200';
 updateDraftHint(true,true);
 restoringDraft=false;
}
$('#discardDraft').onclick=()=>{
 if(!confirm('清除当前标签页里的草稿和附加内容？'))return;
 emptyDraft();openWrite();$('#note').focus();
};
$('#compose').addEventListener('input',saveTabDraft);
$('#compose').addEventListener('change',saveTabDraft);
restoreTabDraft();
