/* 짭블록스 미니 맵 엔진 — 오리지널 맵 공용 (Canvas 2D) */
(function(){
'use strict';
var CFG=window.MINI_CFG||{};
var $=function(id){return document.getElementById(id);};
var cv=$('scene'),ctx=cv.getContext('2d');
var W=0,H=0,DPR=1;
function resize(){DPR=Math.min(2,window.devicePixelRatio||1);W=window.innerWidth;H=window.innerHeight;
 cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);}
window.addEventListener('resize',resize);resize();
var TAU=Math.PI*2,rand=function(a,b){return a+Math.random()*(b-a);},clamp=function(v,a,b){return v<a?a:v>b?b:v;};
var state='title',score=0,timeLeft=60,level=1,hp=3,T=0,shake=0;
var best=0;try{best=parseInt(localStorage.getItem('pb_mini_'+CFG.id)||'0',10)||0;}catch(e){}
var player={x:0,y:0,vx:0,vy:0,face:1,walk:0,lane:1,laneX:0,jumpH:0,jumpV:0};
var items=[],enemies=[],parts=[],floats=[],shots=[];
var joy={x:0,y:0,on:false,id:null};
var keys={};
var toastT=0;
function toast(m){var t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('show');},1800);}
function burst(x,y,col,n){for(var i=0;i<(n||14);i++){var a=rand(0,TAU),s=rand(40,220);
 parts.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-60,life:0,max:rand(.35,.8),col:col,r:rand(2,5)});}}
function float(x,y,txt,col){floats.push({x:x,y:y,txt:txt,col:col||'#ffe28a',life:0});}
function addScore(n,x,y){score+=n;float(x,y,'+'+n);updateHUD();}
function updateHUD(){$('scorePill').textContent='⭐ '+score;
 $('timePill').textContent='⏱ '+Math.max(0,Math.ceil(timeLeft));
 $('hpPill').textContent=CFG.mode==='rival'?('❤️ '+Math.max(0,rvPHP)):('❤️'.repeat(Math.max(0,hp))||'💔');
 $('lvPill').textContent=CFG.mode==='rival'?('🏆 '+rvPW+' - '+rvEW):('Lv.'+level);}
/* ---------- audio ---------- */
var AC=null;function beep(f,d,type,v){try{if(!AC)AC=new(window.AudioContext||window.webkitAudioContext)();
 var o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.value=f;
 g.gain.setValueAtTime(v||.12,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+(d||.12));
 o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+(d||.12));}catch(e){}}
/* ---------- spawn ---------- */
function spawnItem(){items.push({x:rand(50,W-50),y:rand(110,H-90),r:17,ph:rand(0,TAU),kind:Math.random()<0.12?'star':'gem'});}
function spawnEnemy(){var side=(Math.random()*4)|0,x,y;
 if(side===0){x=rand(0,W);y=-30;}else if(side===1){x=rand(0,W);y=H+30;}
 else if(side===2){x=-30;y=rand(0,H);}else{x=W+30;y=rand(0,H);}
 enemies.push({x:x,y:y,r:22,sp:rand(55,85)+level*9,stun:0,ph:rand(0,TAU),hurtCd:0});}
function reset(){score=0;timeLeft=CFG.time||60;level=1;hp=3;items=[];enemies=[];parts=[];floats=[];shots=[];
 player.x=W/2;player.y=H*0.62;player.lane=1;player.jumpH=0;player.jumpV=0;
 if(CFG.mode==='collect'){for(var i=0;i<6;i++)spawnItem();for(var j=0;j<2;j++)spawnEnemy();}
 if(CFG.mode==='race'){raceObs=[];raceCoins=[];raceDist=0;raceSpeed=260;spawnT=0;}
 if(CFG.mode==='serve'){orders=[];orderT=0;curSeq=[];serveCombo=0;newOrder();newOrder();}
 if(CFG.mode==='fish'){fishState='wait';fishT=0;fishPower=0;caught=0;}
 if(CFG.mode==='shooter'){fireT=0;spawnWaveT=0;kills=0;for(var s=0;s<4;s++)spawnEnemy();}
 if(CFG.mode==='mine'){mineGrid=[];for(var my=0;my<mineRows;my++)for(var mx=0;mx<mineCols;mx++){var r=Math.random();mineGrid.push({cx:mx,cy:my,hp:r<0.15?3:2,kind:r<0.12?'lava':r<0.30?'gem':r<0.48?'gold':'rock',open:false});}}
 if(CFG.mode==='rhythm'){notes=[];noteT=0;combo=0;}
 if(CFG.mode==='soccer'){goals=0;ball.x=W/2;ball.y=H*0.62;ball.vx=0;ball.vy=0;enemies=[];for(var d=0;d<3;d++)enemies.push({x:rand(60,W-60),y:rand(140,H*0.45),r:22,sp:rand(95,125),stun:0,ph:rand(0,TAU),hurtCd:0});}
 if(CFG.mode==='defense'){defEnemies=[];towers=[];defShots=[];coins=70;defSpawnT=0;}
 if(CFG.mode==='dodge'){meteors=[];meteorT=0;items=[];for(var i2=0;i2<4;i2++)spawnItem();}
 if(CFG.mode==='stack'){stackBlocks=[{x:W/2-90,w:180}];stackCur={x:40,w:180};stackDir=1;}
 if(CFG.mode==='archery'){arrows=[];aimT=0;wind=rand(-1,1);archeryHits=0;}
 if(CFG.mode==='lighthouse'){lhFuel=100;lhPulse=0;lhSpawnT=0.6;lhKills=0;lhTime=0;lhDrainT=0;lhScoreT=0;enemies=[];items=[];
  player.x=W/2;player.y=H*0.78;player.vx=0;player.vy=0;for(var o=0;o<3;o++)spawnOil();}
 if(CFG.mode==='icerace'){iceCp=0;iceLap=0;iceCracks=[];player.x=W*0.5;player.y=H*0.82;player.vx=0;player.vy=0;
  for(var c=0;c<7;c++)iceCracks.push({x:rand(W*0.16,W*0.84),y:rand(H*0.2,H*0.8),r:rand(34,58),rot:rand(0,TAU),cd:0});}
 if(CFG.mode==='subway'){subObs=[];subCoins=[];subDist=0;subSpeed=405;subSpawnT=1.1;subSlide=0;subY=0;subVY=0;subCoinN=0;
  player.x=W*0.24;player.y=H*0.72;}
 if(CFG.mode==='glider'){glAlt=100;glRings=[];glClouds=[];glUp=[];glSpawnT=0.4;glCloudT=1.6;glUpT=3;glFlapCd=0;glHurtCd=0;glRingsHit=0;
  player.x=W*0.3;player.y=H*0.45;player.vx=0;player.vy=0;}
 if(CFG.mode==='busdrive'){busSpeed=0.42;busDist=0;busStops=[];busCars=[];busLights=[];
  busPax=0;busServed=0;busSpawnT=1.2;busStopT=2.6;busLightT=7;busHurtCd=0;busHornCd=0;
  player.x=W/2;player.y=H*0.76;player.vx=0;player.vy=0;}
 if(CFG.mode==='subescape'){subO2=100;subLeaks=[];subLeakT=1.4;subFixed=0;subO2T=0;subRepairCd=0;items=[];
  player.x=W/2;player.y=H*0.62;player.vx=0;player.vy=0;spawnO2Tank();}
 if(CFG.mode==='crane'){crTrolley=W/2;crTrolleyV=0;crTheta=0.34;crOmega=0;crBeam=null;crFall=null;
  crStack=0;crWind=0;crWindT=4;crRespawn=0;crTargetX=W/2;player.x=W/2;player.y=H*0.2;}
 if(CFG.mode==='desert'){desRelic=null;desCarry=false;desDelivered=0;desTraps=[];desTrapT=2;
  desStorm=0;desStormT=9;desDashCd=0;desPillars=[];
  for(var dp=0;dp<7;dp++)desPillars.push({x:rand(W*0.12,W*0.88),y:rand(H*0.24,H*0.86),r:rand(30,46)});
  player.x=W/2;player.y=H*0.8;player.vx=0;player.vy=0;spawnRelic();}
 if(CFG.mode==='schooltower'||CFG.mode==='noobtower'||CFG.mode==='ingingtower')buildTower();
 if(CFG.mode==='rival')rvResetRound(true);
 if(CFG.mode==='firefight'){ffFires=[];ffWater=100;ffSpawnT=0.8;ffOut=0;ffSpray=0;ffSprayTgt=null;ffHurtCd=0;
  player.x=W/2;player.y=H*0.86;player.vx=0;player.vy=0;spawnFire();spawnFire();}
 if(CFG.mode==='trainswitch'){tsTrains=[];tsSwitch=1;tsSpawnT=1.0;tsDone=0;tsSwitchCd=0;
  player.x=W*0.45;player.y=H*0.52;}
 if(CFG.mode==='harbor'){hbDockSide=1;hbDelivered=0;hbBuoys=[];hbHurtCd=0;hbAnchorCd=0;hbSpeed=0;
  for(var hb=0;hb<7;hb++){var bx3=rand(W*0.14,W*0.9),by3=rand(H*0.22,H*0.82);
   if(Math.hypot(bx3-W*0.16,by3-H*0.82)>150&&Math.hypot(bx3-W*0.86,by3-H*0.24)>150)
    hbBuoys.push({x:bx3,y:by3,ph:rand(0,TAU)});}
  player.x=W*0.16;player.y=H*0.82;player.vx=0;player.vy=0;}
 if(CFG.mode==='avalanche'){avObs=[];avRescues=[];avSpawnT=0.7;avRescueT=3.2;avDist=0;avGap=0.72;avSaved=0;avHurtCd=0;avDashCd=0;avSpeed=0;
  player.x=W/2;player.y=H*0.68;player.vx=0;player.vy=0;}
 updateHUD();}
/* race state */ var raceObs=[],raceCoins=[],raceDist=0,raceSpeed=260,spawnT=0;
/* serve state */ var orders=[],orderT=0,curSeq=[],serveCombo=0;
var ING=['🍅','🧀','🍄','🫑'];
function newOrder(){var n=2+Math.min(3,level);var seq=[];for(var i=0;i<n;i++)seq.push((Math.random()*4)|0);
 orders.push({seq:seq,patience:16-Math.min(6,level),max:16-Math.min(6,level)});}
/* fish state */ var fishState='wait',fishT=0,fishPower=0,caught=0,fishSize=0;
/* extra modes state */
var fireT=0,spawnWaveT=0,kills=0;
var mineGrid=[],mineCols=6,mineRows=7;
var notes=[],noteT=0,combo=0;
var ball={x:0,y:0,vx:0,vy:0},goals=0;
var defEnemies=[],towers=[],coins=60,defSpawnT=0,defShots=[];
var meteors=[],meteorT=0;
var stackBlocks=[],stackCur=null,stackDir=1;
var aimT=0,arrows=[],wind=0,archeryHits=0;
/* 폭풍우 등대 / 얼음 호수 / 심야 지하철 / 하늘섬 글라이더 state */
var lhFuel=100,lhPulse=0,lhSpawnT=0,lhKills=0,lhTime=0,lhDrainT=0,lhScoreT=0;
var iceCp=0,iceLap=0,iceCracks=[];
var subObs=[],subCoins=[],subDist=0,subSpeed=430,subSpawnT=0,subSlide=0,subY=0,subVY=0,subCoinN=0;
var glAlt=100,glRings=[],glClouds=[],glUp=[],glSpawnT=0,glCloudT=0,glUpT=0,glFlapCd=0,glHurtCd=0,glRingsHit=0;
/* 심야 버스 / 심해 잠수함 / 공사장 크레인 / 사막 유적 state */
var busSpeed=0.42,busDist=0,busStops=[],busCars=[],busLights=[],busPax=0,busServed=0;
var busSpawnT=0,busStopT=0,busLightT=0,busHurtCd=0,busHornCd=0;
var subO2=100,subLeaks=[],subLeakT=0,subFixed=0,subO2T=0,subRepairCd=0;
var crTrolley=0,crTrolleyV=0,crTheta=0.3,crOmega=0,crBeam=null,crFall=null,crStack=0;
var crWind=0,crWindT=0,crRespawn=0,crTargetX=0;
var desRelic=null,desCarry=false,desDelivered=0,desTraps=[],desTrapT=0,desStorm=0,desStormT=0,desDashCd=0,desPillars=[];
/* 난이도별 학교 타워 / 초보를 위한 타워 / 잉잉 타워 (플랫폼 오비) · 아레나 라이벌 state */
var TW=[],twP={x:0,y:0,vx:0,vy:0,on:null,onG:false,coyote:0,buf:0,face:1,walk:0},twCam=0,twBase=0,twCp=0,twFalls=0,twZone=-1,twBanner='',twBannerT=0,twWin=false,twCombo=0,twBestCombo=0,twWind=0,twTotal=0,twZones=[],twBestIdx=0,twZoneY=[];
var rvPHP=100,rvE={x:0,y:0,face:-1,walk:0,hp:100,cd:1.2,think:0,dir:1,jumpH:0,jumpV:0,hurt:0},rvShots=[],rvRound=1,rvPW=0,rvEW=0,rvT=1.4,rvEnd=0,rvFriend=false,rvName='라이벌',rvNetT=0,rvHitT=0,rvLbl='';
var AV=null;
/* ---------- 3D 캐릭터 스프라이트 (sprites/chars3d.webp · 3열×2행 320×400) ---------- */
var SPR={img:null,state:0};   /* 0 없음 · 1 로딩 · 2 완료 · 3 실패 */
function loadSpr(){ if(SPR.state) return; if(typeof Image==='undefined'){SPR.state=3;return;} SPR.state=1; var im=new Image(); im.onload=function(){SPR.img=im;SPR.state=(im.naturalWidth||im.width)>0?2:3;}; im.onerror=function(){SPR.state=3;}; im.src='sprites/chars3d.webp?v=20261228a'; }
loadSpr();
var C3CELL={boy1:[0,0],boy2:[1,0],boy3:[2,0],girl1:[0,1],girl2:[1,1],girl3:[2,1]};
function sprChar(x,groundY,face,s,walk,jh,id){
 if(SPR.state!==2||!SPR.img) return false;
 var c=C3CELL[id]||C3CELL.girl1, h=88*s, k=h/366;
 var bob=Math.abs(Math.sin(walk))*4*s, tilt=Math.sin(walk)*0.035;
 ctx.save(); ctx.translate(x, groundY-bob-jh); ctx.rotate(tilt*face); ctx.scale(face,1);
 ctx.imageSmoothingEnabled=true; try{ctx.imageSmoothingQuality='high';}catch(e){}
 ctx.drawImage(SPR.img, c[0]*320, c[1]*400, 320, 400, -160*k, -392*k, 320*k, 400*k);
 ctx.restore(); return true;
}
var NOOB_MSG=['잘했어! 👏','조금만 더! 💪','최고야! ✨','쉽지? 😊','거의 다 왔어! 🌈','멋져! 🌟'];
/* 화재 진압 / 열차 분기기 / 항구 접안 / 눈사태 구조 state */
var ffFires=[],ffWater=100,ffSpawnT=0,ffOut=0,ffSpray=0,ffSprayTgt=null,ffHurtCd=0;
var tsTrains=[],tsSwitch=1,tsSpawnT=0,tsDone=0,tsSwitchCd=0;
var hbDockSide=1,hbDelivered=0,hbBuoys=[],hbHurtCd=0,hbAnchorCd=0,hbSpeed=0;
var avObs=[],avRescues=[],avSpawnT=0,avRescueT=0,avDist=0,avGap=0.72,avSaved=0,avHurtCd=0,avDashCd=0,avSpeed=0;
function busRoadCx(){return W/2+Math.sin(busDist*0.0038)*Math.min(W*0.15,120);}
function busRoadHalf(){return Math.min(W*0.37,270);}
function spawnO2Tank(){items.push({x:rand(70,W-70),y:rand(H*0.34,H-90),r:18,ph:rand(0,TAU),kind:'o2'});}
function spawnRelic(){var x=W/2,y=H*0.6;
 for(var i=0;i<24;i++){x=rand(60,W-60);y=rand(H*0.3,H*0.88);
  if(Math.hypot(x-W/2,y-H*0.24)>300&&Math.hypot(x-player.x,y-player.y)>200)break;}
 desRelic={x:x,y:y,ph:rand(0,TAU)};}
function ffCellPos(c,r){var bw=Math.min(W*0.78,620),bh=H*0.52,x0=W/2-bw/2,y0=H*0.15;
 return{x:x0+bw*(c+0.5)/4,y:y0+bh*(r+0.5)/3,w:bw/4,h:bh/3,bx:x0,by:y0,bw:bw,bh:bh};}
function spawnFire(){for(var i=0;i<24;i++){var c=(Math.random()*4)|0,r=(Math.random()*3)|0;
  if(!ffFires.some(function(f){return f.c===c&&f.r===r;})){
   ffFires.push({c:c,r:r,hp:3,max:3,age:0,spread:rand(6,9),ph:rand(0,TAU)});return;}}}
function tsTrackY(i){return H*[0.3,0.52,0.74][i];}
function hbDockPos(){return{x:hbDockSide>0?W*0.86:W*0.14,y:H*0.24,w:Math.min(150,W*0.24),h:86};}
function crCableL(){return Math.max(190,H*0.4);}
function crLoadPos(){var L=crCableL();return{x:crTrolley+Math.sin(crTheta)*L,y:H*0.16+Math.cos(crTheta)*L};}
function spawnOil(){items.push({x:rand(56,W-56),y:rand(H*0.56,H-80),r:17,ph:rand(0,TAU),kind:'oil'});}
function iceGatePos(i){var p=[[0.5,0.84],[0.82,0.68],[0.84,0.34],[0.55,0.18],[0.2,0.26],[0.16,0.62]][i%6];
 return{x:W*p[0],y:H*p[1]};}
