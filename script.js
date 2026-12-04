'use strict';
const $=s=>document.querySelector(s),cl=(v,a=0,b=100)=>Math.max(a,Math.min(b,v)),avg=a=>a.reduce((p,c)=>p+c,0)/a.length,rnd=(a,b)=>a+Math.random()*(b-a),esc=s=>String(s).replace(/[&<>]/g,c=>'&#'+c.charCodeAt(0)+';');
const T=30,N=6,cv=$('#cv'),x=cv.getContext('2d'),stage=$('#stage');
let W=0,H=0,D=1,st={},S={i:-1,t:0,run:0,pause:0,dts:[],res:[],last:0,auto:0,cs:null,cl:'',hud:0,raf:0,sum:null};
function fit(){D=Math.min(devicePixelRatio||1,3);W=stage.clientWidth;H=stage.clientHeight;cv.width=W*D;cv.height=H*D;x.setTransform(D,0,0,D,0,0)}
new ResizeObserver(fit).observe(stage);
function label(s,y=H/2){x.font='600 '+cl(W/28,13,22)+'px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';const w=Math.min(W-10,x.measureText(s).width+32);x.fillStyle='rgba(0,0,0,.6)';x.beginPath();x.roundRect(W/2-w/2,y-20,w,40,20);x.fill();x.fillStyle='#fff';x.fillText(s,W/2,y,W-30)}
function ufo(cx,cy,s,h,t){x.fillStyle=`hsla(${h},90%,70%,.12)`;x.beginPath();x.moveTo(cx-s*.25,cy+s*.2);x.lineTo(cx+s*.25,cy+s*.2);x.lineTo(cx+s*.8,cy+s*2);x.lineTo(cx-s*.8,cy+s*2);x.fill();
x.fillStyle=`hsla(${h},80%,80%,.9)`;x.beginPath();x.ellipse(cx,cy-s*.1,s*.3,s*.28,0,Math.PI,0);x.fill();
x.fillStyle=`hsl(${h},20%,70%)`;x.beginPath();x.ellipse(cx,cy,s,s*.28,0,0,7);x.fill();
for(let i=-2;i<=2;i++){x.fillStyle=(Math.floor(t*6)+i)%2?'#ffe14d':'#ff5a5a';x.beginPath();x.arc(cx+i*s*.3,cy+s*.04,s*.06,0,7);x.fill()}}
const C=['#ff0000','#00ff00','#0000ff','#ffffff','#000000'],CN=['Đỏ','Xanh lá','Xanh dương','Trắng','Đen','Ô caro 1px','Dải màu'];
const fm=a=>`FPS ${a.fps.toFixed(1)} · ${a.ms.toFixed(1)} ms/khung`,res=()=>`${screen.width}×${screen.height}px`;
const TS=[
{ic:'🔲',n:'Pixel Screen Test',ml:'📐 Độ phân giải CSS',lv:()=>res(),info:()=>`Độ phân giải CSS ${res()} · Vùng hiển thị ${W}×${H}px · DPR ${devicePixelRatio}`,
 ini(){const p=document.createElement('canvas');p.width=p.height=2;const g=p.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,1,1);g.fillRect(1,1,1,1);st.p=x.createPattern(p,'repeat')},
 draw(t){const k=Math.floor(t/2)%7;
  if(k<5){x.fillStyle=C[k];x.fillRect(0,0,W,H)}
  else if(k==5){x.fillStyle='#000';x.fillRect(0,0,W,H);x.save();x.scale(1/D,1/D);x.fillStyle=st.p;x.fillRect(0,0,W*D,H*D);x.restore()}
  else{const g=x.createLinearGradient(0,0,W,0);for(let i=0;i<=6;i++)g.addColorStop(i/6,`hsl(${i*60},100%,50%)`);x.fillStyle=g;x.fillRect(0,0,W,H);const v=x.createLinearGradient(0,0,0,H);v.addColorStop(0,'rgba(255,255,255,.9)');v.addColorStop(.5,'rgba(255,255,255,0)');v.addColorStop(1,'rgba(0,0,0,.9)');x.fillStyle=v;x.fillRect(0,0,W,H)}
  label(`${CN[k]} · ${res()} · DPR ${devicePixelRatio}`)}},
{ic:'⭕',n:'Circle Test',ml:'🌊 Độ mượt',lv:a=>a.smooth.toFixed(0)+'%',info:a=>`${fm(a)} · Độ mượt ${a.smooth.toFixed(0)}%`,
 ini(){st.c=Array.from({length:90},()=>({x:rnd(0,W),y:rnd(0,H),vx:rnd(-260,260),vy:rnd(-260,260),r:rnd(12,40),h:rnd(0,360)}))},
 draw(t,dt){x.fillStyle='#0a0f24';x.fillRect(0,0,W,H);const s=dt/1000;
  for(const c of st.c){c.x+=c.vx*s;c.y+=c.vy*s;if(c.x<c.r||c.x>W-c.r)c.vx*=-1;if(c.y<c.r||c.y>H-c.r)c.vy*=-1;c.x=cl(c.x,c.r,Math.max(c.r,W-c.r));c.y=cl(c.y,c.r,Math.max(c.r,H-c.r));
   const h=c.h+t*40,g=x.createRadialGradient(c.x,c.y,0,c.x,c.y,c.r);g.addColorStop(0,`hsla(${h},95%,65%,.95)`);g.addColorStop(1,`hsla(${h},95%,50%,.15)`);x.fillStyle=g;x.beginPath();x.arc(c.x,c.y,c.r,0,7);x.fill()}}},
{ic:'💨',n:'Motion Blur Test',ml:'🎯 Ổn định chuyển động',lv:a=>a.smooth.toFixed(0)+'%',info:a=>`${fm(a)} · Ổn định chuyển động ${a.smooth.toFixed(0)}%`,
 draw(t){x.fillStyle='rgba(8,12,30,.22)';x.fillRect(0,0,W,H);
  for(let i=0;i<4;i++){const v=500+i*350,z=cl(H/9,28,70),px=(t*v)%(W+z)-z,py=H*(i+.7)/4.6;x.fillStyle=`hsl(${i*80+t*30},90%,60%)`;x.beginPath();x.roundRect(px,py-z/2,z,z,z/4);x.fill();x.fillStyle='rgba(255,255,255,.5)';x.font='12px system-ui';x.textAlign='left';x.fillText(v+' px/s',8,py-z/2-6)}}},
{ic:'📜',n:'Scrolling Screen Test',ml:'🐌 Khung bị trễ',lv:a=>a.late,info:a=>`${fm(a)} · Khung bị trễ ${a.late}`,
 draw(t){const rh=cl(H/10,36,60),off=t*480,r0=Math.floor(off/rh);x.fillStyle='#0b1226';x.fillRect(0,0,W,H);x.font=`600 ${rh*.42}px system-ui,sans-serif`;x.textAlign='left';x.textBaseline='middle';
  for(let i=0;i<=H/rh+1;i++){const n=r0+i,y=i*rh-(off%rh);x.fillStyle=n%2?'#16203d':'#1b2a52';x.fillRect(0,y,W,rh);x.fillStyle=`hsl(${n*23%360},85%,65%)`;x.fillRect(0,y,10,rh);x.fillStyle='#e8eeff';x.fillText(`Dòng ${n+1} · Cuộn mượt hay giật?`,24,y+rh/2,W-40)}}},
{ic:'🛸',n:'UFO Motion Test',ml:'🎯 Ổn định chuyển động',lv:a=>a.smooth.toFixed(0)+'%',info:a=>`${fm(a)} · Ổn định chuyển động ${a.smooth.toFixed(0)}%`,
 ini(){st.s=Array.from({length:70},()=>({x:rnd(0,W),y:rnd(0,H),z:rnd(.3,1)}))},
 draw(t,dt){x.fillStyle='rgba(5,6,22,.3)';x.fillRect(0,0,W,H);
  for(const s of st.s){s.x-=s.z*120*dt/1000;if(s.x<0)s.x=W;x.fillStyle=`rgba(255,255,255,${s.z})`;x.fillRect(s.x,s.y%H,s.z*2.2,s.z*2.2)}
  for(let i=0;i<3;i++){const u=t*(.9+i*.35)+i*2;ufo(W/2+Math.sin(u)*W*.38,H*(.3+i*.2)+Math.cos(u*1.7)*H*.08,cl(Math.min(W,H)/7,24,70),i*110+160,t)}}},
{ic:'🔤',n:'Text Clarity Test',ml:'👁️ Độ rõ chữ',lv:()=>S.cl||'Chưa đánh giá',info:()=>`Độ phân giải hiển thị CSS ${res()} · Độ rõ theo đánh giá: ${S.cl||'chưa đánh giá (ước tính theo DPR)'}`,
 draw(t){const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#0e1530');g.addColorStop(1,'#1d1448');x.fillStyle=g;x.fillRect(0,0,W,H);x.textAlign='left';x.textBaseline='top';let y=14;
  for(const s of [9,11,13,16,20,26,34]){x.font=`${s}px system-ui,sans-serif`;x.fillStyle='#fff';x.fillText(`${s}px — Thiết bị mạnh hay yếu? Aa Bb Gg 0123456789 ĂÂÊÔƠƯ`,16,y,W-32);y+=s*1.45}
  x.fillStyle='#7dd3fc';for(let i=0;i<8;i++)x.fillRect(16,y+8+i*4,W-32,1);
  x.strokeStyle='#7dd3fc';x.lineWidth=3;x.beginPath();x.arc(W-30,30,14,t*4,t*4+4.2);x.stroke()}}];
