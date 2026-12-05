'use strict';
const $=s=>document.querySelector(s),cv=$('#gl'),vf=$('#vf');
const gl=cv.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
const video=Object.assign(document.createElement('video'),{playsInline:true,muted:true,autoplay:true});

/* ---------- ルック ---------- */
const BASE={exp:0,con:1,sat:1,temp:0,tint:0,vig:0,grain:0,glow:0,fade:0,ca:0,bw:0,split:0,sh:[0,0,0],hi:[0,0,0]};
const NUM=['exp','con','sat','temp','tint','vig','grain','glow','fade','ca','bw','split'];
const LOOKS=[
 {n:'Natural',g:'PHOTO'},
 {n:'Clean',con:1.06,sat:1.08,exp:.03},
 {n:'Portra 400',exp:.1,con:1.05,sat:.95,temp:.05,fade:.04,grain:.05,glow:.2,split:.3,sh:[0,.03,.04],hi:[.07,.035,0]},
 {n:'Ektar 100',con:1.15,sat:1.35,temp:.03,exp:-.03,grain:.02,vig:.12},
 {n:'Kodak Gold',temp:.14,sat:1.1,fade:.05,con:1.05,grain:.06,split:.25,sh:[.03,.01,0],hi:[.1,.06,0],glow:.1,vig:.2},
 {n:'Fuji 400H',exp:.12,con:.95,sat:.9,temp:-.04,tint:.03,fade:.06,grain:.04,split:.3,sh:[0,.04,.05],hi:[.04,.06,.03]},
 {n:'Velvia 50',con:1.3,sat:1.5,exp:-.05,vig:.15,temp:.02},
 {n:'Kodachrome',con:1.22,sat:1.2,temp:.08,fade:.02,grain:.05,split:.25,sh:[.04,0,0],hi:[.08,.03,0],vig:.25},
 {n:'CineStill 800T',temp:-.08,con:1.1,glow:.9,sat:1.05,split:.35,sh:[0,.07,.1],hi:[.12,.03,0],grain:.07,fade:.03},
 {n:'Matte Portrait',fade:.12,con:.95,sat:.85,exp:.08,temp:.03,grain:.03,split:.2,hi:[.05,.03,.02]},
 {n:'Airy Bright',exp:.3,con:.88,sat:.9,fade:.05,temp:.02,glow:.2},
 {n:'Tri-X 400',bw:1,con:1.35,grain:.16,vig:.3,fade:.02,exp:.05},
 {n:'Leica Mono',bw:1,con:1.5,grain:.05,vig:.35,exp:-.05},
 {n:'Street Grit',sat:.6,con:1.4,grain:.1,vig:.4,exp:-.05},
 {n:'Teal & Orange',g:'CINEMA',con:1.15,sat:1.12,temp:.04,split:.4,sh:[0,.1,.13],hi:[.14,.07,0],vig:.25,grain:.03},
 {n:'Noir',bw:1,con:1.4,vig:.55,grain:.12,fade:.02,glow:.15},
 {n:'Bleach Bypass',sat:.5,con:1.45,exp:.05,grain:.06,vig:.3},
 {n:'Neon Noir',con:1.2,sat:1.1,temp:-.05,split:.5,sh:[0,.06,.14],hi:[.16,.07,0],glow:.6,vig:.5,ca:.003,grain:.04},
 {n:'Cyberpunk',con:1.2,sat:1.35,split:.5,sh:[.14,0,.22],hi:[0,.16,.16],glow:.5,ca:.005,vig:.3},
 {n:'70s Film',temp:.12,fade:.1,sat:.85,grain:.1,vig:.4,glow:.2,split:.4,sh:[.05,.02,0],hi:[.1,.06,-.02]},
 {n:'Pastel Symmetry',exp:.15,con:.9,sat:.85,temp:.04,fade:.06,split:.3,sh:[.04,0,.05],hi:[.09,.03,.04]},
 {n:'Moonlight',exp:-.1,con:1.1,sat:.8,temp:-.14,split:.4,sh:[0,.04,.13],hi:[0,.05,.1],vig:.4,grain:.05},
 {n:'Golden Hour',exp:.1,con:1.08,sat:1.15,temp:.16,glow:.35,split:.3,sh:[.04,0,0],hi:[.12,.05,0],vig:.2},
 {n:'Silent Film',bw:.9,con:1.2,fade:.08,grain:.18,vig:.6,temp:.1,glow:.3,sh:[.02,.01,0],hi:[.08,.05,0],split:.5},
];
let look=2,str=1,ev=0;
const M={exp:0,con:0,sat:0,temp:0,vig:0,grain:0,glow:0,fade:0};
function eff(){const L={...BASE,...LOOKS[look]},o={};
 for(const k of NUM)o[k]=BASE[k]+(L[k]-BASE[k])*str+(M[k]||0);
 o.exp+=ev;o.sh=L.sh.map(x=>x*str);o.hi=L.hi.map(x=>x*str);return o}

