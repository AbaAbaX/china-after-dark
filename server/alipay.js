const gateway='https://openapi.alipay.com/gateway.do';
const algorithm={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
const encoder=new TextEncoder();
export const alipayChannels={
  wap:{method:'alipay.trade.wap.pay',product:'QUICK_WAP_WAY'},
  desktop:{method:'alipay.trade.page.pay',product:'FAST_INSTANT_TRADE_PAY'}
};
function readKey(value,type){
  const content=value.trim().replaceAll('-----BEGIN '+type+'-----','').replaceAll('-----END '+type+'-----','').replace(/\s/g,'');
  return Uint8Array.from(atob(content),ch=>ch.charCodeAt(0));
}
function allowedChannels(env){
  const names=(env.ALIPAY_CHANNELS||'').split(',').map(value=>value.trim());
  return [...new Set(names)].filter(name=>Object.hasOwn(alipayChannels,name));
}
export function alipayConfig(env){
  const appId=env.ALIPAY_APP_ID,sellerId=env.ALIPAY_SELLER_ID,channels=allowedChannels(env);
  if(!/^\d{16}$/.test(appId||'')||!/^2088\d{12}$/.test(sellerId||'')||!channels.length||
     !env.ALIPAY_APP_PRIVATE_KEY||!env.ALIPAY_PUBLIC_KEY)return null;
  return {appId,sellerId,channels};
}
export async function checkAlipayKeys(env){
  if(!alipayConfig(env))return false;
  try{
    const [appKey,alipayKey]=await Promise.all([
      crypto.subtle.importKey('pkcs8',readKey(env.ALIPAY_APP_PRIVATE_KEY,'PRIVATE KEY'),algorithm,false,['sign']),
      crypto.subtle.importKey('spki',readKey(env.ALIPAY_PUBLIC_KEY,'PUBLIC KEY'),algorithm,false,['verify'])
    ]);
    return appKey.algorithm.modulusLength>=2048&&alipayKey.algorithm.modulusLength>=2048;
  }catch{return false}
}
function signable(params,skip=[]){
  return Object.keys(params).filter(key=>params[key]!==''&&!skip.includes(key)).sort()
    .map(key=>key+'='+params[key]).join('&');
}
export function alipayMoney(cents){
  return (cents/100).toFixed(2);
}
export function amountInCents(value){
  if(typeof value!=='string'||!/^\d{1,9}(\.\d{1,2})?$/.test(value))return null;
  const [whole,fraction='']=value.split('.');
  return Number(whole)*100+Number(fraction.padEnd(2,'0'));
}
function chinaTimestamp(now=Date.now()){
  return new Date(now+8*3600000).toISOString().slice(0,19).replace('T',' ');
}
export async function alipayCheckout(env,config,order,channel,subject){
  const offer=alipayChannels[channel];
  const params={
    app_id:config.appId,method:offer.method,format:'JSON',charset:'utf-8',sign_type:'RSA2',
    timestamp:chinaTimestamp(),version:'1.0',notify_url:env.SITE_ORIGIN+'/api/alipay-notify',
    return_url:env.SITE_ORIGIN+'/?shop=return',
    biz_content:JSON.stringify({
      out_trade_no:order.merchantOrder,total_amount:alipayMoney(order.cents),subject,
      product_code:offer.product,timeout_express:'30m'
    })
  };
  const key=await crypto.subtle.importKey('pkcs8',readKey(env.ALIPAY_APP_PRIVATE_KEY,'PRIVATE KEY'),algorithm,false,['sign']);
  const signature=await crypto.subtle.sign(algorithm,key,encoder.encode(signable(params)));
  params.sign=btoa(String.fromCharCode(...new Uint8Array(signature)));
  return gateway+'?'+new URLSearchParams(params).toString();
}

export async function verifyAlipayNotify(env,params){
  if(!env.ALIPAY_PUBLIC_KEY||!params.sign||params.sign.length>1024||
      (params.sign_type&&params.sign_type!=='RSA2'))return false;
  try{
    const key=await crypto.subtle.importKey('spki',readKey(env.ALIPAY_PUBLIC_KEY,'PUBLIC KEY'),algorithm,false,['verify']);
    const sign=Uint8Array.from(atob(params.sign),ch=>ch.charCodeAt(0));
    const message=encoder.encode(signable(params,['sign','sign_type']));
    return key.algorithm.modulusLength>=2048&&await crypto.subtle.verify(algorithm,key,sign,message);
  }catch{return false}
}