$('#steps').innerHTML=TS.map((t,i)=>`<li id="s${i}"><b>${t.ic}</b><span>${i+1}. ${t.n}</span></li>`).join('');
function an(d){const n=d.length,m=d.reduce((a,b)=>a+b,0)/n,sd=Math.sqrt(d.reduce((a,b)=>a+(b-m)**2,0)/n),md=[...d].sort((a,b)=>a-b)[n>>1];
 let acc=0,c=0,b=[];for(const v of d){acc+=v;c++;if(acc>=1000){b.push(c*1000/acc);acc=0;c=0}}
 if(!b.length)b=[1000/m];const bm=avg(b),bs=Math.sqrt(avg(b.map(v=>(v-bm)**2)));
 return{n,fps:1000/m,ms:m,min:Math.min(...b),max:Math.max(...b),smooth:cl(100-sd/m*100),stab:cl(100-bs/bm*200),late:d.filter(v=>v>1.5*md).length}}
function score(i,a){let s=.7*cl((Math.min(a.fps,60)-10)/50*100)+.2*a.smooth+.1*cl(100-a.late/a.n*500);
 if(i==0)s=.85*s+.15*cl(screen.width*screen.height*devicePixelRatio**2/2073600*100);
 if(i==5)s=.6*(S.cs??cl(55+devicePixelRatio*15))+.4*s;return Math.round(cl(s))}
