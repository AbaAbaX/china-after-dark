import {createRemoteJWKSet,jwtVerify} from 'jose';
import {route,send,fail} from '../../server/common.js';
import {checkKey} from '../../server/key.js';

const keys = new Map();
async function authorized(request,env) {
  const jwt = request.headers.get('Cf-Access-Jwt-Assertion');
  const issuer = env.TEAM_DOMAIN;
  if (!jwt||!env.POLICY_AUD||!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)) return false;
  try {
    if (!keys.has(issuer)) keys.set(issuer,createRemoteJWKSet(new URL(issuer+'/cdn-cgi/access/certs')));
    const {payload} = await jwtVerify(jwt,keys.get(issuer),{
      issuer,audience:env.POLICY_AUD,algorithms:['RS256'],requiredClaims:['exp','sub','email']
    });
    return !!payload.email;
  } catch {return false}
}
export const onRequest = route(async ({request,env,data,url})=>{
  // Configuring either Access field disables the key login path entirely.
  if(env.TEAM_DOMAIN || env.POLICY_AUD){
    if (!await authorized(request,env)) return fail(403,'需要管理员登录');
  }else{
    if(!env.ADMIN_TOKEN_SHA256)return fail(403,'未配置审核员');
    if(!await checkKey(request,env.ADMIN_TOKEN_SHA256))return fail(401,'请使用管理密钥登录');
  }
  if (request.method==='GET'){
    const state = url.searchParams.get('state') || 'pending';
    const after = Number(url.searchParams.get('after')||0);
    if(!['pending','approved','hidden','rejected'].includes(state)||!Number.isSafeInteger(after)||after<0)
      return fail(400,'筛选条件无效');
    const {results} = await env.DB.prepare(`
      SELECT seq,id,body AS text,city_id AS cityId,clock AS time,scene,created FROM stories
      WHERE state=? AND seq>? ORDER BY seq LIMIT 51
    `).bind(state,after).all();
    return send({rows:results.slice(0,50),after:results.length>50?results[49].seq:null});
  }
  const {id,from,to}=data;
  const valid=(from==='pending' && ['approved','rejected'].includes(to)) ||
        (from==='approved' && to==='hidden') || (from==='hidden' && to==='approved');
  if(!valid||typeof id!=='string'||id.length!==36)return fail(400,'操作无效');
  const result=await env.DB.prepare('UPDATE stories SET state=?, updated=unixepoch() WHERE id=? AND state=?')
       .bind(to,id,from).run();
  return result.meta.changes===1?send({state:to}):fail(409,'状态已更改，请刷新列表');
});
