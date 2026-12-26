import {chinaDay,digest,isReceipt} from './night.js';

const shift=(day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
const visitorHash=(day,key)=>digest('visitor/v1/'+day+'/'+key);

// One row per anonymous browser and Beijing day. A day is final once the
// following day is over. Only these totals survive the next compaction.
const aggregate=`
  SELECT day,COUNT(*) AS active,
    SUM(first_story IS NOT NULL OR continued=1) AS readers,
    SUM(continued) AS continued,SUM(stage>=1) AS writers,
    SUM(stage>=2) AS previews,SUM(stage=3) AS submitted,SUM(returned) AS returned
  FROM night_activity`;

function compact(db,yesterday){
  // Run as one D1 batch. Both statements use the leading day in the primary key.
  return [
    db.prepare(`INSERT INTO night_totals(day,active,readers,continued,writers,previews,submitted,returned)
      ${aggregate} WHERE day<? GROUP BY day
      ON CONFLICT(day) DO UPDATE SET
        active=excluded.active,readers=excluded.readers,continued=excluded.continued,
        writers=excluded.writers,previews=excluded.previews,submitted=excluded.submitted,
        returned=excluded.returned`).bind(yesterday),
    db.prepare('DELETE FROM night_activity WHERE day<?').bind(yesterday)
  ];
}

export function allowsStats(request,data){
  return isReceipt(data?.visitor) && request.headers.get('Sec-GPC')!=='1' && request.headers.get('DNT')!=='1';
}

// Only the trusted submission handler can set stage 3. Only an approved
// story looked up by the reactions handler can count as a read.
export async function record(db,key,{story=null,stage=0}={}){
  const day=chinaDay(),previous=shift(day,-1);
  const [visitor,prior,signature]=await Promise.all([
    visitorHash(day,key),visitorHash(previous,key),
    story?digest('window/v1/'+day+'/'+key+'/'+story):null
  ]);
  const statements=[];
  if(!story&&!stage)statements.push(...compact(db,previous));
  statements.push(
    db.prepare(`
      INSERT INTO night_activity(day,visitor,first_story,stage) VALUES(?,?,?,?)
      ON CONFLICT(day,visitor) DO UPDATE SET
        stage=MAX(stage,excluded.stage),
        continued=CASE WHEN first_story IS NOT NULL AND excluded.first_story IS NOT NULL
          AND first_story<>excluded.first_story THEN 1 ELSE continued END,
        first_story=CASE WHEN continued=1 OR (first_story IS NOT NULL AND excluded.first_story IS NOT NULL
          AND first_story<>excluded.first_story) THEN NULL ELSE COALESCE(first_story,excluded.first_story) END
      WHERE stage<excluded.stage OR (continued=0 AND excluded.first_story IS NOT NULL AND
        (first_story IS NULL OR first_story<>excluded.first_story))
    `).bind(day,visitor,signature,stage),
    db.prepare('UPDATE night_activity SET returned=1 WHERE day=? AND visitor=? AND returned=0').bind(previous,prior)
  );
  await db.batch(statements);
}

// Statistics are best effort. A missed write must never lose an accepted story
// or prevent a reader from leaving a light. Do not log the event or identifiers.
export async function observe(ctx,event){
  if(!allowsStats(ctx.request,ctx.data))return;
  const pending=record(ctx.env.DB,ctx.data.visitor,event).catch(()=>console.warn('Audience update unavailable'));
  if(ctx.waitUntil){
    try{ctx.waitUntil(pending);return}catch{ /* Fall through without affecting the main request. */ }
  }
  await pending;
}

export async function dashboard(db,days){
  const now=Date.now(),today=chinaDay(now),yesterday=shift(today,-1);
  const first=shift(today,1-days),baseline=shift(first,-1);
  const midnight=Date.parse(first+'T00:00:00+08:00')/1000;
  // Every response is a single snapshot. Keep one extra cohort for the first
  // displayed day's returns, but never send an identifier to the dashboard.
  const [, , start,counts,history,received]=await db.batch([
    ...compact(db,yesterday),
    // A migration can predate the actual release. An empty initialization
    // row is not an observed day and must not create a false retention base.
    db.prepare(`SELECT MIN(first_day) AS start FROM (
      SELECT MIN(day) AS first_day FROM night_totals WHERE active>0 AND day<=?
      UNION ALL SELECT MIN(day) AS first_day FROM night_activity WHERE day<=?
    )`).bind(today,today),
    db.prepare(`SELECT
      (SELECT count(*) FROM stories WHERE state=?) AS stories,
      (SELECT count(*) FROM story_endings WHERE state=?) AS endings`).bind('pending','pending'),
    db.prepare(`
      SELECT * FROM night_totals WHERE day>=? AND day<?
      UNION ALL
      ${aggregate} WHERE day>=? AND day<=? GROUP BY day
    `).bind(baseline,yesterday,yesterday,today),
    db.prepare(`SELECT date(created,'unixepoch','+8 hours') AS day, COUNT(*) AS total
      FROM stories WHERE created>=? AND created<? GROUP BY day`).bind(midnight,midnight+days*86400)
  ]);
  const started=start.results[0].start;
  const since=started||today;
  const rows=new Map(history.results.map(row=>[row.day,row]));
  const totals=new Map(received.results.map(row=>[row.day,row.total]));
  const series=[];
  for(let i=0;i<days;i++){
    const day=shift(first,i),previous=shift(day,-1);
    if(day<since){series.push({day,measured:false});continue}
    const row=rows.get(day),prior=rows.get(previous);
    const known=previous>=since;
    series.push({
      day,measured:true,active:row?.active??0,readers:row?.readers??0,
      continued:row?.continued??0,writers:row?.writers??0,previews:row?.previews??0,
      submitted:row?.submitted??0,received:totals.get(day)??0,
      previous:known?(prior?.active??0):null,returning:known?(prior?.returned??0):null
    });
  }
  return {today,since,hasVisits:!!started,now,series,counts:counts.results[0]};
}
