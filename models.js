// Original surface assets and an articulated, two-weight skinning rig.
const RiftModels=(()=>{
  const V=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),
    mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    unit=a=>mul(a,1/(Math.hypot(...a)||1)),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const tint=(c,k)=>c.map(v=>Math.max(0,Math.min(1,v*k)));
  class Surface {
    constructor(detail=1){this.v=[];this.f=[];this.detail=detail}
    vertex(p,n,c,a=0,b=a,w=0){this.v.push({p,n,c,a,b,w});return this.v.length-1}
    face(a,b,c){this.f.push(a,b,c)}
    append(other){const n=this.v.length;this.v.push(...other.v);for(const i of other.f)this.f.push(n+i)}
  }
  // Elliptical rings form continuous smooth surfaces. Each ring may carry skin weights.
  function loft(m,rings,col,n=16,shade=0){
    n=Math.max(6,Math.round(n*m.detail));
    const rows=[];
    const point=(r,i)=>{
      const a=2*Math.PI*i/n,fold=1+(r[7]||0)*Math.cos(a*6);
      return [(r[3]||0)+Math.cos(a)*r[1]*fold,r[0],(r[4]||0)+Math.sin(a)*r[2]*fold];
    };
    for(let j=0;j<rings.length;j++){
      const row=[],r=rings[j];
      for(let i=0;i<n;i++){
        const p=point(r,i),around=sub(point(r,i+1),point(r,i-1));
        const up=sub(point(rings[Math.min(j+1,rings.length-1)],i),point(rings[Math.max(0,j-1)],i));
        const normal=unit(cross(up,around));
        row.push(m.vertex(p,normal,tint(col,1+shade*Math.sin(i*2*Math.PI/n)),r[5]||0,r[6]??r[5]??0,r[8]||0));
      }
      rows.push(row);
    }
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,a=rows[j][i],b=rows[j][k],c=rows[j+1][k],d=rows[j+1][i];
      m.face(a,d,b);m.face(b,d,c);
    }
  }
  function oval(m,center,scale,col,bone=0,n=16,rows=10){
    rows=Math.max(3,Math.round(rows*m.detail));
    const rings=[];
    for(let j=0;j<=rows;j++){
      const a=-Math.PI/2+Math.PI*j/rows,k=Math.max(.001,Math.cos(a));
      rings.push([center[1]+Math.sin(a)*scale[1],scale[0]*k,scale[2]*k,center[0],center[2],bone]);
    }
    loft(m,rings,col,n,.035);
  }
  function tube(m,path,radii,col,bone=0,n=9){
    n=Math.max(4,Math.round(n*m.detail));
    const rows=[];let previous=null;
    for(let j=0;j<path.length;j++){
      const tangent=unit(sub(path[Math.min(j+1,path.length-1)],path[Math.max(0,j-1)]));
      let u=previous?unit(sub(previous,mul(tangent,dot(previous,tangent)))):unit(cross(tangent,Math.abs(tangent[1])>.88?[1,0,0]:[0,1,0]));
      const v=unit(cross(tangent,u));previous=u;
      const row=[];
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,normal=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        row.push(m.vertex(add(path[j],mul(normal,radii[j])),normal,tint(col,1+.05*Math.cos(a)),bone));
      }rows.push(row);
    }
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;m.face(rows[j][i],rows[j][k],rows[j+1][i]);m.face(rows[j][k],rows[j+1][k],rows[j+1][i]);
    }
  }
  function ribbon(m,left,right,col,bone=0){
    let last=null;
    for(let i=0;i<left.length;i++){
      const n=[0,0,1],a=m.vertex(left[i],n,col,bone),b=m.vertex(right[i],n,col,bone);
      if(last){m.face(last[0],a,last[1]);m.face(last[1],a,b);}last=[a,b];
    }
  }
  const rig=[
    ["pelvis",-1,[0,.95,0]],["spine",0,[0,1.17,0]],["chest",1,[0,1.42,0]],
    ["neck",2,[0,1.53,0]],["head",3,[0,1.62,0]],
    ["Larm",2,[-.265,1.42,0]],["Lfore",5,[-.34,1.15,0]],["Lhand",6,[-.36,.94,0]],
    ["Rarm",2,[.265,1.42,0]],["Rfore",8,[.34,1.15,0]],["Rhand",9,[.36,.94,0]],
    ["Lthigh",0,[-.135,.94,0]],["Lshin",11,[-.135,.51,0]],["Lfoot",12,[-.135,.13,0]],
    ["Rthigh",0,[.135,.94,0]],["Rshin",14,[.135,.51,0]],["Rfoot",15,[.135,.13,0]],
    ["eyes",4,[0,1.754,.14]],["jaw",4,[0,1.66,.13]]
  ];
  const skinTones=[[.78,.52,.37],[.89,.67,.53],[.56,.35,.24],[.84,.58,.43],[.69,.44,.31]];
  const hairTones=[[.13,.12,.21],[.25,.12,.19],[.2,.16,.38],[.63,.38,.18],[.17,.35,.32]];
  const gold=[.89,.67,.31],ink=[.095,.12,.2],leather=[.19,.21,.29];
  const assets=new Map(),poses=new Map();
  function person(c,outfit,lod=0){
    const key=c.id+":"+(outfit||[]).join(",")+":"+lod;
    if(assets.has(key))return assets.get(key);
    const m=new Surface([1,.55,.34][lod]||1),v=c.variant||0,hero=c.id==="henzo",skin=skinTones[hero?0:v%5],
      hair=hairTones[hero?0:(v+c.style)%5],cloth=outfit||c.color,inner=tint(cloth,.36);
    const R=(y,x,z,cx,cz,a,b=a,w=0,fold=0)=>[y,x,z,cx,cz,a,b,fold,w];
    // Tailored torso, fitted underlayer and flared coat hem.
    loft(m,[R(.89,.19,.13,0,0,0),R(1.02,.18,.13,0,0,0,1,.3),
      R(1.2,.205,.14,0,0,1),R(1.38,.255,.15,0,0,2),R(1.46,.21,.12,0,0,2)],inner,22,.06);
    loft(m,[R(.78,.29,.19,0,-.025,0,0,0,.055),R(.96,.215,.15,0,-.015,0),
      R(1.13,.195,.15,0,0,1),R(1.33,.26,.17,0,0,2),R(1.43,.28,.14,0,0,2),
      R(1.48,.17,.11,0,0,2)],cloth,26,.07);
    loft(m,[R(.96,.22,.16,0,0,0),R(1.005,.216,.158,0,0,0)],gold,24);
    loft(m,[R(1.43,.115,.1,0,0,2),R(1.56,.09,.085,0,0,3)],skin,16);
    loft(m,[R(1.45,.16,.14,0,0,2),R(1.5,.14,.12,0,0,3)],gold,20);
    // Curved seams follow the jacket surface.
    for(const s of [-1,1]){
      tube(m,[[s*.15,.8,.13],[s*.13,1.02,.14],[s*.11,1.23,.15],[s*.16,1.44,.11]],
        [.014,.014,.012,.01],gold,0,7);
      oval(m,[s*.16,1.01,-.12],[.075,.095,.06],leather,0,10,6);
    }
    if(hero||c.style===0||c.style===3){
      ribbon(m,[[-.24,1.44,-.1],[-.27,1.2,-.17],[-.36,.92,-.23],[-.39,.73,-.28]],
        [[.24,1.44,-.1],[.27,1.2,-.17],[.36,.92,-.23],[.39,.73,-.28]],tint(cloth,.75),2);
    }
    if(hero){
      ribbon(m,[[-.14,1.54,.08],[-.18,1.39,.14],[.03,1.21,.174],[.15,1.05,.14]],
        [[-.06,1.54,.1],[-.09,1.39,.16],[.1,1.21,.16],[.2,1.05,.12]],[.93,.57,.2],2);
    }
    // Neck, jaw, cheek planes and the head share a smooth facial surface.
    loft(m,[R(1.59,.055,.075,0,.025,4),R(1.62,.105,.105,0,.02,4),
      R(1.69,.155,.135,0,.012,4),R(1.78,.164,.145,0,0,4),
      R(1.87,.15,.13,0,-.008,4),R(1.93,.08,.08,0,-.012,4),R(1.94,.005,.005,0,-.012,4)],skin,28,.025);
    for(const s of [-1,1]){
      oval(m,[s*.161,1.724,-.005],[.035,.065,.035],skin,4,10,7);
      // Almond eyes, iris, pupil and catchlight.
      oval(m,[s*.068,1.754,.135],[.057,.029,.024],[.96,.92,.83],17,14,8);
      oval(m,[s*.068,1.754,.154],[.026,.029,.012],tint(cloth,.9),17,12,7);
      oval(m,[s*.068,1.754,.163],[.012,.02,.008],ink,17,10,6);
      oval(m,[s*.061,1.766,.17],[.008,.008,.004],[1,.96,.82],17,8,5);
      tube(m,[[s*.015,1.763,.155],[s*.065,1.787,.151],[s*.12,1.77,.128]],[.008,.009,.004],hair,4,6);
      tube(m,[[s*.025,1.811,.145],[s*.075,1.823,.139],[s*.122,1.806,.117]],[.007,.011,.005],hair,4,6);
    }
    loft(m,[R(1.702,.026,.028,0,.149,4),R(1.724,.025,.043,0,.157,4),
      R(1.77,.015,.022,0,.143,4)],tint(skin,1.03),12);
    tube(m,[[-.041,1.66,.13],[0,1.655,.142],[.041,1.66,.13]],[.004,.006,.004],[.48,.24,.22],18,6);
    // Hair cap is cut high at the brow and low at the nape.
    const scalp=[];
    for(let j=0;j<8;j++){
      const row=[],t=j/7;
      for(let i=0;i<30;i++){
        const a=i*2*Math.PI/30,front=Math.sin(a),bottom=1.76+.075*front,
          y=bottom+(1.985-bottom)*Math.sin(t*Math.PI/2),rad=Math.cos(t*Math.PI/2)*.183+.002;
        const p=[Math.cos(a)*rad,y,Math.sin(a)*rad-.018],normal=unit([Math.cos(a)*Math.cos(t*1.4),t*.95,Math.sin(a)*Math.cos(t*1.4)]);
        row.push(m.vertex(p,normal,tint(hair,1+.14*t),4));
      }scalp.push(row);
    }
    for(let j=0;j<7;j++)for(let i=0;i<30;i++){const k=(i+1)%30;m.face(scalp[j][i],scalp[j+1][i],scalp[j][k]);m.face(scalp[j][k],scalp[j+1][i],scalp[j+1][k]);}
    function strand(path,widths,col){
      const rows=[];
      for(let j=0;j<path.length;j++){
        const tangent=unit(sub(path[Math.min(j+1,path.length-1)],path[Math.max(j-1,0)])),
          normal=unit(cross(tangent,[1,0,0])),side=unit(cross(normal,tangent)),row=[];
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4,c=Math.cos(a),s=Math.sin(a),w=widths[j],
            pos=add(path[j],add(mul(side,c*w),mul(normal,s*w*.42))),
            n=unit(add(mul(side,c*.42),mul(normal,s)));
          row.push(m.vertex(pos,n,col,4));
        }
        rows.push(row);
      }
      for(let j=0;j<rows.length-1;j++)for(let k=0;k<8;k++){
        const q=(k+1)%8;m.face(rows[j][k],rows[j+1][k],rows[j][q]);m.face(rows[j][q],rows[j+1][k],rows[j+1][q]);
      }
    }
    if(hero){
      for(let i=0;i<9;i++){
        const x=-.16+i*.04;
        const peak=Math.sin(i*1.1)*.035;
        strand([[x*.8,1.87,.12],[x*.85+.015,1.97+peak*.4,.065],
          [x*.9+.065,2.005+peak,-.04],[x*.9+.13,2.015+peak,-.19]],
          [.042,.061,.049,.001],tint(hair,.91+(i%3)*.12));
      }
      for(let i=0;i<7;i++){
        const x=-.15+i*.05;
        strand([[x-.035,1.94,.05],[x-.015,1.92,.13],[x+.015,1.86,.16],[x+.038,1.79+(i%3)*.016,.145]],
          [.032,.047,.038,.002],tint(hair,.9+(i%3)*.1));
      }
    }
    const locks=hero?0:10+v%4;
    for(let i=0;i<locks;i++){
      const a=i*2*Math.PI/locks,dx=Math.cos(a),dz=Math.sin(a),front=dz>.25,
        top=hero?.13:.06+(v%3)*.04,drop=front?1.8-(i%3)*.018:1.69-(v%3)*.045;
      const path=[[dx*.05,1.96,dz*.05-.02],[dx*.15,1.93,dz*.15-.025],
        [dx*.18+.025,1.84,dz*.17-.03],[dx*.17+.045,drop,dz*.15-.035]];
      if(hero&&!front){path[1][1]+=top*.5;path[2][0]+=.04;}
      tube(m,path,[.028,.057,.046,.004],tint(hair,.85+(i%3)*.1),4,7);
    }
    // Limbs are continuous lofts, with blended weights around elbows and knees.
    for(const s of [-1,1]){
      const arm=s<0?5:8,fore=arm+1,hand=arm+2,thigh=s<0?11:14,shin=thigh+1,foot=thigh+2,
        x=s*.34,hx=s*.135;
      loft(m,[R(.96,.063,.061,s*.36,0,fore,hand,.55),R(1.11,.074,.07,x,0,fore),
        R(1.2,.078,.076,s*.33,0,arm,fore,.55),R(1.37,.092,.09,s*.28,0,arm),
        R(1.44,.065,.075,s*.255,0,arm)],cloth,14,.06);
      loft(m,[R(.96,.07,.067,s*.36,0,fore),R(1.005,.072,.068,s*.357,0,fore)],gold,14);
      oval(m,[s*.36,.902,.005],[.061,.091,.047],skin,hand,12,8);
      for(let f=0;f<4;f++){
        const xx=s*.36+(f-1.5)*.025;
        tube(m,[[xx,.89,.026],[xx,.84,.035],[xx,.815+Math.abs(f-1.5)*.008,.03]],[.014,.013,.009],skin,hand,6);
      }
      tube(m,[[s*.31,.925,.02],[s*.30,.885,.055],[s*.315,.87,.065]],[.021,.018,.012],skin,hand,7);
      loft(m,[R(.13,.076,.072,hx,0,shin,foot,.4),R(.33,.09,.084,hx,0,shin),
        R(.49,.095,.09,hx,.012,thigh,shin,.65),R(.68,.105,.10,hx,0,thigh),
        R(.89,.119,.11,hx,0,thigh),R(.97,.1,.1,hx,0,0,thigh,.7)],leather,16,.06);
      loft(m,[R(.14,.08,.08,hx,0,shin),R(.34,.098,.093,hx,0,shin),
        R(.4,.103,.10,hx,0,shin)],inner,16,.05);
      loft(m,[R(.375,.104,.102,hx,0,shin),R(.405,.106,.103,hx,0,shin)],gold,16);
      oval(m,[hx,.095,.07],[.09,.081,.19],leather,foot,16,8);
      oval(m,[hx,.045,.07],[.094,.039,.195],ink,foot,16,6);
    }
    if(assets.size>=32)assets.delete(assets.keys().next().value);
    assets.set(key,m);return m;
  }
  const ident=()=>[1,0,0,0,1,0,0,0,1];
  const mv=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
  function mm(a,b){const c=[];for(let r=0;r<3;r++)for(let j=0;j<3;j++)c.push(a[r*3]*b[j]+a[r*3+1]*b[j+3]+a[r*3+2]*b[j+6]);return c;}
  function rot(x,y,z){
    const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);
    return mm(mm([c,0,d,0,1,0,-d,0,c],[1,0,0,0,a,-b,0,b,a]),[e,-f,0,f,e,0,0,0,1]);
  }
  function animationSteps(c,e,lod){
    const speed=e.speed||0,pose=e.pose||"idle";
    return !speed&&pose==="idle"?(c.id==="henzo"&&lod===0?8:4):lod===0?16:lod===1?8:4;
  }
  function animate(c,e,time,preview=false,lod=0,phaseOverride=null,progressOverride=null,indexed=false){
    const speed=e.speed||0,pose=e.pose||"idle",guard=!!e.guard,
      steps=animationSteps(c,e,lod),
      phase=phaseOverride??Math.floor((time*(speed>0?(speed>6?12:8):2.2)+c.style*.7)*steps/(2*Math.PI))%steps*(16/steps),
      progress=progressOverride??(e.actionMax?Math.min(8,Math.max(0,Math.floor((1-e.action/e.actionMax)*8))):0),
      blinkTime=((time+c.style*.71)%4.7+4.7)%4.7,blink=blinkTime<.16?(blinkTime<.045||blinkTime>.115?1:2):0,
      key=[c.id,(e.outfit||[]).join(","),lod,phase,pose==="idle"?0:progress,pose,pose==="attack"?e.chain%2:0,guard,blink,speed>0,speed>6].join(":");
    function unpack(p){
      if(indexed)return p;
      if(!p.expanded){p.expanded=new Float32Array(p.indices.length*9);let j=0;
        for(const i of p.indices)for(let k=0;k<9;k++)p.expanded[j++]=p.vertices[i*9+k];}
      return p.expanded;
    }
    if(poses.has(key)){const p=poses.get(key);poses.delete(key);poses.set(key,p);return unpack(p);}
    const base=person(c,e.outfit,lod),angles=rig.map(()=>[0,0,0]),s=Math.sin(phase*Math.PI/8),
      move=speed>0?1:0,run=speed>6?1:0,t=progress/8;
    const A=(i,x,y=0,z=0)=>{angles[i]=[x,y,z]};
    A(0,run*.13,0,0);A(1,.035*Math.sin(phase*Math.PI/8)+run*.12,0,0);
    A(2,0,move*s*.13,0);
    A(4,0,Math.sin(phase*Math.PI/8)*.025,0);
    for(const [side,arm,fore,thigh,shin,foot] of [[-1,5,6,11,12,13],[1,8,9,14,15,16]]){
      const swing=s*side*move*(run?.92:.62);
      A(thigh,swing,0,side*.025);A(shin,Math.max(0,-swing)*.65);A(foot,-swing*.23);
      A(arm,-swing*.75,0,side*.055);A(fore,-.16-Math.abs(swing)*.12);
    }
    if(guard){A(5,-1.1,.15,-.3);A(6,-1.1);A(8,-1.1,-.15,.3);A(9,-1.1);}
    if(pose==="attack"){
      const side=(c.style+(e.chain||0))%2?5:8,sign=side===5?-1:1,
        hit=Math.sin(t*Math.PI),wind=Math.sin(t*Math.PI*2);
      A(0,-.09*hit,sign*.08*hit);A(1,.06*hit,sign*(.42*hit-.14*wind));
      A(2,0,sign*.18*hit);A(side,-1.9*hit+.22*wind,0,sign*.1);
      A(side+1,-.2-.32*(1-hit));A(side===5?8:5,-.55,0,-sign*.2);
    }
    if(pose==="kick"){
      const hit=Math.sin(t*Math.PI);A(0,-.16,.2,-.13);A(1,.12*hit,-.28*hit);
      A(14,-1.65*hit);A(15,.25*hit);A(5,-.5,0,-.22*hit);A(8,-.6,0,.25*hit);
    }
    if(pose==="special"||pose==="ultimate"){
      const k=Math.sin(t*Math.PI),u=pose==="ultimate"?1.2:1;
      switch(c.style){
        case 0:
          A(5,-1.65*k*u,.12,-.2);A(6,-.2);A(8,-1.65*k*u,-.12,.2);A(9,-.2);A(2,-.12*k);break;
        case 1:
          A(2,0,1.05*k,-.12*k);A(5,-.55*k,.5,-.3);A(8,-1.9*k,-.45,.2);A(9,-.1);break;
        case 2:
          A(0,-.3*k);A(5,.5*k,.15,-.3);A(8,-2.2*k,-.1,.2);A(9,-.3);A(14,-.55*k);break;
        case 3:
          A(2,0,0,.2*k);A(5,-1.3*k,0,-1.15*k);A(8,-1.3*k,0,1.15*k);A(6,-.35);A(9,-.35);break;
        default:
          A(2,0,-.6*k);A(5,-2*k,.4,-.1);A(8,.35*k,-.1,.35);A(6,-.1);A(11,-.35*k);break;
      }
    }
    if(pose==="jump"){A(11,-.32);A(14,-.2);A(5,-.65);A(8,-.65);}
    if(pose==="land"){A(0,.12);A(11,-.35);A(14,-.35);A(12,.5);A(15,.5);}
    if(pose==="hurt"){
      const recoil=Math.sin(t*Math.PI);A(1,-.35*recoil);A(2,-.22*recoil);
      A(4,-.16*recoil);A(5,.45*recoil,0,-.18*recoil);A(8,.45*recoil,0,.18*recoil);
    }
    if(pose==="windup"){A(0,-.1,.12);A(1,-.12,.2);A(5,-.8,0,-.12);A(8,-1.1,0,.12);A(9,-.65);}
    if(pose==="dodge"){
      const dip=Math.sin(t*Math.PI);A(0,-.22*dip,0,.22*dip);A(1,.12*dip,0,.16*dip);
      A(11,-.7*dip);A(14,.3*dip);A(5,-.6*dip);A(8,-.6*dip);
    }
    if(pose==="talk"){
      const gesture=Math.sin(phase*Math.PI/8);
      A(4,.035*gesture,.08*gesture);A(2,0,.08*gesture);
      A(8,-.45-.18*gesture,-.15,.24);A(9,-.5-.2*gesture);
      A(18,.12*(.5+.5*gesture));
    }
    if(blink)A(17,blink===2?1.35:.7);
    const transforms=[];
    for(let i=0;i<rig.length;i++){
      const [,parent,pivot]=rig[i],local=rot(...angles[i]),pr=parent<0?ident():transforms[parent].r,
        pt=parent<0?[0,0,0]:transforms[parent].t,r=mm(pr,local),
        tr=add(pt,sub(mv(pr,pivot),mv(r,pivot)));
      transforms.push({r,t:tr});
    }
    const vertices=new Float32Array(base.v.length*9);
    for(let i=0;i<base.v.length;i++){
      const v=base.v[i],a=transforms[v.a],b=transforms[v.b],w=v.w,u=1-w,j=i*9;
      for(let k=0;k<3;k++){
        const q=k*3;
        vertices[j+k]=u*(a.r[q]*v.p[0]+a.r[q+1]*v.p[1]+a.r[q+2]*v.p[2]+a.t[k])+
          w*(b.r[q]*v.p[0]+b.r[q+1]*v.p[1]+b.r[q+2]*v.p[2]+b.t[k]);
        vertices[j+3+k]=u*(a.r[q]*v.n[0]+a.r[q+1]*v.n[1]+a.r[q+2]*v.n[2])+
          w*(b.r[q]*v.n[0]+b.r[q+1]*v.n[1]+b.r[q+2]*v.n[2]);
        vertices[j+6+k]=v.c[k];
      }
    }
    if(!base.indices)base.indices=base.v.length<65536?new Uint16Array(base.f):new Uint32Array(base.f);
    const out={vertices,indices:base.indices};
    if(poses.size>=48)poses.delete(poses.keys().next().value);
    poses.set(key,out);return unpack(out);
  }
  // Interpolate adjacent cached poses in the renderer to keep motion smooth
  // without skinning the entire model on every frame.
  function sample(c,e,time,preview=false,lod=0,indexed=false){
    const steps=animationSteps(c,e,lod),speed=e.speed||0;
    const phase=((time*(speed>0?(speed>6?12:8):2.2)+c.style*.7)*steps/(2*Math.PI))%steps;
    const index=Math.floor(phase),p=index*16/steps;
    if(e.pose&&e.pose!=="idle"&&e.actionMax){
      const t=Math.min(8,Math.max(0,(1-e.action/e.actionMax)*8)),a=Math.floor(t);
      return {a:animate(c,e,time,preview,lod,p,a,indexed),b:animate(c,e,time,preview,lod,p,Math.min(8,a+1),indexed),mix:t-a};
    }
    return {a:animate(c,e,time,preview,lod,p,null,indexed),b:animate(c,e,time,preview,lod,((index+1)%steps)*16/steps,null,indexed),mix:phase-index};
  }
  return {Surface,loft,oval,tube,ribbon,person,animate,sample,rig,math:{V,add,sub,mul,dot,cross,unit,mix,tint}};
})();
