import {fail,route,send} from '../../server/common.js';

export const onRequest=route(async ({request,env,url})=>{
 if(request.method!=='GET')return fail(405,'请求方式不支持');
 const row=await env.DB.prepare('SELECT png FROM night_support WHERE singleton=1').bind().first();
 if(!url.searchParams.has('qr'))return send({enabled:!!row});
 if(!row)return fail(404,'暂未设置赞赏码');
 const bytes=Uint8Array.from(atob(row.png),ch=>ch.charCodeAt(0));
 return new Response(bytes,{headers:{
  'Content-Type':'image/png','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
  'Cross-Origin-Resource-Policy':'same-origin'
 }});
});
