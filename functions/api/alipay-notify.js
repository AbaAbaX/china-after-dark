import {amountInCents,verifyAlipayNotify} from '../../server/alipay.js';

function reply(body,status=200){
  return new Response(body,{status,headers:{
    'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'
  }});
}

async function formParams(request){
  const reader=request.body?.getReader();
  if(!reader)return null;
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let count=0,body='';
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    count+=value.byteLength;
    if(count>16384){await reader.cancel();return null}
    body+=decoder.decode(value,{stream:true});
  }
  body+=decoder.decode();
  const params=Object.create(null);
  for(const [key,value] of new URLSearchParams(body)){
    if(Object.hasOwn(params,key))return null;
    params[key]=value;
  }
  return params;
}

export async function onRequest({request,env}){
  if(request.method!=='POST')return reply('failure',405);
  if(!env.DB||new URL(request.url).origin!==env.SITE_ORIGIN)return reply('failure',403);
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/x-www-form-urlencoded')
    return reply('failure',415);
  let params;
  try{params=await formParams(request)}catch{return reply('failure',400)}
  if(!params||!await verifyAlipayNotify(env,params))return reply('failure',400);
  const {out_trade_no,trade_no,app_id,seller_id,trade_status,total_amount}=params;
  if(!/^NIGHT[0-9a-f]{32}$/.test(out_trade_no||'')||!/^\d{10,64}$/.test(trade_no||'')||
      params.notify_type!=='trade_status_sync'||!['WAIT_BUYER_PAY','TRADE_CLOSED','TRADE_SUCCESS','TRADE_FINISHED'].includes(trade_status))
    return reply('failure',400);
  try{
    const db=env.DB;
    const order=await db.prepare(`
      SELECT seq,cents,state,trade_no AS tradeNo,alipay_app_id AS app,alipay_seller_id AS seller
      FROM night_shop_orders WHERE merchant_order=?
    `).bind(out_trade_no).first();
    if(!order||app_id!==order.app||seller_id!==order.seller||amountInCents(total_amount)!==order.cents||
       (order.tradeNo&&order.tradeNo!==trade_no))return reply('failure',400);
    if(trade_status==='WAIT_BUYER_PAY')return reply('success');
    const refund=amountInCents(params.refund_fee);
    const closed=trade_status==='TRADE_CLOSED'||(refund!==null&&refund>=order.cents);
    if(order.state==='closed'||(refund>0&&!closed))return reply('success');
    const result=await db.prepare(`
      UPDATE night_shop_orders SET trade_no=?,state=?,paid_at=CASE WHEN ?='paid' THEN COALESCE(paid_at,unixepoch()) ELSE paid_at END
      WHERE seq=? AND state<>'closed' AND (trade_no IS NULL OR trade_no=?)
        AND NOT EXISTS (SELECT 1 FROM night_shop_orders WHERE trade_no=? AND seq<>?)
    `).bind(trade_no,closed?'closed':'paid',closed?'closed':'paid',order.seq,trade_no,trade_no,order.seq).run();
    if(result.meta.changes===1)return reply('success');
    const updated=await db.prepare('SELECT state,trade_no AS tradeNo FROM night_shop_orders WHERE seq=?').bind(order.seq).first();
    return updated?.state==='closed'&&updated.tradeNo===trade_no?reply('success'):reply('failure',409);
  }catch{return reply('failure',503)}
}
