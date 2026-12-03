// =====================================================================
// Cielo Vivo · versión 17 · "más real"
//  1. Horizonte con el relieve real (montañas) — Terrain Tiles (AWS / Mapzen, datos SRTM y otros)
//  2. Refracción de la atmósfera (Saemundsson), con temperatura y presión
//  3. Extinción: estrellas más débiles y rojizas cerca del horizonte (masa de aire de Kasten y Young)
//  4. Titileo (centelleo), más fuerte cerca del horizonte; los planetas casi no titilan
//  5. La Luna ilumina el cielo y apaga las estrellas débiles
//  6. Estrellas fugaces de las lluvias reales y meteoros esporádicos
//  7. Cometas y asteroides (elementos orbitales del MPC/JPL)
//  8. Eclipses de Sol y de Luna: simulación y lista de los próximos visibles
//  9. Movimiento suave: brújula + giroscopio (filtro complementario)
// 10. Adaptación de los ojos a la oscuridad en el modo nocturno
// Se carga antes del programa principal y se activa con RLinit().
// =====================================================================

const RL={k:1,kx:0.2,turb:1,kT:0,moonGlow:0,limAdj:0,adapt:0,adaptT0:null,lastRed:false,
  t:0,dt:0.016,lastT:0,moE:null,moDist:60.3,moDistJD:null,lunar:null,solarObsc:0,total:false,rS:0.267,rM:0.26,
  sunCol:[255,246,208],moonCol:null,moonDark:null,meteors:[],boost:1,boostUntil:0,camT:0,chip:null,chipT:0};
const RLtmp={dm:0,col:null,tw:1,rs:1};

// ---------- utilidades ----------
function rlRGB(c){if(Array.isArray(c))return c;if(c[0]==='#'){const n=parseInt(c.slice(1),16);return[n>>16&255,n>>8&255,n&255]}const m=c.match(/\d+/g);return m?m.slice(0,3).map(Number):[255,255,255]}
const rlMix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const rlCss=(c,a)=>a==null?`rgb(${c[0]|0},${c[1]|0},${c[2]|0})`:`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
const rlAng=(a,b)=>Math.acos(clamp(dot(a,b),-1,1))*R2D;
function rlHash(x){x=String(x);let h=2166136261;for(let i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0)%100000}

// ---------- 2. Refracción ----------
function RLrefr(e){
  if(!S.layers.atm)return e;
  const z=clamp(e[2],-1,1);const h=Math.asin(z)*R2D;if(h<-3||h>89.5)return e;
  const hh=Math.max(h,-1);let R=1.02/Math.tan((hh+10.3/(hh+5.11))*D2R)/60; // grados
  if(h<-1)R*=(h+3)/2;R*=RL.k;
  const h2=(h+R)*D2R,c=Math.cos(h2)/(Math.hypot(e[0],e[1])||1);
  return[e[0]*c,e[1]*c,Math.sin(h2)];
}
// ---------- 3 y 4. Masa de aire, extinción, color y titileo ----------
function rlAirmass(h){h=Math.max(h,-0.5);return Math.min(40,1/(Math.sin(h*D2R)+0.50572*Math.pow(h+6.07995,-1.6364)))}
const RED=[255,140,70],BLU=[150,190,255],SCINR=[255,105,85];
function RLstar(e,s,planet){
  const o=RLtmp;o.dm=0;o.col=null;o.tw=1;o.rs=1;
  if(!S.layers.atm&&!S.layers.twinkle)return o;
  const h=Math.asin(clamp(e[2],-1,1))*R2D;if(h<-1.5)return o;
  const X=rlAirmass(h);let c=null;
  if(S.layers.atm){
    o.dm=RL.kx*(X-1);
    const t=clamp((X-1)/13,0,0.8);if(t>0.03){c=rlMix(s.rgb||(s.rgb=rlRGB(planet?s.c:s.col)),RED,t)}
  }
  if(S.layers.twinkle){
    const seed=s.i!=null?s.i:(s.seed||(s.seed=rlHash(s.id||s.n)));
    let A=clamp(0.055*Math.pow(X,0.85)*RL.turb,0,0.6);if(planet)A*=0.12;
    const t=RL.t;
    const w=0.55*Math.sin(t*(9+seed%7)+seed)+0.3*Math.sin(t*(17+seed%11)+seed*1.7)+0.15*Math.sin(t*(31+seed%13)+seed*2.3);
    o.tw=1+A*w;o.rs=Math.sqrt(Math.max(0.3,o.tw));
    if(!planet&&s.mag<1.8&&X>2&&A>0.1){ // destellos de colores de las estrellas brillantes bajas
      const q=Math.sin(t*23+seed*0.7)*Math.sin(t*7.3+seed);
      c=rlMix(c||s.rgb||(s.rgb=rlRGB(s.col)),q>0?BLU:SCINR,Math.min(0.45,Math.abs(q)*A*1.6));
    }
  }
  if(c)o.col=rlCss(c);
  return o;
}

// ---------- 1. Relieve real ----------
const TERR={z:10,prof:null,raw:null,lat:null,lon:null,h0:null,loading:false,err:null,tries:0,R:50000,src:''};
function RLterrainEnsure(){
  if(!S.layers.relief||TERR.loading)return;
  if(TERR.dem&&TERR.eye!==rlEye()&&Math.hypot((S.lat-TERR.lat)*111,(S.lon-TERR.lon)*111*Math.cos(S.lat*D2R))<1.5){rlBuildTerrain();return}
  const lat=S.lat,lon=S.lon;
  if(TERR.lat!=null&&Math.hypot((lat-TERR.lat)*111,(lon-TERR.lon)*111*Math.cos(lat*D2R))<1.5)return;
  if(TERR.err&&performance.now()-TERR.err<60000&&TERR.errLat===lat.toFixed(2)+','+lon.toFixed(2))return;
  rlLoadTerrain(lat,lon);
}
function rlTile(z,x,y){return new Promise(ok=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>ok(im);im.onerror=()=>ok(null);
  im.src=`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;setTimeout(()=>ok(null),20000)})}
