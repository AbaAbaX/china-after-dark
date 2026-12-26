const slot=i=>[32+i%3*78,75+Math.floor(i/3)*71];
function cable(r,x1,y1,x2,y2,sag,c,bulb){
 for(let x=x1;x<=x2;x++){
  const u=(x-x1)/(x2-x1),y=Math.round(y1+u*(y2-y1)+4*sag*u*(1-u));
  r(x,y,1,1,c);if(bulb&&(x-x1)%10===4)bulb(x,y);
 }
}
function aerial(r,l,x,y,h,c){
 r(x,y-h,1,h,c);l(x-7,y-h+2,x+7,y-h+2,c);r(x-4,y-h+5,9,1,c);
 l(x-4,y-1,x,y-9,c);l(x,y-9,x+4,y-1,c);
}
function paintBlock(slots) {
 const {g,r,l,o,glow,grad}=brush($('#block')),random=rng(18),n=k=>Math.floor(random()*k);
 g.clearRect(0,0,288,480);
 const ink='#0b1028',edge='#47496e',plum='#21223f';
 // Roof silhouettes, water tank, satellite and utility shed.
 for(let x of [30,37,62,89,207,238]){r(x,45+n(9),n(4)+2,14,ink)}
 aerial(r,l,50,56,35,ink);r(50,21,1,1,'#ff8793');
 r(69,42,34,14,ink);r(67,40,37,2,edge);r(69,42,24,13,'#242747');
 r(72,45,10,10,ink);r(73,46,8,9,'#333453');r(78,50,2,1,'#cf845c');
 r(93,31,4,9,ink);r(92,31,6,1,edge);
 for(let x of [196,224]){r(x,33,3,23,ink);r(x,33,1,23,edge)}
 l(197,37,225,54,ink);l(225,37,197,54,ink);
 for(let i=0;i<10;i++)r(210-i*2,6+i,2+i*4,1,i===0?edge:'#161930');
 r(190,15,42,2,ink);r(192,17,38,23,plum);
 for(let i=193;i<229;i+=3){r(i,17,1,23,i<210?'#373454':'#171932')}
 r(193,17,2,22,edge);r(221,17,9,22,ink+'88');
 for(let i of [17,25,35,40]){r(191,i,40,2,ink);r(192,i,16,1,'#45415e')}
 r(210,3,2,4,ink);r(210,2,2,2,'#ff8f80');glow(211,3,5,'#ff58558c');
 aerial(r,l,248,56,20,ink);
 // Twinkling fairy lights on the roof.
 for(let x of [102,157,192])r(x,31,1,25,ink);
 function bulb(x,y){r(x,y+1,1,2,ink);r(x-1,y+3,2,2,'#ffe398');glow(x,y+4,5,'#ffad4266')}
 cable(r,102,31,157,35,9,ink,bulb);cable(r,157,35,192,31,7,ink,bulb);
 // The resident rooftop cat.
 o(133,51,4,5,ink);o(134,45,4,3,ink);r(130,40,2,5,ink);r(137,40,2,5,ink);
 r(132,45,1,1,'#ffd178');r(136,45,1,1,'#ffd178');r(123,53,9,2,ink);r(121,50,3,4,ink);r(122,48,2,2,ink);
 // Masonry and rooftop coping.
 r(14,56,252,424,ink);grad(16,60,248,358,['#3d385a','#252443','#181b34','#14162d']);
 for(let y=62;y<442;y+=4)for(let x=16+(y%8?0:7);x<251;x+=14) {
   if(random()<.57)r(x,y,13,3,['#7176a313','#634a721a','#0e10321e','#11132824','#95638912'][n(5)]);
 }
 r(16,60,3,344,'#555072');r(260,58,5,369,'#12142f');
 r(10,55,260,6,ink);r(10,55,260,1,'#76709a');r(10,56,260,2,'#434061');r(16,61,247,3,'#15172f');r(16,64,247,1,'#464570');
 for(let j=0;j<3;j++){
   const y=125+j*71;
   r(13,y,253,4,ink);r(13,y,253,1,edge);r(16,y+4,247,4,'#191831a3');
   for(let x of [19,100,178,257])r(x,y+4,4,4,ink);
 }
 for(let x of [21,255]){
  r(x,61,4,275,ink);r(x,62,2,270,'#353652');r(x,63,1,265,edge);
  for(let y=73;y<360;y+=23)r(x-1,y,6,2,ink)
 }
 // Neon brackets and stray wiring.
 for(let y of [91,116,155,174]){r(260,y,21,3,ink);r(260,y,20,1,'#6d415c')}
 cable(r,244,63,272,93,7,ink);cable(r,91,129,147,129,8,ink);cable(r,110,129,151,129,6,ink);
 cable(r,221,201,269,193,9,ink);cable(r,225,201,269,194,13,ink);
 for(let i=0;i<9;i++){
   const [x,y]=slot(i);
   const hue=styles[i][2];
   if(slots.includes(i))glow(x+30,y+24,48,hue+'4d');
   r(x-4,y-4,68,53,ink);r(x-3,y-3,66,50,'#5a4661');r(x-3,y-2,66,49,'#161329');
   r(x-1,y-1,62,46,slots.includes(i)?styles[i][3]:ink);
   r(x,y,60,44,'#10132b');
   if(!slots.includes(i)){
    for(let h=1;h<40;h+=4)r(x+1,y+h,58,2,'#252844');r(x+29,y,2,44,ink);
   }
   r(x-6,y+45,72,4,ink);r(x-6,y+45,72,1,slots.includes(i)?'#916064':edge);
   r(x-4,y+46,68,1,'#43374d');r(x-3,y+49,66,1,'#0b0f2880');
   if(slots.includes(i)){r(x+3,y+45,54,1,hue+'88');glow(x+30,y+44,25,hue+'12')}
 }
 function ac(x,y){
   r(x-1,y-1,14,10,ink);r(x,y,12,7,'#494962');r(x,y,12,1,'#686380');
   o(x+4,y+3,3,3,'#25273e');o(x+4,y+3,1,1,'#555371');
   for(let i=0;i<3;i++)r(x+8,y+1+i*2,3,1,ink);r(x+10,y+6,1,1,'#f1956e');
   r(x+1,y+8,2,2,ink);r(x+9,y+8,2,2,ink)
 }
 ac(96,103);ac(174,154);ac(96,245);ac(174,232);
 // Overgrown vines and a few lit leaves.
 function vine(x,y,w,h) {
   for(let i=0;i<w;i+=2){
    const height=n(h)+2;r(x+i,y,1,height,'#122333');
    for(let j=0;j<height;j+=2){r(x+i+n(3)-1,y+j,n(4)+1,n(3)+1,['#172638','#173843','#245150','#112037','#0e182d'][n(5)])}
   }
 }
 vine(13,57,16,20);vine(94,56,25,9);vine(229,57,38,12);vine(259,64,6,16);vine(164,127,20,15);vine(14,128,14,11);vine(171,197,9,17);vine(95,198,19,8);vine(234,265,28,25);
 // Deep shadow below the lowest sill.
 grad(14,272,252,74,['#0a102400','#090e23ed']);
 for(let x of [30,108,186]){r(x,286,64,100,ink);r(x+2,288,60,86,'#191a33');for(let j=0;j<20;j++)r(x+2,289+j*4,60,1,ink)}
}
let sparks=[],drops=[],nightWidth=0,nightHeight=0;
function paintSky(){
 const world=$('#world'),box=world.getBoundingClientRect();
 const compact=getComputedStyle($('.building')).bottom!=='auto'&&$('.building').offsetLeft/box.width<.57;
 const ratio=Math.max(1.6,Math.min(3.8,box.width/(compact?210:540)));
 const W=nightWidth=Math.ceil(box.width/ratio),H=nightHeight=Math.ceil(box.height/ratio);
 for(const key of ['#sky','#twinkle','#rain']){const c=$(key);c.width=W;c.height=H}
 const {r,l,grad,glow,o,g}=brush($('#sky')),random=rng(Number(activeCity?.id)||131),n=k=>Math.floor(random()*k);
 const moonX=Math.round(W*(compact?.77:.36)),moonY=Math.round(H*(compact?.195:.19)),rad=Math.max(10,Math.round(W*(compact?.069:.031)));
 const palette=featured[activeCity?.name];
 const tone=palette?palette.slice(0,3):['#172451','#3c4483','#9c6792'];
 grad(0,0,W,H,['#080f2b',...tone,'#40345e','#141837']);
 glow(moonX,moonY,rad*4,'#ffd98827');
 // Crescent cut out of a separate layer.
 const lunar=paper(rad*2+2,rad*2+2),moon=brush(lunar);
 moon.o(rad,rad,rad,rad,'#ffe5a3');moon.g.globalCompositeOperation='destination-out';
 moon.o(rad+Math.ceil(rad*.47),rad-Math.floor(rad*.36),rad-1,rad-1,'#fff');
 g.drawImage(lunar,moonX-rad,moonY-rad);
 glow(moonX,moonY,rad*1.8,'#ffda8540');
 sparks=[];
 for(let i=0;i<W*.56;i++){
   const x=n(W),y=n(H*.72),big=n(14)===0;
   if(Math.hypot(x-moonX,y-moonY)<rad+3)continue;
   const c=['#ffdcab','#b2c8ff','#fee7b7','#9eaff6'][n(4)];g.globalAlpha=.18+random()*.64;
   r(x,y,1,1,c);if(big){r(x-1,y,3,1,c);r(x,y-1,1,3,c)}
   if(i%3===0)sparks.push({x,y,c,phase:random()*6.28});
 }
 g.globalAlpha=1;
 // Fine bands of pixel clouds at different depths.
 function cloud(x,y,w,h,c,light) {
   for(let i=0;i<w;i+=2){
    const height=Math.floor(h*(.15+Math.sin(i/w*Math.PI)*(.48+.23*Math.cos(i*.26)+.13*Math.sin(i*.47)))+random()*1.4);
    r(x+i,y-height,2,height,c);r(x+i,y-1,2,1,light);
   }
   for(let i=0;i<7;i++)r(x+n(w)-5,y+n(4),n(w*.45)+1,1,c);
 }
 const clouds=[[-.06,.25,.24],[.27,.29,.17],[.52,.18,.1],[.75,.32,.32],[-.06,.51,.26],[.24,.58,.32],[.8,.54,.27],[.04,.63,.4]];
 clouds.forEach(([x,y,w],i)=>{g.globalAlpha=compact?.26:.42;cloud(W*x,H*y,W*w,H*(.025+random()*.04),i<4?'#5b619f':'#9c699d',i<4?'#9073ac':'#f79799')});
 g.globalAlpha=1;
 // Distant skyline. Lower buildings under the text and taller towers to the right.
 for(let layer=0;layer<4;layer++){
  if(layer===2&&palette){
    const mark=paper(64,56);skyline(mark,activeCity.name);
    const h=Math.round(Math.min(W*(compact?.29:.19),H*(compact?.21:.35))),w=Math.round(h*64/56);
    const base=compact?H-$('.building').clientWidth/ratio*.855:H*.733;
    g.globalAlpha=.93;
    g.drawImage(mark,Math.round(W*(compact?.89:.382)-w/2),Math.round(base-h),w,h);g.globalAlpha=1;
  }
  let x=-5;
  const wall=['#544c81','#393b70','#252852','#111834'][layer],shadow=['#494574','#333463','#1d2348','#0c122b'][layer];
  while(x<W){
   const w=6+n(11)+layer*4,extra=x>W*.84?.14:x<W*.08?.04:0;
   const y=Math.round(H*(.645+layer*.082-random()*.115-extra+(compact?.06:0)));
   r(x,y,w,H-y,wall);r(x+w*.72,y,w*.28,H-y,shadow);r(x+2,y-2,w/2,2,wall);
   if(n(4)===0){r(x+3,y-7,1,7,wall);r(x+3,y-8,1,1,'#fc8789')}
   const dx=3+Math.floor(layer*.6),dy=4+Math.floor(layer*.6);
   for(let a=x+2;a<x+w-2;a+=dx)for(let b=y+3;b<H;b+=dy){
    if(n(4)===0){g.globalAlpha=.28+random()*.56;r(a,b,1+n(2),1+n(2),['#ffa572','#ffdc9a','#8ca5ea','#a9a9ef'][n(4)])}
   }
   g.globalAlpha=1;x+=w+n(4);
  }
 }
 // A little radio tower in the distance.
 function tower(x,y,h){
  const c='#27254b';r(x,y,1,h,c);l(x-1,y+10,x-8,y+h,c);l(x+1,y+10,x+8,y+h,c);
  r(x-3,y+13,7,2,c);r(x-5,y+24,11,2,c);r(x-3,y+15,6,1,'#f29078');r(x,y-1,1,2,'#ff8c72');glow(x,y,4,'#fc476490');
 }
 if(!palette||!compact)tower(Math.round(W*.95),Math.round(H*.35),Math.round(H*.28));
 if(!compact&&!palette)tower(Math.round(W*.37),Math.round(H*.55),Math.round(H*.23));
 const poleX=Math.round(W*.045),poleY=Math.round(H*(compact?.64:.685)),ink='#090f29';
 if(!compact){
  for(let i=0;i<3;i++){
   cable(r,-40,poleY-10-i*5,poleX,poleY+5+i*7,5,ink);
   cable(r,poleX,poleY+5+i*7,Math.round(W*.46),Math.round(H*.71)+i*5,Math.round(H*(.09+.018*i)),ink);
  }
  r(poleX-1,poleY,3,H,ink);for(let i=0;i<2;i++){r(poleX-8,poleY+6+i*7,17,2,ink);r(poleX-5,poleY+3+i*7,2,4,ink);r(poleX+4,poleY+3+i*7,2,4,ink)}
  cable(r,Math.round(W*.84),Math.round(H*.7),W+5,Math.round(H*.61),16,ink);
  cable(r,Math.round(W*.84),Math.round(H*.71),W+5,Math.round(H*.62),18,ink);
 }
 for(let x=0;x<W;x+=3){const h=n(6)+H*(.04+.08*Math.pow(Math.abs(x-W/2)/W*2,4));r(x,H-h,4,h+1,ink);o(x,H-h,n(6)+2,n(5),ink)}
 // A pool of shade for the typography.
 glow(W*.18,H*(compact?.28:.5),Math.max(H*.5,W*.35),compact?'#080f3090':'#090e32d9');
 drops=Array.from({length:Math.round(W*H/390)},()=>({x:n(W),y:n(H),v:2+n(6)}));
}
function moveSky(t,raining){
 const {r,g}=brush($('#twinkle'));g.clearRect(0,0,nightWidth,nightHeight);
 for(const s of sparks){g.globalAlpha=(1+Math.sin(t*.055+s.phase))*.42;r(s.x,s.y,1,1,s.c)}
 g.globalAlpha=1;
 if(raining){
  const rain=brush($('#rain'));rain.g.clearRect(0,0,nightWidth,nightHeight);rain.r(0,0,nightWidth,nightHeight,'#1b23561a');
  for(const p of drops){p.y+=p.v;p.x-=1;if(p.y>nightHeight)p.y=0;if(p.x<0)p.x=nightWidth;rain.l(p.x,p.y,p.x+1,p.y-p.v,p.v>5?'#cce9ff5c':'#b9caff47')}
 }
}
