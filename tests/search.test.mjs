import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {home,pages,renderPage,searchFiles} from '../search-pages.mjs';

const origin='https://night.example.org';
const source=readFileSync(new URL('../src/index.html',import.meta.url),'utf8');
const files=searchFiles(origin);
test('sitemap lists each guide once and only links to public pages on the configured origin',()=>{
  const urls=[...files['sitemap.xml'].matchAll(/<loc>(.+?)<\/loc>/g)].map(m=>m[1]);
  assert.equal(urls.length,new Set(urls).size);
  assert.equal(urls.length,pages.length);
  assert.equal(urls[0],origin+'/');
  for(const url of urls.slice(1))assert.match(url.slice(origin.length),/^\/city\/\d{6}\/$/);
  assert.ok(files['robots.txt'].includes('Sitemap: '+origin+'/sitemap.xml'));
  assert.throws(()=>searchFiles('https://night.example.org/bad-path/'));
});
test('city guides are readable before JavaScript and have matching canonical, schema and sharing links',()=>{
  const titles=new Set(),descriptions=new Set();
  for(const page of pages){
    const html=renderPage(source,page,origin);
    const url=origin+page.path;
    assert.ok(html.includes('<link rel="canonical" href="'+url+'">'));
    assert.ok(html.includes('<meta property="og:url" content="'+url+'">'));
    assert.ok(html.includes('<meta property="og:image" content="'+origin+'/night.png">'));
    assert.ok(html.includes('<p id="nightIntro">'+page.intro+'</p>'));
    assert.ok(html.includes('<a href="'+page.path+'" aria-current="page">'));
    for(const target of pages)assert.ok(html.includes('<a href="'+target.path+'"'));
    const graph=JSON.parse(html.match(/<script id="schema"[^>]+>(.*?)<\/script>/)[1])['@graph'];
    assert.equal(graph[0].name,'中国不眠之夜');
    assert.equal(graph[1].url,url);
    assert.equal(graph[1].name,html.match(/<title>(.*?)<\/title>/)[1]);
    assert.equal(graph[1].description,html.match(/<meta name="description" content="(.*?)">/)[1]);
    if(page!==home)assert.ok(html.includes(page.name+'的</span><br><em>不眠之夜'));
    titles.add(graph[1].name);descriptions.add(graph[1].description);
  }
  assert.equal(titles.size,pages.length);
  assert.equal(descriptions.size,pages.length);
});

test('Search Console verification appears on the homepage only',()=>{
  const options={googleVerification:'public-verification'};
  const tag='<meta name="google-site-verification" content="public-verification">';
  assert.ok(renderPage(source,home,origin,options).includes(tag));
  assert.ok(!renderPage(source,pages[1],origin,options).includes(tag));
  assert.ok(!renderPage(source,home,origin).includes(tag));
});