/* ---------- 학교 타워 · 초보 타워 · 잉잉 타워 (플랫폼 오비) ---------- */
function twRnd(seed){var a=seed>>>0;return function(){a=(a+0x6D2B79F5)|0;var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
function twSpeed(){return CFG.mode==='noobtower'?250:CFG.mode==='ingingtower'?245:235;}
function twPadX(){return CFG.mode==='noobtower'?20:12;}
function twReach(dy,v0){v0=v0||560;var G=1500,Hh=v0*v0/(2*G);if(dy>=Hh-2)return 0;return (v0+Math.sqrt(v0*v0-2*G*dy))/G*twSpeed();}
function twScreenY(wy){return twBase-(wy-twCam);}
function twOnBeat(){var ph=(T/0.5)%1;return ph<0.16||ph>0.84;}
function buildTower(){
 TW=[];twZone=-1;twFalls=0;twCombo=0;twBestCombo=0;twWin=false;twBannerT=0;twBestIdx=0;twZoneY=[];
 twBase=Math.min(H*0.78,H-120);twCam=0;
 var id=CFG.id,rnd=twRnd(id==='schooltower'?20261228:id==='noobtower'?20261229:20261230);
 function add(p){TW.push(p);return p;}
 var ground=add({x:W/2,y:0,w:Math.min(W-36,460),h:18,type:'ground',zone:0,ox:W/2,oy:0});
 var prev=ground,py=0,px=W/2;
 if(id==='schooltower'){
  twZones=[{n:'쉬움',s:'복도 · 책상',c:'#22c55e',d:'#dcfce7',cnt:6,w:[104,144],dy:[46,62],xf:0.78,types:['plat']},
   {n:'보통',s:'칠판 · 체육관',c:'#eab308',d:'#fef9c3',cnt:7,w:[84,116],dy:[56,72],xf:0.84,types:['plat','plat','move']},
   {n:'어려움',s:'과학실 · 계단',c:'#f97316',d:'#ffedd5',cnt:8,w:[68,96],dy:[62,80],xf:0.9,types:['plat','move','crumble','movev']},
   {n:'지옥',s:'옥상 · 바람',c:'#ef4444',d:'#fee2e2',cnt:9,w:[56,82],dy:[66,84],xf:0.98,types:['plat','move','crumble']}];
 }else if(id==='noobtower'){
  twZones=[{n:'무지개',s:'구름 산책',c:'#f472b6',d:'#fce7f3',cnt:12,w:[132,182],dy:[40,56],xf:0.56,types:['plat','plat','plat','bounce']}];
 }else{
  twZones=[{n:'잉잉',s:'리듬 점프',c:'#c084fc',d:'#f3e8ff',cnt:20,w:[68,110],dy:[56,80],xf:0.8,types:['plat','move','move','spin','beat','plat','crumble']}];
 }
 twZones.forEach(function(Z,zi){
  py+=(zi===0?46:44);px=clamp(px+(rnd()*2-1)*Math.min(W*0.2,90),Math.min(W*0.28,120),W-Math.min(W*0.28,120));
  var cp=add({x:px,y:py,w:Math.min(W*0.58,200),h:16,type:'cp',zone:zi,ox:px,oy:py});
  twZoneY[zi]=py;prev=cp;
  for(var k=0;k<Z.cnt;k++){
   var tp=Z.types[(rnd()*Z.types.length)|0];
   var dy=rand(Z.dy[0],Z.dy[1]);
   if(prev.type==='bounce'||prev.type==='beat')dy=rand(88,108);
   if(tp==='spin')dy=Math.min(dy,58);
   var w=rand(Z.w[0],Z.w[1])*(tp==='spin'?0.62:1);
   var rch=twReach(dy,(prev.type==='bounce'||prev.type==='beat')?760:560);
   var fac=Z.xf*(tp==='move'?0.68:1)*(tp==='spin'?0.45:1)*(tp==='movev'?0.8:1);
   var nx=clamp(px+(rnd()*2-1)*rch*fac,24+w/2,W-24-w/2);
   py+=dy;
   var p={x:nx,y:py,w:w,h:14,type:tp,zone:zi,ox:nx,oy:py,px:nx,py:py};
   if(tp==='move'){p.ax=Math.min(46,(W-w)/2-14);p.sp=rand(0.9,1.5);p.ph=rnd()*TAU;}
   else if(tp==='movev'){p.ay=rand(14,24);p.sp=rand(1.0,1.5);p.ph=rnd()*TAU;}
   else if(tp==='spin'){p.r=rand(34,54);p.sp=(rnd()<0.5?-1:1)*rand(1.1,1.6);p.ph=rnd()*TAU;p.cx=nx;p.cy=py;}
   else if(tp==='crumble'){p.t=0;p.re=0;p.gone=false;}
   add(p);prev=p;px=p.cx!=null?p.cx:p.ox;py=p.cy!=null?p.cy:p.oy;
  }
 });
 py+=46;var gx=clamp(W/2+(rnd()*2-1)*Math.min(W*0.22,90),Math.min(W*0.32,130),W-Math.min(W*0.32,130));
 add({x:gx,y:py,w:Math.min(W*0.64,230),h:18,type:'goal',zone:twZones.length-1,ox:gx,oy:py});
 twTotal=TW.length;
 twP.x=W/2;twP.y=0;twP.vx=0;twP.vy=0;twP.on=TW[0];twP.onG=true;twP.coyote=0;twP.buf=0;twP.face=1;twP.walk=0;twCp=0;
}
function twDoJump(){if(twP.on||twP.coyote>0){twP.vy=560;twP.on=null;twP.onG=false;twP.coyote=0;twP.buf=0;beep(480,.1,'triangle',.1);burst(twP.x,twScreenY(twP.y)+12,'#ffffff',5);}else twP.buf=0.14;}
function twLand(p,i){
 if(i>twBestIdx){twBestIdx=i;score=Math.max(score,twBestIdx*10);}
 if(p.type==='goal'){twWin=true;score=Math.max(score,twTotal*10+500);addScore(500,p.x,twScreenY(p.y)-60);
  toast(CFG.mode==='schooltower'?'🎓 학교 타워 정상 도착!':CFG.mode==='noobtower'?'🌈 완주 축하! 🎉':'👑 잉잉 타워 정상! 잉잉잉~');
  beep(1180,.3,'triangle',.16);updateHUD();endGame(true);return;}
 if(p.type==='bounce'){twP.vy=CFG.mode==='noobtower'?760:720;burst(twP.x,twScreenY(p.y)+4,'#ffffff',12);
  beep(640,.14,'triangle',.12);float(twP.x,twScreenY(p.y)-40,'통통! 🍡','#f472b6');return;}
 if(p.type==='beat'){var onb=twOnBeat();twP.vy=onb?860:650;burst(twP.x,twScreenY(p.y)-4,onb?'#ffd34d':'#c4b5fd',onb?18:10);
  beep(onb?980:520,.13,'triangle',.12);
  if(onb){twCombo++;if(twCombo>twBestCombo)twBestCombo=twCombo;var pts=20+Math.min(60,twCombo*5);score+=pts;
   float(twP.x,twScreenY(p.y)-48,'잉잉! 🎵 +'+pts,'#ffd34d');}
  else{twCombo=0;float(twP.x,twScreenY(p.y)-48,'박자 놓침…','#c4b5fd');}
  updateHUD();return;}
 if(p.type==='crumble'&&!p.gone&&p.t<=0)p.t=0.55;
 if(p.type==='cp'&&i>twCp){twCp=i;hp=3;addScore(80,twP.x,twScreenY(p.y)-40);beep(880,.16,'triangle',.12);
  if(CFG.mode==='schooltower')toast('🚩 '+twZones[p.zone].n+' 구역 체크포인트!');}
 else if(CFG.mode==='noobtower'&&i>twCp&&p.type==='plat'&&i%2===0){twCp=i;hp=3;updateHUD();addScore(30,twP.x,twScreenY(p.y)-40);
  var nm=NOOB_MSG[((i/2)|0)%NOOB_MSG.length];toast(nm);beep(760,.14,'triangle',.12);float(twP.x,twScreenY(p.y)-56,nm,'#f472b6');}
 else if(CFG.mode==='ingingtower'&&i>twCp&&p.type==='plat'){twCp=i;hp=3;
  if(twOnBeat()){twCombo++;if(twCombo>twBestCombo)twBestCombo=twCombo;var pts2=15+Math.min(60,twCombo*5);score+=pts2;
   float(twP.x,twScreenY(p.y)-46,'잉잉 🎵 x'+twCombo,'#f0abfc');beep(740+Math.min(400,twCombo*30),.1,'triangle',.1);}
  else if(twCombo>0){twCombo=0;}}
 twP.on=p;twP.onG=true;twP.y=p.y;twP.vy=0;updateHUD();
}
function twFall(){twFalls++;twCombo=0;shake=10;beep(200,.3,'sawtooth',.14);
 if(CFG.mode!=='noobtower'){hp--;updateHUD();if(hp<=0){toast('💔 낙하 한도 초과!');endGame(false);return;}}
 var cp=TW[twCp]||TW[0];
 twP.x=cp.ox!=null?cp.ox:cp.x;twP.y=cp.y;twP.vx=0;twP.vy=0;twP.on=null;twP.onG=false;twP.coyote=0;twP.buf=0;
 twCam=Math.max(0,cp.y-H*0.26);
 toast(CFG.mode==='noobtower'?'☁️ 괜찮아! 다시 올라가자!':CFG.mode==='ingingtower'?'💫 앗, 다시 잉잉!':'🚩 체크포인트로 돌아갑니다');
}
function twUpdate(dt){
 if(twBannerT>0)twBannerT-=dt;
 var mx=joy.x;if(keys.KeyA||keys.ArrowLeft)mx-=1;if(keys.KeyD||keys.ArrowRight)mx+=1;mx=clamp(mx,-1,1);
 for(var i=0;i<TW.length;i++){var p=TW[i];p.dx=0;p.dy=0;
  if(p.type==='move'){p.px=p.x;p.x=p.ox+Math.sin(T*p.sp+p.ph)*p.ax;p.dx=p.x-p.px;}
  else if(p.type==='movev'){p.py=p.y;p.y=p.oy+Math.sin(T*p.sp+p.ph)*p.ay;p.dy=p.y-p.py;}
  else if(p.type==='spin'){p.px=p.x;p.py=p.y;var a=T*p.sp+p.ph;p.x=p.cx+Math.cos(a)*p.r;p.y=p.cy+Math.sin(a)*p.r;p.dx=p.x-p.px;p.dy=p.y-p.py;}
  else if(p.type==='crumble'){if(p.t>0){p.t-=dt;if(p.t<=0&&!p.gone){p.gone=true;p.re=1.9;}}
   else if(p.gone){p.re-=dt;if(p.re<=0){p.gone=false;}}}
 }
 if(twP.on){var op=twP.on;
  if(op.gone){twP.on=null;twP.coyote=0.12;}
  else{twP.x+=op.dx;twP.y=op.y;twP.vy=0;
   if(twP.x<op.x-op.w/2-twPadX()||twP.x>op.x+op.w/2+twPadX()){twP.on=null;twP.coyote=0.12;}}}
 twP.onG=!!twP.on;
 if(twP.coyote>0)twP.coyote-=dt;if(twP.buf>0)twP.buf-=dt;
 twWind=0;if(CFG.mode==='schooltower'&&twZone>=3)twWind=Math.sin(T*1.6)*95+Math.sin(T*0.6)*45;
 var sp=twSpeed();twP.vx+=(mx*sp-twP.vx)*Math.min(1,dt*12);
 if(Math.abs(mx)>0.15)twP.face=mx>0?1:-1;
 if(Math.abs(twP.vx)>25)twP.walk+=dt*10;
 twP.x=clamp(twP.x+(twP.vx+twWind)*dt,16,W-16);
 if(twP.buf>0&&(twP.on||twP.coyote>0))twDoJump();
 if(!twP.on){var prevY=twP.y;twP.vy-=1500*dt;twP.y+=twP.vy*dt;
  if(twP.vy<=0){var bp=null;
   for(var j=0;j<TW.length;j++){var q=TW[j];if(q.gone||q.y>prevY+2)continue;
    if(twP.x>q.x-q.w/2-twPadX()&&twP.x<q.x+q.w/2+twPadX()&&prevY>=q.y-1&&twP.y<=q.y&&(!bp||q.y>bp.y))bp=q;}
   if(bp)twLand(bp,TW.indexOf(bp));}}
 var want=twP.y-H*0.42;if(want>twCam)twCam=want;
 if(twP.y<twCam-140)twFall();
 var cz=0;for(var z=0;z<TW.length;z++){if(TW[z].y<=twP.y+8)cz=TW[z].zone;}
 if(cz!==twZone){twZone=cz;var zz=twZones[cz];
  if(zz){twBanner=zz.n+' 구역 · '+zz.s;twBannerT=2.4;toast('🏫 '+zz.n+' 구역 — '+zz.s);}
  level=Math.max(1,cz+1);}
 updateHUD();
}
/* ---------- 아레나 라이벌 1:1 ---------- */
function rvR(){return Math.min(W*0.44,H*0.36);}
function rvCx(){return W/2;}
function rvCy(){return H*0.54;}
function rvNet(m){try{parent.postMessage({type:'pb_net_send',msg:m},'*');}catch(e){}}
function rvResetRound(full){
 var cx=rvCx(),cy=rvCy(),R=rvR();
 player.x=cx-R*0.45;player.y=cy;player.vx=0;player.vy=0;player.jumpH=0;player.jumpV=0;player.face=1;player.walk=0;player.cd=0;
 rvE.x=cx+R*0.45;rvE.y=cy;rvE.face=-1;rvE.walk=0;rvE.hp=100;rvE.cd=1.4;rvE.think=0;rvE.dir=1;rvE.jumpH=0;rvE.jumpV=0;rvE.hurt=0;
 rvPHP=100;rvShots=[];rvT=1.4;rvEnd=0;
 if(full){rvRound=1;rvPW=0;rvEW=0;rvNetT=0;rvHitT=0;}
}
function rvFire(){if(state!=='playing'||rvEnd>0||rvT>0)return;if(player.cd>0)return;player.cd=0.5;
 var tx=rvE.x,ty=rvE.y-26,dx=tx-player.x,dy=ty-(player.y-26),d=Math.hypot(dx,dy)||1;
 rvShots.push({x:player.x+dx/d*28,y:player.y-26+dy/d*28,vx:dx/d*640,vy:dy/d*640,own:'p',life:1.6});
 burst(player.x+dx/d*30,player.y-26+dy/d*30,'#67e8f9',8);beep(920,.07,'square',.06);
 if(rvFriend)rvNet({type:'pb_rival',k:'f',x:+(player.x/W).toFixed(3),y:+((player.y-26)/H).toFixed(3)});
 updateHUD();}
function rvEnemyFire(){var tx=player.x,ty=player.y-26;
 var acc=rvRound>=3?0.4:rvRound===2?0.6:0.8;
 var a=Math.atan2(ty-(rvE.y-26),tx-rvE.x)+(Math.random()-0.5)*(1-acc)*1.0;
 var spv=420+rvRound*30;
 rvShots.push({x:rvE.x+Math.cos(a)*28,y:rvE.y-26+Math.sin(a)*28,vx:Math.cos(a)*spv,vy:Math.sin(a)*spv,own:'e',life:2.6});
 burst(rvE.x+Math.cos(a)*30,rvE.y-26+Math.sin(a)*30,'#fdba74',7);beep(300,.09,'square',.05);}
function rvAI(dt){
 var cx=rvCx(),cy=rvCy(),R=rvR()-30;
 rvE.think-=dt;if(rvE.think<=0){rvE.think=rand(0.6,1.5);if(Math.random()<0.45)rvE.dir*=-1;}
 var ang=Math.atan2(rvE.y-cy,rvE.x-cx)+rvE.dir*dt*0.9,rad=R*0.62;
 var txp=cx+Math.cos(ang)*rad,typ=cy+Math.sin(ang)*rad,pd=Math.hypot(rvE.x-player.x,rvE.y-player.y);
 if(pd<175){txp=rvE.x+(rvE.x-player.x)*0.6;typ=rvE.y+(rvE.y-player.y)*0.6;}
 else if(pd>300){txp=player.x+Math.cos(ang)*210;typ=player.y+Math.sin(ang)*210;}
 var dx=txp-rvE.x,dy=typ-rvE.y,d=Math.hypot(dx,dy)||1,spd=135+rvRound*25;
 rvE.x+=dx/d*Math.min(spd,d*4)*dt;rvE.y+=dy/d*Math.min(spd,d*4)*dt;
 var adx=rvE.x-cx,ady=rvE.y-cy,ad=Math.hypot(adx,ady);if(ad>R){rvE.x=cx+adx/ad*R;rvE.y=cy+ady/ad*R;}
 if(Math.abs(dx)>2)rvE.face=dx>0?1:-1;rvE.walk+=dt*9;
 var near=false;for(var i=0;i<rvShots.length;i++){var s=rvShots[i];if(s.own==='p'&&Math.hypot(s.x-rvE.x,s.y-(rvE.y-26))<78){near=true;break;}}
 if(near&&rvE.jumpH<=0&&rvE.jumpV<=0&&Math.random()<dt*8){rvE.jumpV=560;rvE.jumpH=0.1;}
 if(rvE.jumpH>0||rvE.jumpV>0){rvE.jumpV-=1750*dt;rvE.jumpH+=rvE.jumpV*dt;if(rvE.jumpH<=0){rvE.jumpH=0;rvE.jumpV=0;}}
 rvE.cd-=dt;if(rvE.cd<=0&&rvT<=0&&rvEnd<=0){rvEnemyFire();rvE.cd=Math.max(0.55,1.35-rvRound*0.2)*rand(0.8,1.25);}
}
function rvHitE(){rvE.hp-=12;rvE.hurt=0.18;shake=Math.max(shake,5);
 burst(rvE.x,rvE.y-30,'#f472b6',18);float(rvE.x,rvE.y-58,'-12','#fb7185');beep(240,.12,'square',.1);
 if(rvFriend)rvNet({type:'pb_rival',k:'h',d:12});
 if(rvE.hp<=0){rvE.hp=0;
  if(rvFriend){score=Math.max(score,300);endGame(true);return;}
  rvPW++;rvEnd=1.9;addScore(150,rvE.x,rvE.y-50);toast('🎉 ROUND '+rvRound+' 승리!');beep(1100,.3,'triangle',.15);}
 updateHUD();}
function rvHitP(dmg){rvPHP=Math.max(0,rvPHP-dmg);shake=12;rvHitT=0.2;
 burst(player.x,player.y-28,'#f87171',16);float(player.x,player.y-60,'-'+dmg,'#f87171');beep(170,.18,'sawtooth',.12);
 if(rvPHP<=0){if(rvFriend){endGame(false);return;}
  rvEW++;rvEnd=1.9;toast('💥 ROUND '+rvRound+' 패배…');beep(200,.3,'sawtooth',.14);}
 updateHUD();}
function rvUpdate(dt){
 var cx=rvCx(),cy=rvCy(),R=rvR()-24;
 if(rvEnd>0){rvEnd-=dt;
  if(rvEnd<=0){if(rvPW>=2||rvEW>=2){endGame(rvPW>=2);return;}
   rvRound++;rvResetRound(false);toast('⚔️ ROUND '+rvRound+' 시작!');beep(660,.16,'triangle',.12);}}
 else if(rvT>0){rvT-=dt;}
 movePlayer(dt);
 var dx=player.x-cx,dy=player.y-cy,d=Math.hypot(dx,dy);if(d>R){player.x=cx+dx/d*R;player.y=cy+dy/d*R;}
 if(player.cd>0)player.cd-=dt;if(rvHitT>0)rvHitT-=dt;if(rvE.hurt>0)rvE.hurt-=dt;
 if(rvEnd<=0&&rvT<=0){if(rvFriend){rvNetT-=dt;if(rvNetT<=0){rvNetT=0.09;
   rvNet({type:'pb_rival',k:'p',x:+(player.x/W).toFixed(3),y:+(player.y/H).toFixed(3),f:player.face,j:player.jumpH>30?1:0});}}
  else rvAI(dt);}
 rvShots=rvShots.filter(function(s){s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;
  if(s.own==='p'){if(rvE.jumpH<30&&Math.hypot(s.x-rvE.x,s.y-(rvE.y-26-rvE.jumpH))<26){rvHitE();return false;}}
  else if(s.own==='e'){if(player.jumpH<34&&Math.hypot(s.x-player.x,s.y-(player.y-26))<24){rvHitP(12);return false;}}
  return s.life>0&&s.x>-20&&s.x<W+20&&s.y>-20&&s.y<H+20;});
 var lbl=player.cd>0?'… '+player.cd.toFixed(1):'발사!';
 if(lbl!==rvLbl){rvLbl=lbl;$('actBtn').textContent=lbl;}
 updateHUD();
}
function start(){$('title').classList.add('hidden');$('end').classList.add('hidden');reset();state='playing';toast(CFG.hint||'시작!');beep(660,.15,'triangle',.15);}
function endGame(win){state='over';if(score>best){best=score;try{localStorage.setItem('pb_mini_'+CFG.id,String(best));}catch(e){}}
 var et=win?'🎉 클리어!':'게임 종료';
 var es='점수 '+score+' · 최고 기록 '+best+(CFG.mode==='fish'?' · 잡은 물고기 '+caught+'마리':'');
 if(CFG.mode==='schooltower'){et=win?'🎓 학교 타워 정상!':'🏫 다시 도전!';es='층 '+twBestIdx+'/'+(twTotal-1)+' · 낙하 '+twFalls+'회 · 점수 '+score+' · 최고 '+best;}
 else if(CFG.mode==='noobtower'){et=win?'🌈 완주 축하! 🎉':'🌈 조금만 더!';es='층 '+twBestIdx+'/'+(twTotal-1)+' · 낙하 '+twFalls+'회 · 점수 '+score+' · 최고 '+best;}
 else if(CFG.mode==='ingingtower'){et=win?'👑 잉잉 타워 정상! 💫':'💫 다시 잉잉해 보자!';es='층 '+twBestIdx+'/'+(twTotal-1)+' · 최고 콤보 x'+twBestCombo+' · 점수 '+score+' · 최고 '+best;}
 else if(CFG.mode==='rival'){et=win?'🏆 아레나 라이벌 승리!':'💥 라이벌에게 패배…';es=rvFriend?('친구 대전 · 점수 '+score+' · 최고 '+best):('라운드 '+rvPW+' - '+rvEW+' · 점수 '+score+' · 최고 '+best);}
 $('endTitle').textContent=et;$('endSub').textContent=es;
 $('end').classList.remove('hidden');beep(win?880:220,.4,'triangle',.16);}
/* ---------- input ---------- */
var joyEl=$('joy'),knob=$('knob');
function joyMove(e){var r=joyEl.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
 var dx=e.clientX-cx,dy=e.clientY-cy,d=Math.hypot(dx,dy),max=42;
 if(d>max){dx*=max/d;dy*=max/d;}joy.x=dx/max;joy.y=dy/max;
 knob.style.transform='translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px))';}
joyEl.addEventListener('pointerdown',function(e){joy.on=true;joy.id=e.pointerId;joyEl.setPointerCapture(e.pointerId);joyMove(e);});
joyEl.addEventListener('pointermove',function(e){if(joy.on&&e.pointerId===joy.id)joyMove(e);});
function joyEnd(e){if(e.pointerId!==joy.id)return;joy.on=false;joy.x=0;joy.y=0;knob.style.transform='translate(-50%,-50%)';}
joyEl.addEventListener('pointerup',joyEnd);joyEl.addEventListener('pointercancel',joyEnd);
window.addEventListener('keydown',function(e){keys[e.code]=true;if(e.code==='Space'){e.preventDefault();if(['collect','shooter','soccer','dodge','race','subway','icerace','schooltower','noobtower','ingingtower','rival'].indexOf(CFG.mode)>=0)doJump();else action();}
 if(CFG.mode==='subway'&&(e.code==='ArrowDown'||e.code==='KeyS'))action();
 if(CFG.mode==='serve'&&/^Digit[1-4]$/.test(e.code))serveTap(parseInt(e.code.slice(5),10)-1);
 if(CFG.mode==='rhythm'&&/^Digit[1-4]$/.test(e.code))rhythmTap(parseInt(e.code.slice(5),10)-1);});
window.addEventListener('keyup',function(e){keys[e.code]=false;});
$('actBtn').addEventListener('pointerdown',function(e){e.preventDefault();action();});
/* ---------- 점프 (모든 미니 맵 공통) ---------- */
function doJump(){if(state!=='playing')return;
 if(CFG.mode==='schooltower'||CFG.mode==='noobtower'||CFG.mode==='ingingtower'){twDoJump();return;}
 if(CFG.mode==='subway'){if(subY<=0){subVY=840;subY=0.1;subSlide=0;beep(460,.14,'triangle',.12);
  burst(player.x,subGroundY()+6,'#cbd5e1',7);}return;}
 if(CFG.mode==='glider'){gliderFlap();return;}
 if(CFG.mode==='busdrive'){busHorn();return;}
 if(CFG.mode==='crane'){action();return;}
 if(CFG.mode==='trainswitch'){tsSwitch=(tsSwitch+2)%3;beep(700,.1,'square',.1);
  toast('🔀 분기기 → '+['🔴 1번선','🟠 2번선','🔵 3번선'][tsSwitch]);return;}
 if(CFG.mode==='harbor'){action();return;}
 if(player.jumpH<=0&&player.jumpV<=0){player.jumpV=640;player.jumpH=0.1;beep(420,.14,'triangle',.12);
  burst(player.x,player.y+24,'#ffffff',7);}}
function subGroundY(){return H*0.72;}
function gliderFlap(){if(state!=='playing'||glFlapCd>0)return;glFlapCd=0.42;
 player.vy=Math.min(player.vy,0)-300;glAlt=Math.min(120,glAlt+3);
 burst(player.x-24,player.y+18,'#bae6fd',8);beep(560,.1,'triangle',.1);}
var jumpBtn=document.createElement('button');jumpBtn.id='jumpBtn';jumpBtn.type='button';
jumpBtn.setAttribute('aria-label','점프');jumpBtn.innerHTML='⬆<span>점프</span>';
$('wrap').appendChild(jumpBtn);
var jumpFireAt=0;
function jumpFire(e){if(e){e.preventDefault();e.stopPropagation();}
 var t=Date.now();if(t-jumpFireAt<180)return;jumpFireAt=t;doJump();}
jumpBtn.addEventListener('pointerdown',jumpFire);
jumpBtn.addEventListener('touchstart',jumpFire,{passive:false});
jumpBtn.addEventListener('click',jumpFire);
$('startBtn').addEventListener('click',start);
$('retryBtn').addEventListener('click',start);
$('exitBtn').addEventListener('click',function(){try{parent.postMessage({type:'pb_exit'},'*');}catch(e){}});
cv.addEventListener('pointerdown',function(e){
 if(CFG.mode==='serve'&&state==='playing'){var bw=Math.min(92,W/4-14),x0=W/2-bw*2-18,y=H-118;
  for(var i=0;i<4;i++){var bx=x0+i*(bw+12);if(e.clientX>bx&&e.clientX<bx+bw&&e.clientY>y&&e.clientY<y+76)serveTap(i);}}
 if(CFG.mode==='race'&&state==='playing'){if(e.clientX<W/2)player.lane=Math.max(0,player.lane-1);else player.lane=Math.min(2,player.lane+1);}
 if(state==='playing'&&CFG.mode==='mine')mineTap(e.clientX,e.clientY);
 if(state==='playing'&&CFG.mode==='rhythm')rhythmTap(Math.min(3,Math.max(0,Math.floor(e.clientX/(W/4)))));
 if(state==='playing'&&CFG.mode==='defense')defenseTap(e.clientX,e.clientY);
 if(state==='playing'&&(CFG.mode==='stack'||CFG.mode==='archery'))action();
 if(state==='playing'&&CFG.mode==='subway')doJump();
 if(state==='playing'&&CFG.mode==='trainswitch'){
  var bestT=1,bdT=1e9;for(var ti2=0;ti2<3;ti2++){var dd=Math.abs(e.clientY-tsTrackY(ti2));
   if(dd<bdT){bdT=dd;bestT=ti2;}}
  tsSwitch=bestT;beep(820,.1,'square',.1);
  toast('🔀 분기기 → '+['🔴 1번선','🟠 2번선','🔵 3번선'][tsSwitch]);}});
function busHorn(){if(busHornCd>0)return;busHornCd=0.7;beep(392,.22,'square',.14);
 setTimeout(function(){beep(392,.18,'square',.12);},120);
 var moved=0;busCars.forEach(function(c){var dy=player.y-c.y;
  if(dy>40&&dy<340&&Math.abs((busRoadCx()+c.rel)-player.x)<110){
   c.rel+=((busRoadCx()+c.rel)<player.x?-1:1)*rand(80,120);moved++;}});
 toast(moved?'📯 빵빵! 앞차가 비켜준다':'📯 빵빵!');}
function action(){if(state!=='playing')return;
 if(CFG.mode==='rival'){rvFire();return;}
 if(CFG.mode==='schooltower'||CFG.mode==='noobtower'||CFG.mode==='ingingtower')return;
 if(CFG.mode==='busdrive'){busSpeed=Math.max(0.05,busSpeed*0.52);beep(240,.16,'sawtooth',.1);
  burst(player.x,player.y+70,'#cbd5e1',10);toast('🛑 급브레이크! 속도 '+Math.round(busSpeed*90)+'km');}
 else if(CFG.mode==='subescape'){
  if(subRepairCd>0)return;subRepairCd=0.16;
  var near=null,nd=1e9;subLeaks.forEach(function(lk){var d=Math.hypot(lk.x-player.x,lk.y-player.y);
   if(d<nd){nd=d;near=lk;}});
  if(near&&nd<92){near.hp--;beep(520+(4-near.hp)*90,.1,'square',.11);
   burst(near.x,near.y,'#7dd3fc',12);
   if(near.hp<=0){subLeaks.splice(subLeaks.indexOf(near),1);subFixed++;
    addScore(70,near.x,near.y-30);toast('🔧 누수 봉합! ('+subFixed+'곳)');
    if(subFixed%4===0){level++;toast('🌊 수압이 거세진다! Lv.'+level);updateHUD();}}
   else toast('🔧 수리 중… '+near.hp+'번 더!');}
  else{toast('누수 지점에 가까이 가서 눌러!');beep(200,.12,'sine',.09);}}
 else if(CFG.mode==='crane'){
  if(crFall||crRespawn>0)return;
  var lp=crLoadPos();
  crFall={x:lp.x,y:lp.y,vx:(crTrolleyV+Math.cos(crTheta)*crOmega*crCableL())*0.55,vy:40,rot:crTheta*0.7};
  beep(330,.18,'triangle',.12);toast('🏗️ 철골 투하!');}
 else if(CFG.mode==='desert'){
  if(desDashCd>0)return;desDashCd=1.1;
  var dx=joy.x,dy=joy.y;
  if(keys.KeyA||keys.ArrowLeft)dx-=1;if(keys.KeyD||keys.ArrowRight)dx+=1;
  if(keys.KeyW||keys.ArrowUp)dy-=1;if(keys.KeyS||keys.ArrowDown)dy+=1;
  var dl=Math.hypot(dx,dy);if(dl<0.2){dx=player.face;dy=0;dl=1;}
  player.vx+=dx/dl*520;player.vy+=dy/dl*520;
  burst(player.x,player.y,'#fbbf24',12);beep(500,.1,'triangle',.1);}
 else if(CFG.mode==='firefight'){
  if(ffWater<10){toast('💧 물이 없다! 왼쪽 소화전에서 채워');beep(190,.16,'sawtooth',.12);return;}
  var ft=null,fd=1e9;ffFires.forEach(function(f){var fp=ffCellPos(f.c,f.r);
   var d=Math.hypot(fp.x-player.x,fp.y-player.y);if(d<fd){fd=d;ft=f;}});
  if(!ft||fd>Math.min(430,H*0.72)){toast('🔥 불에 더 가까이 가서 뿌려!');beep(220,.12,'sine',.09);return;}
  ffWater-=11;ffSpray=0.32;ffSprayTgt=ft;ft.hp--;beep(340,.14,'sawtooth',.06);
  var fp2=ffCellPos(ft.c,ft.r);burst(fp2.x,fp2.y,'#7dd3fc',16);
  if(ft.hp<=0){ffFires.splice(ffFires.indexOf(ft),1);ffOut++;
   addScore(70,fp2.x,fp2.y-34);toast('🧯 진압 완료! ('+ffOut+'곳)');
   if(ffOut%4===0){level++;toast('🔥 불길이 거세진다! Lv.'+level);updateHUD();}}
  else toast('💦 물 뿌리는 중… '+ft.hp+'번 더!');}
 else if(CFG.mode==='trainswitch'){tsSwitch=(tsSwitch+1)%3;beep(820,.1,'square',.1);
  toast('🔀 분기기 → '+['🔴 1번선','🟠 2번선','🔵 3번선'][tsSwitch]);}
 else if(CFG.mode==='harbor'){
  if(hbAnchorCd>0)return;hbAnchorCd=1.4;player.vx*=0.32;player.vy*=0.32;
  burst(player.x,player.y+30,'#bae6fd',16);beep(240,.2,'triangle',.12);
  toast('⚓ 닻 내렸다! 속도가 확 줄었다');}
 else if(CFG.mode==='avalanche'){
  if(avDashCd>0)return;avDashCd=1.6;avGap=Math.min(1,avGap+0.16);
  burst(player.x,player.y+26,'#e0f2fe',18);beep(620,.12,'triangle',.1);
  toast('⛷️ 급가속! 눈사태에서 멀어진다');}
 else if(CFG.mode==='lighthouse'){
  if(lhFuel<18){toast('⛽ 연료가 부족해! 기름통을 모아');beep(190,.16,'sawtooth',.12);return;}
  lhFuel-=18;lhPulse=1;beep(180,.35,'sine',.18);setTimeout(function(){beep(920,.22,'triangle',.12);},60);
  var lampX=W/2,lampY=H*0.34,killed=0;
  enemies=enemies.filter(function(en){if(Math.hypot(en.x-lampX,en.y-lampY)<Math.min(W,H)*0.52){
   killed++;burst(en.x,en.y,'#fde68a',18);return false;}return true;});
  lhKills+=killed;if(killed){addScore(killed*30,lampX,lampY-70);toast('💡 빛 폭발! 그림자 '+killed+' 소멸');}
  else toast('💡 빛 폭발! (가까이 온 그림자만 사라져)');}
 else if(CFG.mode==='icerace'){player.vx*=0.42;player.vy*=0.42;
  burst(player.x,player.y+22,'#e0f2fe',12);beep(320,.12,'sawtooth',.07);}
 else if(CFG.mode==='subway'){if(subY>4){subVY=Math.min(subVY,-980);}
  else if(subSlide<=0){subSlide=0.58;beep(300,.1,'triangle',.09);
   burst(player.x,subGroundY()+4,'#fbbf24',7);}}
 else if(CFG.mode==='glider'){gliderFlap();}
 else if(CFG.mode==='collect'&&CFG.throw){var best=null,bd=1e9;
  enemies.forEach(function(en){var d=Math.hypot(en.x-player.x,en.y-player.y);if(d<bd){bd=d;best=en;}});
  var a=best?Math.atan2(best.y-player.y,best.x-player.x):(player.face>0?0:Math.PI);
  shots.push({x:player.x,y:player.y-24,vx:Math.cos(a)*520,vy:Math.sin(a)*520});beep(900,.08,'sine',.08);}
 else if(CFG.mode==='race'){/* boost */raceSpeed=Math.min(560,raceSpeed+60);beep(520,.1,'sawtooth',.06);}
 else if(CFG.mode==='mine'||CFG.mode==='rhythm'||CFG.mode==='defense'){/* 화면 탭으로 조작 */}
 else if(CFG.mode==='fish'){fishAction();}
 else if(CFG.mode==='stack'){stackDrop();}
 else if(CFG.mode==='archery'){archeryShoot();}
 else if(CFG.mode==='dodge'||CFG.mode==='soccer'||CFG.mode==='shooter'){player.vx+=joy.x*340;player.vy+=joy.y*340;burst(player.x,player.y,'#a5f3fc',8);beep(500,.08,'triangle',.09);}
 else if(CFG.mode==='collect'){/* dash */player.vx+=joy.x*260;player.vy+=joy.y*260;burst(player.x,player.y,'#ffffff',6);beep(440,.08,'triangle',.08);}}
function serveTap(i){if(state!=='playing'||!orders.length)return;var o=orders[0];
 if(o.seq[curSeq.length]===i){curSeq.push(i);beep(600+curSeq.length*90,.09,'triangle',.12);
  if(curSeq.length>=o.seq.length){orders.shift();curSeq=[];serveCombo++;
   addScore(30+serveCombo*5+Math.round(o.patience*2),W/2,H*0.4);burst(W/2,H*0.4,'#ffd34d',18);toast('🍕 완성! 콤보 x'+serveCombo);newOrder();}}
 else{curSeq=[];serveCombo=0;shake=6;beep(180,.18,'sawtooth',.12);toast('재료가 틀렸어! 처음부터');}}
function fishAction(){
 if(fishState==='wait'){fishState='cast';fishT=0;beep(700,.1,'sine',.1);}
 else if(fishState==='cast'){var p=fishPower; /* 0..1 pingpong, sweet 0.72..0.9 */
  if(p>0.7&&p<0.92){fishState='biteWait';fishT=rand(0.8,2.4);toast('🎣 던졌다! 입질 오면 눌러!');}
  else{fishState='wait';toast(p<=0.7?'너무 약해…':'너무 세게 던졌어!');beep(200,.15,'sine',.1);}}
 else if(fishState==='bite'){caught++;fishSize=Math.round(rand(12,60)+level*4);
  addScore(fishSize,W/2,H*0.42);burst(W/2,H*0.5,'#7dd3fc',22);toast('🐟 '+fishSize+'cm 잡았다!');beep(880,.2,'triangle',.15);
  fishState='wait';if(caught%4===0){level++;toast('레벨 업! 더 큰 물고기!');}}
 else if(fishState==='biteWait'){fishState='wait';toast('아직 입질이 없어…');}}

function mineTap(x,y){var gw=Math.min(W-40,520),gh=Math.min(H-210,560),x0=W/2-gw/2,y0=104,cw=gw/mineCols,ch=gh/mineRows;
 var cx=Math.floor((x-x0)/cw),cy=Math.floor((y-y0)/ch);if(cx<0||cy<0||cx>=mineCols||cy>=mineRows)return;
 var b=mineGrid[cy*mineCols+cx];if(b.open)return;b.hp--;beep(300+b.hp*80,.07,'square',.06);
 burst(x0+cw*(cx+.5),y0+ch*(cy+.5),'#d6a35c',7);
 if(b.hp>0)return;b.open=true;
 if(b.kind==='gem'){addScore(60,x,y);toast('💎 보석 발견!');}
 else if(b.kind==='gold'){addScore(35,x,y);toast('🪙 금덩이!');}
 else if(b.kind==='lava'){hurt();toast('🌋 용암이다!');}
 else addScore(5,x,y);
 if(mineGrid.every(function(q){return q.open;})){level++;toast('새 광맥! Lv.'+level);resetKeep();}}
function resetKeep(){var sc=score,tm=timeLeft;reset();score=sc;timeLeft=tm+15;updateHUD();}
function rhythmTap(lane){var best=null,bd=1e9;notes.forEach(function(n){if(n.lane===lane&&!n.hit){var d=Math.abs(n.y-(H-150));if(d<bd){bd=d;best=n;}}});
 if(best&&bd<74){best.hit=true;combo++;var pts=bd<28?50:25;addScore(pts+Math.min(30,combo),W/8+lane*W/4,H-210);
  float(W/8+lane*W/4,H-250,bd<28?'PERFECT!':'GOOD',bd<28?'#ffd34d':'#7dd3fc');beep(620+lane*140,.12,'triangle',.14);
  burst(W/8+lane*W/4,H-150,'#f0abfc',12);}
 else{combo=0;beep(180,.12,'sawtooth',.08);}}
function defensePath(){return[{x:-30,y:H*0.28},{x:W*0.72,y:H*0.28},{x:W*0.72,y:H*0.52},{x:W*0.24,y:H*0.52},{x:W*0.24,y:H*0.76},{x:W+30,y:H*0.76}];}
function defenseTap(x,y){if(y<96)return;var p=defensePath();
 for(var i=0;i<p.length-1;i++){var a=p[i],b=p[i+1];var d=Math.abs((b.y-a.y)*x-(b.x-a.x)*y+b.x*a.y-b.y*a.x)/Math.hypot(b.y-a.y,b.x-a.x);
  if(d<44&&x>Math.min(a.x,b.x)-30&&x<Math.max(a.x,b.x)+30&&y>Math.min(a.y,b.y)-30&&y<Math.max(a.y,b.y)+30){toast('길 위에는 못 세워!');return;}}
 for(var j=0;j<towers.length;j++)if(Math.hypot(towers[j].x-x,towers[j].y-y)<54){toast('이미 포탑이 있어!');return;}
 if(coins<35){toast('🪙 코인이 부족해 (35 필요)');beep(190,.15,'sawtooth',.1);return;}
 coins-=35;towers.push({x:x,y:y,cd:0});burst(x,y,'#7dd3fc',16);beep(740,.12,'triangle',.12);toast('🏰 포탑 설치! 남은 코인 '+coins);}
function stackDrop(){if(!stackCur)return;var prev=stackBlocks[stackBlocks.length-1];
 var left=Math.max(stackCur.x,prev.x),right=Math.min(stackCur.x+stackCur.w,prev.x+prev.w),w=right-left;
 if(w<=8){hurt();stackCur={x:40,w:prev.w};toast('놓쳤다!');return;}
 var perfect=Math.abs(stackCur.x-prev.x)<7;
 stackBlocks.push({x:left,w:w});addScore(perfect?60:30,W/2,H*0.34);if(perfect)toast('✨ 퍼펙트!');
 beep(perfect?1080:760,.14,'triangle',.13);burst(left+w/2,H*0.4,'#ffd34d',14);
 if(stackBlocks.length%6===0){level++;toast('레벨 '+level+'! 더 빨라진다');updateHUD();}
 stackCur={x:stackDir>0?20:W-20-w,w:w};}
function archeryShoot(){var tx=W/2,ty=H*0.36,ax=tx+Math.sin(aimT*1.7)*Math.min(150,W*0.32)+wind*36,ay=ty+Math.cos(aimT*2.3)*86;
 var d=Math.hypot(ax-tx,ay-ty);archeryHits++;
 var pts=d<24?100:d<52?60:d<88?30:d<128?10:0;
 arrows.push({x:ax,y:ay,life:1.4});addScore(pts,ax,ay-30);
 float(ax,ay-58,pts===100?'🎯 정중앙!':pts>0?pts+'점':'빗나감',pts>=60?'#ffd34d':'#fff');
 beep(pts>=60?1040:520,.16,'triangle',.13);wind=rand(-1,1);
 if(pts>=60&&archeryHits%3===0){level++;toast('레벨 '+level+'! 바람이 세진다');updateHUD();}}
/* ---------- update ---------- */
function movePlayer(dt){var mx=joy.x,my=joy.y;
 if(keys.KeyA||keys.ArrowLeft)mx-=1;if(keys.KeyD||keys.ArrowRight)mx+=1;
 if(keys.KeyW||keys.ArrowUp)my-=1;if(keys.KeyS||keys.ArrowDown)my+=1;
 var l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l;}
 var sp=CFG.speed||300;
 player.vx+=(mx*sp-player.vx)*Math.min(1,dt*10);player.vy+=(my*sp-player.vy)*Math.min(1,dt*10);
 player.x=clamp(player.x+player.vx*dt,34,W-34);player.y=clamp(player.y+player.vy*dt,86,H-40);
 if(Math.abs(mx)>0.1)player.face=mx>0?1:-1;
 if(Math.hypot(player.vx,player.vy)>30)player.walk+=dt*11;}
function hurt(){hp--;shake=10;beep(160,.25,'sawtooth',.16);burst(player.x,player.y,'#f87171',16);updateHUD();
 if(hp<=0)endGame(false);else toast('아야! 남은 체력 '+hp);}
function update(dt){T+=dt;
 parts=parts.filter(function(p){p.life+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=300*dt;return p.life<p.max;});
 floats=floats.filter(function(f){f.life+=dt;f.y-=44*dt;return f.life<1;});
 if(shake>0)shake=Math.max(0,shake-dt*26);
 if(state!=='playing')return;
 timeLeft-=dt;if(timeLeft<=0){timeLeft=0;updateHUD();endGame(score>0);return;}
 if(Math.ceil(timeLeft)!==update._s){update._s=Math.ceil(timeLeft);updateHUD();}
 if(player.jumpH>0||player.jumpV>0){player.jumpV-=1750*dt;player.jumpH+=player.jumpV*dt;
  if(player.jumpH<=0){player.jumpH=0;player.jumpV=0;burst(player.x,player.y+26,'#ffffff',6);}}
 if(CFG.mode==='collect'){
  movePlayer(dt);
  items=items.filter(function(it){if(Math.hypot(it.x-player.x,it.y-player.y)<44){
   addScore(it.kind==='star'?50:20,it.x,it.y);burst(it.x,it.y,it.kind==='star'?'#ffd34d':'#7dd3fc',14);beep(it.kind==='star'?1180:880,.12,'triangle',.12);
   spawnItem();if(score>=level*220){level++;spawnEnemy();toast('레벨 '+level+'! 더 빨라진다');updateHUD();}return false;}return true;});
  shots=shots.filter(function(s){s.x+=s.vx*dt;s.y+=s.vy*dt;var hit=false;
   enemies.forEach(function(en){if(Math.hypot(en.x-s.x,en.y-s.y)<34){en.stun=2.4;hit=true;burst(en.x,en.y,'#e0f2fe',16);addScore(15,en.x,en.y);}});
   return !hit&&s.x>-20&&s.x<W+20&&s.y>-20&&s.y<H+20;});
  enemies.forEach(function(en){if(en.hurtCd>0)en.hurtCd-=dt;
   if(en.stun>0){en.stun-=dt;return;}
   var dx=player.x-en.x,dy=player.y-en.y,d=Math.hypot(dx,dy)||1;
   en.x+=dx/d*en.sp*dt;en.y+=dy/d*en.sp*dt;en.ph+=dt*6;
   if(d<46&&en.hurtCd<=0&&player.jumpH<36){en.hurtCd=1.6;en.x-=dx/d*70;en.y-=dy/d*70;hurt();}});}
 else if(CFG.mode==='race'){
  raceSpeed=Math.min(520,raceSpeed+dt*7);raceDist+=raceSpeed*dt/50;
  if(Math.floor(raceDist/120)+1>level){level=Math.floor(raceDist/120)+1;toast('속도 업! Lv.'+level);updateHUD();}
  spawnT-=dt;if(spawnT<=0){spawnT=rand(0.55,1.0)-Math.min(0.25,level*0.03);
   if(Math.random()<0.72)raceObs.push({lane:(Math.random()*3)|0,y:-60});else raceCoins.push({lane:(Math.random()*3)|0,y:-40});}
  var laneW=Math.min(150,W/3.4),x0=W/2-laneW;
  player.laneX+=(x0+player.lane*laneW-player.laneX)*Math.min(1,dt*12);
  if(keys.ArrowLeft&&!update._l){player.lane=Math.max(0,player.lane-1);}update._l=!!keys.ArrowLeft;
  if(keys.ArrowRight&&!update._r){player.lane=Math.min(2,player.lane+1);}update._r=!!keys.ArrowRight;
  raceObs=raceObs.filter(function(o){o.y+=raceSpeed*dt;
   if(o.lane===player.lane&&Math.abs(o.y-(H-150))<52&&player.jumpH<34){hurt();return false;}return o.y<H+80;});
  raceCoins=raceCoins.filter(function(c){c.y+=raceSpeed*dt;
   if(c.lane===player.lane&&Math.abs(c.y-(H-150))<56){addScore(25,player.laneX,H-190);burst(player.laneX,H-150,'#ffd34d',12);beep(990,.1,'triangle',.12);return false;}return c.y<H+60;});
  score=Math.max(score,Math.floor(raceDist));updateHUD();}
 else if(CFG.mode==='serve'){
  orderT+=dt;if(orderT>9&&orders.length<3){orderT=0;newOrder();}
  if(orders.length){orders[0].patience-=dt;
   if(orders[0].patience<=0){orders.shift();curSeq=[];serveCombo=0;hurt();toast('손님이 화나서 갔어!');if(!orders.length)newOrder();}}
  if(score>=level*260){level++;toast('레벨 '+level+'! 주문이 복잡해진다');updateHUD();}}
 else if(CFG.mode==='shooter'){movePlayer(dt);spawnWaveT-=dt;
  if(spawnWaveT<=0){spawnWaveT=Math.max(0.7,2.0-level*0.16);spawnEnemy();var en=enemies[enemies.length-1];en.hp=2+Math.floor(level/2);en.maxhp=en.hp;}
  fireT-=dt;var tgt=null,td=1e9;enemies.forEach(function(en){var d=Math.hypot(en.x-player.x,en.y-player.y);if(d<td){td=d;tgt=en;}});
  if(tgt&&fireT<=0&&td<430){fireT=0.27;var a=Math.atan2(tgt.y-player.y,tgt.x-player.x);
   shots.push({x:player.x,y:player.y-26,vx:Math.cos(a)*640,vy:Math.sin(a)*640,dmg:1});beep(980,.05,'square',.045);}
  shots=shots.filter(function(s){s.x+=s.vx*dt;s.y+=s.vy*dt;var hit=false;
   enemies.forEach(function(en){if(!hit&&Math.hypot(en.x-s.x,en.y-s.y)<32){hit=true;en.hp=(en.hp||2)-1;burst(en.x,en.y,'#a3e635',10);
    if(en.hp<=0){en.dead=true;kills++;addScore(25,en.x,en.y);if(kills%8===0){level++;toast('웨이브 '+level+'!');updateHUD();}}}});
   return !hit&&s.x>-20&&s.x<W+20&&s.y>-20&&s.y<H+20;});
  enemies=enemies.filter(function(en){return !en.dead;});
  enemies.forEach(function(en){var dx=player.x-en.x,dy=player.y-en.y,d=Math.hypot(dx,dy)||1;
   en.x+=dx/d*en.sp*dt;en.y+=dy/d*en.sp*dt;en.ph+=dt*7;if(en.hurtCd>0)en.hurtCd-=dt;
   if(d<46&&en.hurtCd<=0){en.hurtCd=1.5;en.x-=dx/d*76;en.y-=dy/d*76;hurt();}});}
 else if(CFG.mode==='mine'){}
 else if(CFG.mode==='rhythm'){noteT-=dt;if(noteT<=0){noteT=Math.max(0.34,0.78-level*0.05);
   notes.push({lane:(Math.random()*4)|0,y:-40,hit:false});}
  var spd=300+level*36;notes=notes.filter(function(n){n.y+=spd*dt;
   if(!n.hit&&n.y>H-96){combo=0;float(n.lane*W/4+W/8,H-250,'MISS','#f87171');return false;}return !n.hit&&n.y<H+50;});
  if(score>=level*700){level++;toast('템포 업! Lv.'+level);updateHUD();}}
 else if(CFG.mode==='soccer'){movePlayer(dt);
  var bd=Math.hypot(ball.x-player.x,ball.y-player.y);
  if(bd<52){var ba=Math.atan2(ball.y-player.y,ball.x-player.x);
   ball.vx=Math.cos(ba)*(240+Math.hypot(player.vx,player.vy)*0.9);ball.vy=Math.sin(ba)*(240+Math.hypot(player.vx,player.vy)*0.9);}
  ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.vx*=Math.pow(0.32,dt);ball.vy*=Math.pow(0.32,dt);
  if(ball.x<26){ball.x=26;ball.vx*=-0.7;}if(ball.x>W-26){ball.x=W-26;ball.vx*=-0.7;}
  if(ball.y>H-36){ball.y=H-36;ball.vy*=-0.7;}
  if(ball.y<118&&Math.abs(ball.x-W/2)<86){goals++;addScore(150,W/2,150);burst(W/2,130,'#ffd34d',34);toast('⚽ 골!!! '+goals+'골');
   beep(880,.3,'triangle',.16);ball.x=W/2;ball.y=H*0.62;ball.vx=0;ball.vy=0;player.x=W/2;player.y=H*0.78;
   if(goals%2===0){level++;enemies.forEach(function(en){en.sp+=16;});toast('수비가 빨라진다! Lv.'+level);updateHUD();}}
  else if(ball.y<96){ball.y=96;ball.vy*=-0.7;}
  enemies.forEach(function(en){var dx=ball.x-en.x,dy=ball.y-en.y,d=Math.hypot(dx,dy)||1;
   en.x+=dx/d*en.sp*dt;en.y+=dy/d*en.sp*dt;en.ph+=dt*8;if(en.hurtCd>0)en.hurtCd-=dt;
   if(d<40&&en.hurtCd<=0){en.hurtCd=2.2;ball.x=W/2;ball.y=H*0.62;ball.vx=0;ball.vy=0;toast('🛡️ 수비에게 뺏겼다!');beep(220,.2,'sawtooth',.12);}});}
 else if(CFG.mode==='defense'){defSpawnT-=dt;
  if(defSpawnT<=0){defSpawnT=Math.max(0.8,2.1-level*0.18);var p0=defensePath()[0];
   defEnemies.push({x:p0.x,y:p0.y,seg:0,hp:3+level,maxhp:3+level,sp:rand(52,72)+level*5,ph:rand(0,TAU)});}
  var path=defensePath();
  defEnemies=defEnemies.filter(function(en){var t=path[en.seg+1];if(!t)return false;
   var dx=t.x-en.x,dy=t.y-en.y,d=Math.hypot(dx,dy)||1;en.x+=dx/d*en.sp*dt;en.y+=dy/d*en.sp*dt;en.ph+=dt*7;
   if(d<12)en.seg++;
   if(en.seg>=path.length-1){hurt();toast('💎 크리스탈이 공격받았다!');return false;}
   return en.hp>0;});
  towers.forEach(function(tw){tw.cd-=dt;var tgt=null,td=190;
   defEnemies.forEach(function(en){var d=Math.hypot(en.x-tw.x,en.y-tw.y);if(d<td){td=d;tgt=en;}});
   if(tgt&&tw.cd<=0){tw.cd=0.55;var a=Math.atan2(tgt.y-tw.y,tgt.x-tw.x);
    defShots.push({x:tw.x,y:tw.y-26,vx:Math.cos(a)*560,vy:Math.sin(a)*560});beep(860,.05,'square',.04);}});
  defShots=defShots.filter(function(s){s.x+=s.vx*dt;s.y+=s.vy*dt;var hit=false;
   defEnemies.forEach(function(en){if(!hit&&Math.hypot(en.x-s.x,en.y-s.y)<30){hit=true;en.hp--;burst(en.x,en.y,'#7dd3fc',9);
    if(en.hp<=0){coins+=16;addScore(30,en.x,en.y);float(en.x,en.y-34,'+16🪙','#ffd34d');
     if(score>=level*420){level++;toast('웨이브 '+level+'!');updateHUD();}}}});
   return !hit&&s.x>-20&&s.x<W+20&&s.y>-20&&s.y<H+20;});}
 else if(CFG.mode==='dodge'){movePlayer(dt);meteorT-=dt;
  if(meteorT<=0){meteorT=Math.max(0.28,0.85-level*0.07);
   meteors.push({x:rand(0,W),y:-40,vx:rand(-90,90),vy:rand(300,460)+level*26,r:rand(16,28),rot:rand(0,TAU)});}
  meteors=meteors.filter(function(m){m.x+=m.vx*dt;m.y+=m.vy*dt;m.rot+=dt*3;
   if(Math.hypot(m.x-player.x,m.y-(player.y-18))<m.r+24){hurt();return false;}return m.y<H+60;});
  items=items.filter(function(it){if(Math.hypot(it.x-player.x,it.y-player.y)<46){
   addScore(35,it.x,it.y);burst(it.x,it.y,'#ffd34d',14);beep(1040,.12,'triangle',.12);spawnItem();
   if(score>=level*320){level++;toast('운석이 더 쏟아진다! Lv.'+level);updateHUD();}return false;}return true;});}
 else if(CFG.mode==='stack'){if(stackCur){stackCur.x+=stackDir*(190+level*34)*dt;
   if(stackCur.x<14){stackCur.x=14;stackDir=1;}if(stackCur.x+stackCur.w>W-14){stackCur.x=W-14-stackCur.w;stackDir=-1;}}}
 else if(CFG.mode==='archery'){aimT+=dt*(1+level*0.12);
  arrows=arrows.filter(function(a){a.life-=dt;return a.life>0;});}
 else if(CFG.mode==='lighthouse'){
  movePlayer(dt);
  player.x=clamp(player.x+Math.sin(T*0.9)*46*dt,34,W-34); /* 거센 바람 */
  lhTime+=dt;lhScoreT+=dt;
  if(lhScoreT>=1){lhScoreT-=1;score+=5;updateHUD();}
  var newLv=1+Math.floor(lhTime/24);
  if(newLv>level){level=newLv;toast('🌩️ 폭풍이 거세진다! Lv.'+level);updateHUD();}
  lhFuel=Math.max(0,lhFuel-dt*(1.8+level*0.35));
  if(lhPulse>0)lhPulse=Math.max(0,lhPulse-dt*1.8);
  if(lhFuel<=0){lhDrainT+=dt;if(lhDrainT>=2.6){lhDrainT=0;toast('🕯️ 불빛이 꺼져 간다! 기름통을 모아');hurt();}}
  else lhDrainT=0;
  lhSpawnT-=dt;
  if(lhSpawnT<=0){lhSpawnT=Math.max(0.5,1.65-level*0.16);spawnEnemy();
   var sh=enemies[enemies.length-1];sh.sp=rand(44,66)+level*8;sh.hp=1;}
  var lampX2=W/2,lampY2=H*0.34;
  enemies=enemies.filter(function(en){
   var dx=lampX2-en.x,dy=lampY2-en.y,d=Math.hypot(dx,dy)||1;
   var sp=en.sp*(lhFuel<=0?1.45:1);
   en.x+=dx/d*sp*dt;en.y+=dy/d*sp*dt;en.ph+=dt*7;if(en.hurtCd>0)en.hurtCd-=dt;
   if(d<56){lhFuel=Math.max(0,lhFuel-12);shake=9;burst(lampX2,lampY2,'#f87171',20);
    toast('👤 그림자가 등대를 덮쳤다! 연료 -12');beep(150,.3,'sawtooth',.16);return false;}
   var pd=Math.hypot(en.x-player.x,en.y-player.y);
   if(pd<44&&en.hurtCd<=0&&player.jumpH<34){en.hurtCd=1.6;
    en.x-=(player.x-en.x)/(pd||1)*76;en.y-=(player.y-en.y)/(pd||1)*76;hurt();}
   return true;});
  items=items.filter(function(it){
   if(Math.hypot(it.x-player.x,it.y-player.y)<48){
    lhFuel=Math.min(100,lhFuel+34);addScore(20,it.x,it.y);
    burst(it.x,it.y,'#fbbf24',16);beep(760,.14,'triangle',.13);
    toast('⛽ 연료 +34');spawnOil();return false;}return true;});}
 else if(CFG.mode==='icerace'){
  var imx=joy.x,imy=joy.y;
  if(keys.KeyA||keys.ArrowLeft)imx-=1;if(keys.KeyD||keys.ArrowRight)imx+=1;
  if(keys.KeyW||keys.ArrowUp)imy-=1;if(keys.KeyS||keys.ArrowDown)imy+=1;
  var il=Math.hypot(imx,imy);if(il>1){imx/=il;imy/=il;}
  player.vx+=imx*560*dt;player.vy+=imy*560*dt;
  var fr=Math.pow(0.52,dt);player.vx*=fr;player.vy*=fr; /* 빙판: 잘 안 멈춘다 */
  var isp=Math.hypot(player.vx,player.vy);
  if(isp>470){player.vx*=470/isp;player.vy*=470/isp;}
  player.x+=player.vx*dt;player.y+=player.vy*dt;
  if(player.x<40){player.x=40;player.vx*=-0.55;}if(player.x>W-40){player.x=W-40;player.vx*=-0.55;}
  if(player.y<104){player.y=104;player.vy*=-0.55;}if(player.y>H-44){player.y=H-44;player.vy*=-0.55;}
  if(Math.abs(player.vx)>24)player.face=player.vx>0?1:-1;
  player.walk+=dt*(4+isp*0.035);
  var gate=iceGatePos(iceCp);
  if(Math.hypot(gate.x-player.x,gate.y-player.y)<62){
   iceCp++;addScore(80,gate.x,gate.y-40);timeLeft+=4;
   burst(gate.x,gate.y,'#7dd3fc',24);beep(990,.16,'triangle',.14);
   if(iceCp>=6){iceCp=0;iceLap++;level++;addScore(200,W/2,H*0.4);
    toast('🏁 '+iceLap+'바퀴 완주! 균열이 늘어난다 Lv.'+level);
    iceCracks.push({x:rand(W*0.16,W*0.84),y:rand(H*0.2,H*0.8),r:rand(34,58),rot:rand(0,TAU),cd:0});}
   else toast('🚩 체크포인트 '+iceCp+'/6 · 시간 +4초');
   updateHUD();}
  iceCracks.forEach(function(cr){if(cr.cd>0)cr.cd-=dt;
   if(cr.cd<=0&&player.jumpH<30&&Math.hypot(cr.x-player.x,(cr.y-player.y)*1.5)<cr.r){
    cr.cd=2.6;player.vx*=0.3;player.vy*=0.3;shake=8;
    toast('🧊 균열에 걸렸다! 점프로 넘어가');hurt();}});}
 else if(CFG.mode==='subway'){
  subSpeed=Math.min(760,subSpeed+dt*9);subDist+=subSpeed*dt/50;
  score=Math.floor(subDist)+subCoinN*25;
  var sLv=1+Math.floor(subDist/170);
  if(sLv>level){level=sLv;toast('🚇 더 빨라진다! Lv.'+level);}
  updateHUD();
  if(subSlide>0)subSlide-=dt;
  if(subY>0||subVY>0){subVY-=2050*dt;subY+=subVY*dt;
   if(subY<=0){subY=0;subVY=0;burst(player.x,subGroundY()+6,'#cbd5e1',6);}}
  player.x=W*0.24;player.y=subGroundY()-subY;player.walk+=dt*13;
  subSpawnT-=dt;
  if(subSpawnT<=0){subSpawnT=rand(1.15,1.65)*Math.max(0.66,520/subSpeed);
   var kind=Math.random()<0.52?'low':'high';
   subObs.push({x:W+90,kind:kind,w:kind==='low'?rand(46,74):rand(70,104)});
   if(Math.random()<0.55){var cy=subGroundY()-(kind==='low'?118:36);
    for(var ci2=0;ci2<3;ci2++)subCoins.push({x:W+170+ci2*46,y:cy-Math.sin(ci2/2*Math.PI)*22});}}
  subObs=subObs.filter(function(o){o.x-=subSpeed*dt;
   var overlap=Math.abs(o.x-player.x)<o.w/2+20;
   if(overlap){
    if(o.kind==='low'&&subY<46){toast('🚧 장애물에 걸렸다! 점프!');hurt();return false;}
    if(o.kind==='high'&&subSlide<=0){toast('🪧 간판에 부딪혔다! 슬라이드!');hurt();return false;}}
   return o.x>-110;});
  subCoins=subCoins.filter(function(c){c.x-=subSpeed*dt;
   if(Math.hypot(c.x-player.x,c.y-(player.y-30))<48){subCoinN++;
    burst(c.x,c.y,'#ffd34d',12);beep(1080,.1,'triangle',.11);
    float(c.x,c.y-24,'+25');return false;}return c.x>-50;});}
 else if(CFG.mode==='glider'){
  var gmx=joy.x,gmy=joy.y;
  if(keys.KeyA||keys.ArrowLeft)gmx-=1;if(keys.KeyD||keys.ArrowRight)gmx+=1;
  if(keys.KeyW||keys.ArrowUp)gmy-=1;if(keys.KeyS||keys.ArrowDown)gmy+=1;
  player.vx+=gmx*1150*dt;player.vy+=(gmy*1050+95)*dt;
  var gfr=Math.pow(0.5,dt);player.vx*=gfr;player.vy*=gfr;
  player.x=clamp(player.x+player.vx*dt,44,W-44);
  player.y+=player.vy*dt;
  if(player.y<92){player.y=92;player.vy=Math.max(player.vy,0);}
  if(Math.abs(player.vx)>24)player.face=player.vx>0?1:-1;
  if(glFlapCd>0)glFlapCd-=dt;if(glHurtCd>0)glHurtCd-=dt;
  glAlt-=dt*(3.1+level*0.25);
  var flySp=250+level*22;
  glSpawnT-=dt;
  if(glSpawnT<=0){glSpawnT=rand(1.5,2.3);
   glRings.push({x:W+80,y:rand(H*0.2,H*0.72),r:52,passed:false});}
  glCloudT-=dt;
  if(glCloudT<=0){glCloudT=Math.max(0.9,2.2-level*0.22);
   glClouds.push({x:W+110,y:rand(H*0.16,H*0.78),r:rand(44,72),ph:rand(0,TAU)});}
  glUpT-=dt;
  if(glUpT<=0){glUpT=rand(4.5,7);glUp.push({x:W+70,w:rand(64,96)});}
  glRings=glRings.filter(function(rg2){var prevX=rg2.x;rg2.x-=flySp*dt;
   if(!rg2.passed&&prevX>=player.x&&rg2.x<player.x){rg2.passed=true;
    if(Math.abs(rg2.y-player.y)<rg2.r){glRingsHit++;glAlt=Math.min(120,glAlt+11);
     addScore(90,player.x,player.y-60);burst(player.x,player.y,'#ffd34d',24);
     beep(1180,.18,'triangle',.14);toast('⭕ 링 통과! 고도 +11 ('+glRingsHit+'개)');
     if(glRingsHit%5===0){level++;toast('🌪️ 폭풍 구름이 늘어난다! Lv.'+level);updateHUD();}}
    else{float(player.x,player.y-60,'링 놓침','#f87171');beep(240,.14,'sine',.1);}}
   return rg2.x>-90;});
  glUp=glUp.filter(function(u){u.x-=flySp*dt;
   if(Math.abs(u.x-player.x)<u.w/2){player.vy-=620*dt;glAlt=Math.min(120,glAlt+7*dt);}
   return u.x>-110;});
  glClouds=glClouds.filter(function(cl){cl.x-=(flySp+36)*dt;cl.ph+=dt*3;
   if(glHurtCd<=0&&Math.hypot(cl.x-player.x,cl.y-player.y)<cl.r*0.82){
    glHurtCd=1.8;glAlt-=13;player.vy+=240;shake=10;
    toast('⛈️ 폭풍 구름에 휘말렸다! 고도 -13');hurt();}
   return cl.x>-140;});
  if(player.y>H-64){player.y=H-64;player.vy=-300;
   if(glHurtCd<=0){glHurtCd=1.8;glAlt-=10;toast('🌊 바다에 닿을 뻔했다!');hurt();}}
  if(state==='playing'&&glAlt<=0){glAlt=0;toast('🪂 고도를 잃고 추락했다…');endGame(false);}}
 else if(CFG.mode==='busdrive'){
  var bmx=joy.x,bmy=joy.y;
  if(keys.KeyA||keys.ArrowLeft)bmx-=1;if(keys.KeyD||keys.ArrowRight)bmx+=1;
  if(keys.KeyW||keys.ArrowUp)bmy-=1;if(keys.KeyS||keys.ArrowDown)bmy+=1;
  busSpeed=clamp(busSpeed-bmy*0.34*dt+(0.36-busSpeed)*0.12*dt,0.04,1);
  if(busHurtCd>0)busHurtCd-=dt;if(busHornCd>0)busHornCd-=dt;
  var scroll=busSpeed*640;busDist+=scroll*dt/50;
  player.x=clamp(player.x+bmx*(235+busSpeed*125)*dt,36,W-36);
  player.y=H*0.76;player.walk+=dt*4;
  var cx=busRoadCx(),half=busRoadHalf();
  if(Math.abs(player.x-cx)>half-26){busSpeed=Math.max(0.08,busSpeed-0.5*dt);shake=Math.max(shake,3);
   if(busHurtCd<=0&&Math.abs(player.x-cx)>half+10){busHurtCd=3;toast('⚠️ 차선 이탈! 도로로 돌아와');hurt();}}
  busSpawnT-=dt;
  if(busSpawnT<=0){busSpawnT=rand(1.5,2.4)/Math.max(0.5,busSpeed+0.35)-Math.min(0.5,level*0.05);
   busCars.push({rel:[-0.52,0,0.52][(Math.random()*3)|0]*half,y:-90,
    sp:rand(0.16,0.3),col:['#334155','#7f1d1d','#164e63','#3f3f46'][(Math.random()*4)|0]});}
  busStopT-=dt;
  if(busStopT<=0){busStopT=rand(7.5,10.5);
   busStops.push({rel:half-40,y:-120,pax:2+((Math.random()*4)|0),done:false});}
  busLightT-=dt;
  if(busLightT<=0){busLightT=rand(9,14);busLights.push({y:-80,ph:rand(0,6),done:false});}
  busCars=busCars.filter(function(c){c.y+=(scroll-c.sp*640)*dt;
   c.rel=clamp(c.rel,-half+44,half-44);
   if(busHurtCd<=0&&Math.abs((cx+c.rel)-player.x)<56&&Math.abs(c.y-player.y)<92&&busSpeed>0.22){
    busHurtCd=2;busSpeed*=0.38;toast('💥 접촉 사고! 속도를 줄여');hurt();return false;}
   return c.y<H+130;});
  busStops=busStops.filter(function(st){st.y+=scroll*dt;
   if(!st.done&&st.y>=player.y){st.done=true;
    var inZone=Math.abs((cx+st.rel)-player.x)<86;
    if(inZone&&busSpeed<0.34){busPax+=st.pax;busServed++;
     addScore(60+st.pax*25,player.x,player.y-110);timeLeft+=6;
     burst(cx+st.rel,player.y-40,'#4ade80',22);beep(880,.2,'triangle',.14);
     toast('🚏 승객 '+st.pax+'명 탑승! 시간 +6초 (총 '+busPax+'명)');
     if(busServed%3===0){level++;toast('🚌 배차 간격이 빡빡해진다! Lv.'+level);updateHUD();}}
    else if(inZone){toast('🚏 너무 빨라서 못 섰다! 정류장 앞에선 감속');beep(220,.2,'sawtooth',.12);}
    else toast('🚏 정류장을 지나쳤다… 오른쪽 차선으로 붙어');}
   return st.y<H+150;});
  busLights=busLights.filter(function(li){li.y+=scroll*dt;
   if(!li.done&&li.y>=player.y-60){li.done=true;
    var red=Math.sin(T*0.9+li.ph)>0.1;
    if(red&&busSpeed>0.34){timeLeft=Math.max(1,timeLeft-5);shake=8;
     toast('🚦 신호 위반! 시간 -5초');beep(180,.3,'sawtooth',.15);}
    else if(!red){addScore(30,player.x,player.y-120);toast('🚦 신호 통과 +30');}}
   return li.y<H+120;});
  score=Math.max(score,Math.floor(busDist*2)+busPax*40);updateHUD();}
 else if(CFG.mode==='subescape'){
  movePlayer(dt);
  player.x=clamp(player.x,54,W-54);player.y=clamp(player.y,H*0.3,H-56);
  if(subRepairCd>0)subRepairCd-=dt;
  subLeakT-=dt;
  if(subLeakT<=0){subLeakT=Math.max(1.7,4.4-level*0.42);
   var wall=Math.random();
   subLeaks.push(wall<0.55?{x:rand(70,W-70),y:H*0.27,hp:4,ph:rand(0,TAU)}
    :{x:Math.random()<0.5?44:W-44,y:rand(H*0.36,H*0.8),hp:4,ph:rand(0,TAU)});
   toast('💦 누수 발생! 산소가 빨리 닳는다');beep(300,.18,'sawtooth',.1);}
  subO2=Math.max(0,subO2-dt*(1.05+subLeaks.length*0.62+level*0.12));
  if(subO2<=0){subO2T+=dt;if(subO2T>=2.4){subO2T=0;toast('🫧 산소가 없다! 산소통을 찾아');hurt();}}
  else subO2T=0;
  subLeaks.forEach(function(lk){lk.ph+=dt*9;
   if(Math.random()<dt*22)parts.push({x:lk.x,y:lk.y,vx:rand(-70,70)+(lk.x<W/2?90:-90),
    vy:rand(40,170),life:0,max:rand(.3,.6),col:'#7dd3fc',r:rand(2,4)});});
  items=items.filter(function(it){
   if(Math.hypot(it.x-player.x,it.y-player.y)<50){subO2=Math.min(100,subO2+30);
    addScore(25,it.x,it.y);burst(it.x,it.y,'#4ade80',18);beep(760,.16,'triangle',.13);
    toast('🫧 산소 +30');setTimeout(spawnO2Tank,rand(2500,5000));return false;}return true;});
  score+=0;updateHUD();}
 else if(CFG.mode==='crane'){
  var cmx=joy.x;
  if(keys.KeyA||keys.ArrowLeft)cmx-=1;if(keys.KeyD||keys.ArrowRight)cmx+=1;
  var prevV=crTrolleyV;
  crTrolleyV+=(cmx*340-crTrolleyV)*Math.min(1,dt*5);
  crTrolley=clamp(crTrolley+crTrolleyV*dt,W*0.14,W*0.88);
  var cax=(crTrolleyV-prevV)/Math.max(dt,0.001);
  crWindT-=dt;
  if(crWindT<=0){crWindT=rand(4,7);crWind=rand(-1,1)*(0.5+level*0.14);
   if(Math.abs(crWind)>0.55)toast(crWind>0?'🌬️ 돌풍이 오른쪽으로 민다!':'🌬️ 돌풍이 왼쪽으로 민다!');}
  crWind*=Math.pow(0.45,dt);
  var L=crCableL();
  crOmega+=(-(1500/L)*Math.sin(crTheta)-cax/L*0.9+crWind*0.55)*dt;
  crOmega*=Math.pow(0.82,dt);
  crTheta=clamp(crTheta+crOmega*dt,-0.95,0.95);
  crTargetX=W/2+Math.sin(T*0.32)*W*0.2;
  player.x=crTrolley;player.y=H*0.16;
  if(crRespawn>0){crRespawn-=dt;if(crRespawn<=0){crTheta=rand(-0.4,0.4);crOmega=0;}}
  if(crFall){crFall.vy+=1500*dt;crFall.x+=crFall.vx*dt;crFall.y+=crFall.vy*dt;
   crFall.rot+=crFall.vx*0.0006;
   var landY=H*0.84-Math.min(crStack,10)*26;
   if(crFall.y>=landY){var zoneW=Math.max(84,172-level*12);
    var off=Math.abs(crFall.x-crTargetX);
    if(off<zoneW/2){crStack++;var pts=off<18?120:off<40?80:50;
     addScore(pts,crFall.x,landY-50);burst(crFall.x,landY,'#fbbf24',24);
     beep(pts===120?1180:820,.2,'triangle',.14);
     toast(pts===120?'🎯 완벽한 착지! 철골 '+crStack+'개':'🏗️ 철골 적재 '+crStack+'개');
     if(crStack%3===0){level++;toast('🏢 목표 구간이 좁아진다! Lv.'+level);updateHUD();}}
    else{toast('💥 철골이 떨어졌다! 흔들림을 잡고 놓아');hurt();}
    crFall=null;crRespawn=0.7;}}}
 else if(CFG.mode==='desert'){
  movePlayer(dt);
  if(desCarry){player.vx*=Math.pow(0.6,dt);player.vy*=Math.pow(0.6,dt);}
  if(desDashCd>0)desDashCd-=dt;
  desPillars.forEach(function(pl){var dx=player.x-pl.x,dy=player.y-pl.y,d=Math.hypot(dx,dy);
   if(d<pl.r+26&&d>0){player.x=pl.x+dx/d*(pl.r+26);player.y=pl.y+dy/d*(pl.r+26);}});
  desStormT-=dt;
  if(desStorm<=0&&desStormT<=0){desStorm=rand(4.5,6);desStormT=rand(10,14)-Math.min(3,level);
   toast('🌪️ 모래폭풍! 시야가 사라진다');beep(160,.5,'sawtooth',.1);}
  if(desStorm>0){desStorm-=dt;
   player.x=clamp(player.x+Math.sin(T*0.7)*130*dt,34,W-34);
   if(Math.random()<dt*40)parts.push({x:rand(0,W),y:rand(0,H),vx:rand(320,560),
    vy:rand(-40,60),life:0,max:rand(.3,.7),col:'#d6a35c',r:rand(2,4)});}
  desTrapT-=dt;
  if(desTrapT<=0){desTrapT=Math.max(0.9,2.3-level*0.22);
   desTraps.push({x:clamp(player.x+rand(-190,190),50,W-50),
    y:clamp(player.y+rand(-170,170),110,H-60),t:0});}
  desTraps=desTraps.filter(function(tr){tr.t+=dt;
   if(tr.t>0.95&&tr.t<2.1&&player.jumpH<30&&Math.hypot(tr.x-player.x,tr.y-player.y)<44){
    tr.t=99;toast('🗡️ 가시 함정! 경고 표시를 피해');hurt();return false;}
   return tr.t<2.1;});
  if(!desCarry&&desRelic&&Math.hypot(desRelic.x-player.x,desRelic.y-player.y)<50){
   desCarry=true;desRelic=null;burst(player.x,player.y,'#ffd34d',20);
   beep(980,.16,'triangle',.13);toast('🏺 유물 획득! 제단으로 운반해 (무거워서 느려진다)');}
  if(desCarry&&Math.hypot(W/2-player.x,H*0.24-player.y)<72){
   desCarry=false;desDelivered++;addScore(110,W/2,H*0.24-40);timeLeft+=8;
   burst(W/2,H*0.24,'#ffd34d',32);beep(1180,.24,'triangle',.15);
   toast('🏺 유물 봉헌 '+desDelivered+'개! 시간 +8초');spawnRelic();
   if(desDelivered%2===0){level++;toast('🌪️ 폭풍과 함정이 거세진다! Lv.'+level);updateHUD();}}}
 else if(CFG.mode==='schooltower'||CFG.mode==='noobtower'||CFG.mode==='ingingtower'){twUpdate(dt);}
 else if(CFG.mode==='rival'){rvUpdate(dt);}
 else if(CFG.mode==='firefight'){
  movePlayer(dt);player.y=clamp(player.y,H*0.6,H-40);
  if(ffSpray>0)ffSpray-=dt;if(ffHurtCd>0)ffHurtCd-=dt;
  if(player.x<W*0.2&&player.y>H*0.72){ffWater=Math.min(100,ffWater+55*dt);
   if(Math.random()<dt*8)float(player.x,player.y-70,'💧 충전 중','#7dd3fc');}
  ffSpawnT-=dt;
  if(ffSpawnT<=0){ffSpawnT=Math.max(1.6,4.6-level*0.5);
   if(ffFires.length<9){spawnFire();toast('🔥 새 불길이 번졌다!');beep(300,.16,'sawtooth',.09);}}
  var newFires=[];
  ffFires.forEach(function(f){f.age+=dt;f.ph+=dt*9;f.spread-=dt;
   if(f.spread<=0){f.spread=Math.max(3.4,7.5-level*0.6);
    var nb=[[1,0],[-1,0],[0,1],[0,-1]][(Math.random()*4)|0];
    var nc=f.c+nb[0],nr=f.r+nb[1];
    if(nc>=0&&nc<4&&nr>=0&&nr<3&&!ffFires.some(function(q){return q.c===nc&&q.r===nr;})
     &&!newFires.some(function(q){return q.c===nc&&q.r===nr;})){
     newFires.push({c:nc,r:nr,hp:3,max:3,age:0,spread:rand(6,9),ph:rand(0,TAU)});
     toast('🔥 불이 옆 창문으로 번졌다!');}}
   if(f.age>17&&ffHurtCd<=0){ffHurtCd=3;f.age=8;f.hp=Math.min(4,f.hp+1);
    toast('🏢 불길이 건물 전체를 위협한다!');hurt();}});
  ffFires=ffFires.concat(newFires);
  if(Math.random()<dt*20&&ffFires.length){var sf=ffFires[(Math.random()*ffFires.length)|0];
   var sp3=ffCellPos(sf.c,sf.r);
   parts.push({x:sp3.x+rand(-24,24),y:sp3.y-16,vx:rand(-26,26)+Math.sin(T*0.8)*30,
    vy:rand(-120,-60),life:0,max:rand(.5,1),col:'#f97316',r:rand(3,6)});}}
 else if(CFG.mode==='trainswitch'){
  if(tsSwitchCd>0)tsSwitchCd-=dt;
  var tmy=joy.y;
  if(keys.KeyW||keys.ArrowUp)tmy-=1;if(keys.KeyS||keys.ArrowDown)tmy+=1;
  if(tsSwitchCd<=0&&tmy<-0.55){tsSwitch=Math.max(0,tsSwitch-1);tsSwitchCd=0.28;beep(700,.08,'square',.08);}
  if(tsSwitchCd<=0&&tmy>0.55){tsSwitch=Math.min(2,tsSwitch+1);tsSwitchCd=0.28;beep(700,.08,'square',.08);}
  tsSpawnT-=dt;
  if(tsSpawnT<=0){tsSpawnT=Math.max(1.5,3.4-level*0.32);
   tsTrains.push({x:-120,target:(Math.random()*3)|0,assigned:-1,
    sp:rand(150,190)+level*22,ph:rand(0,TAU)});}
  tsTrains=tsTrains.filter(function(tr){tr.x+=tr.sp*dt;tr.ph+=dt*8;
   if(tr.assigned<0&&tr.x>=W*0.45){tr.assigned=tsSwitch;
    beep(tr.assigned===tr.target?880:300,.14,'square',.1);}
   if(tr.x>W-70){
    if(tr.assigned===tr.target){tsDone++;addScore(90,W-120,tsTrackY(tr.target)-50);
     timeLeft+=3;burst(W-90,tsTrackY(tr.target),'#4ade80',22);
     toast('🚂 정확히 도착! ('+tsDone+'대) 시간 +3초');
     if(tsDone%4===0){level++;toast('🚂 열차가 빨라진다! Lv.'+level);updateHUD();}}
    else{toast('💥 엉뚱한 승강장! 색깔을 맞춰 분기해');hurt();}
    return false;}
   return true;});
  player.x=W*0.45;player.y=tsTrackY(tsSwitch);}
 else if(CFG.mode==='harbor'){
  var hmx=joy.x,hmy=joy.y;
  if(keys.KeyA||keys.ArrowLeft)hmx-=1;if(keys.KeyD||keys.ArrowRight)hmx+=1;
  if(keys.KeyW||keys.ArrowUp)hmy-=1;if(keys.KeyS||keys.ArrowDown)hmy+=1;
  var hl2=Math.hypot(hmx,hmy);if(hl2>1){hmx/=hl2;hmy/=hl2;}
  player.vx+=hmx*330*dt;player.vy+=hmy*330*dt;
  player.vx+=Math.sin(T*0.55)*54*dt; /* 조류 */
  player.vy+=Math.cos(T*0.42)*30*dt;
  var hfr=Math.pow(0.62,dt);player.vx*=hfr;player.vy*=hfr; /* 관성: 잘 안 멈춘다 */
  player.x+=player.vx*dt;player.y+=player.vy*dt;
  hbSpeed=Math.hypot(player.vx,player.vy);
  if(player.x<52){player.x=52;player.vx*=-0.45;}if(player.x>W-52){player.x=W-52;player.vx*=-0.45;}
  if(player.y<120){player.y=120;player.vy*=-0.45;}if(player.y>H-52){player.y=H-52;player.vy*=-0.45;}
  if(Math.abs(player.vx)>20)player.face=player.vx>0?1:-1;
  player.walk+=dt*3;
  if(hbHurtCd>0)hbHurtCd-=dt;if(hbAnchorCd>0)hbAnchorCd-=dt;
  hbBuoys.forEach(function(b){b.ph+=dt*2.4;
   if(hbHurtCd<=0&&Math.hypot(b.x-player.x,b.y-player.y)<52){
    hbHurtCd=1.8;player.vx*=-0.4;player.vy*=-0.4;
    toast('🛟 부표에 부딪혔다! 조류를 읽어');hurt();}});
  var dock=hbDockPos();
  if(Math.abs(player.x-dock.x)<dock.w/2&&Math.abs(player.y-dock.y)<dock.h/2){
   if(hbSpeed<105){hbDelivered++;addScore(120,dock.x,dock.y-60);timeLeft+=8;
    burst(dock.x,dock.y,'#4ade80',30);beep(980,.22,'triangle',.14);
    toast('🛳️ 접안 성공! ('+hbDelivered+'척) 시간 +8초');
    hbDockSide*=-1;player.vx*=0.3;player.vy*=0.3;
    hbBuoys.push({x:rand(W*0.2,W*0.8),y:rand(H*0.3,H*0.75),ph:rand(0,TAU)});
    if(hbDelivered%2===0){level++;toast('🌊 조류가 거세진다! Lv.'+level);updateHUD();}}
   else if(hbHurtCd<=0){hbHurtCd=2;player.vx*=-0.35;player.vy*=-0.35;
    toast('💥 너무 빨라서 부두에 박았다! 닻으로 감속');hurt();}}}
 else if(CFG.mode==='avalanche'){
  var amx=joy.x,amy=joy.y;
  if(keys.KeyA||keys.ArrowLeft)amx-=1;if(keys.KeyD||keys.ArrowRight)amx+=1;
  if(keys.KeyW||keys.ArrowUp)amy-=1;if(keys.KeyS||keys.ArrowDown)amy+=1;
  avSpeed=clamp(300+amy*190+level*16,130,560);
  avDist+=avSpeed*dt/50;score=Math.floor(avDist)+avSaved*120;updateHUD();
  var aLv=1+Math.floor(avDist/260);
  if(aLv>level){level=aLv;toast('🏔️ 경사가 가팔라진다! Lv.'+level);}
  player.vx+=(amx*430-player.vx)*Math.min(1,dt*8);
  player.x=clamp(player.x+player.vx*dt,44,W-44);player.y=H*0.68;
  if(Math.abs(amx)>0.1)player.face=amx>0?1:-1;
  player.walk+=dt*9;
  if(avHurtCd>0)avHurtCd-=dt;if(avDashCd>0)avDashCd-=dt;
  /* 눈사태 벽: 느리면 따라잡힌다 */
  avGap=clamp(avGap+(avSpeed-335)*dt*0.0011,0,1);
  if(avGap<=0.02&&avHurtCd<=0){avHurtCd=2.4;avGap=0.42;
   toast('🌨️ 눈사태에 휩쓸렸다! 아래로 더 빨리!');hurt();}
  avSpawnT-=dt;
  if(avSpawnT<=0){avSpawnT=Math.max(0.42,1.05-level*0.09);
   avObs.push({x:rand(50,W-50),y:H+60,kind:Math.random()<0.6?'tree':'rock',r:rand(24,36)});}
  avRescueT-=dt;
  if(avRescueT<=0){avRescueT=rand(4.5,7);
   avRescues.push({x:rand(70,W-70),y:H+60,ph:rand(0,TAU)});}
  avObs=avObs.filter(function(o){o.y-=avSpeed*dt;
   if(avHurtCd<=0&&player.jumpH<30&&Math.hypot(o.x-player.x,o.y-player.y)<o.r+24){
    avHurtCd=1.8;avGap=Math.max(0.1,avGap-0.18);
    toast(o.kind==='tree'?'🌲 나무에 부딪혔다! 점프로 넘어':'🪨 바위에 부딪혔다! 점프로 넘어');hurt();return false;}
   return o.y>-70;});
  avRescues=avRescues.filter(function(rs){rs.y-=avSpeed*dt;rs.ph+=dt*6;
   if(Math.hypot(rs.x-player.x,rs.y-player.y)<58){
    if(avSpeed<430){avSaved++;timeLeft+=6;burst(rs.x,rs.y,'#f472b6',26);
     beep(1080,.2,'triangle',.14);toast('🆘 구조 성공! ('+avSaved+'명) 시간 +6초');}
    else toast('🆘 너무 빨라서 그냥 지나쳤다! 구조 지점에선 감속');
    return false;}
   return rs.y>-70;});
  if(Math.random()<dt*26)parts.push({x:player.x+rand(-24,24),y:player.y+30,
   vx:rand(-70,70),vy:rand(-190,-90),life:0,max:rand(.3,.6),col:'#ffffff',r:rand(2,4)});}
 else if(CFG.mode==='fish'){
  fishT-=dt;
  if(fishState==='cast')fishPower=Math.abs(Math.sin(T*2.6));
  else if(fishState==='biteWait'&&fishT<=0){fishState='bite';fishT=0.85;beep(1200,.15,'sine',.16);toast('❗ 입질이다! 지금 눌러!');}
  else if(fishState==='bite'&&fishT<=0){fishState='wait';toast('놓쳤다…');}}}
/* ---------- draw ---------- */
function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function bg(){var g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,CFG.sky[0]);g.addColorStop(1,CFG.sky[1]);
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 ctx.save();ctx.globalAlpha=.16;ctx.fillStyle='#fff';
 for(var i=0;i<26;i++){var x=(i*173)%W,y=(i*97)%H;ctx.beginPath();ctx.arc(x,y,2+(i%3),0,TAU);ctx.fill();}
 ctx.restore();
 if(CFG.mode==='collect'){ctx.save();ctx.globalAlpha=.14;ctx.strokeStyle='#fff';ctx.lineWidth=1;
  for(var gx=0;gx<W;gx+=64){ctx.beginPath();ctx.moveTo(gx,0);ctx.lineTo(gx,H);ctx.stroke();}
  for(var gy=0;gy<H;gy+=64){ctx.beginPath();ctx.moveTo(0,gy);ctx.lineTo(W,gy);ctx.stroke();}ctx.restore();}}
