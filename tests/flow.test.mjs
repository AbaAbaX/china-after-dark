import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {exportJWK,generateKeyPair,SignJWT} from 'jose';
import {onRequest as stories} from '../functions/api/stories.js';
import {onRequest as admin} from '../functions/admin/api.js';
import cities from '../cities.js';

const SITE_ORIGIN='https://nights.example', TEAM_DOMAIN='https://demo.cloudflareaccess.com';
const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
const DB = {prepare(source){
 const query=sql.prepare(source);
 return {bind(...args){return {
   all:async()=>({results:query.all(...args)}),
   run:async()=>({meta:query.run(...args)})
 }}}
}};
const env={SITE_ORIGIN,TEAM_DOMAIN,DB,POLICY_AUD:'night-admin',TURNSTILE_SITEKEY:'test-only',TURNSTILE_SECRET:'test-only'};
const submit={time:'01:37',cityId:'500100',text:'江边的灯',scene:1,token:'pass'};
async function call(route,body,auth='',origin=SITE_ORIGIN){
 const headers={'content-type':'application/json',origin,'cf-access-jwt-assertion':auth};
 const request=new Request(SITE_ORIGIN+route,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});
 const handler=route.startsWith('/admin')?admin:stories;
 const response=await handler({request,env});
 return {status:response.status,...await response.json()};
}
test('city catalog has one stable key per destination',()=>{
 assert.equal(new Set(cities.map(x=>x[0])).size,cities.length);
 assert.equal(new Set(cities.map(x=>x[1])).size,cities.length);
 for(const [id,name] of cities){assert.match(id,/^\d{6}$/);assert.ok(name)}
});
test('anonymous stories, approved-only visibility and moderation',async t=>{
 const {publicKey,privateKey}=await generateKeyPair('RS256');
 const key={...await exportJWK(publicKey),kid:'test'};
 const jwt=aud=>new SignJWT({email:'moderator@example.invalid'}).setProtectedHeader({alg:'RS256',kid:'test'})
   .setSubject('test-admin').setIssuer(TEAM_DOMAIN).setAudience(aud).setExpirationTime('3m').sign(privateKey);
 const valid=await jwt(env.POLICY_AUD);
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(String(url)===TEAM_DOMAIN+'/cdn-cgi/access/certs')return Response.json({keys:[key]});
  assert.equal(String(url),'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  const token=opts.body.get('response');
  return Response.json({success:token==='pass',hostname:'nights.example',action:'submit_story'});
 });
 const api='/api/stories',queue='/admin/api';
 assert.equal((await call(api,{...submit,token:'bad'})).status,403);
 assert.equal((await call(api,submit,'','https://else.example')).status,403);
 for(const changes of [{cityId:'上海'}, {cityId:'000000'}, {text:'   '},{time:'24:00'}, {scene:10}, {text:'字'.repeat(201)}]){
   assert.equal((await call(api,{...submit,...changes})).status,400);
 }
 assert.equal((await call(api,{...submit,state:'approved'})).status,'pending');
 assert.equal((await call(api,{...submit,cityId:null,text:'不公开城市'})).status,'pending');
 assert.deepEqual((await call(api)).rooms,[]);
 assert.equal((await call(queue)).status,403);
 assert.equal((await call(queue,null,await jwt('other-app'))).status,403);
 const pending=await call(queue,null,valid);
 assert.equal(pending.rows?.length,2,JSON.stringify(pending));
 const [a,b]=pending.rows;
 const approve={id:a.id,from:'pending',to:'approved'};
 assert.equal((await call(queue,approve)).status,403);
 assert.equal((await call(queue,approve,valid)).status,200);
 assert.equal((await call(queue,approve,valid)).status,409);
 const rows=(await call(api)).rooms;
 assert.deepEqual(rows,[{id:a.id,cityId:'500100',scene:1,time:'01:37',text:'江边的灯'}]);
 await call(queue,{...approve,id:b.id},valid);
 assert.equal((await call(api)).rooms[1].cityId,null);
 await call(queue,{id:a.id,from:'approved',to:'hidden'},valid);
 assert.deepEqual((await call(api)).rooms.map(x=>x.id),[b.id]);
 await call(api,{...submit,text:'未通过的故事'});
 const rejected=(await call(queue,null,valid)).rows[0];
 assert.equal((await call(queue,{id:rejected.id,from:'pending',to:'rejected'},valid)).state,'rejected');
 assert.deepEqual((await call(api)).rooms.map(x=>x.id),[b.id]);
 const add=sql.prepare("INSERT INTO stories(id,city_id,clock,scene,body,state) VALUES(?,?,'02:11',2,'测试','approved')");
 for(let n=0;n<204;n++)add.run('p'+n,'310100');
 const first=await call(api),rest=await call(api+'?after='+first.after);
 assert.equal(first.rooms.length,200);assert.equal(rest.rooms.length,5);assert.equal(rest.after,null);
 assert.equal(new Set([...first.rooms,...rest.rooms].map(x=>x.id)).size,205);
});

test('single moderator key is required, Access always takes priority', async()=>{
 const key='a'.repeat(43);
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
 const ADMIN_TOKEN_SHA256=Buffer.from(bytes).toString('hex');
 const keyed={SITE_ORIGIN,DB,ADMIN_TOKEN_SHA256};
 async function tryKey(secret,config=keyed,body){
   const headers={'content-type':'application/json',origin:SITE_ORIGIN};
   if(secret)headers.authorization='Bearer '+secret;
   const request=new Request(SITE_ORIGIN+'/admin/api',{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
   return (await admin({request,env:config})).status;
 }
 assert.equal(await tryKey(''),401);
 assert.equal(await tryKey(ADMIN_TOKEN_SHA256),401);
 assert.equal(await tryKey('z'.repeat(43)),401);
 assert.equal(await tryKey(key),200);
 assert.equal(await tryKey(key,{SITE_ORIGIN,DB}),403);
 assert.equal(await tryKey(key,{...keyed,TEAM_DOMAIN}),403);
 assert.equal(await tryKey(key,{...keyed,POLICY_AUD:'present'}),403);
 assert.equal(await tryKey(key,{...keyed,...env}),403);
 const id=crypto.randomUUID();
 sql.prepare("INSERT INTO stories(id,clock,scene,body) VALUES(?,'02:11',2,'测试')").run(id);
 const change={id,from:'pending',to:'approved'};
 assert.equal(await tryKey('',keyed,change),401);
 assert.equal(await tryKey(key,keyed,change),200);
 assert.equal(await tryKey(key,keyed,{id,from:'approved',to:'hidden'}),200);
});
