import cities from '../cities.js';
import {fail,send} from './common.js';
import {clean,digest} from './night.js';
import {alipayConfig,checkAlipayKeys} from './alipay.js';

export const shopCityNames=new Map(cities.map(([id,name])=>[id,name]));
export const shopLabels={collectible:'城市限定数字收藏',premium:'送你一扇窗专属版'};
export const isShopKind=kind=>typeof kind==='string'&&Object.hasOwn(shopLabels,kind);
export const validShopPrice=price=>Number.isSafeInteger(price)&&price>=1&&price<=999999;
export const shopReceiptHash=code=>digest('night-shop-order/v1/'+code);
export const shopSettings=db=>db.prepare(`
  SELECT collectible_cents AS collectible,premium_cents AS premium,open,help
  FROM night_shop_settings WHERE singleton=1
`).bind().first();
export const shopOrder=(db,hash)=>db.prepare(`
  SELECT o.seq AS number,o.kind,o.city_id AS cityId,o.cents,o.state,o.created,
         s.help,o.gift_id IS NOT NULL AS giftIssued,g.id AS giftId,g.scene,g.expires,
         o.merchant_order AS merchantOrder,o.alipay_app_id AS alipayApp,o.alipay_seller_id AS alipaySeller
  FROM night_shop_orders o JOIN night_shop_settings s ON s.singleton=1
  LEFT JOIN night_gifts g ON g.id=o.gift_id AND g.expires>unixepoch()
  WHERE o.receipt_hash=?
`).bind(hash).first();
export function orderSummary(order){
  const {merchantOrder,alipayApp,alipaySeller,...summary}=order;
  return summary;
}
export function randomShopId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
}
export async function manageShop({env,request,url,data}){
  const db=env.DB;
  const config=alipayConfig(env);
  if(request.method==='GET'){
    const state=url.searchParams.get('orders')||'awaiting';
    const before=Number(url.searchParams.get('before')||0);
    if(!['awaiting','paid','closed'].includes(state)||!Number.isSafeInteger(before)||before<0)
      return fail(400,'订单筛选条件无效');
    const {results}=await db.prepare(`
      SELECT seq AS number,kind,city_id AS cityId,cents,state,created,paid_at AS paidAt,
             merchant_order AS merchantOrder,trade_no AS tradeNo
      FROM night_shop_orders WHERE state=? AND (?=0 OR seq<?) ORDER BY seq DESC LIMIT 51
    `).bind(state,before,before).all();
    return send({settings:await shopSettings(db),channels:config?.channels||[],verified:await checkAlipayKeys(env),
      turnstile:!!(env.TURNSTILE_SITEKEY&&env.TURNSTILE_SECRET),orders:results.slice(0,50),
      before:results.length>50?results[49].number:null});
  }
  if(data.action!=='settings')return fail(400,'操作无效');
  const {collectible,premium,open}=data;
  const help=clean(data.help,120);
  if(![collectible,premium].every(price=>price===null||validShopPrice(price))||
     typeof open!=='boolean'||(data.help!==''&&!help))
    return fail(400,'请填写正确的价格和售后联系方式');
  if(open&&(!(collectible||premium)||!help||!env.TURNSTILE_SITEKEY||!env.TURNSTILE_SECRET||!await checkAlipayKeys(env)))
    return fail(400,'开售前请设置价格、售后联系方式及有效的支付宝和人机验证配置');
  await db.prepare('UPDATE night_shop_settings SET collectible_cents=?,premium_cents=?,open=?,help=? WHERE singleton=1')
    .bind(collectible,premium,+open,help||'').run();
  return send({settings:await shopSettings(db)});
}