function drawChar(x,y,face,walk,scale,col,jumpH,plain){var s=scale||1,bob=Math.abs(Math.sin(walk))*4*s,jh=jumpH||0;
 var av=plain?null:AV;var tpC=(av&&av.topColor)||col||'#ffcf3f',btC=(av&&av.bottomColor)||'#2b3a67',skC=(av&&av.skin)||'#f6cfae',hrC=(av&&av.hairColor)||'#3a2a1c';
 var shK=Math.max(.45,1-jh/160);ctx.save();ctx.fillStyle='rgba(0,0,0,'+(0.3*shK)+')';ctx.beginPath();ctx.ellipse(x,y+26*s,22*s*shK,7*s*shK,0,0,TAU);ctx.fill();ctx.restore();
 if(av&&av.char3d&&sprChar(x,y+26*s,face<0?-1:1,s,walk,jh,av.char3d)) return;
 ctx.save();ctx.translate(x,y-bob-jh);ctx.scale(face*s,s);
 var leg=Math.sin(walk)*10;
 ctx.fillStyle=btC;rr(-14+leg*0.4,8,11,20,5);ctx.fill();rr(3-leg*0.4,8,11,20,5);ctx.fill();
 ctx.fillStyle=tpC;rr(-17,-22,34,34,10);ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.35)';rr(-17,-22,34,10,8);ctx.fill();
 ctx.fillStyle=skC;rr(-15,-52,30,30,9);ctx.fill();
 ctx.fillStyle=hrC;rr(-15,-54,30,11,6);ctx.fill();
 ctx.fillStyle='#222';ctx.beginPath();ctx.arc(5,-36,2.6,0,TAU);ctx.arc(13,-36,2.6,0,TAU);ctx.fill();
 ctx.strokeStyle='#b3543f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(9,-30,4,0.15*Math.PI,0.85*Math.PI);ctx.stroke();
 ctx.restore();}
