// Site-written reading prompts only. No D1 content or submission identifiers are built into public files.
import cities from './cities.js';

const notes = [
  ['杭州','明早不用赶路','运河边的灯倒映在水里，像一排调慢了的钟。凌晨四点半，手机里的闹钟还设在七点二十，备注却从「出门」变成了「去买两只包子」。','如果明天不用赶时间，你想把早晨留给什么？'],
  ['上海','把早饭留在最上面','最后一班轮渡靠了岸，江对面的办公楼一层层暗下来。桌上还有半页没划掉的待办。把纸折两次，明早睁眼就只能看见最要紧的那一行了。','除了工作，你会给明天的自己留一句什么话？'],
  ['重庆','坡底的两把伞','雨落在山城，楼上听见的是屋檐滴水，楼下听见的是轻轨进站。下坡的人想走快一点，直到看见坡底等着的那个人手里有两把伞。','在重庆，哪一段上坡路有人陪你慢慢走过？'],
  ['成都','最后六只抄手','梧桐叶还在滴水，夜宵摊正往屋里搬凳子。锅底的红油又转了一圈，最后六只抄手要装进一只碗，还是分成两只碗？','夜里回到成都，你会先去吃哪一家？'],
  ['北京','再来一局','胡同口的风把车罩吹得鼓起来。回家推开门，棋盘还摆着，两边的棋子都没收。压在车底下的小纸条，算是一封留到明天的邀请。','小时候和你下棋的人，后来还常见面吗？'],
  ['广州','糖水还温着','过了零点，骑楼下的卷闸门拉到一半。有人带了两份绿豆沙上楼，把其中一份挂在隔壁门把手上。等电梯再次响起，夜班就结束了。','在广州的深夜，你想给谁顺手带一碗糖水？'],
  ['武汉','过江以后','搬到江的另一边，晚归的路线换了，窗外能看到的桥也换了。拆到第三个纸箱才找到那只旧杯子，往里倒了半杯热水，新家总算有点像家了。','哪件跟着你搬家的小东西，一直舍不得扔？'],
  ['南京','窗台上的薄荷','南京的夏夜下过一场急雨，窗台上那一小盆薄荷全倒伏了。外卖袋里多送的一双筷子，拆开正好能给它搭个架子。','你最近一次认真照顾的植物，后来怎么样了？'],
  ['西安','隔墙的老唱片','城墙边的路灯还亮着，搬家纸箱刚拆开一半。隔壁的唱机把一段熟悉的前奏送过来，陌生的新房间忽然有了小时候的回声。','有什么声音让你一下子回到某一年？'],
  ['青岛','风替我寄的信','海边晾衣绳上的夹子又少了一个。台灯下摊着一张青岛明信片，写到「今天风很大」，抬头才发现，袜子已经先一步去旅行了。','如果只能寄走一句话，你会把它写给谁？'],
  ['厦门','录像里的人','环岛路的夜风灌进耳机。翻出一段旧录像，本来只想听听海，浪花退下去以后，才听清镜头后面还有自己笑得停不下来的声音。','你手机里最舍不得删掉的是哪几秒？'],
  ['哈尔滨','水位线','窗外结了冰花，暖气旁的玻璃杯里却冒出了几根新绿。昨晚贴在杯壁上的一小截纸胶带，今天成了量春天的尺子。','哈尔滨的冬夜里，家里最暖和的是哪个角落？'],
  ['苏州','翻到绣绷背面','河埠头的灯在水里晃，视频那头的人把绣绷举到镜头前。正面的花只看了一眼，背面藏得干干净净的线头，却讲了好久。','家里人教过你的哪门手艺，你还记得第一步？'],
  ['昆明','拐角有花','斗南的花市到了夜里还热闹，回家的楼道却静悄悄的。收摊剩下几枝花，剪短一点，刚好插进楼梯拐角那只空瓶子。','明天第一个路过这里的人，会注意到什么颜色？'],
  ['兰州','把汤和面分开','黄河边的风顺着车窗钻进来。回家还有好几站，手里的两个袋子要分开提，一个装面，一个装汤。这样推开家门，面就还是筋道的。','你带回过的最远的一份夜宵，要走几站路？']
];

