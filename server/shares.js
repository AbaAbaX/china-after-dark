import {chinaDay,digest} from './night.js';

const metrics=['created','shared','opened','newcomer'];
const names=metrics.join(',');
const sums=metrics.map(name=>'SUM('+name+') AS '+name).join(',');
const zero=Object.fromEntries(metrics.map(name=>[name,0]));

export async function recordShare(db,visitor,event,newcomer=false){
 const day=chinaDay();
 const key=await digest('gift-stats/v1/'+day+'/'+visitor);
 await db.batch([
  db.prepare('INSERT OR IGNORE INTO night_share_totals(day) VALUES(?)').bind(day),
  db.prepare(`INSERT INTO night_share_activity(day,visitor,created,shared,opened,newcomer)
   VALUES(?,?,?,?,?,?) ON CONFLICT(day,visitor) DO UPDATE SET
   created=MAX(created,excluded.created),shared=MAX(shared,excluded.shared),
   opened=MAX(opened,excluded.opened),newcomer=MAX(newcomer,excluded.newcomer)`)
   .bind(day,key,Number(event==='created'),Number(event==='shared'),Number(event==='opened'),Number(event==='opened'&&newcomer))
 ]);
}

export async function shareDashboard(db,today,series){
 const [, , first, totals, current]=await db.batch([
  db.prepare(`INSERT INTO night_share_totals(day,${names}) SELECT day,${sums}
   FROM night_share_activity WHERE day<? GROUP BY day ON CONFLICT(day) DO UPDATE SET
   ${metrics.map(name=>name+'=excluded.'+name).join(',')}`).bind(today),
  db.prepare('DELETE FROM night_share_activity WHERE day<?').bind(today),
  db.prepare('SELECT MIN(day) AS day FROM night_share_totals WHERE day<=?').bind(today),
  db.prepare('SELECT * FROM night_share_totals WHERE day>=? AND day<?').bind(series[0].day,today),
  db.prepare('SELECT '+sums+' FROM night_share_activity WHERE day=? GROUP BY day').bind(today)
 ]);
 const since=first.results[0].day;
 const byDay=new Map(totals.results.map(row=>[row.day,row]));
 if(current.results.length)byDay.set(today,current.results[0]);
 return series.map(({day})=>{
  const totals=byDay.get(day)||zero;
  return {day,shares:since&&day>=since?Object.fromEntries(metrics.map(name=>[name,totals[name]])):null};
 });
}