async function rlLoadTerrain(lat,lon){
  TERR.loading=true;const z=TERR.z,n=2**z;
  const c=merc(lat,lon,z);const mpp=156543.03392*Math.cos(lat*D2R)/n;const rad=TERR.R/mpp+2;
  const tx0=Math.floor((c.x-rad)/256),tx1=Math.floor((c.x+rad)/256),ty0=Math.floor((c.y-rad)/256),ty1=Math.floor((c.y+rad)/256);
  const nx=tx1-tx0+1,ny=ty1-ty0+1;const cv=document.createElement('canvas');cv.width=nx*256;cv.height=ny*256;const g=cv.getContext('2d',{willReadFrequently:true});
  const jobs=[];let ok=0;
  for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++){const X=((tx%n)+n)%n;if(ty<0||ty>=n)continue;
    jobs.push(rlTile(z,X,ty).then(im=>{if(im){g.drawImage(im,(tx-tx0)*256,(ty-ty0)*256);ok++}}))}
  await Promise.all(jobs);
  if(ok<jobs.length*0.6){TERR.loading=false;TERR.err=performance.now();TERR.errLat=lat.toFixed(2)+','+lon.toFixed(2);return}
  let px;try{px=g.getImageData(0,0,cv.width,cv.height).data}catch(e){TERR.loading=false;TERR.err=performance.now();TERR.errLat=lat.toFixed(2)+','+lon.toFixed(2);return}
  const Wd=cv.width,Hd=cv.height;const el=new Float32Array(Wd*Hd);
  for(let i=0,j=0;i<el.length;i++,j+=4)el[i]=px[j+3]<200?NaN:(px[j]*256+px[j+1]+px[j+2]/256)-32768;
  const ox=c.x-tx0*256,oy=c.y-ty0*256;
  const samp=(x,y)=>{if(x<0||y<0||x>=Wd-1||y>=Hd-1)return NaN;const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=y0*Wd+x0;
    return el[i]*(1-fx)*(1-fy)+el[i+1]*fx*(1-fy)+el[i+Wd]*(1-fx)*fy+el[i+Wd+1]*fx*fy};
  TERR.dem={samp,ox,oy,mpp,c,z};TERR.lat=lat;TERR.lon=lon;TERR.loading=false;TERR.err=null;
  rlBuildTerrain();rlLoadTerrainSat(lat,lon);
}
function rlEye(){return(typeof GHEIGHTS!=='undefined'&&GHEIGHTS[S.layers.gh])||2}
function rlBuildTerrain(){ // perfil del horizonte, cumbres y panorámica para la altura de vista actual
  const {samp,ox,oy,mpp}=TERR.dem;
  let h0=samp(ox,oy);if(!isFinite(h0))h0=0;
  const eye=rlEye(),Re=6371000,kref=0.13,prof=new Float32Array(720);TERR.eye=eye;
  const topD=new Float32Array(720),topH=new Float32Array(720);
  for(let k=0;k<720;k++){const az=k*0.5*D2R,sx=Math.sin(az)/mpp,sy=-Math.cos(az)/mpp;let best=-90;
    for(let d=250;d<=TERR.R;d*=1.012){const hs=samp(ox+sx*d,oy+sy*d);if(!isFinite(hs))continue;
      const a=(Math.atan((hs-h0-eye)/d)-d*(1-kref)/(2*Re))*R2D;if(a>best){best=a;topD[k]=d;topH[k]=hs}}
    prof[k]=best}
  // cumbres: máximos locales del perfil que sobresalen
  const pk=[];for(let k=0;k<720;k++){const v=prof[k];if(v<0.6)continue;let isMax=true,lo=v;
    for(let j=-14;j<=14;j++){const w=prof[(k+j+720)%720];if(j&&w>v){isMax=false;break}}
    if(!isMax)continue;for(let j=-40;j<=40;j++)lo=Math.min(lo,prof[(k+j+720)%720]);if(v-lo<0.35)continue;
    pk.push({az:k*0.5,alt:v,d:topD[k],h:topH[k]})}
  pk.sort((a,b)=>b.alt-a.alt);TERR.peaks=[];for(const q of pk){if(TERR.peaks.every(o=>Math.abs(((q.az-o.az+540)%360)-180)>9))TERR.peaks.push(q);if(TERR.peaks.length>=10)break}
  const sm=new Float32Array(720);for(let k=0;k<720;k++)sm[k]=(prof[(k+719)%720]+2*prof[k]+prof[(k+1)%720])/4;TERR.prof=sm;
  // panorámica: por cada columna de acimut se recorre el terreno hacia afuera y se pinta cada ladera que asoma.
  // Empieza 3° bajo el horizonte para reemplazar la foto del suelo estirada por el relieve verdadero.
  const maxA=Math.max(...sm),A0=-3,DA=clamp((maxA+0.5-A0)/340,0.03,0.12),NR=Math.max(8,Math.ceil((maxA+0.5-A0)/DA)),NC=1440;
  const D=new Float32Array(NC*NR),N=new Int8Array(NC*NR*3),G=new Uint8Array(NC*NR);
  for(let c=0;c<NC;c++){const az=c*0.25*D2R,sx=Math.sin(az)/mpp,sy=-Math.cos(az)/mpp;let last=-1;
    for(let d=60;d<=TERR.R&&last<NR-1;d*=1.008){const x=ox+sx*d,y=oy+sy*d,hs=samp(x,y);if(!isFinite(hs))continue;
      const a=(Math.atan((hs-h0-eye)/d)-d*(1-kref)/(2*Re))*R2D;const row=Math.min(NR-1,Math.floor((a-A0)/DA));
      if(row>last){const gx=(samp(x+1,y)-samp(x-1,y))/(2*mpp),gy=(samp(x,y+1)-samp(x,y-1))/(2*mpp);
        let nx=-gx,ny=gy,nz=1;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
        const gnd=(hs-h0)>0?Math.min(255,(hs-h0)/8):0;
        for(let r=Math.max(0,last+1);r<=row;r++){const i=r*NC+c;D[i]=d;N[i*3]=nx*127;N[i*3+1]=ny*127;N[i*3+2]=nz*127;G[i]=gnd}
        last=row}}}
  TERR.pan={D,N,G,NC,NR,A0,DA,top:A0+NR*DA,cv:document.createElement('canvas'),key:'',gen:(TERR.pan?TERR.pan.gen+1:1)};
  TERR.pan.cv.width=NC;TERR.pan.cv.height=NR;TERR.h0=h0;
  if(typeof GCACHE!=='undefined')GCACHE.key='';
}
// foto satelital para "vestir" las sierras con sus colores reales (z11 hasta 50 km; z13 de la app cerca)
async function rlLoadTerrainSat(lat,lon){
  if(typeof TILE==='undefined')return;const z=11,n=2**z,c=merc(lat,lon,z),k=3;
  const tx0=Math.floor(c.x/256)-k,ty0=Math.floor(c.y/256)-k,N=2*k+1;
  const cv=document.createElement('canvas');cv.width=cv.height=N*256;const g=cv.getContext('2d',{willReadFrequently:true});
  const url=TILE.sat(z);let ok=0;const jobs=[];
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)jobs.push(new Promise(res=>{const im=new Image();im.crossOrigin='anonymous';
    im.onload=()=>{g.drawImage(im,i*256,j*256);ok++;res()};im.onerror=()=>res();setTimeout(res,25000);im.src=url(tx0+i,ty0+j)}));
  await Promise.all(jobs);if(ok<N*N*0.5||TERR.lat!==lat)return;
  try{TERR.sat={px:g.getImageData(0,0,cv.width,cv.height).data,w:cv.width,h:cv.height,ox:tx0*256,oy:ty0*256,f:2**(z-TERR.z)};if(TERR.pan)TERR.pan.key=''}catch(e){}
}
function rlNearSat(){ // mosaico z13 que ya usa el suelo de la app (si se puede leer)
  const G=typeof GTS!=='undefined'?GTS[0]:null;if(!G||!G.ready||G.src!=='sat'||G.loaded<G.total)return null;
  if(TERR.near&&TERR.near.gen===G.gen)return TERR.near.px?TERR.near:null;
  try{TERR.near={gen:G.gen,px:G.ctx.getImageData(0,0,G.canvas.width,G.canvas.height).data,w:G.canvas.width,h:G.canvas.height,ox:G.tx0*256,oy:G.ty0*256,f:2**(G.z-TERR.z)}}catch(e){TERR.near={gen:G.gen,px:null}}
  if(TERR.pan)TERR.pan.key='';return TERR.near.px?TERR.near:null;
}
function RLhzRaw(az){const P=TERR.prof;if(!P||!S.layers.relief)return 0;const f=norm360(az)*2,i=f|0,t=f-i;return P[i%720]*(1-t)+P[(i+1)%720]*t}
function rlEx(){return S.layers.reliefX||1}
function RLhz(az){return Math.max(0,RLhzRaw(az))*rlEx()}
function rlPaintPan(dayF,sunE,moE){ // colores de la panorámica según la luz del momento
  const T=TERR.pan,{D,N,G,NC,NR,A0,DA}=T;const img=T.cv.getContext('2d').createImageData(NC,NR),px=img.data;
  const sky=RL.skyBot||rlMix([14,20,48],[120,170,220],dayF);
  const sun=sunE&&sunE[2]>-0.1?sunE:null,moon=moE&&moE[2]>0?moE:null,mg=RL.moonGlow;
  const Hd=dayF>0.3?38000:45000,hz=rlMix(sky,[185,200,220],dayF*0.45);
  const tw=Math.exp(-Math.pow((dayF-0.35)/0.3,2));
  const dm=TERR.dem,sat=TERR.sat,near=rlNearSat();
  const SX=new Float32Array(NC),SY=new Float32Array(NC);for(let c=0;c<NC;c++){SX[c]=Math.sin(c*0.25*D2R)/dm.mpp;SY[c]=-Math.cos(c*0.25*D2R)/dm.mpp}
  const wx0=dm.c.x,wy0=dm.c.y;
  const look=(S2,x10,y10,o)=>{const x=(x10*S2.f-S2.ox)|0,y=(y10*S2.f-S2.oy)|0;if(x<0||y<0||x>=S2.w||y>=S2.h)return false;const j=(y*S2.w+x)*4;o[0]=S2.px[j];o[1]=S2.px[j+1];o[2]=S2.px[j+2];return true};
  const tmp=[0,0,0];
  for(let r=0;r<NR;r++){const y=NR-1-r,alt=A0+r*DA,fade=clamp((alt-A0)/0.9,0,1);
    for(let c=0;c<NC;c++){const i=r*NC+c,o=(y*NC+c)*4;const d=D[i];if(!d){px[o+3]=0;continue}
    const nx=N[i*3]/127,ny=N[i*3+1]/127,nz=N[i*3+2]/127;
    const lsun=sun?Math.max(0,nx*sun[0]+ny*sun[1]+nz*sun[2]):0,lmoon=moon?Math.max(0,nx*moon[0]+ny*moon[1]+nz*moon[2]):0;
    const x10=wx0+SX[c]*d,y10=wy0+SY[c]*d;let col,real=false;
    if(near&&d<11000&&look(near,x10,y10,tmp)){col=[tmp[0],tmp[1],tmp[2]];real=true}
    else if(sat&&look(sat,x10,y10,tmp)){col=[tmp[0],tmp[1],tmp[2]];real=true}
    let L;
    if(real){ // la foto ya trae sus colores: se le suma el relieve con la luz del momento
      L=dayF*(0.62+0.6*(lsun-0.45))+tw*0.18+(1-dayF)*(0.05+0.3*mg*lmoon);
    }else{
      const h=((c*73856093)^(r*19349663))>>>0,nse=(h%1000)/1000,rock=clamp(G[i]/120-0.3+nse*0.3,0,1);
      col=rlMix(nse>0.55?[38,62,30]:nse>0.2?[58,80,38]:[84,92,54],[126,114,96],rock*0.7);
      L=dayF*(0.3+0.95*lsun)+tw*0.22+(1-dayF)*(0.07+0.35*mg*lmoon);
    }
    col=[col[0]*L,col[1]*L,col[2]*L];
    const f=(1-Math.exp(-d/Hd))*(dayF>0.3?0.8:0.6);col=rlMix(col,hz,f);
    px[o]=col[0];px[o+1]=col[1];px[o+2]=col[2];px[o+3]=255*fade}}
  T.cv.getContext('2d').putImageData(img,0,0);
}
function RLterrain(dayF,sunE){
  if(!TERR.prof||!S.layers.relief)return;
  const T=TERR.pan;
  if(T&&!S.ar){
    const sa=sunE?v2altaz(sunE):{alt:-90,az:0};
    const key=T.gen+'|'+(TERR.sat?1:0)+(TERR.near&&TERR.near.px?1:0)+'|'+Math.round(dayF*25)+'|'+Math.round(sa.alt/2)+'|'+Math.round(sa.az/3)+'|'+Math.round(RL.moonGlow*10);
    if(key!==T.key){T.key=key;rlPaintPan(dayF,sunE,RL.moE)}
    const step=2,cols=step*4;
    for(let a0=0;a0<360;a0+=step){const a1=a0+step+0.3;
      const ex=rlEx(),TL=project(altaz2v(T.top*ex,a0)),TR=project(altaz2v(T.top*ex,a1)),BR=project(altaz2v(T.A0,a1)),BL=project(altaz2v(T.A0,a0));
      if(!TL||!TR||!BR||!BL||TL.cz<-0.2||TR.cz<-0.2||BL.cz<-0.2||BR.cz<-0.2)continue;
      const xs=[TL.x,TR.x,BR.x,BL.x],ys=[TL.y,TR.y,BR.y,BL.y];if(Math.max(...xs)<0||Math.min(...xs)>W||Math.max(...ys)<0||Math.min(...ys)>H)continue;
      if(Math.hypot(TR.x-TL.x,TR.y-TL.y)>W*1.5)continue;
      const u0=a0*4,u1=u0+cols+1.2;
      drawTri(T.cv,TL,TR,BR,u0,0,u1,0,u1,T.NR);drawTri(T.cv,TL,BR,BL,u0,0,u1,T.NR,u0,T.NR);
    }
  }
  // carteles de las cumbres: altura sobre el nivel del mar y distancia
  if(TERR.peaks&&S.fov<130){ctx.save();ctx.font='600 11px system-ui';ctx.textAlign='center';
    for(const q of TERR.peaks){const p=project(altaz2v(q.alt*rlEx(),q.az));if(!p||p.cz<0.1||!inScr(p))continue;
      ctx.fillStyle='rgba(255,255,255,.85)';ctx.beginPath();ctx.moveTo(p.x,p.y-3);ctx.lineTo(p.x-4,p.y-10);ctx.lineTo(p.x+4,p.y-10);ctx.closePath();ctx.fill();
      const t=`${Math.round(q.h).toLocaleString('es-AR')} m · ${q.d<10000?(q.d/1000).toFixed(1).replace('.',','):Math.round(q.d/1000)} km`;
      ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.55)';ctx.strokeText(t,p.x,p.y-14);ctx.fillText(t,p.x,p.y-14)}
    ctx.restore()}
  // cresta: línea suave del borde de las sierras
  ctx.save();ctx.beginPath();let prev=null;
  for(let k=0;k<=720;k++){const h=Math.max(0,TERR.prof[k%720])*rlEx();const p=project(altaz2v(h,k*0.5));if(p&&prev&&p.cz>-0.3&&prev.cz>-0.3&&(inScr(p)||inScr(prev))){ctx.moveTo(prev.x,prev.y);ctx.lineTo(p.x,p.y)}prev=p}
  ctx.strokeStyle=S.ar?'rgba(160,255,190,.6)':'rgba(255,255,255,.12)';ctx.lineWidth=1;ctx.stroke();ctx.restore();
}
// cuándo sale o se pone un astro detrás del relieve
function RLterrainCross(key,j0,j1,rising,limb){
  let prev=null;const step=2/1440;
  for(let jd=j0;jd<=j1;jd+=step){const a=altAzOf(key,jd);const app=v2altaz(RLrefr(altaz2v(a.alt,a.az))).alt+(limb||0);const d=app-RLhzRaw(a.az);
    if(prev!=null&&(rising?(prev<0&&d>=0):(prev>0&&d<=0)))return jd;prev=d}
  return null;
}