/* ---------- WebGL ---------- */
const VS='attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0,1);}';
const FS=`precision highp float;varying vec2 v;uniform sampler2D t,m;uniform vec2 uS,res;
uniform float mir,time,exp,con,sat,temp,tint,vig,grain,glow,fade,ca,bw,split,bok,zb;uniform vec3 sh,hi;
vec3 S(vec2 u){return texture2D(t,u).rgb;}
float K(vec2 u){return texture2D(m,u).r;}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 vec2 u=v;if(mir>.5)u.x=1.-u.x;u=(u-.5)*uS+.5;vec2 d=v-.5;
 vec3 c=vec3(S(u+d*ca).r,S(u).g,S(u-d*ca).b);
 if(bok>0.){
  float mk=(K(u)+K(u+vec2(.012,0.))+K(u-vec2(.012,0.))+K(u+vec2(0.,.012))+K(u-vec2(0.,.012)))/5.;
  mk=smoothstep(.2,.8,mk);vec3 acc=vec3(0.);float ws=0.;
  for(int i=0;i<28;i++){float fi=float(i);float r=sqrt((fi+.5)/28.)*bok;float a=fi*2.39996;
   vec2 o=vec2(cos(a)*res.y/res.x,sin(a))*r*uS;vec3 s=S(u+o);
   float w=(1.-K(u+o)*.9)*(1.+pow(dot(s,vec3(.333)),4.)*3.);acc+=s*w;ws+=w;}
  c=mix(acc/max(ws,.001),c,mk);}
 if(glow>0.){vec3 b=vec3(0);for(int i=0;i<12;i++){float a=float(i)*.5236;vec2 o=vec2(cos(a),sin(a))*(i<6?.008:.02);b+=max(S(u+o)-.62,0.);}
  c+=b/12.*glow*3.*vec3(1.,.6,.45);}
 c*=pow(2.,exp);c*=vec3(1.+temp,1.+tint,1.-temp);c=(c-.5)*con+.5;
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);
 c+=mix(sh,hi,smoothstep(.1,.9,l))*split*2.;
 c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),bw);
 c=c*(1.-fade)+fade*.07;
 float r=length(d*vec2(res.x/res.y,1.));c*=1.-vig*smoothstep(.25,.95,r*1.15);
 c+=(h(v*res+time)-.5)*grain*(1.-abs(l-.5)*1.2);
 c=clamp(c,0.,1.);
 if(zb>.5&&max(c.r,max(c.g,c.b))>.97){float st=floor(res.y/60.);if(mod(floor((gl_FragCoord.x+gl_FragCoord.y)/st),2.)<1.)c=mix(c,vec3(1.,.15,.1),.7);}
 gl_FragColor=vec4(c,1.);}`;
function sh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s}
const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
const loc=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
function mkTex(unit){const x=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,x);
 [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]].forEach(([a,b])=>gl.texParameteri(gl.TEXTURE_2D,a,b));return x}
const tex=mkTex(0),mtex=mkTex(1);
gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
const U=n=>gl.getUniformLocation(pr,n);gl.uniform1i(U('t'),0);gl.uniform1i(U('m'),1);

