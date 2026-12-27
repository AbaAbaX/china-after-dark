import {route,send,fail} from '../../server/common.js';
import {clean,isReceipt,receiptHash,lamps,checkSubmission} from '../../server/night.js';

export const onRequest=route(async ({request,env,url,data})=>{
  if(request.method!=='POST')return fail(405,'请求方式不支持');
  const {receipt,ending,token}=data;
  if(!isReceipt(receipt))return fail(400,'请粘贴完整的投稿码');
  const db=env.DB;
  const story=await db.prepare(`
    SELECT s.id,s.state,s.body AS text,s.city_id AS cityId,s.clock AS time
    FROM stories s JOIN story_details d ON d.story_id=s.id WHERE d.receipt_hash=?
  `).bind(await receiptHash(receipt)).first();
  if(!story)return fail(404,'没有找到这篇投稿，请核对投稿码。');
  if(ending!==undefined){
    const body=clean(ending,300);
    if(!body)return fail(400,'请填写 1 至 300 字的后续');
    if(story.state!=='approved')return fail(409,'故事公开后可以补写后续');
    const error=await checkSubmission(env,url,token);
    if(error)return error;
    const result=await db.prepare(`
      INSERT OR IGNORE INTO story_endings (id,story_id,body)
      SELECT ?,id,? FROM stories WHERE id=? AND state='approved'
    `).bind(crypto.randomUUID(),body,story.id).run();
    if(!result.meta.changes)return fail(409,'已经有一篇后续在待审或已公开，请刷新状态');
  }
  const latest=await db.prepare(`
    SELECT body AS text,state FROM story_endings WHERE story_id=?
    ORDER BY CASE state WHEN 'approved' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, seq DESC LIMIT 1
  `).bind(story.id).first();
  return send({story,ending:latest,lamps:await lamps(db,story.id)});
});