function drawCollect(){bg();
 items.forEach(function(it){var bob=Math.sin(T*4+it.ph)*5;
  ctx.save();ctx.translate(it.x,it.y+bob);ctx.font='34px sans-serif';ctx.textAlign='center';
  ctx.shadowColor=it.kind==='star'?'#ffd34d':'#7dd3fc';ctx.shadowBlur=18;
  ctx.fillText(it.kind==='star'?'⭐':CFG.item,it.x*0,12);ctx.restore();});
 enemies.forEach(function(en){ctx.save();ctx.translate(en.x,en.y+Math.sin(en.ph)*3);
  ctx.font='44px sans-serif';ctx.textAlign='center';ctx.shadowColor='rgba(0,0,0,.5)';ctx.shadowBlur=10;
  ctx.fillText(en.stun>0?'💫':CFG.enemy,0,16);ctx.restore();});
 shots.forEach(function(s){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(s.x,s.y,9,0,TAU);ctx.fill();
  ctx.fillStyle='#bae6fd';ctx.beginPath();ctx.arc(s.x-3,s.y-3,4,0,TAU);ctx.fill();});
 drawChar(player.x,player.y,player.face,player.walk,1.05,CFG.color,player.jumpH);
 if(CFG.dark){var g=ctx.createRadialGradient(player.x,player.y-20,60,player.x,player.y-20,Math.min(W,H)*0.62);
  g.addColorStop(0,'rgba(0,0,10,0)');g.addColorStop(1,'rgba(0,0,16,.88)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}}
function drawRace(){bg();var laneW=Math.min(150,W/3.4),x0=W/2-laneW*1.5;
 ctx.fillStyle='rgba(10,14,28,.75)';ctx.fillRect(x0,0,laneW*3,H);
 ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=4;ctx.setLineDash([34,30]);ctx.lineDashOffset=(raceDist*50)%64;
 [1,2].forEach(function(i){ctx.beginPath();ctx.moveTo(x0+laneW*i,0);ctx.lineTo(x0+laneW*i,H);ctx.stroke();});
 ctx.setLineDash([]);
 raceCoins.forEach(function(c){ctx.font='36px sans-serif';ctx.textAlign='center';
  ctx.fillText('🪙',x0+laneW*(c.lane+0.5),c.y);});
 raceObs.forEach(function(o){var x=x0+laneW*(o.lane+0.5);
  ctx.save();ctx.translate(x,o.y);ctx.fillStyle='#e5484d';rr(-34,-30,68,60,12);ctx.fill();
  ctx.fillStyle='#fff';ctx.font='34px sans-serif';ctx.textAlign='center';ctx.fillText('🚧',0,12);ctx.restore();});
 drawChar(player.laneX||W/2,H-150,1,T*10,1.15,CFG.color,player.jumpH);
 ctx.fillStyle='#fff';ctx.font='800 15px sans-serif';ctx.textAlign='center';
 ctx.fillText('◀ 화면 왼쪽/오른쪽을 눌러 차선 이동 ▶',W/2,H-24);}
function drawServe(){bg();
 ctx.fillStyle='rgba(90,50,20,.9)';ctx.fillRect(0,H*0.52,W,H*0.48);
 ctx.fillStyle='rgba(255,220,170,.25)';ctx.fillRect(0,H*0.52,W,8);
 orders.forEach(function(o,idx){var x=W/2+(idx-(orders.length-1)/2)*Math.min(230,W/2.6),y=H*0.30;
  ctx.save();ctx.translate(x,y);ctx.globalAlpha=idx===0?1:0.55;
  ctx.font='58px sans-serif';ctx.textAlign='center';ctx.fillText(idx===0?'🧑‍🍳':'🙂',0,0);
  ctx.fillStyle='rgba(255,255,255,.95)';rr(-86,14,172,74,16);ctx.fill();
  ctx.font='30px sans-serif';
  o.seq.forEach(function(s,i){ctx.globalAlpha=(idx===0&&i<curSeq.length)?0.25:1;
   ctx.fillText(ING[s],-60+i*40,58);});
  ctx.globalAlpha=1;ctx.fillStyle='rgba(0,0,0,.2)';rr(-70,96,140,10,5);ctx.fill();
  ctx.fillStyle=o.patience<4?'#e5484d':'#4ade80';rr(-70,96,140*clamp(o.patience/o.max,0,1),10,5);ctx.fill();
  ctx.restore();});
 var bw=Math.min(92,W/4-14),x0=W/2-bw*2-18,y=H-118;
 ING.forEach(function(ic,i){var bx=x0+i*(bw+12);
  ctx.fillStyle='rgba(255,255,255,.94)';rr(bx,y,bw,76,18);ctx.fill();
  ctx.font='42px sans-serif';ctx.textAlign='center';ctx.fillText(ic,bx+bw/2,y+52);
  ctx.fillStyle='#334';ctx.font='800 13px sans-serif';ctx.fillText(String(i+1),bx+bw/2,y+70);});
 ctx.fillStyle='#fff';ctx.font='800 16px sans-serif';ctx.textAlign='center';
 ctx.fillText('주문 순서대로 재료를 눌러줘!',W/2,96);}
function drawFish(){bg();
 var g=ctx.createLinearGradient(0,H*0.45,0,H);g.addColorStop(0,'#2e7fb8');g.addColorStop(1,'#123a5e');
 ctx.fillStyle=g;ctx.fillRect(0,H*0.45,W,H*0.55);
 ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=2;
 for(var i=0;i<5;i++){ctx.beginPath();
  for(var x=0;x<=W;x+=16){var y=H*0.48+i*44+Math.sin(x/46+T*2+i)*5;x===0?ctx.moveTo(x,y):ctx.lineTo(x,y);}ctx.stroke();}
 ctx.fillStyle='#6e4a2a';ctx.fillRect(0,H*0.45-14,W*0.42,16);
 drawChar(W*0.2,H*0.45-16,1,0,1.1,CFG.color,player.jumpH);
 var tipX=W*0.2+44,tipY=H*0.45-92,bobX=W*0.68,bobY=H*0.58+Math.sin(T*2.4)*6;
 ctx.strokeStyle='#3a2a1c';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(W*0.2+10,H*0.45-52);ctx.lineTo(tipX,tipY);ctx.stroke();
 if(fishState!=='wait'){ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.moveTo(tipX,tipY);ctx.quadraticCurveTo(W*0.5,H*0.42,bobX,bobY);ctx.stroke();
  ctx.fillStyle='#e5484d';ctx.beginPath();ctx.arc(bobX,bobY,8,0,TAU);ctx.fill();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(bobX,bobY-4,5,0,TAU);ctx.fill();}
 if(fishState==='bite'){ctx.font='52px sans-serif';ctx.textAlign='center';ctx.fillText('❗',bobX,bobY-44);
  ctx.font='64px sans-serif';ctx.fillText('🐟',bobX,bobY+54);}
 if(fishState==='cast'){var bw=Math.min(420,W-80),bx=W/2-bw/2,by=H-92;
  ctx.fillStyle='rgba(0,0,0,.5)';rr(bx,by,bw,26,13);ctx.fill();
  ctx.fillStyle='rgba(74,222,128,.85)';ctx.fillRect(bx+bw*0.7,by,bw*0.22,26);
  ctx.fillStyle='#ffd34d';rr(bx+bw*fishPower-5,by-4,10,34,5);ctx.fill();
  ctx.fillStyle='#fff';ctx.font='800 15px sans-serif';ctx.textAlign='center';
  ctx.fillText('초록 구간에서 버튼을 눌러!',W/2,by-14);}
 ctx.fillStyle='#fff';ctx.font='800 17px sans-serif';ctx.textAlign='center';
 ctx.fillText(fishState==='wait'?'버튼을 눌러 던지기 준비':fishState==='biteWait'?'입질을 기다리는 중…':'',W/2,100);}

function drawShooter(){bg();ctx.save();ctx.globalAlpha=.5;ctx.fillStyle='#0f172a';
 for(var i=0;i<7;i++){var bx=(i*197)%W;ctx.fillRect(bx,H*0.14+(i%3)*26,86,H);}ctx.restore();
 enemies.forEach(function(en){ctx.save();ctx.translate(en.x,en.y+Math.sin(en.ph)*3);
  ctx.font='46px sans-serif';ctx.textAlign='center';ctx.shadowColor='#84cc16';ctx.shadowBlur=14;
  ctx.fillText('🧟',0,16);ctx.restore();
  ctx.fillStyle='rgba(0,0,0,.55)';rr(en.x-24,en.y-42,48,8,4);ctx.fill();
  ctx.fillStyle='#a3e635';rr(en.x-24,en.y-42,48*clamp((en.hp||2)/(en.maxhp||2),0,1),8,4);ctx.fill();});
 shots.forEach(function(s){ctx.strokeStyle='#fde68a';ctx.lineWidth=4;ctx.beginPath();
  ctx.moveTo(s.x-s.vx*0.03,s.y-s.vy*0.03);ctx.lineTo(s.x,s.y);ctx.stroke();});
 drawChar(player.x,player.y,player.face,player.walk,1.08,CFG.color,player.jumpH);
 ctx.fillStyle='#fff';ctx.font='900 17px sans-serif';ctx.textAlign='center';
 ctx.fillText('🧟 처치 '+kills+' · 자동 발사 중!',W/2,96);}
function drawMine(){bg();var gw=Math.min(W-40,520),gh=Math.min(H-210,560),x0=W/2-gw/2,y0=104,cw=gw/mineCols,ch=gh/mineRows;
 mineGrid.forEach(function(b){var x=x0+b.cx*cw,y=y0+b.cy*ch;
  if(b.open){ctx.fillStyle=b.kind==='lava'?'#7c2d12':b.kind==='gem'?'#164e63':b.kind==='gold'?'#713f12':'#292524';
   rr(x+3,y+3,cw-6,ch-6,10);ctx.fill();ctx.font=Math.min(38,cw*0.55)+'px sans-serif';ctx.textAlign='center';
   ctx.fillText(b.kind==='lava'?'🌋':b.kind==='gem'?'💎':b.kind==='gold'?'🪙':'🕳️',x+cw/2,y+ch/2+13);}
  else{var g=ctx.createLinearGradient(x,y,x,y+ch);g.addColorStop(0,b.hp>=3?'#78716c':'#a8a29e');g.addColorStop(1,'#44403c');
   ctx.fillStyle=g;rr(x+3,y+3,cw-6,ch-6,10);ctx.fill();
   ctx.strokeStyle='rgba(0,0,0,.4)';ctx.lineWidth=2;ctx.stroke();
   ctx.fillStyle='rgba(255,255,255,.8)';ctx.font='900 15px sans-serif';ctx.textAlign='center';
   ctx.fillText('⛏️'.repeat(b.hp),x+cw/2,y+ch/2+6);}});
 ctx.fillStyle='#fff';ctx.font='900 17px sans-serif';ctx.textAlign='center';
 ctx.fillText('블록을 눌러 캐자! 용암 조심',W/2,92);}
function drawRhythm(){bg();var lw=W/4,cols=['#f472b6','#38bdf8','#a3e635','#fbbf24'];
 for(var i=0;i<4;i++){ctx.fillStyle='rgba(255,255,255,.07)';ctx.fillRect(i*lw,0,lw,H);
  ctx.strokeStyle=cols[i];ctx.lineWidth=3;ctx.beginPath();ctx.arc(i*lw+lw/2,H-150,38,0,TAU);ctx.stroke();
  ctx.font='30px sans-serif';ctx.textAlign='center';ctx.fillText(['🎵','🎶','🎤','🥁'][i],i*lw+lw/2,H-139);}
 notes.forEach(function(n){ctx.save();ctx.shadowColor=cols[n.lane];ctx.shadowBlur=20;
  ctx.fillStyle=cols[n.lane];ctx.beginPath();ctx.arc(n.lane*lw+lw/2,n.y,30,0,TAU);ctx.fill();
  ctx.fillStyle='#111827';ctx.font='900 26px sans-serif';ctx.textAlign='center';ctx.fillText('♪',n.lane*lw+lw/2,n.y+9);ctx.restore();});
 ctx.fillStyle='#fff';ctx.font='900 20px sans-serif';ctx.textAlign='center';
 ctx.fillText(combo>1?'🔥 콤보 x'+combo:'동그라미에 닿을 때 레인을 눌러!',W/2,96);}
function drawSoccer(){bg();ctx.fillStyle='rgba(22,101,52,.55)';ctx.fillRect(18,86,W-36,H-110);
 ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=4;ctx.strokeRect(18,86,W-36,H-110);
 ctx.beginPath();ctx.arc(W/2,H*0.55,64,0,TAU);ctx.stroke();
 ctx.beginPath();ctx.moveTo(18,H*0.55);ctx.lineTo(W-18,H*0.55);ctx.stroke();
 ctx.fillStyle='#fff';rr(W/2-92,86,184,34,6);ctx.fill();
 ctx.strokeStyle='#94a3b8';for(var i=-3;i<=3;i++){ctx.beginPath();ctx.moveTo(W/2+i*26,86);ctx.lineTo(W/2+i*26,120);ctx.stroke();}
 ctx.fillStyle='#14532d';ctx.font='900 18px sans-serif';ctx.textAlign='center';ctx.fillText('GOAL',W/2,109);
 enemies.forEach(function(en){drawChar(en.x,en.y,en.x<ball.x?1:-1,en.ph,0.98,'#e5484d');});
 ctx.save();ctx.shadowColor='rgba(0,0,0,.5)';ctx.shadowBlur=10;ctx.font='38px sans-serif';ctx.textAlign='center';
 ctx.fillText('⚽',ball.x,ball.y+13);ctx.restore();
 drawChar(player.x,player.y,player.face,player.walk,1.08,CFG.color,player.jumpH);}
function drawDefense(){bg();var path=defensePath();
 ctx.strokeStyle='rgba(120,80,40,.95)';ctx.lineWidth=58;ctx.lineJoin='round';ctx.beginPath();
 path.forEach(function(p,i){i===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y);});ctx.stroke();
 ctx.strokeStyle='rgba(255,220,160,.5)';ctx.lineWidth=4;ctx.setLineDash([22,18]);ctx.beginPath();
 path.forEach(function(p,i){i===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y);});ctx.stroke();ctx.setLineDash([]);
 ctx.font='54px sans-serif';ctx.textAlign='center';ctx.fillText('💎',W-44,H*0.76-44);
 towers.forEach(function(tw){ctx.save();ctx.translate(tw.x,tw.y);
  ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(0,24,30,9,0,0,TAU);ctx.fill();
  ctx.font='52px sans-serif';ctx.textAlign='center';ctx.shadowColor='#38bdf8';ctx.shadowBlur=14;
  ctx.fillText('🏰',0,18);ctx.restore();
  ctx.strokeStyle='rgba(125,211,252,.14)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(tw.x,tw.y,190,0,TAU);ctx.stroke();});
 defEnemies.forEach(function(en){ctx.font='42px sans-serif';ctx.textAlign='center';
  ctx.fillText('👾',en.x,en.y+14+Math.sin(en.ph)*3);
  ctx.fillStyle='rgba(0,0,0,.55)';rr(en.x-22,en.y-38,44,7,4);ctx.fill();
  ctx.fillStyle='#f87171';rr(en.x-22,en.y-38,44*clamp(en.hp/en.maxhp,0,1),7,4);ctx.fill();});
 defShots.forEach(function(s){ctx.fillStyle='#bae6fd';ctx.beginPath();ctx.arc(s.x,s.y,7,0,TAU);ctx.fill();});
 ctx.fillStyle='#fff';ctx.font='900 18px sans-serif';ctx.textAlign='center';
 ctx.fillText('🪙 '+coins+' · 빈 곳을 눌러 포탑 설치 (35)',W/2,94);}
function drawDodge(){bg();items.forEach(function(it){ctx.save();ctx.shadowColor='#ffd34d';ctx.shadowBlur=18;
  ctx.font='36px sans-serif';ctx.textAlign='center';ctx.fillText('⭐',it.x,it.y+12+Math.sin(T*4+it.ph)*5);ctx.restore();});
 meteors.forEach(function(m){ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.rot);
  ctx.strokeStyle='rgba(251,146,60,.75)';ctx.lineWidth=7;ctx.beginPath();
  ctx.moveTo(-m.vx*0.16,-m.vy*0.16);ctx.lineTo(0,0);ctx.stroke();
  ctx.font=(m.r*2)+'px sans-serif';ctx.textAlign='center';ctx.fillText('☄️',0,m.r*0.7);ctx.restore();});
 drawChar(player.x,player.y,player.face,player.walk,1.08,CFG.color,player.jumpH);}
function drawStack(){bg();var baseY=H-92,bh=34,cols=['#f472b6','#38bdf8','#a3e635','#fbbf24','#a78bfa','#fb7185'];
 var show=stackBlocks.slice(-11),off=stackBlocks.length-show.length;
 show.forEach(function(b,i){var y=baseY-(i+1)*bh;var g=ctx.createLinearGradient(b.x,y,b.x,y+bh);
  g.addColorStop(0,cols[(off+i)%cols.length]);g.addColorStop(1,'rgba(0,0,0,.35)');
  ctx.fillStyle=g;rr(b.x,y,b.w,bh-4,9);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.35)';rr(b.x+6,y+4,Math.max(0,b.w-12),8,4);ctx.fill();});
 if(stackCur){var cy=baseY-(show.length+1)*bh-56;
  ctx.strokeStyle='rgba(255,255,255,.55)';ctx.setLineDash([6,7]);ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(stackCur.x,cy+bh);ctx.lineTo(stackCur.x,baseY-show.length*bh);ctx.stroke();
  ctx.beginPath();ctx.moveTo(stackCur.x+stackCur.w,cy+bh);ctx.lineTo(stackCur.x+stackCur.w,baseY-show.length*bh);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle=cols[stackBlocks.length%cols.length];rr(stackCur.x,cy,stackCur.w,bh-4,9);ctx.fill();
  ctx.font='30px sans-serif';ctx.textAlign='center';ctx.fillText('🍔',stackCur.x+stackCur.w/2,cy-10);}
 ctx.fillStyle='#fff';ctx.font='900 19px sans-serif';ctx.textAlign='center';
 ctx.fillText('🏗️ '+stackBlocks.length+'층 · 화면을 눌러 떨어뜨리기',W/2,96);}
function drawArchery(){bg();ctx.fillStyle='rgba(22,101,52,.5)';ctx.fillRect(0,H*0.72,W,H*0.28);
 var tx=W/2,ty=H*0.36,rings=[[128,'#f8fafc'],[96,'#334155'],[66,'#38bdf8'],[40,'#e5484d'],[20,'#ffd34d']];
 rings.forEach(function(r){ctx.fillStyle=r[1];ctx.beginPath();ctx.arc(tx,ty,r[0],0,TAU);ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=2;ctx.stroke();});
 arrows.forEach(function(a){ctx.font='30px sans-serif';ctx.textAlign='center';ctx.fillText('🏹',a.x,a.y+8);});
 var ax=tx+Math.sin(aimT*1.7)*Math.min(150,W*0.32)+wind*36,ay=ty+Math.cos(aimT*2.3)*86;
 ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(ax,ay,20,0,TAU);ctx.stroke();
 ctx.beginPath();ctx.moveTo(ax-30,ay);ctx.lineTo(ax+30,ay);ctx.moveTo(ax,ay-30);ctx.lineTo(ax,ay+30);ctx.stroke();
 drawChar(W*0.16,H*0.8,1,0,1.12,CFG.color,player.jumpH);
 ctx.fillStyle='#fff';ctx.font='900 18px sans-serif';ctx.textAlign='center';
 ctx.fillText('바람 '+(wind>0.15?'▶'.repeat(Math.ceil(wind*3)):wind<-0.15?'◀'.repeat(Math.ceil(-wind*3)):'없음')+' · 조준점이 가운데일 때 눌러!',W/2,96);}
function drawLighthouse(){bg();
 /* 폭풍 바다 */
 var sea=ctx.createLinearGradient(0,H*0.52,0,H);
 sea.addColorStop(0,'#0a2e4a');sea.addColorStop(1,'#04101f');
 ctx.fillStyle=sea;ctx.fillRect(0,H*0.52,W,H*0.48);
 ctx.strokeStyle='rgba(186,230,253,.55)';ctx.lineWidth=3;ctx.lineCap='round';
 for(var wv=0;wv<6;wv++){ctx.beginPath();
  for(var x=0;x<=W;x+=18){var y=H*0.56+wv*H*0.07+Math.sin(x/52+T*2.6+wv*1.7)*7;
   x===0?ctx.moveTo(x,y):ctx.lineTo(x,y);}ctx.stroke();}
 /* 번개 구름 */
 ctx.fillStyle='rgba(10,14,30,.92)';
 for(var cl=0;cl<5;cl++){var cx=((cl*271+T*26)%(W+260))-130;
  ctx.beginPath();ctx.ellipse(cx,54+(cl%2)*34,120,34,0,0,TAU);ctx.fill();}
 if(Math.sin(T*0.7)>0.985){ctx.fillStyle='rgba(220,235,255,.35)';ctx.fillRect(0,0,W,H);}
 /* 바위섬 */
 ctx.fillStyle='#17202e';ctx.beginPath();
 ctx.moveTo(W*0.2,H);ctx.lineTo(W*0.34,H*0.56);ctx.lineTo(W*0.66,H*0.56);ctx.lineTo(W*0.82,H);ctx.closePath();ctx.fill();
 ctx.fillStyle='#232f42';ctx.beginPath();ctx.ellipse(W/2,H*0.57,W*0.2,26,0,0,TAU);ctx.fill();
 /* 등대 */
 var lx=W/2,baseY=H*0.57,topY=H*0.34,tw=Math.min(74,W*0.16);
 for(var seg=0;seg<5;seg++){var sy=baseY-(baseY-topY)*seg/5,sh=(baseY-topY)/5;
  var sw=tw*(1-seg*0.09);
  ctx.fillStyle=seg%2?'#e2e8f0':'#dc2626';
  ctx.fillRect(lx-sw/2,sy-sh,sw,sh+1);}
 ctx.fillStyle='#111827';ctx.fillRect(lx-tw*0.42,topY-16,tw*0.84,18);
 var lampGlow=lhFuel>0?0.55+lhFuel/100*0.45:0.08;
 var lg=ctx.createRadialGradient(lx,topY-26,0,lx,topY-26,150);
 lg.addColorStop(0,'rgba(253,224,71,'+(0.85*lampGlow)+')');
 lg.addColorStop(1,'rgba(253,224,71,0)');
 ctx.fillStyle=lg;ctx.beginPath();ctx.arc(lx,topY-26,150,0,TAU);ctx.fill();
 ctx.fillStyle=lhFuel>0?'#fde047':'#475569';
 ctx.beginPath();ctx.arc(lx,topY-26,17,0,TAU);ctx.fill();
 ctx.fillStyle='#111827';ctx.beginPath();
 ctx.moveTo(lx-30,topY-40);ctx.lineTo(lx,topY-66);ctx.lineTo(lx+30,topY-40);ctx.closePath();ctx.fill();
 /* 회전 빛줄기 */
 if(lhFuel>0){var ang=T*0.85;
  [ang,ang+Math.PI].forEach(function(a){
   var bg2=ctx.createLinearGradient(lx,topY-26,lx+Math.cos(a)*W*0.62,topY-26+Math.sin(a)*W*0.62);
   bg2.addColorStop(0,'rgba(253,224,71,'+(0.34*lampGlow)+')');
   bg2.addColorStop(1,'rgba(253,224,71,0)');
   ctx.fillStyle=bg2;ctx.beginPath();ctx.moveTo(lx,topY-26);
   ctx.lineTo(lx+Math.cos(a-0.13)*W*0.62,topY-26+Math.sin(a-0.13)*W*0.62);
   ctx.lineTo(lx+Math.cos(a+0.13)*W*0.62,topY-26+Math.sin(a+0.13)*W*0.62);
   ctx.closePath();ctx.fill();});}
 if(lhPulse>0){ctx.strokeStyle='rgba(253,224,71,'+(lhPulse*0.9)+')';
  ctx.lineWidth=7;ctx.beginPath();
  ctx.arc(lx,topY-26,(1-lhPulse)*Math.min(W,H)*0.52+30,0,TAU);ctx.stroke();}
 /* 기름통 */
 items.forEach(function(it){ctx.save();ctx.translate(it.x,it.y+Math.sin(T*4+it.ph)*4);
  ctx.font='36px sans-serif';ctx.textAlign='center';
  ctx.shadowColor='#fbbf24';ctx.shadowBlur=18;ctx.fillText('⛽',0,13);ctx.restore();});
 /* 그림자 */
 enemies.forEach(function(en){ctx.save();ctx.translate(en.x,en.y+Math.sin(en.ph)*4);
  ctx.fillStyle='rgba(2,6,16,.92)';ctx.beginPath();
  ctx.ellipse(0,0,27,34,0,0,TAU);ctx.fill();
  ctx.strokeStyle='rgba(148,163,184,.5)';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#ef4444';ctx.shadowColor='#ef4444';ctx.shadowBlur=12;
  ctx.beginPath();ctx.arc(-9,-8,4,0,TAU);ctx.arc(9,-8,4,0,TAU);ctx.fill();
  ctx.restore();});
 drawChar(player.x,player.y,player.face,player.walk,1.08,CFG.color,player.jumpH);
 /* 비 */
 ctx.strokeStyle='rgba(191,219,254,.5)';ctx.lineWidth=2;ctx.beginPath();
 for(var rn=0;rn<70;rn++){var rx=((rn*137+T*520)%(W+80))-40;
  var ry=((rn*89+T*760)%(H+60))-30;
  ctx.moveTo(rx,ry);ctx.lineTo(rx-9,ry+22);}ctx.stroke();
 /* 연료 게이지 */
 var fw=Math.min(360,W-120),fx=W/2-fw/2;
 ctx.fillStyle='rgba(2,8,20,.72)';rr(fx,64,fw,24,12);ctx.fill();
 ctx.fillStyle=lhFuel<25?'#ef4444':'#fbbf24';
 if(lhFuel>0){rr(fx+3,67,(fw-6)*lhFuel/100,18,9);ctx.fill();}
 ctx.fillStyle='#fff';ctx.font='900 15px sans-serif';ctx.textAlign='center';
 ctx.fillText('⛽ 등대 연료 '+Math.ceil(lhFuel)+' · 그림자 소멸 '+lhKills,W/2,82);}
function drawIceRace(){bg();
 /* 얼음 호수 */
 var ig=ctx.createRadialGradient(W/2,H*0.52,40,W/2,H*0.52,Math.max(W,H)*0.62);
 ig.addColorStop(0,'#164e7e');ig.addColorStop(0.62,'#0b3358');ig.addColorStop(1,'#04182e');
 ctx.fillStyle=ig;ctx.fillRect(0,0,W,H);
 ctx.strokeStyle='rgba(186,230,253,.22)';ctx.lineWidth=2;
 for(var ln=0;ln<9;ln++){ctx.beginPath();
  ctx.ellipse(W/2,H*0.52,W*(0.14+ln*0.045),H*(0.1+ln*0.04),0,0,TAU);ctx.stroke();}
 /* 오로라 */
 for(var au=0;au<3;au++){ctx.strokeStyle=['rgba(52,255,170,.28)','rgba(56,189,248,.24)','rgba(192,132,252,.2)'][au];
  ctx.lineWidth=16-au*4;ctx.beginPath();
  for(var ax=0;ax<=W;ax+=22){var ay=52+au*26+Math.sin(ax/130+T*0.8+au)*20;
   ax===0?ctx.moveTo(ax,ay):ctx.lineTo(ax,ay);}ctx.stroke();}
 /* 균열 */
 iceCracks.forEach(function(cr){ctx.save();ctx.translate(cr.x,cr.y);ctx.rotate(cr.rot);
  ctx.strokeStyle=cr.cd>0?'rgba(248,113,113,.95)':'rgba(224,242,254,.9)';
  ctx.lineWidth=3;ctx.shadowColor='#38bdf8';ctx.shadowBlur=8;
  for(var br=0;br<6;br++){var a=br*TAU/6;ctx.beginPath();ctx.moveTo(0,0);
   ctx.lineTo(Math.cos(a)*cr.r,Math.sin(a)*cr.r*0.55);
   ctx.lineTo(Math.cos(a+0.5)*cr.r*0.62,Math.sin(a+0.5)*cr.r*0.4);ctx.stroke();}
  ctx.restore();});
 /* 체크포인트 게이트 */
 for(var gi=0;gi<6;gi++){var gp=iceGatePos(gi),isNext=gi===iceCp;
  ctx.save();ctx.translate(gp.x,gp.y);
  if(isNext){var pulse=1+Math.sin(T*6)*0.1;ctx.scale(pulse,pulse);
   ctx.strokeStyle='#fde047';ctx.lineWidth=5;ctx.shadowColor='#fde047';ctx.shadowBlur=20;
   ctx.beginPath();ctx.ellipse(0,0,58,34,0,0,TAU);ctx.stroke();}
  ctx.shadowBlur=0;
  [-46,46].forEach(function(off){ctx.fillStyle=isNext?'#dc2626':'#334155';
   ctx.fillRect(off-4,-52,8,62);
   ctx.fillStyle=isNext?'#fde047':'#94a3b8';
   ctx.beginPath();ctx.moveTo(off,-52);ctx.lineTo(off+26,-42);ctx.lineTo(off,-32);
   ctx.closePath();ctx.fill();});
  ctx.fillStyle=isNext?'#fde047':'rgba(226,232,240,.75)';
  ctx.font='900 22px sans-serif';ctx.textAlign='center';
  ctx.fillText(String(gi+1),0,8);ctx.restore();}
 /* 다음 게이트 화살표 */
 var ng=iceGatePos(iceCp),na=Math.atan2(ng.y-player.y,ng.x-player.x);
 ctx.save();ctx.translate(player.x+Math.cos(na)*64,player.y-44+Math.sin(na)*30);
 ctx.rotate(na);ctx.fillStyle='#fde047';ctx.shadowColor='#fde047';ctx.shadowBlur=14;
 ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(-10,-11);ctx.lineTo(-4,0);ctx.lineTo(-10,11);
 ctx.closePath();ctx.fill();ctx.restore();
 /* 스케이트 자국 + 캐릭터 */
 ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=3;ctx.beginPath();
 ctx.moveTo(player.x-player.vx*0.22,player.y+28);
 ctx.lineTo(player.x,player.y+28);ctx.stroke();
 drawChar(player.x,player.y,player.face,player.walk,1.1,CFG.color,player.jumpH);
 ctx.font='28px sans-serif';ctx.textAlign='center';
 ctx.fillText('⛸️',player.x,player.y+42-player.jumpH);
 ctx.fillStyle='#fff';ctx.font='900 18px sans-serif';
 ctx.fillText('🏁 '+iceLap+'바퀴 · 다음 체크포인트 '+(iceCp+1)+'/6 · 브레이크로 속도 줄이기',W/2,94);}
function drawSubway(){bg();
 var gy=subGroundY(),off=(subDist*50)%180;
 /* 터널 */
 ctx.fillStyle='#070b16';ctx.fillRect(0,0,W,gy-90);
 ctx.fillStyle='rgba(56,189,248,.16)';
 for(var tl=0;tl<7;tl++){var tx=((tl*180-off)%(W+180)+W+180)%(W+180)-90;
  ctx.fillRect(tx,70,54,gy-160);
  ctx.fillStyle='rgba(253,224,71,.85)';ctx.fillRect(tx+8,86,38,9);
  ctx.fillStyle='rgba(56,189,248,.16)';}
 ctx.strokeStyle='rgba(148,163,184,.4)';ctx.lineWidth=3;
 ctx.beginPath();ctx.moveTo(0,118);ctx.lineTo(W,118);ctx.stroke();
 /* 달리는 열차 */
 var tg=ctx.createLinearGradient(0,gy,0,H);
 tg.addColorStop(0,'#334155');tg.addColorStop(0.18,'#1e293b');tg.addColorStop(1,'#0b1220');
 ctx.fillStyle=tg;ctx.fillRect(0,gy,W,H-gy);
 ctx.fillStyle='#f59e0b';ctx.fillRect(0,gy,W,7);
 ctx.fillStyle='#0ea5e9';ctx.fillRect(0,gy+18,W,5);
 for(var wn=0;wn<8;wn++){var wx=((wn*170-off)%(W+170)+W+170)%(W+170)-85;
  var wg=ctx.createLinearGradient(0,gy+44,0,gy+118);
  wg.addColorStop(0,'#fef3c7');wg.addColorStop(1,'#f59e0b');
  ctx.fillStyle=wg;rr(wx,gy+42,104,72,12);ctx.fill();
  ctx.fillStyle='rgba(15,23,42,.82)';
  ctx.beginPath();ctx.arc(wx+34,gy+82,15,0,TAU);ctx.fill();
  ctx.fillRect(wx+18,gy+94,32,22);}
 /* 속도선 */
 ctx.strokeStyle='rgba(255,255,255,.4)';ctx.lineWidth=3;ctx.beginPath();
 for(var sl=0;sl<14;sl++){var sx=((sl*211-T*subSpeed*1.6)%(W+160)+W+160)%(W+160)-80;
  var sy=100+((sl*67)%Math.max(80,gy-170));
  ctx.moveTo(sx,sy);ctx.lineTo(sx+54,sy);}ctx.stroke();
 /* 코인 */
 subCoins.forEach(function(c){ctx.save();ctx.translate(c.x,c.y);
  ctx.font='32px sans-serif';ctx.textAlign='center';
  ctx.shadowColor='#ffd34d';ctx.shadowBlur=16;ctx.fillText('🪙',0,11);ctx.restore();});
 /* 장애물 */
 subObs.forEach(function(o){
  if(o.kind==='low'){ctx.save();ctx.translate(o.x,gy);
   ctx.fillStyle='#dc2626';rr(-o.w/2,-54,o.w,54,8);ctx.fill();
   ctx.fillStyle='#f8fafc';
   for(var st2=-2;st2<3;st2++){ctx.save();ctx.translate(st2*o.w/4,-27);
    ctx.rotate(0.6);ctx.fillRect(-6,-30,12,60);ctx.restore();}
   ctx.font='30px sans-serif';ctx.textAlign='center';ctx.fillText('🚧',0,-60);
   ctx.restore();}
  else{ctx.save();ctx.translate(o.x,gy);
   ctx.strokeStyle='#64748b';ctx.lineWidth=6;
   ctx.beginPath();ctx.moveTo(0,-196);ctx.lineTo(0,-122);ctx.stroke();
   ctx.fillStyle='#111827';rr(-o.w/2,-124,o.w,62,10);ctx.fill();
   ctx.strokeStyle='#f59e0b';ctx.lineWidth=4;rr(-o.w/2,-124,o.w,62,10);ctx.stroke();
   ctx.fillStyle='#fde047';ctx.font='900 19px sans-serif';ctx.textAlign='center';
   ctx.fillText('막차',0,-98);
   ctx.fillStyle='#f8fafc';ctx.font='800 13px sans-serif';
   ctx.fillText('▼ 숙여라 ▼',0,-76);ctx.restore();}});
 /* 플레이어: 달리기 / 슬라이드 */
 if(subSlide>0&&subY<=0){ctx.save();ctx.translate(player.x,gy-16);
  ctx.fillStyle='rgba(0,0,0,.4)';ctx.beginPath();ctx.ellipse(0,18,46,9,0,0,TAU);ctx.fill();
  ctx.fillStyle=CFG.color;rr(-42,-18,72,30,15);ctx.fill();
  ctx.fillStyle='#f6cfae';ctx.beginPath();ctx.arc(38,-12,17,0,TAU);ctx.fill();
  ctx.fillStyle='#3a2a1c';ctx.beginPath();ctx.arc(36,-20,15,Math.PI,TAU);ctx.fill();
  ctx.fillStyle='#222';ctx.beginPath();ctx.arc(45,-12,3,0,TAU);ctx.fill();
  ctx.restore();}
 else drawChar(player.x,gy-subY,1,player.walk,1.14,CFG.color,0);
 ctx.fillStyle='#fff';ctx.font='900 18px sans-serif';ctx.textAlign='center';
 ctx.fillText('🚇 '+Math.floor(subDist)+'m · 🚧는 점프 · 막차 간판은 슬라이드',W/2,94);}
function drawGlider(){bg();
 /* 노을 하늘섬 */
 var sun=ctx.createRadialGradient(W*0.82,H*0.2,0,W*0.82,H*0.2,190);
 sun.addColorStop(0,'rgba(255,214,120,.9)');sun.addColorStop(1,'rgba(255,120,80,0)');
 ctx.fillStyle=sun;ctx.fillRect(0,0,W,H*0.6);
 for(var isl=0;isl<5;isl++){
  var ix=((isl*331-T*(34+isl*7))%(W+340)+W+340)%(W+340)-170;
  var iy=H*(0.24+((isl*37)%46)/100),iw=110+isl*18;
  ctx.fillStyle='rgba(30,41,70,.95)';ctx.beginPath();
  ctx.moveTo(ix-iw/2,iy);ctx.lineTo(ix+iw/2,iy);ctx.lineTo(ix+iw*0.08,iy+iw*0.5);
  ctx.closePath();ctx.fill();
  ctx.fillStyle='#14532d';ctx.beginPath();ctx.ellipse(ix,iy,iw/2,17,0,0,TAU);ctx.fill();
  ctx.fillStyle='#22c55e';ctx.beginPath();ctx.ellipse(ix,iy-5,iw*0.44,12,0,0,TAU);ctx.fill();}
 /* 바다 */
 var og=ctx.createLinearGradient(0,H*0.82,0,H);
 og.addColorStop(0,'#0c4a6e');og.addColorStop(1,'#082f49');
 ctx.fillStyle=og;ctx.fillRect(0,H*0.82,W,H*0.18);
 ctx.strokeStyle='rgba(186,230,253,.6)';ctx.lineWidth=3;ctx.beginPath();
 for(var x2=0;x2<=W;x2+=18){var y2=H*0.85+Math.sin(x2/48+T*2.4)*6;
  x2===0?ctx.moveTo(x2,y2):ctx.lineTo(x2,y2);}ctx.stroke();
 /* 상승기류 */
 glUp.forEach(function(u){var ug=ctx.createLinearGradient(0,H*0.82,0,H*0.14);
  ug.addColorStop(0,'rgba(125,211,252,.34)');ug.addColorStop(1,'rgba(125,211,252,0)');
  ctx.fillStyle=ug;ctx.fillRect(u.x-u.w/2,H*0.14,u.w,H*0.68);
  ctx.strokeStyle='rgba(224,242,254,.75)';ctx.lineWidth=3;
  for(var up=0;up<4;up++){var uy=H*0.8-((T*190+up*150)%(H*0.62));
   ctx.beginPath();ctx.moveTo(u.x-18,uy);ctx.lineTo(u.x,uy-20);
   ctx.lineTo(u.x+18,uy);ctx.stroke();}});
 /* 링 */
 glRings.forEach(function(rg2){ctx.save();ctx.translate(rg2.x,rg2.y);
  ctx.strokeStyle=rg2.passed?'rgba(148,163,184,.45)':'#fbbf24';
  ctx.lineWidth=11;ctx.shadowColor='#f59e0b';ctx.shadowBlur=rg2.passed?0:24;
  ctx.beginPath();ctx.ellipse(0,0,26,rg2.r,0,0,TAU);ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=3;
  ctx.beginPath();ctx.ellipse(0,0,17,rg2.r-8,0,0,TAU);ctx.stroke();ctx.restore();});
 /* 폭풍 구름 */
 glClouds.forEach(function(cl){ctx.save();ctx.translate(cl.x,cl.y+Math.sin(cl.ph)*5);
  ctx.fillStyle='rgba(15,18,34,.96)';
  [[-34,8,42],[0,-14,54],[38,8,44],[0,18,58]].forEach(function(p){
   ctx.beginPath();ctx.ellipse(p[0],p[1],p[2]*cl.r/58,p[2]*0.62*cl.r/58,0,0,TAU);ctx.fill();});
  ctx.strokeStyle='rgba(148,163,255,.55)';ctx.lineWidth=2;ctx.stroke();
  if(Math.sin(T*5+cl.ph)>0.72){ctx.fillStyle='#fde047';
   ctx.shadowColor='#fde047';ctx.shadowBlur=18;ctx.beginPath();
   ctx.moveTo(4,26);ctx.lineTo(-12,62);ctx.lineTo(2,60);ctx.lineTo(-8,92);
   ctx.lineTo(20,52);ctx.lineTo(6,54);ctx.closePath();ctx.fill();}
  ctx.restore();});
 /* 글라이더 날개 + 캐릭터 */
 ctx.save();ctx.translate(player.x,player.y-38);
 ctx.rotate(clamp(player.vy/1400,-0.34,0.4)*(player.face>0?1:-1));
 var flap=Math.sin(T*7)*7;
 ctx.fillStyle='#0ea5e9';ctx.beginPath();
 ctx.moveTo(0,0);ctx.lineTo(-86,-20-flap);ctx.lineTo(-62,10);ctx.lineTo(0,12);
 ctx.closePath();ctx.fill();
 ctx.fillStyle='#f59e0b';ctx.beginPath();
 ctx.moveTo(0,0);ctx.lineTo(86,-20-flap);ctx.lineTo(62,10);ctx.lineTo(0,12);
 ctx.closePath();ctx.fill();ctx.restore();
 drawChar(player.x,player.y,player.face,player.walk,1.08,CFG.color,0);
 /* 고도 게이지 */
 var aw=Math.min(360,W-120),ax2=W/2-aw/2;
 ctx.fillStyle='rgba(2,8,20,.72)';rr(ax2,64,aw,24,12);ctx.fill();
 ctx.fillStyle=glAlt<28?'#ef4444':'#38bdf8';
 if(glAlt>0){rr(ax2+3,67,(aw-6)*clamp(glAlt,0,120)/120,18,9);ctx.fill();}
 ctx.fillStyle='#fff';ctx.font='900 15px sans-serif';ctx.textAlign='center';
 ctx.fillText('🪂 고도 '+Math.max(0,Math.ceil(glAlt))+' · 링 '+glRingsHit+'개 · 날갯짓으로 상승',W/2,82);}

function gaugeBar(frac,col,label){var gw=Math.min(360,W-120),gx=W/2-gw/2;
 ctx.fillStyle='rgba(2,8,20,.72)';rr(gx,64,gw,24,12);ctx.fill();
 ctx.fillStyle=col;if(frac>0){rr(gx+3,67,(gw-6)*clamp(frac,0,1),18,9);ctx.fill();}
 ctx.fillStyle='#fff';ctx.font='900 15px sans-serif';ctx.textAlign='center';
 ctx.fillText(label,W/2,82);}
function drawBusDrive(){bg();
 var cx=busRoadCx(),half=busRoadHalf(),off=(busDist*50)%76;
 /* 밤 거리 건물 */
 for(var b=0;b<8;b++){var by=((b*190+busDist*50)%(H+190)+H+190)%(H+190)-95;
  [cx-half-86,cx+half+14].forEach(function(bx,side){
   ctx.fillStyle=side?'#0d1526':'#101a30';ctx.fillRect(bx,by,72,150);
   for(var wn=0;wn<6;wn++){ctx.fillStyle=(b+wn)%3?'rgba(253,224,71,.75)':'rgba(100,116,139,.5)';
    ctx.fillRect(bx+10+(wn%2)*34,by+14+((wn/2)|0)*44,20,26);}});}
 /* 도로 */
 ctx.fillStyle='#141a28';ctx.beginPath();
 ctx.moveTo(cx-half-8,0);ctx.lineTo(cx+half+8,0);ctx.lineTo(cx+half+8,H);ctx.lineTo(cx-half-8,H);
 ctx.closePath();ctx.fill();
 ctx.strokeStyle='rgba(248,250,252,.8)';ctx.lineWidth=5;
 [cx-half,cx+half].forEach(function(ex){ctx.beginPath();ctx.moveTo(ex,0);ctx.lineTo(ex,H);ctx.stroke();});
 ctx.strokeStyle='rgba(253,224,71,.75)';ctx.lineWidth=4;ctx.setLineDash([38,38]);ctx.lineDashOffset=off;
 [-0.26,0.26].forEach(function(f){ctx.beginPath();ctx.moveTo(cx+half*f*2,0);ctx.lineTo(cx+half*f*2,H);ctx.stroke();});
 ctx.setLineDash([]);
 /* 신호등 */
 busLights.forEach(function(li){var red=Math.sin(T*0.9+li.ph)>0.1;
  ctx.strokeStyle='#475569';ctx.lineWidth=7;
  ctx.beginPath();ctx.moveTo(cx-half,li.y);ctx.lineTo(cx+half,li.y);ctx.stroke();
  ctx.fillStyle='#0b1220';rr(cx-30,li.y-24,60,48,10);ctx.fill();
  ctx.fillStyle=red?'#ef4444':'#3f3f46';ctx.shadowColor='#ef4444';ctx.shadowBlur=red?20:0;
  ctx.beginPath();ctx.arc(cx-14,li.y,10,0,TAU);ctx.fill();
  ctx.fillStyle=!red?'#22c55e':'#3f3f46';ctx.shadowColor='#22c55e';ctx.shadowBlur=!red?20:0;
  ctx.beginPath();ctx.arc(cx+14,li.y,10,0,TAU);ctx.fill();ctx.shadowBlur=0;});
 /* 정류장 */
 busStops.forEach(function(st){var sx=cx+st.rel;
  ctx.fillStyle='rgba(34,197,94,.2)';rr(sx-52,st.y-86,104,172,16);ctx.fill();
  ctx.strokeStyle='#22c55e';ctx.lineWidth=3;ctx.setLineDash([10,8]);rr(sx-52,st.y-86,104,172,16);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#14532d';rr(sx-44,st.y-128,88,40,10);ctx.fill();
  ctx.fillStyle='#fff';ctx.font='900 19px sans-serif';ctx.textAlign='center';
  ctx.fillText('🚏 정류장',sx,st.y-101);
  ctx.font='34px sans-serif';
  for(var pp=0;pp<st.pax;pp++)ctx.fillText('🧍',sx-30+(pp%3)*30,st.y-30+((pp/3)|0)*44);
  ctx.font='900 16px sans-serif';ctx.fillStyle='#bbf7d0';
  ctx.fillText('천천히 붙어 서!',sx,st.y+72);});
 /* 앞차 */
 busCars.forEach(function(c){var x=cx+c.rel;
  ctx.save();ctx.translate(x,c.y);
  ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.ellipse(0,52,42,12,0,0,TAU);ctx.fill();
  ctx.fillStyle=c.col;rr(-40,-58,80,116,18);ctx.fill();
  ctx.fillStyle='rgba(186,230,253,.85)';rr(-32,-34,64,34,10);ctx.fill();
  ctx.fillStyle='rgba(15,23,42,.6)';rr(-32,14,64,26,9);ctx.fill();
  ctx.fillStyle='#ef4444';ctx.shadowColor='#ef4444';ctx.shadowBlur=14;
  ctx.beginPath();ctx.arc(-26,54,7,0,TAU);ctx.arc(26,54,7,0,TAU);ctx.fill();
  ctx.restore();});
 /* 내 버스 (위에서 본 모습) */
 ctx.save();ctx.translate(player.x,player.y);
 var hl=ctx.createLinearGradient(0,-70,0,-260);
 hl.addColorStop(0,'rgba(253,224,71,.34)');hl.addColorStop(1,'rgba(253,224,71,0)');
 ctx.fillStyle=hl;ctx.beginPath();ctx.moveTo(-38,-66);ctx.lineTo(38,-66);
 ctx.lineTo(86,-260);ctx.lineTo(-86,-260);ctx.closePath();ctx.fill();
 ctx.fillStyle='rgba(0,0,0,.5)';ctx.beginPath();ctx.ellipse(0,84,50,14,0,0,TAU);ctx.fill();
 var bgd=ctx.createLinearGradient(-46,0,46,0);
 bgd.addColorStop(0,'#0e7490');bgd.addColorStop(0.5,'#22d3ee');bgd.addColorStop(1,'#0e7490');
 ctx.fillStyle=bgd;rr(-46,-78,92,156,22);ctx.fill();
 ctx.fillStyle='#082f3f';rr(-38,-72,76,40,14);ctx.fill();
 ctx.fillStyle='rgba(224,242,254,.92)';
 for(var rw=0;rw<4;rw++){rr(-40,-20+rw*24,15,17,5);ctx.fill();rr(25,-20+rw*24,15,17,5);ctx.fill();}
 ctx.fillStyle='#f8fafc';rr(-30,40,60,26,8);ctx.fill();
 ctx.fillStyle='#0e7490';ctx.font='900 17px sans-serif';ctx.textAlign='center';
 ctx.fillText('막차',0,59);
 ctx.fillStyle='#fef9c3';ctx.shadowColor='#fde047';ctx.shadowBlur=18;
 ctx.beginPath();ctx.arc(-32,-74,8,0,TAU);ctx.arc(32,-74,8,0,TAU);ctx.fill();
 ctx.restore();
 gaugeBar(busSpeed,busSpeed>0.75?'#ef4444':busSpeed>0.45?'#f59e0b':'#22c55e',
  '🚌 '+Math.round(busSpeed*90)+'km/h · 승객 '+busPax+'명 · 정류장에선 30km 아래로');}
function drawSubEscape(){bg();
 /* 심해 창밖 */
 var dg=ctx.createLinearGradient(0,0,0,H);
 dg.addColorStop(0,'#04263b');dg.addColorStop(1,'#010a14');
 ctx.fillStyle=dg;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='rgba(125,211,252,.5)';
 for(var bb=0;bb<26;bb++){var bx=(bb*149)%W,by=H-((bb*83+T*36)%H);
  ctx.beginPath();ctx.arc(bx,by,2+(bb%3),0,TAU);ctx.fill();}
 ctx.font='40px sans-serif';ctx.textAlign='center';ctx.globalAlpha=.55;
 ctx.fillText('🦑',W*0.14+Math.sin(T*0.5)*26,H*0.2);
 ctx.fillText('🐙',W*0.86+Math.cos(T*0.4)*22,H*0.14);
 ctx.globalAlpha=1;
 /* 선체 내부 */
 var hx=26,hy=H*0.24,hw=W-52,hh=H*0.72;
 var hg=ctx.createLinearGradient(0,hy,0,hy+hh);
 hg.addColorStop(0,'#1c2f3d');hg.addColorStop(1,'#0d1a24');
 ctx.fillStyle=hg;rr(hx,hy,hw,hh,42);ctx.fill();
 ctx.strokeStyle='#3d5a6e';ctx.lineWidth=8;rr(hx,hy,hw,hh,42);ctx.stroke();
 ctx.strokeStyle='rgba(125,211,252,.28)';ctx.lineWidth=3;
 for(var rib=1;rib<5;rib++){ctx.beginPath();
  ctx.moveTo(hx+hw*rib/5,hy+8);ctx.lineTo(hx+hw*rib/5,hy+hh-8);ctx.stroke();}
 /* 배관 */
 ctx.strokeStyle='#546e7e';ctx.lineWidth=15;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(hx+16,hy+26);ctx.lineTo(hx+hw-16,hy+26);ctx.stroke();
 ctx.strokeStyle='#7d99ab';ctx.lineWidth=5;
 ctx.beginPath();ctx.moveTo(hx+16,hy+21);ctx.lineTo(hx+hw-16,hy+21);ctx.stroke();
 /* 둥근 창 */
 [0.24,0.5,0.76].forEach(function(f){var px=hx+hw*f,py=hy+86;
  ctx.fillStyle='#03202f';ctx.beginPath();ctx.arc(px,py,34,0,TAU);ctx.fill();
  ctx.strokeStyle='#8fb6c9';ctx.lineWidth=6;ctx.stroke();
  ctx.fillStyle='rgba(125,211,252,.35)';
  ctx.beginPath();ctx.ellipse(px-10,py-12,14,7,-0.6,0,TAU);ctx.fill();});
 /* 차오르는 물 */
 var waterH=hh*clamp(subLeaks.length*0.13+(100-subO2)*0.0016,0,0.62);
 if(waterH>4){ctx.fillStyle='rgba(14,116,233,.4)';
  ctx.beginPath();ctx.moveTo(hx+6,hy+hh-6);
  for(var wx=0;wx<=hw-12;wx+=22)
   ctx.lineTo(hx+6+wx,hy+hh-waterH+Math.sin(wx/40+T*3.4)*6);
  ctx.lineTo(hx+hw-6,hy+hh-6);ctx.closePath();ctx.fill();}
 /* 산소통 */
 items.forEach(function(it){ctx.save();ctx.translate(it.x,it.y+Math.sin(T*4+it.ph)*5);
  ctx.font='40px sans-serif';ctx.textAlign='center';
  ctx.shadowColor='#4ade80';ctx.shadowBlur=20;ctx.fillText('🫧',0,14);ctx.restore();});
 /* 누수 */
 subLeaks.forEach(function(lk){
  ctx.save();ctx.translate(lk.x,lk.y);
  ctx.strokeStyle='#ef4444';ctx.lineWidth=4;
  ctx.beginPath();ctx.arc(0,0,30+Math.sin(lk.ph)*5,0,TAU);ctx.stroke();
  ctx.font='36px sans-serif';ctx.textAlign='center';ctx.fillText('💦',0,13);
  ctx.fillStyle='rgba(0,0,0,.6)';rr(-26,-52,52,9,5);ctx.fill();
  ctx.fillStyle='#38bdf8';rr(-26,-52,52*(1-lk.hp/4),9,5);ctx.fill();
  ctx.restore();});
 drawChar(player.x,player.y,player.face,player.walk,1.08,CFG.color,player.jumpH);
 gaugeBar(subO2/100,subO2<28?'#ef4444':'#22d3ee',
  '🫧 산소 '+Math.ceil(subO2)+' · 누수 '+subLeaks.length+'곳 · 봉합 '+subFixed+'곳');}
function drawCrane(){bg();
 /* 밤 공사장 건물 */
 ctx.fillStyle='#0a0f1c';ctx.fillRect(0,H*0.84,W,H*0.16);
 for(var bd=0;bd<5;bd++){var bx2=bd*W/4.4-20,bh2=H*(0.3+((bd*37)%30)/100);
  ctx.fillStyle='#0d1526';ctx.fillRect(bx2,H*0.84-bh2,W/5.4,bh2);
  for(var wn2=0;wn2<10;wn2++){ctx.fillStyle=(bd+wn2)%3?'rgba(253,224,71,.65)':'rgba(71,85,105,.6)';
   ctx.fillRect(bx2+12+(wn2%3)*30,H*0.84-bh2+16+((wn2/3)|0)*36,17,22);}}
 /* 짓는 중인 골조 */
 ctx.strokeStyle='rgba(148,163,184,.65)';ctx.lineWidth=6;
 for(var fl=0;fl<4;fl++){var fy=H*0.84-fl*26;
  ctx.beginPath();ctx.moveTo(W*0.2,fy);ctx.lineTo(W*0.8,fy);ctx.stroke();}
 [0.2,0.4,0.6,0.8].forEach(function(f){ctx.beginPath();
  ctx.moveTo(W*f,H*0.84);ctx.lineTo(W*f,H*0.84-78);ctx.stroke();});
 /* 목표 구간 */
 var zoneW=Math.max(84,172-level*12),landY=H*0.84-Math.min(crStack,10)*26;
 ctx.fillStyle='rgba(34,197,94,.22)';rr(crTargetX-zoneW/2,landY-8,zoneW,16,8);ctx.fill();
 ctx.strokeStyle='#22c55e';ctx.lineWidth=3;ctx.setLineDash([9,7]);
 rr(crTargetX-zoneW/2,landY-8,zoneW,16,8);ctx.stroke();ctx.setLineDash([]);
 ctx.fillStyle='#bbf7d0';ctx.font='900 16px sans-serif';ctx.textAlign='center';
 ctx.fillText('🎯 여기 놓아',crTargetX,landY+34);
 /* 쌓인 철골 */
 for(var sb=0;sb<Math.min(crStack,10);sb++){var sy2=H*0.84-(sb+1)*26;
  ctx.fillStyle=sb%2?'#64748b':'#7d8ea3';rr(crTargetX-58,sy2,116,22,5);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.3)';ctx.fillRect(crTargetX-58,sy2,116,6);}
 /* 크레인 */
 var mastX=W*0.1,jibY=H*0.16;
 ctx.strokeStyle='#f59e0b';ctx.lineWidth=9;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(mastX,H*0.84);ctx.lineTo(mastX,jibY-46);ctx.stroke();
 ctx.beginPath();ctx.moveTo(mastX-34,jibY);ctx.lineTo(W*0.94,jibY);ctx.stroke();
 ctx.lineWidth=4;ctx.strokeStyle='rgba(245,158,11,.8)';
 ctx.beginPath();ctx.moveTo(mastX,jibY-46);ctx.lineTo(W*0.94,jibY);ctx.stroke();
 ctx.beginPath();ctx.moveTo(mastX,jibY-46);ctx.lineTo(mastX-34,jibY);ctx.stroke();
 for(var lt=0;lt<9;lt++){var lx2=mastX+lt*(W*0.84)/9;
  ctx.beginPath();ctx.moveTo(lx2,jibY);ctx.lineTo(lx2+24,jibY-22);ctx.stroke();}
 ctx.fillStyle='#334155';rr(mastX-58,jibY-6,44,52,7);ctx.fill();
 ctx.fillStyle='#fde047';ctx.shadowColor='#fde047';ctx.shadowBlur=16;
 ctx.beginPath();ctx.arc(mastX,jibY-52,8,0,TAU);ctx.fill();ctx.shadowBlur=0;
 /* 트롤리 + 케이블 + 철골 */
 ctx.fillStyle='#b45309';rr(crTrolley-24,jibY-12,48,24,7);ctx.fill();
 var lp=crLoadPos();
 if(!crFall&&crRespawn<=0){
  ctx.strokeStyle='rgba(226,232,240,.9)';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(crTrolley,jibY+10);ctx.lineTo(lp.x,lp.y-14);ctx.stroke();
  ctx.save();ctx.translate(lp.x,lp.y);ctx.rotate(crTheta*0.55);
  ctx.fillStyle='#94a3b8';rr(-62,-13,124,26,6);ctx.fill();
  ctx.fillStyle='#cbd5e1';ctx.fillRect(-62,-13,124,8);
  ctx.fillStyle='#475569';
  [-44,-15,15,44].forEach(function(off2){ctx.beginPath();ctx.arc(off2,0,5,0,TAU);ctx.fill();});
  ctx.restore();
  /* 낙하 예상선 */
  ctx.strokeStyle='rgba(248,113,113,.55)';ctx.lineWidth=2;ctx.setLineDash([6,9]);
  ctx.beginPath();ctx.moveTo(lp.x,lp.y+18);ctx.lineTo(lp.x,landY);ctx.stroke();ctx.setLineDash([]);}
 if(crFall){ctx.save();ctx.translate(crFall.x,crFall.y);ctx.rotate(crFall.rot);
  ctx.fillStyle='#94a3b8';rr(-62,-13,124,26,6);ctx.fill();
  ctx.fillStyle='#cbd5e1';ctx.fillRect(-62,-13,124,8);ctx.restore();}
 drawChar(mastX+34,H*0.84,1,0,0.95,CFG.color,0);
 ctx.fillStyle='#fff';ctx.font='900 18px sans-serif';ctx.textAlign='center';
 ctx.fillText('🏗️ 철골 '+crStack+'개 적재 · 조이스틱으로 트롤리 이동, 흔들림이 멎을 때 놓아',W/2,94);}
function drawDesert(){bg();
 /* 황혼 사막 + 유적 바닥 */
 var sg=ctx.createLinearGradient(0,0,0,H);
 sg.addColorStop(0,'#2a1608');sg.addColorStop(0.5,'#4a2a10');sg.addColorStop(1,'#1c0f06');
 ctx.fillStyle=sg;ctx.fillRect(0,0,W,H);
 ctx.strokeStyle='rgba(214,163,92,.22)';ctx.lineWidth=2;
 for(var gx2=0;gx2<W;gx2+=72){ctx.beginPath();ctx.moveTo(gx2,H*0.14);ctx.lineTo(gx2-40,H);ctx.stroke();}
 for(var gy2=0;gy2<8;gy2++){ctx.beginPath();ctx.moveTo(0,H*0.16+gy2*H*0.11);ctx.lineTo(W,H*0.16+gy2*H*0.11);ctx.stroke();}
 ctx.fillStyle='rgba(251,191,36,.16)';
 ctx.beginPath();ctx.ellipse(W*0.85,H*0.12,74,74,0,0,TAU);ctx.fill();
 /* 제단 */
 ctx.save();ctx.translate(W/2,H*0.24);
 ctx.fillStyle='#3f2d18';rr(-72,-6,144,44,10);ctx.fill();
 ctx.fillStyle='#5b4222';rr(-52,-34,104,32,9);ctx.fill();
 ctx.font='44px sans-serif';ctx.textAlign='center';
 ctx.shadowColor='#ffd34d';ctx.shadowBlur=desCarry?26:10;
 ctx.fillText('🛕',0,-40);ctx.restore();
 ctx.fillStyle='#fde68a';ctx.font='900 16px sans-serif';ctx.textAlign='center';
 ctx.fillText(desCarry?'🏺 제단에 봉헌해!':'유물을 찾아 제단으로',W/2,H*0.24+62);
 /* 기둥 */
 desPillars.forEach(function(pl){
  ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.ellipse(pl.x,pl.y+pl.r*0.7,pl.r,pl.r*0.32,0,0,TAU);ctx.fill();
  var pg=ctx.createLinearGradient(pl.x-pl.r,0,pl.x+pl.r,0);
  pg.addColorStop(0,'#4a3620');pg.addColorStop(0.5,'#8a6a3e');pg.addColorStop(1,'#3a2a16');
  ctx.fillStyle=pg;rr(pl.x-pl.r*0.62,pl.y-pl.r*1.5,pl.r*1.24,pl.r*2.1,10);ctx.fill();
  ctx.fillStyle='#a8824e';rr(pl.x-pl.r*0.78,pl.y-pl.r*1.66,pl.r*1.56,pl.r*0.34,7);ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=2;
  [-0.3,0,0.3].forEach(function(f){ctx.beginPath();
   ctx.moveTo(pl.x+pl.r*f,pl.y-pl.r*1.3);ctx.lineTo(pl.x+pl.r*f,pl.y+pl.r*0.5);ctx.stroke();});});
 /* 함정 */
 desTraps.forEach(function(tr){
  if(tr.t<0.95){ctx.strokeStyle='rgba(239,68,68,'+(0.5+Math.sin(T*16)*0.4)+')';
   ctx.lineWidth=4;ctx.beginPath();ctx.arc(tr.x,tr.y,42,0,TAU);ctx.stroke();
   ctx.font='30px sans-serif';ctx.textAlign='center';ctx.fillText('⚠️',tr.x,tr.y+10);}
  else{ctx.fillStyle='#1c0f06';ctx.beginPath();ctx.ellipse(tr.x,tr.y,44,30,0,0,TAU);ctx.fill();
   ctx.fillStyle='#d6d3d1';
   for(var sp2=-2;sp2<3;sp2++){ctx.beginPath();
    ctx.moveTo(tr.x+sp2*16-7,tr.y+16);ctx.lineTo(tr.x+sp2*16,tr.y-26);ctx.lineTo(tr.x+sp2*16+7,tr.y+16);
    ctx.closePath();ctx.fill();}}});
 /* 유물 */
 if(desRelic){ctx.save();ctx.translate(desRelic.x,desRelic.y+Math.sin(T*4+desRelic.ph)*6);
  ctx.font='46px sans-serif';ctx.textAlign='center';
  ctx.shadowColor='#ffd34d';ctx.shadowBlur=26;ctx.fillText('🏺',0,16);ctx.restore();
  var ra=Math.atan2(desRelic.y-player.y,desRelic.x-player.x);
  ctx.save();ctx.translate(player.x+Math.cos(ra)*62,player.y-46+Math.sin(ra)*28);ctx.rotate(ra);
  ctx.fillStyle='#fde047';ctx.shadowColor='#fde047';ctx.shadowBlur=12;
  ctx.beginPath();ctx.moveTo(16,0);ctx.lineTo(-9,-10);ctx.lineTo(-3,0);ctx.lineTo(-9,10);
  ctx.closePath();ctx.fill();ctx.restore();}
 drawChar(player.x,player.y,player.face,player.walk,1.08,CFG.color,player.jumpH);
 if(desCarry){ctx.font='34px sans-serif';ctx.textAlign='center';
  ctx.shadowColor='#ffd34d';ctx.shadowBlur=18;
  ctx.fillText('🏺',player.x,player.y-66-player.jumpH);ctx.shadowBlur=0;}
 /* 어둠 + 모래폭풍 시야 */
 var vis=desStorm>0?Math.min(W,H)*0.24:Math.min(W,H)*0.66;
 var vg=ctx.createRadialGradient(player.x,player.y-20,vis*0.35,player.x,player.y-20,vis);
 vg.addColorStop(0,'rgba(10,5,0,0)');
 vg.addColorStop(1,desStorm>0?'rgba(46,26,4,.94)':'rgba(8,4,0,.8)');
 ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
 if(desStorm>0){ctx.fillStyle='rgba(214,163,92,.16)';ctx.fillRect(0,0,W,H);}
 ctx.fillStyle='#fff';ctx.font='900 18px sans-serif';ctx.textAlign='center';
 ctx.fillText(desStorm>0?'🌪️ 모래폭풍! 바람에 밀린다':'🏺 봉헌 '+desDelivered+'개 · ⚠️ 표시에서 벗어나',W/2,94);}
function drawBeatBar(){var bw=Math.min(W*0.56,240),bx=W/2-bw/2,by=(H>W?122:58)+48;
 var ph=(T/0.5)%1;ctx.fillStyle='rgba(255,255,255,.65)';rr(bx,by,bw,8,4);ctx.fill();
 var kk=(ph<0.16||ph>0.84)?0.5:ph;
 ctx.fillStyle='#ec4899';rr(bx+bw*Math.max(0,Math.min(0.97,kk-0.02)),by,8,8,4);ctx.fill();
 ctx.fillStyle='rgba(15,23,42,.72)';ctx.font='900 12px sans-serif';ctx.textAlign='center';
 ctx.fillText('박자에 맞춰 착지하면 콤보!',W/2,by-5);}
function drawTower(){
 var isS=CFG.mode==='schooltower',isN=CFG.mode==='noobtower';
 var g=ctx.createLinearGradient(0,0,0,H);
 if(isS){g.addColorStop(0,'#4ec0f7');g.addColorStop(0.55,'#bde9ff');g.addColorStop(1,'#fff4d6');}
 else if(isN){g.addColorStop(0,'#ffc4e1');g.addColorStop(0.35,'#cfe6ff');g.addColorStop(0.7,'#d4fbe4');g.addColorStop(1,'#fff7cc');}
 else {g.addColorStop(0,'#f9c5f1');g.addColorStop(0.5,'#e4d6ff');g.addColorStop(1,'#c8faf0');}
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 ctx.fillStyle=isS?'rgba(253,224,71,.95)':isN?'rgba(255,251,235,.95)':'rgba(249,168,212,.9)';
 ctx.beginPath();ctx.arc(W*0.84,H*0.1,isS?36:30,0,TAU);ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.8)';
 for(var c=0;c<6;c++){var cyy=((c*193-twCam*0.35)%(H+260)+(H+260))%(H+260)-130,cxx=(c*173+37)%W;
  ctx.beginPath();ctx.ellipse(cxx,cyy,52,19,0,0,TAU);ctx.fill();
  ctx.beginPath();ctx.ellipse(cxx+28,cyy-10,32,15,0,0,TAU);ctx.fill();}
 if(isS){twZones.forEach(function(Z,zi){
   var y0=twZoneY[zi],y1=zi+1<twZoneY.length?twZoneY[zi+1]:TW[TW.length-1].y+80;
   var sy1=twScreenY(y0),sy0=twScreenY(y1);
   if(sy0>H+60||sy1<-60)return;
   ctx.fillStyle=Z.c;ctx.globalAlpha=.15;ctx.fillRect(0,Math.max(-10,sy0),W,Math.min(H+10,sy1)-Math.max(-10,sy0));ctx.globalAlpha=1;
   var tagY=clamp(sy1-46,sy0+4,H-44);
   if(sy1>tagY&&sy0<H){ctx.fillStyle=Z.c;ctx.globalAlpha=.94;rr(10,tagY,Math.min(178,W*0.5),28,9);ctx.fill();ctx.globalAlpha=1;
    ctx.fillStyle='#fff';ctx.font='900 13px sans-serif';ctx.textAlign='left';
    ctx.fillText('🏫 '+Z.n+' · '+Z.s,20,tagY+19);}
   ctx.font='42px sans-serif';ctx.textAlign='center';ctx.globalAlpha=.18;
   var icon=zi===0?'📚':zi===1?'🖍️':zi===2?'🧪':'🏫';
   for(var k=0;k<3;k++)ctx.fillText(icon,W*(0.22+k*0.28),sy0+(sy1-sy0)*(0.35+k*0.2));
   ctx.globalAlpha=1;});
 }
 if(isN){var rcol=['#ff9ec4','#ffbe8f','#ffe680','#9be8b0','#8ad8ff','#c9b6ff'];
  for(var rb=0;rb<6;rb++){ctx.strokeStyle=rcol[rb];ctx.globalAlpha=.24;ctx.lineWidth=12;
   ctx.beginPath();ctx.arc(W*0.5,H*0.7,Math.min(W,H)*(0.42+rb*0.035),Math.PI,TAU);ctx.stroke();}
  ctx.globalAlpha=1;ctx.font='18px sans-serif';ctx.textAlign='center';
  for(var st=0;st<8;st++){var stx=(st*97+31)%W,sty=((st*211-twCam*0.5)%(H+80)+(H+80))%(H+80)-40;
   ctx.globalAlpha=.45+.4*Math.sin(T*3+st);ctx.fillText('✨',stx,sty);}
  ctx.globalAlpha=1;}
 if(!isS&&!isN){var bp=Math.max(0,Math.cos(T/0.5*TAU));
  ctx.strokeStyle='rgba(255,255,255,'+(0.22+bp*0.42)+')';ctx.lineWidth=3+bp*4;
  ctx.beginPath();ctx.arc(W/2,H*0.5,Math.min(W,H)*(0.34+bp*0.03),0,TAU);ctx.stroke();
  ctx.textAlign='center';ctx.font='20px sans-serif';
  for(var nt=0;nt<6;nt++){var ny=((nt*167-T*46)%(H+60)+(H+60))%(H+60)-30,nx=(nt*131+53)%W;
   ctx.globalAlpha=.55;ctx.fillText(['🎵','💫','✨','🎶','💗','⭐'][nt%6],nx,ny);}
  ctx.globalAlpha=1;}
 var goalY=TW.length?TW[TW.length-1].y:1;
 var pbH=Math.min(H*0.45,300),pbX=W-16,pbY=120,prg=clamp(twP.y/goalY,0,1);
 ctx.fillStyle='rgba(255,255,255,.6)';rr(pbX,pbY,8,pbH,4);ctx.fill();
 ctx.fillStyle=CFG.color;if(prg>0){rr(pbX,pbY+pbH*(1-prg),8,pbH*prg,4);ctx.fill();}
 for(var i=0;i<TW.length;i++){var p=TW[i],sy=twScreenY(p.y);if(sy<-70||sy>H+80)continue;
  var col,dcol;
  if(isS){var Z=twZones[p.zone]||twZones[0];col=p.type==='goal'?'#f59e0b':p.type==='cp'?'#0ea5e9':Z.c;dcol=p.type==='goal'?'#fde68a':p.type==='cp'?'#bae6fd':Z.d;}
  else if(isN){var pl=['#ff9ec4','#ffb86b','#ffe066','#8ae3a5','#7cd4ff','#c6a9ff'];col=p.type==='goal'?'#f59e0b':pl[i%6];dcol='#ffffff';}
  else {var pl2=['#ff8fc7','#b79cff','#6ee7d0','#ffa8dd','#9fb4ff'];col=p.type==='goal'?'#fbbf24':p.type==='cp'?'#7dd3fc':pl2[i%5];dcol='#ffffff';}
  var w=p.w,h=p.h||16;
  if(p.type==='spin'&&p.cx!=null){ctx.save();ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=2;ctx.setLineDash([5,6]);
   ctx.beginPath();ctx.arc(p.cx,twScreenY(p.cy),p.r,0,TAU);ctx.stroke();ctx.setLineDash([]);ctx.restore();}
  var alpha=1;
  if(p.type==='crumble'&&p.gone)alpha=0.16;else if(p.type==='crumble'&&p.t>0)alpha=0.55+0.45*Math.sin(T*30);
  var px2=p.x-w/2,py2=sy-h;
  var beatS=1;if(!isS&&!isN){var bph=Math.max(0,Math.cos(T/0.5*TAU));beatS=1+bph*0.05*(p.type==='beat'?2:1);}
  ctx.save();ctx.globalAlpha=alpha;ctx.translate(p.x,sy);ctx.scale(beatS,beatS);ctx.translate(-p.x,-sy);
  ctx.fillStyle='rgba(0,0,0,.16)';rr(px2+3,py2+5,w,h,8);ctx.fill();
  ctx.fillStyle=col;rr(px2,py2,w,h,8);ctx.fill();
  ctx.fillStyle=dcol;rr(px2+4,py2+2,w-8,5,3);ctx.fill();
  if(p.type==='crumble'&&!p.gone){ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(px2+w*0.3,py2+2);ctx.lineTo(px2+w*0.42,py2+h-2);ctx.moveTo(px2+w*0.68,py2+2);ctx.lineTo(px2+w*0.56,py2+h-2);ctx.stroke();}
  if(p.type==='move'||p.type==='movev'){ctx.fillStyle='rgba(255,255,255,.95)';ctx.font='900 12px sans-serif';ctx.textAlign='center';
   ctx.fillText(p.type==='move'?'↔':'↕',p.x,py2+12);}
  if(p.type==='bounce'){ctx.font='24px sans-serif';ctx.textAlign='center';ctx.fillText('🍡',p.x,py2-4);}
  if(p.type==='beat'){ctx.font='24px sans-serif';ctx.textAlign='center';ctx.fillText('🎵',p.x,py2-4);}
  if(p.type==='cp'){ctx.font='24px sans-serif';ctx.textAlign='center';ctx.fillText('🚩',p.x,py2-8);
   ctx.fillStyle='rgba(15,23,42,.72)';ctx.font='900 12px sans-serif';ctx.fillText(twZones[p.zone].n+' 체크포인트',p.x,py2+h+16);}
  if(p.type==='goal'){ctx.font='34px sans-serif';ctx.textAlign='center';
   ctx.fillText(isS?'🎓':isN?'🌈':'👑',p.x,py2-8);
   ctx.fillStyle='rgba(15,23,42,.72)';ctx.font='900 13px sans-serif';ctx.fillText('정상!',p.x,py2+h+17);}
  ctx.restore();
 }
 drawChar(twP.x,twScreenY(twP.y)-29*1.05,twP.face,twP.walk,1.05,null,0);
 var ty=(H>W)?122:58;var boxW=Math.min(W*0.92,430);
 ctx.fillStyle='rgba(15,23,42,.62)';rr(W/2-boxW/2,ty,boxW,30,15);ctx.fill();
 ctx.fillStyle='#fff';ctx.font='900 15px sans-serif';ctx.textAlign='center';
 var fl=Math.max(1,twBestIdx),tot=TW.length-1;
 var line=isS?('🏫 '+twZones[Math.max(0,twZone)].n+' 구역 · '+fl+'/'+tot+'층 · 낙하 '+twFalls):
  isN?('🌈 '+fl+'/'+tot+'층 · 낙하 '+twFalls+' · 초보 환영!'):('💫 '+fl+'/'+tot+'층 · 콤보 x'+twCombo);
 ctx.fillText(line,W/2,ty+20);
 if(twBannerT>0&&isS){ctx.globalAlpha=Math.min(1,twBannerT);
  ctx.fillStyle='rgba(15,23,42,.82)';rr(W/2-Math.min(W*0.44,190),ty+60,Math.min(W*0.88,380),42,14);ctx.fill();
  ctx.fillStyle=twZones[Math.max(0,twZone)].c;ctx.font='900 21px sans-serif';ctx.fillText(twBanner,W/2,ty+88);ctx.globalAlpha=1;}
 if(!isS&&!isN)drawBeatBar();
}
function drawRival(){
 var cx=rvCx(),cy=rvCy(),R=rvR();
 var g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#38bdf8');g.addColorStop(0.55,'#bae6fd');g.addColorStop(1,'#fef3c7');
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='rgba(253,224,71,.95)';ctx.beginPath();ctx.arc(W*0.12,H*0.12,32,0,TAU);ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.88)';
 for(var c=0;c<5;c++){var cxp=((c*230+T*14)%(W+220))-110,cyp=H*(0.1+((c*29)%40)/100);
  ctx.beginPath();ctx.ellipse(cxp,cyp,56,19,0,0,TAU);ctx.fill();
  ctx.beginPath();ctx.ellipse(cxp+28,cyp-9,34,15,0,0,TAU);ctx.fill();}
 ctx.fillStyle='rgba(30,64,175,.2)';ctx.beginPath();ctx.arc(cx,cy+R*0.08,R,0,TAU);ctx.fill();
 var ag=ctx.createRadialGradient(cx-R*0.3,cy-R*0.3,R*0.1,cx,cy,R);
 ag.addColorStop(0,'#e0f2fe');ag.addColorStop(0.55,'#93c5fd');ag.addColorStop(1,'#3b82f6');
 ctx.fillStyle=ag;ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.fill();
 ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=2;
 for(var rr2=1;rr2<=2;rr2++){ctx.beginPath();ctx.arc(cx,cy,R*rr2/3,0,TAU);ctx.stroke();}
 for(var k=0;k<12;k++){var a=k*TAU/12+T*0.08;
  ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*R*0.33,cy+Math.sin(a)*R*0.33);ctx.lineTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R);ctx.stroke();}
 var ncol=['#22d3ee','#f472b6','#facc15','#a78bfa'];
 for(var sg=0;sg<8;sg++){ctx.strokeStyle=ncol[sg%4];ctx.lineWidth=7;ctx.beginPath();
  ctx.arc(cx,cy,R-3,sg*TAU/8+T*0.2,(sg+1)*TAU/8-0.06+T*0.2);ctx.stroke();}
 ctx.font='900 '+Math.round(R*0.24)+'px sans-serif';ctx.textAlign='center';ctx.fillStyle='rgba(255,255,255,.9)';
 ctx.fillText('⚔️',cx,cy+R*0.08);
 if(rvHitT>0){ctx.fillStyle='rgba(248,113,113,'+(rvHitT*0.9)+')';ctx.fillRect(0,0,W,H);}
 rvShots.forEach(function(s){ctx.save();
  ctx.shadowColor=s.own==='p'?'#22d3ee':'#fb923c';ctx.shadowBlur=16;
  ctx.fillStyle=s.own==='p'?'#67e8f9':'#fdba74';ctx.beginPath();ctx.arc(s.x,s.y,9,0,TAU);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.arc(s.x-2,s.y-2,4,0,TAU);ctx.fill();ctx.restore();});
 if(rvEnd<=0){
  ctx.fillStyle='rgba(239,68,68,.22)';ctx.beginPath();ctx.ellipse(rvE.x,rvE.y+4,R*0.2,R*0.08,0,0,TAU);ctx.fill();
  drawChar(rvE.x,rvE.y-29-rvE.jumpH,rvE.face,rvE.walk,1.08,rvE.hurt>0?'#ffffff':'#ef4444',0,true);
  ctx.font='20px sans-serif';ctx.textAlign='center';ctx.fillText(rvFriend?'🤝':'😈',rvE.x,rvE.y-84-rvE.jumpH);}
 drawChar(player.x,player.y-29,player.face,player.walk,1.08,null,player.jumpH);
 var bw=Math.min(W*0.33,200),by=(H>W)?120:68;
 var php=clamp(rvPHP/100,0,1),ehp=clamp(rvE.hp/100,0,1);
 ctx.fillStyle='rgba(255,255,255,.6)';rr(14,by,bw,18,9);ctx.fill();
 if(php>0){ctx.fillStyle='#22c55e';rr(16,by+2,Math.max(0,(bw-4)*php),14,7);ctx.fill();}
 ctx.fillStyle='rgba(255,255,255,.6)';rr(W-14-bw,by,bw,18,9);ctx.fill();
 if(ehp>0){ctx.fillStyle='#f87171';var ew=(bw-4)*ehp;rr(W-16-ew,by+2,ew,14,7);ctx.fill();}
 ctx.fillStyle='#0f172a';ctx.font='900 13px sans-serif';
 ctx.textAlign='left';ctx.fillText('나 '+Math.max(0,rvPHP),18,by+14);
 ctx.textAlign='right';ctx.fillText((rvFriend?rvName:'라이벌')+' '+Math.max(0,rvE.hp),W-18,by+14);
 ctx.textAlign='center';ctx.fillStyle='#0f172a';ctx.font='900 16px sans-serif';
 ctx.fillText(rvFriend?'1:1 대전':'ROUND '+rvRound+'  '+rvPW+' - '+rvEW,W/2,by+15);
 if(rvT>0){var bt=clamp(rvT,0,1);ctx.globalAlpha=Math.min(1,bt*2.2);
  ctx.fillStyle='rgba(15,23,42,.72)';rr(W/2-140,H*0.30-40,280,80,20);ctx.fill();
  ctx.fillStyle='#fff';ctx.font='900 40px sans-serif';ctx.textAlign='center';ctx.fillText('ROUND '+rvRound,W/2,H*0.30+14);ctx.globalAlpha=1;}
 else if(rvEnd>0){ctx.fillStyle='rgba(15,23,42,.72)';rr(W/2-150,H*0.30-34,300,68,20);ctx.fill();
  ctx.fillStyle='#fde047';ctx.font='900 28px sans-serif';ctx.textAlign='center';
  ctx.fillText(rvPW>=rvEW?'🎉 라운드 승리!':'💥 라운드 패배…',W/2,H*0.30+10);}
 var acd=clamp(player.cd/0.5,0,1);
 if(acd>0){ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=6;ctx.lineCap='round';
  ctx.beginPath();ctx.arc(W-72,H-80,52,-Math.PI/2,-Math.PI/2+TAU*(1-acd));ctx.stroke();ctx.lineCap='butt';}
 if(rvFriend){var fy=by+26;ctx.fillStyle='rgba(15,23,42,.6)';rr(W/2-90,fy,180,24,12);ctx.fill();
  ctx.fillStyle='#fff';ctx.font='900 13px sans-serif';ctx.textAlign='center';ctx.fillText('🤝 '+rvName+' 님과 1:1 대전',W/2,fy+17);}
}

