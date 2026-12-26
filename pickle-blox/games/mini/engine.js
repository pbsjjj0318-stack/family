/* 피클 블록스 미니 맵 엔진 — 오리지널 맵 공용 (Canvas 2D) */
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
 $('hpPill').textContent='❤️'.repeat(Math.max(0,hp))||'💔';
 $('lvPill').textContent='Lv.'+level;}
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
function start(){$('title').classList.add('hidden');$('end').classList.add('hidden');reset();state='playing';toast(CFG.hint||'시작!');beep(660,.15,'triangle',.15);}
function endGame(win){state='over';if(score>best){best=score;try{localStorage.setItem('pb_mini_'+CFG.id,String(best));}catch(e){}}
 $('endTitle').textContent=win?'🎉 클리어!':'게임 종료';
 $('endSub').textContent='점수 '+score+' · 최고 기록 '+best+(CFG.mode==='fish'?' · 잡은 물고기 '+caught+'마리':'');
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
window.addEventListener('keydown',function(e){keys[e.code]=true;if(e.code==='Space'){e.preventDefault();if(['collect','shooter','soccer','dodge','race'].indexOf(CFG.mode)>=0)doJump();else action();}
 if(CFG.mode==='serve'&&/^Digit[1-4]$/.test(e.code))serveTap(parseInt(e.code.slice(5),10)-1);
 if(CFG.mode==='rhythm'&&/^Digit[1-4]$/.test(e.code))rhythmTap(parseInt(e.code.slice(5),10)-1);});
window.addEventListener('keyup',function(e){keys[e.code]=false;});
$('actBtn').addEventListener('pointerdown',function(e){e.preventDefault();action();});
/* ---------- 점프 (모든 미니 맵 공통) ---------- */
function doJump(){if(state!=='playing')return;
 if(player.jumpH<=0&&player.jumpV<=0){player.jumpV=640;player.jumpH=0.1;beep(420,.14,'triangle',.12);
  burst(player.x,player.y+24,'#ffffff',7);}}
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
 if(state==='playing'&&(CFG.mode==='stack'||CFG.mode==='archery'))action();});
function action(){if(state!=='playing')return;
 if(CFG.mode==='collect'&&CFG.throw){var best=null,bd=1e9;
  enemies.forEach(function(en){var d=Math.hypot(en.x-player.x,en.y-player.y);if(d<bd){bd=d;best=en;}});
  var a=best?Math.atan2(best.y-player.y,best.x-player.x):(player.face>0?0:Math.PI);
  shots.push({x:player.x,y:player.y-24,vx:Math.cos(a)*520,vy:Math.sin(a)*520});beep(900,.08,'sine',.08);}
 else if(CFG.mode==='race'){/* boost */raceSpeed=Math.min(560,raceSpeed+60);beep(520,.1,'sawtooth',.06);}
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
function drawChar(x,y,face,walk,scale,col,jumpH){var s=scale||1,bob=Math.abs(Math.sin(walk))*4*s,jh=jumpH||0;
 ctx.save();ctx.translate(x,y-bob-jh);ctx.scale(face*s,s);
 var shK=Math.max(.45,1-jh/160);ctx.fillStyle='rgba(0,0,0,'+(0.3*shK)+')';ctx.beginPath();ctx.ellipse(0,26+bob+jh,22*shK,7*shK,0,0,TAU);ctx.fill();
 var leg=Math.sin(walk)*10;
 ctx.fillStyle='#2b3a67';rr(-14+leg*0.4,8,11,20,5);ctx.fill();rr(3-leg*0.4,8,11,20,5);ctx.fill();
 ctx.fillStyle=col||'#ffcf3f';rr(-17,-22,34,34,10);ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.35)';rr(-17,-22,34,10,8);ctx.fill();
 ctx.fillStyle='#f6cfae';rr(-15,-52,30,30,9);ctx.fill();
 ctx.fillStyle='#3a2a1c';rr(-15,-54,30,11,6);ctx.fill();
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
function render(){ctx.save();if(shake>0)ctx.translate(rand(-shake,shake),rand(-shake,shake));
 if(CFG.mode==='race')drawRace();else if(CFG.mode==='serve')drawServe();
 else if(CFG.mode==='fish')drawFish();else if(CFG.mode==='shooter')drawShooter();
 else if(CFG.mode==='mine')drawMine();else if(CFG.mode==='rhythm')drawRhythm();
 else if(CFG.mode==='soccer')drawSoccer();else if(CFG.mode==='defense')drawDefense();
 else if(CFG.mode==='dodge')drawDodge();else if(CFG.mode==='stack')drawStack();
 else if(CFG.mode==='archery')drawArchery();else drawCollect();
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
if(['serve','race','mine','rhythm','defense','stack','archery'].indexOf(CFG.mode)>=0)joyEl.style.display='none';
reset();state='title';updateHUD();requestAnimationFrame(frame);
try{parent.postMessage({type:'pb_ready'},'*');}catch(e){}
window.__mini={start:start,jump:doJump,info:function(){return{state:state,score:score,level:level,hp:hp,mode:CFG.mode,jumpH:player.jumpH,hasJumpBtn:!!document.getElementById('jumpBtn')};}};
})();
