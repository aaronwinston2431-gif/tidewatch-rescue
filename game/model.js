/* TIDEWATCH. Fixed time model with a public order interface. No rendering or file access. */
(function(root,factory){
  if(typeof module!=='undefined' && module.exports)module.exports=factory(require('../shared/chart.js'));
  else root.TideSim=factory(root.TideChart);
})(typeof globalThis==='object'?globalThis:this, function(T){
'use strict';
const {cols:C,rows:R,cell:D,width:W,height:H,point,charts,craft,fps:F}=T;
const N=C*R, hypot=Math.hypot, sq=x=>x*x, d2=(a,b)=>sq(a.x-b.x)+sq(a.y-b.y);
const dist=(a,b)=>Math.sqrt(d2(a,b)), within=(a,b,r)=>d2(a,b)<=r*r, clamp=(x,l,h)=>Math.max(l,Math.min(x,h));
const copy=v=>({x:v.x,y:v.y}), rawCell=(x,y)=>y*C+x, center=i=>point([i%C,Math.floor(i/C)]);
const at=p=>rawCell(Math.floor(p.x/D),Math.floor(p.y/D));
const directions=[[0,-1],[1,0],[0,1],[-1,0],[-1,-1],[1,-1],[1,1],[-1,1]];
const inBounds=(x,y)=>x>=0&&y>=0&&x<C&&y<R;
function sea(grid,x,y){return inBounds(x,y)&&!grid[rawCell(x,y)];}
function valid(p){return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.y);}
function clearPoint(g,p,r=0){
 if(!valid(p)||p.x<r||p.x>=W-r||p.y<r||p.y>=H-r)return false;
 const ax=Math.floor((p.x-r)/D),bx=Math.floor((p.x+r)/D);
 const ay=Math.floor((p.y-r)/D),by=Math.floor((p.y+r)/D);
 for(let y=ay;y<=by;y++)for(let x=ax;x<=bx;x++)if(!sea(g,x,y)){
  let qx=clamp(p.x,x*D,(x+1)*D),qy=clamp(p.y,y*D,(y+1)*D);
  if(sq(qx-p.x)+sq(qy-p.y)<=r*r)return false;
 }
 return true;
}
// Integer cells at a diagonal pinch must both be open. Sampling with a clearance
// radius also protects the eased sections that join two grid nodes.
function straight(g,a,b,r=1){
 const count=Math.max(1,Math.ceil(dist(a,b)/5));
 for(let k=0;k<=count;k++){
  const f=k/count;
  if(!clearPoint(g,{x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f},r))return false;
 }
 return true;
}
function closest(g,p,count=1,from=null){
 if(!valid(p))return [];
 const q={x:clamp(p.x,0,W),y:clamp(p.y,0,H)}, choices=[];
 for(let i=0;i<N;i++)if(!g[i]){
  const pos=center(i);choices.push({pos,d:d2(q,pos),n:i});
 }
 choices.sort((a,b)=>a.d-b.d||a.n-b.n);
 const answer=[];
 for(let c of choices){
  if(!from||route(g,from,c.pos)!==null)answer.push(c.pos);
  if(answer.length>=count)break;
 }
 return answer;
}
// A* with octile lower bound, deterministic tie breaking, and post smoothing.
function route(g,a,b){
 if(!clearPoint(g,a,10)||!clearPoint(g,b,10))return null;
 if(straight(g,a,b,11))return [copy(b)];
 const first=at(a),goal=at(b);
 const parent=new Int16Array(N).fill(-1),cost=new Float64Array(N).fill(Infinity);
 const open=[first],seen=new Uint8Array(N),queued=new Uint8Array(N);
 const hx=goal%C,hy=Math.floor(goal/C),score=new Float64Array(N);
 queued[first]=1;cost[first]=score[first]=0;
 while(open.length){
  let best=0;
  for(let k=1;k<open.length;k++){
   let i=open[k],j=open[best];
   if(score[i]<score[j]||(score[i]===score[j]&&cost[i]>cost[j]))best=k;
  }
  const cur=open[best],tail=open.pop();
  if(best<open.length)open[best]=tail;
  queued[cur]=0;seen[cur]=1;
  if(cur===goal){
   const path=[];
   for(let i=cur;i>=0;i=parent[i])path.unshift(center(i));
   if(dist(path.at(-1),b)>.01)path.push(copy(b));
   const simple=[];let start=a;
   for(let j=0;j<path.length;){
    let k=path.length-1;
    while(k>j&&!straight(g,start,path[k],11))k--;
    if(!straight(g,start,path[k],10))return null;
    start=path[k];simple.push(start);j=k+1;
   }
   return simple;
  }
  const x=cur%C,y=Math.floor(cur/C);
  for(const [dx,dy] of directions){
   if(!sea(g,x+dx,y+dy)||dx&&dy&&(!sea(g,x+dx,y)||!sea(g,x,y+dy)))continue;
   const i=rawCell(x+dx,y+dy),v=cost[cur]+(dx&&dy?14:10);
   if(seen[i]||v>=cost[i])continue;
   parent[i]=cur;cost[i]=v;
   const u=Math.abs(x+dx-hx),t=Math.abs(y+dy-hy);
   score[i]=v+10*Math.max(u,t)+4*Math.min(u,t);
   if(!queued[i]){open.push(i);queued[i]=1;}
  }
 }
 return null;
}
function place(g,a,p) {
 const snap=clearPoint(g,p,12)&&route(g,a,p)!==null;
 return snap?copy(p):closest(g,p,1,a)[0];
}
// Exhaustive minimum travel for a fleet of at most three craft. The first slot
// is always the nominated point. Remaining slots are mutually separated.
function formation(g,team,goal,append){
 if(!team.length||!valid(goal))return [];
 const positions=team.map(o=>append&&o.way.length?o.way.at(-1):o);
 const target=place(g,positions[0],goal);
 if(!target)return [];
 const slots=[target];
 for(let pt of closest(g,target,12,positions[0])){
  if(slots.length===team.length)break;
  if(slots.every(q=>dist(q,pt)>=34))slots.push(pt);
 }
 let best=Infinity,take=[];
 function choose(k,order,score){
  if(k===team.length){if(score<best){best=score;take=order.slice();}return;}
  for(let i=0;i<slots.length;i++)if(!order.includes(i)){
   const extra=dist(positions[k],slots[i]);
   choose(k+1,order.concat(i),score+extra);
  }
 }
 choose(0,[],0);
 return take.map(j=>copy(slots[j]));
}
function create(mapId=0){
 const map=charts[mapId]||charts[0],g=T.gridFor(map),home=point(map.home);
 const team=craft.map((cfg,k)=>({
  ...point([map.home[0]+[0,-1,-1][k],map.home[1]+[0,-1,1][k]]),id:k,
  hp:cfg.hp,dir:0,path:[],way:[],cargo:[],cd:0,buff:0,fire:0,focus:-1,
  stopped:0,flame:0,moving:false,track:[],flash:0
 }));
 const pods=map.pods.map((p,i)=>({...point(p),id:i,mode:'sea',carrier:-1,progress:0,helper:-1}));
 const guards=map.guards.map((pts,id)=>({
  ...point(pts[0]),id,dir:Math.PI,route:pts.map(point),patrol:1,path:[],mode:'patrol',
  hp:78+map.id*27,max:78+map.id*27,stun:0,lock:-1,reload:7+id*4,
  repl:0,mark:null,charge:0,moving:false,flash:0,track:[],visible:false
 }));
 const state={map,g,home,team,pods,guards,tick:0,limit:map.limit*F,stage:'ready',rate:1,
  vision:new Uint8Array(N),lost:0,delivered:0,kills:0,reason:'',stars:0,
  events:[],fx:[],orders:[],notices:[],tally:{field:[0,0,0],focus:0,moves:0,repairs:0},
  selected:[0,1,2]};
 scan(state);return state;
}
function note(s,text,kind='info'){
 s.notices.unshift({tick:s.tick,text,kind});
 if(s.notices.length>3)s.notices.pop();
}
function emit(s,kind,p,ttl,extra={}){
 s.fx.push({kind,...copy(p),born:s.tick,ttl,...extra});
 if(s.fx.length>128)s.fx.shift();
}
function log(s,type,extra={}){
 s.events.push({tick:s.tick,type,...extra});
 if(s.events.length>400)s.events.shift();
}
function current(s,p){
 const sign=Math.floor(s.tick/(F*18))%2?-1:1;
 for(const [x,y,w,h,dx,dy] of s.map.flows){
  if(p.x>=x*D&&p.x<(x+w)*D&&p.y>=y*D&&p.y<(y+h)*D)return {x:dx*sign,y:dy*sign};
 }
 return {x:0,y:0};
}
function speed(s,o,dx,dy){
 const tide=current(s,o);
 return craft[o.id].speed*(1-.16*o.cargo.length)*(1+.32*(tide.x*dx+tide.y*dy));
}
function detected(s,p){
 return s.team.some(o=>o.hp>0&&within(o,p,craft[o.id].sight+(s.team[0].buff>0?139:0)));
}
function scan(s){
 const v=s.vision;
 for(let i=0;i<N;i++)v[i]=detected(s,center(i))?2:(v[i]?1:0);
 for(const e of s.guards)e.visible=e.hp>0&&detected(s,e);
}
function nextPath(s,o){
 o.path=o.way.length?route(s.g,o,o.way[0])||[]:[];
 if(o.way.length&&!o.path.length)o.way.shift();
}
function advance(s,o,isShip){
 o.moving=false;
 if(!o.path.length)return;
 const dest=o.path[0],span=dist(dest,o),dx=span?(dest.x-o.x)/span:0,dy=span?(dest.y-o.y)/span:0;
 const stride=(isShip?speed(s,o,dx,dy):41+s.map.id*7)/F;
 if(span>.0001){
  o.dir=Math.atan2(dy,dx);
  o.moving=true;
  if(s.tick%3===0){o.track.unshift({...copy(o),t:s.tick});if(o.track.length>10)o.track.pop();}
 }
 if(span<=stride+.0001){
  o.x=dest.x;o.y=dest.y;o.path.shift();
  if(isShip&&!o.path.length){o.way.shift();nextPath(s,o);}
 }else{o.x+=dx*stride;o.y+=dy*stride;}
}
function shielded(s,p){const b=s.team[1];return b.hp>0&&b.buff>0&&within(b,p,155);}
function disable(s,o){
 o.hp=0;o.path=[];o.way=[];o.moving=false;o.buff=0;o.focus=-1;s.lost++;
 for(let id of o.cargo){
  let pod=s.pods[id];Object.assign(pod,copy(o),{mode:'sea',carrier:-1,progress:0,helper:-1});
 }
 o.cargo.length=0;
 for(let pod of s.pods)if(pod.helper===o.id){pod.helper=-1;pod.progress=0;}
 log(s,'down',{id:o.id});emit(s,'splash',o,24,{r:54,color:'#ff905c'});
 note(s,craft[o.id].name+' 失能，靠近后用抢修恢复。','warn');
}
function hurt(s,o,amount){
 if(o.hp<=0)return 0;
 const loss=Math.min(o.hp,shielded(s,o)?Math.round(amount*.25):amount);
 o.hp-=loss;o.flash=6;
 emit(s,'hit',o,17,{r:19,color:'#ff826f'});
 if(o.hp<=0)disable(s,o);
 return loss;
}
function skill(s,k){
 const o=s.team[k];if(!o||o.hp<=0||o.cd>0)return false;
 o.cd=craft[k].cooldown*F;o.buff=craft[k].duration*F;s.tally.field[k]++;
 if(k===0){
  for(const e of s.guards)if(e.hp>0&&within(e,o,265)){
   e.stun=4*F;e.mode='stun';e.charge=0;e.mark=null;e.path=[];e.repl=0;e.moving=false;
  }
  scan(s);note(s,'声呐已开启，邻近巡逻机暂停 4 秒。');
 }else if(k===1)note(s,'屏障生效 7 秒，保持在橙色圈内。');
 else{
  let restored=0;
  for(const ally of s.team)if(within(o,ally,145)){
   if(!ally.hp){ally.hp=42;ally.stopped=0;restored++;s.tally.repairs++;}
   else ally.hp=Math.min(craft[ally.id].hp,ally.hp+48);
  }
  note(s,restored?'已重启 '+restored+' 艘友艇。':'抢修完毕，范围内友艇恢复动力。');scan(s);
 }
 emit(s,'field',o,28,{r:[265,155,145][k],color:craft[k].color});
 log(s,'skill',{id:k});return true;
}
function command(s,c){
 if(!c||typeof c.kind!=='string'||['won','lost'].includes(s.stage))return false;
 const ids=Array.isArray(c.ids)?Array.from(new Set(c.ids.filter(i=>Number.isInteger(i)&&i>=0&&i<=2))).sort():s.selected;
 const team=ids.map(i=>s.team[i]).filter(o=>o.hp>0);
 let ok=true,record={kind:c.kind};
 switch(c.kind){
 case 'start':
  if(s.stage!=='ready')return false;
  s.stage='run';break;
 case 'pause':
  if(!['run','paused'].includes(s.stage))return false;
  s.stage=s.stage==='run'?'paused':'run';break;
 case 'rate':
  if(![1,2].includes(c.value))return false;
  s.rate=c.value;record.value=c.value;break;
 case 'select':
  if(!Array.isArray(c.ids))return false;
  s.selected=ids.slice();record.ids=ids.slice();break;
 case 'skill':
  if(s.stage!=='run'||!Number.isInteger(c.id)||!skill(s,c.id))return false;
  record.id=c.id;break;
 case 'stop':
  if(!team.length)return false;
  for(const o of team){o.way=[];o.path=[];o.moving=false;o.focus=-1;}
  record.ids=ids.slice();break;
 case 'focus':{
  const foe=s.guards[c.id];
  if(!Number.isInteger(c.id)||!team.length||!foe||foe.hp<=0||!foe.visible)return false;
  for(const o of team)o.focus=foe.id;
  record.ids=ids.slice();record.id=foe.id;s.tally.focus++;
  note(s,'优先反制巡逻机 '+(c.id+1)+'，接近射程后生效。');break;
 }
 case 'move':{
  if(!team.length||!valid(c)||Math.abs(c.x)>1e6||Math.abs(c.y)>1e6)return false;
  const append=!!c.append;
  if(append&&team.some(o=>o.way.length>=8))return false;
  const ends=formation(s.g,team,c,append);
  if(ends.length!==team.length)return false;
  for(let i=0;i<team.length;i++){
   const o=team[i];
   if(!append){o.path=[];o.way=[];}
   o.way.push(ends[i]);o.stopped=0;
   if(o.way.length===1)nextPath(s,o);
  }
  s.tally.moves++;record={kind:'move',ids:ids.slice(),x:c.x,y:c.y,append};
  emit(s,'target',ends[0],23,{color:'#dff7c3',r:27});break;
 }
 default:ok=false;
 }
 if(ok&&s.orders.length<5000)s.orders.push({...record,t:s.tick});
 return ok;
}
function drone(s,e){
 if(!e.hp)return;
 if(e.flash>0)e.flash--;
 if(e.stun>0){e.stun--;e.moving=false;e.mode='stun';return;}
 if(e.reload>0)e.reload--;
 if(e.repl>0)e.repl--;
 if(e.charge>0){
  e.moving=false;e.charge--;e.mode='warning';
  if(e.charge===0){
   const p=e.mark;
   emit(s,'splash',p,22,{color:'#ff906a',r:62});
   for(const o of s.team)if(o.hp>0&&within(p,o,59))hurt(s,o,28+8*s.map.id);
   e.mark=null;e.mode='recover';e.reload=66;e.repl=0;
   log(s,'burst',{id:e.id});
  }
  return;
 }
 let target=null,best=227+s.map.id*12;
 for(const o of s.team)if(o.hp>0){
  const d=dist(e,o);if(d<best&&straight(s.g,e,o,2)){best=d;target=o;}
 }
 e.lock=target?target.id:-1;
 if(target){
  e.dir=Math.atan2(target.y-e.y,target.x-e.x);
  if(best<=151&&e.reload===0){
   e.mode='warning';e.charge=36;e.mark=copy(target);e.moving=false;e.path=[];
   log(s,'warning',{id:e.id,point:copy(e.mark)});return;
  }
  if(best>121){
   e.mode='chase';
   if(!e.path.length||e.repl===0){
    e.repl=15;e.path=route(s.g,e,target)||[];
   }
  }else{e.path=[];e.mode='recover';e.moving=false;}
 }else{
  if(e.mode!=='patrol'){e.path=[];e.repl=0;}
  e.mode='patrol';
  if(!e.path.length){
   if(within(e,e.route[e.patrol],1))e.patrol=(e.patrol+1)%e.route.length;
   e.path=route(s.g,e,e.route[e.patrol])||[];
  }
 }
 advance(s,e,false);
}
function defend(s,o){
 if(!o.hp||o.fire>0)return;
 const cfg=craft[o.id];
 let mark=null,d=Infinity;
 for(const e of s.guards){
  if(!e.hp||!e.visible||!within(o,e,cfg.range)||!straight(s.g,o,e,2))continue;
  const score=e.id===o.focus?-1:dist(o,e);
  if(score<d){d=score;mark=e;}
 }
 if(!mark)return;
 o.fire=cfg.interval;o.flame=4;
 if(!o.moving)o.dir=Math.atan2(mark.y-o.y,mark.x-o.x);
 mark.hp=Math.max(0,mark.hp-cfg.hit);mark.flash=3;
 emit(s,'ray',o,5,{b:copy(mark),color:cfg.color,unit:o.id,target:mark.id});
 if(!mark.hp){
  mark.mode='offline';mark.visible=false;mark.mark=null;mark.charge=0;mark.moving=false;
  emit(s,'splash',mark,21,{color:'#ffe499',r:42});
  s.kills++;log(s,'clear',{id:mark.id});
  for(const ally of s.team)if(ally.focus===mark.id)ally.focus=-1;
 }
}
function recover(s){
 for(const p of s.pods){
  if(p.mode!=='sea')continue;
  let helper=null,best=54.001;
  for(const o of s.team)if(o.hp>0&&!o.moving&&!o.way.length&&o.cargo.length<2){
   const d=dist(o,p);if(d<best&&straight(s.g,o,p,2)){helper=o;best=d;}
  }
  if(!helper){p.helper=-1;p.progress=0;continue;}
  if(p.helper!==helper.id){p.progress=0;p.helper=helper.id;}
  p.progress++;
  if(p.progress>=2*F){
   helper.cargo.push(p.id);p.mode='tow';p.carrier=helper.id;p.helper=-1;p.progress=0;
   log(s,'tow',{pod:p.id,ship:helper.id});
   emit(s,'field',helper,19,{r:39,color:'#ffde89'});
   note(s,craft[helper.id].name+' 已接驳 '+String.fromCharCode(65+p.id)+' 舱。');
  }
 }
 for(const o of s.team)if(o.hp>0&&o.cargo.length&&within(o,s.home,89)){
  const count=o.cargo.length;
  for(const id of o.cargo){
   const p=s.pods[id];p.mode='home';p.carrier=-1;s.delivered++;
   log(s,'deliver',{pod:id,ship:o.id});
  }
  o.cargo.length=0;emit(s,'field',o,26,{r:69,color:'#b1ffc8'});
  note(s,count+' 个观测舱入库，已送达 '+s.delivered+'/'+s.pods.length+'。');
 }
}
function end(s,won,why){
 s.stage=won?'won':'lost';s.reason=why;
 s.stars=won?(1+(s.lost===0?1:0)+(s.tick*10<=s.limit*7?1:0)):0;
 log(s,'end',{state:s.stage,reason:why,stars:s.stars});
}
function tick(s){
 if(s.stage!=='run')return false;
 s.tick++;s.fx=s.fx.filter(p=>s.tick-p.born<p.ttl);
 for(const o of s.team){
  if(!o.hp)continue;
  for(const key of ['cd','buff','fire','flash','flame'])if(o[key]>0)o[key]--;
  advance(s,o,true);
  o.stopped=o.moving?0:o.stopped+1;
 }
 for(const e of s.guards)drone(s,e);
 if(s.tick%4===0)scan(s);else for(const e of s.guards)e.visible=e.hp>0&&detected(s,e);
 for(const o of s.team)defend(s,o);
 recover(s);
 const active=s.team.filter(o=>o.hp>0);
 if(!active.length)end(s,false,'全队失能');
 else if(s.delivered===s.pods.length&&active.every(o=>within(o,s.home,89)))end(s,true,'全队归港');
 else if(s.tick>=s.limit)end(s,false,'潮窗已关闭');
 return true;
}
function step(s,count=1){
 if(!Number.isInteger(count)||count<0||count>100000)return 0;
 let done=0;while(done<count&&tick(s))done++;
 return done;
}
function digest(s){
 const round=x=>Math.round(x*100)/100;
 return {map:s.map.id,tick:s.tick,stage:s.stage,stars:s.stars,delivered:s.delivered,disabled:s.lost,
   team:s.team.map(u=>[round(u.x),round(u.y),u.hp,u.cargo.join(','),u.cd,u.buff,u.way.length]),
   guards:s.guards.map(e=>[round(e.x),round(e.y),e.hp,e.mode,e.charge]),
   pods:s.pods.map(p=>[p.mode,p.carrier,p.progress])};
}
return {create,command,tick,step,route,closest,formation,straight,clearPoint,current,speed,
 scan,dist,within,shielded,detected,digest,
 testing:{hurt,defend,recover,drone,disable,skill}};
});
