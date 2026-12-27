import {fail} from './common.js';

const prompts = [
  '今晚，有什么小事让你松了一口气？',
  '这座城里，哪家店还为你亮着灯？',
  '你最近在哪一刻想起了一个人？',
  '今晚，你想把哪一句话留到明天？',
  '走在回家的路上，你留意到了什么？',
  '如果今晚可以给过去的自己写一句话，你会写什么？',
  '这几天，你最想记住哪个平常的瞬间？',
  '哪一种声音会让你想起这座城？'
];
export function chinaDay(now=Date.now()){
  return new Date(now+8*3600000).toISOString().slice(0,10);
}
export function clean(value,max){
  if(typeof value!=='string')return null;
  const text=value.trim();
  return text && text.length<=max && !/[\u0000-\u001f]/.test(text)?text:null;
}
export const isReceipt=value=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value);
export const isStory=value=>typeof value==='string' && /^[a-f0-9-]{36}$/.test(value);
export async function digest(text){
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)));
  return Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
}
export async function question(db,day=chinaDay()){
  const row=await db.prepare('SELECT prompt FROM daily_questions WHERE day=?').bind(day).first();
  const index=Math.floor(Date.parse(day+'T00:00:00Z')/86400000)%prompts.length;
  return {day,prompt:row?.prompt || prompts[index]};
}
export async function checkSubmission(env,url,token,action='submit_story'){
  if (!env.TURNSTILE_SECRET || !env.TURNSTILE_SITEKEY) return fail(503,'暂未开放投稿');
  if (!token || typeof token!=='string'||token.length>2048) return fail(403,'请完成验证');
  const response=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token}),
    signal:AbortSignal.timeout(8000)
  });
  if(!response.ok)return fail(503,'验证服务暂不可用');
  const check=await response.json();
  if(check.success!==true || check.hostname!==url.hostname || check.action!==action)
    return fail(403,'验证已失效，请重新验证');
}
export function receiptHash(receipt){return digest('receipt:'+receipt)}
export async function lamps(db,id){
  const row=await db.prepare("SELECT COUNT(*) AS total FROM story_reactions WHERE story_id=? AND kind='lamp'").bind(id).first();
  return row.total;
}
