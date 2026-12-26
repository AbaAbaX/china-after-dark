import {observe} from '../../server/audience.js';
import cities from '../../cities.js';
import {route,send,fail} from '../../server/common.js';
import {chinaDay,clean,isReceipt,receiptHash,question,checkSubmission} from '../../server/night.js';
const ids=new Set(cities.map(c=>c[0]));

export const onRequest=route(async ctx=>{
  const {request,env,url,data}=ctx;
  const db=env.DB;
  if (request.method==='GET') {
    const cursor=Number(url.searchParams.get('after')||0);
    if(!Number.isSafeInteger(cursor)||cursor<0)return fail(400,'分页位置无效');
    const {results}=await db.prepare(`
      SELECT s.seq,s.id,s.city_id AS cityId,s.clock AS time,s.scene,s.body AS text,
        d.choice_prompt AS prompt,d.choice_a AS a,d.choice_b AS b,
        d.topic_day AS topicDay,d.topic_prompt AS topicPrompt,e.body AS ending
      FROM stories s
      LEFT JOIN story_details d ON d.story_id=s.id
      LEFT JOIN story_endings e ON e.story_id=s.id AND e.state='approved'
      WHERE s.state='approved' AND s.seq>? ORDER BY s.seq LIMIT 201
    `).bind(cursor).all();
    const rooms=results.slice(0,200).map(({seq,prompt,a,b,topicDay,topicPrompt,ending,...room})=>({
      ...room,...(prompt&&{poll:{prompt,a,b}}),...(topicDay&&{topic:{day:topicDay,prompt:topicPrompt}}),...(ending&&{ending})
    }));
    return send({rooms,after:results.length>200?results[199].seq:null,
      sitekey:env.TURNSTILE_SECRET && env.TURNSTILE_SITEKEY || null,
      ...(!cursor&&{question:await question(db)})});
  }
  const {cityId,time,scene,text,token,receipt,poll,ending,topicDay,topicPrompt}=data;
  const body=clean(text,200);
  if ((cityId!==null&&!ids.has(cityId)) || !body || !Number.isInteger(scene) || scene<0 || scene>8 ||
      typeof time!=='string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return fail(400,'请检查城市、时间和正文');
  if(receipt!==undefined&&!isReceipt(receipt))return fail(400,'回访凭证格式无效');
  if(poll!=null&&(!clean(poll.prompt,60)||!clean(poll.a,32)||!clean(poll.b,32)||poll.a.trim()===poll.b.trim()))
    return fail(400,'请填写问题和两个不同的选项');
  if(ending!=null&&!clean(ending,300))return fail(400,'请检查后续内容');
  const hash=receipt?await receiptHash(receipt):null;
  if(hash){
    const existing=await db.prepare('SELECT story_id AS id FROM story_details WHERE receipt_hash=?').bind(hash).first();
    if(existing)return send({status:'pending',id:existing.id});
  }
  const daily=topicDay!=null?await question(db):null;
  const changedQuestion=()=>fail(409,'今夜的问题已更新，请返回编辑，移除题目后可按普通故事投稿。');
  if(daily&&(topicDay!==daily.day||topicPrompt!==daily.prompt))return changedQuestion();
  const error=await checkSubmission(env,url,token);
  if(error)return error;

  const id=crypto.randomUUID();
  // During verification a moderator could have scheduled a new prompt.
  // Check it inside the same batch as the writes so a stale answer creates no rows.
  if(daily&&daily.day!==chinaDay())return changedQuestion();
  const insert='INSERT INTO stories (id,city_id,clock,scene,body) SELECT ?,?,?,?,?';
  const values=[id,cityId,time,scene,body];
  const statements=[daily?
    db.prepare(insert+' WHERE COALESCE((SELECT prompt FROM daily_questions WHERE day=?),?)=?')
      .bind(...values,daily.day,daily.prompt,daily.prompt):
    db.prepare(insert).bind(...values)];
  if(hash||poll||daily){
    statements.push(db.prepare(`INSERT INTO story_details
      (story_id,receipt_hash,choice_prompt,choice_a,choice_b,topic_day,topic_prompt)
      SELECT id,?,?,?,?,?,? FROM stories WHERE id=?`)
      .bind(hash,poll?.prompt.trim()||null,poll?.a.trim()||null,poll?.b.trim()||null,daily?.day||null,daily?.prompt||null,id));
  }
  if(ending)statements.push(db.prepare('INSERT INTO story_endings(id,story_id,body) SELECT ?,id,? FROM stories WHERE id=?')
    .bind(crypto.randomUUID(),ending.trim(),id));
  const [created]=await db.batch(statements);
  if(!created.meta.changes)return changedQuestion();
  await observe(ctx,{stage:3});
  return send({status:'pending',id},201);
});