/* ピント対象マスク: タップした物体を検出(失敗時は円形フォールバック) */
let seg=null,segTried=false,lastSeg=0,fp={x:.5,y:.5},usx=1,usy=1;
function upMask(f){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mtex);f()}
function imgPt(){let x=fp.x;if(facing==='user')x=1-x;return{x:(x-.5)*usx+.5,y:1-(((1-fp.y)-.5)*usy+.5)}}
function fallbackMask(){const p=imgPt(),c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),cx=p.x*64,cy=p.y*64;
 const g=x.createRadialGradient(cx,cy,6,cx,cy,20);g.addColorStop(0,'#fff');g.addColorStop(.6,'#fff');g.addColorStop(1,'#000');
 x.fillStyle='#000';x.fillRect(0,0,64,64);x.fillStyle=g;x.fillRect(0,0,64,64);
 upMask(()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c))}
async function loadSeg(){
 if(segTried)return;segTried=true;toast('物体検出を読み込み中…',6000);
 try{const B='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const V=await import(B+'/vision_bundle.mjs');const fs=await V.FilesetResolver.forVisionTasks(B+'/wasm');
  seg=await V.InteractiveSegmenter.createFromOptions(fs,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite',delegate:'GPU'},outputCategoryMask:true,outputConfidenceMasks:false});
  toast('準備完了。ピントを合わせたい物をタップ',2500);
 }catch(e){seg=null;toast('物体検出を読み込めず、円形フォーカス方式で動作します',3500)}}
function runSeg(t){
 if(!seg||t-lastSeg<150)return;lastSeg=t;const p=imgPt();
 try{seg.segment(video,{keypoint:{x:p.x,y:p.y}},r=>{const m=r.categoryMask,a=m.getAsUint8Array(),w=m.width,hh=m.height;
  const k=Math.min(w-1,Math.max(0,Math.round(p.x*w)))+Math.min(hh-1,Math.max(0,Math.round(p.y*hh)))*w;
  const inv=!a[k],o=new Uint8Array(w*hh);for(let i=0;i<o.length;i++)o[i]=(a[i]?1:0)^(inv?1:0)?255:0;
  upMask(()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,w,hh,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,o));m.close()})}catch(e){}}

/* ---------- 状態 ---------- */
const ASPECTS=[['3:4',3/4],['4:3',4/3],['9:16',9/16],['16:9',16/9],['1:1',1],['A4縦',1/Math.SQRT2],['A4横',Math.SQRT2],['2.39:1 シネマ',2.39]];
let ai=0,zoom=1,facing='environment',stream=null,mode='photo',timer=0,gridI=0,rec=null,chunks=[],recT=0,lastURL='',bokI=0,histOn=true,zebraOn=false,lvOn=false,fn=0,cw=0,ch=0,zk=1;
const ZOOMS=[1,1.5,2,3],TIMERS=[0,3,10],GRIDS=['off','thirds','golden','center'],BOK=[0,.012,.022,.035],BOKL=['OFF','弱','中','強'];

function draw(t,zb){
 const E=eff();gl.viewport(0,0,cv.width,cv.height);
 usx=(cw/zk)/video.videoWidth/zoom;usy=(ch/zk)/video.videoHeight/zoom;gl.uniform2f(U('uS'),usx,usy);gl.uniform2f(U('res'),cv.width,cv.height);
 gl.uniform1f(U('mir'),facing==='user'?1:0);gl.uniform1f(U('time'),(t%1000)/1000);
 for(const k of NUM)gl.uniform1f(U(k),E[k]);
 gl.uniform3fv(U('sh'),E.sh);gl.uniform3fv(U('hi'),E.hi);gl.uniform1f(U('bok'),BOK[bokI]);gl.uniform1f(U('zb'),zb?1:0);
 gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
const gridEl=$('#grid');let gk='';
function fitGrid(){const r=cv.getBoundingClientRect(),v=vf.getBoundingClientRect(),k=[r.left-v.left,r.top-v.top,r.width,r.height].map(Math.round).join();
 if(k===gk)return;gk=k;const q=k.split(',');gridEl.style.cssText=`inset:auto;left:${q[0]}px;top:${q[1]}px;width:${q[2]}px;height:${q[3]}px`}
function frame(t){
 requestAnimationFrame(frame);if(video.readyState<2)return;
 const vw=video.videoWidth,vh=video.videoHeight,a=ASPECTS[ai][1];
 cw=vw;ch=vh;if(vw/vh>a)cw=vh*a;else ch=vw/a;
 zk=Math.min(1,2560/Math.max(cw,ch));const W=Math.round(cw*zk),H=Math.round(ch*zk);
 if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,video);
 if(bokI)runSeg(t);
 if(histOn&&fn++%6===0){draw(t,false);hist()}
 draw(t,zebraOn&&!rec);fitGrid()}

