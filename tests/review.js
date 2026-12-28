/* Timeline replay consumes public model commands and keeps no player state. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),M=TideSim,T=TideChart,A=TidePaint;
let s,r,player,index=0,playing=false,prev=0,acc=0;
const names={down:'失去动力',burst:'预警结算',warning:'巡逻机预警',clear:'巡逻机离线',end:'行动结束'};
function describe(e){
 if(e.type==='skill')return T.craft[e.id].name+' · '+T.craft[e.id].skill;
 if(e.type==='tow')return T.craft[e.ship].name+' 接驳 '+String.fromCharCode(65+e.pod)+' 舱';
 if(e.type==='deliver')return String.fromCharCode(65+e.pod)+' 舱入库';
 if(e.type==='down')return T.craft[e.id].name+' 失能';
 return names[e.type]||e.type;
}
function setPlay(yes){
 playing=yes;$('play').textContent=yes?'暂停复盘':'播放指令';prev=performance.now();acc=0;
}
function redraw(){
 player.draw();
 $('step').textContent=s.tick+' / '+r.finish+' 步';
 $('stats').textContent=(s.tick/T.fps).toFixed(2)+' 秒　已入库 '+s.delivered+'/'+s.pods.length;
 $('seek').value=s.tick;
 let list=document.querySelector('ol');list.replaceChildren();
 for(let e of s.events.slice(-10).reverse()){
  const item=document.createElement('li'),at=document.createElement('b');
  at.textContent=String(e.tick).padStart(4,'0');item.append(at,document.createTextNode(describe(e)));list.append(item);
 }
 let done=s.tick>=r.finish;
 if(done)setPlay(false);
 $('outcome').textContent=done?
  (JSON.stringify(M.digest(s))===JSON.stringify(r.expected)?'与记录一致 · '+s.reason+' · '+s.stars+' 星':'终局与记录不同'):
  '已执行 '+index+' / '+r.orders.length+' 条命令';
}
function apply(){
 while(index<r.orders.length&&r.orders[index].t===s.tick){
  if(!M.command(s,r.orders[index]))throw Error('指令被拒绝 @'+s.tick);
  index++;
 }
}
function reset(){
 setPlay(false);r=TideRuns[Number($('trace').value)];
 $('seek').max=r.finish;s=M.create(r.id);index=0;apply();player=A.renderer($('map'),s);redraw();
}
function reach(n){
 if(n<s.tick)reset();
 while(s.tick<n&&s.tick<r.finish){
  if(!M.tick(s))throw Error('过早结束');apply();
 }
 redraw();
}
function frame(t){
 if(playing){
  acc+=Math.max(0,Math.min(200,t-prev))*T.fps/1000;prev=t;
  if(acc>=1){const count=Math.floor(acc);acc-=count;reach(s.tick+count);}
 }
 requestAnimationFrame(frame);
}
function test(){
 const out=TideChecks.suite(),nr=out.filter(x=>x.ok).length;
 $('total').textContent=nr+' / '+out.length+' 项通过';
 const t=$('report');t.replaceChildren();
 for(const item of out){
  let tr=t.insertRow();let status=tr.insertCell();status.className=item.ok?'yes':'no';status.textContent=item.ok?'通过':'失败';
  for(const key of ['id','name','note'])tr.insertCell().textContent=item[key];
 }
}
TideRuns.forEach((r,i)=>$('trace').add(new Option(r.title,i)));
$('trace').onchange=reset;$('seek').oninput=()=>{let n=Number($('seek').value);setPlay(false);reach(n);};
$('restart').onclick=reset;$('jump').onclick=()=>{setPlay(false);reach(r.finish);};
$('once').onclick=()=>{setPlay(false);reach(s.tick+1);};
$('play').onclick=()=>{if(s.tick>=r.finish)reset();setPlay(!playing);};
$('rerun').onclick=test;window.addEventListener('resize',()=>{player.size();redraw();});
reset();requestAnimationFrame(frame);test();
})();
