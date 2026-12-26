import {fail,route,send} from '../../server/common.js';
import {allowsStats,record} from '../../server/audience.js';

const stages=new Map([['visit',0],['write',1],['preview',2]]);
export const onRequest=route(async ({request,env,data})=>{
  if(request.method!=='POST')return fail(405,'请求方式不支持');
  if(!stages.has(data.event)||!allowsStats(request,data))return fail(400,'统计请求无效');
  await record(env.DB,data.visitor,{stage:stages.get(data.event)});
  return send({ok:true});
});
