// Kopfbild der Übersicht „Planetare Emergenz“ (deutsch und englisch).
// Ein Planet mit einem Netz aus Knoten, umkreist von einem Schwarm ohne Zentrum.
// Wo der Schwarm vorbeizieht, leuchtet das Netz auf. Er folgt auch dem Mauszeiger.
(function(){
'use strict';
var cv=document.getElementById('planet'),ctx=cv.getContext('2d'),kopf=cv.parentNode;
var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var W=0,H=0,cx=0,cy=0,R=0,sc=1,DPR=1;
var TILT=0.40,TAU=Math.PI*2;
var HELL=[222,138,96],CREME=[232,224,208];   // Rost (aufgehellt) und Creme, die Farben der Seite

/* ---------- Oberflächennetz (Fibonacci-Kugel) ---------- */
var N=1100,K=3;
var nodes=new Float32Array(N*3);
var ga=Math.PI*(3-Math.sqrt(5));
for(var i=0;i<N;i++){
  var y=1-2*(i+0.5)/N,r=Math.sqrt(1-y*y),th=ga*i;
  nodes[3*i]=Math.cos(th)*r;nodes[3*i+1]=y;nodes[3*i+2]=Math.sin(th)*r;
}
var edges=[],seen={};
for(var a=0;a<N;a++){
  var bi=[],bd=[];
  for(var b=0;b<N;b++){
    if(a===b)continue;
    var d=nodes[3*a]*nodes[3*b]+nodes[3*a+1]*nodes[3*b+1]+nodes[3*a+2]*nodes[3*b+2];
    if(bi.length<K||d>bd[bd.length-1]){
      var p=bi.length;
      while(p>0&&bd[p-1]<d)p--;
      bi.splice(p,0,b);bd.splice(p,0,d);
      if(bi.length>K){bi.pop();bd.pop();}
    }
  }
  for(var q=0;q<bi.length;q++){
    var lo=Math.min(a,bi[q]),hi=Math.max(a,bi[q]),key=lo*N+hi;
    if(!seen[key]){seen[key]=1;edges.push(lo,hi);}
  }
}
var E=edges.length/2;
var vx=new Float32Array(N),vy=new Float32Array(N),vz=new Float32Array(N),glow=new Float32Array(N);

/* Gradnetz (Breiten- und Längenkreise) */
var grat=[];
(function(){
  var lat,lon,s,line;
  for(lat=-60;lat<=60;lat+=30){
    line=[];
    for(s=0;s<=64;s++){var lo=s/64*TAU,la=lat*Math.PI/180;line.push([Math.cos(la)*Math.cos(lo),Math.sin(la),Math.cos(la)*Math.sin(lo)]);}
    grat.push(line);
  }
  for(lon=0;lon<360;lon+=30){
    line=[];
    for(s=0;s<=48;s++){var la2=-Math.PI/2+s/48*Math.PI,lo2=lon*Math.PI/180;line.push([Math.cos(la2)*Math.cos(lo2),Math.sin(la2),Math.cos(la2)*Math.sin(lo2)]);}
    grat.push(line);
  }
})();

/* ---------- Schwarm ---------- */
var B=620;
var P=new Float32Array(B*3),V=new Float32Array(B*3);
for(var k=0;k<B;k++){
  var u=Math.random()*2-1,t=Math.random()*TAU,rr=Math.sqrt(1-u*u),rad=1.1+Math.random()*0.3;
  P[3*k]=rr*Math.cos(t)*rad;P[3*k+1]=u*rad;P[3*k+2]=rr*Math.sin(t)*rad;
  V[3*k]=(Math.random()-0.5)*0.5;V[3*k+1]=(Math.random()-0.5)*0.5;V[3*k+2]=(Math.random()-0.5)*0.5;
}

/* Dichte-Raster: wo der Schwarm ist, leuchtet das Netz */
var NX=48,NY=24,cnt=new Float32Array(NX*NY),dens=new Float32Array(NX*NY);
function bin(x,y,z){
  var len=Math.sqrt(x*x+y*y+z*z)||1;
  var lat=Math.asin(Math.max(-1,Math.min(1,y/len))),lon=Math.atan2(z,x);
  var bx=Math.floor((lon+Math.PI)/TAU*NX)%NX,by=Math.floor((lat+Math.PI/2)/Math.PI*NY);
  if(by>=NY)by=NY-1;if(by<0)by=0;
  return [bx,by];
}
function smoothDens(bx,by){
  var l=(bx+NX-1)%NX,r2=(bx+1)%NX;
  return dens[by*NX+bx]*0.5+0.25*(dens[by*NX+l]+dens[by*NX+r2]);
}

/* ---------- Zeit, Zeiger ---------- */
var time=0,spin=0.6,lastMove=-1e9,ptx=0,pty=0,ptz=0;
function pointer(e){
  var rc=cv.getBoundingClientRect();
  var x=(e.clientX-rc.left-cx)/(R*1.22),y=-(e.clientY-rc.top-cy)/(R*1.22);
  var d2=x*x+y*y;
  if(d2>1)return;   // nur über dem Planeten, sonst sammelt sich der Schwarm am Rand
  ptx=x*1.22;pty=y*1.22;ptz=Math.sqrt(1-d2)*1.22;
  lastMove=performance.now();
}
kopf.addEventListener('pointermove',pointer);
kopf.addEventListener('pointerdown',pointer);

function norm3(x,y,z,m){var l=Math.sqrt(x*x+y*y+z*z)||1;return [x/l*m,y/l*m,z/l*m];}

function step(dt){
  time+=dt;spin+=dt*0.10;
  var A1=norm3(Math.sin(time*0.31),Math.cos(time*0.23)*0.8,Math.sin(time*0.17+1),1.22);
  var A2=norm3(Math.cos(time*0.19+2),Math.sin(time*0.27),Math.cos(time*0.21),1.22);
  var usePt=(performance.now()-lastMove)<2500;
  var axx=0.3*Math.sin(time*0.07),axz=0.3*Math.cos(time*0.05);
  var i,j,k2;
  for(i=0;i<B;i++){
    var px=P[3*i],py=P[3*i+1],pz=P[3*i+2],qx=V[3*i],qy=V[3*i+1],qz=V[3*i+2];
    var fx=0,fy=0,fz=0;
    var mx=0,my=0,mz=0,wx=0,wy=0,wz=0,n=0;
    for(k2=0;k2<16;k2++){
      j=(Math.random()*B)|0;
      if(j===i)continue;
      var dx=P[3*j]-px,dy=P[3*j+1]-py,dz=P[3*j+2]-pz,d2=dx*dx+dy*dy+dz*dz;
      if(d2<0.09){
        n++;mx+=P[3*j];my+=P[3*j+1];mz+=P[3*j+2];
        wx+=V[3*j];wy+=V[3*j+1];wz+=V[3*j+2];
        if(d2<0.06){var ab=0.6*(1-d2/0.06)/(Math.sqrt(d2)+0.02);fx-=dx*ab;fy-=dy*ab;fz-=dz*ab;}
      }
    }
    if(n){
      fx+=(mx/n-px)*0.1+(wx/n-qx)*0.8;
      fy+=(my/n-py)*0.1+(wy/n-qy)*0.8;
      fz+=(mz/n-pz)*0.1+(wz/n-qz)*0.8;
    }
    var r=Math.sqrt(px*px+py*py+pz*pz)||1,e=(r-1.22)*-3.0;
    fx+=px/r*e;fy+=py/r*e;fz+=pz/r*e;
    /* Strömung um eine langsam wandernde Achse */
    fx+=(pz-axz*py)*0.5;
    fy+=(axz*px-axx*pz)*0.5;
    fz+=(axx*py-1*px)*0.5;
    var ax1=A1[0]-px,ay1=A1[1]-py,az1=A1[2]-pz,dd1=Math.sqrt(ax1*ax1+ay1*ay1+az1*az1);
    fx+=ax1/(dd1+0.3)*0.12;fy+=ay1/(dd1+0.3)*0.12;fz+=az1/(dd1+0.3)*0.12;
    var ax2=A2[0]-px,ay2=A2[1]-py,az2=A2[2]-pz,dd2=Math.sqrt(ax2*ax2+ay2*ay2+az2*az2);
    fx+=ax2/(dd2+0.3)*0.08;fy+=ay2/(dd2+0.3)*0.08;fz+=az2/(dd2+0.3)*0.08;
    if(usePt){
      var bx=ptx-px,by=pty-py,bz=ptz-pz,db=Math.sqrt(bx*bx+by*by+bz*bz);
      fx+=bx/(db+0.3)*0.5;fy+=by/(db+0.3)*0.5;fz+=bz/(db+0.3)*0.5;
    }
    /* etwas Eigensinn, sonst zerfällt der Schwarm nach einer Minute in Klumpen */
    fx+=(Math.random()-0.5)*3.5;fy+=(Math.random()-0.5)*3.5;fz+=(Math.random()-0.5)*3.5;
    fx+=Math.sin(py*3+time*0.6)*0.15;fy+=Math.sin(pz*3+time*0.5)*0.15;fz+=Math.sin(px*3+time*0.7)*0.15;
    qx+=fx*dt;qy+=fy*dt;qz+=fz*dt;
    var sp=Math.sqrt(qx*qx+qy*qy+qz*qz);
    if(sp>0.75){var s1=0.75/sp;qx*=s1;qy*=s1;qz*=s1;}
    else if(sp<0.3&&sp>1e-6){var s2=0.3/sp;qx*=s2;qy*=s2;qz*=s2;}
    P[3*i]=px+qx*dt;P[3*i+1]=py+qy*dt;P[3*i+2]=pz+qz*dt;
    V[3*i]=qx;V[3*i+1]=qy;V[3*i+2]=qz;
  }
  /* Dichte */
  cnt.fill(0);
  for(i=0;i<B;i++){var bb=bin(P[3*i],P[3*i+1],P[3*i+2]);cnt[bb[1]*NX+bb[0]]++;}
  var f=Math.min(1,dt*4);
  for(i=0;i<NX*NY;i++)dens[i]+=(cnt[i]-dens[i])*f;
}

function resize(){
  var rc=cv.getBoundingClientRect();
  DPR=Math.min(window.devicePixelRatio||1,1.5);
  W=rc.width;H=rc.height;
  cv.width=Math.max(1,Math.round(W*DPR));cv.height=Math.max(1,Math.round(H*DPR));
  ctx.setTransform(DPR,0,0,DPR,0,0);
  if(W<760){cx=W*0.5;cy=H*0.68;R=Math.min(H*0.235,W*0.36);}   // schmal: Planet unter dem Titel
  else{cx=W*0.69;cy=H*0.53;R=Math.min(H*0.37,W*0.23);}
  sc=Math.max(0.6,Math.min(1.6,R/130));
}

function rgb(g){
  return 'rgb('+Math.round(CREME[0]+(HELL[0]-CREME[0])*g)+','+Math.round(CREME[1]+(HELL[1]-CREME[1])*g)+','+Math.round(CREME[2]+(HELL[2]-CREME[2])*g)+')';
}

/* Striche nach Tiefe in fünf Gruppen, je Gruppe ein Zeichenaufruf */
var TIEFEN=5;
function drawBoids(front){
  ctx.globalCompositeOperation='lighter';
  ctx.lineCap='butt';
  var wege=[],g,i;
  for(g=0;g<TIEFEN;g++)wege.push(new Path2D());
  for(i=0;i<B;i++){
    var px=P[3*i],py=P[3*i+1],pz=P[3*i+2];
    if(front!==(pz>=0))continue;
    if(!front&&px*px+py*py<1)continue;
    g=Math.max(0,Math.min(TIEFEN-1,Math.floor((pz+1.6)/3.2*TIEFEN)));
    var sx=cx+px*R,sy=cy-py*R;
    wege[g].moveTo(sx,sy);wege[g].lineTo(sx-V[3*i]*R*0.10,sy+V[3*i+1]*R*0.10);
  }
  for(g=0;g<TIEFEN;g++){
    var depth=(g+0.5)/TIEFEN;
    ctx.strokeStyle='rgba(206,118,76,'+(0.18+0.34*depth).toFixed(2)+')';
    ctx.lineWidth=(0.7+0.9*depth)*sc;
    ctx.stroke(wege[g]);
  }
}

var buckets=[[],[],[],[],[],[]];
function draw(){
  var i,j;
  ctx.globalCompositeOperation='source-over';
  ctx.clearRect(0,0,W,H);
  var bgG=ctx.createRadialGradient(cx,cy,R*0.6,cx,cy,R*2.6);
  bgG.addColorStop(0,'rgba(176,96,58,0.10)');bgG.addColorStop(1,'rgba(176,96,58,0)');
  ctx.fillStyle=bgG;ctx.fillRect(0,0,W,H);

  /* Knoten in Sicht-Koordinaten */
  var ca=Math.cos(spin),sa=Math.sin(spin),ct=Math.cos(TILT),st=Math.sin(TILT);
  for(i=0;i<N;i++){
    var x=nodes[3*i],y=nodes[3*i+1],z=nodes[3*i+2];
    var x1=x*ca+z*sa,z1=-x*sa+z*ca;
    vx[i]=x1;vy[i]=y*ct-z1*st;vz[i]=y*st+z1*ct;
    var bb=bin(vx[i],vy[i],vz[i]);
    var g=(smoothDens(bb[0],bb[1])-0.9)/2.2;
    glow[i]=g<0?0:(g>1?1:g);
  }

  drawBoids(false);

  /* Planetenkörper */
  ctx.globalCompositeOperation='source-over';
  var atm=ctx.createRadialGradient(cx,cy,R*0.96,cx,cy,R*1.2);
  atm.addColorStop(0,'rgba(214,190,160,0.20)');atm.addColorStop(1,'rgba(214,190,160,0)');
  ctx.fillStyle=atm;ctx.beginPath();ctx.arc(cx,cy,R*1.2,0,TAU);ctx.fill();
  var body=ctx.createRadialGradient(cx-R*0.38,cy-R*0.38,R*0.1,cx,cy,R);
  body.addColorStop(0,'#2b241e');body.addColorStop(0.55,'#14100d');body.addColorStop(1,'#040302');
  ctx.fillStyle=body;ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.fill();
  ctx.strokeStyle='rgba(232,214,186,0.22)';ctx.lineWidth=1*sc;
  ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.stroke();

  /* Gradnetz */
  ctx.globalCompositeOperation='lighter';
  ctx.strokeStyle='rgba(232,224,208,0.11)';ctx.lineWidth=0.7*sc;
  ctx.beginPath();
  for(i=0;i<grat.length;i++){
    var ln=grat[i],prevOk=false;
    for(j=0;j<ln.length;j++){
      var gx=ln[j][0],gy=ln[j][1],gz=ln[j][2];
      var g1=gx*ca+gz*sa,gz1=-gx*sa+gz*ca;
      var gy2=gy*ct-gz1*st,gz2=gy*st+gz1*ct;
      if(gz2>0){
        var sx=cx+g1*R,sy=cy-gy2*R;
        if(prevOk)ctx.lineTo(sx,sy);else ctx.moveTo(sx,sy);
        prevOk=true;
      }else prevOk=false;
    }
  }
  ctx.stroke();

  /* Kanten: Grundton, dann rostrote Highlights nach Dichte */
  var bl;
  for(bl=0;bl<6;bl++)buckets[bl].length=0;
  ctx.strokeStyle='rgba(232,224,208,0.16)';ctx.lineWidth=0.6*sc;
  ctx.beginPath();
  for(i=0;i<E;i++){
    var ea=edges[2*i],eb=edges[2*i+1];
    if(vz[ea]<0.03||vz[eb]<0.03)continue;
    ctx.moveTo(cx+vx[ea]*R,cy-vy[ea]*R);ctx.lineTo(cx+vx[eb]*R,cy-vy[eb]*R);
    var ge=(glow[ea]+glow[eb])*0.5;
    if(ge>=0.12){var bk=Math.min(5,Math.floor(ge*6));buckets[bk].push(i);}
  }
  ctx.stroke();
  for(bl=0;bl<6;bl++){
    var list=buckets[bl];if(!list.length)continue;
    ctx.strokeStyle='rgba(206,118,76,'+(0.18+bl*0.13).toFixed(2)+')';
    ctx.lineWidth=(0.7+bl*0.15)*sc;
    ctx.beginPath();
    for(j=0;j<list.length;j++){
      var ei=list[j],xa=edges[2*ei],xb=edges[2*ei+1];
      ctx.moveTo(cx+vx[xa]*R,cy-vy[xa]*R);ctx.lineTo(cx+vx[xb]*R,cy-vy[xb]*R);
    }
    ctx.stroke();
  }

  /* Knoten */
  for(i=0;i<N;i++){
    if(vz[i]<0.03)continue;
    var gl=glow[i],fa=Math.pow(vz[i],0.6);
    ctx.fillStyle=rgb(gl);
    ctx.globalAlpha=Math.min(1,(0.22+0.78*gl)*fa);
    var nr=(0.7+1.5*gl)*sc,nx=cx+vx[i]*R,ny=cy-vy[i]*R;
    if(gl<0.25)ctx.fillRect(nx-nr*0.88,ny-nr*0.88,nr*1.76,nr*1.76);   // kleine Knoten: Quadrat statt Kreis, spart Zeit
    else{ctx.beginPath();ctx.arc(nx,ny,nr,0,TAU);ctx.fill();}
  }
  ctx.globalAlpha=1;

  drawBoids(true);
  ctx.globalCompositeOperation='source-over';
}

/* Läuft nur, solange der Kopf zu sehen ist, mit etwa 30 Bildern pro Sekunde */
var last=0,sichtbar=true;
if(window.IntersectionObserver)new IntersectionObserver(function(e){sichtbar=e[e.length-1].isIntersecting;}).observe(kopf);
/* Nach einer Minute ohne Bewegung läuft die Animation in etwa vier Sekunden aus und
   steht dann ganz. Maus, Finger, Scrollen, Taste oder Rückkehr zum Tab wecken sie. */
var RUHE=60000,aktiv=performance.now(),tempo=1,laeuft=false;
function start(){if(laeuft||reduce)return;laeuft=true;last=performance.now();requestAnimationFrame(frame);}
function wecken(){if(document.hidden)return;aktiv=performance.now();start();}
['pointermove','pointerdown','scroll','keydown'].forEach(function(n){window.addEventListener(n,wecken,{passive:true});});
document.addEventListener('visibilitychange',wecken);
function frame(ts){
  var ruhig=performance.now()-aktiv>RUHE;
  if(ruhig&&tempo<=0){laeuft=false;return;}
  requestAnimationFrame(frame);
  if(document.hidden||!sichtbar){if(ruhig)tempo=0;return;}
  if(ts-last<30)return;
  var dt=Math.min(0.04,(ts-last)/1000);last=ts;
  tempo=ruhig?Math.max(0,tempo-dt/4):Math.min(1,tempo+dt/0.6);
  step(dt*tempo);draw();
}

resize();
if(window.ResizeObserver){new ResizeObserver(function(){resize();if(reduce||!laeuft)draw();}).observe(cv);}
else window.addEventListener('resize',function(){resize();if(reduce||!laeuft)draw();});

if(reduce){
  for(var s=0;s<400;s++)step(1/60);
  draw();
}else{
  for(var s2=0;s2<120;s2++)step(1/60);
  start();
}
})();
