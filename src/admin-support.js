const supportFile=$('#supportFile'),supportPreview=$('#supportPreview'),supportState=$('#supportState');
const supportSave=$('#supportSave'),supportRemove=$('#supportRemove');
let supportImage='',supportEnabled=false,supportBusy=false,supportSelection=0;

function resetSupport(){
 supportSelection++;
 supportImage='';
 supportEnabled=supportBusy=false;
 supportFile.value='';
 supportFile.disabled=supportSave.disabled=supportRemove.disabled=supportPreview.hidden=true;
 supportPreview.removeAttribute('src');
 supportState.textContent='';
}
function displaySupport(enabled){
 supportEnabled=enabled;
 supportPreview.hidden=!enabled;
 if(enabled)supportPreview.src='/api/support?qr&v='+Date.now();
 else supportPreview.removeAttribute('src');
 supportState.textContent=enabled?'赞赏入口已开启。':'赞赏入口已关闭。';
}
function updateSupportControls(){
 supportFile.disabled=supportBusy;
 supportSave.disabled=supportBusy||!supportImage;
 supportRemove.disabled=supportBusy||!supportEnabled;
}
async function loadSupport(){
 resetSupport();
 const marker=++revision;
 supportState.textContent='正在读取赞赏设置…';
 try{
  const info=await request('?support');
  if(marker!==revision||section!=='support')return;
  displaySupport(info.enabled);
  updateSupportControls();
 }catch(error){
  if(marker===revision&&section==='support')supportState.textContent=error.message;
 }
}
supportFile.onchange=async()=>{
 const selected=++supportSelection,marker=revision;
 supportImage='';
 supportSave.disabled=true;
 const file=supportFile.files[0];
 if(!file){displaySupport(supportEnabled);return}
 const url=URL.createObjectURL(file);
 try{
  if(file.size>5*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))
   throw Error('请选择 5 MB 以内的 PNG、JPEG 或 WebP 图片。');
  const image=new Image();
  image.src=url;
  await image.decode();
  if(marker!==revision||selected!==supportSelection||section!=='support')return;
  const scale=Math.min(1,768/Math.max(image.width,image.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.width*scale));
  canvas.height=Math.max(1,Math.round(image.height*scale));
  const context=canvas.getContext('2d');
  context.fillStyle='white';
  context.fillRect(0,0,canvas.width,canvas.height);
  context.imageSmoothingEnabled=false;
  context.drawImage(image,0,0,canvas.width,canvas.height);
  const src=canvas.toDataURL('image/png'),png=src.slice('data:image/png;base64,'.length);
  if(png.length>350000)throw Error('请裁剪到二维码区域后再上传。');
  supportImage=png;
  supportPreview.src=src;
  supportPreview.hidden=false;
  supportState.textContent='待保存。请先核对并试扫二维码。';
  updateSupportControls();
 }catch(error){
  if(marker===revision&&selected===supportSelection&&section==='support'){
   displaySupport(supportEnabled);
   supportState.textContent=error.message||'无法读取图片。';
  }
 }finally{URL.revokeObjectURL(url)}
};
async function saveSupport(png){
 if(supportBusy)return;
 const marker=revision;
 supportBusy=true;
 updateSupportControls();
 supportState.textContent='正在保存…';
 try{
  const info=await request('?support',{action:'support',png});
  if(marker!==revision||section!=='support')return;
  supportImage='';
  supportFile.value='';
  displaySupport(info.enabled);
 }catch(error){
  if(marker===revision&&section==='support')supportState.textContent=error.message;
 }finally{
  if(marker===revision&&section==='support'){
   supportBusy=false;
   updateSupportControls();
  }
 }
}
$('#supportForm').onsubmit=event=>{
 event.preventDefault();
 if(supportImage)saveSupport(supportImage);
};
supportRemove.onclick=()=>{
 if(supportEnabled&&window.confirm('移除后，公开页面将隐藏赞赏入口。'))saveSupport(null);
};