/* ---------- ヒストグラム ---------- */
const hc=$('#hist'),hx=hc.getContext('2d'),sm=document.createElement('canvas');sm.width=sm.height=64;
const sx=sm.getContext('2d',{willReadFrequently:true});
function hist(){
 sx.drawImage(cv,0,0,64,64);const d=sx.getImageData(0,0,64,64).data,B=[0,1,2,3].map(()=>new Float32Array(64));
 for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];B[0][(.2126*r+.7152*g+.0722*b)>>2]++;B[1][r>>2]++;B[2][g>>2]++;B[3][b>>2]++}
 let mx=1;for(let i=2;i<62;i++)mx=Math.max(mx,B[0][i],B[1][i],B[2][i],B[3][i]);
 hx.clearRect(0,0,120,56);
 ['rgba(255,255,255,.4)','#ff5a50','#5ee06a','#5b9bff'].forEach((col,k)=>{hx.beginPath();hx.moveTo(4,52);
  for(let i=0;i<64;i++)hx.lineTo(4+i*1.8125,52-Math.min(1,B[k][i]/mx)*46);
  if(k===0){hx.lineTo(120,52);hx.fillStyle=col;hx.fill()}else{hx.strokeStyle=col;hx.lineWidth=1;hx.stroke()}});
 if(B[0][63]/4096>.01){hx.fillStyle='#ff453a';hx.fillRect(110,3,7,7)}
 if(B[0][0]/4096>.01){hx.fillStyle='#4a8cff';hx.fillRect(3,3,7,7)}}

/* ---------- 水平器 ---------- */
const lv=$('#lv'),bub=$('#bub');
window.addEventListener('deviceorientation',e=>{
 if(!lvOn||e.beta==null)return;const b=e.beta,g=e.gamma,flat=Math.abs(b)<28;
 const land=Math.abs(g)>62&&!flat;
 lv.style.display=flat||land?'none':'block';bub.style.display=flat?'block':'none';
 if(flat){bub.style.setProperty('--x',Math.max(-26,Math.min(26,g*2))+'px');bub.style.setProperty('--y',Math.max(-26,Math.min(26,b*2))+'px');bub.classList.toggle('ok',Math.abs(g)<1.5&&Math.abs(b)<1.5)}
 else{lv.style.setProperty('--r',-g+'deg');lv.classList.toggle('ok',Math.abs(g)<1.2)}});

/* ---------- カメラ ---------- */
async function start(){
 if(stream)stream.getTracks().forEach(t=>t.stop());
 const base={video:{facingMode:facing,width:{ideal:2560},height:{ideal:1440},frameRate:{ideal:30}}};
 try{stream=await navigator.mediaDevices.getUserMedia({...base,audio:true})}
 catch(e){try{stream=await navigator.mediaDevices.getUserMedia(base)}
 catch(e2){$('#msg').classList.add('on');$('#msg').innerHTML='カメラにアクセスできません。<br>https:// または localhost で開き、カメラを許可してください。';return}}
 video.srcObject=stream;await video.play().catch(()=>{});}
let toastT;function toast(s,ms=1800){const e=$('#toast');e.textContent=s;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),ms)}

/* ---------- UI ---------- */
LOOKS.forEach((l,i)=>{if(l.g){const e=document.createElement('em');e.textContent=l.g;$('#looks').append(e)}
 const b=document.createElement('button');b.textContent=l.n;b.onclick=()=>setLook(i);$('#looks').append(b)});
function setLook(i){
 look=i;for(const k in M)M[k]=0;syncSliders();
 document.querySelectorAll('#looks button').forEach((b,j)=>b.classList.toggle('on',j===i));
 document.querySelectorAll('#looks button')[i].scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});
 const n=$('#lookName');n.textContent=LOOKS[i].n;n.style.opacity=1;clearTimeout(n._t);n._t=setTimeout(()=>n.style.opacity=0,1400)}