// ---------- 5. Luz de la Luna, crepúsculo y eclipses (cálculos por cuadro) ----------
function rlTopoMoon(enu,dist){const a=v2altaz(enu);const par=Math.asin(1/dist)*R2D;return altaz2v(a.alt-par*Math.cos(a.alt*D2R),a.az)}
function rlOverlap(r1,r2,d){ // fracción del disco 1 tapada por el disco 2
  if(d>=r1+r2)return 0;if(d<=Math.abs(r2-r1))return r2>=r1?1:(r2*r2)/(r1*r1);
  const A=r1*r1*Math.acos(clamp((d*d+r1*r1-r2*r2)/(2*d*r1),-1,1))+r2*r2*Math.acos(clamp((d*d+r2*r2-r1*r1)/(2*d*r2),-1,1))-0.5*Math.sqrt(Math.max(0,(-d+r1+r2)*(d+r1-r2)*(d-r1+r2)*(d+r1+r2)));
  return A/(Math.PI*r1*r1);
}
function rlShadow(moGeoV,dist,sunDateV,sunR){ // sombra de la Tierra (radios en grados)
  const pm=Math.asin(1/dist)*R2D,ps=8.794/3600/sunR,ss=0.2666/sunR,sm=0.2725*pm;
  return{U:1.02*(pm+ps-ss),Pn:1.02*(pm+ps+ss),sm,sep:rlAng(moGeoV,[-sunDateV[0],-sunDateV[1],-sunDateV[2]])};
}
function RLpre(P,Hm,M,sunE,sun,dayF){
  RL.sunE=sunE;const now=performance.now();RL.dt=RL.lastT?Math.min(0.25,(now-RL.lastT)/1000):0.016;RL.lastT=now;RL.t=now/1000;
  if(now-RL.kT>3000){RL.kT=now;const w=S.layers.wx&&typeof wxAt==='function'?wxAt(S.jd):null;const ok=w&&!w.out;
    const T=ok&&isFinite(w.temp)?w.temp:15,Pr=1010*Math.exp(-(TERR.h0||0)/8430);RL.k=(Pr/1010)*(283/(273+T));
    RL.kx=0.2+(ok?(w.hum>85?0.1:w.hum>65?0.05:0)+(w.vis<10?0.1:0):0.03)-((TERR.h0||0)>1200?0.03:0);
    RL.turb=ok&&isFinite(w.wind)?clamp(0.8+w.wind/40,0.8,1.8):1}
  RLterrainEnsure();
  // Luna
  const mo=moonVecOfDate(S.jd);RL.moDist=mo.dist;RL.moDistJD=S.jd;
  const moGeoE=mv(Hm,mo.v),moT=rlTopoMoon(moGeoE,mo.dist);RL.moE=RLrefr(moT);
  const sunDate=mv(P,sun.v);const il=(1-dot(mo.v,sunDate))/2;
  const moAlt=v2altaz(RL.moE).alt;
  // eclipse de Luna
  const sh=rlShadow(mo.v,mo.dist,sunDate,sun.r);RL.lunar=null;
  if(sh.sep<sh.Pn+sh.sm){const anti=mv(Hm,[-sunDate[0],-sunDate[1],-sunDate[2]]);
    const c=vnorm([moT[0]+anti[0]-moGeoE[0],moT[1]+anti[1]-moGeoE[1],moT[2]+anti[2]-moGeoE[2]]);
    RL.lunar={...sh,c:RLrefr(c),depth:(sh.U+sh.sm-sh.sep)/(2*sh.sm),pdepth:(sh.Pn+sh.sm-sh.sep)/(2*sh.sm)}}
  // eclipse de Sol (topocéntrico)
  RL.rS=0.2666/sun.r;RL.rM=0.2725*Math.asin(1/mo.dist)*R2D*(1+Math.max(0,moT[2])/mo.dist);
  const sepS=rlAng(moT,sunE);RL.solarObsc=sepS<RL.rS+RL.rM?rlOverlap(RL.rS,RL.rM,sepS):0;RL.total=RL.rM>=RL.rS&&sepS<RL.rM-RL.rS;RL.sepS=sepS;
  if(RL.solarObsc>0&&S.layers.day)dayF*=RL.total?0.07:(1-0.85*Math.pow(RL.solarObsc,5));
  // brillo del cielo por la Luna
  let mg=S.layers.day?Math.pow(il,1.6)*clamp((moAlt+2)/25,0,1)*(1-dayF):0;
  if(RL.lunar)mg*=1-0.92*clamp(RL.lunar.depth,0,1);RL.moonGlow=mg;
  // colores del Sol y la Luna según la masa de aire
  const sAlt=v2altaz(RLrefr(sunE)).alt;const Xs=rlAirmass(sAlt);
  RL.sunCol=S.layers.atm?rlMix([255,246,208],[255,105,35],Math.pow(clamp((Xs-1)/28,0,1),0.55)):[255,246,208];
  const Xm=rlAirmass(moAlt);let mc=S.layers.atm?rlMix([244,241,228],[255,170,110],Math.pow(clamp((Xm-1)/28,0,1),0.6)):[244,241,228];
  RL.moonCol=rlCss(mc);RL.moonDark=RL.solarObsc>0?'#07080c':null;
  // 10. adaptación a la oscuridad
  if(S.layers.red&&!RL.lastRed){RL.adaptT0=now;toast('👁️ Modo nocturno: tus ojos se van adaptando y en unos minutos vas a ver más estrellas débiles',4500)}
  if(!S.layers.red)RL.adaptT0=null;RL.lastRed=S.layers.red;
  RL.adapt=RL.adaptT0!=null&&dayF<0.5?(-0.6+1.4*(1-Math.exp(-(now-RL.adaptT0)/90000)))*(1-dayF):0;
  rlAdaptChip(now);
  RL.limAdj=-2.2*mg+RL.adapt;
  if(RL.boost>1&&now>RL.boostUntil)RL.boost=1;
  return dayF;
}
function rlAdaptChip(now){
  if(!RL.chip){const d=document.createElement('div');d.id='adaptChip';d.style.cssText='position:fixed;left:10px;bottom:84px;z-index:6;background:rgba(20,10,10,.75);color:#ffb3a8;font:600 12px system-ui;padding:5px 9px;border-radius:12px;display:none;pointer-events:none';document.body.appendChild(d);RL.chip=d}
  if(now-RL.chipT<1000)return;RL.chipT=now;
  if(RL.adaptT0==null){RL.chip.style.display='none';return}
  const p=Math.round(100*(1-Math.exp(-(now-RL.adaptT0)/90000)));
  if(p>=99){RL.chip.style.display='none';return}
  RL.chip.style.display='block';RL.chip.textContent=`👁️ Adaptación a la oscuridad ${p}%`;
}
function RLskyColors(top,bot,sunE,dayF){
  if(RL.moonGlow>0.01){const t=RL.moonGlow*0.85;top=rlMix(top,[24,38,74],t);bot=rlMix(bot,[40,58,96],t)}
  RL.skyBot=bot;return[top,bot];
}
function RLtwilight(sunE,dayF){ // resplandor anaranjado del lado del Sol al amanecer y al atardecer
  if(S.ar||!S.layers.day||!S.layers.atm)return;const a=v2altaz(sunE);if(a.alt<-14||a.alt>10)return;
  const s=Math.exp(-Math.pow((a.alt+3)/6,2))*(RL.solarObsc>0.9?0.2:1);if(s<0.02)return;
  const p=project(altaz2v(RLhz(a.az),a.az));if(!p)return;const R=65*D2R*scale;
  ctx.save();ctx.globalCompositeOperation='lighter';
  const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,R);g.addColorStop(0,`rgba(255,120,50,${0.5*s})`);g.addColorStop(0.35,`rgba(255,150,80,${0.22*s})`);g.addColorStop(1,'rgba(255,150,80,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.restore();
}
function RLmoonHalo(){
  if(RL.moonGlow<0.02||!RL.moE)return;const p=project(RL.moE);if(!p)return;const R=22*D2R*scale;
  ctx.save();ctx.globalCompositeOperation='lighter';const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,R);
  g.addColorStop(0,`rgba(190,205,240,${0.28*RL.moonGlow})`);g.addColorStop(0.25,`rgba(150,170,220,${0.1*RL.moonGlow})`);g.addColorStop(1,'rgba(150,170,220,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,R,0,7);ctx.fill();ctx.restore();
}
// achatamiento del Sol y la Luna cerca del horizonte
function RLsquash(eTrue,rDeg){
  if(!S.layers.atm)return null;const a=v2altaz(eTrue);if(a.alt>12||a.alt<-2.5)return null;
  const t=project(RLrefr(altaz2v(a.alt+rDeg,a.az))),b=project(RLrefr(altaz2v(a.alt-rDeg,a.az)));
  const t0=project(altaz2v(a.alt+rDeg,a.az)),b0=project(altaz2v(a.alt-rDeg,a.az));if(!t||!b||!t0||!b0)return null;
  const dA=Math.hypot(t.x-b.x,t.y-b.y),dT=Math.hypot(t0.x-b0.x,t0.y-b0.y);if(dT<0.3||dA<0.1)return null;
  return{f:clamp(dA/dT,0.6,1),ux:(t.x-b.x)/dA,uy:(t.y-b.y)/dA};
}
function RLwithSquash(p,sq,fn){
  if(!sq||sq.f>0.995){fn();return}
  const k=1-sq.f,a=1-k*sq.ux*sq.ux,b=-k*sq.ux*sq.uy,d=1-k*sq.uy*sq.uy;
  ctx.save();ctx.translate(p.x,p.y);ctx.transform(a,b,b,d,0,0);ctx.translate(-p.x,-p.y);fn();ctx.restore();
}
function RLdrawSun(p,r){
  const c=RL.sunCol;
  if(RL.total){ // corona solar
    const g=ctx.createRadialGradient(p.x,p.y,r*0.9,p.x,p.y,r*4.5);g.addColorStop(0,'rgba(245,245,255,.85)');g.addColorStop(0.3,'rgba(220,230,255,.3)');g.addColorStop(1,'rgba(200,210,255,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,r*4.5,0,7);ctx.fill();
    ctx.strokeStyle='rgba(235,240,255,.35)';ctx.lineWidth=1;for(let i=0;i<14;i++){const a=i/14*Math.PI*2+0.3*Math.sin(i*7),L=r*(2+1.6*Math.abs(Math.sin(i*3.1)));ctx.beginPath();ctx.moveTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r);ctx.lineTo(p.x+Math.cos(a)*L,p.y+Math.sin(a)*L);ctx.stroke()}
  }else{
    const k=RL.solarObsc>0?1-RL.solarObsc*0.8:1;
    const gg=ctx.createRadialGradient(p.x,p.y,r*0.3,p.x,p.y,r*4);gg.addColorStop(0,rlCss(rlMix(c,[255,240,180],0.3),k));gg.addColorStop(1,rlCss(c,0));
    ctx.fillStyle=gg;ctx.beginPath();ctx.arc(p.x,p.y,r*4,0,7);ctx.fill();
  }
  ctx.fillStyle=rlCss(c);ctx.beginPath();ctx.arc(p.x,p.y,r,0,7);ctx.fill();
  ctx.fillStyle='#ffd27a';ctx.font='600 12px system-ui';ctx.textAlign='left';ctx.fillText(RL.total?'Sol (eclipse total)':RL.solarObsc>0.01?`Sol (eclipse ${Math.round(RL.solarObsc*100)}%)`:'Sol',p.x+r*1.2+4,p.y+4);
}
function RLlunarShadow(p,r){ // sombra de la Tierra sobre la Luna, con su borde curvo
  const L=RL.lunar;if(!L)return;const pc=project(L.c);if(!pc)return;
  const infl=r/(L.sm*D2R*scale),pxd=r/L.sm;
  const cx=p.x+(pc.x-p.x)*infl,cy=p.y+(pc.y-p.y)*infl,U=L.U*pxd,Pn=L.Pn*pxd;
  ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,r,0,7);ctx.clip();
  const g=ctx.createRadialGradient(cx,cy,U,cx,cy,Pn);g.addColorStop(0,'rgba(0,0,0,.38)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(p.x-r,p.y-r,2*r,2*r);
  const u=ctx.createRadialGradient(cx,cy,0,cx,cy,U);u.addColorStop(0,'rgba(60,12,6,.93)');u.addColorStop(0.8,'rgba(120,35,15,.86)');u.addColorStop(1,'rgba(150,55,25,.75)');
  ctx.fillStyle=u;ctx.beginPath();ctx.arc(cx,cy,U,0,7);ctx.fill();ctx.restore();
}

// ---------- 6. Estrellas fugaces ----------
const MCOL={'Leónidas':[200,255,220],'Perseidas':[230,255,235],'Gemínidas':[255,250,215],'Oriónidas':[215,245,255],'Eta Acuáridas':[215,245,255]};
function rlShowerActivity(s,jd){
  const d=ymdFromJD(jd);let best=0;
  for(const Y of [d.Y-1,d.Y,d.Y+1]){const pk=jdFromYMDh(Y,s[1],s[2],0)+0.25;const w=s[3]>=80?1.3:2.2;best=Math.max(best,Math.exp(-Math.pow((jd-pk)/w,2)))}
  return best;
}
function RLmeteorRates(M,lm){
  const out=[];const fl=Math.pow(2.2,-Math.max(0,6.5-lm));
  for(const s of SHOWERS){const a=rlShowerActivity(s,S.jd);if(a<0.02)continue;const R=mv(M,radec2v(s[4],s[5]));if(R[2]<=0)continue;
    out.push({n:s[0],R,rate:s[3]*a*R[2]*fl})}
  out.push({n:'esporádico',R:null,rate:7*fl});
  return out;
}
function RLmeteors(M,dayF,limMag){
  if(!S.layers.meteors||dayF>0.3||S.site){RL.meteors.length=0;return}
  const dt=RL.dt;
  if(!S.play&&!(typeof ROT!=='undefined'&&ROT.on)){
    for(const r of RLmeteorRates(M,limMag)){if(Math.random()<r.rate*RL.boost/3600*dt)rlSpawn(r)}
  }
  ctx.save();ctx.lineCap='round';
  for(let i=RL.meteors.length-1;i>=0;i--){const m=RL.meteors[i];m.age+=dt;if(m.age>m.D){RL.meteors.splice(i,1);continue}
    const th=m.L*m.age/m.D,thT=Math.max(0,th-m.L*0.45);
    const at=x=>[m.P[0]*Math.cos(x)+m.T[0]*Math.sin(x),m.P[1]*Math.cos(x)+m.T[1]*Math.sin(x),m.P[2]*Math.cos(x)+m.T[2]*Math.sin(x)];
    const hv=at(th),tv=at(thT);const ha=v2altaz(hv);if(ha.alt<RLhz(ha.az)+0.3)continue;
    const ph=project(hv),pt=project(tv);if(!ph||!pt)continue;
    const u=m.age/m.D,a=(u<0.25?u/0.25:Math.pow((1-u)/0.75,0.7))*m.b;const g=ctx.createLinearGradient(pt.x,pt.y,ph.x,ph.y);g.addColorStop(0,rlCss(m.c,0));g.addColorStop(1,rlCss(m.c,Math.min(1,a)));
    ctx.strokeStyle=g;ctx.lineWidth=m.w;ctx.beginPath();ctx.moveTo(pt.x,pt.y);ctx.lineTo(ph.x,ph.y);ctx.stroke();
    ctx.fillStyle=rlCss([255,255,255],Math.min(1,a));ctx.beginPath();ctx.arc(ph.x,ph.y,m.w*0.7,0,7);ctx.fill();
    if(m.lab&&a>0.3){ctx.fillStyle=rlCss([255,240,200],a*0.8);ctx.font='10px system-ui';ctx.fillText(m.lab,ph.x+6,ph.y-6)}
  }
  ctx.restore();
}
function rlSpawn(r){
  let R=r.R;if(!R){const z=Math.random()*1.2-0.2,t=Math.random()*Math.PI*2,q=Math.sqrt(1-z*z);R=[q*Math.cos(t),q*Math.sin(t),z]}
  // punto de inicio a 10–70° del radiante
  const d=(10+Math.random()*60)*D2R,phi=Math.random()*Math.PI*2;
  let a=vnorm(cross(R,Math.abs(R[2])<0.9?[0,0,1]:[1,0,0])),b=cross(R,a);
  const P=vnorm([R[0]*Math.cos(d)+(a[0]*Math.cos(phi)+b[0]*Math.sin(phi))*Math.sin(d),R[1]*Math.cos(d)+(a[1]*Math.cos(phi)+b[1]*Math.sin(phi))*Math.sin(d),R[2]*Math.cos(d)+(a[2]*Math.cos(phi)+b[2]*Math.sin(phi))*Math.sin(d)]);
  if(P[2]<0.05)return;
  const c=dot(R,P);const T=vnorm([P[0]*c-R[0],P[1]*c-R[1],P[2]*c-R[2]]);
  const mag=-1.5+Math.random()*4.5;const fast=r.n==='Leónidas'||r.n==='Perseidas'||r.n==='Oriónidas'||r.n==='Eta Acuáridas';
  RL.meteors.push({P,T,L:(4+Math.random()*14)*D2R*(0.6+0.8*Math.sin(d)),D:(fast?0.25:0.45)+Math.random()*0.6,age:0,b:clamp(1.15-mag*0.2,0.25,1),w:clamp(3.2-mag*0.6,0.8,3.6),
    c:MCOL[r.n]||[255,252,240],lab:mag<-0.5&&r.n!=='esporádico'?r.n:''});
  if(RL.meteors.length>12)RL.meteors.shift();
}
function RLsimShower(s){
  const off=-new Date().getTimezoneOffset()/60;const d=ymdFromJD(S.jd);let Y=d.Y;
  let jd=jdFromYMDh(Y,s[1],s[2],3-off);if(jd<S.jd-3)jd=jdFromYMDh(Y+1,s[1],s[2],3-off);
  if(S.site)leaveSite();S.live=false;S.play=false;S.jd=jd;
  const P=precessionMatrix(jd),M=mmul(horizMatrix(jd,S.lat,S.lon),P);const a=v2altaz(mv(M,radec2v(s[4],s[5])));
  if(!S.sensor){S.az=a.az;S.alt=clamp(Math.max(a.alt-10,30),10,80);S.fov=Math.max(S.fov,110)}
  RL.boost=15;RL.boostUntil=performance.now()+120000;S.layers.meteors=true;
  toast(`☄️ ${s[0]}: noche del máximo a las 3. Por 2 minutos caen 15 veces más meteoros para que veas cómo es. Salen del radiante (${a.alt>0?'a '+Math.round(a.alt)+'° de altura':'bajo el horizonte'}).`,7000);
}
function RLbusy(){return RL.meteors.length>0}
function RLidleMs(){return S.layers.twinkle&&!S.ar?70:400}

