import {observe} from '../../server/audience.js';
import {route,send,fail} from '../../server/common.js';
import {digest,isStory,isReceipt} from '../../server/night.js';

export const onRequest=route(async ctx=>{
  const {request,env,data}=ctx;
  if(request.method!=='POST')return fail(405,'请求方式不支持');
  const {id,reader,action,value}=data;
  if(!isStory(id)||!isReceipt(reader)||!['read','lamp','vote'].includes(action)||
      (action==='vote'&&value!==1&&value!==2))return fail(400,'回应格式无效');
  const db=env.DB;
  const key=await digest(id+':'+reader);
  if(action!=='read'){
    await db.prepare(`
      INSERT OR IGNORE INTO story_reactions (story_id,reader_hash,kind,value)
      SELECT s.id,?,?,? FROM stories s LEFT JOIN story_details d ON d.story_id=s.id
      WHERE s.id=? AND s.state='approved' AND (?='lamp' OR d.choice_prompt IS NOT NULL)
    `).bind(key,action,action==='lamp'?1:value,id,action).run();
  }
  const stats=await db.prepare(`
    SELECT (SELECT COUNT(*) FROM story_reactions WHERE story_id=s.id AND kind='lamp') AS lamps,
      (SELECT value FROM story_reactions WHERE story_id=s.id AND kind='lamp' AND reader_hash=?) AS lit,
      (SELECT value FROM story_reactions WHERE story_id=s.id AND kind='vote' AND reader_hash=?) AS vote
    FROM stories s WHERE s.id=? AND s.state='approved'
  `).bind(key,key,id).first();
  if(!stats)return fail(404,'这扇窗已关闭');
  if(stats.vote){
    const {results}=await db.prepare(`
      SELECT value,COUNT(*) AS total FROM story_reactions WHERE story_id=? AND kind='vote' GROUP BY value
    `).bind(id).all();
    stats.votes=[1,2].map(option=>results.find(row=>row.value===option)?.total||0);
  }
  if(action==='read')await observe(ctx,{story:id});
  return send(stats);
});
