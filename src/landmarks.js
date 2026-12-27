// Small city silhouettes shared between the night train directory and the main skyline.
const featured = {
 '上海': ['#192456','#5a498e','#fb8188','江风吹过外滩，','谁还在等最后一班轮渡？'],
 '重庆': ['#252154','#813e77','#ff8957','轻轨穿楼而过，','嘉陵江边还有人在说晚安。'],
 '杭州': ['#092449','#166776','#e6a37a','西湖静了，','谁把心事留在了长椅上？'],
 '北京': ['#192d5c','#445693','#f6926d','风从胡同口拐了个弯，','带来一句小声的晚安。'],
 '成都': ['#2a1947','#68457c','#e88467','雨落在梧桐叶上，','楼下的夜宵摊又添了把椅子。'],
 '广州': ['#121d51','#345690','#ec75a5','珠江的晚风里，','有人正约着明早一起喝茶。']
};
function skyline(canvas,name){
 const {r,o,l,glow}=brush(canvas),ink='#131838',dark='#25214c',violet='#664677',gold='#ffc478',red='#eb6574';
 const rand=rng(992);
 const beacon=(x,y)=>{r(x,y,2,2,'#fff6c1');glow(x+1,y+1,5,'#ff5e39cc')};
 const dot=(x,y)=>r(x,y,1,1,gold);
 function pavilion(x,y,w,stories,height,round=false){
  for(let i=0;i<stories;i++) {
   const a=w-i*2,b=y-i*height;
   r(x-a+4,b-height+2,2*a-7,height-2,ink);
   for(let j=x-a+6;j<x+a-4;j+=3){r(j,b-height+3,2,height-4,j%2?gold:'#f58e57');r(j,b-height+4,1,height-6,red)}
   for(let k=-a;k<=a;k++){
    const u=Math.abs(k/a),d=round?Math.round((1-u*u)*5):Math.round((1-u)*5+Math.pow(u,7)*3);
    r(x+k,b-height+1-d,1,d+2,dark);r(x+k,b-height+1-d,1,1,round?'#6987a6':'#d38467');r(x+k,b-height+2,1,1,gold);
   }
  }
  const top=y-stories*height-4;r(x,top-5,1,6,ink);beacon(x-1,top-5);
 }
 if(name==='上海'){
  const pink='#fc91b5';
  for(const x of [26,29,32,35,38]){l(x,54,32,31,ink);l(x+1,54,33,31,violet)}
  for(const x of [29,32,35]){r(x,14,2,29,ink);r(x,17,1,20,'#b770a4')}
  r(32,2,1,22,pink);r(31,8,3,9,dark);beacon(32,2);
  for(const [y,size] of [[10,2],[19,5],[39,8]]){
   o(32,y,size,size,ink);o(32,y,size-1,size-1,'#b04285');o(32,y-1,size-1,Math.max(1,size-4),pink);r(32-size,y,size*2+1,1,dark);
   for(let i=33-size;i<32+size;i+=2)r(i,y,1,1,gold);
  }
  for(let i=0;i<34;i++){r(45-i*.06,21+i,7+i*.12,1,ink);r(45+i*.08,21+i,1,1,'#9cbff6');if(i%2===0)r(48+i*.07,21+i,4,1,'#8566a0')}
  r(14,31,7,24,ink);r(17,24,1,8,dark);r(15,28,5,4,dark);r(15,32,2,23,'#584b89');
 }else if(name==='广州'){
  for(let i=0;i<42;i++){
    const x=4+Math.round(Math.pow((i-14)/14,2)*2.4);
    r(32-x,i+13,x*2+1,1,ink);
    const c=['#e8a0fe','#ba6ed6','#9b6ef5','#65d0fb','#6fe2d1','#f8e991','#ed8393'][Math.floor(i/6)];
    r(32-x,i+13,1,1,c);r(32+x,i+13,1,1,c);
    if(i%3===0)r(33-x,i+13,x*2-1,1,c);
    r(32+Math.sin(i*.26)*x,i+13,1,1,'#ffdadb');
  }
  r(31,2,2,11,ink);r(31,6,1,7,gold);r(25,12,15,2,ink);r(26,11,13,1,gold);beacon(31,1);
 }else if(name==='杭州'){
  pavilion(32,54,14,5,8);
  for(let i=0;i<2;i++){r(2+55*i,49,4,6,ink);o(4+54*i,48,5,3,ink)}
 }else if(name==='北京'){
  r(5,52,55,3,dark);r(9,49,47,3,'#4a4166');r(12,46,41,3,ink);
  pavilion(32,46,21,3,11,true);
  for(let i=0;i<3;i++)r(29-i,47+i*3,7+2*i,2,'#ecb599');
 }else if(name==='重庆'){
  for(let i=0;i<11;i++){
   let x=i*6,h=Math.floor(rand()*28)+15;
   r(x,55-h,5,h,dark);
   for(let y=55-h+2;y<54;y+=3)if(rand()>.3)r(x+1,y,3,1,rand()>.5?red:violet)
  }
  for(const x of [11,48]){
   r(x,19,4,36,ink);r(x+1,19,1,35,red);
   for(let k=-2;k<=2;k++)l(x+1,22,x+1+k*9,43,'#f5a05e');
   beacon(x+1,18);
  }
  r(0,43,64,3,ink);r(0,43,64,1,gold);r(14,32,34,6,dark);r(16,33,30,1,gold);r(20,35,25,1,red);
 }else if(name==='成都'){
  r(3,42,58,14,ink);r(3,42,58,2,gold);
  for(let i=0;i<3;i++)o(13+i*19,55,7,9,'#453764');
  pavilion(32,40,13,2,10);pavilion(9,41,9,1,10);pavilion(54,41,9,1,10);
  for(let i=0;i<3;i++)r(5,39+i,54,1,i===0?gold:dark)
 }
}
function destinationCard(city) {
 const key=city.name,c=paper(136,78),{r,o,g,glow,grad}=brush(c);
 const rand=rng(+city.id),n=k=>Math.floor(rand()*k);
 const hue=Math.floor(rng(+city.id)()*92)+182;
 const [a,b,h]=featured[key]||['#172143','hsl('+hue+' 35% 42%)','hsl('+((hue+100)%360)+' 65% 70%)'];
 grad(0,0,136,62,[a,b,h]);
 for(let i=0;i<55;i++)r(n(136),n(36),1,1,'#ffffdf93');
 for(let j=0;j<10;j++)r(n(117),12+n(30),7+n(20),1,'#ffd3cd38');
 o(29,19,7,7,'#ffe7a6');glow(29,19,17,'#fff19748');
 for(let layer=0;layer<2;layer++){
  for(let x=0;x<136;){
   const w=3+n(9),y=36+layer*10+n(14);
   r(x,y,w,61-y,layer?'#28254a':'#444275');
   for(let i=0;i<6;i++)r(x+n(w),y+n(60-y),1,1,'#ffbc7e99');x+=w+1;
  }
 }
 const shape=paper(64,56);skyline(shape,key);g.drawImage(shape,63,5);
 r(0,60,136,2,'#101833');grad(0,62,136,16,[b,'#1c1b45']);
 for(let j=0;j<90;j++)r(n(136),62+n(16),n(7)+1,1,rand()>.5?'#111a4566':'#f4b38955');
 for(let j=0;j<16;j++)r(91+n(11),62+n(14),n(7)+1,1,'#ffcb7199');
 return c;
}
