// Kartenerkennung ohne Netz: Bildausschnitt -> GW x GH Farbfelder -> Projektion auf DIM Werte -> ähnlichste Karte (Gegenstück zu scan/feat.py)
// GEMEINSAME DATEI von CardVault (goat-karten) und Catchblock: in beiden Repositories Byte für Byte gleich. Änderungen immer unverändert in das andere kopieren
// und in beiden sw.js die Version hochzählen. Alles, was je App verschieden ist, steht in scan.js (scanData).
// D: {gh: Zeilen im Raster, asp: Breite/Höhe der Karte, W:Int16Array N*DIM, ws:Float32Array DIM (Skalierung), mu:Float32Array N, R:Int8Array n*DIM, own:Int32Array n (Karte)}
function scanCore(D){
  const GW=20,GH=D.gh,N=GW*GH*4,DIM=D.ws.length,n=D.own.length,S=3;
  const PW=GW+4,yy=new Float32Array(PW*(GH+4)),acc=new Float32Array(GW*GH*3),f=new Float32Array(N),W=new Float32Array(D.W.length),rn=new Float32Array(n),rc=new Float32Array(n),CD=32;// grobe Suche nur mit den ersten (stärksten) 32 Werten
  for(let i=0;i<N;i++)for(let k=0;k<DIM;k++)W[i*DIM+k]=D.W[i*DIM+k]*D.ws[k];
  for(let i=0;i<n;i++){let s=0;for(let k=0;k<DIM;k++){const v=D.R[i*DIM+k];s+=v*v}rn[i]=1/Math.sqrt(s||1);s=0;for(let k=0;k<CD;k++){const v=D.R[i*DIM+k];s+=v*v}rc[i]=1/Math.sqrt(s||1)}
  const LOG=new Float32Array(272);for(let i=0;i<272;i++)LOG[i]=Math.log(i+16);
  const ln=v=>{const i=v|0;return LOG[i]+(LOG[i+1]-LOG[i])*(v-i)};
  // Ecken q=[x0,y0,x1,y1,x2,y2,x3,y3] (oben links, oben rechts, unten rechts, unten links) in Pixeln von im={data,width,height}
  function feat(im,q,out,nd=DIM){const d=im.data,w=im.width,h=im.height,[x0,y0,x1,y1,x2,y2,x3,y3]=q;
    const sx=x0-x1+x2-x3,sy=y0-y1+y2-y3,dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2,den=dx1*dy2-dx2*dy1,g=(sx*dy2-dx2*sy)/den,hh=(dx1*sy-sx*dy1)/den;
    const a=x1-x0+g*x1,b=x3-x0+hh*x3,c=x0,dd=y1-y0+g*y1,e=y3-y0+hh*y3,ff=y0;
    const m=[0,0,0];let p=0;
    for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){let r=0,gr=0,bl=0;
      for(let j=0;j<S;j++)for(let i=0;i<S;i++){const u=(gx+(i+.5)/S)/GW,v=(gy+(j+.5)/S)/GH,z=g*u+hh*v+1;
        let x=(a*u+b*v+c)/z|0,y=(dd*u+e*v+ff)/z|0;x=x<0?0:x>=w?w-1:x;y=y<0?0:y>=h?h-1:y;const o=(y*w+x)*4;r+=d[o];gr+=d[o+1];bl+=d[o+2]}
      const t=S*S;r=ln(r/t);gr=ln(gr/t);bl=ln(bl/t);acc[p]=bl;acc[p+1]=gr;acc[p+2]=r;m[0]+=bl;m[1]+=gr;m[2]+=r;p+=3}
    const cells=GW*GH;m[0]/=cells;m[1]/=cells;m[2]/=cells;let ss=0;
    for(let c=0;c<cells;c++){const i=c*3,j=c*4,bl=acc[i]-m[0],gr=acc[i+1]-m[1],r=acc[i+2]-m[2],y=(bl+gr+r)/3;f[j]=y;f[j+1]=r-y;f[j+2]=bl-y;ss+=y*y}
    for(let y=0;y<GH+4;y++)for(let x=0;x<PW;x++){const a=x<2?0:x>GW+1?GW-1:x-2,b=y<2?0:y>GH+1?GH-1:y-2;yy[y*PW+x]=f[(b*GW+a)*4]}
    const s=1/(Math.sqrt(ss/cells)+1e-3);
    for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){let a=0,b=0;for(let j=0;j<5;j++)for(let i=0,o=(y+j)*PW+x;i<5;i++){const v=yy[o+i];a+=v;b+=v*v}a/=25;b=b/25-a*a;
      const o=(y*GW+x)*4;f[o+3]=(f[o]-a)/(Math.sqrt(b>0?b:0)+.04);f[o]*=s;f[o+1]*=s;f[o+2]*=s}
    out.fill(0);
    for(let i=0;i<N;i++){let v=f[i];v=(v<-4?-4:v>4?4:v)-D.mu[i];const o=i*DIM;for(let k=0;k<nd;k++)out[k]+=v*W[o+k]}
    let t=0;for(let k=0;k<nd;k++)t+=out[k]*out[k];t=1/Math.sqrt(t||1);for(let k=0;k<nd;k++)out[k]*=t;return out}
  const coarse=o=>{let m=-9;for(let i=0,b=0;i<n;i++,b+=DIM){let s=0;for(let k=0;k<CD;k++)s+=o[k]*D.R[b+k];s*=rc[i];if(s>m)m=s}return m};
  const sim=(o,i)=>{let s=0;const b=i*DIM;for(let k=0;k<DIM;k++)s+=o[k]*D.R[b+k];return s*rn[i]};
  // Die m ähnlichsten Einträge
  function top(o,m,L){const r=[];let lo=-9;for(let j=0,e=L?L.length:n;j<e;j++){const i=L?L[j]:j,s=sim(o,i);if(r.length<m||s>lo){let a=r.length;while(a&&r[a-1][0]<s)a--;r.splice(a,0,[s,i]);if(r.length>m)r.pop();lo=r[r.length-1][0]}}return r}
  const tmp=new Float32Array(DIM);
  // box=[x,y,w,h]: wo die Karte ungefähr liegt. Ergebnis: [{id,s}], beste zuerst, je Karte nur einmal
  function find(im,box,hint){const [bx,by,bw,bh]=box;let hy=[];
    if(hint){const t=top(feat(im,hint,tmp),40);if(t[0][0]>.7)hy=[[t[0][0],hint,t]]}// Karte liegt noch wie im letzten Bild: Suche sparen
    if(!hy.length){
    for(const sc of [.88,.94,1,1.06])for(const an of [-.05,0,.05])for(const dx of [-.04,0,.04])for(const dy of [-.03,0,.03]){
      const w=bw*sc/2,h=bh*sc/2,x=bx+bw/2+dx*bw,y=by+bh/2+dy*bh,c=Math.cos(an),z=Math.sin(an),q=[];
      for(const [u,v] of [[-w,-h],[w,-h],[w,h],[-w,h]])q.push(x+u*c-v*z,y+u*z+v*c);
      hy.push([coarse(feat(im,q,tmp,CD)),q])}
    hy.sort((a,b)=>b[0]-a[0]);hy.length=10;for(const h of hy){h[2]=top(feat(im,h[1],tmp),40);h[0]=h[2][0][0]}}
    hy.sort((a,b)=>b[0]-a[0]);const L=new Set();hy.slice(0,5).forEach(h=>h[2].forEach(t=>L.add(t[1])));const list=[...L];
    let best=null;
    for(const [s0,q0] of hy.slice(0,2)){let q=q0,s=s0;
      for(const st of [.03,.015,.008]){const X=st*bw,Y=st*bh,mv=[];
        for(let i=0;i<4;i++){for(const v of [-X,X]){const m=[0,0,0,0,0,0,0,0];m[i*2]=v;mv.push(m)}for(const v of [-Y,Y]){const m=[0,0,0,0,0,0,0,0];m[i*2+1]=v;mv.push(m)}}
        for(const v of [-X,X]){mv.push([v,0,v,0,v,0,v,0],[v,0,v,0,0,0,0,0],[v,0,0,0,0,0,v,0],[0,0,v,0,v,0,0,0],[0,v,0,-v,0,-v,0,v].map((z,i)=>i%2?z*.5:0),
          [0,v,0,v,0,v,0,v],[v,v,-v,v,-v,-v,v,-v],[0,v,0,v,0,0,0,0],[0,0,0,0,0,v,0,v],[v,-v*D.asp,v,v*D.asp,-v,v*D.asp,-v,-v*D.asp])}
        for(let it=0;it<2;it++){let moved=false;for(const m of mv){const c=q.map((z,i)=>z+m[i]),t=top(feat(im,c,tmp),1,list)[0][0];if(t>s+.002){s=t;q=c;moved=true}}if(!moved)break}}
      if(!best||s>best.s)best={s,q}}
    const seen=new Set(),res=[];for(const [s,i] of top(feat(im,best.q,tmp),40)){const id=D.own[i];if(!seen.has(id)){seen.add(id);res.push({id,s,i})}}
    res.q=best.q;return res}
  return {feat,top,find,DIM}}
