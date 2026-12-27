import {fail,route,send} from '../../server/common.js';
import {checkSubmission,clean,digest,isReceipt} from '../../server/night.js';
import {alipayCheckout,alipayConfig} from '../../server/alipay.js';
import {
  isShopKind,orderSummary,randomShopId,shopCityNames,shopLabels,shopOrder,shopReceiptHash,shopSettings,validShopPrice
} from '../../server/shop.js';

export const onRequest=route(async ({request,env,url,data})=>{
  const db=env.DB,config=alipayConfig(env);
  if(request.method==='GET'){
    const settings=await shopSettings(db);
    const ready=settings.open&&config&&env.TURNSTILE_SECRET&&env.TURNSTILE_SITEKEY;
    return send({
      products:ready?Object.fromEntries(['collectible','premium'].filter(kind=>settings[kind]).map(kind=>[kind,settings[kind]])):{},
      channels:config?.channels||[],
      sitekey:ready?env.TURNSTILE_SITEKEY:null
    });
  }
  const {code,action}=data;
  if(!isReceipt(code))return fail(400,'请输入完整的订单找回码');
  const hash=await shopReceiptHash(code);
  const order=await shopOrder(db,hash);
  if(action==='create'){
    const {kind,cityId,cents}=data;
    if(!isShopKind(kind)||!shopCityNames.has(cityId)||!validShopPrice(cents))return fail(400,'请选择有效的商品和城市');
    if(order)return (order.kind===kind&&order.cityId===cityId&&order.cents===cents)?
      send({order:orderSummary(order)}):fail(409,'这个找回码已有订单');
    if(!config)return fail(503,'暂未开通支付宝收款');
    const error=await checkSubmission(env,url,data.token,'create_shop_order');
    if(error)return error;
    const price=kind==='collectible'?'collectible_cents':'premium_cents';
    await db.prepare(`
      INSERT OR IGNORE INTO night_shop_orders(receipt_hash,merchant_order,alipay_app_id,alipay_seller_id,kind,city_id,cents)
      SELECT ?,?,?,?,?,?,${price} FROM night_shop_settings WHERE singleton=1 AND open=1 AND ${price}=?
    `).bind(hash,'NIGHT'+randomShopId(),config.appId,config.sellerId,kind,cityId,cents).run();
    const saved=await shopOrder(db,hash);
    if(!saved||saved.kind!==kind||saved.cityId!==cityId||saved.cents!==cents)
      return fail(409,'当前商品不可购买或价格已调整，请重新查看商品');
    return send({order:orderSummary(saved)},201);
  }
  if(!order)return fail(404,'未找到订单，请核对找回码');
  if(action==='lookup')return send({order:orderSummary(order)});
  if(action==='checkout'){
    if(order.state!=='awaiting')return fail(409,'订单状态已更新，请刷新查看');
    if(!config||order.alipayApp!==config.appId||order.alipaySeller!==config.sellerId)
      return fail(503,'支付配置已更新，请联系售后核对这笔订单');
    const channel=config.channels.includes(data.channel)?data.channel:config.channels[0];
    const checkout=await alipayCheckout(env,config,order,channel,'不眠之夜 '+shopCityNames.get(order.cityId)+' '+shopLabels[order.kind]);
    return send({checkout});
  }
  if(action!=='issue'||order.kind!=='premium'||order.state!=='paid')return fail(403,'当前订单不可兑换专属窗');
  if(order.giftIssued)return send({order:orderSummary(order)});
  const {scene}=data;
  const message=clean(data.text,100);
  if(!message||!Number.isInteger(scene)||scene<0||scene>8)return fail(400,'请填写 100 字以内的留言并选择场景');
  const gift=randomShopId();
  const owner=await digest('gift-owner/v1/'+code);
  await db.batch([
    db.prepare("UPDATE night_shop_orders SET gift_id=? WHERE seq=? AND state='paid' AND gift_id IS NULL")
      .bind(gift,order.number),
    db.prepare(`INSERT INTO night_gifts(id,owner,body,city_id,scene,expires)
      SELECT gift_id,?,?,city_id,?,unixepoch()+30*86400 FROM night_shop_orders WHERE seq=? AND gift_id=?`)
      .bind(owner,message,scene,order.number,gift)
  ]);
  return send({order:orderSummary(await shopOrder(db,hash))});
});
