import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = path => readFileSync(path,'utf8');
import cities from './cities.js';
const cityIds = new Map(cities.map(([id,name])=>[name,id]));
const files = readdirSync('rooms',{withFileTypes:true})
  .filter(f=>f.name.endsWith('.json') && f.isFile()).map(f=>f.name).sort();
if (!files.length) throw Error('至少需要一间房');
const valid = (text,limit) => typeof text==='string' && text.trim() && text.length<=limit && !/[\u0000-\u001f]/.test(text);
const rooms = files.map(file=>{
  if (!/^[a-z0-9-]+\.json$/.test(file)) throw Error('文件名无效 '+file);
  const data=JSON.parse(read('rooms/'+file));
  const {city,time,scene,text}=data;
  if (Object.keys(data).length!==4 || !cityIds.has(city) || !valid(text,200) ||
      typeof time!=='string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
      !Number.isInteger(scene) || scene<0 || scene>8) throw Error('房间内容无效 '+file);
  return {id:file.slice(0,-5),city,cityId:cityIds.get(city),time,scene,text};
});
const repo=process.env.REPO_URL ?? 'https://github.com/AbaAbaX/china-after-dark';
if(repo && !/^https:\/\/github\.com\/[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+\/?$/.test(repo)) throw Error('请提供有效的 GitHub 项目网址');
const live=process.argv.includes('--live');
const outDir=live?'dist':'demo';
const data=JSON.stringify({repo,rooms:live?[]:rooms,cities,live}).replaceAll('<','\\u003c');
let html=read('src/index.html').replace('<head>',()=>'<head>\n<!-- @vant/area-data 2.2.0\n'+read('LICENSE-vant')+'\n-->')
  .replace('/* CSS */',()=>read('src/style.css'))
  .replace('/* ART */',()=>read('src/art.js'))
  .replace('/* LANDMARKS */',()=>read('src/landmarks.js'))
  .replace('/* ATLAS */',()=>read('src/atlas.js'))
  .replace('/* CITY */',()=>read('src/city.js'))
  .replace('/* APP */',()=>read('src/app.js'))
  .replace('/* ROOMS */',()=>data);
mkdirSync(outDir,{recursive:true});
if(live){
  html=html
    .replace('<span id="sample">样稿 · 故事均为虚构</span>','')
    .replace('<main id="world">','<button id="liveStatus" role="status">正在读取城市夜景…</button><main id="world">')
    .replace('本地样稿的故事均为虚构。','公开的故事均经过审核。')
    .replace('仅在本机生成明信片，不会自动公开。','预览后可自行决定是否匿名投稿。审核通过后对所有人公开。')
    .replace(/<div id="contribute".*?<\/div>/,'<div id="contribute" hidden><p id="notice" role="status"></p><div id="check"></div><button type="button" id="submitOnline" class="gold small" disabled>匿名投稿</button><section id="receiptBox" hidden><label>请保存匿名回访凭证<input readonly id="receiptReady"></label><button type="button" id="copyReceipt">复制凭证</button> <button type="button" id="checkReceipt">查投稿</button></section></div>')
    .replace('/* LIVE */',()=>read('src/live.js')+'\n'+read('src/interactions.js')+'\n$("#world").inert=true;loadLibrary();');
  mkdirSync('dist/admin',{recursive:true});
  writeFileSync('dist/_headers',read('src/_headers'));
  writeFileSync('dist/admin/index.html',read('src/admin.html').replace('/* NAMES */',()=>JSON.stringify(cities.map(([id,name])=>[id,name]))));
}
writeFileSync(outDir+'/index.html',html);
console.log('Built '+outDir+'/index.html · '+(live?'Cloudflare':rooms.length+' demo windows'));
