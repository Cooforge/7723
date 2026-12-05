'use strict';
const $=s=>document.querySelector(s),D=30000,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const cv=$('#cv'),g=cv.getContext('2d'),wrap=$('#wrap'),msg=$('#msg');
let W=1,H=1,hz=60,cal=false,st=null,tok=0,paused=false,running=false,results=[],idleT=0;

/* ---------- Canvas ---------- */
function fit(){const d=Math.min(devicePixelRatio||1,2);W=cv.clientWidth||1;H=cv.clientHeight||1;cv.width=Math.round(W*d);cv.height=Math.round(H*d);g.setTransform(d,0,0,d,0,0)}
new ResizeObserver(fit).observe(cv);fit();
const bg=c=>{g.fillStyle=c;g.fillRect(0,0,W,H)};
const ease=u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
const rr=(x,y,w,h,r)=>{g.beginPath();r=Math.max(0,r);g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h)};
const E=['🔍','🛸','⌨️','📜','⭕','🚀','🎮','📷','🎵','🌐','💬','⭐'];
function ufo(x,y,s){g.save();g.translate(x,y);g.scale(s,s);g.fillStyle='#7dd3fc';g.beginPath();g.ellipse(0,-14,22,20,0,Math.PI,0);g.fill();g.fillStyle='#cbd5e1';g.beginPath();g.ellipse(0,0,56,18,0,0,7);g.fill();g.fillStyle='#fde047';for(let k=-2;k<=2;k++){g.beginPath();g.arc(k*22,2,4,0,7);g.fill()}g.restore()}