function drawFirefight(){bg();
 /* 밤하늘 + 건물 */
 var cell=ffCellPos(0,0);
 ctx.fillStyle='#0d1526';ctx.fillRect(0,H*0.7,W,H*0.3);
 ctx.fillStyle='#1a2438';rr(cell.bx-26,cell.by-40,cell.bw+52,cell.bh+96,14);ctx.fill();
 ctx.fillStyle='#111a2c';rr(cell.bx-26,cell.by-40,cell.bw+52,34,14);ctx.fill();
 ctx.fillStyle='#fca5a5';ctx.font='900 19px sans-serif';ctx.textAlign='center';
 ctx.fillText('🏢 고층 빌딩 화재',W/2,cell.by-16);
 for(var r=0;r<3;r++)for(var c=0;c<4;c++){var cp=ffCellPos(c,r);
  var fire=null;ffFires.forEach(function(f){if(f.c===c&&f.r===r)fire=f;});
  ctx.fillStyle=fire?'#431407':'#0b2a3f';
  rr(cp.x-cp.w/2+9,cp.y-cp.h/2+9,cp.w-18,cp.h-18,9);ctx.fill();
  ctx.strokeStyle=fire?'#f97316':'rgba(125,211,252,.5)';ctx.lineWidth=3;
  rr(cp.x-cp.w/2+9,cp.y-cp.h/2+9,cp.w-18,cp.h-18,9);ctx.stroke();
  if(fire){ctx.save();ctx.translate(cp.x,cp.y+8+Math.sin(fire.ph)*3);
   ctx.font=Math.min(58,cp.h*0.62)+'px sans-serif';ctx.textAlign='center';
   ctx.shadowColor='#f97316';ctx.shadowBlur=30;ctx.fillText('🔥',0,20);ctx.restore();
   ctx.fillStyle='rgba(0,0,0,.6)';rr(cp.x-28,cp.y-cp.h/2+14,56,9,5);ctx.fill();
   ctx.fillStyle='#38bdf8';rr(cp.x-28,cp.y-cp.h/2+14,56*(1-fire.hp/4),9,5);ctx.fill();}
  else{ctx.fillStyle='rgba(186,230,253,.35)';
   ctx.fillRect(cp.x-cp.w/2+18,cp.y-cp.h/2+18,cp.w*0.3,cp.h*0.24);}}
 /* 소화전 */
 ctx.save();ctx.translate(W*0.1,H*0.82);
 ctx.fillStyle='rgba(34,197,94,.18)';ctx.beginPath();ctx.arc(0,0,58,0,TAU);ctx.fill();
 ctx.strokeStyle='#22c55e';ctx.lineWidth=3;ctx.setLineDash([8,7]);
 ctx.beginPath();ctx.arc(0,0,58,0,TAU);ctx.stroke();ctx.setLineDash([]);
 ctx.font='46px sans-serif';ctx.textAlign='center';ctx.fillText('🚰',0,16);
 ctx.fillStyle='#bbf7d0';ctx.font='900 15px sans-serif';ctx.fillText('물 충전',0,52);ctx.restore();
 /* 물줄기 */
 if(ffSpray>0&&ffSprayTgt){var tp=ffCellPos(ffSprayTgt.c,ffSprayTgt.r);
  ctx.strokeStyle='rgba(125,211,252,.9)';ctx.lineWidth=9;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(player.x+18*player.face,player.y-34);
  ctx.quadraticCurveTo((player.x+tp.x)/2,Math.min(player.y,tp.y)-90,tp.x,tp.y);ctx.stroke();
  ctx.strokeStyle='rgba(224,242,254,.85)';ctx.lineWidth=4;ctx.stroke();}
 drawChar(player.x,player.y,player.face,player.walk,1.1,CFG.color,player.jumpH);
 ctx.font='34px sans-serif';ctx.textAlign='center';
 ctx.fillText('🧯',player.x+30*player.face,player.y-16-player.jumpH);
 gaugeBar(ffWater/100,ffWater<24?'#ef4444':'#38bdf8',
  '💧 물 '+Math.ceil(ffWater)+' · 불길 '+ffFires.length+'곳 · 진압 '+ffOut+'곳');}
