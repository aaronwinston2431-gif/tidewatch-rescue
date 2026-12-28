/* Hand-drawn vector components. All geometry is generated locally. */
(function(root){
'use strict';
const T=root.TideChart,{width:W,height:H,cell:D,cols:C,rows:R,craft,fps:F}=T;
const TAU=2*Math.PI,{sin,cos,PI}=Math;
function rand(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function start(c){c.beginPath();c.lineCap='round';c.lineJoin='round';}
function run(c,fill,edge,w=1){
 if(fill){c.fillStyle=fill;c.fill();}
 if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke();}
}
function circle(c,x,y,r,fill,edge,w=1){
 start(c);c.arc(x,y,Math.max(.05,r),0,TAU);run(c,fill,edge,w);
}
function rect(c,x,y,w,h,r,fill,edge,lw=1){
 start(c);c.roundRect(x,y,w,h,r);run(c,fill,edge,lw);
}
function poly(c,p,fill,edge,w=1){
 start(c);c.moveTo(...p[0]);for(const v of p.slice(1))c.lineTo(...v);
 c.closePath();run(c,fill,edge,w);
}
function path(c,p,color,w=1){
 start(c);c.moveTo(...p[0]);for(const v of p.slice(1))c.lineTo(...v);run(c,null,color,w);
}
function arc(c,x,y,r,f,color,w=2,zero=-PI/2){
 start(c);c.arc(x,y,r,zero,zero+f*TAU);run(c,null,color,w);
}
function label(c,str,x,y,size=12,color='#eefeff',align='center',weight=700){
 c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei UI",sans-serif';
 c.fillText(str,x,y);
}
function spot(c,x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function surface(w,h){let a=document.createElement('canvas');a.width=w;a.height=h;return a;}
function pebble(c,x,y,s,rng){
 let h=(.5+rng()*.27)*s;
 let p=[[x-s,y],[x-s*.4,y-h],[x+s*.32,y-h*1.12],[x+s,y-h*.12],[x+s*.4,y+h*.62],[x-s*.38,y+h*.48]];
 poly(c,p,'#61766e','#365c57',.7);
 poly(c,[p[0],p[1],p[2],[x-s*.05,y-h*.1]],'#b4ba96');
 poly(c,[p[2],p[3],p[4],[x-s*.05,y-h*.1]],'#879988');
}
function tree(c,x,y,a,rng){
 const tint=rng()>.4?['#295a4c','#458056','#76a267']:['#2c6954','#539255','#94b565'];
 c.save();c.translate(x,y);c.scale(a,a);
 poly(c,[[0,-1],[8,8],[13,7],[2,-6]],'rgba(13,51,43,.31)');
 rect(c,-1.5,-6,3,9,1,'#74583e');
 for(let j=0;j<3;j++){
  let w=8-j*1.5,b=-j*6;
  poly(c,[[-w,b],[0,b-12],[w,b],[0,b+2]],tint[0]);
  poly(c,[[-w,b],[0,b-12],[1,b-2]],tint[j===2?2:1]);
 }
 c.restore();
}
function shorePath(c,g){
 // Directed coastline loops. Right-hand turns keep touching islands separate.
 const edges=new Map(),index=(x,y)=>y*(C+1)+x;
 function add(x,y,u,v){let k=index(x,y);if(!edges.has(k))edges.set(k,[]);edges.get(k).push(index(u,v));}
 function rock(x,y){return x>=0&&x<C&&y>=0&&y<R&&g[y*C+x];}
 for(let y=0;y<R;y++)for(let x=0;x<C;x++)if(rock(x,y)){
  if(!rock(x,y-1))add(x,y,x+1,y);
  if(!rock(x+1,y))add(x+1,y,x+1,y+1);
  if(!rock(x,y+1))add(x+1,y+1,x,y+1);
  if(!rock(x-1,y))add(x,y+1,x,y);
 }
 const loops=[],pos=i=>[(i%(C+1))*D,Math.floor(i/(C+1))*D];
 for(let from of edges.keys())while(edges.get(from).length){
  let here=from,previous=null,pts=[];
  do{
   let [x,y]=pos(here),options=edges.get(here);pts.push([x,y]);let pick=0;
   if(options.length>1&&previous!==null){
    let [px,py]=pos(previous),dx=x-px,dy=y-py;
    const k=options.findIndex(q=>{let [xx,yy]=pos(q);return dx*(yy-y)-dy*(xx-x)>0;});
    if(k>=0)pick=k;
   }
   previous=here;here=options.splice(pick,1)[0];
  }while(here!==from&&pts.length<500);
  loops.push(pts);
 }
 const outline=new Path2D();
 for(let pts of loops){
  let n=pts.length;
  for(let i=0;i<n;i++){
   const [x,y]=pts[i],[a,b]=pts[(i-1+n)%n],[u,v]=pts[(i+1)%n];
   const f=.31;
   const x0=x+(a-x)*f,y0=y+(b-y)*f,x1=x+(u-x)*f,y1=y+(v-y)*f;
   if(i===0)outline.moveTo(x0,y0);else outline.lineTo(x0,y0);
   outline.quadraticCurveTo(x,y,x1,y1);
  }
  outline.closePath();
 }
 return outline;
}
function background(s){
 const canvas=surface(W*2,H*2),c=canvas.getContext('2d');c.scale(2,2);
 const rng=rand(13839+s.map.id*177);
 let water=c.createLinearGradient(120,-20,W,H+90);
 let colors=[['#226b77','#185667','#0c3b54'],['#276a80','#235371','#123251'],['#276077','#254c6b','#262f51']][s.map.id];
 colors.forEach((v,i)=>water.addColorStop(i/2,v));c.fillStyle=water;c.fillRect(0,0,W,H);
 for(let j=0;j<12;j++)spot(c,rng()*W,rng()*H,116+rng()*310,'rgba(35,211,191,.13)');
 for(let j=0;j<490;j++){
  let x=rng()*W,y=rng()*H,z=rng()*14+4;
  path(c,[[x,y],[x+z*.5,y+.9],[x+z,y-.7]],rng()<.5?'#b9f3ed25':'#093a5b42',.6+rng()*.84);
  if(j%7===0)path(c,[[x+6,y+5],[x+z,y+4]],'#a4e8ea23',.9);
 }
 for(const [x,y,w,h] of s.map.flows){
  rect(c,x*D+3,y*D+3,w*D-6,h*D-6,18,'#70e2e50d','#9ee7f330',1);
 }
 for(let i=0;i<=C;i++)path(c,[[i*D,0],[i*D,H]],i%4===0?'#b0e8ec25':'#b0e8ec12');
 for(let i=0;i<=R;i++)path(c,[[0,i*D],[W,i*D]],i%4===0?'#b0e8ec25':'#b0e8ec12');
 let init=shorePath(c,s.g);
 c.lineJoin='round';
 for(let [color,w]of [['#74e0c726',59],['#6fe6ce43',34],['#81d0ba99',17],['#d3f4d8',8]]){
  c.strokeStyle=color;c.lineWidth=w;c.stroke(init);
 }
 c.save();c.translate(0,4);c.fillStyle='#5a7564';c.fill(init);c.restore();
 c.fillStyle='#e1cc99';c.fill(init);c.save();c.clip(init);
 c.fillStyle='#88a567';c.fill(init);
 for(let i=0;i<1150;i++){
  let x=rng()*W,y=rng()*H,r=rng()*21+3;
  circle(c,x,y,r,i%3?'#bfc27557':'#57976663');
 }
 for(let [col,w] of [['#426e505a',35],['#c4bd79',23],['#d9c68b',17],['#f3deab',9]]){
  c.strokeStyle=col;c.lineWidth=w;c.stroke(init);
 }
 c.restore();
 const islands=[];
 for(let i=0;i<C*R;i++)if(s.g[i]){
  let x=(i%C)*D,y=Math.floor(i/C)*D;
  for(let j=0;j<3;j++){
   let r=rng(),ax=x+9+rng()*23,ay=y+9+rng()*21;
   islands.push({x:ax,y:ay,r,sz:.52+rng()*.49});
  }
 }
 for(let a of islands.sort((a,b)=>a.y-b.y)){
  if(a.r<.23)pebble(c,a.x,a.y,a.sz*14,rng);
  else if(a.r<.78)tree(c,a.x,a.y+6,a.sz,rng);
  else{circle(c,a.x,a.y,4,'#97ba69');circle(c,a.x+3,a.y+2,3,'#689b5f');}
 }
 for(let j=0;j<8;j++)label(c,String(j+1).padStart(2,'0'),13,18+j*80,10,'#e8f4de91');
 for(let j=0;j<13;j++)label(c,String.fromCharCode(65+j),37+j*80,H-11,10,'#e8f4de91');
 return canvas;
}
function craftGlyph(c,id,x,y,angle,scale=1,broken=false){
 const a=craft[id],ink=broken?'#818b8f':a.ink,pale=broken?'#a6adac':a.color;
 c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
 c.lineJoin='round';
 const hull=[[-20,-9],[-3,-12],[11,-9],[24,0],[11,9],[-3,12],[-20,9]];
 c.save();c.translate(-1,4);poly(c,hull,'#071f3573');c.restore();
 for(let dy of [-7,7]){
  rect(c,-24,dy-2.5,8,5,1,'#354854','#0c3240');
  rect(c,-24,dy-2,2.5,4,1,pale);
 }
 poly(c,hull,'#193947','#062636',1.8);
 poly(c,[[-19,-8],[-2,-11],[10,-8],[22,0],[10,8],[-2,11],[-19,8]],'#ecede0');
 poly(c,[[1,-10],[11,-8],[22,0],[11,8],[1,10],[6,3],[6,-3]],ink);
 poly(c,[[10,-6],[20,0],[10,6],[13,0]],pale);
 rect(c,-13,-6,18,12,3,ink,'#1b4050',1.2);
 poly(c,[[-1,-5],[4,-4],[7,0],[4,4],[-1,5],[1,0]],'#193848','#95c6c7',1);
 path(c,[[-16,-7],[-16,7]],'#3b575c',1);
 if(id===0){
  circle(c,-8,0,4.3,'#193f50','#d5f9eb',1.2);
  path(c,[[-11,2],[-6,-2],[-4,-5]],pale,1.8);circle(c,-3,-5,1.9,'#f5ffff');
 }else if(id===1){
  for(let side of [-1,1]){
   rect(c,-16,side*10-2.1,20,4.2,2,ink,'#263f45',1);
   rect(c,-13,side*10-1.25,9,2.5,1,pale);
  }
  circle(c,-7,0,5,'#f0c281','#5a5347',1.4);
  rect(c,-8,-1.8,11,3.6,1,'#434f50');
 }else{
  rect(c,-13,-6,12,12,2,'#eef5da');
  rect(c,-11.5,-1.45,9,2.9,.7,'#399466');rect(c,-8.45,-4.5,2.9,9,.7,'#399466');
 }
 c.restore();
}
function droneGlyph(c,e,t){
 c.save();c.translate(e.x,e.y);
 circle(c,2,6,17,'#102a3739');
 for(let i=0;i<3;i++){
  let a=i*TAU/3+(e.stun?0:t*.55);c.save();c.rotate(a);
  poly(c,[[0,-2],[13,-5],[16,1],[1,3]],'#5d4654','#182a3b',1.3);
  circle(c,14,0,6,'#283947','#f78772',1.6);
  arc(c,14,0,3.5,.6,'#ffae91',1.5,e.stun?1:t*8);
  c.restore();
 }
 circle(c,0,0,9,e.flash?'#fff4d5':'#bd494a','#552e3f',2);
 circle(c,0,0,4,'#ffd4a0','#7d2837',2);
 if(e.stun)label(c,'Ⅱ',0,-30,14,'#bcefff');
 rect(c,-14,24,28,4,2,'#17343e');
 rect(c,-14,24,28*e.hp/e.max,4,2,'#ff947f');c.restore();
}
function port(c,p,t){
 spot(c,p.x,p.y,122,'#4ededd74');
 circle(c,p.x,p.y,89,'#79fffa0c','#b1fbef9c',1.8);
 c.save();c.setLineDash([4,7]);c.lineDashOffset=-t*4;
 circle(c,p.x,p.y,82,null,'#ccfff7af',1.45);c.restore();
 let x=p.x-69,y=p.y;
 rect(c,x-12,y-48,22,96,3,'#806643','#233f42',2);
 for(let j=0;j<15;j++)rect(c,x-11,y-46+j*6,20,4,1,'#d4aa70');
 for(let dy of [-34,33]){
  rect(c,x-8,y+dy-5,33,10,1,'#a48359','#3e5250',1.5);
  for(let a of [0,19])circle(c,x+a,y+dy,3,'#f5d295','#6e583f',1);
 }
 circle(c,x,y,16,'#96c9c4','#174353',1.5);
 circle(c,x,y,12,'#f6eee1','#406c70',1.5);
 circle(c,x,y,9,'#367e93','#2d525c',2.5);
 circle(c,x,y,5,'#ffdda4');spot(c,x,y,18+sin(t*2)*3,'#c3ffffba');
 rect(c,p.x-34,p.y+61,68,21,8,'#123949','#8cdddb');
 label(c,'归港区',p.x,p.y+72,12,'#b5f4e8');
}
function capsule(c,p,t){
 let x=p.x,y=p.y,r=19+Math.sin(t*2+p.id)*2;
 spot(c,x,y,44,'#fecb617a');
 circle(c,x,y,r,null,'#f7d07aba',1.5);
 circle(c,x,y,14,'#294554','#ffd594',1);
 let k=y+sin(t*2+p.id)*1.3;c.save();c.translate(x,k);c.rotate(.28);
 rect(c,-8,-11,16,22,5,'#ffbf5d','#653f35',1.7);
 rect(c,-7,-5,14,10,2,'#f9f2d5');circle(c,0,0,3.3,'#367283','#533f39',.8);
 for(let yy of [-8,8])rect(c,-5,yy-1.4,10,2.8,1,'#e6863e');
 c.restore();
 if(p.progress)arc(c,x,y,25,p.progress/60,'#edffac',4.5);
 rect(c,x-18,y-45,36,19,6,'#3c3a34','#d6ad6a',1);
 label(c,String.fromCharCode(65+p.id)+' 舱',x,y-35,11,'#ffe3a8');
}
function veil(c,s){
 const v=c.canvas;c.clearRect(0,0,v.width,v.height);
 c.globalCompositeOperation='source-over';c.fillStyle='#102b4786';c.fillRect(0,0,W,H);
 c.globalCompositeOperation='destination-out';
 for(let i=0;i<s.vision.length;i++)if(s.vision[i]){
  let x=i%C*D+D/2,y=Math.floor(i/C)*D+D/2;
  spot(c,x,y,49,'rgba(0,0,0,.69)');
 }
 for(const o of s.team)if(o.hp>0){
  let r=craft[o.id].sight+(s.team[0].buff>0?139:0);
  let g=c.createRadialGradient(o.x,o.y,r*.65,o.x,o.y,r*1.18);
  g.addColorStop(0,'#111');g.addColorStop(.65,'#111e');g.addColorStop(1,'#1110');
  c.fillStyle=g;c.fillRect(o.x-r*1.2,o.y-r*1.2,r*2.4,r*2.4);
 }
 c.globalCompositeOperation='source-over';
}
function drawFlows(c,s,t){
 const sign=Math.floor(s.tick/(18*F))%2?-1:1;
 for(const [x,y,w,h,dx,dy] of s.map.flows){
  c.save();c.translate((x+w/2)*D,(y+h/2)*D);c.rotate(Math.atan2(dy*sign,dx*sign));
  const len=(dx?w:h)*D,bands=(dx?h:w);
  c.beginPath();c.rect(-len/2+10,-bands*D*.5+6,len-20,bands*D-12);c.clip();
  for(let b=0;b<bands;b++){
   let py=(b-(bands-1)*.5)*23;
   for(let j=-len/2-28;j<len/2;j+=39){
    let p=j+(t*15+13*b)%39;
    path(c,[[p-5,py-5],[p+1,py],[p-5,py+5]],'#aaf0ef75',1.7);
    path(c,[[p+2,py-5],[p+8,py],[p+2,py+5]],'#aaf0ef47',1.3);
   }
  }
  c.restore();
 }
}
const forecast=new WeakMap();
function future(s,o){
 const tag=o.way.map(q=>[q.x,q.y].join(',')).join('|');
 const memo=forecast.get(o);
 if(memo&&tag===memo.tag)return memo.points;
 const points=[[o.way[0].x,o.way[0].y]];
 for(let k=1;k<o.way.length;k++){
  const via=root.TideSim?root.TideSim.route(s.g,o.way[k-1],o.way[k]):[o.way[k]];
  for(const p of via||[])points.push([p.x,p.y]);
 }
 forecast.set(o,{tag,points});return points;
}
function course(c,o,t,s){
 if(!o.path.length)return;
 const a=craft[o.id];
 const list=[[o.x,o.y],...o.path.map(v=>[v.x,v.y])];
 c.save();path(c,list,'#152c3c85',3.7);
 c.setLineDash([7,6]);c.lineDashOffset=-t*16;path(c,list,a.color,2.2);c.restore();
 if(o.way.length>1){
  c.save();c.setLineDash([4,6]);
  path(c,future(s,o),a.color,1.65);c.restore();
 }
 o.way.forEach((q,j)=>{
  circle(c,q.x,q.y,9,'#153746d9',a.color,1.5);
  label(c,String(j+1),q.x,q.y+.2,11,a.color);
 });
}
function drawTeam(c,o,s,t){
 const a=craft[o.id],selected=s.selected.includes(o.id);
 if(selected){
  circle(c,o.x,o.y,27,a.color+'1b',a.color+'6e',1.3);
  for(let j=0;j<4;j++)arc(c,o.x,o.y,27,.09,a.color,2.1,j*PI/2+.5);
 }
 if(!o.hp){circle(c,o.x,o.y,24,'#202c36ab','#e37b67',1.4);}
 craftGlyph(c,o.id,o.x,o.y,o.dir,.935,!o.hp);
 if(o.flash)circle(c,o.x,o.y,17,'#ff81668a');
 if(!o.hp){label(c,'失能',o.x,o.y+31,13,'#ffaf93');return;}
 if(o.buff>0)arc(c,o.x,o.y,31,o.buff/(a.duration*F),a.color,2.4);
 rect(c,o.x-16,o.y-33,32,5.1,2,'#112d3d','#133549',1.1);
 rect(c,o.x-15,o.y-32,30*o.hp/a.hp,3.3,1.3,o.hp<a.hp*.3?'#ff856f':a.color);
 circle(c,o.x-21,o.y-31,8,'#133040',a.color,1);
 label(c,String(o.id+1),o.x-21,o.y-31,10,a.color);
 o.cargo.forEach((id,k)=>{
  let px=o.x+(k?9:-9);
  circle(c,px,o.y+21,8,'#f5c068','#423732',1);
  label(c,String.fromCharCode(65+id),px,o.y+21,10,'#3b352f');
 });
}
function wake(c,o,s){
 let valid=o.track.filter(p=>s.tick-p.t<30);
 if(!valid.length)return;
 for(let i=0;i<valid.length;i++){
  let p=valid[i],a=(s.tick-p.t)/30;
  if(s.tick-p.t<3)continue;
  c.save();c.globalAlpha=(1-a)*.52;
  let v=valid[i+1]||valid[i-1]||o,ang=Math.atan2(v.y-p.y,v.x-p.x);
  for(let dir of [-1,1]){
   let m=(6+9*a)*dir;
   circle(c,p.x+m*sin(ang),p.y-m*cos(ang),1.4+2*a,'#deffff');
  }
  c.restore();
 }
}
function warning(c,e,t){
 const m=e.mark,f=1-e.charge/36;
 c.save();c.setLineDash([3,4]);path(c,[[e.x,e.y],[m.x,m.y]],'#ff8a6a',1.5);c.restore();
 circle(c,m.x,m.y,59,'#ff593329','#ff8b75',1.8);
 circle(c,m.x,m.y,46*(1-f)+6,null,'#ffab7ab8',2.2);
 arc(c,m.x,m.y,59,f,'#ffdf9c',3);
 path(c,[[m.x-9,m.y],[m.x+9,m.y]],'#ff796b',2);path(c,[[m.x,m.y-9],[m.x,m.y+9]],'#ff796b',2);
}
function effect(c,p,f){
 c.save();c.globalAlpha=Math.max(0,1-f);
 if(p.kind==='ray'){
  let a=[p.x,p.y],b=[p.b.x,p.b.y];path(c,[a,b],p.color+'69',5);path(c,[a,b],'#fffde6',1.55);
  circle(c,...b,4,p.color);
 }else{
  circle(c,p.x,p.y,p.r*(.23+f*.77),null,p.color,3-f*2);
  if(p.kind==='splash'||p.kind==='hit')for(let j=0;j<11;j++){
   const theta=TAU*j/11,m=p.r*(.25+f*(.45+(j%3)*.14));
   circle(c,p.x+m*cos(theta),p.y+m*sin(theta),2.7-f*2,j%2?p.color:'#fff7dc');
  }
 }
 c.restore();
}
function renderer(canvas,s){
 const c=canvas.getContext('2d'),map=background(s);
 let mist=surface(W,H),m=mist.getContext('2d'),last=-1;
 function size(){
  const scale=Math.min(2,Math.max(1,Math.round(canvas.getBoundingClientRect().width/W*(window.devicePixelRatio||1)*10)/10));
  if(canvas.width!==Math.round(W*scale)||canvas.height!==Math.round(H*scale)){
   canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
  }
 }
 size();
 function draw(view={}){
  const t=s.tick/F;
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  c.clearRect(0,0,W,H);c.drawImage(map,0,0,W,H);
  drawFlows(c,s,t);
  if(s.vision){
   if(last<0||s.tick-last>=3){veil(m,s);last=s.tick;}
   c.drawImage(mist,0,0);
  }
  port(c,s.home,t);
  for(const o of s.team){
   if(o.buff>0&&o.id===1){circle(c,o.x,o.y,155,'#ffca7715','#ffcf83bc',1.8);arc(c,o.x,o.y,152,.3,'#ffcf83',2.5,t);}
   if(o.buff>0&&o.id===0){let r=45+(s.tick%62)/62*225;circle(c,o.x,o.y,r,null,'#b3faff69',1.8);}
   wake(c,o,s);
  }
  for(const o of s.team)if(s.selected.includes(o.id)&&o.hp)course(c,o,t,s);
  for(const p of s.pods)if(p.mode==='sea')capsule(c,p,t);
  for(const e of s.guards)if(e.hp){
   if(e.mark)warning(c,e,t);
   if(!e.visible)continue;
   droneGlyph(c,e,t);
   if(s.team.some(o=>o.focus===e.id&&o.hp>0))for(let k=0;k<4;k++)arc(c,e.x,e.y,29,.11,'#ffe4aa',3,.45+k*PI/2);
  }
  for(const o of s.team)drawTeam(c,o,s,t);
  for(const p of s.fx)effect(c,p,Math.max(0,(s.tick-p.born)/p.ttl));
  if(view.box){
   const a=view.box.start,b=view.box.end;
   rect(c,Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(a.x-b.x),Math.abs(a.y-b.y),3,'#c1f9d12b','#d7ffe5',1.6);
  }
  if(view.hover&&view.hover.x>=0){
   let q=view.hover;
   if(view.over)circle(c,q.x,q.y,33,null,'#fcf7ca',1.1);
   else if(!view.box){
    for(let j=0;j<4;j++)arc(c,q.x,q.y,8,.095,'#d8fbefad',1.4,j*PI/2+.5);
   }
  }
  let x=W-34,y=36;
  circle(c,x,y,23,'#0e2e47a6','#d3e6db66',1.3);
  poly(c,[[x,y-12],[x+6,y+8],[x,y+5],[x-6,y+8]],'#e8f0db');
  poly(c,[[x,y-12],[x+6,y+8],[x,y+5]],'#ffbe71');
  label(c,'N',x,y-18,9,'#d7f1e3');
 }
 return {draw,size};
}
root.TidePaint={craftGlyph,background,renderer};
})(globalThis);