// ---------- 7. Cometas y asteroides ----------
// Elementos eclípticos J2000. Asteroides: época 21/11/2025 (MPC, vía in-the-sky.org); Juno: 25/01/2025.
// Cometa Encke: perihelio el 10/02/2027 (MPC / BAA). Magnitudes: H-G para asteroides; H + 5 log Δ + K log r para cometas.
const SMALL=[
  {id:'ceres',n:'Ceres',t:'Planeta enano',a:2.7660,e:0.079576,i:10.59,O:80.25,w:73.30,M0:231.54,ep:2461000.5,H:3.35,G:0.15},
  {id:'vesta',n:'Vesta',t:'Asteroide',a:2.3615,e:0.090167,i:7.14,O:103.70,w:151.54,M0:26.81,ep:2461000.5,H:3.25,G:0.15},
  {id:'pallas',n:'Palas',t:'Asteroide',a:2.7699,e:0.23064,i:34.928,O:172.889,w:310.933,M0:211.53,ep:2461000.5,H:4.11,G:0.15},
  {id:'juno',n:'Juno',t:'Asteroide',a:2.6701,e:0.2562,i:12.99,O:169.83,w:247.84,M0:149.89,ep:2460700.5,H:5.18,G:0.15},
  {id:'encke',n:'Cometa Encke (2P)',t:'Cometa periódico (vuelve cada 3,3 años)',comet:true,q:0.3389,e:0.8471,i:11.35,O:334.02,w:187.28,T:2461446.7,H:10.2,K:9.6}
];
function rlHelioSmall(b,jd){
  const a=b.comet?b.q/(1-b.e):b.a,n=0.9856076686/Math.pow(a,1.5);
  const Mdeg=b.comet?n*(jd-b.T):b.M0+n*(jd-b.ep);const M=norm360(Mdeg)*D2R,E=kepler(M,b.e);
  const xp=a*(Math.cos(E)-b.e),yp=a*Math.sqrt(1-b.e*b.e)*Math.sin(E);
  const w=b.w*D2R,O=b.O*D2R,i=b.i*D2R,cw=Math.cos(w),sw=Math.sin(w),cO=Math.cos(O),sO=Math.sin(O),ci=Math.cos(i),si=Math.sin(i);
  return[(cw*cO-sw*sO*ci)*xp+(-sw*cO-cw*sO*ci)*yp,(cw*sO+sw*cO*ci)*xp+(-sw*sO+cw*cO*ci)*yp,(sw*si)*xp+(cw*si)*yp];
}
function RLsmallPos(b,jd){ // geocéntrico, ecuatorial J2000 + magnitud
  const T=(jd-2451545)/36525,E=helio(DATA.planets.ter,T);
  let Ph=rlHelioSmall(b,jd),g=[Ph[0]-E[0],Ph[1]-E[1],Ph[2]-E[2]],D=Math.hypot(...g);
  Ph=rlHelioSmall(b,jd-D*0.0057755);g=[Ph[0]-E[0],Ph[1]-E[1],Ph[2]-E[2]];D=Math.hypot(...g); // tiempo de luz
  const r=Math.hypot(...Ph),Re=Math.hypot(...E);
  const cosA=clamp((r*r+D*D-Re*Re)/(2*r*D),-1,1),al=Math.acos(cosA);
  let mag;if(b.comet)mag=b.H+5*Math.log10(D)+b.K*Math.log10(r);
  else{const t=Math.tan(al/2),f1=Math.exp(-3.33*Math.pow(t,0.63)),f2=Math.exp(-1.87*Math.pow(t,1.22));mag=b.H+5*Math.log10(r*D)-2.5*Math.log10((1-b.G)*f1+b.G*f2)}
  return{v:vnorm(ecl2eq(g,EPS0)),D,r,mag,Ph,E};
}
function rlCometTail(b,pos){ // dirección de la cola en J2000 ecuatorial (se aleja del Sol)
  const L=Math.min(0.25,0.035/(pos.r*pos.r));if(pos.r>2.3)return null;
  const u=vnorm(pos.Ph);const tip=[pos.Ph[0]+u[0]*L-pos.E[0],pos.Ph[1]+u[1]*L-pos.E[1],pos.Ph[2]+u[2]*L-pos.E[2]];
  return vnorm(ecl2eq(tip,EPS0));
}
function RLsmall(M,limMag,dayF){
  if(!S.layers.small)return;
  for(const b of SMALL){const key='sm:'+b.id;const pos=RLsmallPos(b,S.jd);const e=RLrefr(mv(M,pos.v));const p=project(e);if(!p||!inScr(p))continue;
    const tgt=S.target&&S.target.key===key;if(!tgt&&(dayF>0.5||!(pos.mag<limMag+1||S.fov<45)))continue;
    const vis=pos.mag<limMag;
    if(b.comet){const tv=rlCometTail(b,pos);
      if(tv&&dayF<0.6){const pt=project(RLrefr(mv(M,tv)));if(pt){const tl=Math.hypot(pt.x-p.x,pt.y-p.y);if(tl>2){const g=ctx.createLinearGradient(p.x,p.y,pt.x,pt.y);g.addColorStop(0,`rgba(190,230,255,${vis?0.55:0.25})`);g.addColorStop(1,'rgba(190,230,255,0)');ctx.strokeStyle=g;ctx.lineWidth=Math.max(2,Math.min(9,tl*0.08));ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(pt.x,pt.y);ctx.stroke()}}}
      const cr=Math.max(3,Math.min(14,(limMag+2-pos.mag)*1.4));const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,cr);g.addColorStop(0,`rgba(215,245,230,${vis?0.95:0.45})`);g.addColorStop(1,'rgba(160,230,210,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,cr,0,7);ctx.fill();
    }else{ctx.fillStyle=vis?'#e8dcc4':'rgba(200,190,170,.6)';ctx.beginPath();ctx.arc(p.x,p.y,vis?2:1.5,0,7);ctx.fill();ctx.strokeStyle='rgba(230,210,170,.45)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(p.x,p.y,5,0,7);ctx.stroke()}
    ctx.fillStyle='rgba(235,220,190,.85)';ctx.font='10px system-ui';ctx.textAlign='left';ctx.fillText(b.n,p.x+7,p.y+3);
    hits.push({x:p.x,y:p.y,o:{kind:'small',b,pos,enu:e}});
  }
}
function rlSmallInfo(o){
  const b=o.b,p=o.pos,aa=v2altaz(o.enu);
  const how=p.mag<6?'se puede ver a simple vista con cielo oscuro':p.mag<9.5?'necesitás binoculares':p.mag<12.5?'necesitás un telescopio':'muy débil: solo con telescopios grandes';
  return`<b>${b.n}</b><br>${b.t} · magnitud ${p.mag.toFixed(1)} (${how})<br>A ${p.D.toFixed(2)} UA de la Tierra y ${p.r.toFixed(2)} UA del Sol${b.comet?` · perihelio el ${(()=>{const d=ymdFromJD(b.T);return d.D+'/'+d.M+'/'+d.Y})()}`:''}<br>Altura ${aa.alt.toFixed(1)}° · Acimut ${aa.az.toFixed(1)}° (${dirName(aa.az)})${aa.alt<0?' · <i>bajo el horizonte</i>':''}<br><span style="font-size:12px;color:var(--dim)">Órbita calculada con elementos del Centro de Planetas Menores; posición aproximada (unos minutos de arco).${b.comet?' El brillo de los cometas puede variar mucho del pronóstico.':''}</span>`;
}

// ---------- 8. Eclipses ----------
function rlFindMin(f,a,b,tol){const g=0.381966;let c=a+g*(b-a),d=b-g*(b-a),fc=f(c),fd=f(d);while(b-a>tol){if(fc<fd){b=d;d=c;fd=fc;c=a+g*(b-a);fc=f(c)}else{a=c;c=d;fc=fd;d=b-g*(b-a);fd=f(d)}}const x=(a+b)/2;return{x,v:f(x)}}
function rlGeo(jd){const P=precessionMatrix(jd);const s=planetVecJ2000('sol',jd);const sd=mv(P,s.v);const mo=moonVecOfDate(jd);return{P,sd,sr:s.r,mo}}
function RLeclipses(j0,days){
  const out=[];let prevL=null,prevS=null,prev2L=null,prev2S=null;const step=0.25;
  const lunarSep=jd=>{const g=rlGeo(jd);return rlAng(g.mo.v,[-g.sd[0],-g.sd[1],-g.sd[2]])};
  const solarSep=jd=>{const g=rlGeo(jd);return rlAng(g.mo.v,g.sd)};
  for(let jd=j0-step;jd<=j0+days;jd+=step){
    const l=lunarSep(jd),s=solarSep(jd);
    if(prev2L!=null&&prevL<prev2L&&prevL<=l&&prevL<1.8){const m=rlFindMin(lunarSep,jd-2*step,jd,1/1440);const ev=rlLunarEv(m.x);if(ev&&ev.t>=j0)out.push(ev)}
    if(prev2S!=null&&prevS<prev2S&&prevS<=s&&prevS<1.8){const ev=rlSolarEv(jd-step);if(ev&&ev.t>=j0)out.push(ev)}
    prev2L=prevL;prevL=l;prev2S=prevS;prevS=s;
  }
  return out.sort((a,b)=>a.t-b.t);
}
function rlLunarEv(t){
  const g=rlGeo(t);const sh=rlShadow(g.mo.v,g.mo.dist,g.sd,g.sr);
  const um=(sh.U+sh.sm-sh.sep)/(2*sh.sm),pm=(sh.Pn+sh.sm-sh.sep)/(2*sh.sm);if(pm<=0)return null;
  const type=um>=1?'total':um>0?'parcial':'penumbral';
  const altAt=jd=>{const Hm=horizMatrix(jd,S.lat,S.lon);const mo=moonVecOfDate(jd);return v2altaz(RLrefr(rlTopoMoon(mv(Hm,mo.v),mo.dist))).alt};
  const a=altAt(t);let vis=a>0?'si':(altAt(t-0.06)>0||altAt(t+0.06)>0)?'parte':'no';
  return{kind:'luna',t,type,mag:um>0?um:pm,alt:a,vis};
}
function rlSolarEv(t0){
  const f=jd=>{const g=rlGeo(jd);const Hm=horizMatrix(jd,S.lat,S.lon);const sE=mv(Hm,g.sd);const mE=rlTopoMoon(mv(Hm,g.mo.v),g.mo.dist);return rlAng(sE,mE)};
  let best={x:t0,v:99};for(let jd=t0-0.3;jd<=t0+0.3;jd+=6/1440){const v=f(jd);if(v<best.v)best={x:jd,v}}
  const m=rlFindMin(f,best.x-6/1440,best.x+6/1440,20/86400);
  const g=rlGeo(m.x);const Hm=horizMatrix(m.x,S.lat,S.lon);const sE=mv(Hm,g.sd);const mT=rlTopoMoon(mv(Hm,g.mo.v),g.mo.dist);
  const rS=0.2666/g.sr,rM=0.2725*Math.asin(1/g.mo.dist)*R2D*(1+Math.max(0,mT[2])/g.mo.dist);
  if(m.v>=rS+rM)return null;
  const alt=v2altaz(RLrefr(sE)).alt;if(alt<-0.5)return null;
  const ob=rlOverlap(rS,rM,m.v);const type=rM>=rS&&m.v<rM-rS?'total':rM<rS&&m.v<rS-rM?'anular':'parcial';
  return{kind:'sol',t:m.x,type,obsc:ob,alt,vis:'si'};
}
async function RLtonightExtra(B){
  const now=S.live&&!S.site?jdNow():S.jd;let h='';
  // Sol con el relieve
  if(TERR.prof&&S.layers.relief){
    const set=findCross('sol',now-0.2,now+1,-0.833,false,10/1440),rise=set?findCross('sol',set,set+1,-0.833,true,10/1440):null;
    const ts=set?RLterrainCross('sol',set-0.15,set+0.02,false,0.27):null,tr=rise?RLterrainCross('sol',rise-0.02,rise+0.15,true,0.27):null;
    const maxH=Math.max(...TERR.prof);
    h+=`<h3>⛰️ Tu horizonte real</h3><p>Estás a unos ${Math.round(TERR.h0)} m sobre el nivel del mar. El relieve más alto que te rodea tapa hasta ${maxH.toFixed(1)}° sobre el horizonte.${ts?` Hoy el Sol se esconde detrás del relieve a las <b>${hhmm(ts)}</b>${set?` (${Math.round((set-ts)*1440)} min antes que en un horizonte plano)`:''}`:''}${tr?` y vuelve a aparecer a las <b>${hhmm(tr)}</b>`:''}.</p>`;
  }
  // cometas y asteroides
  h+='<h3>☄️ Cometas y asteroides</h3><div class="list">';
  for(const b of SMALL){const pos=RLsmallPos(b,now);let best=null;
    for(let jd=now;jd<=now+0.75;jd+=20/1440){if(sunAltAt(jd,S.lat,S.lon)>-12)continue;const P=precessionMatrix(jd),M=mmul(horizMatrix(jd,S.lat,S.lon),P);const a=v2altaz(mv(M,RLsmallPos(b,jd).v));if(!best||a.alt>best.alt)best={alt:a.alt,az:a.az,jd}}
    const how=pos.mag<6?'a simple vista con cielo oscuro':pos.mag<9.5?'con binoculares':pos.mag<12.5?'con telescopio':'solo con telescopios grandes';
    h+=`<button class="item" data-sm="${b.id}">${b.n} <span style="color:var(--dim)">· mag ${pos.mag.toFixed(1)}</span><small>${b.t} · ${how}${best&&best.alt>10?` · esta noche llega a ${Math.round(best.alt)}° hacia el ${dirName(best.az)} (${hhmm(best.jd)})`:' · esta noche queda bajo o no se ve'}</small></button>`}
  h+='</div>';
  // eclipses
  h+='<h3>🌑 Próximos eclipses visibles desde acá</h3><div id="eclList"><p>Calculando eclipses de los próximos 3 años…</p></div>';
  // lluvias: simulación
  const sh=SHOWERS.map(s=>({s,a:rlShowerActivity(s,now)})).sort((a,b)=>b.a-a.a)[0];
  h+=`<h3>✨ Estrellas fugaces</h3><p>Ahora mismo la app hace caer meteoros con la frecuencia real según la fecha, la Luna y la contaminación lumínica (unos 5 a 15 por hora una noche común). ${sh.a>0.15?`Hay actividad de las <b>${sh.s[0]}</b>.`:''}</p><div class="row">${SHOWERS.filter(s=>{const d=ymdFromJD(now);let t=jdFromYMDh(d.Y,s[1],s[2],0);if(t<now-3)t=jdFromYMDh(d.Y+1,s[1],s[2],0);return t-now<120}).slice(0,3).map(s=>`<button class="tbtn" data-shw="${s[0]}">▶ Simular ${s[0]}</button>`).join('')}</div>`;
  const div=document.createElement('div');div.innerHTML=h;B.appendChild(div);
  div.querySelectorAll('[data-sm]').forEach(b=>b.onclick=()=>{const x=SMALL.find(s=>s.id===b.dataset.sm);$('pTonight').style.display='none';S.layers.small=true;selectTarget({key:'sm:'+x.id,label:x.n})});
  div.querySelectorAll('[data-shw]').forEach(b=>b.onclick=()=>{$('pTonight').style.display='none';RLsimShower(SHOWERS.find(s=>s[0]===b.dataset.shw))});
  await new Promise(r=>setTimeout(r,40));
  const L=div.querySelector('#eclList');const ev=RLeclipses(now,3*365.25).filter(e=>e.vis!=='no'&&!(e.kind==='luna'&&e.type==='penumbral'&&e.mag<0.6));
  if(!ev.length){L.innerHTML='<p>No hay eclipses visibles desde tu ubicación en los próximos 3 años.</p>';return}
  const off=-new Date().getTimezoneOffset()/1440;
  L.innerHTML='<div class="list">'+ev.slice(0,8).map((e,i)=>{const d=ymdFromJD(e.t+off);const fecha=`${d.D}/${d.M}/${d.Y} ${String(d.h).padStart(2,'0')}:${String(d.mi).padStart(2,'0')}`;
    const txt=e.kind==='luna'?`Eclipse ${e.type} de Luna${e.type!=='total'?` (${Math.round(Math.min(e.mag,1)*100)}% ${e.type==='penumbral'?'en penumbra':'en sombra'})`:''} · Luna a ${Math.round(e.alt)}° de altura${e.vis==='parte'?' · se ve una parte':''}`
      :`Eclipse ${e.type} de Sol · se tapa el ${Math.round(e.obsc*100)}% del Sol · Sol a ${Math.round(e.alt)}° de altura`;
    return`<div class="item"><b>${fecha}</b> — ${txt}<div class="row"><button class="tbtn" data-ecl="${i}">👀 Ver la simulación</button></div></div>`}).join('')+'</div><p style="font-size:12px;color:var(--dim)">Hora del momento máximo, en tu hora local. Cálculo aproximado (±5 minutos). ⚠️ El Sol nunca se mira sin filtro especial, ni siquiera durante un eclipse parcial.</p>';
  L.querySelectorAll('[data-ecl]').forEach(b=>b.onclick=()=>{const e=ev[+b.dataset.ecl];$('pTonight').style.display='none';if(S.site)leaveSite();S.live=false;S.play=false;S.jd=e.t;
    selectTarget(e.kind==='luna'?{key:'luna',label:'Luna'}:{key:'sol',label:'Sol'});if(!S.sensor)S.fov=e.kind==='luna'?6:5;
    toast(e.kind==='luna'?'🌕 Simulación del eclipse en su momento máximo. Usá ⏩ o la rotación para verlo avanzar.':'🌞 Simulación del eclipse. ⚠️ Nunca mires el Sol sin filtro especial.',6000)});
}

// ---------- 9. Sensores: brújula + giroscopio ----------
const FUS={rel:null,absA:null,off:null};
function rlOnOri(e,abs){
  if(e.alpha==null)return;
  if(e.webkitCompassHeading!=null){ // iOS: giroscopio + brújula con filtro lento
    CMP.mode='ios';if(e.webkitCompassAccuracy!=null&&e.webkitCompassAccuracy>=0)CMP.acc=CMP.acc==null?e.webkitCompassAccuracy:CMP.acc*0.9+e.webkitCompassAccuracy*0.1;
    const off=norm360((360-e.webkitCompassHeading)-e.alpha);
    if(compassOff==null)compassOff=off;else{let d=((off-compassOff+540)%360)-180;compassOff=norm360(compassOff+d*0.03)}
    ori={a:(e.alpha+compassOff)*D2R,b:e.beta*D2R,g:e.gamma*D2R};return;
  }
  if(abs){CMP.mode='abs';FUS.absA=e.alpha;FUS.absT=performance.now();
    if(!FUS.rel||performance.now()-FUS.rel.t>600)ori={a:e.alpha*D2R,b:e.beta*D2R,g:e.gamma*D2R};return}
  if(!hasAbs){if(CMP.mode==='?')CMP.mode='rel';ori={a:e.alpha*D2R,b:e.beta*D2R,g:e.gamma*D2R};return}
  // Android: la orientación relativa (giroscopio) es suave; la absoluta (brújula) da el norte. Se combinan.
  FUS.rel={t:performance.now()};
  if(FUS.absA!=null){const off=norm360(FUS.absA-e.alpha);if(FUS.off==null)FUS.off=off;else{let d=((off-FUS.off+540)%360)-180;if(Math.abs(Math.abs(e.beta)-90)>4){CMP.var=CMP.var*0.97+0.03*Math.min(900,d*d);CMP.acc=Math.sqrt(CMP.var)*1.2+1}FUS.off=norm360(FUS.off+d*(Math.abs(d)>25?0.3:0.025))}}
  if(FUS.off==null)return;
  ori={a:(e.alpha+FUS.off)*D2R,b:e.beta*D2R,g:e.gamma*D2R};
}
function rlApplySensorCam(){
  if(!ori){setManualCam();return}
  const ca=Math.cos(ori.a),sa=Math.sin(ori.a),cb=Math.cos(ori.b),sb=Math.sin(ori.b),cg=Math.cos(ori.g),sg=Math.sin(ori.g);
  const c0=[ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,-cb*sg],c1=[-sa*cb,ca*cb,sb],c2=[ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,cb*cg];
  screenAng=((screen.orientation&&screen.orientation.angle)!=null?screen.orientation.angle:(window.orientation||0))*D2R;
  const cs=Math.cos(screenAng),ss=Math.sin(screenAng);
  let f=[-c2[0],-c2[1],-c2[2]];let u=[ss*c0[0]+cs*c1[0],ss*c0[1]+cs*c1[1],ss*c0[2]+cs*c1[2]];
  const o=(S.azOffset+(CMP.mode==='rel'?0:CMP.decl))*D2R,co=Math.cos(o),so=Math.sin(o);const rot=v=>[v[0]*co+v[1]*so,-v[0]*so+v[1]*co,v[2]];
  f=rot(f);u=rot(u);
  // suavizado adaptativo: quieto = sin temblor; movimiento rápido = respuesta inmediata
  const now=performance.now(),dt=RL.camT?Math.min(0.1,(now-RL.camT)/1000):0.016;RL.camT=now;
  const ang=rlAng(sF,f);let k=clamp(0.04+ang/5,0.04,0.75);k=1-Math.pow(1-k,dt*60);
  sF=vnorm(sF.map((x,i)=>x+(f[i]-x)*k));sU=vnorm(sU.map((x,i)=>x+(u[i]-x)*k));
  camF=sF;camR=vnorm(cross(sF,sU));camU=cross(camR,camF);
}

// ---------- Activación ----------
function RLinit(){
  for(const k of ['relief','atm','twinkle','meteors','small','autoFocus'])if(S.layers[k]===undefined)S.layers[k]=true;
  if(S.layers.reliefX===undefined)S.layers.reliefX=2;
  rlDeclUpdate();if(!LS.get('declMig',false)){if(S.azOffset){S.azOffset=norm360(S.azOffset-CMP.decl);LS.set('azOff',S.azOffset)}LS.set('declMig',true)}
  onOri=rlOnOri;applySensorCam=rlApplySensorCam;
  topoMoon=function(enu){if(RL.moDistJD!==S.jd){RL.moDist=moonVecOfDate(S.jd).dist;RL.moDistJD=S.jd}return rlTopoMoon(enu,RL.moDist)};
  const mwv=mwVisibility;mwVisibility=d=>mwv(d)*(1-0.85*RL.moonGlow);
  for(const b of SMALL)SEARCH.push({key:'sm:'+b.id,label:b.n,sub:b.t});
  const benu=bodyENU;bodyENU=function(name,M,Hm,P){if(name&&name.startsWith('sm:')){const b=SMALL.find(s=>'sm:'+s.id===name);return b?RLrefr(mv(M,RLsmallPos(b,S.jd).v)):null}return benu(name,M,Hm,P)};
  const si=showInfo;showInfo=function(o){if(o.kind!=='small')return si(o);
    $('infoBody').innerHTML=rlSmallInfo(o)+'<div class="row" style="margin-top:8px"><button class="pbtn" id="infoAI">🤖 Preguntar a la IA</button></div>';$('info').style.display='block';
    $('infoAI').onclick=()=>{$('info').style.display='none';openAI(`Contame sobre ${o.b.n}: qué es, curiosidades y cómo verlo desde acá.`)}};
  const ot=openTonight;openTonight=async function(){const pr=ot();const B=$('tonightBody');
    for(let i=0;i<100&&!B.querySelector('#issList');i++)await new Promise(r=>setTimeout(r,30));
    if(B.querySelector('#issList'))RLtonightExtra(B);return pr};
  $('bTonight').onclick=openTonight;
  // casillas de Ajustes
  const box=$('cRed')&&$('cRed').closest('label');
  if(box){const html=`<label class="chk"><input type="checkbox" id="cRelief"> Horizonte real con las montañas de alrededor</label>
    <div class="row"><label>Altura de las sierras:</label><button class="tbtn" data-rx="1">Real</button><button class="tbtn" data-rx="2">×2</button><button class="tbtn" data-rx="3">×3</button></div>
    <label class="chk"><input type="checkbox" id="cAtm"> Atmósfera real: refracción y estrellas más débiles y rojizas abajo</label>
    <label class="chk"><input type="checkbox" id="cTwinkle"> Titileo de las estrellas</label>
    <label class="chk"><input type="checkbox" id="cMeteors"> Estrellas fugaces (lluvias de meteoros reales)</label>
    <label class="chk"><input type="checkbox" id="cSmall"> Cometas y asteroides</label>
    <label class="chk"><input type="checkbox" id="cFocus"> Al apuntar a un astro, abrir solo su ficha con zoom</label>`;
    box.insertAdjacentHTML('afterend',html)}
  const markRx=()=>document.querySelectorAll('[data-rx]').forEach(b=>b.classList.toggle('on',+b.dataset.rx===S.layers.reliefX));
  document.querySelectorAll('[data-rx]').forEach(b=>b.onclick=()=>{S.layers.reliefX=+b.dataset.rx;LS.set('layers',S.layers);markRx();toast(S.layers.reliefX===1?'Sierras en su tamaño real':'Sierras realzadas ×'+S.layers.reliefX+' para verlas mejor (la hora en que se oculta el Sol sigue siendo la real)')});
  const fs=fillSet;fillSet=function(){fs();markRx();for(const [id,k] of RLBOX)if($(id))$(id).checked=!!S.layers[k]};
  for(const [id,k] of RLBOX)if($(id))$(id).onchange=e=>{S.layers[k]=e.target.checked;LS.set('layers',S.layers);if(k==='relief'&&typeof GCACHE!=='undefined')GCACHE.key=''};
  const red=$('cRed');if(red){const prev=red.onchange;red.onchange=e=>{prev&&prev(e)}}
  const about=[...document.querySelectorAll('#pSet p')].find(p=>/Catálogo/.test(p.textContent));
  if(about)about.insertAdjacentHTML('afterend','<p style="font-size:12px;color:var(--dim)">Relieve: Terrain Tiles de Mapzen en AWS (SRTM, GMTED y otros), resolución ~130 m. Refracción: fórmula de Saemundsson con la temperatura del clima real. Asteroides y cometas: elementos orbitales del Centro de Planetas Menores. Eclipses y lluvias de meteoros: cálculo propio aproximado.</p>');
}
const RLBOX=[['cRelief','relief'],['cAtm','atm'],['cTwinkle','twinkle'],['cMeteors','meteors'],['cSmall','small'],['cFocus','autoFocus']];

// =====================================================================
// 11. Enfoque automático: al dejar la mira sobre un astro ~1 s se abre
//     sola una ficha con vista ampliada y descripción.
// =====================================================================
const DESC={
  sol:'Nuestra estrella: una esfera de gas a 150 millones de km que contiene el 99,8% de la masa del sistema solar. Su luz tarda unos 8 minutos en llegar. Nunca lo mires directamente.',
  luna:'El único satélite natural de la Tierra, a unos 384.000 km. Siempre nos muestra la misma cara. Sus manchas oscuras son llanuras de lava solidificada, llamadas mares.',
  mer:'El planeta más chico y más cercano al Sol. Da una vuelta al Sol cada 88 días. Como está tan cerca del Sol, solo se ve bajo, poco después del atardecer o antes del amanecer.',
  ven:'El astro más brillante después del Sol y la Luna; por eso lo llaman "lucero". Está cubierto de nubes de ácido y su superficie supera los 460 °C. Con telescopio muestra fases como la Luna.',
  mar:'El planeta rojo: su color viene del óxido de hierro del suelo. Tiene el volcán más alto del sistema solar, el Monte Olimpo, y dos lunas pequeñas, Fobos y Deimos.',
  jup:'El planeta más grande: entran más de 1.300 Tierras. Con binoculares se ven sus cuatro lunas grandes (Ío, Europa, Ganímedes y Calisto), que descubrió Galileo en 1610.',
  sat:'El planeta de los anillos, hechos de hielo y roca. Con un telescopio chico ya se ven. Es tan liviano que flotaría en el agua, y su luna Titán tiene lagos de metano.',
  ura:'Un gigante de hielo que gira acostado, con el eje casi apoyado en su órbita. Fue el primer planeta descubierto con telescopio (Herschel, 1781). A simple vista apenas se ve.',
  nep:'El planeta más lejano, a unos 4.500 millones de km. Tiene los vientos más fuertes del sistema solar. Se descubrió en 1846 gracias a cálculos matemáticos antes de verlo.',
  'Sirio':'La estrella más brillante del cielo nocturno, a 8,6 años luz. Es doble: la acompaña una enana blanca, Sirio B. Cerca del horizonte titila con muchos colores.',
  'Canopus':'La segunda estrella más brillante del cielo, a unos 310 años luz. Es una supergigante, y las sondas espaciales la usan como referencia para orientarse.',
  'Arturo':'Una gigante naranja a 37 años luz, la más brillante del hemisferio norte del cielo. Es mucho más grande que el Sol y está en una etapa avanzada de su vida.',
  'Rigil Kentaurus':'Alfa Centauri A, a 4,4 años luz: junto con Toliman y Próxima Centauri forma el sistema estelar más cercano al Sol. Es parecida a nuestro Sol.',
  'Toliman':'Alfa Centauri B, compañera de Rigil Kentaurus, a 4,4 años luz. Las dos giran una alrededor de la otra cada 80 años.',
  'Vega':'Una estrella blanca a 25 años luz. Hace unos 12.000 años era la estrella polar del norte y lo volverá a ser dentro de otros 12.000 por el bamboleo del eje de la Tierra.',
  'Capella':'En realidad son dos estrellas gigantes amarillas que giran muy juntas, a 43 años luz. Desde el sur se ve baja hacia el norte.',
  'Rigel':'Una supergigante azul a unos 860 años luz, la estrella más brillante de Orión. Brilla decenas de miles de veces más que el Sol.',
  'Proción':'Una estrella a 11,5 años luz, de las más cercanas que vemos a simple vista. Como Sirio, tiene una enana blanca compañera.',
  'Achernar':'Una estrella azul a unos 140 años luz que gira tan rápido que está muy achatada. Su nombre significa "el final del río" (Erídano).',
  'Betelgeuse':'Una supergigante roja a unos 550 años luz: si estuviera en lugar del Sol llegaría más allá de Marte. Algún día explotará como supernova. En 2020 bajó mucho su brillo.',
  'Hadar':'Un sistema de estrellas azules a unos 390 años luz. Con Rigil Kentaurus forma los "punteros" que señalan la Cruz del Sur.',
  'Altair':'Una estrella blanca a 17 años luz que gira tan rápido (una vuelta cada 9 horas) que está achatada en los polos.',
  'Acrux':'La estrella más brillante de la Cruz del Sur, a unos 320 años luz. Es un sistema de varias estrellas azules muy calientes.',
  'Aldebarán':'Una gigante naranja a 65 años luz: el ojo del Toro. Parece estar en el cúmulo de las Híades, pero está mucho más cerca que ellas.',
  'Spica':'Dos estrellas azules muy calientes, a unos 250 años luz, que giran tan juntas que se deforman una a la otra. Es la estrella más brillante de Virgo.',
  'Antares':'Una supergigante roja a unos 550 años luz, el corazón del Escorpión. Su nombre significa "rival de Marte" por su color.',
  'Pollux':'Una gigante naranja a 34 años luz con un planeta gigante a su alrededor. Junto con Castor forma los Gemelos.',
  'Castor':'Parece una estrella, pero son seis: tres pares de estrellas que giran entre sí, a 51 años luz.',
  'Fomalhaut':'Una estrella blanca a 25 años luz rodeada por un gran anillo de polvo, como un sistema planetario en formación.',
  'Mimosa':'Una estrella azul a unos 280 años luz, el brazo izquierdo de la Cruz del Sur.',
  'Gacrux':'La estrella de arriba de la Cruz del Sur: una gigante roja a 88 años luz. Su color anaranjado se nota a simple vista.',
  'Deneb':'Una de las estrellas más luminosas que conocemos, a unos 2.600 años luz (la distancia es incierta). Si estuviera tan cerca como Sirio, brillaría casi como la Luna.',
  'Régulo':'El corazón del León, a 79 años luz. Gira tan rápido que, si lo hiciera un poco más, se desarmaría.',
  'Shaula':'El aguijón del Escorpión, a unos 570 años luz. Es un sistema de estrellas azules.',
  'Bellatrix':'Una estrella azul a unos 250 años luz, el hombro de Orión. Su nombre significa "la guerrera".',
  'Alnilam':'La estrella del medio de las Tres Marías, una supergigante azul a unos 2.000 años luz.',
  'Alnitak':'Una de las Tres Marías, a unos 1.200 años luz. Muy cerca está la nebulosa Cabeza de Caballo, que solo se ve en fotos.',
  'Mintaka':'Una de las Tres Marías, a unos 1.200 años luz. Está casi justo sobre el ecuador celeste: sale exactamente por el este.',
  'Estrella Polar':'La estrella que marca el norte celeste, a unos 430 años luz. Desde Argentina no se ve: queda bajo el horizonte norte.',
  'M42':'La Nebulosa de Orión, a unos 1.300 años luz: una nube enorme de gas donde están naciendo estrellas. Se ve a simple vista como una mancha debajo de las Tres Marías.',
  'M31':'La galaxia de Andrómeda, a 2,5 millones de años luz: lo más lejano que se ve a simple vista. Tiene más de un billón de estrellas y algún día chocará con la Vía Láctea.',
  'M45':'Las Pléyades o "Siete Cabritas", a unos 440 años luz: un cúmulo de estrellas jóvenes y azules. A simple vista se ven 6 o 7; con binoculares, decenas.',
  'M44':'El Pesebre, un cúmulo de estrellas a unos 600 años luz. A simple vista es una manchita; con binoculares se ve lleno de estrellas.',
  'M8':'La Nebulosa de la Laguna, a unos 4.000 años luz, en Sagitario: una nube de gas donde se forman estrellas. Con binoculares se ve en cielos oscuros.',
  'M7':'El Cúmulo de Ptolomeo, a unos 980 años luz, cerca del aguijón del Escorpión. Ya lo describió Ptolomeo hace casi 2.000 años.',
  'M13':'El gran cúmulo globular de Hércules: unas 300.000 estrellas viejas apretadas en una bola, a 22.000 años luz.',
  'M22':'Un cúmulo globular brillante en Sagitario, a 10.000 años luz. Desde el sur se ve alto y con binoculares parece una bolita de algodón.',
  'M104':'La Galaxia del Sombrero, a 30 millones de años luz: la vemos de costado, con una franja oscura de polvo que parece el ala de un sombrero.',
  'M83':'La Galaxia del Molinillo Austral, a 15 millones de años luz: una espiral que vemos de frente.',
  'M1':'La Nebulosa del Cangrejo: los restos de una estrella que explotó en el año 1054. Astrónomos chinos la vieron brillar de día durante semanas.'
};
const MTYPE={'Cúmulo globular':'Un cúmulo globular: cientos de miles de estrellas muy viejas agrupadas en forma de bola, en las afueras de la Vía Láctea.',
  'Cúmulo abierto':'Un cúmulo abierto: un grupo de estrellas jóvenes que nacieron juntas de la misma nube de gas.',
  'Galaxia':'Una galaxia: un sistema de miles de millones de estrellas, tan lejano que su luz salió hace millones de años.',
  'Nebulosa planetaria':'Una nebulosa planetaria: la cáscara de gas que expulsó una estrella como el Sol al final de su vida.',
  'Región de formación estelar':'Una nube de gas y polvo donde están naciendo estrellas nuevas.',
  'Remanente de supernova':'Los restos de una estrella que explotó como supernova.'};
const FOC={key:null,since:0,shownKey:null,lostT:0,dismissed:null,el:null,cv:null,c:null,o:null,t0:0,wiki:{}};
function rlFocKey(o){if(!o)return null;return o.kind==='small'?'sm:'+o.b.id:objKey(o)}
function rlWiki(title,check){
  if(FOC.wiki[title])return FOC.wiki[title];const W2=FOC.wiki[title]={state:'loading',text:''};
  fetch('https://es.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(title.replace(/ /g,'_'))).then(r=>r.ok?r.json():Promise.reject()).then(j=>{
    if(j.type!=='standard'||!j.extract||(check&&!check.test(j.extract)))throw 0;
    const ss=j.extract.match(/[^.!?]+[.!?]+/g)||[j.extract];let t='';for(const x of ss){if((t+x).length>320&&t)break;t+=x}
    W2.text=t.trim();W2.state='ok';W2.url=j.content_urls&&j.content_urls.mobile?j.content_urls.mobile.page:'';rlFocText();
  }).catch(()=>{W2.state='err';rlFocText()});
  return W2;
}
function rlFocInfo(o){
  const aa=v2altaz(o.enu);let title='',sub='',text='',wiki=null;
  if(o.kind==='star'){const s=o.s;title=s.name||s.des||'Estrella';sub=`Estrella · magnitud ${s.mag.toFixed(1)} · ${consOf(s.v)}`;
    text=DESC[s.name];if(!text&&s.name){wiki=rlWiki(s.name,/estrella|sistema estelar/i);if(wiki.state==='err')wiki=rlWiki(s.name+' (estrella)',/estrella/i)}
    if(!text&&!s.name)text=`Una estrella de magnitud ${s.mag.toFixed(1)} en la constelación de ${consOf(s.v)}. Aunque se aumente con un telescopio, se ve como un punto: está demasiado lejos.`}
  else if(o.kind==='planet'){title=o.pl.n;sub=`Planeta · a ${(o.dist*149.6).toFixed(0)} millones de km`;text=DESC[o.pl.id]}
  else if(o.kind==='moon'){title='Luna';sub=`${(o.illum*100).toFixed(0)}% iluminada · ${phaseName(o.illum,moonWaxing())}`;text=DESC.luna}
  else if(o.kind==='sun'){title='Sol';sub='⚠️ Nunca lo mires directamente';text=DESC.sol}
  else if(o.kind==='mes'){const m=o.m;title=m.id+(m.alt?' · '+m.alt:'');sub=`${m.type} · magnitud ${m.mag}`;text=DESC[m.id];
    if(!text){wiki=rlWiki('Objeto Messier '+m.id.slice(1)+'');if(wiki.state==='err')wiki=rlWiki(m.id);if(wiki.state==='err')text=MTYPE[m.type]||''}}
  else if(o.kind==='small'){title=o.b.n;sub=`${o.b.t} · magnitud ${o.pos.mag.toFixed(1)}`;text=o.b.comet?'Un cometa: una bola de hielo y polvo que, al acercarse al Sol, larga una cola que siempre apunta en dirección contraria al Sol.':'Un asteroide del cinturón entre Marte y Júpiter, restos de la formación del sistema solar.'}
  if(!text&&wiki)text=wiki.state==='ok'?wiki.text:wiki.state==='loading'?'Buscando la descripción…':(o.kind==='mes'?MTYPE[o.m.type]||'':'');
  const pos=`${aa.alt.toFixed(0)}° de altura hacia el ${dirName(aa.az)}`;
  return{title,sub,text,pos,src:wiki&&wiki.state==='ok'?wiki.url:''};
}
function rlFocBuild(){
  const d=document.createElement('div');d.id='focusCard';
  d.style.cssText='position:fixed;left:8px;right:8px;bottom:86px;max-width:560px;margin:0 auto;z-index:7;display:none;gap:10px;align-items:flex-start;background:rgba(10,14,32,.94);border:1px solid rgba(255,204,85,.55);border-radius:16px;padding:10px;color:#e8ecff;font:14px/1.35 system-ui;box-shadow:0 6px 24px rgba(0,0,0,.5);opacity:0;transform:translateY(12px);transition:opacity .25s,transform .25s';
  d.innerHTML='<canvas id="focCv" style="position:static;inset:auto;display:block;width:112px;height:112px;flex:0 0 112px;border-radius:50%"></canvas><div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;gap:6px"><b id="focTitle" style="font-size:16px;color:#ffd27a"></b><button id="focX" style="background:none;border:0;color:#aab;font-size:18px;line-height:1;padding:0 4px">✕</button></div><div id="focSub" style="font-size:12px;color:#aab3d6;margin:2px 0 4px"></div><div id="focText" style="font-size:13px;max-height:7.2em;overflow:auto"></div><div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><button class="tbtn" id="focScope">🔭 Telescopio</button><button class="tbtn" id="focSpeak">🔊 Escuchar</button><button class="tbtn" id="focAI">🤖 Más</button></div></div>';
  document.body.appendChild(d);FOC.el=d;FOC.cv=d.querySelector('#focCv');const dpr=Math.min(devicePixelRatio||1,2);FOC.cv.width=FOC.cv.height=112*dpr;FOC.c=FOC.cv.getContext('2d');FOC.c.scale(dpr,dpr);
  $('focX').onclick=()=>{FOC.dismissed=FOC.shownKey;rlFocHide()};
  $('focScope').onclick=()=>{const o=FOC.o;rlFocHide();FOC.dismissed=rlFocKey(o);if(o.kind!=='small')openScope(o);else showInfo(o)};
  $('focSpeak').onclick=()=>{const i=rlFocInfo(FOC.o);speak(`${i.title}. ${i.text}`)};
  $('focAI').onclick=()=>{const i=rlFocInfo(FOC.o);FOC.dismissed=FOC.shownKey;rlFocHide();openAI(`Contame más sobre ${i.title}: qué es, curiosidades y cómo verlo mejor desde acá.`)};
}
function rlFocText(){if(!FOC.shownKey||!FOC.o)return;const i=rlFocInfo(FOC.o);$('focTitle').textContent=i.title;$('focSub').textContent=i.sub+' · '+i.pos;
  $('focText').innerHTML=esc(i.text)+(i.src?` <a href="${i.src}" target="_blank" rel="noopener" style="color:#8fb4ff;font-size:11px">Wikipedia</a>`:'');}