/* ---------- 6 bài kiểm tra ---------- */
const TXT='Xin chào! Đây là bài kiểm tra tốc độ đánh chữ tự động. Thiết bị mạnh sẽ hiển thị từng ký tự mượt mà, không giật lag. ';
const TESTS=[
{i:'🔍',n:'Pixel Screen Test',d:'Kiểm tra điểm ảnh màn hình',
 draw(t){const C=['#ff0000','#00ff00','#0000ff','#ffffff','#000000','#808080'],k=Math.floor(t/2.5)%6;bg(C[k]);g.fillStyle=k==4?'#fff':'#000';const o=(t*90)%4;for(let x=-o;x<W;x+=4)g.fillRect(x,0,1,H);g.fillStyle=[1,3,5].includes(k)?'#000':'#fff';g.font='700 '+Math.max(16,Math.min(30,W/22))+'px system-ui,sans-serif';g.textAlign='center';g.fillText('Tìm điểm chết, điểm sáng, sọc màn hình',W/2,H/2)}},
{i:'🛸',n:'UFO Motion Test FPS',d:'Đo FPS, Hz và độ nhòe chuyển động',
 draw(t){bg('#0b1020');g.fillStyle='rgba(255,255,255,.07)';for(let y=0;y<H;y+=36)g.fillRect(0,y,W,1);const v=Math.max(560,W*.9),p=W+200;ufo((t*v)%p-100,H*.35,Math.min(1.2,H/300));ufo(W-(t*v*.5)%p+100,H*.7,Math.min(.9,H/380));g.fillStyle='#94a3b8';g.font='14px system-ui,sans-serif';g.textAlign='left';g.fillText('Tốc độ '+Math.round(v)+' px/s · '+hz+' Hz',16,H-14)}},
{i:'⌨️',n:'Typing Speed Test',d:'Kiểm tra tốc độ đánh chữ tự động',
 draw(t){bg('#101827');const fs=Math.max(14,Math.min(22,W/40)),lh=fs*1.6;g.font=fs+'px monospace';const cw=g.measureText('M').width,cols=Math.max(8,Math.floor((W-48)/cw)),rows=Math.max(3,Math.floor((H-70)/lh)),n=Math.floor(t*45),s=TXT.repeat(Math.ceil(n/TXT.length)+1).slice(0,n),L=[];for(let i=0;i<s.length;i+=cols)L.push(s.slice(i,i+cols));if(!L.length)L.push('');const v=L.slice(-rows);g.textAlign='left';g.fillStyle='#e2e8f0';v.forEach((l,i)=>g.fillText(l,24,56+i*lh));if(Math.floor(t*2)%2==0){g.fillStyle='#22d3ee';g.fillRect(24+v[v.length-1].length*cw,56+(v.length-1)*lh-fs,2,fs*1.2)}g.fillStyle='#64748b';g.font='13px system-ui,sans-serif';g.fillText('⌨️ 45 ký tự/giây · '+n+' ký tự',24,30)}},
{i:'📜',n:'Scrolling Screen Test',d:'Kiểm tra độ mượt khi cuộn màn hình',
 draw(t){bg('#0f172a');const rh=68,off=t*Math.max(700,H*1.4),f=Math.floor(off/rh);for(let i=f;i<f+H/rh+2;i++){const y=i*rh-off,c='hsl('+(i*37%360)+',80%,55%)';g.fillStyle=i%2?'#1e293b':'#162033';g.fillRect(0,y,W,rh);g.fillStyle=c;g.beginPath();g.arc(40,y+34,22,0,7);g.fill();g.font='22px sans-serif';g.textAlign='center';g.fillStyle='#fff';g.fillText(E[i%12],40,y+42);g.textAlign='left';g.font='600 17px system-ui,sans-serif';g.fillStyle='#f1f5f9';g.fillText('Mục số '+i,80,y+30);g.font='13px system-ui,sans-serif';g.fillStyle='#94a3b8';g.fillText('Cuộn mượt hay giật? Nhìn chữ khi chạy nhanh',80,y+50);g.fillStyle=c;g.fillRect(W-90,y+26,12*((i%5)+1),8)}}},
{i:'⭕',n:'Circle Test FPS',d:'Kiểm tra FPS qua chuyển động hình tròn',
 init(){bg('#070b1a')},
 draw(t){g.fillStyle='rgba(7,11,26,.22)';g.fillRect(0,0,W,H);const cx=W/2,cy=H/2,R=Math.min(W,H)*.36,N=70;for(let i=0;i<N;i++){const a=t*2.4+i*6.2832/N,r=R*(1+.12*Math.sin(t*3+i)),c='hsl('+((i*360/N+t*60)%360)+',90%,60%)';g.shadowColor=c;g.fillStyle=c;g.shadowBlur=10;g.beginPath();g.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r,Math.max(4,R/18),0,7);g.fill()}g.shadowBlur=0;g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(cx,cy,R*.45,t*5,t*5+4);g.stroke()}},
{i:'🚀',n:'Animation Test',d:'Đóng, mở ứng dụng kiểu mở rộng song song',
 draw(t){const cyc=2.6,u=t%cyc,id=Math.floor(t/cyc)%12,p=u<.7?ease(u/.7):u<1.9?1:1-ease((u-1.9)/.7),gr=g.createLinearGradient(0,0,W,H);gr.addColorStop(0,'#312e81');gr.addColorStop(1,'#0f766e');g.fillStyle=gr;g.fillRect(0,0,W,H);
  const cols=W<460?3:4,rows=Math.ceil(12/cols),c=Math.min(W/(cols+1),H/(rows+1),120),s=c*.72,x0=(W-cols*c)/2,y0=(H-rows*c)/2,P=i=>[x0+(i%cols)*c+(c-s)/2,y0+Math.floor(i/cols)*c+(c-s)/2],
  ic=(x,y,w,h,r,col,e,fs)=>{rr(x,y,w,h,r);g.fillStyle=col;g.fill();g.font=fs+'px sans-serif';g.textAlign='center';g.fillStyle='#fff';g.fillText(e,x+w/2,y+h/2+fs*.35)};
  g.globalAlpha=1-.5*p;for(let i=0;i<12;i++)if(i!=id){const q=P(i);ic(q[0],q[1],s,s,s*.25,'hsl('+i*30+',75%,55%)',E[i],s*.5)}g.globalAlpha=1;
  const q=P(id),L=(a,b)=>a+(b-a)*p;ic(L(q[0],0),L(q[1],0),L(s,W),L(s,H),L(s*.25,0),'hsl('+id*30+',75%,50%)',E[id],L(s*.5,Math.min(W,H)*.3));
  if(p>.6){g.globalAlpha=(p-.6)/.4;g.font='700 '+Math.max(16,Math.min(W,H)*.07)+'px system-ui,sans-serif';g.fillStyle='#fff';g.fillText('Ứng dụng '+(id+1),W/2,H*.82);g.globalAlpha=1}}}
];

