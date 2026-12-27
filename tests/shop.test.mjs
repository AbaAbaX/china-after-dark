import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {onRequest as shop} from '../functions/api/shop.js';
import {onRequest as admin} from '../functions/admin/api.js';
import {onRequest as notify} from '../functions/api/alipay-notify.js';
import {onRequest as gifts} from '../functions/api/gifts.js';
import {digest} from '../server/night.js';

const origin='https://night.example.test';
const cryptoOptions={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])};
const moneyApp='2026000000000001',moneySeller='2088000000000001';
const providerKeys=await crypto.subtle.generateKey(cryptoOptions,true,['sign','verify']);
const appKeys=await crypto.subtle.generateKey(cryptoOptions,true,['sign','verify']);
const keyString=async(type,key)=>Buffer.from(await crypto.subtle.exportKey(type,key)).toString('base64');
const keyForAdmin='A'.repeat(43);
const knownValues={
 SITE_ORIGIN:origin,TURNSTILE_SITEKEY:'test-sitekey',TURNSTILE_SECRET:'test-secret',
 ADMIN_TOKEN_SHA256:await digest(keyForAdmin),ALIPAY_APP_ID:moneyApp,ALIPAY_SELLER_ID:moneySeller,
 ALIPAY_CHANNELS:'wap,desktop',ALIPAY_APP_PRIVATE_KEY:await keyString('pkcs8',appKeys.privateKey),
 ALIPAY_PUBLIC_KEY:await keyString('spki',providerKeys.publicKey)
};
function database(){
 const sql=new DatabaseSync(':memory:');
 for(const file of ['schema.sql','migrations/0002-night-interactions.sql','migrations/0004-gifts-and-support.sql',
  'migrations/0005-night-shop.sql','migrations/0005-night-shop.sql']){
  sql.exec(readFileSync(new URL('../'+file,import.meta.url),'utf8'));
 }
 const DB={
  async batch(stmts){
   sql.exec('BEGIN');
   try{const results=stmts.map(stmt=>stmt.run());sql.exec('COMMIT');return await Promise.all(results)}
   catch(error){sql.exec('ROLLBACK');throw error}
  },
  prepare(statement){
   return {bind(...args){return {
    first:async()=>sql.prepare(statement).get(...args)||null,
    all:async()=>({results:sql.prepare(statement).all(...args)}),
    run:()=>({meta:sql.prepare(statement).run(...args)})
   }}};
  }
 };
 return {DB,sql};
}