function rlFocShow(o){
  if(!FOC.el)rlFocBuild();FOC.o=o;FOC.shownKey=rlFocKey(o);FOC.t0=performance.now();FOC.lostT=0;FOC.subT=0;
  rlFocText();FOC.el.style.display='flex';requestAnimationFrame(()=>{FOC.el.style.opacity='1';FOC.el.style.transform='none'});
  $('focScope').style.display=o.kind==='small'?'none':'';
  try{navigator.vibrate&&navigator.vibrate(25)}catch(e){}
}
function rlFocHide(){if(!FOC.shownKey)return;FOC.shownKey=null;if(FOC.el){FOC.el.style.opacity='0';FOC.el.style.transform='translateY(12px)';setTimeout(()=>{if(!FOC.shownKey)FOC.el.style.display='none'},260)}}
function RLfocus(o,aiming){
  const busy=$('info').style.display==='block'||[...document.querySelectorAll('.panel')].some(p=>p.style.display==='block');
  if(busy)$('scopeBtn').style.display='none';
  if(!S.layers.autoFocus||!aiming||SC.open||busy){rlFocHide();FOC.key=null;return}
  if(o&&o.enu){const a=v2altaz(o.enu);if(a.alt<RLhz(a.az)-0.3)o=null} // bajo el horizonte o detrás de las sierras: no
  const k=rlFocKey(o),now=performance.now();
  if(FOC.dismissed&&k!==FOC.dismissed)FOC.dismissed=null;
  if(k!==FOC.key){FOC.key=k;FOC.since=now}
  if(FOC.shownKey){
    if(k===FOC.shownKey){FOC.lostT=0;FOC.o=o}
    else{if(!FOC.lostT)FOC.lostT=now;if(now-FOC.lostT>900)rlFocHide()}
  }
  if(!FOC.shownKey&&k&&k!==FOC.dismissed&&now-FOC.since>1100)rlFocShow(o);
  if(FOC.shownKey){$('scopeBtn').style.display='none';rlFocDraw();if(now-(FOC.subT||0)>1000){FOC.subT=now;rlFocText()}}
}
function rlFocDraw(){ // vista ampliada con efecto de acercamiento
  const o=FOC.o,c=FOC.c,w=112,cx=56,cy=56;if(!o)return;
  const e=Math.min(1,(performance.now()-FOC.t0)/600),z=0.2+0.8*(1-Math.pow(1-e,3));
  const day=clamp((v2altaz(RL.sunE||[0,0,-1]).alt+10)/14,0,1)*(S.layers.day?1:0);
  c.clearRect(0,0,w,w);c.save();c.beginPath();c.arc(cx,cy,55,0,7);c.clip();
  const bg=c.createRadialGradient(cx,cy,0,cx,cy,56);bg.addColorStop(0,`rgb(${mixc([8,10,22],[90,140,210],day)})`);bg.addColorStop(1,`rgb(${mixc([2,3,8],[60,100,170],day)})`);c.fillStyle=bg;c.fillRect(0,0,w,w);
  const rn=rnd(rlFocKey(o));for(let i=0;i<40;i++){c.globalAlpha=(0.25+rn()*0.6)*(1-day);c.fillStyle='#fff';c.beginPath();c.arc(cx+(rn()-0.5)*110*z,cy+(rn()-0.5)*110*z,0.4+rn()*0.7,0,7);c.fill()}c.globalAlpha=1;
  const R=44*z;
  if(o.kind==='moon'){
    if(!drawPhoto(c,o,cx,cy,R,0,'disk')){c.fillStyle='#d9d5c8';c.beginPath();c.arc(cx,cy,R,0,7);c.fill()}
    const pm=project(o.enu),ps=RL.sunE?project(RLrefr(RL.sunE)):null;const ang=pm&&ps?Math.atan2(ps.x-pm.x,-(ps.y-pm.y)):0;
    phaseShadow(c,cx,cy,R,o.illum,ang);
  }else if(o.kind==='sun'){
    if(!drawPhoto(c,o,cx,cy,R,0,'disk')){const g=c.createRadialGradient(cx,cy,0,cx,cy,R);g.addColorStop(0,'#fff');g.addColorStop(0.85,'#ffe9a8');g.addColorStop(1,'#e8b860');c.fillStyle=g;c.beginPath();c.arc(cx,cy,R,0,7);c.fill()}
  }else if(o.kind==='planet'){
    const id=o.pl.id,ok=id==='sat'?drawPhoto(c,o,cx,cy,R*0.95,0,'screen'):drawPhoto(c,o,cx,cy,R*(id==='jup'?0.9:0.8),0,'disk');
    if(!ok){c.fillStyle=o.pl.c;c.beginPath();c.arc(cx,cy,R*0.6,0,7);c.fill();if(id==='sat'){c.strokeStyle='rgba(230,215,170,.8)';c.lineWidth=3;c.beginPath();c.ellipse(cx,cy,R,R*0.3,-0.3,0,7);c.stroke()}}
  }else if(o.kind==='mes'){
    if(!drawPhoto(c,o,cx,cy,R*1.1,0,'screen')){const g=c.createRadialGradient(cx,cy,0,cx,cy,R*0.8);g.addColorStop(0,'rgba(220,230,255,.75)');g.addColorStop(1,'rgba(150,170,230,0)');c.fillStyle=g;c.beginPath();c.arc(cx,cy,R,0,7);c.fill()}
  }else if(o.kind==='star'){
    const col=o.s.col,t=performance.now()/1000,tw=1+0.12*Math.sin(t*9+o.s.i)+0.06*Math.sin(t*17+o.s.i*2);const r0=Math.max(3,(7-o.s.mag)*2.6)*z*tw;
    const g=c.createRadialGradient(cx,cy,0,cx,cy,r0*3.2);g.addColorStop(0,'#fff');g.addColorStop(0.18,col);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.arc(cx,cy,r0*3.2,0,7);c.fill();
    c.strokeStyle=col;c.globalAlpha=0.5;c.lineWidth=1;const L=r0*4.5;c.beginPath();c.moveTo(cx-L,cy);c.lineTo(cx+L,cy);c.moveTo(cx,cy-L);c.lineTo(cx,cy+L);c.stroke();c.globalAlpha=1;
  }else if(o.kind==='small'){
    if(o.b.comet){c.strokeStyle='rgba(190,230,255,.5)';c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(cx,cy);c.lineTo(cx+40*z,cy-30*z);c.stroke()}
    const g=c.createRadialGradient(cx,cy,0,cx,cy,10*z);g.addColorStop(0,'#eef');g.addColorStop(1,'rgba(200,220,255,0)');c.fillStyle=g;c.beginPath();c.arc(cx,cy,10*z,0,7);c.fill();
  }
  c.restore();c.strokeStyle='rgba(255,204,85,.7)';c.lineWidth=2;c.beginPath();c.arc(cx,cy,55,0,7);c.stroke();
}