/* ---------- Giao diện ---------- */
function overlay(ic,t,s){msg.innerHTML='<div class="big">'+ic+'</div><h2>'+t+'</h2><p>'+(s||'')+'</p>';msg.classList.remove('off')}
const hideOv=()=>msg.classList.add('off');
function upd(){const fs=wrap.classList.contains('fs');$('#bPause').disabled=!running;$('#bStop').disabled=!running;$('#bExit').disabled=!fs;$('#bPause').textContent=paused?'▶ Tiếp tục':'⏸ Tạm dừng'}
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
function sync(){wrap.classList.toggle('fs',!!fsEl()||wrap.classList.contains('fake'));upd()}
function wake(){wrap.classList.remove('idle');clearTimeout(idleT);idleT=setTimeout(()=>{if(!paused&&running)wrap.classList.add('idle')},2800)}
async function enter(){if(wrap.classList.contains('fs'))return;try{const f=wrap.requestFullscreen||wrap.webkitRequestFullscreen;if(!f)throw 0;await f.call(wrap)}catch(e){wrap.classList.add('fake')}sync();wake();await sleep(300)}
function leave(){wrap.classList.remove('fake');try{if(fsEl())(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch(e){}sync()}
function toast(t){const e=$('#toast');e.textContent=t;e.hidden=false;setTimeout(()=>e.hidden=true,2200)}
function resetCards(){TESTS.forEach((T,i)=>$('#sc'+i).textContent='Chạm để đo riêng · 30 giây')}

/* ---------- Đo lường ---------- */
function calib(){overlay('📡','Đang hiệu chuẩn tần số quét…','Vui lòng không thao tác trong giây lát');return new Promise(r=>{const a=[];let l=0,n=0;const f=t=>{if(l)a.push(t-l);l=t;if(++n<70)requestAnimationFrame(f);else{a.sort((x,y)=>x-y);const raw=1000/a[a.length>>1];hz=[30,48,50,60,72,75,90,100,120,144,165,180,240,360].reduce((p,c)=>Math.abs(c-raw)<Math.abs(p-raw)?c:p);cal=true;r()}};requestAnimationFrame(f)})}

function fin(me){const avg=me.f*1000/me.t,s=me.secs,mn=s.length?Math.min(...s):avg,mx=s.length?Math.max(...s):avg;let stab=100;
  if(s.length>1){const m=s.reduce((a,b)=>a+b)/s.length,sd=Math.sqrt(s.reduce((a,b)=>a+(b-m)**2,0)/s.length);stab=Math.max(0,100-250*sd/m)}
  const score=Math.round(100*(.5*Math.min(1,avg/hz)+.25*stab/100+.25*Math.min(1,hz/120))),r={T:me.T,t:me.t,f:me.f,avg,min:mn,max:Math.max(mx,mn),ms:me.t/me.f,stab,score};
  results[me.i]=r;$('#sc'+me.i).textContent='✅ '+score+' điểm · '+avg.toFixed(1)+' FPS';return r}

function play(i,all){return new Promise(res=>{const T=TESTS[i],me=st={T,i,res,t:0,f:0,bf:0,bt:0,lf:0,lt:0,secs:[],last:0,raf:0};
  $('#hName').textContent=T.i+' '+T.n;$('#hFps').textContent='-- FPS';bg('#000');T.init&&T.init();
  const loop=ts=>{if(st!==me)return;me.raf=requestAnimationFrame(loop);
    if(paused||!me.last){me.last=ts;return}
    const dt=ts-me.last;me.last=ts;if(dt<=0||dt>1000)return;
    me.t+=dt;me.f++;me.bf++;me.bt+=dt;me.lf++;me.lt+=dt;
    if(me.bt>=1000){me.secs.push(me.bf*1000/me.bt);me.bf=me.bt=0}
    if(me.lt>=500){$('#hFps').textContent=Math.round(me.lf*1000/me.lt)+' FPS';$('#hTime').textContent=Math.max(0,Math.ceil((D-me.t)/1000))+'s';$('#barI').style.transform='scaleX('+Math.min(1,((all?i*D:0)+me.t)/(all?6*D:D))+')';me.lf=me.lt=0}
    T.draw(me.t/1000);
    if(me.t>=D){cancelAnimationFrame(me.raf);const r=fin(me);st=null;res(r)}};
  me.raf=requestAnimationFrame(loop)})}

function stop(){tok++;if(st){cancelAnimationFrame(st.raf);const r=st.res;st=null;r(false)}running=paused=false;wrap.classList.remove('idle');overlay('🛑','Đã dừng','Bấm “Test Auto toàn màn hình” để đo lại.');upd()}
function pause(){if(!running)return;paused=!paused;paused?overlay('⏸','Đã tạm dừng','Bấm “Tiếp tục” để chạy tiếp, thời gian tạm dừng không bị tính.'):hideOv();wake();upd()}

async function auto(){stop();const id=tok;results=[];resetCards();$('#res').hidden=true;$('#barI').style.transform='scaleX(0)';
  await enter();if(id!==tok)return;running=true;upd();await calib();
  for(let i=0;i<6;i++){if(id!==tok)return;if(i>0){overlay(TESTS[i].i,'Chuẩn bị bài '+(i+1)+'/6',TESTS[i].n);await sleep(1200);if(id!==tok)return}hideOv();if(!await play(i,true))return}
  if(id!==tok)return;running=false;paused=false;$('#barI').style.transform='scaleX(1)';leave();show();overlay('🏁','Hoàn tất 6 bài kiểm tra','Kết quả nằm ngay bên dưới.');$('#res').scrollIntoView({behavior:'smooth',block:'start'})}

async function one(i){stop();const id=tok;running=true;upd();$('#barI').style.transform='scaleX(0)';wrap.scrollIntoView({behavior:'smooth',block:'center'});
  if(!cal)await calib();if(id!==tok)return;hideOv();const r=await play(i,false);if(!r||id!==tok)return;running=false;upd();overlay('✅','Xong bài '+(i+1),r.score+' điểm · '+r.avg.toFixed(1)+' FPS');show()}

/* ---------- Kết quả ---------- */
function agg(){const r=results.filter(Boolean),T=r.reduce((a,x)=>a+x.t,0),F=r.reduce((a,x)=>a+x.f,0),m=k=>r.reduce((a,x)=>a+x[k],0)/r.length;
  return{r,n:r.length,t:T,avg:F*1000/T,min:Math.min(...r.map(x=>x.min)),max:Math.max(...r.map(x=>x.max)),ms:T/F,stab:m('stab'),score:Math.round(m('score'))}}
const rate=s=>s>=92?['🏆','Xuất sắc – hiệu năng flagship']:s>=80?['🚀','Rất mạnh']:s>=65?['💪','Mạnh']:s>=50?['👍','Khá']:s>=35?['⚖️','Trung bình']:['🐢','Yếu'];
const mets=a=>[['⏱','Tổng thời gian',(a.t/1000).toFixed(1)+' giây'],['📊','FPS trung bình',a.avg.toFixed(1)],['📉','FPS thấp nhất',a.min.toFixed(1)],['📈','FPS cao nhất',a.max.toFixed(1)],['🎞️','Khung hình TB',a.ms.toFixed(2)+' ms'],['🎯','Độ ổn định FPS',a.stab.toFixed(1)+'%'],['🔄','Tần số quét',hz+' Hz']];
function show(){const a=agg();if(!a.n)return;const rt=rate(a.score),box=$('#res');box.hidden=false;
  box.innerHTML='<h2>📊 Kết quả cuối cùng '+(a.n<6?'<small>('+a.n+'/6 bài)</small>':'')+'</h2>'+
  '<div class="top"><div class="ring" style="--p:'+a.score+'"><b>'+a.score+'</b><small>/100</small></div><div><div class="rate">'+rt[0]+' '+rt[1]+'</div><p class="sub">🖥 '+screen.width+'×'+screen.height+' · ⚙️ '+(navigator.hardwareConcurrency||'?')+' nhân CPU · 🔄 '+hz+' Hz</p></div></div>'+
  '<div class="met">'+mets(a).map(m=>'<div>'+m[0]+' <small>'+m[1]+'</small><b>'+m[2]+'</b></div>').join('')+'</div>'+
  a.r.map(r=>'<div class="row"><span>'+r.T.i+' '+r.T.n+'</span><div class="pb"><i style="width:'+r.score+'%"></i></div><b>'+r.score+'</b></div>').join('')+
  '<div class="act"><button class="btn pri" id="bDl">📥 Tải hình ảnh</button><button class="btn" id="bSh">📤 Chia sẻ</button></div>'+
  '<p class="note">Điểm mỗi bài = 50% FPS so với tần số quét + 25% độ ổn định + 25% mức tần số quét (tối đa tại 120 Hz). Tổng điểm là trung bình các bài.</p>';
  $('#bDl').onclick=down;$('#bSh').onclick=share}

function img(){const a=agg(),c=document.createElement('canvas');c.width=1080;c.height=1520;const x=c.getContext('2d'),rt=rate(a.score),F='system-ui,sans-serif',gr=x.createLinearGradient(0,0,1080,1520);
  gr.addColorStop(0,'#2a1f7a');gr.addColorStop(1,'#080b1c');x.fillStyle=gr;x.fillRect(0,0,1080,1520);
  x.textAlign='center';x.fillStyle='#fff';x.font='700 54px '+F;x.fillText('⚡ Kiểm tra hiệu năng thiết bị',540,110);
  x.lineWidth=26;x.lineCap='round';x.strokeStyle='rgba(255,255,255,.14)';x.beginPath();x.arc(540,340,150,0,7);x.stroke();x.strokeStyle='#22d3ee';x.beginPath();x.arc(540,340,150,-Math.PI/2,-Math.PI/2+a.score/100*6.2832);x.stroke();
  x.fillStyle='#fff';x.font='700 110px '+F;x.fillText(a.score,540,378);x.font='600 44px '+F;x.fillText(rt[0]+' '+rt[1],540,580);
  x.textAlign='left';mets(a).forEach((m,i)=>{const X=70+(i%2)*500,Y=670+Math.floor(i/2)*100;x.fillStyle='#9aa4cf';x.font='26px '+F;x.fillText(m[0]+' '+m[1],X,Y);x.fillStyle='#fff';x.font='700 38px '+F;x.fillText(m[2],X,Y+42)});
  a.r.forEach((r,i)=>{const Y=1100+i*56;x.fillStyle='#e8ecff';x.font='27px '+F;x.textAlign='left';x.fillText(r.T.i+' '+r.T.n,70,Y);x.fillStyle='rgba(255,255,255,.14)';x.fillRect(480,Y-22,420,16);x.fillStyle='#22d3ee';x.fillRect(480,Y-22,420*r.score/100,16);x.textAlign='right';x.font='700 28px '+F;x.fillText(r.score,1010,Y)});
  x.textAlign='center';x.fillStyle='#9aa4cf';x.font='26px '+F;x.fillText(screen.width+'×'+screen.height+' · '+hz+' Hz · '+new Date().toLocaleDateString('vi-VN'),540,1475);return c}
function down(){const l=document.createElement('a');l.href=img().toDataURL('image/png');l.download='ket-qua-thiet-bi.png';l.click();toast('📥 Đã tải hình ảnh')}
async function share(){const a=agg(),txt='⚡ Thiết bị của tôi đạt '+a.score+'/100 ('+rate(a.score)[1]+') · FPS TB '+a.avg.toFixed(1)+' · '+hz+' Hz';
  try{const b=await new Promise(r=>img().toBlob(r,'image/png')),f=new File([b],'ket-qua-thiet-bi.png',{type:'image/png'});
    if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f],title:'Kết quả kiểm tra thiết bị',text:txt});
    else if(navigator.share)await navigator.share({title:'Kết quả kiểm tra thiết bị',text:txt,url:location.href});
    else{await navigator.clipboard.writeText(txt+' '+location.href);toast('📋 Đã sao chép kết quả')}}
  catch(e){if(e&&e.name!=='AbortError')down()}}

/* ---------- Khởi tạo ---------- */
const grid=$('#tests');
TESTS.forEach((T,i)=>{const b=document.createElement('button');b.className='card';b.innerHTML='<span class="ic">'+T.i+'</span><b>'+(i+1)+'. '+T.n+'</b><small>'+T.d+'</small><em id="sc'+i+'"></em>';b.onclick=()=>one(i);grid.append(b)});
resetCards();
$('#bAuto').onclick=auto;$('#bRe').onclick=auto;$('#bStop').onclick=stop;$('#bPause').onclick=pause;$('#bExit').onclick=leave;
['fullscreenchange','webkitfullscreenchange'].forEach(e=>document.addEventListener(e,sync));
['pointermove','pointerdown','keydown'].forEach(e=>wrap.addEventListener(e,wake));
document.addEventListener('keydown',e=>{if(e.key==='Escape')leave()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running&&!paused)pause()});
upd();