const rk=s=>s>=90?['🚀','Xuất sắc – Thiết bị rất mạnh','#34d399']:s>=75?['💪','Mạnh – Chạy mượt','#60a5fa']:s>=55?['👍','Khá – Đủ dùng tốt','#fbbf24']:s>=35?['😐','Trung bình','#fb923c']:['🐢','Yếu – Nên nâng cấp','#f87171'];
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement,fsOk=()=>document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
function enter(){const e=document.documentElement;if(!fsOk())return toast('Trình duyệt này không hỗ trợ toàn màn hình');try{Promise.resolve((e.requestFullscreen||e.webkitRequestFullscreen).call(e)).catch(()=>toast('Không thể bật toàn màn hình'))}catch(_){}}
function leave(){if(fsEl())try{(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch(_){}}
function toast(m){const t=$('#toast');t.textContent=m;t.hidden=0;clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=1,2600)}
function fsUi(){$('#bExit').disabled=!fsEl();$('#bFs').classList.toggle('on',!!(fsEl()||S.auto))}
['fullscreenchange','webkitfullscreenchange'].forEach(e=>document.addEventListener(e,()=>{fsUi();setTimeout(fit,60)}));
function ov(ic,t,s,b){$('#ovI').textContent=ic;$('#ovT').textContent=t;$('#ovS').textContent=s;$('#ovB').hidden=!b;$('#ov').hidden=0}
function steps(){TS.forEach((_,j)=>$('#s'+j).className=S.res.some(r=>r.i==j)?'ok':j==S.i&&S.run?'act':'')}
function ui(){document.body.classList.toggle('testing',!!S.run&&!S.pause);$('#bStart').disabled=!!S.run;$('#bPause').disabled=!S.run;$('#bStop').disabled=!S.run;$('#bPause').textContent=S.pause?'▶️ Tiếp tục':'⏸️ Tạm dừng';fsUi()}
function start(){cancelAnimationFrame(S.raf);if(S.auto&&!fsEl())enter();S.res=[];S.run=1;S.pause=0;S.sum=null;S.cs=null;S.cl='';$('#res').hidden=1;$('#stageBox').hidden=0;$('#ov').hidden=1;fit();ui();begin(0)}
function begin(i){S.i=i;S.t=0;S.dts=[];S.last=0;S.hud=0;st={};fit();x.fillStyle='#000';x.fillRect(0,0,W,H);TS[i].ini&&TS[i].ini();
 $('#rate').hidden=i!=5;document.querySelectorAll('#rate button').forEach(b=>b.classList.remove('on'));
 $('#hN').textContent=TS[i].ic+' '+TS[i].n;$('#hVl').textContent=TS[i].ml;steps();S.raf=requestAnimationFrame(loop)}
function loop(now){if(!S.run||S.pause)return;S.raf=requestAnimationFrame(loop);
 if(!S.last){S.last=now;return}
 const dt=now-S.last;S.last=now;S.t+=dt;S.dts.push(dt);TS[S.i].draw(S.t/1000,dt);
 if(now-S.hud>250&&S.dts.length>2){S.hud=now;const a=an(S.dts.slice(-90)),v=S.i==3?an(S.dts):a;
  $('#hL').textContent=Math.max(0,Math.ceil(T-S.t/1000))+' s';$('#hF').textContent=a.fps.toFixed(0);$('#hM').textContent=a.ms.toFixed(1);$('#hV').textContent=TS[S.i].lv(v);
  $('#pT').style.width=cl(S.t/(T*10))+'%';$('#pA').style.width=cl((S.i*T*1000+S.t)/(N*T*10))+'%'}
 if(S.t>=T*1000)endTest()}
function endTest(){cancelAnimationFrame(S.raf);const i=S.i,a=an(S.dts);S.res.push({i,a,sc:score(i,a),info:TS[i].info(a)});i<N-1?begin(i+1):finish()}
function finish(){S.run=0;S.i=N;ui();results(0)}
function pause(){if(!S.run)return;S.pause=!S.pause;ui();if(S.pause){cancelAnimationFrame(S.raf);ov('⏸️','Đã tạm dừng','Thời gian đo được giữ nguyên. Nhấn Tiếp tục để chạy tiếp.',0)}else{$('#ov').hidden=1;S.last=0;S.raf=requestAnimationFrame(loop)}}
function stop(){cancelAnimationFrame(S.raf);S.run=0;S.pause=0;ui();steps();$('#rate').hidden=1;if(S.res.length)results(1);else ov('⏹️','Đã dừng tất cả','Nhấn Bắt đầu để kiểm tra lại từ đầu.',1)}
function info(){const n=navigator,u=n.userAgent,b=/Edg\//.test(u)?'Edge':/OPR\//.test(u)?'Opera':/Firefox\//.test(u)?'Firefox':/Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':'Khác',v=(u.match(/(Edg|OPR|Firefox|Chrome|Version)\/([\d.]+)/)||[])[2]||'';
 let gpu='Không rõ';try{const g=document.createElement('canvas').getContext('webgl'),e=g.getExtension('WEBGL_debug_renderer_info');gpu=g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)}catch(e){}
 return[['🌐','Trình duyệt',`${b} ${v.split('.')[0]}`],['💻','Hệ điều hành',n.userAgentData?.platform||n.platform||'?'],['🧠','CPU (luồng)',n.hardwareConcurrency||'?'],['💾','RAM',n.deviceMemory?'≥ '+n.deviceMemory+' GB':'Không rõ'],['🎮','GPU',gpu],['🖥️','Màn hình',`${screen.width}×${screen.height}`],['📐','Vùng hiển thị',`${innerWidth}×${innerHeight}`],['🔍','DPR',devicePixelRatio],['🎨','Độ sâu màu',screen.colorDepth+' bit'],['👆','Cảm ứng',n.maxTouchPoints?n.maxTouchPoints+' điểm':'Không'],['🌍','Ngôn ngữ',n.language]]}
