import cities from '../../cities.js';
import {fail,route,send} from '../../server/common.js';
import {checkSubmission,clean,digest,isReceipt} from '../../server/night.js';
import {allowsStats} from '../../server/audience.js';
import {recordShare} from '../../server/shares.js';

const cityIds=new Set(cities.map(([id])=>id));
const validId=value=>typeof value==='string'&&/^[0-9a-f]{32}$/.test(value);

export const onRequest=route(async ({request,env,url,data,waitUntil})=>{
 const db=env.DB;
 if(request.method==='GET'){
  if(url.searchParams.has('challenge'))return send({sitekey:env.TURNSTILE_SITEKEY||null});
  if(!validId(url.searchParams.get('id')))return fail(404,'这扇窗已熄灯或链接无效');
  const gift=await db.prepare(`SELECT body AS text, city_id AS cityId, scene, expires
   FROM night_gifts WHERE id=? AND expires>unixepoch()`).bind(url.searchParams.get('id')).first();
  if(!gift)return fail(404,'这扇窗已熄灯或链接无效');
  const billing=await db.prepare("SELECT state FROM night_shop_orders WHERE gift_id=?").bind(url.searchParams.get('id')).first()
   .catch(error=>{
    if(/no such table: night_shop_orders/.test(error.message))return null;
    throw error;
   });
  if(billing?.state==='closed')return fail(404,'这扇窗已熄灯或链接无效');
  return send(billing?{...gift,premium:true}:gift);
 }
 const {id,action}=data;
 if(!validId(id))return fail(400,'窗户链接无效');
 if(action==='opened'||action==='shared'){
  if(!allowsStats(request,data))return fail(400,'统计请求无效');
  const gift=await db.prepare('SELECT 1 AS active FROM night_gifts WHERE id=? AND expires>unixepoch()').bind(id).first();
  if(gift)await recordShare(db,data.visitor,action,data.newcomer===true);
  return send({ok:true});
 }
 if(!isReceipt(data.owner))return fail(400,'管理凭证无效');
 const owner=await digest('gift-owner/v1/'+data.owner);
 if(action==='close'){
  await db.prepare('DELETE FROM night_gifts WHERE id=? AND owner=?').bind(id,owner).run();
  return send({ok:true});
 }
 const text=clean(data.text,100),{cityId,scene}=data;
 if(action!=='create'||!text||!cityIds.has(cityId)||!Number.isInteger(scene)||scene<0||scene>8)
  return fail(400,'请填写 100 字以内的留言并选择城市');
 const prior=await db.prepare('SELECT expires FROM night_gifts WHERE id=? AND owner=? AND expires>unixepoch()').bind(id,owner).first();
 if(prior)return send({id,expires:prior.expires});
 const error=await checkSubmission(env,url,data.token,'create_gift');
 if(error)return error;
 const expires=Math.floor(Date.now()/1000)+86400;
 const [,result]=await db.batch([
  db.prepare('DELETE FROM night_gifts WHERE expires<=unixepoch()').bind(),
  db.prepare('INSERT OR IGNORE INTO night_gifts(id,owner,body,city_id,scene,expires) VALUES(?,?,?,?,?,?)')
   .bind(id,owner,text,cityId,scene,expires)
 ]);
 if(!result.meta.changes){
  const existing=await db.prepare('SELECT expires FROM night_gifts WHERE id=? AND owner=? AND expires>unixepoch()').bind(id,owner).first();
  return existing?send({id,expires:existing.expires}):fail(409,'链接已被使用，请重新打开表单');
 }
 if(allowsStats(request,data)){
  const pending=recordShare(db,data.visitor,'created').catch(()=>{});
  if(waitUntil)waitUntil(pending);
  else await pending;
 }
 return send({id,expires},201);
});
