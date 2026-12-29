// WebGL scene renderer. Static world chunks are generated once and culled by distance.
const RiftRender = (() => {
  let lastCameraState=null;
  const W=RiftWorld,sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d)};
  const add=(a,b)=>a.map((v,i)=>v+b[i]),scale=(a,n)=>a.map(v=>v*n);
  function look(eye,at){
    const z=norm(sub(eye,at)),x=norm(cross([0,1,0],z)),y=cross(z,x);
    return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];
  }
  function perspective(aspect){
    const f=1/Math.tan(Math.PI/7.2),n=.12,far=480;
    return [f/aspect,0,0,0,0,f,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0];
  }
  function ortho(l,r,b,t,n,f){
    return [2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,
      -(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1];
  }
  // A tileable, single-channel texture keeps material detail small and mipmapped.
  function detailPixels(size=128){
    const data=new Uint8Array(size*size);
    function hash(x,y){let n=Math.imul(x+71,374761393)+Math.imul(y+29,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
    function noise(x,y,period){
      const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,s=u*u*(3-2*u),t=v*v*(3-2*v);
      const h=(i,j)=>hash((i+period)%period,(j+period)%period);
      return (h(a,b)*(1-s)+h(a+1,b)*s)*(1-t)+(h(a,b+1)*(1-s)+h(a+1,b+1)*s)*t;
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x/size,v=y/size;
      data[y*size+x]=Math.round(255*(noise(u*4,v*4,4)*.45+noise(u*16,v*16,16)*.3+
        noise(u*64,v*64,64)*.17+hash(x,y)*.08));
    }
    return data;
  }
  const stats={calls:0,triangles:0,gpuBytes:0,chunks:0,poseBytes:0,buildMs:0};
  class Mesh {
    constructor(){this.v=[]}
    tri(a,b,c,col){
      const n=norm(cross(sub(b,a),sub(c,a)));
      for(const p of [a,b,c])this.v.push(...p,...n,...col);
    }
    quad(a,b,c,d,col){this.tri(a,b,c,col);this.tri(a,c,d,col)}
    triColors(a,b,c,ca,cb,cc){
      const n=norm(cross(sub(b,a),sub(c,a)));
      this.v.push(...a,...n,...ca,...b,...n,...cb,...c,...n,...cc);
    }
    box(x,y,z,w,h,d,col){
      const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2];
      const up=p=>[p[0],p[1]+h,p[2]],A=up(a),B=up(b),C=up(c),E=up(e);
      this.quad(a,A,B,b,col);this.quad(b,B,C,c,col);this.quad(c,C,E,e,col);this.quad(e,E,A,a,col);this.quad(A,E,C,B,col);
    }
    cone(x,y,z,r,h,col,n=7,top=0){
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
        this.quad([x+r*Math.cos(b),y,z+r*Math.sin(b)],[x+r*Math.cos(a),y,z+r*Math.sin(a)],
          [x+top*Math.cos(a),y+h,z+top*Math.sin(a)],[x+top*Math.cos(b),y+h,z+top*Math.sin(b)],col);
      }
    }
    orb(x,y,z,rx,ry,rz,col,n=8,rows=5){
      const p=(i,j)=>{const a=i*2*Math.PI/n,b=-Math.PI/2+j*Math.PI/rows;
        return [x+rx*Math.cos(b)*Math.cos(a),y+ry*Math.sin(b),z+rz*Math.cos(b)*Math.sin(a)]};
      for(let j=0;j<rows;j++)for(let i=0;i<n;i++)this.quad(p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j),col);
    }
    tube(a,b,r,s,col,n=7){
      const axis=norm(sub(b,a)),u=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u);
      const p=(o,rad,i)=>add(o,scale(add(scale(u,Math.cos(i*2*Math.PI/n)),scale(v,Math.sin(i*2*Math.PI/n))),rad));
      for(let i=0;i<n;i++)this.quad(p(a,r,i),p(a,r,i+1),p(b,s,i+1),p(b,s,i),col);
    }
    gem(x,y,z,r,h,col){
      for(let i=0;i<5;i++){
        const a=i*2*Math.PI/5,b=(i+1)*2*Math.PI/5,p=[x+r*Math.cos(a),y,z+r*Math.sin(a)],q=[x+r*Math.cos(b),y,z+r*Math.sin(b)];
        this.tri(q,p,[x,y+h,z],col);this.tri(p,q,[x,y-h*.65,z],col);
      }
    }
    disc(x,y,z,rx,rz,col,n=12){
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
        this.tri([x,y,z],[x+rx*Math.cos(b),y,z+rz*Math.sin(b)],[x+rx*Math.cos(a),y,z+rz*Math.sin(a)],col);
      }
    }
  }
  const stone=[.49,.54,.55],wood=[.38,.23,.17],trim=[.88,.72,.43],roof=[.16,.37,.48];
  const house=RiftArchitecture.house;
  function shrub(m,x,y,z,r,h,seed,lod=0){
    const colors=[[.27,.49,.28],[.36,.55,.29],[.39,.58,.32]];
    for(let j=0;j<(lod?1:3);j++){
      const a=j*2.4+seed,xx=x+Math.cos(a)*r*.38,zz=z+Math.sin(a)*r*.38,
        rr=r*(j===0?.86:.65),hh=h*(j===0?1:.77),n=lod?5:6,col=colors[(seed+j)%3];
      const edge=i=>{const t=i*2*Math.PI/n,k=1+.12*Math.sin(i*2.1+seed);
        return [xx+Math.cos(t)*rr*k,y+hh*.42,zz+Math.sin(t)*rr*k];};
      for(let i=0;i<n;i++){
        const p=edge(i),q=edge(i+1);
        m.tri(q,p,[xx,y+hh,zz],col);
        m.tri(p,q,[xx,y,zz],[col[0]*.82,col[1]*.84,col[2]*.85]);
      }
    }
  }
  function tree(m,t,local=false){
    const {x,z,h,r,kind}=t,y=local?0:W.height(x,z),c=kind?[.42,.63,.44]:[.19,.49,.35];
    m.disc(x,y+.035,z,r*1.3,r*.95,[.25,.41,.27],9);
    m.cone(x,y-.2,z,.29,h*.53,wood,7,.13);
    if(kind){
      for(let i=0;i<5;i++){
        const a=i*Math.PI*2/5,dx=Math.cos(a)*r*.57,dz=Math.sin(a)*r*.57,yy=y+h*(.68+(i%2)*.08);
        m.tube([x,y+h*.32,z],[x+dx,yy,z+dz],.12,.055,wood,5);
        m.orb(x+dx,yy,z+dz,r*.63,h*.22,r*.63,i%2?[.48,.66,.43]:c,7,4);
      }
      m.orb(x,y+h*.86,z,r*.65,h*.2,r*.65,[.51,.69,.46],8,4);
    }else{
      for(let i=0;i<4;i++){
        const rad=r*(1-i*.19),yy=y+h*(.24+i*.17);
        m.cone(x,yy,z,rad,h*.34,i%2?[.24,.53,.37]:c,8,.04);
      }
    }
  }
  function terrainChunk(cx,cz,size,instanced=false,lod=0){
    const m=new Mesh(),step=lod>=2?8:lod?4:2,points=new Map(),colors=new Map();
    const pt=(x,z)=>{
      const key=x+","+z;if(!points.has(key))points.set(key,[x,W.height(x,z),z]);return points.get(key);
    };
    for(let x=cx;x<cx+size;x+=step)for(let z=cz;z<cz+size;z+=step){
      const a=pt(x,z),b=pt(x+step,z),c=pt(x+step,z+step),d=pt(x,z+step);
      const color=p=>{
        const key=p[0]+","+p[2];if(colors.has(key))return colors.get(key);
        const n=W.noise(p[0]*.045,p[2]*.045),v=W.noise(p[0]*.16,p[2]*.16)*.025,h=p[1];
        const col=h>18?[.47+v,.51+v,.48+v]:h<.4?[.54+v,.55+v,.37+v]:
          [.27+n*.13+v,.49+n*.14+v,.29+n*.075+v];
        colors.set(key,col);return col;
      };
      m.triColors(a,d,b,color(a),color(d),color(b));m.triColors(b,d,c,color(b),color(d),color(c));
    }
    // Clip road edges to the distance field to avoid stair-stepped paving.
    const rs=lod?2:1,roadPoints=new Map();
    function roadPoint(x,z){
      const key=x+","+z;
      if(!roadPoints.has(key))roadPoints.set(key,[x,z,1.92+W.noise(x*.4,z*.4)*.14-W.roadDistance(x,z)]);
      return roadPoints.get(key);
    }
    function roadTri(vertices,col){
      const poly=[];
      for(let i=0;i<3;i++){
        const a=vertices[i],b=vertices[(i+1)%3];
        if(a[2]>=0)poly.push(a);
        if((a[2]>=0)!==(b[2]>=0)){
          const t=a[2]/(a[2]-b[2]);
          poly.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,0]);
        }
      }
      const p=poly.map(([x,z])=>[x,W.ground(x,z)+.085,z]);
      for(let i=1;i+1<p.length;i++)m.tri(p[0],p[i],p[i+1],col);
    }
    for(let x=cx;x<cx+size;x+=rs)for(let z=cz;z<cz+size;z+=rs){
      const dist=W.roadDistance(x+rs/2,z+rs/2);
      if(dist<2.1+rs*.72){
        const a=roadPoint(x,z),b=roadPoint(x,z+rs),c=roadPoint(x+rs,z+rs),d=roadPoint(x+rs,z);
        const v=W.noise(x*.12,z*.12)*.035+W.hash(x,z)*.012,col=[.61+v,.54+v,.39+v];
        roadTri([a,b,c],col);roadTri([a,c,d],col);
      }
    }
    for(const t of W.trees)if(t.x>=cx&&t.x<cx+size&&t.z>=cz&&t.z<cz+size){
      if(instanced)m.disc(t.x,W.height(t.x,t.z)+.035,t.z,t.r*1.3,t.r*.95,[.25,.41,.27],9);
      else tree(m,t);
    }
    for(let i=0;i<W.houses.length;i++){
      const [x,z,w,d]=W.houses[i];if(x>=cx&&x<cx+size&&z>=cz&&z<cz+size){
        house(m,x,z,w,d,i,lod);
        if(lod<2)for(const s of [-1,1]){
          const xx=x+s*(w/2+.95),zz=z+s*d*.23;
          if(!W.blocked(xx,zz,.35)&&W.roadDistance(xx,zz)>2.5&&W.riverDist(xx,zz)>6)
            shrub(m,xx,W.height(xx,zz),zz,.67,.7+W.hash(i,s)*.35,i+100+(s+1),lod);
        }
      }
    }
    // Grass tufts and flowering plants use deterministic placement.
    for(let i=0;i<(lod?0:320);i++){
      const x=cx+W.hash(cx+i*3,cz)*size,z=cz+W.hash(cz+i*7,cx+4)*size;
      if(W.roadDistance(x,z)<2.4||W.riverDist(x,z)<5||W.blocked(x,z,.1))continue;
      const y=W.height(x,z)+.01,h=.16+W.hash(x,z)*.28;
      const col=[.31,.55,.28];
      m.tri([x-.11,y,z],[x+.09,y,z],[x-.13,y+h,z+.03],col);
      m.tri([x,y,z-.09],[x,y,z+.09],[x+.09,y+h*.9,z],col);
      m.tri([x-.05,y,z],[x+.05,y,z],[x+.16,y+h*.78,z+.05],[.4,.63,.32]);
      m.tri([x-.04,y,z-.04],[x+.035,y,z-.04],[x-.04,y+h*.72,z-.15],[.45,.65,.34]);
      if(i%7===0)m.orb(x,y+h,z,.105,.1,.105,i%2?[.95,.68,.78]:[.93,.79,.35],5,3);
    }
    return m;
  }
  function buildChunk(x,z,size,instanced,lod){
    // Keep one GPU buffer per chunk, with four contiguous spatial ranges.
    // Their actual bounds include overhanging roofs and vegetation.
    const src=new Float32Array(terrainChunk(x,z,size,instanced,lod).v),counts=[0,0,0,0],
      bounds=Array.from({length:4},()=>({lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]}));
    const quadrant=i=>(src[i]>=x+size/2?1:0)+(src[i+2]>=z+size/2?2:0);
    for(let i=0;i<src.length;i+=27){const q=quadrant(i);counts[q]+=3;
      for(let v=0;v<3;v++)for(let k=0;k<3;k++){
        const n=src[i+v*9+k];bounds[q].lo[k]=Math.min(bounds[q].lo[k],n);bounds[q].hi[k]=Math.max(bounds[q].hi[k],n);}}
    let offset=0;const ranges=counts.map((count,q)=>{const start=offset;offset+=count;
      const {lo,hi}=bounds[q];return {start,count,center:count?lo.map((v,k)=>(v+hi[k])/2):[0,0,0],
        radius:count?Math.hypot(...hi.map((v,k)=>(v-lo[k])/2)):0};});
    const vertices=new Float32Array(src.length),cursor=ranges.map(r=>r.start*9);
    for(let i=0;i<src.length;i+=27){const q=quadrant(i);vertices.set(src.subarray(i,i+27),cursor[q]);cursor[q]+=27;}
    return {vertices,ranges};
  }
  function coarseTerrain(cx,cz,size){
    const m=new Mesh(),p=(x,z)=>[x,W.height(x,z),z];
    for(let x=cx;x<cx+size;x+=8)for(let z=cz;z<cz+size;z+=8){
      const a=p(x,z),b=p(x+8,z),c=p(x+8,z+8),d=p(x,z+8),h=(a[1]+b[1]+c[1]+d[1])/4,
        n=W.noise(x*.075,z*.075),col=h>18?[.48,.52,.49]:h<.4?[.56,.57,.39]:[.29+n*.13,.51+n*.14,.31+n*.075];
      m.tri(a,d,b,col);m.tri(b,d,c,col);
    }
    return m;
  }
  function roofCap(m,x,y,z,w,d,h,col){
    const peak=[x,y+h,z],corners=[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]];
    for(let i=0;i<4;i++)m.tri(corners[i],corners[(i+1)%4],peak,col);
  }
  function landmarks(){
    const m=new Mesh(),C=W.city,base=3.1,wall=[.65,.62,.52],cap=[.42,.45,.43],blue=[.19,.36,.46],gold=[.84,.68,.38];
    function wallPart(x,z,alongX,len){
      const w=alongX?len:3,d=alongX?3:len;
      m.box(x,base-1,z,w+1,2,d+1,cap);
      m.box(x,base+1,z,w,12,d,wall);
      m.box(x,base+12.4,z,w+.5,.65,d+.5,cap);
      for(let row=0;row<3;row++)m.box(x,base+3.1+row*3.1,z,w+.07,.11,d+.07,cap);
      const n=Math.floor(len/2.7);
      for(let i=0;i<n;i++){
        const t=-len/2+(i+.5)*len/n;
        m.box(x+(alongX?t:0),base+13,z+(alongX?0:t),alongX?1.3:3,.95,alongX?3:1.3,wall);
      }
    }
    for(const x of [C.left,C.right]){
      for(let z=-100;z<120;z+=10)wallPart(x,z+5,false,10);
    }
    for(let x=-90;x<90;x+=15)wallPart(x+7.5,120,true,15);
    wallPart(-51,-100,true,78);wallPart(51,-100,true,78);
    function tower(x,z,rad,ht){
      m.cone(x,base-1,z,rad+1.1,2,cap,10,rad+.65);
      m.cone(x,base+1,z,rad,ht,wall,10,rad*.94);
      m.cone(x,base+ht-1,z,rad*1.05,.7,cap,10,rad*1.05);
      m.cone(x,base+ht+1,z,rad*1.17,rad*1.45,blue,10,.05);
      m.gem(x,base+ht+rad*1.45+1,z,.35,.7,gold);
      for(let j=0;j<8;j++){
        const t=j*Math.PI/4,xx=x+Math.sin(t)*rad,zz=z+Math.cos(t)*rad;
        m.box(xx,base+ht*.56,zz,.55,1.65,.55,[.22,.27,.29]);
      }
    }
    for(const x of [C.left,C.right])for(const z of [-100,-40,20,80,120])tower(x,z,3.1,15);
    tower(-13,-100,6,19);tower(13,-100,6,19);
    m.box(0,base+10,-100,24,4,5.5,wall);
    m.box(0,base+13.8,-100,25,.7,6,cap);
    for(let x=-10;x<=10;x+=2.5)m.box(x,base+14.5,-100,1.3,1.1,5.4,wall);
    // Layered stone arch, open at street level.
    for(let i=0;i<9;i++){
      const a=i*Math.PI/8,x=Math.cos(a)*7,y=base+6+Math.sin(a)*4;
      m.box(x,y,-103,1.8,1.5,1.1,cap);
    }
    for(const x of [-7,7])m.box(x,base,-103,1.8,7,1.1,cap);
    // Carved gate masonry, inset tower windows and heraldic pennants.
    for(const tx of [-13,13]){
      for(let row=0;row<7;row++){
        const yy=base+1.3+row*2.35;
        m.cone(tx,yy,-100,6.05,.15,cap,10,6.05);
      }
      for(const side of [-1,1]){
        const zz=-100+side*5.9;
        m.box(tx,base+5,zz,2.15,4.1,.2,cap);
        m.box(tx,base+5.4,zz+side*.12,1.35,3.25,.12,blue);
        m.box(tx,base+6.8,zz+side*.2,1.4,.12,.12,gold);
        m.box(tx,base+10.2,zz,2.0,.18,.5,gold);
        const zf=-100+side*6.05;
        m.quad([tx-.72,base+13,zf],[tx+.72,base+13,zf],[tx+.72,base+10.8,zf],[tx,base+10.1,zf],[.49,.25,.39]);
        m.tri([tx-.72,base+10.8,zf],[tx,base+10.1,zf],[tx-.72,base+13,zf],[.49,.25,.39]);
        m.gem(tx,base+12,zf+side*.06,.22,.45,gold);
      }
    }
    // Palace courtyard, stepped terraces, central hall and flanking pavilions.
    m.box(0,base-.4,94,44,1,24,cap);
    for(let i=0;i<4;i++)m.box(0,base-.05+i*.2,80+i*.65,15-i*.4,.22,2.2,wall);
    m.box(0,base+.6,95,25,9,17,wall);
    m.box(0,base+9.5,95,27,.7,19,gold);
    roofCap(m,0,base+10.2,95,29,21,5,blue);
    m.box(0,base+13,95,10,4,9,wall);
    roofCap(m,0,base+17,95,13,12,5.5,blue);
    m.gem(0,base+22.6,95,.6,1.4,gold);
    for(const x of [-18,18]){
      tower(x,88,3.6,15);tower(x,102,3.2,13);
      m.box(x,base+.5,95,5,5,13,wall);
      roofCap(m,x,base+5.5,95,6,15,2.4,blue);
    }
    for(let x=-10;x<=10;x+=2.5){
      if(Math.abs(x)<2.6)continue;
      m.box(x,base+3,86.4,1.15,3.8,.4,cap);
      m.box(x,base+3.3,86.1,.65,3,.25,[.94,.76,.39]);
    }
    // Palace entrance, with carved columns and a circular rose window.
    m.box(0,base+.7,86.15,4.4,5.6,.55,[.25,.23,.22]);
    for(const s of [-1,1]){
      m.cone(s*2.65,base+.6,85.9,.48,6.1,wall,10,.35);
      m.cone(s*2.65,base+.6,85.9,.65,.45,gold,10,.58);
      m.box(s*2.65,base+6.4,85.9,1.05,.44,1.05,gold);
      m.box(s*.95,base+.9,85.8,1.7,4.8,.18,wood);
      m.box(s*.15,base+2.4,85.65,.1,.55,.14,gold);
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/12,b=(i+1)*Math.PI/12;
      m.quad([Math.cos(a)*2.25,base+5.9+Math.sin(a)*2.25,85.8],
        [Math.cos(b)*2.25,base+5.9+Math.sin(b)*2.25,85.8],
        [Math.cos(b)*2.8,base+5.9+Math.sin(b)*2.8,85.8],
        [Math.cos(a)*2.8,base+5.9+Math.sin(a)*2.8,85.8],gold);
    }
    for(const x of [-18,18]){
      m.cone(x,base+19,88,.18,4,gold,8,.07);
      m.gem(x,base+23,88,.35,.8,gold);
    }
    for(const z of W.crossings){
      const x=W.river(z);
      m.box(x,3.35,z,18,.45,4,wood);
      for(const side of [-1,1]){
        m.box(x,4.6,z+side*1.85,18,.15,.15,gold);
        for(let j=-8;j<=8;j+=2)m.box(x+j,3.8,z+side*1.85,.18,.9,.18,wood);
      }
    }
    // Forecourt mosaic, inset stone borders and low planters.
    for(let ix=-8;ix<=8;ix++)for(let iz=0;iz<9;iz++){
      const x=ix*1.15,z=-98+iz*1.15,y=W.ground(x,z)+.095;
      const c=(ix+iz)%4===0?[.74,.65,.46]:[.64,.57,.43];
      m.quad([x-.54,y,z-.54],[x-.54,y,z+.54],[x+.54,y,z+.54],[x+.54,y,z-.54],c);
    }
    // A continuous mortar bed fills the gaps between the forecourt tiles.
    for(let x=-10;x<10;x++)for(let z=-99;z<-87;z++){
      const p=(a,b)=>[a,W.ground(a,b)+.062,b];
      m.quad(p(x,z),p(x,z+1),p(x+1,z+1),p(x+1,z),[.53,.48,.37]);
    }
    for(const x of [-13,13])for(const z of [-93,-86]){
      const y=W.ground(x,z);
      m.box(x,y,z,2.8,.42,3.2,stone);m.box(x,y+.42,z,2.45,.08,2.85,[.26,.4,.24]);
      for(let i=0;i<8;i++){
        const xx=x+Math.sin(i*2.4)*.9,zz=z+Math.cos(i*2.4)*1.1;
        m.orb(xx,y+.65,zz,.28,.3,.28,[.34,.55,.28],7,4);
        m.gem(xx,y+.93,zz,.13,.18,i%2?[.94,.59,.68]:[.98,.76,.35]);
      }
    }
    // Pocket gardens and lamps along the central avenue.
    for(const z of [-55,-25,5,35,65])for(const x of [-8,8]){
      const y=W.height(x,z);
      m.disc(x,y+.08,z,2.4,3,[.23,.43,.28]);
      const rim=(i,r,h)=>{const a=i*2*Math.PI/16;
        return [x+Math.cos(a)*2.4*r,y+h,z+Math.sin(a)*3*r];};
      for(let i=0;i<16;i++){
        m.quad(rim(i,1,.23),rim(i+1,1,.23),rim(i+1,.91,.23),rim(i,.91,.23),[.61,.58,.46]);
        m.quad(rim(i,1,.05),rim(i+1,1,.05),rim(i+1,1,.23),rim(i,1,.23),[.48,.49,.4]);
      }
      for(let j=0;j<5;j++){
        const xx=x+Math.sin(j*2)*1.5,zz=z+Math.cos(j*2)*1.9;
        shrub(m,xx,y+.09,zz,.46,.47,j+10,0);
        m.gem(xx,y+.56,zz,.12,.17,j%2?[.9,.53,.65]:[.94,.77,.35]);
      }
      m.cone(x,y,z,.16,2.6,wood,6,.11);
      m.orb(x,y+2.7,z,.28,.4,.28,[1,.79,.4],6,3);
      m.cone(x,y+3,z,.38,.25,blue,6,.03);
    }
    const fx=W.river(120);
    for(let i=0;i<13;i++){
      const x=fx-13+i*2.15;if(Math.abs(x-fx)<3.8)continue;
      m.cone(x,W.height(x,117)-3,117,1.5+W.hash(i,4),5+W.hash(i,3)*4,cap,5,.7);
    }
    // Continuous, irregular mountain ridges around the playable region.
    function mountainPoint(i,j){
      const a=i*Math.PI*2/144,ring=j/5,r=168+ring*85+W.hash(i%144,3)*7,
        ridge=24+W.noise(Math.cos(a)*5+9,Math.sin(a)*5+9)*30+W.hash(i%144,7)*5,
        y=-9+Math.sin(ring*Math.PI)*ridge;
      return [Math.sin(a)*r,y,Math.cos(a)*r];
    }
    for(let i=0;i<144;i++)for(let j=0;j<5;j++){
      const a=mountainPoint(i,j),b=mountainPoint(i+1,j),c=mountainPoint(i+1,j+1),d=mountainPoint(i,j+1);
      const h=(a[1]+b[1]+c[1]+d[1])/4,v=W.hash(i,j)*.035,
        col=h>32?[.77+v,.8+v,.77+v]:h>17?[.43+v,.49+v,.49+v]:[.34+v,.47+v,.43+v];
      m.quad(a,b,c,d,col);
    }
    return m;
  }
  function water(){
    const m=new Mesh(),fall=new Mesh(),col=[.22,.69,.74];
    for(let z=-140;z<115;z++){
      const p=(zz,s)=>[W.river(zz)+s*4.7,.12,zz];
      m.quad(p(z,-1),p(z+1,-1),p(z+1,1),p(z,1),col);
    }
    const x=W.river(120);
    for(let i=0;i<10;i++){
      const a=x-3.5+i*.7,b=a+.7;
      fall.quad([a,.15,114],[b,.15,114],[b,18,120.5],[a,18,120.5],[.52,.84,.89]);
    }
    return [m,fall];
  }
  function place(m,packed,x,y,z,yaw=0,scale=1,tilt=0,flash=false){
    if(m.gpuActors){
      if(!m.visible||m.visible(x,y+scale,z,2.6*scale))m.gpuActors.push({packed,x,y,z,yaw,scale,tilt,flash});
      return;
    }
    const co=Math.cos(yaw),si=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
    for(let i=0;i<packed.length;i+=9){
      const lx=packed[i]*scale,ly=packed[i+1]*scale,lz=packed[i+2]*scale,
        vx=lx*ct-ly*st,vy=lx*st+ly*ct,nx=packed[i+3]*ct-packed[i+4]*st,
        ny=packed[i+3]*st+packed[i+4]*ct,nz=packed[i+5];
      m.v.push(x+vx*co+lz*si,y+vy,z-vx*si+lz*co,nx*co+nz*si,ny,-nx*si+nz*co,
        flash?1:packed[i+6],flash?.73:packed[i+7],flash?.66:packed[i+8]);
    }
  }
  function humanoid(m,e,time,preview=false,deathAge=0){
    const c=RiftData.get(e.characterId),y=e.y+(e.jump||0),yaw=preview?Math.PI:e.yaw,
      scale=e.brain?.mode==="warden"?1.28:1,
      tilt=!e.alive?Math.min(1,deathAge/.7)*1.48:e.pose==="dodge"?.35:0;
    if(m.visible&&!m.visible(e.x,y+1,e.z,2.5*scale))return;
    const distance=m.eye?Math.hypot(e.x-m.eye[0],e.z-m.eye[2]):0;
    const lod=Math.max(m.quality==="low"?1:0,distance>30?2:distance>15?1:0);
    if(m.gpuActors&&(e.id==="player"||e.brain&&distance<20)&&e.alive){
      const motion=RiftModels.sample(c,e,time,preview,lod,true),before=m.gpuActors.length;
      place(m,motion.a,e.x,y,e.z,yaw,scale,tilt,!!e.hitFlash);
      if(m.gpuActors.length>before)Object.assign(m.gpuActors[before],{next:motion.b,blend:motion.mix});
    }else place(m,RiftModels.animate(c,e,time,preview,lod,null,null,!!m.gpuActors),e.x,y,e.z,yaw,scale,tilt,!!e.hitFlash);
    m.disc(e.x,e.y+.06,e.z,.46,.35,[.20,.30,.24]);
    if(e.form||e.guard)m.gem(e.x,y+2.12,e.z,.13,.24,e.outfit||c.color);
  }
  function animalSpot(x,z){
    if(!W.blocked(x,z,.5)&&W.riverDist(x,z)>7)return [x,z];
    for(let r=2;r<=14;r+=2)for(let i=0;i<12;i++){
      const a=i*Math.PI/6,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;
      if(!W.blocked(xx,zz,.5)&&W.riverDist(xx,zz)>7)return [xx,zz];
    }
    return [x,z];
  }
  const wildlife=[
    [-84,-78,"deer"],[84,-45,"deer"],[17,10,"horse"],[8,35,"rabbit"],[-8,5,"fox"],
    [0,-20,"bird"],[25,45,"bird"],[-20,-65,"bird"]
  ].map(([x,z,type])=>{const [xx,zz]=type==="bird"?[x,z]:animalSpot(x,z);return {x:xx,z:zz,type};});
  const animalRoutes=new Map();
  function wildlifePose(a,i,time){
    const pace=a.type==="rabbit"?2.2:a.type==="deer"?1.1:a.type==="horse"?1.7:1.35;
    if(a.type==="bird"){
      const t=time*.35+i,x=a.x+Math.sin(t)*3,z=a.z+Math.cos(t)*2;
      return {x,z,y:W.ground(x,z)+5.5+Math.sin(t*4)*.4,yaw:Math.atan2(3*Math.cos(t),-2*Math.sin(t)),phase:time*2+i};
    }
    if(!animalRoutes.has(i)){
      let end=[a.x,a.z],angle=i*2.4;
      for(let j=0;j<4;j++){
        const dx=Math.sin(angle+j*Math.PI/2)*2.4,dz=Math.cos(angle+j*Math.PI/2)*2.4;
        if([.25,.5,.75,1].every(k=>!W.blocked(a.x+dx*k,a.z+dz*k,.4)&&W.riverDist(a.x+dx*k,a.z+dz*k)>5)){
          end=[a.x+dx,a.z+dz];break;
        }
      }
      animalRoutes.set(i,end);
    }
    const [ex,ez]=animalRoutes.get(i),dx=ex-a.x,dz=ez-a.z,heading=Math.atan2(dx,dz),
      t=(time/(12+i*1.3)+i*.173)%1,s=k=>{k=Math.max(0,Math.min(1,k));return k*k*(3-2*k);};
    let k=0,yaw=heading,moving=false;
    if(t<.26){k=s(t/.26);moving=true;}
    else if(t<.5){k=1;yaw=heading+Math.PI*s((t-.26)/.24);}
    else if(t<.76){k=1-s((t-.5)/.26);yaw=heading+Math.PI;moving=true;}
    else yaw=heading+Math.PI+Math.PI*s((t-.76)/.24);
    const x=a.x+dx*k,z=a.z+dz*k,phase=moving&&(dx||dz)?time*pace+i:0;
    return {x,z,y:W.ground(x,z)+(a.type==="rabbit"?Math.max(0,Math.sin(phase*9))*.07:0),yaw,phase};
  }
  function staticLife(m){
    for(const b of RiftAdventure.beacons){
      const y=W.ground(b.x,b.z);
      m.cone(b.x,y,b.z,.3,.55,stone,6,.21);m.cone(b.x,y+.5,b.z,.1,1.2,wood,6,.09);
    }
    const x=8,z=-55,y=W.ground(x,z);
    for(const sx of [-1,1])for(const sz of [-1,1])m.cone(x+sx*1.7,y,z+sz*1.1,.09,2.7,wood,5,.07);
    for(let i=0;i<8;i++){
      const a=x-1.95+i*.49,b=a+.49,col=i%2?[.92,.78,.49]:[.51,.27,.37];
      m.quad([a,y+2.7,z-1.35],[b,y+2.7,z-1.35],[b,y+3.1,z],[a,y+3.1,z],col);
      m.quad([a,y+3.1,z],[b,y+3.1,z],[b,y+2.7,z+1.35],[a,y+2.7,z+1.35],col);
    }
    for(const z of [-94,-40,20,74])for(const x of [-6,6])
      m.cone(x,W.ground(x,z),z,.1,5,wood,6,.07);
  }
  function cityLife(m,time,w){
    for(const n of RiftAdventure.npcs){
      if(RiftSim.distance(n,w.player)>45)continue;
      const pose=RiftAdventure.citizenPose(n,w);
      const e={...pose,y:W.ground(pose.x,pose.z),characterId:n.characterId,
        pose:pose.talking?"talk":"idle",alive:true,outfit:n.outfit||(n.role==="shop"?[.67,.3,.42]:n.role==="quest"?[.48,.36,.7]:[.28,.49,.58])};
      if(m.visible&&!m.visible(e.x,e.y+1,e.z,2.5))continue;
      humanoid(m,e,time+n.x);
      m.gem(e.x,e.y+2.35+Math.sin(time*2+n.x)*.08,e.z,.13,.24,[.95,.76,.36]);
    }
    for(const [i,b] of RiftAdventure.beacons.entries()){
      const y=W.ground(b.x,b.z);
      m.gem(b.x,y+1.8,b.z,.22,.36,w.survey[i]?[.32,.7,.47]:[.98,.76,.34]);
    }
    wildlife.forEach((a,i)=>{
      if(RiftSim.distance(a,w.player)>46)return;
      const {x,y,z,yaw,phase}=wildlifePose(a,i,w.time||0);
      if(!m.visible||m.visible(x,y+1,z,2.5))
        place(m,RiftAssets.creature(a.type,phase,m.quality==="low"||RiftSim.distance(a,w.player)>14?1:0),x,y,z,yaw);
    });
    if(w.pet){
      const p=w.pet;
      place(m,RiftAssets.creature(p.type,p.phase),p.x,p.y,p.z,p.yaw,p.type==="bird"?1:.72);
    }
    // Cloth pennants move with the same wind as the birds.
    for(const z of [-94,-40,20,74])for(const x of [-6,6]){
      const y=W.ground(x,z);
      const wave=Math.sin(time*2+z*.1)*.22;
      m.quad([x,y+4.9,z],[x+1.7,y+4.7+wave,z],[x+1.35,y+4.05+wave,z],[x,y+4.15,z],[.62,.28,.32]);
    }
  }
  async function init(canvas,quality="medium",onProgress=()=>{}){
    const gl=canvas.getContext("webgl",{antialias:false,alpha:true,powerPreference:"high-performance"});
    if(!gl)throw Error("WebGL is unavailable. Enable graphics acceleration in your browser.");
    const lightView=look([-90,170,60],[0,0,0]),lightProj=ortho(-230,230,-205,205,1,490);
    const vs=`attribute vec3 p;attribute vec3 n;attribute vec3 c;attribute vec4 instance;
      attribute vec3 pNext;attribute vec3 nNext;uniform float poseMix;uniform float instanced;uniform mediump float fast;
      uniform vec4 objectPos;uniform vec4 objectRot;uniform float flash;
      uniform mat4 lightView;uniform mat4 lightProj;uniform vec3 eyePos;
      varying mediump vec4 shadowPos;
      uniform mat4 view;uniform mat4 proj;varying mediump vec3 color;varying mediump vec3 pos;varying mediump float depth;varying mediump vec3 mat;
      vec3 turn(vec3 a){vec3 b=vec3(a.x*objectRot.z-a.y*objectRot.w,a.x*objectRot.w+a.y*objectRot.z,a.z);
        return vec3(b.x*objectRot.x+b.z*objectRot.y,b.y,-b.x*objectRot.y+b.z*objectRot.x);}
      void main(){vec3 wp=p;vec3 nn=n;
      if(instanced>1.5){
        vec3 localP=p,localN=n;
        if(poseMix>0.0){localP=mix(p,pNext,poseMix);localN=mix(n,nNext,poseMix);}
        wp=turn(localP)*objectPos.w+objectPos.xyz;nn=turn(localN);
      }
      else if(instanced>0.5){wp=p*instance.w+instance.xyz;}
      vec4 v=view*vec4(wp,1.0);gl_Position=proj*v;
      float sun=max(dot(normalize(nn),normalize(vec3(-0.45,0.85,0.3))),0.0);
      float light=0.53+0.47*sun;
      vec3 lit=c*vec3(1.0,.985,.95)*light+vec3(.025,.04,.055)*(1.0-sun);
      if(instanced>1.5){
        float rim=pow(1.0-max(dot(normalize(nn),normalize(eyePos-wp)),0.0),3.0);
        lit+=vec3(.12,.17,.20)*rim;
      }
      shadowPos=fast>0.5?vec4(0.0):lightProj*lightView*vec4(wp,1.0);
      color=mix(lit,vec3(1.0,.78,.68),flash*.7);mat=c;pos=wp;depth=-v.z;}`;
    const fs=`precision mediump float;varying mediump vec3 color;varying mediump vec3 pos;varying mediump float depth;varying mediump vec3 mat;
      varying mediump vec4 shadowPos;
      uniform float clock;uniform float mode;uniform float shadowQuality;uniform float effects;uniform mediump float fast;
      uniform sampler2D detailTex;uniform sampler2D shadowTex;
      float unpackDepth(vec2 uv){vec2 d=texture2D(shadowTex,uv).rg;return d.x+d.y/255.0;}
      float shadowAt(vec2 uv,float z){return step(z-.0022,unpackDepth(uv));}
      void main(){vec3 col=color;
      if(fast>0.5){
        float fog=smoothstep(65.0,220.0,depth);
        gl_FragColor=vec4(mix(col,vec3(.70,.81,.85),fog*.92),1.0);return;
      }
      if(mode<0.5&&depth<85.0){
        bool grass=mat.g>mat.r*1.3 && mat.g>mat.b*1.15;
        float detail=texture2D(detailTex,grass?pos.xz*.027:(pos.xz+vec2(pos.y*.61,pos.y*.37))*.11).r;
        float fade=1.0-smoothstep(30.0,85.0,depth);
        col*=1.0+(detail-.5)*.27*fade;
        if(mat.b>mat.r*1.22 && mat.g>mat.r*1.13 && mat.r<0.45){
          float row=floor(pos.y*3.0+pos.z*.9+pos.x*.9);
          float seam=step(.91,fract(pos.y*3.0+pos.z*.9+pos.x*.9));
          float joint=step(.94,fract((pos.x+pos.z)*2.6+mod(row,2.0)*.5));
          col*=1.0-.19*max(seam,joint)*(1.0-smoothstep(28.0,65.0,depth));
        }else if(grass){
          float band=smoothstep(.37,.42,detail)*.45+smoothstep(.55,.60,detail)*.55;
          col*=mix(vec3(.88,.93,.91),vec3(1.09,1.07,.96),band);
        }else if(mat.r>.53 && mat.g>.40 && mat.b<mat.r*.84){
          float row=floor(pos.z*2.0);
          float joint=max(step(.95,fract(pos.z*2.0)),step(.95,fract(pos.x*1.5+mod(row,2.0)*.5)));
          col*=1.0-.12*joint*(1.0-smoothstep(20.0,55.0,depth));
        }}
      else if(mode<0.5){}
      else if(mode<1.5){float wave=sin(pos.z*2.1+pos.x*.9-clock*1.2*effects);
        float small=texture2D(detailTex,pos.xz*.19+vec2(clock*.008*effects,0.0)).r;
        col=mix(col*vec3(.85,.94,1.02),col*vec3(1.15,1.1,1.03),small);
        col+=vec3(.13,.18,.17)*smoothstep(.78,1.0,wave);}
      else if(mode<2.5){float streak=sin(pos.x*10.0+sin(pos.y*.8+clock*2.0*effects));
        col+=vec3(.15)*smoothstep(.1,.9,streak);}
      if(shadowQuality>0.5&&depth<110.0){
        vec3 s=shadowPos.xyz/shadowPos.w*.5+.5;
        if(s.x>0.0&&s.x<1.0&&s.y>0.0&&s.y<1.0&&s.z>0.0&&s.z<1.0){
          float shade=shadowAt(s.xy,s.z);
          if(shadowQuality>1.5&&depth<28.0){
            vec2 e=vec2(1.0/1024.0,0.0);
            shade=(shade+shadowAt(s.xy+e.xy,s.z)+shadowAt(s.xy+e.yx,s.z)+shadowAt(s.xy+e.xx,s.z))*.25;
          }
          shade=mix(shade,1.0,smoothstep(65.0,110.0,depth));
          col*=mix(vec3(.67,.73,.81),vec3(1.0),shade);
        }
      }
      float fog=smoothstep(65.0,220.0,depth);
      gl_FragColor=vec4(mix(col,vec3(.70,.81,.85),fog*.92),1.0);}`;
    function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
    const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
    const attrs=["p","n","c"].map(k=>gl.getAttribLocation(program,k));
    const nextAttrs=["pNext","nNext"].map(k=>gl.getAttribLocation(program,k));
    const uniform=k=>gl.getUniformLocation(program,k),view=uniform("view"),proj=uniform("proj"),clock=uniform("clock"),mode=uniform("mode");
    const texture=(unit)=>{
      const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);return tex;
    };
    const detail=texture(0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,128,128,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,detailPixels());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(uniform("detailTex"),0);gl.uniform1i(uniform("shadowTex"),1);
    gl.uniformMatrix4fv(uniform("lightView"),false,new Float32Array(lightView));
    gl.uniformMatrix4fv(uniform("lightProj"),false,new Float32Array(lightProj));
    const eyePos=uniform("eyePos"),shadowQuality=uniform("shadowQuality"),effects=uniform("effects"),fast=uniform("fast");
    let shadowTex=null,shadowFbo=null,shadowDepth=null,shadowProgram=null,shadowP,shadowI,shadowTree;
    const shadowSize=1024;
    if(gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision>0){
      shadowTex=texture(1);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,shadowSize,shadowSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      shadowFbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,shadowTex,0);
      shadowDepth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,shadowDepth);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,shadowSize,shadowSize);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,shadowDepth);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE){
        shadowProgram=gl.createProgram();
        gl.attachShader(shadowProgram,shader(gl.VERTEX_SHADER,`attribute vec3 p;attribute vec4 instance;
          uniform mat4 lv;uniform mat4 lp;uniform float tree;
          void main(){vec3 w=tree>.5?p*instance.w+instance.xyz:p;gl_Position=lp*lv*vec4(w,1.0);}`));
        gl.attachShader(shadowProgram,shader(gl.FRAGMENT_SHADER,`precision highp float;
          void main(){vec2 d=fract(gl_FragCoord.z*vec2(1.0,255.0));d.x-=d.y/255.0;gl_FragColor=vec4(d,0.0,1.0);}`));
        gl.linkProgram(shadowProgram);
        if(!gl.getProgramParameter(shadowProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(shadowProgram));
        gl.useProgram(shadowProgram);shadowP=gl.getAttribLocation(shadowProgram,"p");shadowI=gl.getAttribLocation(shadowProgram,"instance");
        shadowTree=gl.getUniformLocation(shadowProgram,"tree");
        gl.uniformMatrix4fv(gl.getUniformLocation(shadowProgram,"lv"),false,new Float32Array(lightView));
        gl.uniformMatrix4fv(gl.getUniformLocation(shadowProgram,"lp"),false,new Float32Array(lightProj));
        gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.clearColor(0,0,0,0);
      }else{gl.deleteFramebuffer(shadowFbo);gl.deleteRenderbuffer(shadowDepth);gl.deleteTexture(shadowTex);
        shadowFbo=shadowDepth=shadowTex=null;}
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);
    }
    if(!shadowProgram){
      shadowTex=texture(1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    }
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,detail);
    function upload(m,buf=gl.createBuffer(),usage=gl.STATIC_DRAW){
      const data=new Float32Array(m.v);
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,usage);
      if(usage===gl.STATIC_DRAW)stats.gpuBytes+=data.byteLength;
      return {buf,count:m.v.length/9,bytes:data.byteLength};
    }
    const ext=gl.getExtension("ANGLE_instanced_arrays"),instLoc=gl.getAttribLocation(program,"instance"),instMode=uniform("instanced");
    const templates=[],chunks=[],size=40,instanceBatch=gl.createBuffer(),
      treeBatches=Array.from({length:4},()=>new Float32Array(W.trees.length*4)),treeCounts=new Uint32Array(4),
      objectPos=uniform("objectPos"),objectRot=uniform("objectRot"),flash=uniform("flash"),poseMix=uniform("poseMix");
    gl.bindBuffer(gl.ARRAY_BUFFER,instanceBatch);gl.bufferData(gl.ARRAY_BUFFER,W.trees.length*16,gl.DYNAMIC_DRAW);
    if(ext){for(let lod=0;lod<2;lod++)for(let kind=0;kind<2;kind++){
      const m=new Mesh();
      if(!lod)tree(m,{x:0,z:0,h:6,r:2,kind},true);
      else{m.cone(0,-.2,0,.29,3.4,wood,5,.12);
        if(kind){m.orb(0,4.4,0,2,1.65,2,[.43,.64,.44],6,3);}
        else for(let j=0;j<3;j++)m.cone(0,1.5+j*1.1,0,2-j*.5,2.2,[.22,.51,.36],6,.02);}
      templates.push(upload(m));
    }}
    function shadowDraw(mesh,trees=[],lod=0){
      if(!shadowProgram)return;
      gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);gl.viewport(0,0,shadowSize,shadowSize);
      gl.disable(gl.DITHER);gl.useProgram(shadowProgram);
      gl.uniform1f(shadowTree,0);gl.disableVertexAttribArray(shadowI);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buf);gl.enableVertexAttribArray(shadowP);
      gl.vertexAttribPointer(shadowP,3,gl.FLOAT,false,36,0);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
      if(ext)for(const g of trees){
        const t=templates[(lod?2:0)+g.kind];gl.uniform1f(shadowTree,1);
        gl.bindBuffer(gl.ARRAY_BUFFER,t.buf);gl.vertexAttribPointer(shadowP,3,gl.FLOAT,false,36,0);
        gl.bindBuffer(gl.ARRAY_BUFFER,instanceBatch);gl.bufferSubData(gl.ARRAY_BUFFER,0,g.data);gl.enableVertexAttribArray(shadowI);
        gl.vertexAttribPointer(shadowI,4,gl.FLOAT,false,16,0);ext.vertexAttribDivisorANGLE(shadowI,1);
        ext.drawArraysInstancedANGLE(gl.TRIANGLES,0,t.count,g.count);
        ext.vertexAttribDivisorANGLE(shadowI,0);gl.disableVertexAttribArray(shadowI);
      }
      gl.enable(gl.DITHER);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(program);
    }
    const started=performance.now();
    for(let x=-160;x<160;x+=size)for(let z=-160;z<160;z+=size){
      const coarse=upload(coarseTerrain(x,z,size));
      chunks.push({x:x+size/2,z:z+size/2,ox:x,oz:z,coarse,level:-1,trees:[],mesh:null});
    }
    let focus=[0,6,-114],lastIdleScan=-Infinity,scanX=Infinity,scanZ=Infinity,scanQuality="",busy=null,worker=null,stopped=false,ready=false,readyResolve,renderQuality=quality==="auto"?"low":quality,
      shadowActive=!!shadowProgram&&quality!=="low"&&quality!=="auto";
    const initial=chunks.filter(b=>Math.hypot(b.x,b.z+105)<49);
    const readyPromise=new Promise(r=>readyResolve=r);
    function freeChunk(b){
      if(b.mesh){gl.deleteBuffer(b.mesh.buf);stats.gpuBytes-=b.mesh.bytes;b.mesh=null;}
      b.trees=[];b.level=-1;
    }
    function accept(b,lod,buffer,ranges){
      if(stopped)return;
      freeChunk(b);
      const buf=gl.createBuffer(),data=new Float32Array(buffer);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      b.mesh={buf,count:data.length/9,bytes:data.byteLength,ranges};b.level=lod;stats.gpuBytes+=data.byteLength;
      if(ext)for(let kind=0;kind<2;kind++){
        const points=[];for(const t of W.trees)if(t.kind===kind&&t.x>=b.ox&&t.x<b.ox+size&&t.z>=b.oz&&t.z<b.oz+size)
          points.push(t.x,W.height(t.x,t.z),t.z,t.h/6);
        if(points.length){
          const data=new Float32Array(points);b.trees.push({kind,data,count:points.length/4});
        }
      }
      // The world is static. Bake each plot into the light map once as it streams in.
      if(!b.shadowed&&shadowActive){shadowDraw(b.mesh,b.trees,lod);b.shadowed=true;}
      busy=null;stats.chunks=chunks.filter(c=>c.mesh).length;
      if(!ready){
        const n=initial.filter(c=>c.level>=0).length;
        onProgress(.15+.75*n/initial.length);
        if(n===initial.length){ready=true;stats.buildMs=performance.now()-started;readyResolve();}
      }
      setTimeout(pump,12);
    }
    function fallback(b,lod){
      setTimeout(()=>{if(!stopped){const mesh=buildChunk(b.ox,b.oz,size,!!ext,lod);accept(b,lod,mesh.vertices.buffer,mesh.ranges);}},0);
    }
    function pump(){
      if(stopped||busy)return;
      const now=performance.now();
      if(ready&&now-lastIdleScan<250&&scanQuality===renderQuality&&Math.hypot(focus[0]-scanX,focus[2]-scanZ)<2)return;
      let choice=null,best=Infinity,wanted=0;
      for(const b of chunks){
        const d=Math.hypot(b.x-focus[0],b.z-focus[2]);
        if(d>195&&b.mesh){freeChunk(b);continue;}
        // Build the gate in full detail first. Distant starting plots can
        // appear at lower detail and refine after the menu becomes available.
        const near=renderQuality==="low"?22:renderQuality==="medium"?44:58;
        const mid=renderQuality==="low"?60:renderQuality==="medium"?95:110;
        let level=d<near&&(ready||d<32)?0:d<mid?1:2;
        // Keep the current detail in the transition band to prevent thrashing.
        if(b.level===0&&d<near+10)level=0;
        if(b.level===1&&d>near-6&&d<mid+12)level=1;
        if(b.level===2&&d>mid-8)level=2;
        if(!b.mesh||b.level!==level){
          if(d>190)continue;
          const priority=!ready&&initial.includes(b)&&b.level<0?-1000+d:d+(b.mesh?35:0);
          if(priority<best){best=priority;choice=b;wanted=level;}
        }
      }
      if(!choice){lastIdleScan=now;scanX=focus[0];scanZ=focus[2];scanQuality=renderQuality;return;}
      busy={b:choice,lod:wanted};
      if(worker)worker.postMessage({x:choice.ox,z:choice.oz,size,instanced:!!ext,lod:wanted});
      else fallback(choice,wanted);
    }
    if(typeof Worker!=="undefined"&&location.protocol!=="file:"){
      try{
        worker=new Worker("world-worker.js");
        worker.onmessage=e=>{if(busy)accept(busy.b,busy.lod,e.data.buffer,e.data.ranges);};
        worker.onerror=()=>{worker?.terminate();worker=null;if(busy)fallback(busy.b,busy.lod);else pump();};
      }catch(_){worker=null;}
    }
    pump();
    await readyPromise;
    // Partition the static landmarks so the city walls and mountain ring can
    // be rejected independently when they are outside the camera frustum.
    const landmarkMesh=landmarks(),parts=new Map(),cell=96;
    for(let i=0;i<landmarkMesh.v.length;i+=27){
      const v=landmarkMesh.v,x=(v[i]+v[i+9]+v[i+18])/3,z=(v[i+2]+v[i+11]+v[i+20])/3;
      const key=Math.floor(x/cell)+","+Math.floor(z/cell);
      if(!parts.has(key))parts.set(key,{mesh:new Mesh(),lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]});
      const part=parts.get(key);
      for(let j=0;j<27;j++)part.mesh.v.push(v[i+j]);
      for(let j=0;j<3;j++)for(let k=0;k<3;k++){
        const n=v[i+j*9+k];part.lo[k]=Math.min(part.lo[k],n);part.hi[k]=Math.max(part.hi[k],n);
      }
    }
    let shadowLand=upload(landmarkMesh);
    const landmarkParts=[...parts.values()].map(p=>{
      const center=p.lo.map((v,i)=>(v+p.hi[i])/2),radius=Math.hypot(...p.hi.map((v,i)=>(v-p.lo[i])/2));
      return {center,radius,buffer:upload(p.mesh)};
    });
    landmarkMesh.v.length=0;parts.clear();
    const lifeMesh=new Mesh();staticLife(lifeMesh);
    const lifeBuffer=upload(lifeMesh),waterBuffers=water().map(m=>upload(m)),dynamic=gl.createBuffer();onProgress(1);
    const actorBuffers=new Map(),indexBuffers=new Map(),maxActorBytes=32*1024*1024;
    function actorBuffer(data){
      let b=actorBuffers.get(data);
      if(b){actorBuffers.delete(data);actorBuffers.set(data,b);return b;}
      const vertices=data.vertices||data,buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      let index=null;
      if(data.indices){
        index=indexBuffers.get(data.indices);
        if(!index){const buffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
          index={buffer,refs:0,key:data.indices,count:data.indices.length,type:data.indices instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT};
          indexBuffers.set(data.indices,index);}
        index.refs++;
      }
      b={buf,index,count:index?index.count:vertices.length/9,bytes:vertices.byteLength};actorBuffers.set(data,b);stats.poseBytes+=b.bytes;
      while(stats.poseBytes>maxActorBytes&&actorBuffers.size>1){
        const key=actorBuffers.keys().next().value,old=actorBuffers.get(key);
        gl.deleteBuffer(old.buf);stats.poseBytes-=old.bytes;actorBuffers.delete(key);
        if(old.index&&--old.index.refs===0){gl.deleteBuffer(old.index.buffer);indexBuffers.delete(old.index.key);}
      }
      return b;
    }
    function draw(b,start=0,count=b.count){
      if(!count)return;
      gl.uniform1f(instMode,0);gl.uniform1f(flash,0);gl.disableVertexAttribArray(instLoc);
      stats.calls++;stats.triangles+=count/3;
      gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);
      attrs.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,36,i*12)});
      gl.drawArrays(gl.TRIANGLES,start,count);
    }
    function queueTrees(groups,lod,visible){
      if(!ext)return;
      for(const g of groups){
        const index=(lod?2:0)+g.kind,src=g.data,dst=treeBatches[index];
        let n=treeCounts[index]*4;
        for(let i=0;i<src.length;i+=4){
          if(!visible(src[i],src[i+1]+src[i+3]*3,src[i+2],src[i+3]*4))continue;
          dst[n++]=src[i];dst[n++]=src[i+1];dst[n++]=src[i+2];dst[n++]=src[i+3];
        }
        treeCounts[index]=n/4;
      }
    }
    function drawTrees(){
      if(!ext)return;
      for(let i=0;i<4;i++){
        const count=treeCounts[i];if(!count)continue;
        const b=templates[i];gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);
        attrs.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,36,i*12)});
        gl.bindBuffer(gl.ARRAY_BUFFER,instanceBatch);gl.bufferSubData(gl.ARRAY_BUFFER,0,treeBatches[i].subarray(0,count*4));
        gl.enableVertexAttribArray(instLoc);gl.vertexAttribPointer(instLoc,4,gl.FLOAT,false,16,0);
        ext.vertexAttribDivisorANGLE(instLoc,1);gl.uniform1f(instMode,1);
        ext.drawArraysInstancedANGLE(gl.TRIANGLES,0,b.count,count);
        stats.calls++;stats.triangles+=b.count/3*count;
        ext.vertexAttribDivisorANGLE(instLoc,0);gl.disableVertexAttribArray(instLoc);gl.uniform1f(instMode,0);
      }
    }
    function drawActor(a){
      const b=actorBuffer(a.packed);
      gl.uniform1f(instMode,2);gl.uniform4f(objectPos,a.x,a.y,a.z,a.scale);
      gl.uniform4f(objectRot,Math.cos(a.yaw),Math.sin(a.yaw),Math.cos(a.tilt),Math.sin(a.tilt));
      gl.uniform1f(flash,a.flash?1:0);gl.disableVertexAttribArray(instLoc);
      gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);
      attrs.forEach((v,i)=>{gl.enableVertexAttribArray(v);gl.vertexAttribPointer(v,3,gl.FLOAT,false,36,i*12)});
      if(a.next&&a.blend>0){
        const next=actorBuffer(a.next);gl.bindBuffer(gl.ARRAY_BUFFER,next.buf);
        nextAttrs.forEach((v,i)=>{gl.enableVertexAttribArray(v);gl.vertexAttribPointer(v,3,gl.FLOAT,false,36,i*12)});
        gl.uniform1f(poseMix,a.blend);
      }else gl.uniform1f(poseMix,0);
      if(b.index){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.index.buffer);gl.drawElements(gl.TRIANGLES,b.count,b.index.type,0);}
      else gl.drawArrays(gl.TRIANGLES,0,b.count);
      stats.calls++;stats.triangles+=b.count/3;
      for(const v of nextAttrs)gl.disableVertexAttribArray(v);
      gl.uniform1f(poseMix,0);
      gl.uniform1f(instMode,0);gl.uniform1f(flash,0);
    }
    let cameraDistance=5.8,cameraOrbit=0,orbitSearch=null;
    const cameraState={eye:[0,0,0],pivot:[0,0,0],safeDistance:5.8,distance:5.8,blocked:false,directBlocked:false,orbit:0};
    lastCameraState=cameraState;
    const render=function(w,camera,time,preview=false,settings={}){
      const profile=globalThis.__riftPerf;
      const diagnostic=profile?.options;
      if(diagnostic?.noShadows||diagnostic?.scale||diagnostic?.noEffects){settings={...settings,
        ...(diagnostic.noShadows?{shadows:false}:{}),...(diagnostic.noEffects?{effects:false}:{}),
        ...(diagnostic.scale?{renderScale:(settings.renderScale||1)*diagnostic.scale}:{})};}
      profile?.start("render.total");
      stats.calls=0;stats.triangles=0;
      renderQuality=settings.quality==="auto"?(settings.autoQuality||"low"):settings.quality;
      shadowActive=!!shadowProgram&&settings.shadows!==false&&renderQuality!=="low";
      profile?.start("render.shadows");
      if(shadowActive){
        if(shadowLand){shadowDraw(shadowLand);gl.deleteBuffer(shadowLand.buf);stats.gpuBytes-=shadowLand.bytes;shadowLand=null;}
        // Bake at most one newly streamed plot per frame after enabling shadows.
        const b=chunks.find(c=>c.mesh&&!c.shadowed);
        if(b){shadowDraw(b.mesh,b.trees,b.level);b.shadowed=true;}
      }
      profile?.end("render.shadows");
      // Native resolution already preserves the display's pixels. Avoid 44% extra
      // fragment work from supersampling on High, especially on software WebGL.
      const ratio=Math.min(devicePixelRatio||1,renderQuality==="low"||renderQuality==="medium"?1:1.25)*(renderQuality==="low"?.7:1)*(settings.renderScale||1);
      const width=Math.max(1,Math.round(canvas.clientWidth*ratio)),height=Math.max(1,Math.round(canvas.clientHeight*ratio));
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
      gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const p=w.player,{yaw,pitch,zoom}=camera,fx=Math.sin(yaw),fz=Math.cos(yaw);
      let eye,at,storyHero=null;
      if(settings.victory){
        const t=settings.endAge||0;
        eye=[12*Math.cos(t*.6),10+t*.7,68];at=[0,7.5,83];
      }else if(settings.testCamera){
        eye=settings.testCamera.eye;at=settings.testCamera.at;
      }else if(settings.cinematic!==undefined){
        const shots=[
          [[[12,15,-128],[0,10,-100]],[[6,11,-119],[0,8,-99]]],
          [[[2.8,5.9,-98],[-3,5,-92]],[[1.6,5.7,-96.8],[-3.2,5.1,-92]]],
          [[[3,7,-99],[0,6,-85]],[[1.5,8,-96],[0,7,-53]]]
        ];
        const index=Math.min(2,settings.cinematic),[start,end]=shots[index],t=W.smooth(0,4,settings.storyAge??1);
        eye=start[0].map((v,i)=>v+(end[0][i]-v)*t);
        at=start[1].map((v,i)=>v+(end[1][i]-v)*t);
        const x=index===1?-2.6:0,z=index===0?-101+7*t:index===1?-93:-94+5*t;
        storyHero={...p,x,z,y:W.ground(x,z),yaw:index===1?Math.atan2(-2.4,4):0,
          speed:index!==1&&t<.99?3:0,previous:null};
      }else if(preview){
        const drift=settings.motion===false?0:Math.sin(time*.13)*.65;
        if(settings.presentation==="lobby"){
          eye=[-1.5+drift*.35,6.2,-98];at=[-1.8,5.3,-91];
        }else{eye=[-.2+drift,6.8,-100];at=[-1.4,5.4,-90];}
      }else{
        const rightX=-fz,rightZ=fx,target=[p.x,p.y+1.7+p.jump*.18,p.z];
        function desired(angle){
          const a=yaw+angle,s=Math.sin(a),c=Math.cos(a);
          return [p.x-s*zoom*Math.cos(pitch)-c*.65,p.y+1.85+zoom*Math.sin(pitch)+p.jump*.18,
            p.z-c*zoom*Math.cos(pitch)+s*.65];
        }
        function sweep(wanted){
          const steps=Math.ceil(zoom/.35);
          for(let i=1;i<=steps;i++){
            const t=i/steps,x=target[0]+(wanted[0]-target[0])*t,y=target[1]+(wanted[1]-target[1])*t,
              z=target[2]+(wanted[2]-target[2])*t;
            if(W.cameraBlocked(x,y,z,.3))return zoom*Math.max(.04,(i-1.5)/steps);
          }
          return zoom;
        }
        // Try a side angle when a wall would push the camera into HENZO.
        const direct=sweep(desired(0));let preferred=0,best=direct;
        if(direct<2.5){
          if(orbitSearch&&time-orbitSearch.time<.18&&Math.hypot(p.x-orbitSearch.x,p.z-orbitSearch.z)<.3&&
            Math.abs(yaw-orbitSearch.yaw)<.06&&Math.abs(pitch-orbitSearch.pitch)<.06&&zoom===orbitSearch.zoom){
            preferred=orbitSearch.angle;
          }else{
            for(const angle of [-.45,.45,-.9,.9,-1.35,1.35]){
              const score=sweep(desired(angle))-Math.abs(angle)*.9-Math.abs(angle-cameraOrbit)*.35;
              if(score>best){best=score;preferred=angle;}
            }
            orbitSearch={time,x:p.x,z:p.z,yaw,pitch,zoom,angle:preferred};
          }
        }else orbitSearch=null;
        cameraOrbit+=(preferred-cameraOrbit)*(1-Math.exp(-12*(settings.frameDt||1/60)));
        const wanted=desired(cameraOrbit),safeDistance=cameraOrbit===0?direct:sweep(wanted);
        // Collision constrains the eye immediately. The return is damped.
        cameraDistance=Math.min(safeDistance,cameraDistance+(safeDistance-cameraDistance)*(1-Math.exp(-8*(settings.frameDt||1/60))));
        cameraDistance=Math.max(.08,cameraDistance);
        eye=target.map((v,k)=>v+(wanted[k]-v)*cameraDistance/zoom);
        const aim=2.3-Math.min(1.2,Math.abs(cameraOrbit));
        at=[p.x+fx*aim+rightX*.22,p.y+1.25+p.jump*.25,p.z+fz*aim+rightZ*.22];
        cameraState.eye=eye;cameraState.pivot=target;cameraState.safeDistance=safeDistance;
        cameraState.distance=cameraDistance;cameraState.blocked=safeDistance<zoom-.01;
        cameraState.directBlocked=direct<zoom-.01;cameraState.orbit=cameraOrbit;
      }
      profile?.start("render.world");
      gl.uniformMatrix4fv(view,false,new Float32Array(look(eye,at)));
      gl.uniformMatrix4fv(proj,false,new Float32Array(perspective(width/height)));
      gl.uniform3f(eyePos,eye[0],eye[1],eye[2]);
      gl.uniform1f(fast,renderQuality==="low"||diagnostic?.fast?1:0);
      gl.uniform1f(shadowQuality,shadowProgram&&settings.shadows!==false&&renderQuality!=="low"?(renderQuality==="high"&&!diagnostic?.oneTap?2:1):0);
      gl.uniform1f(effects,settings.effects===false?0:1);
      gl.uniform1f(clock,time);gl.uniform1f(mode,0);
      const forward=norm(sub(at,eye)),right=norm(cross(forward,[0,1,0])),up=norm(cross(right,forward)),tan=Math.tan(Math.PI/7.2),aspect=width/height;
      focus=eye;pump();
      const visible=(x,y,z,r)=>{
        const dx=x-eye[0],dy=y-eye[1],dz=z-eye[2],depth=dx*forward[0]+dy*forward[1]+dz*forward[2];
        return depth+r>0&&depth-r<175&&Math.abs(dx*right[0]+dy*right[1]+dz*right[2])<Math.max(0,depth)*tan*aspect+r*1.6&&
          Math.abs(dx*up[0]+dy*up[1]+dz*up[2])<Math.max(0,depth)*tan+r*1.6;
      };
      treeCounts.fill(0);
      for(const b of chunks){
        const d=sub([b.x,8,b.z],eye),depth=dot(d,forward),radius=36;
        if(depth+radius>0&&depth-radius<175&&Math.abs(dot(d,right))<Math.max(0,depth)*tan*aspect+radius*1.6&&Math.abs(dot(d,up))<Math.max(0,depth)*tan+radius*1.6) {
          if(b.mesh?.ranges){let visibleCount=0,mask=0;
            for(let i=0;i<b.mesh.ranges.length;i++){const r=b.mesh.ranges[i];
            if(!r.count)continue;const [x,y,z]=r.center,dx=x-eye[0],dy=y-eye[1],dz=z-eye[2],
              d=dx*forward[0]+dy*forward[1]+dz*forward[2],rad=r.radius;
            if(d+rad>0&&d-rad<175&&Math.abs(dx*right[0]+dy*right[1]+dz*right[2])<Math.max(0,d)*tan*aspect+rad*1.6&&
              Math.abs(dx*up[0]+dy*up[1]+dz*up[2])<Math.max(0,d)*tan+rad*1.6){mask|=1<<i;visibleCount+=r.count;}
            }
            // A single draw is cheaper when most of a chunk is visible.
            if(visibleCount>=b.mesh.count*.65)draw(b.mesh);
            else {let start=-1,end=0;
              for(let i=0;i<b.mesh.ranges.length;i++){const r=b.mesh.ranges[i];
                if(mask&(1<<i)){if(start<0)start=r.start;end=r.start+r.count;}
                else if(start>=0){draw(b.mesh,start,end-start);start=-1;}}
              if(start>=0)draw(b.mesh,start,end-start);
            }
          }else draw(b.mesh||b.coarse);
          queueTrees(b.trees,b.level>0,visible);
        }
      }
      drawTrees();
      for(const part of landmarkParts){
        const dx=part.center[0]-eye[0],dy=part.center[1]-eye[1],dz=part.center[2]-eye[2],r=part.radius;
        const depth=dx*forward[0]+dy*forward[1]+dz*forward[2];
        if(depth+r<0||depth-r>470)continue;
        const side=dx*right[0]+dy*right[1]+dz*right[2],vert=dx*up[0]+dy*up[1]+dz*up[2];
        if(Math.abs(side)>Math.max(0,depth)*tan*aspect+r*1.8||Math.abs(vert)>Math.max(0,depth)*tan+r*1.8)continue;
        draw(part.buffer);
      }
      gl.uniform1f(mode,1);draw(waterBuffers[0]);gl.uniform1f(mode,2);draw(waterBuffers[1]);
      gl.uniform1f(mode,3);
      profile?.end("render.world");
      profile?.start("render.actors");
      const m=new Mesh();m.gpuActors=[];m.visible=visible;m.eye=eye;m.quality=renderQuality;
      const age=e=>Math.max(0,w.time-(e.downAt??w.time))+(w.result?(settings.endAge||0):0);
      if(preview&&settings.cinematic===undefined){
        const hero={...p,x:-3.1,z:-91,y:W.ground(-3.1,-91),yaw:Math.PI-.22,speed:0};
        {
          const y=hero.y+.045;
          m.disc(hero.x,y,hero.z,1.35,1.35,[.66,.52,.31],32);
          m.disc(hero.x,y+.012,hero.z,1.26,1.26,[.32,.39,.39],32);
          for(let i=0;i<16;i++){
            const a=i*Math.PI/8;
            m.gem(hero.x+Math.sin(a)*1.12,y+.025,hero.z+Math.cos(a)*1.12,.045,.035,[.91,.72,.39]);
          }
          hero.y+=.06;
        }
        humanoid(m,hero,time,false);
      }else humanoid(m,storyHero||p,time,false,age(p));
      if(!preview)for(const b of w.bots){
        if(b.alive){
          humanoid(m,b,time);
          const y=b.y+b.jump+(b.brain?.mode==="warden"?2.95:2.22);
          m.box(b.x,y,b.z,.85,.07,.07,darkBar);
          if(b.hp>0)m.box(b.x-.425+b.hp/(b.maxHp||RiftData.get(b.characterId).maxHealth)*.425,y+.01,b.z-.04,
            .85*b.hp/(b.maxHp||RiftData.get(b.characterId).maxHealth),.055,.07,[.92,.45,.38]);
          if(b.windup>0)m.gem(b.x,y+.3,b.z,.15,.3,[1,.52,.25]);
        }else if(age(b)<.85){
          humanoid(m,b,time,false,age(b));
        }else if(age(b)<1.6){
          const t=(age(b)-.85)/.75;
          for(let j=0;j<9;j++){
            const a=j*2*Math.PI/9;
            m.gem(b.x+Math.sin(a)*t*1.2,b.y+1+t*1.7,b.z+Math.cos(a)*t*1.2,.09*(1-t),.3*(1-t),RiftData.get(b.characterId).color);
          }
        }
      }
      if(!preview&&w.mode==="adventure"){gl.uniform1f(mode,0);draw(lifeBuffer);gl.uniform1f(mode,3);cityLife(m,settings.effects===false?0:time,w);}
      if(settings.cinematic===1){
        const n=RiftAdventure.npcs[0];
        humanoid(m,{x:n.x,z:n.z,y:W.ground(n.x,n.z),yaw:Math.atan2(2.4,-4),characterId:n.characterId,
          pose:"talk",alive:true,outfit:[.28,.49,.58]},time);
      }
      for(const item of w.mode==="adventure"?w.drops.filter(d=>!d.taken):w.items){
        if(item.taken||RiftSim.distance(item,p)>40)continue;
        const y=W.ground(item.x,item.z),bob=Math.sin(time*2+(Number(item.id)||0))*.06;
        m.disc(item.x,y+.05,item.z,.45,.45,[.21,.35,.27]);
        place(m,RiftAssets.item(item.kind),item.x,y+bob+.05,item.z,time*.7,1.15);
      }
      for(const f of w.effects){
        const t=1-(f.life-(w.result?(settings.endAge||0):0))/f.max;
        if(t>=1)continue;
        if(f.ultimate){
          const r=1+t*11,band=(a,rad,y)=>[f.x+Math.sin(a)*rad,f.y+y,f.z+Math.cos(a)*rad];
          for(let i=0;i<24;i++){
            const a=i*Math.PI*2/24,b=(i+1)*Math.PI*2/24,h=Math.sin(a*3+t*8)*.16,
              width=.28*(1-t)+.025;
            m.quad(band(a,r-width,h),band(b,r-width,h),band(b,r+width,h+.09),band(a,r+width,h+.09),f.color);
          }
          for(let i=0;i<12;i++){const a=i*Math.PI*2/12;
            m.gem(f.x+Math.sin(a)*r,f.y,f.z+Math.cos(a)*r,.14*(1-t),.7*(1-t),f.color);}
          continue;
        }
        if(f.type==="collect"){
          for(let i=0;i<10;i++){
            const a=i*Math.PI/5;
            m.gem(f.x+Math.sin(a)*t*1.5,f.y+t*2,f.z+Math.cos(a)*t*1.5,.1*(1-t),.3*(1-t),f.color);
          }
          continue;
        }
        if(f.type.startsWith("basic-")){
          const radius=1+t*f.range*.7,span=1.6*(1-t*.35),center=f.yaw+(t-.5)*.65,
            edge=(u,side)=>{const a=center+(u-.5)*span,w=Math.sin(u*Math.PI)*(.17*(1-t)+.02);
              return [f.x+Math.sin(a)*(radius+side*w),f.y+(u-.5)*.28,f.z+Math.cos(a)*(radius+side*w)];};
          for(let i=0;i<8;i++)m.quad(edge(i/8,-1),edge((i+1)/8,-1),edge((i+1)/8,1),edge(i/8,1),f.color);
          continue;
        }
        for(let i=-4;i<=4;i++){
          const shape=f.type.replace("basic-","");
          const radial=["ring","burst","spiral"].includes(shape);
          const a=f.yaw+i*(radial?.69:shape==="ray"?.045:.18)+(shape==="spiral"?t:0)+(f.variant||0)*.012;
          const r=1+t*f.range*.7;
          m.gem(f.x+Math.sin(a)*r,f.y+Math.sin(i*1.4)*.13,f.z+Math.cos(a)*r,.11*(1-t)+.02,.3*(1-t)+.03,f.color);
        }
      }
      for(const a of m.gpuActors)drawActor(a);
      const b=upload(m,dynamic,gl.DYNAMIC_DRAW);draw(b);
      profile?.end("render.actors");
      profile?.end("render.total");
    };
    render.dispose=()=>{
      stopped=true;worker?.terminate();
      for(const b of chunks){freeChunk(b);gl.deleteBuffer(b.coarse.buf);}
      if(shadowLand)gl.deleteBuffer(shadowLand.buf);
      for(const b of [...templates,...landmarkParts.map(p=>p.buffer),lifeBuffer,...waterBuffers,...actorBuffers.values()])gl.deleteBuffer(b.buf);
      for(const i of indexBuffers.values())gl.deleteBuffer(i.buffer);
      gl.deleteBuffer(dynamic);gl.deleteBuffer(instanceBatch);gl.deleteTexture(detail);gl.deleteTexture(shadowTex);
      if(shadowFbo)gl.deleteFramebuffer(shadowFbo);if(shadowDepth)gl.deleteRenderbuffer(shadowDepth);
      if(shadowProgram)gl.deleteProgram(shadowProgram);gl.deleteProgram(program);stats.gpuBytes=stats.poseBytes=stats.chunks=0;
    };
    render.cameraState=cameraState;
    return render;
  }
  const darkBar=[.13,.15,.22];
  function evidenceScene(w,cx,cz,span=80,includeWorld=true){
    const m=new Mesh();
    if(includeWorld){for(let x=-160;x<160;x+=40)for(let z=-160;z<160;z+=40){
      if(Math.abs(x+20-cx)>span/2+20||Math.abs(z+20-cz)>span/2+20)continue;
      const c=terrainChunk(x,z,40);for(const v of c.v)m.v.push(v);
    }const l=landmarks();for(const v of l.v)m.v.push(v);}
    humanoid(m,w.player,1);if(w.mode==="adventure"){staticLife(m);cityLife(m,1,w);}
    for(const d of w.drops||[])if(!d.taken)place(m,RiftAssets.item(d.kind),d.x,W.ground(d.x,d.z)+.06,d.z,1,1.15);
    return new Float32Array(m.v);
  }
  return {init,stats,evidenceScene,place,Mesh,humanoid,wildlife,buildChunk,get cameraState(){return lastCameraState;}};
})();