const siteName='中国不眠之夜';
export const home={
  path:'/',name:'全国',title:'中国不眠之夜 · Nine Windows｜在像素夜景里敲窗，读匿名故事',
  heading:'一扇窗，一个还没睡的理由',
  intro:'中国不眠之夜是一座可以漫游的像素城市。敲一扇亮着的窗，读一段陌生人的深夜故事。你可以给喜欢的故事留一盏灯，也可以去另一座城，看看同一时刻谁还醒着。',
  prompt:'点「写下今夜」就能匿名投稿，无需登录。城市可以不填，审核通过后故事才会公开。'
};
const ids=new Map(cities.map(([id,name])=>[name,id]));
export const pages=[home,...notes.map(([name,heading,intro,prompt])=>{
  const id=ids.get(name);
  if(!id)throw Error('找不到城市 '+name);
  return {id,path:'/city/'+id+'/',name,title:name+'的不眠之夜｜'+heading+' · '+siteName,heading,intro,prompt};
})];
for(const page of pages){
  page.description=page.id?'在'+page.name+'的像素夜景里敲窗读故事。'+page.intro:page.intro;
  page.label=page.id?page.name+' · 夜读':'中国不眠之夜 · 城市漫游';
}

const escape=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function renderPage(template,page,origin,{googleVerification=''}={}){
  const url=origin+page.path,title=escape(page.title),desc=escape(page.description);
  const site={'@type':'WebSite','@id':origin+'/#website',url:origin+'/',name:siteName,alternateName:['不眠之夜','Nine Windows','China After Dark'],inLanguage:'zh-Hans'};
  const schema={'@context':'https://schema.org','@graph':[site,{'@type':'CollectionPage',name:page.title,url,description:page.description,inLanguage:'zh-Hans',isPartOf:{'@id':site['@id']}}]};
  const verification=page.path==='/'&&googleVerification?`<meta name="google-site-verification" content="${escape(googleVerification)}">\n`:'';
  const head=`${verification}<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<link rel="icon" href="/icon.svg" type="image/svg+xml" sizes="any">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${siteName}">
<meta property="og:locale" content="zh_CN">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${origin}/night.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="中国不眠之夜的像素夜景，月光下亮着九扇窗">
<meta name="twitter:card" content="summary_large_image">
<script id="schema" type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>`;
  const guide=`<noscript><style>#world,#liveStatus{display:none}</style><p class="noScript">开启 JavaScript 即可敲窗读故事，或先读下方的城市导读。</p></noscript>
<section id="nightGuide" aria-labelledby="nightTitle">
 <div>
  <p id="nightLabel">${escape(page.label)}</p>
  <h2 id="nightTitle">${escape(page.heading)}</h2>
  <p id="nightIntro">${escape(page.intro)}</p>
  <p id="nightPrompt">${escape(page.prompt)}</p>
  <button id="nightWrite" hidden>写下今夜 ↗</button>
 </div>
 <div>
  <h3>今晚，去哪座城？</h3>
  <nav aria-label="城市夜景">${pages.map(p=>`<a href="${p.path}"${p===page?' aria-current="page"':''}>${p.name}</a>`).join('')}</nav>
 </div>
</section>`;
  return template.replace(/<!-- DEMO HEAD -->[\s\S]*?<!-- END DEMO HEAD -->/,()=>head)
    .replace('<!-- NIGHT GUIDE -->',()=>guide)
    .replace('这么晚了，</span><br><em>谁还醒着？',page.id?page.name+'的</span><br><em>不眠之夜':'这么晚了，</span><br><em>谁还醒着？')
    .replace('<p id="tagline"></p>',`<p id="tagline">敲一扇亮着的窗，<br>读一段${page.id?page.name:''}深夜故事。</p>`);
}

export function searchFiles(origin){
  if(!/^https?:\/\/[a-z0-9.-]+(:\d+)?$/.test(origin)||new URL(origin).origin!==origin)throw Error('请提供不带路径的规范网址');
  return {
    'robots.txt':`User-agent: *
Disallow: /admin/
Disallow: /api/
Allow: /api/stories

Sitemap: ${origin}/sitemap.xml
`,
    'sitemap.xml':`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p=>'  <url><loc>'+origin+p.path+'</loc></url>').join('\n')}
</urlset>
`
  };
}
