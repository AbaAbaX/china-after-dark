// All artwork uses a small integer grid. Only the final canvas is scaled.
const $ = s => document.querySelector(s);
const paper=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
function brush(canvas) {
  const g=canvas.getContext('2d');
  g.imageSmoothingEnabled=false;
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
  const l=(a,b,x,y,c)=>{const n=Math.max(Math.abs(x-a),Math.abs(y-b),1);for(let i=0;i<=n;i++)r(a+(x-a)*i/n,b+(y-b)*i/n,1,1,c)};
  const o=(x,y,w,h,c)=>{for(let i=-h;i<=h;i++){const m=Math.round(w*Math.sqrt(1-i*i/(h+.3)**2));r(x-m,y+i,m*2+1,1,c)}};
  const glow=(x,y,size,c)=>{const a=g.createRadialGradient(x,y,0,x,y,size);a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+'00');r(x-size,y-size,size*2,size*2,a)};
  const grad=(x,y,w,h,colors)=>{const a=g.createLinearGradient(x,y,x,y+h);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));r(x,y,w,h,a)};
  return {g,r,l,o,glow,grad};
}
const styles=[
 ['阅读','#aa4951','#ffe58e','#f39755','#331929','#71313c','#b45240','#ffe3ac'],
 ['电脑','#303573','#869bdf','#437ab0','#161934','#313465','#475699','#8affff'],
 ['厨房','#b44b51','#ffbf79','#ff9464','#492039','#95434a','#d75b42','#ffedb0'],
 ['花房','#536569','#fee89d','#c69664','#202736','#4a4941','#dc8345','#fff6bd'],
 ['电影','#592f67','#c87ebe','#764879','#1e183c','#472255','#7e4777','#ffb8ea'],
 ['唱片','#8d3344','#ff9663','#db4946','#381830','#68253e','#982839','#fff0a1'],
 ['洗衣','#25647a','#9de7d8','#529ca8','#142541','#285277','#397784','#9affee'],
 ['书桌','#a74735','#ffcf62','#df793d','#361c28','#863b34','#b34433','#fff7b1'],
 ['卧室','#923f68','#ffb6a0','#ea787e','#341a3b','#73355b','#9c4660','#ffe2ae']
];
function paintRoom(canvas,id,t=0) {
 const {g,r,l,o,glow,grad}=brush(canvas);
 const [,top,mid,base,dark,shade,red,light]=styles[id];
 const rand=rng(781+id),pick=n=>Math.floor(rand()*n);
 const blink=(t+id)%6===0;
 grad(0,0,60,44,[top,mid,mid,base]);
 r(0,32,60,1,shade);r(0,33,60,11,base);
 for(let i=0;i<35;i++)r(pick(60),pick(32),1,1,'#fff3cd21');
 function shelf(x,y,w){
   let pos=x+1;
   while(pos<x+w-2){let h=3+pick(5),a=1+pick(3);r(pos,y-h,a,h,[dark,red,shade,'#ffbd71','#6b5460'][pick(5)]);r(pos,y-h+1,a,1,'#ffeed474');pos+=a+1}
   r(x,y,w,2,shade);r(x,y+2,w,1,'#290c262e');
 }
 function frame(x,y,w,h){
   r(x,y,w,h,shade);r(x+1,y+1,w-2,h-2,light);r(x+2,y+2,w-4,h-4,base);
   o(x+w-4,y+3,1,1,light);for(let i=0;i<w-4;i++)r(x+2+i,y+h-3-Math.round(Math.abs(Math.sin(i*.48))*2),1,2,shade);
 }
 function pot(x,y,size=1){
   for(let n=0;n<8;n++){
    let a=x+(pick(11)-5)*size,b=y-(pick(7)+4)*size;
    let color=['#18403e','#2a5147','#465c39','#2b373a'][pick(4)];
    l(x,y-2,a,b,color);o(a,b,size,1+size,color);r(a,b-1,1,2,'#ffe9a52c');
   }
   r(x-3,y-4,7,2,shade);r(x-2,y-2,5,3,red);r(x-2,y,5,1,dark);r(x-2,y-3,1,2,light);
 }
 function pendant(x,y,w=5){
   glow(x,y+4,19,light+'ee');r(x,0,1,y-3,dark);
   r(x-1,y-5,3,3,dark);r(x-3,y-3,7,2,shade);
   r(x-w,y-1,w*2+1,3,dark);r(x-w+1,y+1,w*2-1,1,light);r(x-1,y+2,3,1,'#fffee7');
 }
 function lamp(x,y){
   glow(x,y-13,19,light+'ee');r(x,y-14,1,15,dark);r(x-4,y-1,9,2,dark);
   for(let i=0;i<8;i++){let w=4+Math.floor(i*.4);r(x-w,y-19+i,w*2+1,1,i===7?shade:light)}
   r(x-3,y-18,2,5,'#fff7c9');r(x+4,y-17,1,5,'#ef984c');
 }
 function cup(x,y){
   r(x-2,y-4,5,4,light);r(x-1,y-4,4,1,shade);r(x+3,y-3,1,2,light);r(x+3,y-3,2,1,light);
   for(let i=0;i<7;i++)r(x+Math.sin((i+t)*1.3),y-6-i,1,1,'#fff6ddaa');
 }
 function cat(x,y,c=dark){
   o(x,y-3,4,4,c);o(x+1,y-8,3,2,c);r(x-2,y-11,1,3,c);r(x+4,y-11,1,3,c);
   r(x-8,y,8,1,c);r(x-10,y-2,3,2,c);r(x-11,y-3-(t%6<3?1:0),2,2,c);
   if(!blink){r(x,y-8,1,1,light);r(x+3,y-8,1,1,light)}
 }
 function person(x,y,dir=1,bun=false,shirt=shade){
   g.save();g.translate(x,y);g.scale(dir,1);
   o(-1,-14,5,5,dark);if(bun){o(-5,-19,3,3,dark);r(-6,-15,4,1,red);r(-6,-14,4,8,dark)}
   r(-1,-16,5,6,'#e19266');r(4,-14,1,2,'#ffa369');r(0,-10,3,3,'#c87055');
   r(-2,-18,6,3,dark);r(-3,-16,4,4,dark);r(1,-16,1,2,dark);
   r(3,-14,1,1,dark);r(2,-11,2,1,'#ffc077');o(-1,-3,6,6,shirt);r(-7,-3,13,7,shirt);
   r(-2,-6,6,1,'#ffde982f');r(1,-4,5,4,shirt);l(3,-2,9,1,shirt);l(3,-3,9,0,shirt);r(9,0,4,2,'#efa36f');
   g.restore();
 }
 function curtains(w=7){
   for(let side=0;side<2;side++){
    g.save();if(side){g.translate(60,0);g.scale(-1,1)}
    for(let i=0;i<44;i++){
     let a=Math.round(w*(.48+Math.pow(Math.abs((i-23)/23),1.5)*.93));
     r(0,i,a,1,red);r(a-2,i,1,1,shade);r(a,i,1,1,base);r(0,i,Math.floor(a*.35),1,shade);
    }
    r(0,23,w*.63,2,dark);g.restore()
   }
 }
 function desk(x,y,w){r(x,y,w,2,dark);r(x+1,y+2,w-2,2,shade);r(x+2,y+4,2,12,dark);r(x+w-4,y+4,2,12,dark)}
 switch(id){
 case 0:
   shelf(33,11,23);shelf(40,21,17);frame(12,6,10,9);lamp(14,36);
   r(21,27,22,15,red);o(25,30,6,7,red);r(21,27,2,12,shade);
   person(30,34,1,true,dark);r(33,30,6,5,light);r(39,28,6,6,'#fff3b8');r(39,29,1,6,base);l(34,32,37,32,base);r(40,30,4,1,base);r(35,35,9,1,shade);
   desk(38,37,21);cup(50,37);curtains();break;
 case 1:
   frame(16,8,9,11);frame(27,10,6,8);shelf(38,10,18);
   r(3,9,10,20,shade);r(4,10,8,17,top);r(7,10,1,16,dark);r(4,17,8,1,dark);
   glow(37,28,18,'#5feeffcf');r(30,18,19,13,dark);r(31,19,17,10,light);
   r(34,21,11,6,'#5e97cf');for(let j=0;j<3;j++)r(35,22+j*2,3+pick(6),1,light);
   r(38,31,3,3,dark);r(35,33,9,1,dark);desk(9,34,46);cup(51,34);
   person(22,32);r(15,27,1,8,light);r(15,21,9,2,shade);r(19,17,3,6,'#745280');r(18,19,4,4,dark);r(19,20,2,2,light);
   r(12,28,11,10,dark);r(14,27,8,1,shade);r(15,38,5,6,dark);curtains(4);break;
 case 2:
   for(let i=0;i<60;i+=6)r(i,20,1,12,'#ffeeb955');for(let i=20;i<33;i+=4)r(0,i,60,1,'#ffeeb955');
   r(0,1,21,13,red);r(1,2,8,10,base);r(11,2,8,10,base);r(7,9,1,2,dark);r(12,9,1,2,dark);
   pendant(27,9);shelf(40,12,18);r(4,17,14,1,shade);r(9,17,1,6,dark);o(9,24,3,3,dark);r(15,17,1,7,shade);o(15,24,1,2,shade);
   person(38,31,-1,true,'#50546a');r(33,25,1,7,light);r(32,29,5,4,light);pot(54,31);
   r(0,33,60,11,red);desk(0,32,60);for(let i=2;i<57;i+=13){r(i,36,12,7,shade);r(i+4,37,4,1,base)}
   r(18,31,11,1,'#fff29f');r(19,26,9,5,shade);r(17,25,13,2,dark);r(21,23,5,2,dark);
   for(let j=0;j<3;j++)for(let i=0;i<8;i++)r(20+j*3+Math.sin(i*.9+t*.7),21-i,1,1,'#fffcd7b0');break;
 case 3:
   for(let i=0;i<40;i+=10)r(12,i,32,1,'#ffeab462');
   pendant(29,9);shelf(36,17,24);desk(10,32,42);pot(16,31,2);pot(43,31);pot(53,31,2);
   for(let x of [5,19,49,55]){let y=5+pick(7);r(x,0,1,y,dark);r(x-3,y,7,4,shade);for(let i=-3;i<4;i++)r(x+i,y+3,1,pick(10),'#254839')}
   cat(30,31);pot(8,41);pot(52,43);break;
 case 4:
   glow(30,23,23,light+'c0');r(14,9,32,20,dark);grad(16,11,28,16,['#6f69c1','#f799c9','#ffeab5']);
   o(33,18,3,3,'#ffefbe');for(let i=16;i<44;i++){const h=Math.round(2+Math.sin(i*.35)*1.5+pick(2));r(i,27-h,1,h,'#644177')}
   r(27,29,6,2,dark);r(12,31,36,2,shade);r(8,33,44,9,shade);
   o(26,26,6,6,dark);r(20,24,3,8,dark);o(25,36,9,7,dark);
   r(9,35,42,9,'#352045');r(10,35,40,1,'#af6087');r(15,37,1,6,dark);r(37,37,1,6,dark);
   cat(39,35);curtains(9);break;
 case 5:
   shelf(1,10,18);frame(22,6,11,12);o(27,12,3,3,dark);r(27,12,1,1,light);
   pendant(43,11,6);r(6,22,13,18,shade);o(12,32,5,5,dark);o(12,32,3,3,red);o(12,32,2,2,dark);o(12,25,2,2,dark);
   desk(19,33,33);r(22,29,23,4,shade);r(22,29,23,1,light);o(31,28,8,1,dark);r(30,27,3,1,light);r(24+t%7,28,2,1,'#ffe2a5');l(42,25,35,28,dark);r(41,24,2,5,dark);
   for(let i=21;i<45;i+=3)r(i,37,2,6,[red,light,shade,dark][pick(4)]);
   pot(51,30);o(49,37,6,6,'#d68141');o(50,32,4,4,'#d68141');o(49,34,2,2,dark);for(let k=0;k<3;k++)l(49+k,31,53+k,17,dark);
   r(53,15,4,6,shade);r(46,39,5,1,dark);break;
 case 6:
   r(5,3,50,3,shade);r(7,5,46,2,light);glow(30,6,24,light+'c9');
   for(let j=0;j<3;j++){
    let x=1+20*j;r(x,16,19,26,shade);r(x+1,17,17,22,'#7fc6c4');r(x+1,18,17,4,light);r(x+3,19,6,2,shade);r(x+14,19,2,2,red);
    o(x+9,30,7,7,shade);o(x+9,30,5,5,dark);o(x+9+Math.sin(t+j)*2,30+Math.cos(t+j)*2,3,2,j===1?'#f0a973':'#42779a');r(x+5,27,2,2,light);
   }
   cat(32,15);r(4,12,13,4,'#e6916b');r(5,10,10,2,light);r(45,10,6,6,red);r(46,8,3,2,shade);break;
 case 7:
   shelf(4,12,19);shelf(3,21,14);frame(24,6,9,8);frame(42,6,11,14);pendant(34,8,5);
   person(21,34,1,false,dark);r(15,20,9,2,shade);r(19,20,10,1,dark);r(23,21,3,2,'#ffe275');
   desk(5,35,49);lamp(44,35);r(28,33,10,2,light);l(31,32,34,28,dark);cup(11,35);pot(54,35);
   r(10,30,12,3,shade);r(12,33,2,11,dark);r(19,33,2,11,dark);curtains(5);break;
 case 8:
   r(12,5,19,15,shade);grad(13,6,17,13,['#45376a','#8561a6','#f08b8d']);o(24,10,2,2,light);r(19,6,1,13,shade);r(13,13,17,1,shade);
   desk(39,35,20);lamp(47,35);r(7,24,3,17,dark);r(8,31,34,9,shade);o(17,30,7,3,light);o(20,27,5,4,dark);r(20,27,5,3,'#f79972');r(22,28,2,1,shade);
   o(32,31-(t%8<4?0:1),8,4,red);r(23,30,18,7,red);r(9,32,30,7,red);r(24,30,2,8,light);r(9,37,30,1,base);
   for(let i=0;i<6;i++){r(17+i*4,33,1,1,light);r(19+i*4,35,1,1,light)}
   curtains(9);break;
 }
 // Window reveals and warm light from above.
 grad(0,0,60,6,['#26112977','#26112900']);
 r(0,0,60,1,dark);r(0,0,1,44,dark);r(59,0,1,44,dark);r(0,42,60,2,dark);
 r(1,1,1,40,'#190e3044');r(58,1,1,40,'#190e3044');
}