function results(part){const R=S.res,A=R.map(r=>r.a),s=S.sum={total:Math.round(avg(R.map(r=>r.sc))),fps:avg(A.map(a=>a.fps)),min:Math.min(...A.map(a=>a.min)),max:Math.max(...A.map(a=>a.max)),ms:avg(A.map(a=>a.ms)),stab:avg(A.map(a=>a.stab)),sec:R.length*T},k=rk(s.total);
 $('#stageBox').hidden=1;$('#res').hidden=0;
 $('#res').innerHTML=`<div class="card hero" style="--c:${k[2]}"><div class="gw"><svg viewBox="0 0 120 120"><circle class="g0" cx="60" cy="60" r="52"/><circle class="g1" id="g1" cx="60" cy="60" r="52"/></svg><div class="gc"><b id="gN">0</b><small>/ 100 điểm</small></div></div><div><h2>🏆 Kết quả cuối cùng</h2><div class="rank">${k[0]} ${k[1]}</div><p>${R.length} bài × ${T} giây = ${s.sec} giây${part?'':' (tổng 3 phút)'}</p>${part?`<p class="warn">⚠️ Đã dừng sớm: chỉ có ${R.length}/${N} bài</p>`:''}</div></div>
<div class="grid">${[['📊','FPS trung bình',s.fps.toFixed(1)],['📉','FPS thấp nhất',s.min.toFixed(1)],['📈','FPS cao nhất',s.max.toFixed(1)],['⏱️','Khung hình trung bình',s.ms.toFixed(1)+' ms'],['🎯','Ổn định FPS',s.stab.toFixed(0)+'%'],['🕒','Tổng thời gian',s.sec+' giây']].map(([i,l,v])=>`<div class="card st"><span>${i}</span><small>${l}</small><b>${v}</b></div>`).join('')}</div>
<h3>📋 Điểm từng bài</h3><div class="list">${R.map(r=>`<div class="card row"><div><b>${TS[r.i].ic} ${r.i+1}. ${TS[r.i].n}</b><small>${esc(r.info)}</small><i class="pb"><u style="width:${r.sc}%"></u></i></div><strong>${r.sc}</strong></div>`).join('')}</div>
<h3>🧩 Thông tin trình duyệt và môi trường hiển thị</h3><div class="grid info">${info().map(([i,l,v])=>`<div class="card st"><span>${i}</span><small>${l}</small><b>${esc(v)}</b></div>`).join('')}</div>
<div class="acts"><button id="bDl" class="pri">📥 Tải hình ảnh</button><button id="bSh">📤 Chia sẻ</button><button id="bRe">🔄 Kiểm tra lại</button></div>`;
 requestAnimationFrame(()=>requestAnimationFrame(()=>$('#g1').style.strokeDashoffset=326.7*(1-s.total/100)));
 const t0=performance.now();(function f(n){const p=cl((n-t0)/1300,0,1),e=$('#gN');if(e)e.textContent=Math.round(s.total*p);if(p<1)requestAnimationFrame(f)})(t0);scrollTo({top:0,behavior:'smooth'})}
