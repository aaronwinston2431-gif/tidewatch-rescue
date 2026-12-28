/* Tidewatch | starter prototype. No dependence on the reference implementation. */
(()=>{
'use strict';
const T=TideChart,A=TidePaint,map=T.charts[0];
const canvas=document.querySelector('canvas'), info=document.getElementById('prompt');
const state={map,g:T.gridFor(map),home:T.point(map.home),tick:0,selected:[0],guards:[],fx:[],
 pods:map.pods.map((p,id)=>({id,...T.point(p),mode:'sea',progress:0})),
 team:T.craft.map((v,id)=>({id,...T.point([[3,8],[2,7],[2,9]][id]),hp:v.hp,dir:0,path:[],way:[],track:[],cargo:[]}))};
const painter=A.renderer(canvas,state),buttons=[];
function pick(k){
 state.selected=[k];
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===k)));
 info.textContent='当前试航　'+T.craft[k].name+'　·　点水面试航，当前版本不绕礁。';
}
for(let a of T.craft){
 let b=document.createElement('button');b.textContent=a.name;b.onclick=()=>pick(a.id);
 document.getElementById('tools').append(b);buttons.push(b);
}
pick(0);
canvas.addEventListener('pointerdown',e=>{
 const z=canvas.getBoundingClientRect(),x=(e.clientX-z.left)*T.width/z.width,y=(e.clientY-z.top)*T.height/z.height;
 const near=state.team.find(o=>Math.hypot(o.x-x,o.y-y)<22);
 if(near){pick(near.id);return;}
 let o=state.team[state.selected[0]];
 o.path=[{x,y}];o.way=o.path;
 info.textContent='沿直线行驶中…';
});
function open(x,y){
 for(let a of [-10,10])for(let b of [-10,10]){
  let i=Math.floor((x+a)/T.cell),j=Math.floor((y+b)/T.cell);
  if(i<0||i>=T.cols||j<0||j>=T.rows||state.g[j*T.cols+i])return false;
 }
 return true;
}
function update(){
 state.tick++;
 for(let o of state.team)if(o.path.length){
  let end=o.path[0],dx=end.x-o.x,dy=end.y-o.y,d=Math.hypot(dx,dy);
  let f=d?Math.min(1,T.craft[o.id].speed/T.fps/d):1;
  if(!open(o.x+dx*f,o.y+dy*f)){
   o.path.length=0;info.textContent='前方有礁石或海图边界。请改点水面，或实现寻路。';continue;
  }
  o.x+=dx*f;o.y+=dy*f;o.dir=Math.atan2(dy,dx);
  if(f===1){o.path.length=0;info.textContent='抵达。可切换船只继续试航。';}
 }
}
let mark=performance.now(),left=0;
function draw(t){
 left+=Math.max(0,Math.min(150,t-mark))*T.fps/1000;mark=t;
 while(left>=1){update();left--;}
 painter.draw();requestAnimationFrame(draw);
}
window.addEventListener('resize',painter.size);requestAnimationFrame(draw);
})();