function drawTrainSwitch(){bg();
 var cols=['#ef4444','#f59e0b','#38bdf8'],names=['🔴 1번선','🟠 2번선','🔵 3번선'];
 /* 진입선 */
 ctx.strokeStyle='rgba(226,232,240,.85)';ctx.lineWidth=5;
 ctx.beginPath();ctx.moveTo(0,tsTrackY(1));ctx.lineTo(W*0.45,tsTrackY(1));ctx.stroke();
 ctx.lineWidth=3;ctx.strokeStyle='rgba(148,163,184,.7)';
 [-13,13].forEach(function(off){ctx.beginPath();
  ctx.moveTo(0,tsTrackY(1)+off);ctx.lineTo(W*0.45,tsTrackY(1)+off);ctx.stroke();});
 for(var i=0;i<3;i++){var ty=tsTrackY(i);
  /* 분기 곡선 */
  ctx.strokeStyle=i===tsSwitch?cols[i]:'rgba(100,116,139,.55)';
  ctx.lineWidth=i===tsSwitch?7:4;
  ctx.beginPath();ctx.moveTo(W*0.45,tsTrackY(1));
  ctx.quadraticCurveTo(W*0.62,ty,W*0.78,ty);ctx.lineTo(W,ty);ctx.stroke();
  /* 승강장 */
  ctx.fillStyle='rgba(15,23,42,.9)';rr(W-118,ty-42,112,84,12);ctx.fill();
  ctx.strokeStyle=cols[i];ctx.lineWidth=4;rr(W-118,ty-42,112,84,12);ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='900 17px sans-serif';ctx.textAlign='center';
  ctx.fillText(names[i],W-62,ty-8);
  ctx.font='26px sans-serif';ctx.fillText('🧍🧍',W-62,ty+28);}
 /* 분기기 레버 */
 ctx.save();ctx.translate(W*0.45,tsTrackY(1));
 ctx.fillStyle='#0b1220';ctx.beginPath();ctx.arc(0,0,30,0,TAU);ctx.fill();
 ctx.strokeStyle=cols[tsSwitch];ctx.lineWidth=5;ctx.stroke();
 ctx.font='30px sans-serif';ctx.textAlign='center';ctx.fillText('🔀',0,11);ctx.restore();
 ctx.fillStyle=cols[tsSwitch];ctx.font='900 19px sans-serif';ctx.textAlign='center';
 ctx.fillText('분기기 → '+names[tsSwitch],W*0.45,tsTrackY(1)-52);
 /* 열차 */
 tsTrains.forEach(function(tr){
  var ty2=tsTrackY(1);
  if(tr.assigned>=0){var k=clamp((tr.x-W*0.45)/(W*0.33),0,1);
   ty2=tsTrackY(1)+(tsTrackY(tr.assigned)-tsTrackY(1))*(k*k*(3-2*k));}
  ctx.save();ctx.translate(tr.x,ty2+Math.sin(tr.ph)*2);
  ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.ellipse(0,34,66,10,0,0,TAU);ctx.fill();
  var tg=ctx.createLinearGradient(0,-34,0,30);
  tg.addColorStop(0,'#334155');tg.addColorStop(1,'#0f172a');
  ctx.fillStyle=tg;rr(-72,-34,144,64,14);ctx.fill();
  ctx.fillStyle=cols[tr.target];rr(-72,-34,144,15,7);ctx.fill();
  ctx.fillStyle='rgba(186,230,253,.9)';
  for(var wn=0;wn<4;wn++){rr(-58+wn*32,-12,22,20,5);ctx.fill();}
  ctx.fillStyle='#fef9c3';ctx.shadowColor='#fde047';ctx.shadowBlur=16;
  ctx.beginPath();ctx.arc(68,16,7,0,TAU);ctx.fill();ctx.shadowBlur=0;
  ctx.fillStyle='#fff';ctx.font='900 17px sans-serif';ctx.textAlign='center';
  ctx.fillText(names[tr.target],0,-46);ctx.restore();});
 drawChar(W*0.45,tsTrackY(1)+86,1,0,0.95,CFG.color,0);
 ctx.fillStyle='#fff';ctx.font='900 18px sans-serif';ctx.textAlign='center';
 ctx.fillText('🚂 도착 '+tsDone+'대 · 승강장 색깔에 맞춰 분기기를 돌려라 (선로 탭 가능)',W/2,94);}