// ---------- 12. Brújula precisa: declinación magnética (Modelo Magnético Mundial WMM2025, NOAA/BGS) ----------
const WMM={epoch:2025.0,c:[[1,0,-29351.8,0.0,12.0,0.0],[1,1,-1410.8,4545.4,9.7,-21.5],[2,0,-2556.6,0.0,-11.6,0.0],[2,1,2951.1,-3133.6,-5.2,-27.7],[2,2,1649.3,-815.1,-8.0,-12.1],[3,0,1361.0,0.0,-1.3,0.0],[3,1,-2404.1,-56.6,-4.2,4.0],[3,2,1243.8,237.5,0.4,-0.3],[3,3,453.6,-549.5,-15.6,-4.1],[4,0,895.0,0.0,-1.6,0.0],[4,1,799.5,278.6,-2.4,-1.1],[4,2,55.7,-133.9,-6.0,4.1],[4,3,-281.1,212.0,5.6,1.6],[4,4,12.1,-375.6,-7.0,-4.4],[5,0,-233.2,0.0,0.6,0.0],[5,1,368.9,45.4,1.4,-0.5],[5,2,187.2,220.2,0.0,2.2],[5,3,-138.7,-122.9,0.6,0.4],[5,4,-142.0,43.0,2.2,1.7],[5,5,20.9,106.1,0.9,1.9],[6,0,64.4,0.0,-0.2,0.0],[6,1,63.8,-18.4,-0.4,0.3],[6,2,76.9,16.8,0.9,-1.6],[6,3,-115.7,48.8,1.2,-0.4],[6,4,-40.9,-59.8,-0.9,0.9],[6,5,14.9,10.9,0.3,0.7],[6,6,-60.7,72.7,0.9,0.9],[7,0,79.5,0.0,-0.0,0.0],[7,1,-77.0,-48.9,-0.1,0.6],[7,2,-8.8,-14.4,-0.1,0.5],[7,3,59.3,-1.0,0.5,-0.8],[7,4,15.8,23.4,-0.1,0.0],[7,5,2.5,-7.4,-0.8,-1.0],[7,6,-11.1,-25.1,-0.8,0.6],[7,7,14.2,-2.3,0.8,-0.2],[8,0,23.2,0.0,-0.1,0.0],[8,1,10.8,7.1,0.2,-0.2],[8,2,-17.5,-12.6,0.0,0.5],[8,3,2.0,11.4,0.5,-0.4],[8,4,-21.7,-9.7,-0.1,0.4],[8,5,16.9,12.7,0.3,-0.5],[8,6,15.0,0.7,0.2,-0.6],[8,7,-16.8,-5.2,-0.0,0.3],[8,8,0.9,3.9,0.2,0.2],[9,0,4.6,0.0,-0.0,0.0],[9,1,7.8,-24.8,-0.1,-0.3],[9,2,3.0,12.2,0.1,0.3],[9,3,-0.2,8.3,0.3,-0.3],[9,4,-2.5,-3.3,-0.3,0.3],[9,5,-13.1,-5.2,0.0,0.2],[9,6,2.4,7.2,0.3,-0.1],[9,7,8.6,-0.6,-0.1,-0.2],[9,8,-8.7,0.8,0.1,0.4],[9,9,-12.9,10.0,-0.1,0.1],[10,0,-1.3,0.0,0.1,0.0],[10,1,-6.4,3.3,0.0,0.0],[10,2,0.2,0.0,0.1,-0.0],[10,3,2.0,2.4,0.1,-0.2],[10,4,-1.0,5.3,-0.0,0.1],[10,5,-0.6,-9.1,-0.3,-0.1],[10,6,-0.9,0.4,0.0,0.1],[10,7,1.5,-4.2,-0.1,0.0],[10,8,0.9,-3.8,-0.1,-0.1],[10,9,-2.7,0.9,-0.0,0.2],[10,10,-3.9,-9.1,-0.0,-0.0],[11,0,2.9,0.0,0.0,0.0],[11,1,-1.5,0.0,-0.0,-0.0],[11,2,-2.5,2.9,0.0,0.1],[11,3,2.4,-0.6,0.0,-0.0],[11,4,-0.6,0.2,0.0,0.1],[11,5,-0.1,0.5,-0.1,-0.0],[11,6,-0.6,-0.3,0.0,-0.0],[11,7,-0.1,-1.2,-0.0,0.1],[11,8,1.1,-1.7,-0.1,-0.0],[11,9,-1.0,-2.9,-0.1,0.0],[11,10,-0.2,-1.8,-0.1,0.0],[11,11,2.6,-2.3,-0.1,0.0],[12,0,-2.0,0.0,0.0,0.0],[12,1,-0.2,-1.3,0.0,-0.0],[12,2,0.3,0.7,-0.0,0.0],[12,3,1.2,1.0,-0.0,-0.1],[12,4,-1.3,-1.4,-0.0,0.1],[12,5,0.6,-0.0,-0.0,-0.0],[12,6,0.6,0.6,0.1,-0.0],[12,7,0.5,-0.1,-0.0,-0.0],[12,8,-0.1,0.8,0.0,0.0],[12,9,-0.4,0.1,0.0,-0.0],[12,10,-0.2,-1.0,-0.1,-0.0],[12,11,-1.3,0.1,-0.0,0.0],[12,12,-0.7,0.2,-0.1,-0.1]]};
function wmmDecl(glat,glon,altKm,year){ // grados; + = el norte magnético está al este del geográfico
  const N=12,a=6378.137,b=6356.7523142,re=6371.2,a2=a*a,b2=b*b,c2=a2-b2,a4=a2*a2,b4=b2*b2,c4=a4-b4;
  const dt=year-WMM.epoch,rlat=glat*D2R,rlon=glon*D2R,srlon=Math.sin(rlon),srlat=Math.sin(rlat),crlon=Math.cos(rlon),crlat=Math.cos(rlat);
  const srlat2=srlat*srlat,crlat2=crlat*crlat,q=Math.sqrt(a2-c2*srlat2),q1=altKm*q,q2=((q1+a2)/(q1+b2))**2;
  const ct=srlat/Math.sqrt(q2*crlat2+srlat2),st=Math.sqrt(1-ct*ct),r2=altKm*altKm+2*q1+(a4-c4*srlat2)/(q*q),r=Math.sqrt(r2);
  const d=Math.sqrt(a2*crlat2+b2*srlat2),ca=(altKm+d)/r,sa=c2*crlat*srlat/(r*d);
  const P=[],dP=[],sn=[],cn=[];for(let n=0;n<=N;n++){P.push(new Array(N+1).fill(0));dP.push(new Array(N+1).fill(0))}
  // Legendre semi-normalizados de Schmidt
  P[0][0]=1;dP[0][0]=0;
  for(let n=1;n<=N;n++)for(let m=0;m<=n;m++){
    if(n===m){P[n][m]=st*P[n-1][m-1];dP[n][m]=st*dP[n-1][m-1]+ct*P[n-1][m-1]}
    else if(n===1&&m===0){P[n][m]=ct*P[n-1][m];dP[n][m]=ct*dP[n-1][m]-st*P[n-1][m]}
    else{const k=((n-1)*(n-1)-m*m)/((2*n-1)*(2*n-3));
      if(m>n-2){P[n][m]=ct*P[n-1][m];dP[n][m]=ct*dP[n-1][m]-st*P[n-1][m]}
      else{P[n][m]=ct*P[n-1][m]-k*P[n-2][m];dP[n][m]=ct*dP[n-1][m]-st*P[n-1][m]-k*dP[n-2][m]}}}
  // normalización de Schmidt
  const S2=[];for(let n=0;n<=N;n++)S2.push(new Array(N+1).fill(0));S2[0][0]=1;
  for(let n=1;n<=N;n++){S2[n][0]=S2[n-1][0]*(2*n-1)/n;for(let m=1;m<=n;m++)S2[n][m]=S2[n][m-1]*Math.sqrt((n-m+1)*(m===1?2:1)/(n+m))}
  for(let m=0;m<=N;m++){sn[m]=Math.sin(m*rlon);cn[m]=Math.cos(m*rlon)}
  let br=0,bt=0,bp=0,bpp=0;const ar=re/r;let arn=ar*ar;
  for(let n=1;n<=N;n++){arn*=ar;
    for(let m=0;m<=n;m++){const row=WMM.c[(n*(n+1))/2-1+m];
      const g=(row[2]+dt*row[4])*S2[n][m],h=(row[3]+dt*row[5])*S2[n][m];
      const t=g*cn[m]+h*sn[m];
      br+=arn*(n+1)*t*P[n][m];bt-=arn*t*dP[n][m];
      if(st===0)continue;bp+=arn*m*(g*sn[m]-h*cn[m])*P[n][m]/st}}
  const bx=-bt*ca-br*sa,by=bp;
  return Math.atan2(by,bx)*R2D;
}
// ---------- Brújula: corrección automática, precisión e indicador ----------
const CMP={decl:0,key:'',acc:null,var:0,lastWarn:0,badSince:0,el:null,mode:'?'};
function rlDeclUpdate(){
  const y=2000+(S.jd-2451545)/365.25,k=S.lat.toFixed(2)+','+S.lon.toFixed(2)+','+y.toFixed(1);if(k===CMP.key)return;CMP.key=k;
  const yy=clamp(y,2025,2030);CMP.decl=wmmDecl(S.lat,S.lon,((TERR&&TERR.h0)||0)/1000,yy);
}
function rlCompassBuild(){
  const d=document.createElement('div');d.id='compassW';
  d.style.cssText='position:fixed;right:10px;top:calc(50% - 150px);width:62px;z-index:5;display:none;text-align:center;cursor:pointer;font:600 11px system-ui;color:#e8ecff';
  d.innerHTML='<svg viewBox="-32 -32 64 64" width="62" height="62" style="display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))"><circle r="30" fill="rgba(10,14,32,.85)" stroke="rgba(255,204,85,.6)" stroke-width="1.5"/><g id="cmpRose"><path d="M0,-25 L5,0 L0,4 L-5,0Z" fill="#ff5a5a"/><path d="M0,25 L5,0 L0,-4 L-5,0Z" fill="#dfe6ff"/><text y="-14" text-anchor="middle" font-size="8" fill="#fff" font-weight="700" transform="translate(0,-4)">N</text><text x="17" y="3" text-anchor="middle" font-size="7" fill="#aab3d6">E</text><text x="-17" y="3" text-anchor="middle" font-size="7" fill="#aab3d6">O</text><text y="24" text-anchor="middle" font-size="7" fill="#aab3d6">S</text></g><path d="M0,-31 L3,-26 L-3,-26Z" fill="#ffcc55"/><circle id="cmpDot" cx="22" cy="-22" r="4" fill="#5dff9a" stroke="#0a0e20"/></svg><div id="cmpTxt" style="margin-top:2px;text-shadow:0 1px 3px #000"></div>';
  document.body.appendChild(d);CMP.el=d;d.onclick=rlCompassPanel;
}
function rlAccStatus(){
  if(CMP.mode==='rel')return{c:'#ff5a5a',t:'sin brújula',n:'Tu celular no informa el norte magnético: solo detecta los giros. Calibrá con una estrella.'};
  const a=CMP.acc;if(a==null)return{c:'#aab3d6',t:'midiendo…',n:'Todavía estoy midiendo la precisión.'};
  if(a<6)return{c:'#5dff9a',t:'buena',n:`Precisión estimada: ±${Math.max(1,Math.round(a))}°.`};
  if(a<15)return{c:'#ffcc55',t:'regular',n:`Precisión estimada: ±${Math.round(a)}°. Mové el celular dibujando un 8 en el aire para mejorarla.`};
  return{c:'#ff5a5a',t:'mala',n:`Precisión estimada: ±${Math.round(a)}°. Puede haber metal o imanes cerca (funda con imán, rejas, auto). Alejate y dibujá un 8 en el aire.`};
}
function RLcompassTick(){
  if(!CMP.el)rlCompassBuild();rlDeclUpdate();
  if(!S.sensor){CMP.el.style.display='none';return}
  CMP.el.style.display='block';
  const h=norm360(v2altaz(camF).az);
  $('cmpRose').setAttribute('transform',`rotate(${(-h).toFixed(1)})`);
  const st=rlAccStatus();$('cmpDot').setAttribute('fill',st.c);
  const txt=`${Math.round(h)}° ${dirName(h)}`;if($('cmpTxt').textContent!==txt)$('cmpTxt').textContent=txt;
  // aviso automático si la brújula anda mal un rato
  const now=performance.now();
  if(CMP.acc!=null&&CMP.acc>=15){if(!CMP.badSince)CMP.badSince=now;if(now-CMP.badSince>4000&&now-CMP.lastWarn>120000){CMP.lastWarn=now;toast('🧭 La brújula está imprecisa. Mové el celular dibujando un 8 en el aire unos segundos, y alejate de metales o imanes.',6000)}}
  else CMP.badSince=0;
}
function rlCompassPanel(){
  const st=rlAccStatus(),D=CMP.decl,h=norm360(v2altaz(camF).az);
  const html=`<b>🧭 Brújula</b><br>Apuntás a <b>${Math.round(h)}° (${dirName(h)})</b> del norte geográfico.<br><br>
  <b>Declinación magnética:</b> en tu ubicación el norte de la brújula está <b>${Math.abs(D).toFixed(1).replace('.',',')}° al ${D<0?'oeste':'este'}</b> del norte verdadero. La app lo corrige sola con el Modelo Magnético Mundial 2025.<br><br>
  <b>Estado:</b> <span style="color:${st.c}">● ${st.t}</span><br>${st.n}
  ${S.azOffset?`<br><br>Además tenés una corrección manual de ${(((S.azOffset+540)%360)-180).toFixed(1).replace('.',',')}°.`:''}
  <div class="row" style="margin-top:8px;flex-wrap:wrap;gap:6px"><button class="pbtn acc" id="cmpCal">🎯 Calibrar con una estrella</button>${S.azOffset?'<button class="tbtn" id="cmpReset">Quitar corrección manual</button>':''}</div>
  <p style="font-size:12px;color:var(--dim);margin-top:8px">Para que sea más precisa: sacá la funda si tiene imán, alejate de autos y rejas, y mové el celular dibujando un 8 en el aire.</p>`;
  $('infoBody').innerHTML=html;$('info').style.display='block';
  $('cmpCal').onclick=()=>{$('info').style.display='none';startCalib()};
  if($('cmpReset'))$('cmpReset').onclick=()=>{S.azOffset=0;LS.set('azOff',0);$('info').style.display='none';toast('Listo: se quitó la corrección manual',2500)};
}
