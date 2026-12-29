import test from 'node:test';
import assert from 'node:assert/strict';
import alias from '../alias/_worker.js';
import {route,send} from '../server/common.js';
import {checkSubmission} from '../server/night.js';
import {alternateOrigin,primaryOrigin} from '../server/site-entry.js';

function post(url,origin,body={token:'test-token'}) {
  return new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
}

test('the alternate site forwards public posts and verifies the Turnstile hostname of the submitting site',async t=>{
  const env={DB:{},SITE_ORIGIN:primaryOrigin,TURNSTILE_SITEKEY:'site',TURNSTILE_SECRET:'test'};
  const submit=route(async ({url,data})=>(await checkSubmission(env,url,data.token))||send({ok:true}));
  let verifiedHostname=new URL(alternateOrigin).hostname;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if (String(url)==='https://challenges.cloudflare.com/turnstile/v0/siteverify')
      return Response.json({success:true,hostname:verifiedHostname,action:'submit_story'});
    assert.equal(new URL(url).origin,primaryOrigin);
    return submit({request:new Request(url,{...options,duplex:'half'}),env});
  });
  const path='/api/stories';
  assert.equal((await alias.fetch(post(alternateOrigin+path,alternateOrigin))).status,200);
  verifiedHostname=new URL(primaryOrigin).hostname;
  assert.equal((await alias.fetch(post(alternateOrigin+path,alternateOrigin))).status,403);
  assert.equal((await submit({request:post(primaryOrigin+path,primaryOrigin),env})).status,200);
  assert.equal((await alias.fetch(post(alternateOrigin+path,primaryOrigin))).status,403);
  assert.equal((await submit({request:post(primaryOrigin+'/api/shop',alternateOrigin),env})).status,403);
});

test('public navigation stays on the alternate address and administration and payment stay on the original',async t=>{
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(String(url),primaryOrigin+'/city/320500?q=1');
    return Response.redirect(primaryOrigin+'/city/320500/?q=1',308);
  });
  const city=await alias.fetch(new Request(alternateOrigin+'/city/320500?q=1'));
  assert.equal(city.headers.get('Location'),alternateOrigin+'/city/320500/?q=1');
  const admin=await alias.fetch(new Request(alternateOrigin+'/admin/'));
  assert.equal(admin.headers.get('Location'),primaryOrigin+'/admin/');
  assert.equal((await alias.fetch(post(alternateOrigin+'/api/shop',alternateOrigin))).status,405);
  assert.equal((await alias.fetch(post(alternateOrigin+'/api/alipay-notify',alternateOrigin))).status,404);
});
