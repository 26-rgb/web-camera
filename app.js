'use strict';
const $=s=>document.querySelector(s), cv=$('#gl');
const gl=cv.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
const video=Object.assign(document.createElement('video'),{playsInline:true,muted:true,autoplay:true});

/* ---------- ルック(映画・写真の定番グレーディング) ---------- */
const BASE={exp:0,con:1,sat:1,temp:0,tint:0,vig:0,grain:0,glow:0,fade:0,ca:0,bw:0,split:0,sh:[0,0,0],hi:[0,0,0]};
const LOOKS=[
 {n:'Natural'},
 {n:'Teal & Orange',con:1.15,sat:1.12,temp:.04,split:.4,sh:[0,.1,.13],hi:[.14,.07,0],vig:.25,grain:.03},
 {n:'Portra 400',exp:.1,con:1.05,sat:.95,temp:.05,fade:.04,grain:.05,glow:.2,split:.3,sh:[0,.03,.04],hi:[.07,.035,0]},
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
const P={...BASE}; let look=0;

/* ---------- WebGL ---------- */
const VS='attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0,1);}';
const FS=`precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 uS,res;uniform float mir,time,exp,con,sat,temp,tint,vig,grain,glow,fade,ca,bw,split;uniform vec3 sh,hi;
vec3 S(vec2 u){return texture2D(t,u).rgb;}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 vec2 u=v; if(mir>.5)u.x=1.-u.x; u=(u-.5)*uS+.5; vec2 d=v-.5;
 vec3 c=vec3(S(u+d*ca).r,S(u).g,S(u-d*ca).b);
 if(glow>0.){vec3 b=vec3(0);for(int i=0;i<12;i++){float a=float(i)*.5236;vec2 o=vec2(cos(a),sin(a))*(i<6?.008:.02);b+=max(S(u+o)-.62,0.);}
  c+=b/12.*glow*3.*vec3(1.,.6,.45);}
 c*=pow(2.,exp);
 c*=vec3(1.+temp,1.+tint,1.-temp);
 c=(c-.5)*con+.5;
 float l=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(l),c,sat);
 c+=mix(sh,hi,smoothstep(.1,.9,l))*split*2.;
 c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),bw);
 c=c*(1.-fade)+fade*.07;
 float r=length(d*vec2(res.x/res.y,1.));
 c*=1.-vig*smoothstep(.25,.95,r*1.15);
 float g=h(v*res+time)-.5; c+=g*grain*(1.-abs(l-.5)*1.2);
 gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;
function sh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s}
const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
const loc=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]].forEach(([a,b])=>gl.texParameteri(gl.TEXTURE_2D,a,b));
gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
const U=n=>gl.getUniformLocation(pr,n);

/* ---------- 状態 ---------- */
const ASPECTS=[['9:16',9/16],['3:4',3/4],['1:1',1],['16:9',16/9],['2.39:1 シネマ',2.39]];
let ai=0,zoom=1,facing='environment',stream=null,mode='photo',timer=0,gridI=0,rec=null,chunks=[],recT=0,lastURL='';
const ZOOMS=[1,1.5,2,3],TIMERS=[0,3,10],GRIDS=['off','thirds','golden','center'];

function frame(t){
 requestAnimationFrame(frame);
 if(video.readyState<2)return;
 const vw=video.videoWidth,vh=video.videoHeight,a=ASPECTS[ai][1];
 let cw=vw,ch=vh; if(vw/vh>a)cw=vh*a; else ch=vw/a;
 const k=Math.min(1,2560/Math.max(cw,ch));cw=Math.round(cw*k);ch=Math.round(ch*k);
 if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch;gl.viewport(0,0,cw,ch)}
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,video);
 const sx=(cw/k)/vw/zoom,sy=(ch/k)/vh/zoom;
 gl.uniform2f(U('uS'),sx,sy);gl.uniform2f(U('res'),cw,ch);
 gl.uniform1f(U('mir'),facing==='user'?1:0);gl.uniform1f(U('time'),(t%1000)/1000);
 for(const k2 of ['exp','con','sat','temp','tint','vig','grain','glow','fade','ca','bw','split'])gl.uniform1f(U(k2),P[k2]);
 gl.uniform3fv(U('sh'),P.sh);gl.uniform3fv(U('hi'),P.hi);
 gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
}

/* ---------- カメラ ---------- */
async function start(){
 if(stream)stream.getTracks().forEach(t=>t.stop());
 const base={video:{facingMode:facing,width:{ideal:2560},height:{ideal:1440},frameRate:{ideal:30}}};
 try{stream=await navigator.mediaDevices.getUserMedia({...base,audio:true})}
 catch(e){try{stream=await navigator.mediaDevices.getUserMedia(base)}
 catch(e2){$('#msg').classList.add('on');$('#msg').innerHTML='カメラにアクセスできません。<br>https:// または localhost で開き、カメラを許可してください。';return}}
 video.srcObject=stream;await video.play().catch(()=>{});
}

/* ---------- UI ---------- */
function setLook(i){
 look=i;Object.assign(P,BASE,LOOKS[i]);
 document.querySelectorAll('#looks button').forEach((b,j)=>b.classList.toggle('on',j===i));
 syncSliders();const n=$('#lookName');n.textContent=LOOKS[i].n;n.style.opacity=1;clearTimeout(n._t);n._t=setTimeout(()=>n.style.opacity=0,1400);
}
LOOKS.forEach((l,i)=>{const b=document.createElement('button');b.textContent=l.n;b.onclick=()=>setLook(i);$('#looks').append(b)});
const SL=[['exp','露出',-1.5,1.5,.05],['con','コントラスト',.5,1.8,.01],['sat','彩度',0,2,.01],['temp','色温度',-.3,.3,.01],['vig','ビネット',0,1,.01],['grain','フィルムグレイン',0,.4,.01],['glow','ハレーション',0,1,.01],['fade','黒の持ち上げ',0,.3,.005]];
SL.forEach(([k,n,mn,mx,st])=>{const l=document.createElement('label');l.innerHTML=`<b>${n}<span></span></b><input type=range min=${mn} max=${mx} step=${st}>`;
 const r=l.querySelector('input');r.dataset.k=k;r.oninput=()=>{P[k]=+r.value;l.querySelector('span').textContent=(+r.value).toFixed(2)};$('#panel').append(l)});
function syncSliders(){document.querySelectorAll('#panel input').forEach(r=>{r.value=P[r.dataset.k];r.previousElementSibling.lastChild.textContent=(+r.value).toFixed(2)})}
$('#bAdj').onclick=()=>$('#panel').hidden=!$('#panel').hidden;
$('#bFlip').onclick=()=>{facing=facing==='user'?'environment':'user';start()};
$('#bAspect').onclick=e=>{ai=(ai+1)%ASPECTS.length;e.currentTarget.lastElementChild.textContent=ASPECTS[ai][0].split(' ')[0]};
$('#bZoom').onclick=e=>{zoom=ZOOMS[(ZOOMS.indexOf(zoom)+1)%ZOOMS.length];e.currentTarget.lastElementChild.textContent=zoom+'×'};
$('#bTimer').onclick=e=>{timer=TIMERS[(TIMERS.indexOf(timer)+1)%TIMERS.length];e.currentTarget.lastElementChild.textContent=timer?timer+'s':'OFF'};
$('#bGrid').onclick=e=>{gridI=(gridI+1)%GRIDS.length;$('#grid').className=GRIDS[gridI]==='off'?'':GRIDS[gridI];e.currentTarget.lastElementChild.textContent=GRIDS[gridI].toUpperCase()};
document.querySelectorAll('#modes button').forEach(b=>b.onclick=()=>{if(rec)return;mode=b.dataset.m;document.body.classList.toggle('video',mode==='video');document.querySelectorAll('#modes button').forEach(x=>x.classList.toggle('on',x===b))});
let sx0=0;$('#vf').addEventListener('touchstart',e=>sx0=e.touches[0].clientX,{passive:true});
$('#vf').addEventListener('touchend',e=>{const d=e.changedTouches[0].clientX-sx0;if(Math.abs(d)>70)setLook((look+(d<0?1:-1)+LOOKS.length)%LOOKS.length)});

/* ---------- 撮影 ---------- */
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function countdown(){for(let i=timer;i>0;i--){$('#count').textContent=i;await wait(1000)}$('#count').textContent=''}
function save(blob,ext){
 const url=URL.createObjectURL(blob);lastURL=url;
 const a=Object.assign(document.createElement('a'),{href:url,download:`CineCam_${LOOKS[look].n.replace(/\W+/g,'')}_${Date.now()}.${ext}`});a.click();
 if(ext==='jpg')$('#bThumb').style.backgroundImage=`url(${url})`;
}
$('#bThumb').onclick=()=>lastURL&&window.open(lastURL);
$('#shutter').onclick=async()=>{
 if(mode==='photo'){await countdown();$('#flash').classList.remove('go');void $('#flash').offsetWidth;$('#flash').classList.add('go');
  cv.toBlob(b=>save(b,'jpg'),'image/jpeg',.95);return}
 if(rec){rec.stop();return}
 await countdown();
 const cs=cv.captureStream(30);stream.getAudioTracks().forEach(t=>cs.addTrack(t));
 const mt=['video/mp4;codecs=avc1','video/webm;codecs=vp9,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))||'';
 rec=new MediaRecorder(cs,{mimeType:mt,videoBitsPerSecond:12e6});chunks=[];
 rec.ondataavailable=e=>chunks.push(e.data);
 rec.onstop=()=>{clearInterval(recT);$('#rec').classList.remove('on');document.body.classList.remove('recording');save(new Blob(chunks,{type:rec.mimeType}),rec.mimeType.includes('mp4')?'mp4':'webm');rec=null};
 rec.start(500);document.body.classList.add('recording');$('#rec').classList.add('on');
 const t0=Date.now();recT=setInterval(()=>{const s=Math.floor((Date.now()-t0)/1000);$('#rec b').textContent=String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0')},250);
};

setLook(1);start();requestAnimationFrame(frame);
