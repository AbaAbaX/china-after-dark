import { copyFileSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = path => readFileSync(path,'utf8');
import cities from './cities.js';
import {pages,renderPage,searchFiles} from './search-pages.mjs';
import {alternateOrigin, primaryOrigin} from './server/site-entry.js';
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
const origin=process.env.SITE_ORIGIN || primaryOrigin;
const siteEntry=live&&origin===primaryOrigin?{primaryOrigin,alternateOrigin}:undefined;
const canonicalOrigin=process.env.CANONICAL_ORIGIN || (siteEntry?alternateOrigin:origin);
const googleVerification=siteEntry&&canonicalOrigin===alternateOrigin?'RmwfjiLzIR-biOO05jNZtfXSWVcJ3bi62nFPEckvtkM':'';
const data=JSON.stringify({repo,rooms:live?[]:rooms,cities,live,pages:live?pages:undefined,siteEntry}).replaceAll('<','\\u003c');
let html=read('src/index.html').replace('<head>',()=>'<head>\n<!-- @vant/area-data 2.2.0\n'+read('LICENSE-vant')+'\n-->')
  .replace('/* CSS */',()=>read('src/style.css'))
  .replace('/* ART */',()=>read('src/art.js'))
  .replace('/* LANDMARKS */',()=>read('src/landmarks.js'))
  .replace('/* ATLAS */',()=>read('src/atlas.js'))
  .replace('/* CITY */',()=>read('src/city.js'))
  .replace('/* APP */',()=>read('src/app.js'))
  .replace('/* ROOMS */',()=>data);
const contribution=live
  ? '<p id="notice" role="status"></p><div id="check"></div><button type="button" id="submitOnline" class="gold small" disabled>匿名投稿</button>'
  : '<button id="json">保存投稿草稿</button><span>样稿只会在你的设备上保存文件，不会公开发布。</span>';
html=html.replace('<!-- CONTRIBUTION -->',contribution);
mkdirSync(outDir,{recursive:true});
if(live){
  html=html
    .replace('<!-- P0 DIALOGS -->',()=>read('src/gifts.html')+'\n'+read('src/shop.html'))
    .replace('<!-- SHOP ORDERS LINK -->','<button id="shopOrdersEntry" type="button">我的订单</button>')
    .replace('<span id="sample">样稿 · 故事均为虚构</span>','')
    .replace('<main id="world">','<button id="liveStatus" role="status">正在读取城市夜景…</button><main id="world">')
    .replace('本地样稿的故事均为虚构。','公开的故事均经过审核。')
    .replace('<p class="hint">公开的故事', '<p>给故事留一盏灯，或用「•••」收藏。投稿后到「我的夜晚」查看审核进度、保存投稿码或补写后续。</p><p class="hint">公开的故事')
    .replace('仅在本机生成明信片，不会自动公开。','匿名投稿经审核后公开，请避开姓名和联系方式。')
    .replace('预览我的窗户','预览我的故事')
    .replace('探访记录只保存在这台设备上。','已读和收藏只保存在本机。可在「我的夜晚」中关闭匿名统计。')
    .replace('/* LIVE */',()=>read('src/live.js')+'\n'+read('src/interactions.js')+'\n'+read('src/draft.js')+'\n'+read('src/audience.js')+'\n'+read('src/gifts.js')+'\n'+read('src/shop.js')+'\n$("#world").inert=true;loadLibrary();');
  for(const [file,contents] of Object.entries(searchFiles(canonicalOrigin)))writeFileSync('dist/'+file,contents);
  for(const file of ['icon.svg','404.html','night.png'])copyFileSync('src/'+file,'dist/'+file);
  for(const page of pages){
    const dir='dist'+page.path;
    mkdirSync(dir,{recursive:true});
    writeFileSync(dir+'index.html',renderPage(html,page,canonicalOrigin,{googleVerification}));
  }
  mkdirSync('dist/admin',{recursive:true});
  writeFileSync('dist/_headers',read('src/_headers'));
  writeFileSync('dist/admin/index.html',read('src/admin.html')
    .replace('/* REPORT CSS */',()=>read('src/admin-report.css'))
    .replace('<!-- REPORT MARKUP -->',()=>read('src/admin-report.html'))
    .replace('<!-- SHOP ADMIN -->',()=>read('src/admin-shop.html'))
    .replace('/* REPORT JS */',()=>read('src/admin-report.js')+'\n'+read('src/admin-support.js')+'\n'+read('src/admin-shop.js'))
    .replace('/* NAMES */',()=>JSON.stringify(cities.map(([id,name])=>[id,name]))));
}else{
  writeFileSync('demo/index.html',html.replace('<!-- NIGHT GUIDE -->',''));
}
console.log('Built '+outDir+'/index.html · '+(live?pages.length+' public pages':rooms.length+' demo windows'));
