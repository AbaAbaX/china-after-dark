import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {exportJWK,generateKeyPair,SignJWT} from 'jose';
import {onRequest as stories} from '../functions/api/stories.js';
import {onRequest as admin} from '../functions/admin/api.js';
import {onRequest as author} from '../functions/api/author.js';
import {onRequest as reactions} from '../functions/api/reactions.js';
import cities from '../cities.js';

const SITE_ORIGIN='https://nights.example', TEAM_DOMAIN='https://demo.cloudflareaccess.com';
const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
const migration=readFileSync(new URL('../migrations/0002-night-interactions.sql',import.meta.url),'utf8');
sql.exec(migration);
sql.exec(migration);
const DB = {async batch(statements){
 sql.exec('BEGIN');
 try{const result=[];for(const statement of statements)result.push(await statement.run());sql.exec('COMMIT');return result}
 catch(error){sql.exec('ROLLBACK');throw error}
},prepare(source){
 const query=sql.prepare(source);
 return {bind(...args){return {
   first:async()=>query.get(...args)??null,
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

test('P0 content, anonymous claims, choice and ending moderation',async t=>{
 const key='b'.repeat(43);
 const adminHash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))).toString('hex');
 const config={DB,SITE_ORIGIN,ADMIN_TOKEN_SHA256:adminHash,TURNSTILE_SITEKEY:'test',TURNSTILE_SECRET:'test'};
 t.mock.method(globalThis,'fetch',async(_,opts)=>Response.json({
   success:opts.body.get('response')==='pass',hostname:'nights.example',action:'submit_story'
 }));
 async function req(handler,path,body,auth=false){
   const headers={'content-type':'application/json',origin:SITE_ORIGIN};
   if(auth)headers.authorization='Bearer '+key;
   const res=await handler({request:new Request(SITE_ORIGIN+path,
     {headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined}),env:config});
   return {http:res.status,...await res.json()};
 }
 const feed=async()=>{
   const first=await req(stories,'/api/stories');
   let cursor=first.after;
   while(cursor){
     const next=await req(stories,'/api/stories?after='+cursor);
     first.rooms.push(...next.rooms);
     cursor=next.after;
   }
   return first;
 };

 const queue=(body,path='/admin/api')=>req(admin,path,body,true);
 const claim=(receipt,extra)=>req(author,'/api/author',{receipt,...extra});
 const receipt='1'.repeat(64),reader='2'.repeat(64);
 const initial=(await feed()).question;
 const dayPath='/admin/api?day='+initial.day;
 assert.equal((await req(admin,dayPath)).http,401);
 assert.equal((await queue(null,'/admin/api?day=2099-02-29')).http,400);
 assert.equal((await queue(null,dayPath)).locked,0);
 const beforeCount=sql.prepare('SELECT count(*) n FROM stories').get().n;
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async(...args)=>{
   assert.equal((await queue({action:'question',day:initial.day,prompt:'午夜过后，谁还在等你？',previous:''})).http,200);
   return originalFetch(...args);
 };
 try{
   const stale=await req(stories,'/api/stories',{...submit,receipt,topicDay:initial.day,topicPrompt:initial.prompt,ending:'凌晨'});
   assert.equal(stale.http,409);
   assert.equal(sql.prepare('SELECT count(*) n FROM stories').get().n,beforeCount);
   assert.equal((await claim(receipt)).http,404);
 }finally{globalThis.fetch=originalFetch}
 const daily=(await feed()).question;
 const result=await req(stories,'/api/stories',{...submit,receipt,topicDay:daily.day,topicPrompt:daily.prompt,
   poll:{prompt:'你会告别吗？',a:'会',b:'悄悄走'},ending:'天亮后，我说了再见。'});
 assert.equal(result.http,201);
 const {id}=result;
 assert.equal((await feed()).rooms.find(row=>row.id===id),undefined);
 assert.equal((await claim('0'.repeat(64))).http,404);
 assert.equal((await claim(receipt)).ending.state,'pending');
 assert.equal((await queue({id,from:'pending',to:'approved'})).http,200);
 assert.equal((await queue(null,'/admin/api?kind=topic&state=approved')).rows.find(row=>row.id===id).topicPrompt,daily.prompt);
 const ending=(await queue(null,'/admin/api?kind=endings')).rows.find(row=>row.text==='天亮后，我说了再见。');
 assert.equal(ending.parentState,'approved');
 assert.equal((await feed()).rooms.find(row=>row.id===id)?.ending,undefined);
 assert.equal((await queue({id:ending.id,from:'pending',to:'approved',kind:'endings'})).http,200);
 const approved=(await feed()).rooms.find(row=>row.id===id);
 assert.equal(approved.ending,ending.text);
 assert.equal(approved.topic.day,daily.day);
 assert.equal(approved.poll.a,'会');
 assert.equal(approved.receipt,undefined);
 const react=(action,value)=>req(reactions,'/api/reactions',{id,reader,action,value});
 assert.equal((await react('read')).votes,undefined);
 assert.deepEqual((await react('vote',1)).votes,[1,0]);
 assert.deepEqual((await react('vote',2)).votes,[1,0]);
 assert.equal((await react('lamp')).lamps,1);
 assert.equal((await react('lamp')).lamps,1);
 assert.equal((await claim(receipt)).lamps,1);
 assert.equal((await claim(receipt,{ending:'再写一次',token:'pass'})).http,409);
 assert.equal((await queue({id:ending.id,from:'approved',to:'hidden',kind:'endings'})).http,200);
 assert.equal((await claim(receipt,{ending:'另一篇后来',token:'bad'})).http,403);
 assert.equal((await claim(receipt,{ending:'另一篇后来',token:'pass'})).ending.state,'pending');
 assert.equal((await feed()).rooms.find(row=>row.id===id)?.ending,undefined);
 assert.equal((await queue({id,from:'approved',to:'hidden'})).http,200);
 assert.equal((await react('lamp')).http,404);
 const next=(await queue(null,'/admin/api?kind=endings')).rows.find(row=>row.text==='另一篇后来');
 assert.equal((await queue({id:next.id,from:'pending',to:'approved',kind:'endings'})).http,409);
 assert.equal((await queue({action:'question',day:daily.day,prompt:'已收到回答后禁止替换'})).http,409);
 assert.equal((await queue(null,dayPath)).locked,1);
 const future={action:'question',day:'2099-01-01',prompt:'新的问题',previous:''};
 const path='/admin/api?day='+future.day;
 assert.equal((await queue(null,path)).scheduled,0);
 assert.equal((await queue(future)).http,200);
 assert.equal((await queue(null,path)).scheduled,1);
 assert.equal((await queue({...future,prompt:'过期编辑'})).http,409);
 assert.equal((await queue(null,path)).question.prompt,future.prompt);
 assert.equal((await queue({...future,prompt:'确认更新',previous:future.prompt})).http,200);
 assert.equal((await queue(null,path)).question.prompt,'确认更新');
});