function drawHarbor(){bg();
 /* 바다 */
 var og=ctx.createLinearGradient(0,0,0,H);
 og.addColorStop(0,'#082f49');og.addColorStop(1,'#04121f');
 ctx.fillStyle=og;ctx.fillRect(0,0,W,H);
 ctx.strokeStyle='rgba(125,211,252,.4)';ctx.lineWidth=3;
 for(var wv=0;wv<9;wv++){ctx.beginPath();
  var wy=H*0.16+wv*H*0.1;
  for(var wx=0;wx<=W;wx+=22){var yy=wy+Math.sin(wx/52+T*2+wv)*5;
   wx===0?ctx.moveTo(wx,yy):ctx.lineTo(wx,yy);}ctx.stroke();}
 /* 조류 방향 */
 ctx.fillStyle='rgba(186,230,253,.85)';ctx.font='900 16px sans-serif';ctx.textAlign='center';
 ctx.fillText(Math.sin(T*0.55)>0?'🌊 조류 → 오른쪽으로 민다':'🌊 조류 ← 왼쪽으로 민다',W/2,H-26);
 /* 부두 */
 var dock=hbDockPos();
 ctx.fillStyle='rgba(34,197,94,.2)';rr(dock.x-dock.w/2,dock.y-dock.h/2,dock.w,dock.h,16);ctx.fill();
 ctx.strokeStyle='#22c55e';ctx.lineWidth=4;ctx.setLineDash([11,8]);
 rr(dock.x-dock.w/2,dock.y-dock.h/2,dock.w,dock.h,16);ctx.stroke();ctx.setLineDash([]);
 ctx.font='40px sans-serif';ctx.textAlign='center';ctx.fillText('🏗️',dock.x,dock.y-2);
 ctx.fillStyle='#bbf7d0';ctx.font='900 16px sans-serif';
 ctx.fillText('천천히 접안!',dock.x,dock.y+32);
 /* 부표 */
 hbBuoys.forEach(function(b){ctx.save();ctx.translate(b.x,b.y+Math.sin(b.ph)*5);
  ctx.fillStyle='rgba(239,68,68,.2)';ctx.beginPath();ctx.arc(0,0,34,0,TAU);ctx.fill();
  ctx.font='40px sans-serif';ctx.textAlign='center';
  ctx.shadowColor='#ef4444';ctx.shadowBlur=14;ctx.fillText('🛟',0,14);ctx.restore();});
 /* 배 */
 ctx.save();ctx.translate(player.x,player.y);
 ctx.rotate(clamp(player.vx/900,-0.3,0.3));
 ctx.fillStyle='rgba(0,0,0,.5)';ctx.beginPath();ctx.ellipse(0,42,58,13,0,0,TAU);ctx.fill();
 ctx.fillStyle='#7f1d1d';ctx.beginPath();
 ctx.moveTo(-62,18);ctx.lineTo(62,18);ctx.lineTo(42,44);ctx.lineTo(-42,44);ctx.closePath();ctx.fill();
 ctx.fillStyle='#b45309';rr(-46,-8,52,26,5);ctx.fill();
 ctx.fillStyle='#0e7490';rr(8,-8,40,26,5);ctx.fill();
 ctx.fillStyle='#e2e8f0';rr(18,-42,30,34,6);ctx.fill();
 ctx.fillStyle='#0c4a6e';rr(23,-36,20,13,4);ctx.fill();
 ctx.fillStyle='#fde047';ctx.shadowColor='#fde047';ctx.shadowBlur=16;
 ctx.beginPath();ctx.arc(52,-14,6,0,TAU);ctx.fill();ctx.shadowBlur=0;
 ctx.restore();
 drawChar(player.x-8,player.y-16,player.face,player.walk,0.8,CFG.color,0);
 gaugeBar(clamp(hbSpeed/420,0,1),hbSpeed>240?'#ef4444':hbSpeed>120?'#f59e0b':'#22c55e',
  '🛳️ 속도 '+Math.round(hbSpeed)+' · 접안 '+hbDelivered+'척 · 부두에선 105 아래로');}
