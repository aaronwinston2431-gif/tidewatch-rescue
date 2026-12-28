/* Player controller. Real-time rendering is deliberately separate from order simulation. */
(()=>{
'use strict';
const M=TideSim,T=TideChart,A=TidePaint,$=id=>document.getElementById(id);
const board=$('map'), book=$('guide'), key='tidewatch.v1.best';
let state,painter,view={},drag=null,multi=false,chain=false,last=0,dt=0,dirty=true,autoContinue=false;
let toastUntil=0,uiStamp='',unlocked=true;
const pad=n=>String(n).padStart(2,'0');
const minutes=n=>pad(Math.floor(n/60))+':'+pad(n%60);
const active=()=>state.stage==='run',finished=()=>['won','lost'].includes(state.stage);
const selected=()=>state.selected.filter(k=>state.team[k].hp>0);
function readScores(){
 let a=[0,0,0];
 try{
  let v=JSON.parse(localStorage.getItem(key)||'[]');
  if(Array.isArray(v))a=a.map((_,j)=>Number.isInteger(v[j])&&v[j]>=0&&v[j]<=3?v[j]:0);
 }catch{unlocked=false;}
 return a;
}
let scores=readScores();
function remember(s){
 if(s.stars>scores[s.map.id]){
  scores[s.map.id]=s.stars;
  try{localStorage.setItem(key,JSON.stringify(scores));}catch{unlocked=false;}
 }
}
function cancelToast(){$('toast').hidden=true;toastUntil=0;}
function toast(text){
 $('toast').textContent=text;$('toast').hidden=false;toastUntil=performance.now()+1650;
}
function assign(c){
 const yes=M.command(state,c);
 if(!yes){
  if(c.kind==='skill')toast('行动中且冷却完成后才能使用');
  else if(!selected().length)toast('请先选择有动力的艇');
  else if(c.kind==='move')toast('航点已满或无法抵达');
  return false;
 }
 dirty=true;panel();return true;
}
function crew(k,add){
 let ids=state.selected;
 if(!state.team[k]?.hp){toast('该艇失能，靠近后用白鹭抢修');return;}
 assign({kind:'select',ids:add?(ids.includes(k)?ids.filter(x=>x!==k):ids.concat(k)):[k]});
}
function chooseAll(){assign({kind:'select',ids:state.team.filter(x=>x.hp>0).map(x=>x.id)});}
function play(){
 if(finished())return;
 cancelToast();assign({kind:state.stage==='ready'?'start':'pause'});dt=0;last=performance.now();
}
function signal(mode){
 const el=$(mode);let next=mode==='chain'?!chain:!multi;
 if(mode==='chain')chain=next;else multi=next;
 el.setAttribute('aria-pressed',String(next));
 if(next)toast(mode==='chain'?'追加开启，再点一次结束追加':'多选开启，点艇或舰卡加入和移除');
}
function order(p,extra,idSet){
 assign({kind:'move',x:p.x,y:p.y,append:extra,ids:idSet});
}
function startMap(n){
 state=M.create(n);drag=null;view={};multi=false;chain=false;
 $('multi').setAttribute('aria-pressed','false');$('chain').setAttribute('aria-pressed','false');
 $('missionName').textContent=state.map.name;
 $('zone').textContent=state.map.sector;$('climate').textContent=state.map.weather;
 $('missionNo').textContent='行动 '+pad(n+1)+' / 03';$('brief').textContent=state.map.intro;
 $('result').hidden=true;cancelToast();
 for(let [i,b]of [...$('missions').children].entries())b.setAttribute('aria-pressed',String(i===n));
 $('cargo').replaceChildren();
 for(const p of state.pods){
  let b=document.createElement('button');b.id='pod'+p.id;
  b.addEventListener('click',()=>{
   if(p.mode==='sea')order(p,chain);
   else if(p.mode==='tow')order(state.home,false,[p.carrier]);
  });
  $('cargo').append(b);
 }
 dt=0;last=performance.now();uiStamp='';dirty=true;panel();
 painter=A.renderer(board,state);painter.draw(view);
}
function crewCard(a){
 const slot=document.createElement('div');slot.className='card';slot.id='card'+a.id;slot.style.setProperty('--ship',a.color);
 slot.innerHTML='<button class="ship" id="ship'+a.id+'" aria-label="选择'+a.name+'"><canvas width="92" height="88"></canvas>'+
  '<span><span class="title"><b>'+(a.id+1)+' '+a.name+'</b><span>'+a.role+'</span></span>'+
  '<span class="meter"><i></i></span><span class="detail"><span class="hp"></span><span class="load"></span></span></span></button>'+
  '<button class="skill" id="skill'+a.id+'" title="'+a.hint+'">'+a.skill+' <b>'+a.key+'</b><span></span></button>';
 const g=slot.querySelector('canvas').getContext('2d');
 A.craftGlyph(g,a.id,46,44,-.51,1.7);
 slot.querySelector('.ship').addEventListener('click',e=>crew(a.id,e.shiftKey||multi));
 slot.querySelector('.skill').addEventListener('click',()=>assign({kind:'skill',id:a.id}));
 $('cards').append(slot);
 let li=document.createElement('li');li.textContent=a.key+' '+a.name+' · '+a.skill+'，冷却 '+a.cooldown+' 秒。'+a.hint;
 $('skills').append(li);
}
function panel(){
 const s=state,ended=finished(),running=active();
 const seconds=Math.ceil((s.limit-s.tick)/T.fps);
 $('clock').textContent=minutes(seconds);$('clock').classList.toggle('urgent',seconds<20);
 $('tide').textContent='潮向 '+(Math.floor(s.tick/(T.fps*18))%2?'Ⅱ':'Ⅰ')+' · '+(18-Math.floor(s.tick/T.fps)%18)+' 秒后换向';
 $('selection').textContent='已选 '+selected().length+' / '+s.team.filter(x=>x.hp).length;
 $('best').textContent='最佳 '+('★'.repeat(scores[s.map.id])+'☆'.repeat(3-scores[s.map.id]));
 $('amount').textContent=s.delivered+' / '+s.pods.length;
 $('pauseFlag').hidden=s.stage!=='paused';
 $('play').textContent=running?'暂停规划':s.stage==='paused'?'继续行动':ended?'行动结束':'开始行动';
 $('play').disabled=ended;$('rate').textContent=s.rate+'×';
 for(let id of ['all','multi','chain','stop','rate'])$(id).disabled=ended;
 for(let o of s.team){
  let a=T.craft[o.id],el=$('card'+o.id),picked=s.selected.includes(o.id)&&o.hp>0;
  el.classList.toggle('selected',picked);$('ship'+o.id).setAttribute('aria-pressed',String(picked));
  $('ship'+o.id).disabled=!o.hp||ended;
  let bar=el.querySelector('.meter i');
  bar.style.width=(100*o.hp/a.hp)+'%';bar.style.background=o.hp<a.hp*.3?'#ff8872':a.color;
  el.querySelector('.hp').textContent=o.hp?o.hp+' / '+a.hp:'已失能';
  el.querySelector('.load').textContent='舱 '+o.cargo.length+'/2';
  const b=$('skill'+o.id);
  b.disabled=!running||!o.hp||o.cd>0;
  b.querySelector('span').textContent=!o.hp?'失能':o.buff>0?'生效 '+Math.ceil(o.buff/30)+'s':o.cd>0?'冷却 '+Math.ceil(o.cd/30)+'s':'就绪';
 }
 for(let p of s.pods){
  const b=$('pod'+p.id),ch=String.fromCharCode(65+p.id);
  b.dataset.place=p.mode;
  b.textContent=ch+' '+(p.mode==='sea'?p.progress?Math.floor(p.progress*100/60)+'%':'待接':p.mode==='tow'?'返港':'已收');
  b.disabled=ended||p.mode==='home';
  b.title=p.mode==='sea'?'派选中的艇前往 '+ch+' 舱':p.mode==='tow'?'让搭载 '+ch+' 舱的'+T.craft[p.carrier].name+'返港':'已经入库';
 }
 const n=s.notices[0];
 let copy;
 if(ended)copy=s.reason;
 else if(s.stage==='ready')copy='默认已全选。点舱布置航线，再开始行动。';
 else if(s.stage==='paused')copy='时间停止。可改航线、选艇和指定集火目标。';
 else if(n&&s.tick-n.tick<125)copy=n.text;
 else if(s.delivered===s.pods.length)copy='观测舱已入库，所有有动力的艇请回港。';
 else if(s.team.some(o=>o.cargo.length))copy='点标有“返港”的舱按钮，载舱的艇会单独返回。';
 else copy='点金色观测舱，停稳后接驳。Q 声呐可干扰巡逻机。';
 if(uiStamp!==copy){$('radioMessage').textContent=uiStamp=copy;}
 if(ended&&$('result').hidden)finish();
}
function finish(){
 cancelToast();remember(state);
 const s=state,win=s.stage==='won',n=s.map.id;
 $('endBadge').textContent=s.map.name+'  /  '+(win?'行动成功':'行动中断');
 $('endTitle').textContent=s.reason;
 $('stars').textContent='★'.repeat(s.stars)+'☆'.repeat(3-s.stars);
 $('endText').textContent='入库 '+s.delivered+'/'+s.pods.length+'　耗时 '+minutes(Math.ceil(s.tick/30))+'　失能 '+s.lost+' 次';
 $('endHint').textContent=win?(s.stars===3?'全艇归来，航标网络已恢复。':'试试全程不失能，并保留 30% 的潮窗。'):(s.lost?'红圈锁定后立即移动，开启屏障减少伤害。':'可点舱按钮直接前往，接舱后再返港。');
 if(!unlocked)$('endHint').textContent+=' 成绩仅在当前页面保留。';
 $('best').textContent='最佳 '+('★'.repeat(scores[n])+'☆'.repeat(3-scores[n]));
 $('next').hidden=!win;$('next').textContent=n===2?'回到首关':'下一海域 →';
 $('result').hidden=false;dirty=true;
}
function pointer(e){
 let box=board.getBoundingClientRect();
 return {x:Math.min(T.width-1,Math.max(0,(e.clientX-box.left)*T.width/box.width)),
 y:Math.min(T.height-1,Math.max(0,(e.clientY-box.top)*T.height/box.height))};
}
function near(list,p,max){
 return list.filter(x=>M.within(x,p,max)).sort((a,b)=>M.dist(a,p)-M.dist(b,p))[0];
}
function target(p,loose){
 return near(state.team.filter(o=>o.hp),p,loose?32:23);
}
function tap(p,e,meta){
 const useTouch=e.pointerType==='touch';
 if(!meta.right){
  const unit=target(p,useTouch);
  if(unit){crew(unit.id,multi||meta.shift);return;}
  const foe=near(state.guards.filter(g=>g.visible),p,useTouch?30:21);
  if(foe){assign({kind:'focus',id:foe.id});return;}
 }
 let pod=near(state.pods.filter(p=>p.mode==='sea'),p,useTouch?37:26);
 order(pod||(M.within(state.home,p,useTouch?70:42)?state.home:p),chain||meta.shift);
}
board.addEventListener('contextmenu',e=>e.preventDefault());
board.addEventListener('pointerdown',e=>{
 if(finished()||drag||!e.isPrimary||![0,2].includes(e.button))return;
 e.preventDefault();let p=pointer(e);
 drag={id:e.pointerId,start:p,right:e.button===2,shift:e.shiftKey};board.setPointerCapture(e.pointerId);
});
board.addEventListener('pointermove',e=>{
 let p=pointer(e);
 if(drag&&drag.id===e.pointerId&&!drag.right&&M.dist(p,drag.start)>12){
  view.box={start:drag.start,end:p};view.hover=null;
 }else if(e.pointerType!=='touch'){
  let u=target(p,false)||near(state.guards.filter(g=>g.visible),p,21);
  view.hover=u||p;view.over=!!u;
 }
 dirty=true;
});
board.addEventListener('pointerup',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 let p=pointer(e),meta=drag,a=drag.start;drag=null;
 if(view.box){
  let keys=state.team.filter(o=>o.hp>0&&(o.x-a.x)*(o.x-p.x)<=0&&(o.y-a.y)*(o.y-p.y)<=0).map(o=>o.id);
  if(keys.length)assign({kind:'select',ids:meta.shift||multi?state.selected.concat(keys):keys});
 }else tap(p,e,meta);
 view.box=null;dirty=true;
});
board.addEventListener('pointercancel',()=>{drag=null;view.box=null;dirty=true;});
board.addEventListener('pointerleave',()=>{view.hover=null;dirty=true;});
T.charts.forEach(m=>{
 let b=document.createElement('button');b.innerHTML='<b>'+pad(m.id+1)+'</b>'+m.name;
 b.id='mission'+m.id;b.addEventListener('click',()=>{if(state.map.id!==m.id)startMap(m.id);});$('missions').append(b);
});
for(let a of T.craft)crewCard(a);
$('rate').onclick=()=>assign({kind:'rate',value:state.rate===2?1:2});
$('all').onclick=chooseAll;
$('multi').onclick=()=>signal('multi');$('chain').onclick=()=>signal('chain');
$('stop').onclick=()=>assign({kind:'stop'});$('play').onclick=play;
$('reset').onclick=$('retry').onclick=()=>startMap(state.map.id);
$('next').onclick=()=>startMap((state.map.id+1)%3);
$('how').onclick=()=>{autoContinue=active();if(autoContinue)play();book.showModal();};
$('doneHelp').onclick=()=>book.close();
book.addEventListener('close',()=>{if(autoContinue&&!document.hidden&&state.stage==='paused')play();autoContinue=false;});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&active()){play();autoContinue=false;}last=performance.now();dt=0;
});
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||book.open||finished())return;
 const k=e.key.toUpperCase();
 if(e.code==='Space'){e.preventDefault();play();return;}
 if(['1','2','3'].includes(k))crew(Number(k)-1,e.shiftKey);
 else if(k==='A')chooseAll();
 else if(k==='S')assign({kind:'stop'});
 else if(['Q','W','E'].includes(k))assign({kind:'skill',id:['Q','W','E'].indexOf(k)});
});
function frame(now){
 const span=Math.max(0,Math.min((now-last)/1000,.2));last=now;
 if(active()){
  dt+=span*state.rate*T.fps;
  const n=Math.floor(dt);dt-=n;
  if(n>0){M.step(state,n);dirty=true;if(state.tick%4<n||finished())panel();}
 }
 if(toastUntil&&now>=toastUntil)cancelToast();
 if(dirty){painter.draw(view);dirty=false;}
 requestAnimationFrame(frame);
}
window.addEventListener('resize',()=>{painter.size();dirty=true;});
startMap(0);requestAnimationFrame(frame);
// Observation only. Testers can inspect an ordinary play session without mutating it.
window.TideView=Object.freeze({read:()=>M.digest(state),orders:()=>JSON.parse(JSON.stringify(state.orders))});
})();
