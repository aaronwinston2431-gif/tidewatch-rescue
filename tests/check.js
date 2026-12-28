/* Executable acceptance checks. Works in a browser and Node without installing libraries. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&!!module.exports;
const M=node?require('../game/model.js'):root.TideSim;
const T=node?require('../shared/chart.js'):root.TideChart;
const runs=node?require('./runs.js'):root.TideRuns;
const {command:cmd,step,create,testing:probe}=M;
const spot=T.point, go=(s,p,ids,append=false)=>cmd(s,{kind:'move',x:p.x,y:p.y,ids,append});
function check(value,why='条件不成立'){if(!value)throw Error(why);}
function equal(a,b,why='不相符'){
 if(JSON.stringify(a)!==JSON.stringify(b))throw Error(why+' '+JSON.stringify(a)+' ≠ '+JSON.stringify(b));
}
function near(a,b,err=.0001){check(Math.abs(a-b)<=err,a+' ≠ '+b);}
function game(id=0,clear=false){
 let s=create(id);if(clear)s.guards=[];
 check(cmd(s,{kind:'start'}));return s;
}
function replay(r,stop=r.finish){
 const s=create(r.id);
 for(const action of r.orders){
  if(action.t>stop)break;
  step(s,action.t-s.tick);check(s.tick===action.t&&cmd(s,action),'订单不可执行 '+action.kind+' @'+action.t);
 }
 if(stop>s.tick)step(s,stop-s.tick);return s;
}
function suite(){
 const report=[];
 function run(id,name,fn){
  let note='',ok=true;
  try{note=fn()||'通过';}catch(err){note=String(err.message||err);ok=false;}
  report.push({id,name,ok,note});
 }
 run('R01','三图、起点、固定步长与速度切换',()=>{
  equal(T.fps,30);equal(T.charts.length,3);
  for(let k=0;k<3;k++){
   let s=create(k);equal(s.stage,'ready');equal(s.pods.length,k+2);
   check(!step(s,105));equal(s.tick,0);check(cmd(s,{kind:'start'}));
   check(!cmd(s,{kind:'start'}));check(cmd(s,{kind:'rate',value:2}));
   step(s,30);equal(s.tick,30);equal(s.rate,2);
   check(!cmd(s,{kind:'rate',value:5}));equal(s.rate,2);
   let other=game(k);step(other,30);equal(M.digest(s),M.digest(other));
   equal(M.digest(create(k)).tick,0);
  }
  return '3 张海图，30 步为 1 秒，相同步数结果相同';
 });
 run('R01','暂停不消耗计时，仍可规划',()=>{
  let s=game();cmd(s,{kind:'skill',id:0});step(s,24);
  check(cmd(s,{kind:'pause'}));check(go(s,s.pods[1]));
  let frozen=M.digest(s);equal(step(s,400),0);equal(M.digest(s),frozen);
  check(!cmd(s,{kind:'skill',id:1}));check(cmd(s,{kind:'pause'}));
  step(s,3);equal(s.tick,27);check(s.team.every(o=>o.moving));
 });
 run('R02','选择去重、8 航点上限与独立停止',()=>{
  let s=game();cmd(s,{kind:'select',ids:[2,0,2,-1,6]});equal(s.selected,[0,2]);
  for(let j=0;j<8;j++)check(go(s,spot([4+j%2,4+j%4]),undefined,true));
  check(!go(s,s.home,undefined,true));equal(s.team.map(t=>t.way.length),[8,0,8]);
  cmd(s,{kind:'stop',ids:[0]});equal(s.team.map(t=>t.way.length),[0,0,8]);step(s,2);
  check(s.team[2].moving&&!s.team[0].moving);
 });
 run('R03','全图连通、障碍拒绝和禁止切角',()=>{
  let a=create(),start=spot([6,6]),end=spot([10,6]);
  check(!M.straight(a.g,start,end,10));let detour=M.route(a.g,start,end);check(detour.length>1);
  let g=new Uint8Array(T.cols*T.rows).fill(1);
  g[0]=g[T.cols+1]=0;equal(M.route(g,spot([0,0]),spot([1,1])),null);
  let routes=0;
  for(let k=0;k<3;k++){
   let s=create(k);
   for(let p of s.pods.concat(s.home))for(let o of s.team){
    const steps=M.route(s.g,o,p);check(steps!==null);routes++;
   }
  }
  return routes+' 条起点至目标或回港航线，孤立对角不可达';
 });
 run('R03','点陆地自动吸附，编队泊位分离',()=>{
  let s=game(0,true);
  check(go(s,spot([8,6])));
  let slots=s.team.map(o=>o.way[0]);
  for(let a of slots)for(let b of slots)if(a!==b)check(M.dist(a,b)>=34);
  for(let n=0;n<300;n++){
   step(s,1);for(let o of s.team)check(M.clearPoint(s.g,o,9));
  }
  s.team.forEach((o,k)=>{near(M.dist(o,slots[k]),0);check(!o.moving);});
 });
 run('R03','固定种子路线回归',()=>{
  let seed=91131,total=0;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let k=0;k<3;k++){
   const s=create(k);
   const pick=()=>M.closest(s.g,{x:rnd()*T.width,y:rnd()*T.height})[0];
   for(let i=0;i<360;i++){
    let a=pick(),b=pick(),route=M.route(s.g,a,b);check(route!==null);
    for(let p of route){check(M.straight(s.g,a,p,9));a=p;}
    near(M.dist(a,b),0);total++;
   }
  }
  return total+' 条航线逐段检查 9 像素净空';
 });
 run('R04','顺流、逆流、载荷和每 18 秒换向',()=>{
  let s=game(0,true),o=s.team[0];Object.assign(o,spot([5,3]));
  let fast=M.speed(s,o,1,0),slow=M.speed(s,o,-1,0),normal=T.craft[0].speed;
  check(fast>normal&&normal>slow);step(s,539);near(M.speed(s,o,1,0),fast);
  step(s,1);near(M.speed(s,o,1,0),slow);
  o.cargo=[0];near(M.speed(s,o,1,0),slow*.84);o.cargo.push(1);near(M.speed(s,o,1,0),slow*.68);
  return [fast,normal,slow].map(n=>n.toFixed(2)).join(' / ')+' 像素每秒';
 });
 run('R05','侦察扩大视野，打断预警并独立冷却',()=>{
  let s=game(),e=s.guards[0];Object.assign(e,spot([5,7]),{charge:32,mark:{...s.home}});
  let p={x:s.home.x+324,y:s.home.y};check(!M.detected(s,p));
  check(cmd(s,{kind:'skill',id:0}));check(M.detected(s,p));
  equal(e.stun,120);equal(e.charge,0);equal(e.mark,null);
  check(!cmd(s,{kind:'skill',id:0}));equal(s.team[1].cd,0);s.guards=[];
  step(s,210);check(!M.detected(s,p));equal(s.team[0].cd,210);step(s,210);
  check(cmd(s,{kind:'skill',id:0}));
 });
 run('R05','屏障范围、失能和抢修重启',()=>{
  let s=game(0,true),o=s.team[0];
  equal(probe.hurt(s,o,40),40);check(cmd(s,{kind:'skill',id:1}));equal(probe.hurt(s,o,40),10);
  Object.assign(o,spot([5,4]));check(!M.shielded(s,o));equal(probe.hurt(s,o,40),40);
  Object.assign(o,s.home);probe.hurt(s,o,300);equal(o.hp,0);check(!cmd(s,{kind:'skill',id:0}));
  probe.hurt(s,s.team[2],100);const hp=s.team[2].hp;
  check(cmd(s,{kind:'skill',id:2}));equal(o.hp,42);equal(s.team[2].hp,hp+25);
  check(!cmd(s,{kind:'skill',id:2}));equal(s.lost,1);equal(s.tally.repairs,1);
  return '承伤 40 → 10，重启动力值 42';
 });
 run('R06','初始隐蔽、锁定集火与遮挡',()=>{
  let s=game();check(!s.guards[1].visible);check(!cmd(s,{kind:'focus',id:1}));
  const o=s.team[0];Object.assign(s.guards[0],spot([4,8]));Object.assign(s.guards[1],spot([5,8]));
  M.scan(s);check(cmd(s,{kind:'focus',id:1,ids:[0]}));
  probe.defend(s,o);equal(s.guards[0].hp,s.guards[0].max);equal(s.guards[1].hp,s.guards[1].max-10);
  Object.assign(o,spot([6,6]));Object.assign(s.guards[0],spot([10,6]));s.guards.length=1;o.fire=0;
  M.scan(s);probe.defend(s,o);equal(o.fire,0);
  let c=game();M.scan(c);let p=8*T.cols+3;equal(c.vision[p],2);
  c.team.forEach(t=>Object.assign(t,spot([22,14])));M.scan(c);equal(c.vision[p],1);
 });
 run('R06','巡航、追击、1.2 秒预警、规避和脱离',()=>{
  let s=game(),e=s.guards[0],o=s.team[0];s.guards=[e];
  for(let u of s.team)u.fire=999;
  probe.drone(s,e);equal(e.mode,'patrol');
  Object.assign(e,{x:o.x,y:o.y-203,reload:0});
  probe.drone(s,e);equal(e.mode,'chase');e.y=o.y-110;
  probe.drone(s,e);equal(e.mode,'warning');equal(e.charge,36);
  const initial=o.hp;check(go(s,spot([6,8]),[0]));step(s,35);equal(o.hp,initial);
  step(s,1);equal(o.hp,initial);equal(e.charge,0);check(s.events.some(v=>v.type==='burst'));
  s.team.forEach(t=>Object.assign(t,spot([20,13])));probe.drone(s,e);equal(e.mode,'patrol');
  let h=game(),f=h.guards[0];h.guards=[f];h.team.forEach(t=>t.fire=999);
  Object.assign(f,spot([3,6]),{reload:0});step(h,36);equal(h.team[0].hp,115);step(h,1);equal(h.team[0].hp,87);
  return '命中时扣 28，移出圈的目标不掉血';
 });
 run('R07','停稳、接驳中断、掉舱与接力归港',()=>{
  let s=game(0,true),p=s.pods[0],a=s.team[0],b=s.team[1];
  Object.assign(a,{x:p.x,y:p.y});step(s,39);equal(p.progress,39);check(go(s,spot([11,5]),[0]));step(s,2);equal(p.progress,0);
  cmd(s,{kind:'stop',ids:[0]});step(s,59);equal(p.mode,'sea');step(s,1);equal(p.mode,'tow');
  probe.hurt(s,a,300);equal(p.mode,'sea');equal(a.cargo.length,0);
  Object.assign(b,{x:a.x,y:a.y});step(s,60);equal(p.carrier,1);
  check(go(s,s.home,[1]));step(s,350);equal(p.mode,'home');equal(s.delivered,1);
  step(s,30);equal(s.delivered,1);equal(s.stage,'run');
 });
 run('R07','两舱容量与全体撤离判据',()=>{
  let s=game(1,true),a=s.team[0];Object.assign(a,spot([5,3]));
  s.pods.forEach(p=>Object.assign(p,spot([5,3])));step(s,65);
  equal(a.cargo.length,2);equal(s.pods.filter(p=>p.mode==='sea').length,1);
  const b=s.team[1];Object.assign(b,spot([5,3]));step(s,61);equal(b.cargo.length,1);
  Object.assign(s.team[2],spot([6,4]));Object.assign(a,s.home);Object.assign(b,s.home);
  step(s,1);equal(s.delivered,3);equal(s.stage,'run');
  check(go(s,s.home,[2]));step(s,300);equal(s.stage,'won');equal(s.delivered,3);
 });
 run('R08','超时、全队失能、终局输入隔离',()=>{
  let s=game(0,true);step(s,s.limit);equal(s.stage,'lost');equal(s.reason,'潮窗已关闭');
  let before=M.digest(s);check(!cmd(s,{kind:'start'}));check(!go(s,s.home));step(s,20);equal(M.digest(s),before);
  let t=game();for(let u of t.team)probe.hurt(t,u,500);
  step(t,1);equal(t.reason,'全队失能');equal(t.stars,0);
 });
 run('R08','星级 30% 阈值与失能历史',()=>{
  for(let [delta,lost,stars]of [[0,0,3],[1,0,2],[0,1,2],[1,1,1]]){
   let s=game(0,true);s.lost=lost;s.tick=s.limit*.7-1+delta;
   s.team[0].cargo=s.pods.map(p=>p.id);s.pods.forEach(p=>{p.mode='tow';p.carrier=0;});
   step(s,1);equal(s.stars,stars);
  }
 });
 run('R09','地图与界面数据同步',()=>{
  const s=game();check(s.map.name&&s.map.sector&&s.map.intro);equal(s.selected,[0,1,2]);
  for(const a of T.craft)check(a.hp>0&&a.name&&a.color&&a.key&&a.role&&a.cooldown>0);
  go(s,s.pods[0]);step(s,22);check(s.team.every(o=>o.path.length&&o.track.length));
  return '已检查 HUD 数据源，真实布局参见浏览器截图及试玩表';
 });
 run('R10','无效输入无副作用',()=>{
  const s=game(),snap=M.digest(s);
  for(let a of [null,{},{kind:'fly'},{kind:'skill',id:-1},{kind:'move',x:NaN,y:80},{kind:'move',x:90,y:Infinity},{kind:'focus',id:999}])
   check(!cmd(s,a));
  equal(step(s,-4),0);equal(step(s,1.2),0);equal(M.digest(s),snap);
 });
 for(const r of runs)run('R10',r.title+' · 只用公开指令复盘',()=>{
  const a=replay(r);equal(M.digest(a),r.expected);
  const n=replay(r);equal(M.digest(n),M.digest(a));check(['won','lost'].includes(a.stage));
  return a.reason+'，'+a.tick+' 步，入库 '+a.delivered+'/'+a.pods.length+'，'+a.stars+' 星';
 });
 return report;
}
if(node){
 module.exports={suite,replay};
 if(require.main===module){
  const out=suite();
  for(let t of out)console.log((t.ok?'PASS':'FAIL')+' '+t.id+' '+t.name+' · '+t.note);
  console.log(out.filter(i=>i.ok).length+'/'+out.length);
  if(out.some(i=>!i.ok))process.exitCode=1;
 }
}else root.TideChecks={suite,replay};
})(globalThis);
