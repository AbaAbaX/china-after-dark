import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {onRequest as activity} from '../functions/api/activity.js';
import {onRequest as reactions} from '../functions/api/reactions.js';
import {onRequest as admin} from '../functions/admin/api.js';
import {onRequest as submit} from '../functions/api/stories.js';
import {chinaDay,digest} from '../server/night.js';

const origin='https://dashboard.example';
const moderator='m'.repeat(43),visitor='a'.repeat(64),other='b'.repeat(64);
const story={text:'从桥上看到了水面的灯',cityId:'330100',time:'01:00',scene:2,token:'test-pass'};
function dbForTest(){
  const sql=new DatabaseSync(':memory:');
  for(const path of ['schema.sql','migrations/0002-night-interactions.sql','migrations/0003-audience.sql','migrations/0003-audience.sql']){
    sql.exec(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
  }
  const db={
    prepare(source){
      const query=sql.prepare(source);
      return {bind(...args){return {
        first:async()=>query.get(...args)??null,
        all:async()=>({results:query.all(...args)}),
        run:async()=>query.columns().length?{results:query.all(...args)}:{meta:query.run(...args)}
      }}};
    },
    async batch(queries){
      sql.exec('BEGIN');
      try{
        const responses=[];
        for(const statement of queries) responses.push(await statement.run());
        sql.exec('COMMIT');
        return responses;
      }catch(error){sql.exec('ROLLBACK');throw error}
    }
  };
  return {sql,db};
}
async function setup(t){
  const {sql,db}=dbForTest();
  t.after(()=>sql.close());
  const env={SITE_ORIGIN:origin,DB:db,ADMIN_TOKEN_SHA256:await digest(moderator),
    TURNSTILE_SITEKEY:'test',TURNSTILE_SECRET:'test'};
  t.mock.method(globalThis,'fetch',async(_,opts)=>Response.json({
    success:opts.body.get('response')==='test-pass',hostname:'dashboard.example',action:'submit_story'
  }));
  async function request(handler,path,body,headers={},more={}){
    const response=await handler({env,request:new Request(origin+path,{
      method:body?'POST':'GET',headers:{origin,'Content-Type':'application/json',...headers},
      body:body?JSON.stringify(body):undefined
    }),...more});
    assert.match(response.headers.get('cache-control'),/no-store/);
    return {http:response.status,...await response.json()};
  }
  const stats=(period=7,key=moderator)=>request(admin,'/admin/api?stats='+period,null,{Authorization:'Bearer '+key});
  const event=(event,who=visitor,headers={},extra={})=>request(activity,'/api/activity',{event,visitor:who,...extra},headers);
  const open=(id,who=visitor,extra={})=>request(reactions,'/api/reactions',{id,visitor:who,action:'read',reader:'9'.repeat(64)}, {},extra);
  const send=(extra={})=>request(submit,'/api/stories',{...story,visitor,...extra});
  const seed=(state='approved')=>{
    const id=crypto.randomUUID();
    sql.prepare("INSERT INTO stories(id,clock,scene,body,state,created) VALUES(?,'22:05',0,'测试',?,?)")
      .run(id,state,Math.floor(Date.now()/1000)-86400);
    return id;
  };
  return {sql,request,stats,event,open,send,seed};
}
test('dashboard is private, has an explicit start and trusts neither event types nor client dates',async t=>{
  const {request,stats,event}=await setup(t);
  assert.equal((await stats(7,'')).http,401);
  assert.equal((await stats(30,'x'.repeat(43))).http,401);
  assert.equal((await stats(365)).http,400);
  const empty=await stats();
  assert.equal(empty.http,200);
  assert.equal(empty.series.length,7);
  assert.equal(empty.series.at(-1).active,0);
  assert.equal(empty.series.at(-1).previous,null);
  assert.equal(empty.series.at(-1).returning,null);
  assert.deepEqual(empty.series.slice(0,-1).map(r=>r.measured),Array(6).fill(false));
  assert.equal((await request(activity,'/api/activity')).http,405);
  assert.equal((await event('visit',visitor,{origin:'https://others.example'})).http,403);
  for(const invalid of ['read','submit','submitted','__proto__'])assert.equal((await event(invalid)).http,400);
  assert.equal((await event('write','bad')).http,400);
  for(const headers of [{'Sec-GPC':'1'},{DNT:'1'}])assert.equal((await event('visit',visitor,headers)).http,400);
  assert.equal((await stats()).series.at(-1).active,0);
  assert.equal((await event('visit',visitor,{}, {stage:3,day:'2099-12-28'})).http,200);
  await event('visit');
  const last=(await stats()).series.at(-1);
  assert.equal(last.day,chinaDay());assert.equal(last.active,1);assert.equal(last.submitted,0);
});
test('a staging day before release does not invent historical traffic or a return cohort',async t=>{
  const {sql,stats,event}=await setup(t);
  sql.exec("UPDATE night_totals SET day='2020-01-01'");
  const initial=await stats();
  assert.equal(initial.hasVisits,false);
  assert.equal(initial.since,chinaDay());
  assert.equal(initial.series.at(-2).measured,false);
  assert.equal(initial.series.at(-1).previous,null);
  await event('visit');
  const launched=await stats();
  assert.equal(launched.hasVisits,true);
  assert.equal(launched.since,chinaDay());
  assert.equal(launched.series.at(-1).active,1);
  assert.equal(launched.series.at(-1).returning,null);
});

test('a second distinct public story counts once, even when opened in multiple contexts',async t=>{
  const {sql,stats,event,open,seed}=await setup(t);
  const a=seed(),b=seed(),c=seed('pending');
  let background;
  assert.equal((await open(a,visitor,{waitUntil(pending){background=pending}})).http,200);
  assert.ok(background);
  await background;
  await open(a);
  assert.equal((await open(c)).http,404);
  await event('visit');
  const first=(await stats()).series.at(-1);
  assert.equal(first.readers,1);
  assert.equal(first.continued,0);
  await open(a,other);
  const initial=sql.prepare('SELECT * FROM night_activity').all();
  assert.equal(initial.length,2);
  assert.notEqual(initial[0].first_story,initial[1].first_story);
  for(const secret of [visitor,other,a,b])assert(!JSON.stringify(initial).includes(secret));
  await open(b);await open(b);await open(a);await open(a,other);
  await event('write');await event('visit');
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM night_activity WHERE first_story IS NOT NULL').get().n,1);
  const d=await stats();
  assert.deepEqual(d.series.at(-1),{day:chinaDay(),measured:true,active:2,readers:2,continued:1,
    writers:1,previews:0,submitted:0,received:0,previous:null,returning:null});
  for(const value of [...initial.map(r=>r.visitor),story.text,'visitor','first_story',a,b])assert(!JSON.stringify(d).includes(value));
});
test('typing, preview and actual receipt are monotone, independent of approval, retries and volume',async t=>{
  const {sql,stats,event,send}=await setup(t);
  await event('write');await event('write');await event('preview');await event('write');
  await event('write',other);
  assert.equal((await send({token:'expired'})).http,403);
  let row=(await stats()).series.at(-1);
  assert.equal(row.writers,2);assert.equal(row.previews,1);assert.equal(row.submitted,0);
  const receipt='1'.repeat(64);
  assert.equal((await send({receipt,ending:'后来我又回去了。'})).http,201);
  assert.equal((await send({receipt,visitor:other})).http,200);
  assert.equal((await send({receipt:'2'.repeat(64)})).http,201);
  assert.equal((await send({visitor:undefined})).http,201);
  await event('preview');
  sql.exec("UPDATE stories SET state='rejected'");
  row=(await stats()).series.at(-1);
  assert.equal(row.submitted,1);assert.equal(row.received,3);
  assert.equal(row.previews,1);assert.equal(row.writers,2);assert.equal(row.active,2);
});
test('Beijing midnight, D+1 denominator, skipped days, rolling compaction and 30-day boundary',async t=>{
  const {sql,stats,event,open,seed}=await setup(t);
  const a=seed(),b=seed();
  const day=chinaDay(),midnight=Date.parse(day+'T00:00:00+08:00');
  let clock=midnight+86400000-1;
  t.mock.method(Date,'now',()=>clock);
  await event('visit');await open(a);await open(b);await event('visit',other);
  const initial=sql.prepare('SELECT visitor FROM night_activity').all();
  clock++;
  await open(a);await event('visit');await event('visit');await event('write','3'.repeat(64));
  let latest=(await stats()).series.at(-1);
  assert.equal(latest.previous,2);assert.equal(latest.returning,1);assert.equal(latest.active,2);
  assert.equal(latest.continued,0);
  const next=sql.prepare('SELECT visitor FROM night_activity WHERE day<>?').all(day);
  assert(!next.some(row=>initial.some(prior=>prior.visitor===row.visitor)));
  clock+=86400000;
  await event('visit',other);
  const report=await stats(30);
  assert.equal(report.series.length,30);
  assert.equal(report.series.at(-1).returning,0);
  assert.equal(report.series.at(-2).returning,1);
  assert.equal(report.series.at(-3).continued,1);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM night_activity WHERE day=?').get(day).n,0);
  assert.deepEqual((await stats(30)).series,report.series);
  clock+=28*86400000;
  await event('visit');
  const range=(await stats(30)).series;
  assert.equal(range[0].previous,2);assert.equal(range[0].returning,1);
  assert.equal(range[1].active,1);assert.equal(range[2].active,0);
  assert.equal(range.at(-1).previous,0);assert.equal(range.at(-1).returning,0);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM night_activity').get().n,1);
});
test('an unavailable stats database never breaks normal reading or submission',async t=>{
  const {sql,send,open,seed}=await setup(t);
  const log=t.mock.method(console,'warn',()=>{});
  sql.exec('DROP TABLE night_activity');
  assert.equal((await open(seed())).http,200);
  assert.equal((await send()).http,201);
  assert.equal(log.mock.callCount(),2);
  assert.ok(!JSON.stringify(log.mock.calls).includes(visitor));
});