function drawAvalanche(){bg();
 /* 설산 경사면 */
 var sg2=ctx.createLinearGradient(0,0,0,H);
 sg2.addColorStop(0,'#1e3a5f');sg2.addColorStop(0.4,'#dbeafe');sg2.addColorStop(1,'#eff6ff');
 ctx.fillStyle=sg2;ctx.fillRect(0,0,W,H);
 ctx.strokeStyle='rgba(147,197,253,.65)';ctx.lineWidth=4;
 for(var ln=0;ln<6;ln++){var lx=((ln*197)%W);
  ctx.beginPath();ctx.moveTo(lx,0);
  ctx.lineTo(lx-70+Math.sin(T*2+ln)*12,H);ctx.stroke();}
 /* 구조 지점 */
 avRescues.forEach(function(rs){ctx.save();ctx.translate(rs.x,rs.y);
  ctx.strokeStyle='rgba(244,114,182,'+(0.6+Math.sin(rs.ph)*0.35)+')';ctx.lineWidth=5;
  ctx.beginPath();ctx.arc(0,0,46+Math.sin(rs.ph)*7,0,TAU);ctx.stroke();
  ctx.font='42px sans-serif';ctx.textAlign='center';
  ctx.shadowColor='#f472b6';ctx.shadowBlur=20;ctx.fillText('🆘',0,15);ctx.restore();});
 /* 장애물 */
 avObs.forEach(function(o){ctx.save();ctx.translate(o.x,o.y);
  ctx.fillStyle='rgba(30,58,95,.3)';ctx.beginPath();
  ctx.ellipse(0,o.r*0.8,o.r,o.r*0.34,0,0,TAU);ctx.fill();
  ctx.font=(o.r*2.1)+'px sans-serif';ctx.textAlign='center';
  ctx.fillText(o.kind==='tree'?'🌲':'🪨',0,o.r*0.75);ctx.restore();});
 /* 눈사태 벽 (위에서 쫓아온다) */
 var wallY=H*0.68-H*(0.14+avGap*0.5);
 var wg=ctx.createLinearGradient(0,0,0,wallY+70);
 wg.addColorStop(0,'rgba(248,250,252,.98)');wg.addColorStop(1,'rgba(191,219,254,.92)');
 ctx.fillStyle=wg;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(W,0);ctx.lineTo(W,wallY);
 for(var bx=W;bx>=0;bx-=34)ctx.lineTo(bx,wallY+Math.sin(bx/46+T*7)*20+rand(-4,4));
 ctx.closePath();ctx.fill();
 ctx.fillStyle='#1e3a5f';ctx.font='900 20px sans-serif';ctx.textAlign='center';
 if(wallY>86)ctx.fillText('🌨️ 눈사태가 쫓아온다!',W/2,Math.max(96,wallY-16));
 /* 스키 자국 + 캐릭터 */
 ctx.strokeStyle='rgba(59,130,246,.5)';ctx.lineWidth=4;
 [-13,13].forEach(function(off){ctx.beginPath();
  ctx.moveTo(player.x+off,player.y+30);ctx.lineTo(player.x+off-player.vx*0.16,player.y+150);ctx.stroke();});
 ctx.save();ctx.translate(player.x,player.y+30-player.jumpH);
 ctx.rotate(clamp(player.vx/1400,-0.32,0.32));
 ctx.strokeStyle='#dc2626';ctx.lineWidth=6;ctx.lineCap='round';
 [-13,13].forEach(function(off){ctx.beginPath();
  ctx.moveTo(off-8,12);ctx.lineTo(off+30,16);ctx.stroke();});
 ctx.restore();
 drawChar(player.x,player.y,player.face,player.walk,1.1,CFG.color,player.jumpH);
 gaugeBar(avGap,avGap<0.3?'#ef4444':'#38bdf8',
  '🏔️ '+Math.floor(avDist)+'m · 구조 '+avSaved+'명 · 느리면 눈사태에 잡힌다');}
function render(){ctx.save();if(shake>0)ctx.translate(rand(-shake,shake),rand(-shake,shake));
 if(CFG.mode==='race')drawRace();else if(CFG.mode==='serve')drawServe();
 else if(CFG.mode==='fish')drawFish();else if(CFG.mode==='shooter')drawShooter();
 else if(CFG.mode==='mine')drawMine();else if(CFG.mode==='rhythm')drawRhythm();
 else if(CFG.mode==='soccer')drawSoccer();else if(CFG.mode==='defense')drawDefense();
 else if(CFG.mode==='dodge')drawDodge();else if(CFG.mode==='stack')drawStack();
 else if(CFG.mode==='archery')drawArchery();
 else if(CFG.mode==='lighthouse')drawLighthouse();
 else if(CFG.mode==='icerace')drawIceRace();
 else if(CFG.mode==='subway')drawSubway();
 else if(CFG.mode==='glider')drawGlider();
 else if(CFG.mode==='busdrive')drawBusDrive();
 else if(CFG.mode==='subescape')drawSubEscape();
 else if(CFG.mode==='crane')drawCrane();
 else if(CFG.mode==='desert')drawDesert();
 else if(CFG.mode==='schooltower'||CFG.mode==='noobtower'||CFG.mode==='ingingtower')drawTower();
 else if(CFG.mode==='rival')drawRival();
 else if(CFG.mode==='firefight')drawFirefight();
 else if(CFG.mode==='trainswitch')drawTrainSwitch();
 else if(CFG.mode==='harbor')drawHarbor();
 else if(CFG.mode==='avalanche')drawAvalanche();
 else drawCollect();
 if(['serve','mine','rhythm','defense','stack'].indexOf(CFG.mode)>=0)
  drawChar(W-58,150,1,player.jumpH>0?0:T*2,0.9,CFG.color,player.jumpH);
 parts.forEach(function(p){ctx.globalAlpha=1-p.life/p.max;ctx.fillStyle=p.col;
  ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,TAU);ctx.fill();});
 ctx.globalAlpha=1;
 floats.forEach(function(f){ctx.globalAlpha=1-f.life;ctx.font='900 22px sans-serif';ctx.textAlign='center';
  ctx.lineWidth=4;ctx.strokeStyle='rgba(0,0,0,.55)';ctx.strokeText(f.txt,f.x,f.y);
  ctx.fillStyle=f.col;ctx.fillText(f.txt,f.x,f.y);});
 ctx.globalAlpha=1;ctx.restore();}
var last=performance.now();
function frame(now){requestAnimationFrame(frame);var dt=Math.min(0.05,(now-last)/1000);last=now;
 try{update(dt);render();}catch(e){}}
$('titleName').textContent=CFG.title;$('titleDesc').textContent=CFG.desc;
$('bestLine').textContent=best>0?'최고 기록 ⭐ '+best:'첫 도전!';
$('actBtn').textContent=CFG.act||'행동';
if(CFG.mode==='busdrive')jumpBtn.innerHTML='📯<span>경적</span>';
if(CFG.mode==='crane')jumpBtn.innerHTML='⬇<span>놓기</span>';
if(CFG.mode==='trainswitch')jumpBtn.innerHTML='🔀<span>분기</span>';
if(CFG.mode==='harbor')jumpBtn.innerHTML='⚓<span>닻</span>';
if(['serve','race','mine','rhythm','defense','stack','archery','subway','trainswitch'].indexOf(CFG.mode)>=0)joyEl.style.display='none';
if(['schooltower','noobtower','ingingtower'].indexOf(CFG.mode)>=0)$('actBtn').style.display='none';
window.addEventListener('message',function(e){var d=e.data;if(!d)return;
 if(d.type==='pb_avatar'&&d.avatar)AV=d.avatar;
 else if(d.type==='pb_orient'){try{resize();}catch(err){}}
 else if(d.type==='pb_net_state'){rvFriend=!!d.connected;rvName=d.partnerName||'친구';
  if(CFG.mode==='rival'&&state==='playing')toast(rvFriend?'🤝 '+rvName+' 님과 1:1 대전!':'🤖 라이벌 AI와 대전');}
 else if(d.type==='pb_net_msg'&&d.msg&&d.msg.type==='pb_rival'&&CFG.mode==='rival'){var m=d.msg;
  if(m.k==='p'&&rvFriend){rvE.x=m.x*W;rvE.y=m.y*H;if(m.f)rvE.face=m.f;rvE.walk+=0.2;rvE.jumpH=m.j?40:0;}
  else if(m.k==='f'&&rvFriend){var sx=m.x*W,sy=m.y*H,a=Math.atan2(player.y-26-sy,player.x-sx);
   rvShots.push({x:sx,y:sy,vx:Math.cos(a)*640,vy:Math.sin(a)*640,own:'f',life:1.6});beep(300,.07,'square',.05);}
  else if(m.k==='h'&&rvFriend){rvHitP(m.d||12);}
 }});
reset();state='title';updateHUD();requestAnimationFrame(frame);
try{parent.postMessage({type:'pb_ready'},'*');}catch(e){}
window.__mini={start:start,jump:doJump,action:action,info:function(){return{state:state,score:score,level:level,hp:hp,mode:CFG.mode,jumpH:player.jumpH,hasJumpBtn:!!document.getElementById('jumpBtn'),best:best,fuel:Math.round(lhFuel),kills:lhKills,cp:iceCp,lap:iceLap,dist:Math.floor(subDist),slide:subSlide>0,alt:Math.round(glAlt),rings:glRingsHit,px:Math.round(player.x),py:Math.round(player.y),nextObs:subObs.length?{kind:subObs[0].kind,dx:Math.round(subObs[0].x-player.x)}:null,ringDy:glRings.length?Math.round(glRings[0].y-player.y):null,
 busSpeed:Math.round(busSpeed*100),busPax:busPax,busServed:busServed,
 stops:busStops.length,cars:busCars.length,
 o2:Math.round(subO2),leaks:subLeaks.length,fixed:subFixed,
 stack:crStack,theta:+crTheta.toFixed(2),falling:!!crFall,
 carry:desCarry,delivered:desDelivered,storm:desStorm>0,traps:desTraps.length,
 busCx:Math.round(busRoadCx()),nextStop:busStops.length?{dx:Math.round(busRoadCx()+busStops[0].rel-player.x),dy:Math.round(player.y-busStops[0].y)}:null,
 loadDx:Math.round(crLoadPos().x-crTargetX),targetX:Math.round(crTargetX),
 relicDx:desRelic?Math.round(desRelic.x-player.x):null,relicDy:desRelic?Math.round(desRelic.y-player.y):null,
 twY:Math.round(twP.y),twFloor:Math.max(1,twBestIdx),twCp:twCp,twFalls:twFalls,twWin:twWin,twCombo:twCombo,twPlats:TW.length,twOn:!!twP.on,
 php:Math.round(rvPHP),ehp:Math.max(0,rvE.hp),round:rvRound,pw:rvPW,ew:rvEW,rvShots:rvShots.length,cd:+(player.cd||0).toFixed(2),friend:rvFriend,
 fires:ffFires.length,water:Math.round(ffWater),out:ffOut,
 switchTrack:tsSwitch,trains:tsTrains.length,done:tsDone,
 nextTrain:tsTrains.length?{target:tsTrains[0].target,assigned:tsTrains[0].assigned,x:Math.round(tsTrains[0].x)}:null,
 dockSide:hbDockSide,deliveredShip:hbDelivered,shipSpeed:Math.round(hbSpeed),buoys:hbBuoys.length,
 gap:+avGap.toFixed(2),saved:avSaved,avSpeed:Math.round(avSpeed),obs:avObs.length};},tower:function(){return TW;},rival:function(){return rvE;},warp:function(y,x){if(TW.length){twP.y=y;twP.vy=0;twP.on=null;if(x!=null)twP.x=x;twCam=Math.max(0,y-H*0.42);}}};
})();
