const shopSetup=$('#shopSetup'),shopFormStatus=$('#shopSetupStatus'),shopSave=shopSetup.querySelector('button');
const shopList=$('#shopOrderList'),shopListStatus=$('#shopOrderStatus'),shopState=$('#shopOrderState');
const shopNext=$('#shopOrderNext'),shopReady=$('#shopPayReady');
const commerceKinds={collectible:'城市限定数字收藏',premium:'送你一扇窗专属版'};
const commerceChannels={wap:'手机网站支付',desktop:'电脑网站支付'};
const shopMoney=cents=>(cents/100).toFixed(2);
let shopLoadVersion=0,shopListVersion=0,shopPage=0,shopSettingsLoaded=false;
const shopOperation=()=>section==='shop'&&!$('#tools').hidden;

function parseShopMoney(value){
 const text=value.trim();
 if(!text)return null;
 if(!/^\d{1,4}(\.\d{1,2})?$/.test(text))throw Error('请输入 0.01 至 9999.99 元，最多两位小数。');
 const [whole,fraction='']=text.split('.');
 const cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(cents<1)throw Error('价格至少为 0.01 元。');
 return cents;
}
function resetShop(){
 shopLoadVersion++;
 shopListVersion++;
 shopPage=0;
 shopSettingsLoaded=false;
 shopSetup.reset();
 shopReady.textContent=shopFormStatus.textContent=shopListStatus.textContent='';
 shopList.replaceChildren();
 shopSave.disabled=shopNext.hidden=true;
}
function fillShopSettings(settings){
 $('#priceCollectible').value=settings.collectible?shopMoney(settings.collectible):'';
 $('#pricePremium').value=settings.premium?shopMoney(settings.premium):'';
 $('#shopHelp').value=settings.help;
 $('#shopOpen').checked=!!settings.open;
 shopFormStatus.textContent=settings.open?'已开放下单。':'下单入口尚未开启。';
}
async function loadShop(){
 resetShop();
 const marker=shopLoadVersion,requestId=++shopListVersion,tab=shopState.value;
 shopFormStatus.textContent=shopListStatus.textContent='读取中…';
 try{
  const data=await request('?shop&orders='+tab);
  if(marker!==shopLoadVersion||!shopOperation())return;
  fillShopSettings(data.settings);
  const ready=data.verified&&data.turnstile;
  $('#shopOpen').disabled=!ready;
  shopReady.textContent=ready?'支付宝已配置 · '+data.channels.map(value=>commerceChannels[value]).join('、'):
   '开售需要在 Cloudflare 配置支付宝应用和人机验证。价格可先保存。';
  shopSettingsLoaded=true;
  shopSave.disabled=false;
  if(requestId===shopListVersion)paintShopOrders(data,false);
 }catch(error){
  if(marker===shopLoadVersion&&shopOperation())shopFormStatus.textContent=shopListStatus.textContent=error.message;
 }
}
shopSetup.onsubmit=async event=>{
 event.preventDefault();
 if(!shopSettingsLoaded||shopSave.disabled)return;
 const marker=shopLoadVersion;
 shopSave.disabled=true;
 try{
  const body={action:'settings',collectible:parseShopMoney($('#priceCollectible').value),
   premium:parseShopMoney($('#pricePremium').value),help:$('#shopHelp').value.trim(),
   open:!$('#shopOpen').disabled&&$('#shopOpen').checked};
  shopFormStatus.textContent='保存中…';
  const data=await request('?shop',body);
  if(marker===shopLoadVersion&&shopOperation())fillShopSettings(data.settings);
 }catch(error){
  if(marker===shopLoadVersion&&shopOperation())shopFormStatus.textContent=error.message;
 }finally{
  if(marker===shopLoadVersion)shopSave.disabled=false;
 }
};
async function listShopOrders(append=false){
 const requestId=++shopListVersion,tab=shopState.value,before=append?shopPage:0;
 shopNext.disabled=true;
 shopListStatus.textContent='读取中…';
 try{
  const data=await request('?shop&orders='+tab+'&before='+before);
  if(requestId===shopListVersion&&shopOperation())paintShopOrders(data,append);
 }catch(error){
  if(requestId===shopListVersion&&shopOperation())shopListStatus.textContent=error.message;
 }finally{
  if(requestId===shopListVersion)shopNext.disabled=false;
 }
}
function paintShopOrders(data,append){
 if(!append)shopList.replaceChildren();
 for(const order of data.orders){
  const row=appendText(shopList,'article','');
  appendText(row,'h3','#'+order.number+' · '+commerceKinds[order.kind]);
  appendText(row,'p',(names.get(order.cityId)||order.cityId)+' · ¥'+shopMoney(order.cents));
  appendText(row,'p','商户订单号 '+order.merchantOrder);
  if(order.tradeNo)appendText(row,'p','支付宝交易号 '+order.tradeNo);
  const format=time=>new Date(time*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'});
  appendText(row,'p','下单时间 '+format(order.created));
  if(order.paidAt)appendText(row,'p','确认到账 '+format(order.paidAt));
 }
 shopListStatus.textContent=shopList.childElementCount?'':'这个状态下暂时没有订单。';
 shopPage=data.before;
 shopNext.hidden=!shopPage;
}
shopState.onchange=()=>listShopOrders();
$('#shopOrderRefresh').onclick=()=>listShopOrders();
shopNext.onclick=()=>listShopOrders(true);
