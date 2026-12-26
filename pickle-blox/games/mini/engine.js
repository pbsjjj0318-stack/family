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
var player={x:0,y:0,vx:0,vy:0,face:1,walk:0,lane:1,laneX:0};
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
 player.x=W/2;player.y=H*0.62;player.lane=1;
 if(CFG.mode==='collect'){for(var i=0;i<6;i++)spawnItem();for(var j=0;j<2;j++)spawnEnemy();}
 if(CFG.mode==='race'){raceObs=[];raceCoins=[];raceDist=0;raceSpeed=260;spawnT=0;}
 if(CFG.mode==='serve'){orders=[];orderT=0;curSeq=[];serveCombo=0;newOrder();newOrder();}
 if(CFG.mode==='fish'){fishState='wait';fishT=0;fishPower=0;caught=0;}
 updateHUD();}
/* race state */ var raceObs=[],raceCoins=[],raceDist=0,raceSpeed=260,spawnT=0;
/* serve state */ var orders=[],orderT=0,curSeq=[],serveCombo=0;
var ING=['🍅','🧀','🍄','🫑'];
function newOrder(){var n=2+Math.min(3,level);var seq=[];for(var i=0;i<n;i++)seq.push((Math.random()*4)|0);
 orders.push({seq:seq,patience:16-Math.min(6,level),max:16-Math.min(6,level)});}
/* fish state */ var fishState='wait',fishT=0,fishPower=0,caught=0,fishSize=0;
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
window.addEventListener('keydown',function(e){keys[e.code]=true;if(e.code==='Space'){e.preventDefault();action();}
 if(CFG.mode==='serve'&&/^Digit[1-4]$/.test(e.code))serveTap(parseInt(e.code.slice(5),10)-1);});
window.addEventListener('keyup',function(e){keys[e.code]=false;});
$('actBtn').addEventListener('pointerdown',function(e){e.preventDefault();action();});
$('startBtn').addEventListener('click',start);
$('retryBtn').addEventListener('click',start);
$('exitBtn').addEventListener('click',function(){try{parent.postMessage({type:'pb_exit'},'*');}catch(e){}});
cv.addEventListener('pointerdown',function(e){
 if(CFG.mode==='serve'&&state==='playing'){var bw=Math.min(92,W/4-14),x0=W/2-bw*2-18,y=H-118;
  for(var i=0;i<4;i++){var bx=x0+i*(bw+12);if(e.clientX>bx&&e.clientX<bx+bw&&e.clientY>y&&e.clientY<y+76)serveTap(i);}}
 if(CFG.mode==='race'&&state==='playing'){if(e.clientX<W/2)player.lane=Math.max(0,player.lane-1);else player.lane=Math.min(2,player.lane+1);}});
function action(){if(state!=='playing')return;
 if(CFG.mode==='collect'&&CFG.throw){var best=null,bd=1e9;
  enemies.forEach(function(en){var d=Math.hypot(en.x-player.x,en.y-player.y);if(d<bd){bd=d;best=en;}});
  var a=best?Math.atan2(best.y-player.y,best.x-player.x):(player.face>0?0:Math.PI);
  shots.push({x:player.x,y:player.y-24,vx:Math.cos(a)*520,vy:Math.sin(a)*520});beep(900,.08,'sine',.08);}
 else if(CFG.mode==='race'){/* boost */raceSpeed=Math.min(560,raceSpeed+60);beep(520,.1,'sawtooth',.06);}
 else if(CFG.mode==='fish'){fishAction();}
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
   if(d<46&&en.hurtCd<=0){en.hurtCd=1.6;en.x-=dx/d*70;en.y-=dy/d*70;hurt();}});}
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
   if(o.lane===player.lane&&Math.abs(o.y-(H-150))<52){hurt();return false;}return o.y<H+80;});
  raceCoins=raceCoins.filter(function(c){c.y+=raceSpeed*dt;
   if(c.lane===player.lane&&Math.abs(c.y-(H-150))<56){addScore(25,player.laneX,H-190);burst(player.laneX,H-150,'#ffd34d',12);beep(990,.1,'triangle',.12);return false;}return c.y<H+60;});
  score=Math.max(score,Math.floor(raceDist));updateHUD();}
 else if(CFG.mode==='serve'){
  orderT+=dt;if(orderT>9&&orders.length<3){orderT=0;newOrder();}
  if(orders.length){orders[0].patience-=dt;
   if(orders[0].patience<=0){orders.shift();curSeq=[];serveCombo=0;hurt();toast('손님이 화나서 갔어!');if(!orders.length)newOrder();}}
  if(score>=level*260){level++;toast('레벨 '+level+'! 주문이 복잡해진다');updateHUD();}}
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
function drawChar(x,y,face,walk,scale,col){var s=scale||1,bob=Math.abs(Math.sin(walk))*4*s;
 ctx.save();ctx.translate(x,y-bob);ctx.scale(face*s,s);
 ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(0,26+bob,22,7,0,0,TAU);ctx.fill();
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
 drawChar(player.x,player.y,player.face,player.walk,1.05,CFG.color);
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
 drawChar(player.laneX||W/2,H-150,1,T*10,1.15,CFG.color);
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
 drawChar(W*0.2,H*0.45-16,1,0,1.1,CFG.color);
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
function render(){ctx.save();if(shake>0)ctx.translate(rand(-shake,shake),rand(-shake,shake));
 if(CFG.mode==='race')drawRace();else if(CFG.mode==='serve')drawServe();
 else if(CFG.mode==='fish')drawFish();else drawCollect();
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
if(CFG.mode==='serve'||CFG.mode==='race')joyEl.style.display='none';
reset();state='title';updateHUD();requestAnimationFrame(frame);
try{parent.postMessage({type:'pb_ready'},'*');}catch(e){}
window.__mini={start:start,info:function(){return{state:state,score:score,level:level,hp:hp,mode:CFG.mode};}};
})();
