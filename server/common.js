import {alternateOrigin, alternateWritePaths, primaryOrigin} from './site-entry.js';

export function send(data, status = 200) {
  return Response.json(data, {status, headers: {
    'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin', 'X-Robots-Tag':'noindex'
  }});
}
export const fail = (status, error) => send({error}, status);

// Only handle requests on the intended deployment. Preview domains must be configured separately.
export function route(fn, limit=()=>8192) {
  return async ctx => {
    const {request,env}=ctx;
    const url = new URL(request.url);
    if (!env.DB || !env.SITE_ORIGIN) return fail(503,'尚未绑定数据库或站点域名');
    if (url.origin !== env.SITE_ORIGIN) return fail(403,'此域名未开放接口');
    if (!['GET','POST'].includes(request.method)) return fail(405,'请求方式不支持');
    let data, clientUrl=url;
    if (request.method === 'POST') {
      const origin=request.headers.get('Origin');
      if (origin!==url.origin) {
        if (url.origin!==primaryOrigin || origin!==alternateOrigin || !alternateWritePaths.has(url.pathname))
          return fail(403,'请求来源无效');
        clientUrl=new URL(url);
        clientUrl.host=new URL(alternateOrigin).host;
      }
      if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json')
        return fail(415,'请发送 JSON');
      const max=limit(url);
      const reader = request.body?.getReader();
      if (!reader) return fail(400,'缺少内容');
      try {
        const decoder = new TextDecoder('utf-8',{fatal:true});
        let total = 0, raw = '';
        for (;;) {
          const {value,done} = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > max) { await reader.cancel(); return fail(413,'内容过长') }
          raw += decoder.decode(value,{stream:true});
        }
        data = JSON.parse(raw + decoder.decode());
        if (!data || Array.isArray(data) || typeof data !== 'object') return fail(400,'格式不正确');
      } catch {return fail(400,'无法读取内容')}
    }
    try {return await fn({request,env,url:clientUrl,data,waitUntil:ctx.waitUntil?.bind(ctx)})}
    catch {return fail(503,'服务暂时不可用，请稍后再试')}
  };
}
