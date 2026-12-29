const shopDialog=$('#shopDialog'),shopStatus=$('#shopStatus'),shopCity=$('#shopCity');
const shopProductButtons=[...shopDialog.querySelectorAll('[data-shop-kind]')];
const shopLabels={collectible:'城市限定数字收藏',premium:'送你一扇窗专属版'};
const orderStateTitles={awaiting:'待付款',paid:'已付款',closed:'订单已关闭'};
const shopCurrency=cents=>'¥'+(cents/100).toFixed(2);
const shopOrderStorage='night-shop-orders-v1';
let shopReceipts=localList(shopOrderStorage).filter(row=>validSecret(row?.code));
let shopProducts={},shopChannels=[],shopSitekey,shopKind,shopDraft,currentShopOrder,currentShopCode='';
let shopCheckVersion=0,shopWidget=null,shopToken='',shopActionBusy=false;
const shopCreate=$('#shopCreate'),shopArtwork=$('#shopArtwork');
const shopGiftScene=$('#shopGiftScene');
for(const city of cities)shopCity.add(new Option(city.name,city.id));
styles.forEach(([label],i)=>shopGiftScene.add(new Option(label,i)));
function selectShopView(view){
 for(const name of ['Catalog','Orders','Order'])$('#shop'+name).hidden=name!==view;
 $('#openShopCatalog').setAttribute('aria-pressed',String(view==='Catalog'));
 $('#openShopOrders').setAttribute('aria-pressed',String(view!=='Catalog'));
 shopDialog.scrollTop=0;
}
function shopSetBusy(busy){
 shopActionBusy=busy;
 $('#shopDismiss').disabled=busy;
 for(const el of shopDialog.querySelectorAll('.shopNav button, form button, #shopRefresh, #shopPayNow'))el.disabled=busy;
 shopCreate.disabled=busy||!shopToken;
}
function clearShopCheck(){
 shopCheckVersion++;
 shopToken='';
 shopCreate.disabled=true;
 if(shopWidget!==null){window.turnstile.remove(shopWidget);shopWidget=null}
}
async function loadShopCatalog(){
 const response=await fetch('/api/shop',{cache:'no-store',signal:AbortSignal.timeout(7000)});
 if(!response.ok)throw Error('暂时无法读取商品。');
 const data=await response.json();
 shopProducts=data.products||{};
 shopChannels=data.channels||[];
 shopSitekey=data.sitekey;
 for(const button of shopProductButtons){
  const cents=shopProducts[button.dataset.shopKind];
  button.hidden=!cents;
  if(cents)button.querySelector('b').textContent=shopCurrency(cents);
 }
 const available=shopProductButtons.some(button=>!button.hidden);
 $('#shopEntry').hidden=!available;
 $('#shopPremiumEntry').hidden=!shopProducts.premium;
 $('#shopOrdersEntry').hidden=!available&&!shopReceipts.length;
 if(shopDialog.open&&!$('#shopCatalog').hidden)shopStatus.textContent=available?'':'小店暂未营业，可从「我的订单」查询过往订单。';
}
loadShopCatalog().catch(()=>{$('#shopOrdersEntry').hidden=!shopReceipts.length});
async function prepareShopCheck(){
 clearShopCheck();
 const marker=shopCheckVersion;
 if(!shopSitekey){shopStatus.textContent='暂时无法验证，请稍后重试。';return}
 function retry(){
  if(shopCheckVersion!==marker)return;
  shopToken='';
  shopCreate.disabled=true;
  shopStatus.replaceChildren('验证暂不可用。',makeButton('重新验证',prepareShopCheck));
 }
 try{
  await challenge();
  if(marker!==shopCheckVersion||!shopDialog.open)return;
  const target=$('#shopCheck');
  shopWidget=window.turnstile.render(target,{
   sitekey:shopSitekey,action:'create_shop_order',theme:'dark',size:target.clientWidth<300?'compact':'flexible',
   callback:token=>{
    if(marker!==shopCheckVersion)return;
    shopToken=token;
    shopCreate.disabled=shopActionBusy;
   },
   'error-callback':retry,'expired-callback':retry
  });
 }catch{retry()}
}
function chooseShopKind(kind){
 if(shopActionBusy||!shopProducts[kind])return;
 shopKind=kind;
 shopDraft=null;
 shopStatus.textContent='';
 for(const button of shopProductButtons)button.setAttribute('aria-pressed',String(button.dataset.shopKind===kind));
 $('#shopCheckout').hidden=false;
 prepareShopCheck();
}
function shopOpenCatalog(city=activeCity?.id||'',kind=null){
 if(shopActionBusy)return;
 if(visitPrimaryShop('open',city,kind))return;
 clearShopCheck();
 shopKind=shopDraft=null;
 shopCity.value=city;
 for(const button of shopProductButtons)button.setAttribute('aria-pressed','false');
 $('#shopCheckout').hidden=true;
 selectShopView('Catalog');
 if(!shopDialog.open)shopDialog.showModal();
 shopStatus.textContent='读取商品中…';
 loadShopCatalog().then(()=>{
  if(kind&&shopDialog.open&&!$('#shopCatalog').hidden)chooseShopKind(kind);
 }).catch(error=>{if(shopDialog.open&&!$('#shopCatalog').hidden)shopStatus.textContent=error.message});
}
function visitPrimaryShop(view,city='',kind=null){
 if(location.origin!==model.siteEntry?.alternateOrigin)return false;
 const url=new URL('/',model.siteEntry.primaryOrigin);
 url.searchParams.set('shop',view);
 if(city)url.searchParams.set('city',city);
 if(kind)url.searchParams.set('product',kind);
 location.assign(url);
 return true;
}
$('#shopEntry').onclick=()=>shopOpenCatalog();
$('#openShopCatalog').onclick=()=>shopOpenCatalog();
$('#shopPremiumEntry').onclick=()=>{
 const city=giftCity.value;
 giftDialog.close();
 shopOpenCatalog(city,'premium');
};
for(const button of shopProductButtons)button.onclick=()=>chooseShopKind(button.dataset.shopKind);
shopCity.onchange=()=>{shopDraft=null};
$('#shopDismiss').onclick=()=>{if(!shopActionBusy)shopDialog.close()};
shopDialog.addEventListener('cancel',event=>{if(shopActionBusy)event.preventDefault()});
shopDialog.addEventListener('close',()=>{
 clearShopCheck();$('#shopCodeValue').value='';$('#shopRecoveryCode').value='';
});
function rememberShopOrder(code,order){
 shopReceipts=[{code,number:order.number,kind:order.kind,cityId:order.cityId},...shopReceipts.filter(row=>row.code!==code)].slice(0,30);
 $('#shopOrdersEntry').hidden=false;
 return localWrite(shopOrderStorage,shopReceipts);
}
function showShopHistory(){
 if(visitPrimaryShop('orders'))return;
 if(shopActionBusy)return;
 clearShopCheck();
 selectShopView('Orders');
 const history=$('#shopHistory');
 history.replaceChildren();
 for(const entry of shopReceipts){
  const label=shopLabels[entry.kind]||'订单';
  const city=byCity.get(entry.cityId)?.name||'';
  history.append(makeButton([label,city,entry.number?'#'+entry.number:'查询状态'].filter(Boolean).join(' · '),()=>findShopOrder(entry.code)));
 }
 if(!shopReceipts.length)history.textContent='这台设备还没有保存过订单。';
 shopStatus.textContent='';
 if(!shopDialog.open)shopDialog.showModal();
}
$('#openShopOrders').onclick=showShopHistory;
$('#shopOrdersEntry').onclick=()=>{panel.close();showShopHistory()};
async function findShopOrder(code){
 if(shopActionBusy)return;
 if(!validSecret(code)){shopStatus.textContent='请输入完整的订单找回码。';return}
 shopSetBusy(true);
 shopStatus.textContent='查询中…';
 try{
  const {order}=await nightPost('shop',{action:'lookup',code});
  showShopOrder(order,code);
  $('#shopRecoveryCode').value='';
 }catch(error){shopStatus.textContent=error.message}
 finally{shopSetBusy(false)}
}
$('#shopRecover').onsubmit=event=>{
 event.preventDefault();
 findShopOrder($('#shopRecoveryCode').value.trim().toLowerCase());
};
$('#shopCheckout').onsubmit=async event=>{
 event.preventDefault();
 if(shopActionBusy||!shopToken)return;
 if(!shopCity.value){shopStatus.textContent='请先选择城市。';shopCity.focus();return}
 const cents=shopProducts[shopKind];
 if(!cents)return;
 const draft=shopDraft??={code:makeSecret(),kind:shopKind,cityId:shopCity.value,cents};
 if(draft.cents!==cents){shopDraft=null;shopStatus.textContent='价格已更新，请再次确认商品。';return}
 // Keep the recovery code even if the server creates the order and the response gets interrupted.
 rememberShopOrder(draft.code,draft);
 shopSetBusy(true);
 shopStatus.textContent='正在创建订单…';
 try{
  const {order}=await nightPost('shop',{...draft,action:'create',token:shopToken});
  clearShopCheck();
  showShopOrder(order,draft.code);
  $('#shopCode').open=true;
 }catch(error){
  await loadShopCatalog().catch(()=>{});
  shopStatus.textContent=error.message+' 如果连接中断，可到「我的订单」查询。';
  if(shopProducts[shopKind])prepareShopCheck();
 }finally{shopSetBusy(false)}
};
function showShopOrder(order,code){
 currentShopOrder=order;
 currentShopCode=code;
 const city=byCity.get(order.cityId);
 const paid=order.state==='paid';
 const needPayment=order.state==='awaiting';
 const savedOrder=rememberShopOrder(code,order);
 selectShopView('Order');
 shopStatus.textContent=savedOrder?'':'浏览器无法保存订单，请先复制找回码。';
 $('#shopOrderTitle').textContent=shopLabels[order.kind]+' · '+city.name+' · '+shopCurrency(order.cents);
 const detail={awaiting:'支付完成后返回查看商品。如果状态还未更新，可刷新。',paid:'商品已发放。',closed:'如需协助，请联系售后。'};
 $('#shopOrderStateText').textContent=orderStateTitles[order.state]+' · '+detail[order.state];
 $('#shopCodeValue').value=code;
 $('#shopCode').open=!savedOrder;
 $('#shopPay').hidden=!needPayment;
 $('#shopDesktopHint').hidden=shopChannels.includes('wap')||!matchMedia('(pointer: coarse)').matches;
 $('#shopRefresh').hidden=!needPayment;
 $('#shopCollectibleDelivery').hidden=!(paid&&order.kind==='collectible');
 $('#shopGiftDelivery').hidden=!(paid&&order.kind==='premium');
 $('#shopHelpText').textContent=order.help?'售后联系 '+order.help+' · 订单 #'+order.number:'订单 #'+order.number;
 if(paid&&order.kind==='collectible')paintShopCollectible(order,city);
 if(paid&&order.kind==='premium'){
  $('#shopGiftForm').hidden=!!order.giftIssued;
  $('#shopGiftForm').reset();
  $('#shopShowGift').hidden=!order.giftId;
  if(!order.giftIssued)paintRoom($('#shopGiftPreview'),0,1);
  if(order.giftIssued&&!order.giftId)$('#shopOrderStateText').textContent='这扇专属窗已经熄灯。';
 }
}
$('#shopPayNow').onclick=async()=>{
 if(shopActionBusy)return;
 shopSetBusy(true);
 shopStatus.textContent='正在打开支付宝…';
 try{
  const channel=matchMedia('(pointer: coarse)').matches?'wap':'desktop';
  const {checkout}=await nightPost('shop',{action:'checkout',code:currentShopCode,channel});
  const url=new URL(checkout);
  if(url.origin!=='https://openapi.alipay.com'||url.pathname!=='/gateway.do')throw Error('支付地址无效。');
  if(!localWrite('night-shop-payment-return',currentShopCode)&&!window.confirm('本机无法保存找回码。请确认已另行保存，然后继续付款。')){
   shopStatus.textContent='请保存订单找回码。';
   return;
  }
  location.assign(url.href);
 }catch(error){shopStatus.textContent=error.message}
 finally{shopSetBusy(false)}
};
$('#copyShopCode').onclick=async()=>{
 try{await navigator.clipboard.writeText(currentShopCode);shopStatus.textContent='已复制订单找回码。'}
 catch{$('#shopCodeValue').select();shopStatus.textContent='请手动复制订单找回码。'}
};
$('#shopRefresh').onclick=()=>findShopOrder(currentShopCode);
async function changeShopOrder(action,values){
 if(shopActionBusy)return;
 shopSetBusy(true);
 shopStatus.textContent='处理中…';
 try{
  const {order}=await nightPost('shop',{action,code:currentShopCode,...values});
  showShopOrder(order,currentShopCode);
 }catch(error){shopStatus.textContent=error.message}
 finally{shopSetBusy(false)}
}
shopGiftScene.onchange=()=>paintRoom($('#shopGiftPreview'),Number(shopGiftScene.value),1);
$('#shopGiftForm').onsubmit=event=>{
 event.preventDefault();
 changeShopOrder('issue',{text:$('#shopGiftText').value.trim(),scene:Number(shopGiftScene.value)});
};
$('#shopShowGift').onclick=()=>{
 if(shopActionBusy||!currentShopOrder?.giftId)return;
 const {giftId,scene,cityId,expires}=currentShopOrder;
 const item={id:giftId,owner:currentShopCode,scene,cityId,expires,premium:true};
 gifts=[item,...gifts.filter(row=>row.id!==item.id)].slice(0,60);
 localWrite(giftOwners,gifts);
 shopDialog.close();
 showDelivery(item);
};
function paintShopCollectible(order,city){
 const {g,r,grad}=brush(shopArtwork);
 grad(0,0,1080,810,['#251d40','#0d1431']);
 r(28,28,1024,754,'#ad854a');r(30,30,1020,750,'#151a34');
 const art=destinationCard(city);
 g.drawImage(art,60,98,960,550);
 g.textAlign='left';g.fillStyle='#ffe5ae';g.font='600 39px "Songti SC","SimSun",serif';
 g.fillText(city.name+' · 城市限定数字收藏',60,76);
 g.fillText('不眠之夜',60,721);
 g.textAlign='right';g.font='24px sans-serif';g.fillText('收藏编号 '+String(order.number).padStart(6,'0'),1020,720);
}
$('#shopDownload').onclick=()=>{
 const city=byCity.get(currentShopOrder.cityId);
 shopArtwork.toBlob(blob=>{if(blob)download(blob,'不眠之夜-'+city.name+'-数字收藏.png')});
};
const shopReturn=new URL(location.href);
const shopView=shopReturn.searchParams.get('shop');
if(shopView==='return'){
 history.replaceState(null,'',shopReturn.pathname+shopReturn.hash);
 const resume=localRead('night-shop-payment-return','');
 localWrite('night-shop-payment-return','');
 if(!giftDialog.open){
  showShopHistory();
  if(validSecret(resume))findShopOrder(resume);
  else shopStatus.textContent='请输入购买时保存的订单找回码。';
 }
}else if(['open','orders'].includes(shopView)&&!giftDialog.open){
 const city=shopReturn.searchParams.get('city');
 const kind=shopReturn.searchParams.get('product');
 for(const name of ['shop','city','product'])shopReturn.searchParams.delete(name);
 history.replaceState(null,'',shopReturn.pathname+shopReturn.search+shopReturn.hash);
 if(shopView==='orders')showShopHistory();
 else shopOpenCatalog(byCity.has(city)?city:'',Object.hasOwn(shopLabels,kind)?kind:null);
}
