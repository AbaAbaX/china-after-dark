import cities from '../../cities.json' with {type:'json'};
import {route,send,fail} from '../../server/common.js';
const ids = new Set(cities.map(c=>c[0]));

export const onRequest = route(async ({request,env,url,data})=>{
  if (request.method === 'GET') {
    const cursor = Number(url.searchParams.get('after')||0);
    if (!Number.isSafeInteger(cursor)||cursor<0) return fail(400,'分页位置无效');
    // A single approved-only feed powers nationwide, local and parallel reading.
    const {results} = await env.DB.prepare(`
      SELECT seq, id, city_id AS cityId, clock AS time, scene, body AS text
      FROM stories WHERE state='approved' AND seq>? ORDER BY seq LIMIT 201
    `).bind(cursor).all();
    return send({rooms:results.slice(0,200).map(({seq,...room})=>room),
      after:results.length>200?results[199].seq:null,
      sitekey:env.TURNSTILE_SECRET && env.TURNSTILE_SITEKEY || null});
  }
  const {cityId,time,scene,text,token} = data;
  if ((cityId!==null&&!ids.has(cityId)) || typeof text!=='string' || !text.trim() ||
      text.length>200 || /[\u0000-\u001f]/.test(text) || !Number.isInteger(scene) || scene<0 || scene>8 ||
      typeof time!=='string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return fail(400,'请检查城市、时间和正文');
  if (!env.TURNSTILE_SECRET || !env.TURNSTILE_SITEKEY) return fail(503,'暂未开放投稿');
  if (!token || typeof token!=='string'||token.length>2048) return fail(403,'请完成验证');
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token}),
    signal:AbortSignal.timeout(8000)
  });
  if(!response.ok) return fail(503,'验证服务暂不可用');
  const check = await response.json();
  if(check.success!==true || check.hostname!==url.hostname || check.action!=='submit_story')
    return fail(403,'验证已失效，请重新验证');
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO stories (id,city_id,clock,scene,body) VALUES(?,?,?,?,?)')
    .bind(id,cityId,time,scene,text.trim()).run();
  return send({status:'pending'},201);
});
