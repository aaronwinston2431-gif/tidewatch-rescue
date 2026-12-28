/* Original rules and chart coordinates, in nominal sea-grid cells. No IO. */
(function (root, build) {
  const data = build();
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  else root.TideChart = data;
})(typeof globalThis === 'object' ? globalThis : this, () => {
  'use strict';
  const cols=26, rows=16, cell=40, fps=30;
  const craft=[
    {id:0,name:'弧光',role:'侦察艇',skill:'声呐',key:'Q',color:'#6de6ee',ink:'#178fa4',
     hp:115,speed:107,range:165,sight:247,hit:10,interval:19,cooldown:14,duration:7,
     hint:'扩大视野 7 秒，干扰 265 像素内巡逻机 4 秒。'},
    {id:1,name:'磐石',role:'护航艇',skill:'屏障',key:'W',color:'#ffbd70',ink:'#df7031',
     hp:210,speed:78,range:148,sight:188,hit:16,interval:22,cooldown:17,duration:7,
     hint:'半径 155 像素内友艇减伤 75%，持续 7 秒。'},
    {id:2,name:'白鹭',role:'抢修艇',skill:'抢修',key:'E',color:'#b0e6a4',ink:'#549e62',
     hp:135,speed:88,range:136,sight:199,hit:7,interval:24,cooldown:16,duration:0,
     hint:'修复 145 像素内友艇 48 点，失能艇以 42 点动力重启。'}
  ];
  const charts=[
    {id:0, name:'海盐湾',sector:'北岸航标站', weather:'晴朗',limit:135,home:[3,8],
     intro:'从北侧航道绕过石脊。停稳接驳两个观测舱，回到蓝色归港圈。',
     rock:[[0,0,4,2],[0,13,6,3],[7,5,3,6],[10,7,2,3],[13,0,3,4],[16,0,2,2],
       [15,10,3,6],[13,13,2,3],[18,10,1,2],[21,4,3,3],[23,0,3,3],[24,12,2,4]],
     flows:[[4,2,9,3,1,0],[6,11,7,2,-1,0],[18,5,3,5,0,1]],
     pods:[[12,3],[21,11]],
     guards:[[[13,6],[18,6],[18,4]],[[22,10],[22,13],[19,13]],[[11,10],[14,11],[12,7]]]},
    {id:1,name:'双岬水道',sector:'风口雷达塔',weather:'多云',limit:165,home:[3,12],
     intro:'把巡逻机引到礁石背面，另一队从下方迂回。舱满两只后记得调度空艇。',
     rock:[[0,0,4,3],[0,3,2,4],[5,5,5,3],[6,8,2,2],[7,13,5,3],[10,12,2,1],
       [12,0,3,6],[12,6,2,1],[15,2,2,2],[16,8,4,3],[18,6,2,2],[20,9,2,1],
       [17,14,6,2],[24,0,2,5],[23,0,1,2],[24,9,2,4]],
     flows:[[4,10,6,2,1,0],[10,2,2,7,0,-1],[14,11,10,3,-1,0],[21,3,3,5,0,1]],
     pods:[[4,3],[16,6],[22,12]],
     guards:[[[3,4],[9,3],[7,2]],[[12,10],[14,8],[14,12]],[[17,6],[15,7],[15,5]],
      [[23,10],[21,12],[20,12]],[[22,3],[18,4],[21,7]]]},
    {id:2,name:'暮潮群礁',sector:'远洋观测带',weather:'傍晚',limit:185,home:[3,7],
     intro:'巡逻机更快。利用侦察的短暂干扰窗口接驳，回程随时准备抢修。',
     rock:[[0,0,6,2],[4,2,2,2],[0,11,2,5],[2,14,6,2],[7,4,3,4],[8,8,2,3],[6,6,1,2],
       [10,0,3,2],[11,2,2,3],[11,10,3,6],[14,13,2,3],[15,5,4,3],[16,8,2,2],
       [18,0,4,2],[20,2,2,3],[19,10,4,2],[20,12,2,2],[24,6,2,5],[24,14,2,2]],
     flows:[[2,8,4,3,0,1],[6,11,5,3,1,0],[14,2,5,3,1,0],[10,6,5,3,-1,0],[22,3,2,7,0,1]],
     pods:[[7,2],[8,12],[17,12],[23,4]],
     guards:[[[3,5],[6,3],[9,3]],[[4,12],[9,12],[7,11]],[[10,8],[14,7],[13,5]],
      [[14,10],[17,12],[16,13]],[[19,4],[14,3],[17,2]],[[23,3],[23,8],[21,7]],[[22,13],[17,14],[18,12]]]}
  ];
  function point(p){return{x:(p[0]+.5)*cell,y:(p[1]+.5)*cell};}
  function gridFor(m) {
    const cells=new Uint8Array(cols*rows);
    for(const [l,t,w,h] of m.rock)for(let j=t;j<t+h;j++)for(let i=l;i<l+w;i++)cells[j*cols+i]=1;
    return cells;
  }
  return {charts,craft,point,gridFor,cols,rows,cell,fps,width:cols*cell,height:rows*cell};
});