$('#str').oninput=e=>{str=e.target.value/100;$('#strV').textContent=e.target.value};

function tg(label,init,f){const b=document.createElement('button');let on=init;const up=()=>{b.textContent=label+' '+(on?'ON':'OFF');b.classList.toggle('on',on)};
 b.onclick=async()=>{on=await f(!on);up()};up();$('#tgs').append(b)}
const needPerm=typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function';
lvOn=!needPerm&&typeof DeviceOrientationEvent!=='undefined';
tg('ヒストグラム',true,v=>(histOn=v,hc.style.display=v?'block':'none',v));
tg('ハイライト警告',false,v=>(zebraOn=v,v));
tg('水平器',lvOn,async v=>{if(v&&needPerm){try{if(await DeviceOrientationEvent.requestPermission()!=='granted')return false}catch(e){return false}}
 lvOn=v;if(!v){lv.style.display=bub.style.display='none'}return v});
const SL=[['exp','露出',-1.5,1.5,.05],['con','コントラスト',-.5,.8,.01],['sat','彩度',-1,1,.01],['temp','色温度',-.3,.3,.01],['vig','ビネット',-.5,.5,.01],['grain','グレイン',-.2,.4,.01],['glow','ハレーション',-.5,1,.01],['fade','黒の持ち上げ',-.1,.3,.005]];
SL.forEach(([k,n,mn,mx,st])=>{const l=document.createElement('label');l.innerHTML=`<b>${n}<span>0.00</span></b><input type=range min=${mn} max=${mx} step=${st} value=0>`;
 const r=l.querySelector('input');r.dataset.k=k;r.oninput=()=>{M[k]=+r.value;l.querySelector('span').textContent=(+r.value>0?'+':'')+(+r.value).toFixed(2)};$('#panel').append(l)});
const rs=document.createElement('button');rs.textContent='調整をリセット';rs.className='tg';rs.style.cssText='grid-column:1/-1;color:var(--acc);padding:4px';
rs.onclick=()=>{for(const k in M)M[k]=0;ev=0;syncSliders()};$('#panel').append(rs);
function syncSliders(){document.querySelectorAll('#panel input').forEach(r=>{r.value=M[r.dataset.k];r.previousElementSibling.lastChild.textContent='0.00'})}

$('#bAdj').onclick=()=>$('#panel').hidden=!$('#panel').hidden;
$('#bFlip').onclick=()=>{facing=facing==='user'?'environment':'user';start()};
$('#bAspect').onclick=e=>{ai=(ai+1)%ASPECTS.length;e.currentTarget.lastElementChild.textContent=ASPECTS[ai][0].split(' ')[0]};
$('#bZoom').onclick=e=>{zoom=ZOOMS[(ZOOMS.indexOf(zoom)+1)%ZOOMS.length];e.currentTarget.lastElementChild.textContent=zoom+'×'};
$('#bTimer').onclick=e=>{timer=TIMERS[(TIMERS.indexOf(timer)+1)%TIMERS.length];e.currentTarget.lastElementChild.textContent=timer?timer+'s':'OFF'};
$('#bGrid').onclick=e=>{gridI=(gridI+1)%GRIDS.length;$('#grid').className=GRIDS[gridI]==='off'?'':GRIDS[gridI];e.currentTarget.lastElementChild.textContent=GRIDS[gridI].toUpperCase()};
$('#bBok').onclick=e=>{bokI=(bokI+1)%BOK.length;e.currentTarget.lastElementChild.textContent=BOKL[bokI];if(bokI){loadSeg();fp={x:.5,y:.5};if(!seg)fallbackMask();showFP(vf.clientWidth/2,vf.clientHeight/2,true);toast('ピントを合わせたい物をタップ',2200)}};
document.querySelectorAll('#modes button').forEach(b=>b.onclick=()=>{if(rec)return;mode=b.dataset.m;document.body.classList.toggle('video',mode==='video');document.querySelectorAll('#modes button').forEach(x=>x.classList.toggle('on',x===b))});