function shareText(){const s=S.sum,k=rk(s.total);return`⚡ Điểm thiết bị: ${s.total}/100 – ${k[0]} ${k[1]}\n📊 FPS TB ${s.fps.toFixed(1)} · Thấp nhất ${s.min.toFixed(1)} · Cao nhất ${s.max.toFixed(1)}\n🎯 Ổn định FPS ${s.stab.toFixed(0)}% · ${s.ms.toFixed(1)} ms/khung`}
function card(){const c=document.createElement('canvas'),g=c.getContext('2d'),s=S.sum,r=rk(s.total),f='system-ui,"Segoe UI",sans-serif';c.width=1080;c.height=1560;
 const bg=g.createLinearGradient(0,0,1080,1560);bg.addColorStop(0,'#0a0f24');bg.addColorStop(1,'#31155e');g.fillStyle=bg;g.fillRect(0,0,1080,1560);
 g.textAlign='center';g.fillStyle='#fff';g.font='700 56px '+f;g.fillText('⚡ Kiểm Tra Thiết Bị',540,110);
 g.fillStyle=r[2];g.font='800 220px '+f;g.fillText(s.total,540,360);g.fillStyle='#cbd5e1';g.font='600 36px '+f;g.fillText('/ 100 điểm',540,415);
 g.fillStyle='#fff';g.font='700 48px '+f;g.fillText(r[0]+' '+r[1],540,505);g.font='500 32px '+f;g.fillStyle='#e2e8f0';
 g.fillText(`FPS TB ${s.fps.toFixed(1)} · Thấp nhất ${s.min.toFixed(1)} · Cao nhất ${s.max.toFixed(1)}`,540,568);g.fillText(`Khung hình TB ${s.ms.toFixed(1)} ms · Ổn định FPS ${s.stab.toFixed(0)}%`,540,618);
 S.res.forEach((q,i)=>{const y=670+i*125;g.fillStyle='rgba(255,255,255,.08)';g.beginPath();g.roundRect(60,y,960,105,24);g.fill();g.textAlign='left';g.fillStyle='#fff';g.font='600 32px '+f;g.fillText(TS[q.i].ic+' '+TS[q.i].n,90,y+45);
  g.fillStyle='rgba(255,255,255,.15)';g.fillRect(90,y+66,700,14);g.fillStyle=rk(q.sc)[2];g.fillRect(90,y+66,7*q.sc,14);g.textAlign='right';g.font='800 52px '+f;g.fillText(q.sc,990,y+68)});
 g.textAlign='center';g.fillStyle='#94a3b8';g.font='26px '+f;g.fillText(`${info()[0][2]} · ${screen.width}×${screen.height} · DPR ${devicePixelRatio} · ${new Date().toLocaleDateString('vi-VN')}`,540,1500);return c}