test('shop sets prices privately and unlocks anonymous orders using verified Alipay notifications',async t=>{
 const {DB,sql}=database(),env={...knownValues,DB};
 t.after(()=>sql.close());
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  assert.equal(String(url),'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  return Response.json({success:opts.body.get('response')==='solved',hostname:new URL(origin).hostname,action:'create_shop_order'});
 });
 async function call(handler,path,data,key='',override={}){
  const response=await handler({request:new Request(origin+path,{
   method:data?'POST':'GET',
   headers:{origin,'content-type':'application/json',authorization:key?'Bearer '+key:''},
   body:data?JSON.stringify(data):undefined
  }),env:{...env,...override}});
  return {status:response.status,data:await response.json()};
 }
 const settings={action:'settings',collectible:990,premium:1290,help:'客服邮箱 help@example.test',open:true};
 const manage=(body,key=keyForAdmin,override)=>call(admin,'/admin/api?shop',body,key,override);
 const buy=(body,override)=>call(shop,'/api/shop',body,'',override);
 assert.deepEqual((await buy()).data.products,{});
 assert.equal((await manage(settings,'')).status,401);
 assert.equal((await manage(settings,keyForAdmin,{ALIPAY_PUBLIC_KEY:'invalid'})).status,400);
 assert.equal((await manage({...settings,collectible:1.2})).status,400);
 assert.equal((await manage(settings)).status,200);
 const catalog=await buy();
 assert.deepEqual(catalog.data.products,{collectible:990,premium:1290});
 assert.deepEqual(catalog.data.channels,['wap','desktop']);
 assert.ok(!JSON.stringify(catalog).includes(env.ALIPAY_APP_PRIVATE_KEY));
 const code='a'.repeat(64),second='b'.repeat(64),third='c'.repeat(64);
 const create=(code,kind='collectible',cents=990,token='solved')=>buy({action:'create',kind,cents,code,cityId:'320500',token});
 assert.equal((await create(code,'collectible',1)).status,409);
 assert.equal((await create(code,'collectible',990,'bad')).status,403);
 assert.equal((await create(code)).status,201);
 assert.equal((await create(code)).status,200);
 assert.equal((await create(second,'premium',1290)).status,201);
 assert.equal((await buy({action:'issue',code:second,text:'留言',scene:3})).status,403);
 assert.equal((await buy({action:'lookup',code:third})).status,404);
 assert.equal((await manage({...settings,collectible:1100,premium:1500})).status,200);
 assert.equal((await buy({action:'lookup',code})).data.order.cents,990);
 assert.equal((await create(third,'collectible',1100)).status,201);
 const all=sql.prepare('SELECT merchant_order FROM night_shop_orders ORDER BY seq').all();
 const [paidId,giftId,thirdId]=all.map(row=>row.merchant_order);
 async function checkoutFor(code,channel){
  const {status,data}=await buy({action:'checkout',code,channel});
  assert.equal(status,200);
  const url=new URL(data.checkout);
  assert.equal(url.origin,'https://openapi.alipay.com');
  const params=Object.fromEntries(url.searchParams);
  const {sign,...signed}=params;
  const input=Object.keys(signed).sort().map(k=>k+'='+signed[k]).join('&');
  assert.equal(await crypto.subtle.verify(cryptoOptions,appKeys.publicKey,Buffer.from(sign,'base64'),Buffer.from(input)),true);
  assert.equal(params.notify_url,origin+'/api/alipay-notify');
  assert.equal(params.return_url,origin+'/?shop=return');
  assert.ok(!JSON.stringify(params).includes(code));
  return {method:params.method,biz:JSON.parse(params.biz_content)};
 }
 const checkout=await checkoutFor(code,'wap');
 assert.equal(checkout.method,'alipay.trade.wap.pay');
 assert.equal(checkout.biz.product_code,'QUICK_WAP_WAY');
 assert.equal(checkout.biz.total_amount,'9.90');
 assert.equal(checkout.biz.out_trade_no,paidId);
 const desktop=await checkoutFor(second,'desktop');
 assert.equal(desktop.method,'alipay.trade.page.pay');
 assert.equal(desktop.biz.product_code,'FAST_INSTANT_TRADE_PAY');

 async function alipay(order,fields={},tamper=null){
  const entries={out_trade_no:order,trade_no:'20260000000000000001',trade_status:'TRADE_SUCCESS',
   notify_type:'trade_status_sync',app_id:moneyApp,seller_id:moneySeller,total_amount:'9.90',...fields};
  const input=Object.keys(entries).sort().map(k=>k+'='+entries[k]).join('&');
  const sign=await crypto.subtle.sign(cryptoOptions,providerKeys.privateKey,Buffer.from(input));
  const response=await notify({env,request:new Request(origin+'/api/alipay-notify',{
   method:'POST',body:new URLSearchParams({...entries,sign_type:'RSA2',sign:Buffer.from(sign).toString('base64'),...tamper})
  })});
  return {status:response.status,text:await response.text()};
 }
 assert.equal((await alipay(paidId,{}, {total_amount:'0.01'})).status,400);
 assert.equal((await alipay(paidId,{total_amount:'0.01'})).status,400);
 assert.equal((await alipay(paidId,{seller_id:'2088000000000002'})).status,400);
 assert.equal((await alipay(paidId,{app_id:'2026000000000002'})).status,400);
 assert.equal((await alipay(paidId,{trade_status:'WAIT_BUYER_PAY'})).text,'success');
 assert.equal((await buy({action:'lookup',code})).data.order.state,'awaiting');
 assert.equal((await alipay(paidId)).text,'success');
 assert.equal((await alipay(paidId)).text,'success');
 assert.equal((await buy({action:'lookup',code})).data.order.state,'paid');
 assert.equal((await buy({action:'checkout',code})).status,409);
 assert.equal((await alipay(thirdId,{total_amount:'11.00'})).status,409);
 assert.equal((await buy({action:'lookup',code:third})).data.order.state,'awaiting');
 const giftPayment={total_amount:'12.90',trade_no:'20260000000000000002'};
 assert.equal((await alipay(giftId,giftPayment)).text,'success');
 const issue={action:'issue',code:second,text:'给你留了一盏灯',scene:8};
 const issued=(await buy(issue)).data.order;
 const again=(await buy({...issue,text:'重试不改变第一扇窗'})).data.order;
 assert.equal(issued.giftId,again.giftId);
 assert.ok(issued.expires>Date.now()/1000+29*86400);
 const gift=await call(gifts,'/api/gifts?id='+issued.giftId);
 assert.equal(gift.data.premium,true);
 assert.equal(gift.data.text,issue.text);
 assert.equal((await alipay(giftId,{...giftPayment,trade_status:'TRADE_CLOSED'})).text,'success');
 assert.equal((await alipay(giftId,giftPayment)).text,'success');
 assert.equal((await buy({action:'lookup',code:second})).data.order.state,'closed');
 assert.equal((await call(gifts,'/api/gifts?id='+issued.giftId)).status,404);
 assert.equal((await manage({...settings,open:false})).status,200);
 assert.deepEqual((await buy()).data.products,{});
 assert.equal((await buy({action:'lookup',code})).data.order.state,'paid');
});
