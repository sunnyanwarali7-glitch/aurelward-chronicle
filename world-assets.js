// Original creature, companion and inventory meshes. All geometry is generated in world space.
const RiftAssets=(()=>{
  const {Surface,loft,oval,tube,ribbon,math}=RiftModels,{tint}=math;
  const cache=new Map();
  function pack(m){
    const out=new Float32Array(m.f.length*9);let i=0;
    for(const k of m.f){const v=m.v[k];out.set(v.p,i);out.set(v.n,i+3);out.set(v.c,i+6);i+=9;}return out;
  }
  function creature(type,phase=0,lod=0){
    let frame=((Math.floor(phase*4)%16)+16)%16;if(lod)frame-=frame%2;
    const key=type+":"+frame+":"+lod;
    if(cache.has(key))return cache.get(key);
    const m=new Surface(lod?.52:1),t=frame*Math.PI/8,step=Math.sin(t),dark=[.19,.15,.14],cream=[.92,.82,.64];
    if(type==="bird"){
      oval(m,[0,0,0],[.14,.13,.29],[.52,.38,.24],0,14,8);
      oval(m,[0,.09,.21],[.115,.12,.13],[.67,.47,.29],0,12,8);
      tube(m,[[0,.07,.3],[0,.055,.43]],[.05,.002],[.9,.62,.23]);
      for(const s of [-1,1]){
        oval(m,[s*.075,.11,.3],[.025,.03,.024],dark,0,8,6);
        const h=step*.3;
        ribbon(m,[[s*.06,.02,.08],[s*.29,h,-.02],[s*.59,h*.8,-.22]],
          [[s*.06,.01,-.16],[s*.33,h,-.24],[s*.65,h*.8,-.31]],[.37,.28,.21]);
      }
      ribbon(m,[[-.09,0,-.19],[-.15,-.02,-.48]],[[.09,0,-.19],[.15,-.02,-.48]],[.42,.3,.22]);
    }else if(type==="rabbit"){
      const hop=Math.max(0,step)*.055,c=[.7,.57,.43];
      oval(m,[0,.25+hop,-.05],[.19,.23,.26],c,0,16,10);
      oval(m,[0,.4+hop,.16],[.16,.16,.17],tint(c,1.08),0,16,9);
      oval(m,[0,.27+hop,-.31],[.105,.11,.11],cream,0,12,8);
      for(const s of [-1,1]){
        tube(m,[[s*.07,.51+hop,.14],[s*.085,.74+hop,.12],[s*.09,.84+hop,.1]],[.055,.047,.006],c,0,10);
        oval(m,[s*.1,.43+hop,.28],[.026,.032,.025],dark,0,9,6);
        oval(m,[s*.13,.09+hop,.02+step*s*.03],[.075,.08,.15],c,0,12,7);
      }
    }else if(type==="horse"){
      const coat=[.59,.32,.17],mane=[.25,.14,.1],sock=[.83,.72,.53],hoof=[.25,.22,.2];
      const {unit,cross,sub}=RiftModels.math;
      function sweep(rings,col){
        const sides=lod?9:18,point=(j,k)=>{
          const [z,y,rx,ry]=rings[j],a=k*Math.PI*2/sides;
          return [rx*Math.cos(a),y+ry*Math.sin(a),z];
        };
        const rows=[];
        for(let j=0;j<rings.length;j++){
          const row=[];
          for(let k=0;k<sides;k++){
            const a=k*Math.PI*2/18,[, ,rx,ry]=rings[j],
              around=[-rx*Math.sin(a),ry*Math.cos(a),0],
              along=sub(point(Math.min(j+1,rings.length-1),k),point(Math.max(0,j-1),k));
            row.push(m.vertex(point(j,k),unit(cross(around,along)),col));
          }
          rows.push(row);
        }
        for(let j=0;j<rows.length-1;j++)for(let k=0;k<sides;k++){
          const q=(k+1)%sides;m.face(rows[j][k],rows[j][q],rows[j+1][k]);m.face(rows[j][q],rows[j+1][q],rows[j+1][k]);
        }
      }
      // Continuous barrel, chest and rising neck.
      sweep([[-.78,1.04,.035,.09],[-.7,1.06,.22,.29],[-.5,1.08,.33,.38],
        [-.15,1.08,.35,.39],[.2,1.1,.31,.38],[.39,1.18,.26,.34],
        [.49,1.39,.2,.27],[.58,1.6,.16,.2],[.66,1.66,.08,.1]],coat);
      sweep([[.53,1.67,.06,.1],[.62,1.69,.17,.22],[.75,1.65,.17,.2],
        [.9,1.56,.125,.14],[1.01,1.54,.12,.115],[1.055,1.54,.04,.06]],tint(coat,1.06));
      oval(m,[0,1.54,1.025],[.112,.1,.063],[.47,.33,.24],0,14,8);
      for(const s of [-1,1]){
        oval(m,[s*.09,1.56,1.064],[.028,.018,.016],mane,0,9,6);
        oval(m,[s*.153,1.72,.765],[.032,.04,.044],mane,0,10,7);
        oval(m,[s*.174,1.73,.78],[.01,.012,.013],[.92,.84,.64],0,8,5);
        tube(m,[[s*.09,1.83,.62],[s*.11,1.96,.6],[s*.13,2.04,.55]],[.065,.047,.003],coat,0,9);
        for(const f of [-1,1]){
          const sw=Math.sin(t+s*f*1.7)*.105,x=s*.205,z=f*.45;
          tube(m,[[x,1.11,z],[x,.8,z-f*.055],[x,.48,z+sw],[x,.14,z+sw*1.6]],
            [.145,.12,.074,.052],coat,0,10);
          tube(m,[[x,.39,z+sw*1.2],[x,.15,z+sw*1.6]],[.065,.055],sock,0,9);
          loft(m,[[.035,.08,.115,x,z+sw*1.6+.035],[.07,.084,.12,x,z+sw*1.6+.035],
            [.17,.055,.07,x,z+sw*1.6]],hoof,12);
        }
      }
      // A sloping, tapered mane and a flowing tail.
      for(let i=0;i<10;i++){
        const u=i/9,y=1.36+u*.5,z=.31+u*.31;
        tube(m,[[0,y,z],[.055,y+.025,z-.06],[.12,y-.12,z-.12]],[.057,.06,.005],tint(mane,.9+(i%3)*.1),0,7);
      }
      tube(m,[[0,1.23,-.68],[.03,1.12,-.86],[.09,.78,-.98],[.16,.48,-1.02]],
        [.09,.12,.105,.009],mane,0,10);
    }else{
      const horse=type==="horse",fox=type==="fox",deer=type==="deer";
      const scale=horse?1.18:fox?.58:1,body=horse?[.42,.23,.13]:fox?[.71,.29,.12]:[.57,.35,.18];
      const P=(x,y,z)=>[x*scale,y*scale,z*scale],O=(p,r,c)=>oval(m,P(...p),r.map(v=>v*scale),c,0,16,10),
        T=(p,r,c)=>tube(m,p.map(q=>P(...q)),r.map(v=>v*scale),c,0,10);
      O([0,1.02,0],[.35,.4,.68],body);
      O([0,1.04,-.4],[.34,.39,.34],body);
      T([[0,1.12,.38],[0,1.43,.51],[0,1.66,.59]],[.25,.2,.15],body);
      O([0,1.62,.68],[.19,.22,.25],body);
      O([0,1.52,.85],[.15,.14,.23],fox?cream:tint(body,1.1));
      O([0,1.54,1.025],[.095,.07,.07],dark);
      for(const s of [-1,1]){
        O([s*.155,1.68,.79],[.035,.042,.035],dark);
        T([[s*.1,1.77,.6],[s*.16,1.95,.56],[s*.17,2.03,.54]],[.076,.054,.006],body);
        if(deer){
          T([[s*.1,1.79,.57],[s*.23,2.04,.45],[s*.32,2.27,.36]],[.044,.03,.008],cream);
          T([[s*.22,2.01,.47],[s*.4,2.12,.47]],[.026,.005],cream);
        }
        for(const f of [-1,1]){
          const sw=Math.sin(t+s*f*1.7)*.1;
          T([[s*.21,.95,f*.42],[s*.21,.53,f*.42+sw],[s*.21,.12,f*.42+sw*1.8]],[.115,.079,.055],body);
          O([s*.21,.08,f*.42+sw*1.8+.035],[.075,.074,.12],dark);
        }
      }
      if(fox){
        T([[0,1.1,-.55],[.08,1.06,-.83],[.17,.85,-1.12],[.24,.85,-1.38]],[.16,.25,.2,.015],body);
        T([[.17,.85,-1.12],[.24,.85,-1.38]],[.19,.015],cream);
        O([0,1.22,.58],[.18,.17,.16],cream);
      }else{
        T([[0,1.19,-.61],[.05,.95,-.78],[.11,.6,-.85]],[.08,.075,.03],horse?dark:cream);
        if(horse)T([[0,1.28,.32],[0,1.53,.43],[0,1.83,.55]],[.12,.11,.06],dark);
      }
    }
    const out=pack(m);if(cache.size>32)cache.delete(cache.keys().next().value);cache.set(key,out);return out;
  }
  const colors={heal:[.93,.3,.46],energy:[.25,.72,.96],speed:[.25,.8,.5],attack:[.95,.29,.16],defense:[.4,.47,.98]};
  function item(kind){
    const key="item:"+kind;if(cache.has(key))return cache.get(key);
    const m=new Surface(),gold=[.91,.67,.25],edge=[.42,.27,.1],glass=[.55,.83,.88],cork=[.5,.28,.12];
    if(kind==="bounty"){
      loft(m,[[.34,.26,.26],[.38,.29,.29],[.43,.29,.29],[.46,.25,.25]],gold,24);
      oval(m,[0,.46,0],[.22,.035,.22],edge,0,20,6);
      oval(m,[0,.49,0],[.13,.04,.13],gold,0,16,6);
    }else if(kind==="diamond"||kind==="material"){
      const col=kind==="diamond"?[.39,.85,1]:[.72,.45,.96];
      loft(m,[[.15,.005,.005],[.52,.23,.23],[.76,.26,.26],[.96,.1,.1],[1,.003,.003]],col,6,.2);
    }else if(kind==="jewelry"){
      const p=[];for(let i=0;i<=32;i++){const a=i*Math.PI*2/32;p.push([Math.cos(a)*.22,.57+Math.sin(a)*.22,0]);}
      tube(m,p,p.map(()=>.035),gold,0,8);
      oval(m,[0,.81,0],[.095,.11,.065],[.9,.26,.43]);
    }else if(kind==="bean"){
      oval(m,[0,.5,0],[.23,.14,.15],[.42,.73,.18],0,20,12);
      oval(m,[.11,.52,0],[.14,.14,.14],[.52,.82,.21],0,16,10);
    }else if(kind==="food"){
      oval(m,[0,.52,0],[.22,.21,.21],[.82,.21,.14],0,20,12);
      tube(m,[[0,.69,0],[.03,.82,0]],[.025,.018],cork);
      oval(m,[.12,.78,0],[.12,.045,.065],[.32,.62,.2]);
    }else{
      const col=colors[kind]||glass;
      loft(m,[[.2,.14,.14],[.24,.19,.19],[.48,.2,.2],[.62,.12,.12],[.68,.075,.075]],col,24,.09);
      loft(m,[[.65,.076,.076],[.77,.075,.075],[.8,.1,.1]],glass,20);
      loft(m,[[.78,.08,.08],[.88,.087,.087]],cork,16);
      tube(m,[[-.12,.3,.13],[-.15,.45,.13],[-.09,.59,.09]],[.018,.022,.006],[.86,.95,.93],0,7);
      loft(m,[[.26,.194,.194],[.28,.194,.194]],gold,24);
    }
    const out=pack(m);cache.set(key,out);return out;
  }
  return {creature,item,pack};
})();