function dl(){card().toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='ket-qua-kiem-tra-thiet-bi.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);toast('📥 Đã tải hình ảnh')})}
function sh(){card().toBlob(async b=>{const f=new File([b],'ket-qua.png',{type:'image/png'}),d={title:'Kiểm tra thiết bị',text:shareText()};
 try{if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({...d,files:[f]});else if(navigator.share)await navigator.share(d);else{await navigator.clipboard.writeText(d.text);toast('📋 Đã sao chép kết quả')}}catch(e){if(e.name!=='AbortError')toast('Không thể chia sẻ, hãy dùng nút Tải hình ảnh')}})}
$('#res').onclick=e=>{const b=e.target.closest('button');if(b)({bDl:dl,bSh:sh,bRe:start})[b.id]?.()};
$('#rate').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.cs=+b.dataset.v;S.cl=b.dataset.l;document.querySelectorAll('#rate button').forEach(q=>q.classList.toggle('on',q==b));toast('Đã ghi nhận: '+S.cl)};
$('#bStart').onclick=$('#ovB').onclick=start;$('#bPause').onclick=pause;$('#bStop').onclick=stop;$('#bReset').onclick=start;
$('#bFs').onclick=()=>{S.auto=1;enter();fsUi();toast('🖥️ Đã bật tự động toàn màn hình')};
$('#bExit').onclick=()=>{S.auto=0;leave();fsUi()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.run&&!S.pause)pause()});
fsUi();
