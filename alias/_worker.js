import {alternateOrigin, alternateWritePaths, primaryOrigin} from '../server/site-entry.js';

const publicApiPaths=new Set([...alternateWritePaths,'/api/shop','/api/support']);
const forwardedHeaders=['accept','accept-language','content-type','dnt','origin','sec-gpc'];

export default {
  async fetch(request) {
    const url=new URL(request.url);
    if (url.origin!==alternateOrigin) return new Response(null,{status:404});

    const upstream=new URL(primaryOrigin);
    upstream.pathname=url.pathname;
    upstream.search=url.search;
    const {method}=request;
    const read=method==='GET'||method==='HEAD';

    if (url.pathname==='/admin'||url.pathname.startsWith('/admin/')) {
      if (!read) return new Response(null,{status:405});
      return Response.redirect(upstream,302);
    }
    if (url.pathname.startsWith('/api/')&&!publicApiPaths.has(url.pathname))
      return new Response(null,{status:404});
    if (!read) {
      if (method!=='POST'||!alternateWritePaths.has(url.pathname))
        return new Response(null,{status:405});
      if (request.headers.get('Origin')!==alternateOrigin)
        return new Response(null,{status:403});
    }

    const headers=new Headers();
    for (const name of forwardedHeaders) {
      const value=request.headers.get(name);
      if (value!==null) headers.set(name,value);
    }
    const response=await fetch(upstream,{method,headers,body:read?undefined:request.body,redirect:'manual'});
    const location=response.headers.get('Location');
    if (location&&response.status>=300&&response.status<400) {
      const destination=new URL(location,upstream);
      if (destination.origin===primaryOrigin) {
        destination.host=url.host;
        const outgoing=new Response(response.body,response);
        outgoing.headers.set('Location',destination.href);
        return outgoing;
      }
    }
    return response;
  }
};
