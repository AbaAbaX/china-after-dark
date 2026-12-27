import {createRemoteJWKSet,jwtVerify} from 'jose';
import {route,send,fail} from '../../server/common.js';
import {chinaDay,clean,isStory,question} from '../../server/night.js';
import {shareDashboard} from '../../server/shares.js';
import {dashboard} from '../../server/audience.js';
import {checkKey} from '../../server/key.js';
import {manageShop} from '../../server/shop.js';

function allowedDay(day){
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||day<chinaDay())return false;
  return Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10)===day;
}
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
  if(url.searchParams.has('shop'))return manageShop({request,env,url,data});
  const db=env.DB;
  if(request.method==='GET'){
    if(url.searchParams.has('support')){
      const row=await db.prepare('SELECT 1 AS enabled FROM night_support WHERE singleton=1').bind().first();
      return send({enabled:!!row});
    }
    if(url.searchParams.has('stats')){
      const size=url.searchParams.get('stats');
      if(!['7','30'].includes(size))return fail(400,'请选择 7 天或 30 天');
      const report=await dashboard(db,Number(size));
      try{
        const shares=await shareDashboard(db,report.today,report.series);
        report.series.forEach((row,i)=>{row.shares=shares[i].shares});
      }catch{report.sharesUnavailable=true}
      return send(report);
    }
    if(url.searchParams.has('day')){
      const day=url.searchParams.get('day');
      if(!allowedDay(day))return fail(400,'请选择今天或之后的日期');
      const info=await db.prepare(`
        SELECT EXISTS(SELECT 1 FROM story_details WHERE topic_day=?) AS locked,
               EXISTS(SELECT 1 FROM daily_questions WHERE day=?) AS scheduled
      `).bind(day,day).first();
      return send({question:await question(db,day),...info});
    }
    const state=url.searchParams.get('state')||'pending';
    const kind=url.searchParams.get('kind')||'stories';
    const after=Number(url.searchParams.get('after')||0);
    if(!['pending','approved','hidden','rejected'].includes(state)||!Number.isSafeInteger(after)||after<0||
        !['stories','poll','topic','endings'].includes(kind))return fail(400,'筛选条件无效');
    const statement=kind==='endings'?`
      SELECT e.seq,e.id,e.body AS text,e.created,s.body AS original,s.state AS parentState,
        s.city_id AS cityId,s.clock AS time,s.scene
      FROM story_endings e JOIN stories s ON s.id=e.story_id
      WHERE e.state=? AND e.seq>? ORDER BY e.seq LIMIT 51
    `:`
      SELECT s.seq,s.id,s.body AS text,s.city_id AS cityId,s.clock AS time,s.scene,s.created,
        d.choice_prompt AS prompt,d.choice_a AS a,d.choice_b AS b,d.topic_day AS topicDay,d.topic_prompt AS topicPrompt
      FROM stories s LEFT JOIN story_details d ON d.story_id=s.id
      WHERE s.state=? AND s.seq>? AND (?='stories' OR (?='poll' AND d.choice_prompt IS NOT NULL)
        OR (?='topic' AND d.topic_day IS NOT NULL)) ORDER BY s.seq LIMIT 51
    `;
    const args=kind==='endings'?[state,after]:[state,after,kind,kind,kind];
    const {results}=await db.prepare(statement).bind(...args).all();
    const counts=await db.prepare(`SELECT
      (SELECT count(*) FROM stories WHERE state='pending') AS stories,
      (SELECT count(*) FROM story_endings WHERE state='pending') AS endings`).bind().first();
    return send({rows:results.slice(0,50),after:results.length>50?results[49].seq:null,
      counts,question:await question(db)});
  }
  if(url.searchParams.has('support')&&data.action==='support'){
    if(data.png===null){
      await db.prepare('DELETE FROM night_support WHERE singleton=1').bind().run();
      return send({enabled:false});
    }
    if(typeof data.png!=='string'||data.png.length>350000||!/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(data.png))
      return fail(400,'请选择有效的 PNG 收款码图片');
    let header;
    try{header=atob(data.png.slice(0,40));atob(data.png)}catch{return fail(400,'图片编码无效')}
    const bytes=new DataView(Uint8Array.from(header,ch=>ch.charCodeAt(0)).buffer);
    const width=bytes.getUint32(16),height=bytes.getUint32(20);
    if(bytes.getUint32(12)!==0x49484452||!width||!height||width>768||height>768)
      return fail(400,'图片尺寸超出范围');
    await db.prepare(`INSERT INTO night_support(singleton,png) VALUES(1,?)
      ON CONFLICT(singleton) DO UPDATE SET png=excluded.png`).bind(data.png).run();
    return send({enabled:true});
  }
  if(data.action==='question'){
    const day=data.day;
    const prompt=clean(data.prompt,80);
    if(!prompt||!allowedDay(day)||(data.previous!==undefined&&typeof data.previous!=='string'))
      return fail(400,'请选择今天或之后的日期，并填写问题');
    const result=await db.prepare(`
      INSERT INTO daily_questions(day,prompt)
      SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM story_details WHERE topic_day=?)
        AND (? IS NULL OR COALESCE((SELECT prompt FROM daily_questions WHERE day=?),'')=?)
      ON CONFLICT(day) DO UPDATE SET prompt=excluded.prompt
    `).bind(day,prompt,day,data.previous??null,day,data.previous??null).run();
    if(!result.meta.changes)return fail(409,'这一天已收到投稿或排期已更新，请重新选择日期核对');
    return send({question:{day,prompt}});
  }
  const {id,from,to,kind='stories'}=data;
  const valid=(from==='pending' && ['approved','rejected'].includes(to)) ||
      (from==='approved' && to==='hidden') || (from==='hidden' && to==='approved');
  if(!valid||!isStory(id)||!['stories','endings'].includes(kind))return fail(400,'操作无效');
  const result=kind==='endings'?
    await db.prepare(`
      UPDATE story_endings SET state=?,updated=unixepoch() WHERE id=? AND state=? AND (
        ?<>'approved' OR (
          EXISTS (SELECT 1 FROM stories WHERE id=story_endings.story_id AND state='approved')
          AND NOT EXISTS (SELECT 1 FROM story_endings e WHERE e.story_id=story_endings.story_id
            AND e.id<>story_endings.id AND e.state IN ('pending','approved'))
        )
      )
    `).bind(to,id,from,to).run():
    await db.prepare('UPDATE stories SET state=?,updated=unixepoch() WHERE id=? AND state=?').bind(to,id,from).run();
  return result.meta.changes===1?send({state:to}):
    fail(409,kind==='endings'?'请刷新状态，确认原稿已公开且没有其他后续在待审或已公开':'状态已更改，请刷新列表');
},url=>url.searchParams.has('support')?360000:8192);