const fpEl=$('#fp');let fpT;
function showFP(x,y,local){const r=vf.getBoundingClientRect();fpEl.style.left=(local?x:x-r.left)+'px';fpEl.style.top=(local?y:y-r.top)+'px';fpEl.classList.add('on');clearTimeout(fpT);fpT=setTimeout(()=>fpEl.classList.remove('on'),1600)}
/* タップ=露出点/ピント、縦ドラッグ=露出補正、横スワイプ=ルック切替 */
const ae=$('#ae');let pd=null,aeT;
function showAE(x,y){const r=vf.getBoundingClientRect();ae.style.left=x-r.left+'px';ae.style.top=y-r.top+'px';ae.textContent='☀ '+(ev>=0?'+':'')+ev.toFixed(1)+' EV';ae.classList.add('on');clearTimeout(aeT);aeT=setTimeout(()=>ae.classList.remove('on'),2200)}
vf.onpointerdown=e=>{pd={x:e.clientX,y:e.clientY,ev0:ev,dir:null};vf.setPointerCapture(e.pointerId)};
vf.onpointermove=e=>{if(!pd)return;const dx=e.clientX-pd.x,dy=e.clientY-pd.y;
 if(!pd.dir&&Math.max(Math.abs(dx),Math.abs(dy))>12)pd.dir=Math.abs(dy)>Math.abs(dx)?'v':'h';
 if(pd.dir==='v'){ev=Math.max(-2,Math.min(2,pd.ev0-dy/80));showAE(pd.x,pd.y)}};
vf.onpointerup=e=>{if(!pd)return;const dx=e.clientX-pd.x;
 if(!pd.dir){const r=cv.getBoundingClientRect();if(bokI){fp={x:Math.max(0,Math.min(1,(pd.x-r.left)/r.width)),y:Math.max(0,Math.min(1,(pd.y-r.top)/r.height))};if(!seg)fallbackMask();showFP(pd.x,pd.y)}else showAE(pd.x,pd.y);let px=(pd.x-r.left)/r.width;if(facing==='user')px=1-px;
  try{stream.getVideoTracks()[0].applyConstraints({advanced:[{pointsOfInterest:[{x:px,y:(pd.y-r.top)/r.height}]}]}).catch(()=>{})}catch(_){}}
 else if(pd.dir==='h'&&Math.abs(dx)>70)setLook((look+(dx<0?1:-1)+LOOKS.length)%LOOKS.length);
 pd=null};

/* ---------- 撮影 ---------- */
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function countdown(){for(let i=timer;i>0;i--){$('#count').textContent=i;await wait(1000)}$('#count').textContent=''}
function save(blob,ext){
 const url=URL.createObjectURL(blob);lastURL=url;
 const a=Object.assign(document.createElement('a'),{href:url,download:`CineCam_${LOOKS[look].n.replace(/\W+/g,'')}_${Date.now()}.${ext}`});a.click();
 if(ext==='jpg')$('#bThumb').style.backgroundImage=`url(${url})`}
$('#bThumb').onclick=()=>lastURL&&window.open(lastURL);
$('#shutter').onclick=async()=>{
 if(mode==='photo'){await countdown();$('#flash').classList.remove('go');void $('#flash').offsetWidth;$('#flash').classList.add('go');
  draw(performance.now(),false);cv.toBlob(b=>save(b,'jpg'),'image/jpeg',.95);return}
 if(rec){rec.stop();return}
 await countdown();
 const cs=cv.captureStream(30);stream.getAudioTracks().forEach(t=>cs.addTrack(t));
 const mt=['video/mp4;codecs=avc1','video/webm;codecs=vp9,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))||'';
 rec=new MediaRecorder(cs,{mimeType:mt,videoBitsPerSecond:12e6});chunks=[];
 rec.ondataavailable=e=>chunks.push(e.data);
 rec.onstop=()=>{clearInterval(recT);$('#rec').classList.remove('on');document.body.classList.remove('recording');save(new Blob(chunks,{type:rec.mimeType}),rec.mimeType.includes('mp4')?'mp4':'webm');rec=null};
 rec.start(500);document.body.classList.add('recording');$('#rec').classList.add('on');
 const t0=Date.now();recT=setInterval(()=>{const s=Math.floor((Date.now()-t0)/1000);$('#rec b').textContent=String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0')},250)};

fallbackMask();setLook(look);start();requestAnimationFrame(frame);
