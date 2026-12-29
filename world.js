// Deterministic terrain and collision shared by the renderer and simulation.
const RiftWorld = (() => {
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
  const hash=(x,z)=>{const n=Math.sin(x*127.1+z*311.7+19.17)*43758.5453;return n-Math.floor(n)};
  function noise(x,z){
    const a=Math.floor(x),b=Math.floor(z),u=smooth(0,1,x-a),v=smooth(0,1,z-b);
    return (hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v;
  }
  const city={left:-90,right:90,front:-100,back:120,gateZ:-100,palaceZ:89,arrival:{x:0,z:-94},goal:{x:0,z:77}};
  const crossings=[-70,-40,-10,20,50];
  const river=z=>-41+Math.sin((z+10)*.035)*3;
  const riverDist=(x,z)=>Math.abs(x-river(z));
  const road=z=>3.1*Math.sin((z+100)*.047)*Math.sin(Math.PI*clamp((z+100)/212,0,1));
  function roadDistance(x,z){
    let d=Math.abs(x-road(z));
    if(z>=city.front&&z<=city.back){
      for(const a of [-79,-60,-31,28,56,79])d=Math.min(d,Math.abs(x-a-2.1*Math.sin(z*.065+a)));
      for(const b of crossings)d=Math.min(d,Math.abs(z-b-2.5*Math.sin((x-river(b))*.055)));
    }
    return d;
  }
  function height(x,z){
    const d=Math.hypot(x,z),outer=smooth(75,145,d);
    let h=2.2+noise(x*.035,z*.035)*2.3+noise(x*.09,z*.09)*.65;
    h+=outer*(noise(x*.018+7,z*.018)*17+noise(x*.037,z*.037)*5);
    const inside=(1-smooth(87,100,Math.abs(x)))*smooth(-110,-99,z)*(1-smooth(118,130,z));
    h=h*(1-inside)+(3.5+noise(x*.025,z*.025)*.22)*inside;
    const approach=(1-smooth(15,32,Math.abs(x)))*smooth(-145,-132,z)*(1-smooth(-102,-97,z));
    h=h*(1-approach)+(3.55+noise(x*.025,z*.025)*.16)*approach;
    const cliff=(1-smooth(9,23,Math.abs(x-river(67))))*smooth(115,120,z)*(1-smooth(127,140,z));
    h+=cliff*13;
    const valley=(1-smooth(3.7,8.5,riverDist(x,z)))*(1-smooth(115,120,z));
    return h*(1-valley)+(-.9+noise(x*.16,z*.16)*.2)*valley;
  }
  function ground(x,z){
    let h=height(x,z);
    for(const b of crossings){
      const dx=Math.abs(x-river(b)),dz=Math.abs(z-b);
      if(dx<10&&dz<3.1){
        const t=(1-smooth(7.5,10,dx))*(1-smooth(2.15,3.1,dz));
        h=Math.max(h,h*(1-t)+3.8*t);
      }
    }
    return h;
  }
  // Each plot has its own width, depth and architectural type.
  const houses=[];
  const reserved=[[-5,-89],[8,-55],[-8,-25],[5,70],[-8,-65],[8,-25],[-8,35],[5,-58],[-7,-17],[9,29],[0,66],
    [-4,-73],[4,-35],[-4,12],[4,52]];
  for(let x0=-84;x0<=84;x0+=9)for(let z0=-91;z0<=111;z0+=10){
    const x=x0+(hash(x0,z0)-.5)*3.2,z=z0+(hash(z0,x0)-.5)*3.2;
    const w=5.1+hash(x+1,z)*2.2,d=5.8+hash(z+3,x)*2;
    if(hash(x0+91,z0)<.10||z<-77&&Math.abs(x)<21||riverDist(x,z)<10||roadDistance(x,z)<Math.max(w,d)/2+1.3||
       Math.abs(x)<25&&z>73||Math.abs(z-city.front)<7||
      houses.some(([a,b,ww,dd])=>Math.abs(x-a)<(w+ww)/2+.6&&Math.abs(z-b)<(d+dd)/2+.6)||
       reserved.some(([a,b])=>Math.hypot(x-a,z-b)<Math.max(w,d)/2+2.4))continue;
    houses.push([x,z,w,d]);
  }
  function wallBlocked(x,z,r){
    if((Math.abs(Math.abs(x)-90)<1.8+r&&z>=-102-r&&z<=122+r)||
      Math.abs(z-120)<1.8+r&&Math.abs(x)<92+r)return true;
    if(Math.abs(z+100)<2+r&&Math.abs(x)>6-r&&Math.abs(x)<92+r)return true;
    if((Math.abs(x-13)<5+r||Math.abs(x+13)<5+r)&&Math.abs(z+100)<6+r)return true;
    if(Math.abs(x)<22+r&&z>82-r&&z<106+r)return true;
    return false;
  }
  let seed=1979;function random(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
  const trees=[];
  for(let i=0;i<1350;i++){
    const x=(random()-.5)*285,z=(random()-.5)*285;
    const inCity=Math.abs(x)<88&&z>-98&&z<118;
    if((z<-94&&z>-135&&Math.abs(x)<32)||inCity||riverDist(x,z)<10||roadDistance(x,z)<5||wallBlocked(x,z,4))continue;
    trees.push({x,z,h:4+random()*5,r:1.4+random()*1.6,kind:random()>.68?1:0});
  }
  // Small planted squares occupy vacant plots inside the walls.
  for(let i=0;i<380;i++){
    const x=(random()-.5)*168,z=-75+random()*184;
    if(riverDist(x,z)<10||roadDistance(x,z)<4.5||Math.abs(x)<25&&z>68||
      reserved.some(([a,b])=>Math.hypot(x-a,z-b)<4)||
      houses.some(([a,b,w,d])=>Math.abs(x-a)<w/2+2.3&&Math.abs(z-b)<d/2+2.3)||
      trees.some(t=>Math.hypot(t.x-x,t.z-z)<5))continue;
    trees.push({x,z,h:3.4+random()*2,r:1.4+random()*.7,kind:1});
  }
  const treeCells=new Map(),houseCells=new Map(),cellSize=8;
  for(const h of houses){
    const [x,z,w,d]=h;
    for(let a=Math.floor((x-w/2)/cellSize);a<=Math.floor((x+w/2)/cellSize);a++)
      for(let b=Math.floor((z-d/2)/cellSize);b<=Math.floor((z+d/2)/cellSize);b++){
        const k=a+","+b;if(!houseCells.has(k))houseCells.set(k,[]);houseCells.get(k).push(h);
      }
  }
  for(const t of trees){const k=Math.floor(t.x/cellSize)+","+Math.floor(t.z/cellSize);
    if(!treeCells.has(k))treeCells.set(k,[]);treeCells.get(k).push(t);}
  function blocked(x,z,r=.38){
    if(Math.abs(x)>138-r||Math.abs(z)>138-r||wallBlocked(x,z,r))return true;
    for(let a=Math.floor((x-r)/cellSize);a<=Math.floor((x+r)/cellSize);a++)
      for(let b=Math.floor((z-r)/cellSize);b<=Math.floor((z+r)/cellSize);b++)
        if((houseCells.get(a+","+b)||[]).some(([hx,hz,w,d])=>Math.abs(x-hx)<w/2+r&&Math.abs(z-hz)<d/2+r))return true;
    for(let a=Math.floor((x-r-.35)/cellSize);a<=Math.floor((x+r+.35)/cellSize);a++)
      for(let b=Math.floor((z-r-.35)/cellSize);b<=Math.floor((z+r+.35)/cellSize);b++)
        if((treeCells.get(a+","+b)||[]).some(t=>Math.hypot(x-t.x,z-t.z)<r+.35))return true;
    return false;
  }
  // Camera volumes use height as well as the collision grid. This lets the
  // camera pass above low obstacles while keeping a small clearance at walls.
  function cameraBlocked(x,y,z,r=.28){
    if(Math.abs(x)>140||Math.abs(z)>140||y<ground(x,z)+r)return true;
    if(wallBlocked(x,z,r)&&y<height(x,z)+25)return true;
    for(let a=Math.floor((x-r)/cellSize);a<=Math.floor((x+r)/cellSize);a++)
      for(let b=Math.floor((z-r)/cellSize);b<=Math.floor((z+r)/cellSize);b++){
        for(const [hx,hz,w,d] of houseCells.get(a+","+b)||[])
          if(Math.abs(x-hx)<w/2+r+.45&&Math.abs(z-hz)<d/2+r+.45&&y<height(hx,hz)+14+r)return true;
      }
    for(let a=Math.floor((x-r-4)/cellSize);a<=Math.floor((x+r+4)/cellSize);a++)
      for(let b=Math.floor((z-r-4)/cellSize);b<=Math.floor((z+r+4)/cellSize);b++)
        for(const t of treeCells.get(a+","+b)||[]){
          const d=Math.hypot(x-t.x,z-t.z),h=y-height(t.x,t.z);
          if(h>-.3&&h<t.h+r&&d<(h>t.h*.4?t.r*.9:.35)+r)return true;
        }
    return false;
  }
  // Legacy trial supplies are retained for the separate field trial.
  const pickups=[[0,-7,"heal"],[5,-2,"energy"],[-4,1,"bean"],[8,8,"boost"]].map(([x,z,kind],id)=>({id,x,z,kind}));
  const bridgeZ=-10,bridgeX=river(bridgeZ);
  return {clamp,smooth,hash,noise,city,crossings,river,riverDist,road,roadDistance,height,ground,houses,trees,pickups,bridgeX,bridgeZ,blocked,cameraBlocked};
})();
