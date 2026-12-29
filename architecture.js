// Original modular Aurelward architecture. Each plot uses one of seven building plans.
const RiftArchitecture=(()=>{
  const W=RiftWorld;
  const plaster=[[.83,.71,.52],[.78,.76,.65],[.73,.59,.48],[.7,.74,.66],[.84,.66,.52],[.69,.72,.71]];
  const tiles=[[.18,.36,.46],[.42,.26,.35],[.39,.28,.22],[.19,.39,.37],[.29,.32,.5]];
  const timber=[.36,.22,.15],stone=[.48,.51,.49],light=[.7,.65,.53],gold=[.87,.68,.34],glass=[.66,.79,.76];
  function house(out,x,z,width,depth,index,lod=0){
    const y=W.height(x,z),turn=Math.floor(W.hash(index,41)*4),swap=turn%2===1,
      w=swap?depth:width,d=swap?width:depth,m=new out.constructor(),type=index%7,
      wall=plaster[index%plaster.length],roof=tiles[(index*3+Math.floor(index/7))%tiles.length];
    function arch(cx,base,cz,ww,hh,sign){
      const zz=cz+sign*.055,r=ww/2,shoulder=base+hh-r;
      m.box(cx,base-.08,cz,ww+.22,.13,.26,light);
      m.box(cx,base,cz,ww+.13,hh-r,.14,timber);
      m.box(cx,base+.07,zz,ww-.12,hh-r-.06,.09,glass);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
        m.tri([cx,shoulder,zz],[cx+Math.cos(a)*r,shoulder+Math.sin(a)*r,zz],
          [cx+Math.cos(b)*r,shoulder+Math.sin(b)*r,zz],glass);
        const pt=(ang,rad)=>[cx+Math.cos(ang)*rad,shoulder+Math.sin(ang)*rad,zz+sign*.035];
        m.quad(pt(a,r),pt(b,r),pt(b,r+.09),pt(a,r+.09),timber);
      }
      m.box(cx,base+.04,zz+sign*.06,.055,hh-.05,.055,timber);
      m.box(cx,shoulder-.05,zz+sign*.06,ww,.055,.055,timber);
    }
    function hip(cx,cy,cz,ww,dd,h,col){
      const rings=[[ww/2,dd/2,cy],[ww*.41,dd*.41,cy+h*.25],[ww*.15,dd*.2,cy+h*.88],[ww*.04,dd*.12,cy+h]];
      const points=rings.map(([a,b,yy])=>[[cx-a,yy,cz-b],[cx+a,yy,cz-b],[cx+a,yy,cz+b],[cx-a,yy,cz+b]]);
      for(let j=0;j<points.length-1;j++)for(let i=0;i<4;i++)
        m.quad(points[j][i],points[j][(i+1)%4],points[j+1][(i+1)%4],points[j+1][i],col);
      if(!lod){
        const edge=col.map(v=>Math.min(1,v*1.22+.025));
        for(let j=0;j<points.length-1;j++)for(let i=0;i<4;i++){
          const a=points[j][i],b=points[j][(i+1)%4],c=points[j+1][i],d=points[j+1][(i+1)%4];
          const mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t+.025,p[2]+(q[2]-p[2])*t];
          m.quad(mix(a,c,0),mix(b,d,0),mix(b,d,.045),mix(a,c,.045),edge);
        }
      }
      m.box(cx,cy+h-.05,cz,ww*.11,.13,dd*.26,gold);
    }
    function gable(cx,cy,cz,ww,dd,h,col){
      const rows=[[-ww/2,cy],[-ww*.32,cy+h*.28],[0,cy+h],[ww*.32,cy+h*.28],[ww/2,cy]];
      for(let i=0;i<rows.length-1;i++){
        const [a,ay]=rows[i],[b,by]=rows[i+1];
        m.quad([cx+a,ay,cz-dd/2],[cx+a,ay,cz+dd/2],[cx+b,by,cz+dd/2],[cx+b,by,cz-dd/2],col);
        if(!lod){
          const edge=col.map(v=>Math.min(1,v*1.23+.025));
          for(const t of [.03,.52]){
            const xx=cx+a+(b-a)*t,yy=ay+(by-ay)*t+.025,
              xxx=xx+(b-a)*.025,yyy=yy+(by-ay)*.025;
            m.quad([xx,yy,cz-dd/2],[xx,yy,cz+dd/2],[xxx,yyy,cz+dd/2],[xxx,yyy,cz-dd/2],edge);
          }
        }
      }
      for(const s of [-1,1]){
        const zz=cz+s*(dd/2-.15);
        m.tri([cx-ww*.45,cy,zz],[cx+ww*.45,cy,zz],[cx,cy+h*.91,zz],wall);
        m.tube([cx-ww/2,cy,zz],[cx,cy+h,zz],.09,.09,timber,6);
        m.tube([cx,cy+h,zz],[cx+ww/2,cy,zz],.09,.09,timber,6);
      }
      m.tube([cx,cy+h,cz-dd/2-.1],[cx,cy+h,cz+dd/2+.1],.13,.13,gold,7);
    }
    function body(cx,cz,ww,dd,floors,base=y+.4,style=0){
      const h=floors*2.15;
      m.box(cx,base,cz,ww,h,dd,wall);
      if(lod>=2){
        m.box(cx,base+h-.12,cz,ww+.2,.16,dd+.2,timber);
        for(let f=0;f<floors;f++)for(const s of [-1,1]){
          const by=base+f*2.15+.5,zz=cz+s*(dd/2+.03),xx=cx+s*(ww/2+.03);
          for(const q of [-1,1]){
            const a=cx+q*ww*.27,b=cz+q*dd*.25;
            m.quad([a-.42,by,zz],[a+.42,by,zz],[a+.42,by+1.15,zz],[a-.42,by+1.15,zz],glass);
            m.quad([xx,by,b-.42],[xx,by,b+.42],[xx,by+1.15,b+.42],[xx,by+1.15,b-.42],glass);
            m.quad([a-.5,by-.07,zz],[a+.5,by-.07,zz],[a+.5,by+.025,zz],[a-.5,by+.025,zz],timber);
          }
        }
        const front=cz+dd/2+.04;
        m.quad([cx-.52,base,front],[cx+.52,base,front],[cx+.52,base+1.9,front],[cx-.52,base+1.9,front],timber);
        return base+h;
      }
      for(let f=0;f<=floors;f++){
        const yy=base+f*2.15;
        m.box(cx,yy-.07,cz,ww+.13,.13,dd+.13,f===0?stone:timber);
      }
      for(const sx of [-1,1])for(const sz of [-1,1])
        m.box(cx+sx*(ww/2-.05),base,cz+sz*(dd/2-.05),.15,h,.15,timber);
      for(let f=0;f<floors;f++){
        const by=base+f*2.15+.49;
        if(lod>0){
          for(const s of [-1,1]){
            const zz=cz+s*(dd/2+.025),xx=cx+s*(ww/2+.025);
            for(const q of [-1,1]){
              const xw=cx+q*ww*.27,zw=cz+q*dd*.25;
              m.quad([xw-.5,by,zz],[xw+.5,by,zz],[xw+.5,by+1.27,zz],[xw-.5,by+1.27,zz],timber);
              m.quad([xw-.36,by+.12,zz+s*.012],[xw+.36,by+.12,zz+s*.012],
                [xw+.36,by+1.14,zz+s*.012],[xw-.36,by+1.14,zz+s*.012],glass);
              m.quad([xx,by,zw-.5],[xx,by,zw+.5],[xx,by+1.27,zw+.5],[xx,by+1.27,zw-.5],timber);
              m.quad([xx+s*.012,by+.12,zw-.36],[xx+s*.012,by+.12,zw+.36],
                [xx+s*.012,by+1.14,zw+.36],[xx+s*.012,by+1.14,zw-.36],glass);
            }
          }
          continue;
        }
        for(const s of [-1,1]){
          const zz=cz+s*dd/2;
          if(f>0){
            m.box(cx,by-.49,zz+s*.07,.11,2.12,.1,timber);
            if(f===1){
              for(const q of [-1,1]){
                const xx=cx+q*ww*.27;
                m.box(xx,by-.22,zz+s*.21,Math.min(1.35,ww*.27),.18,.38,timber);
                m.box(xx,by-.04,zz+s*.22,Math.min(1.26,ww*.25),.13,.32,[.32,.52,.29]);
                for(const k of [-1,1])m.gem(xx+k*.27,by+.1,zz+s*.23,.09,.12,[.88,.54,.61]);
              }
            }
          }
          if(style%2===0){
            for(const q of [-1,1])arch(cx+q*ww*.27,by,zz,Math.min(1.12,ww*.23),1.35,s);
          }else{
            for(const q of [-1,1]){
              const xx=cx+q*ww*.27;
              m.box(xx,by,zz,ww*.24,1.29,.14,timber);
              m.box(xx,by+.1,zz+s*.09,ww*.20,1.06,.09,glass);
              m.box(xx,by+.1,zz+s*.15,.065,1.06,.07,timber);
              m.box(xx,by+.58,zz+s*.15,ww*.21,.065,.07,timber);
            }
          }
          const xx=cx+s*ww/2;
          for(const q of [-1,1]){
            const zz2=cz+q*dd*.25;
            m.box(xx,by,zz2,.15,1.28,Math.min(1.08,dd*.24),timber);
            m.box(xx+s*.08,by+.1,zz2,.08,1.07,Math.min(.87,dd*.19),glass);
            m.box(xx+s*.13,by+.1,zz2,.06,1.07,.055,timber);
          }
        }
      }
      m.box(cx,base,cz+dd/2+.08,1.0,1.86,.17,timber);
      m.box(cx+.34,base+.9,cz+dd/2+.19,.12,.12,.1,gold);
      m.box(cx,base-.18,cz+dd/2+.45,1.5,.2,.8,stone);
      return base+h;
    }
    function balcony(cx,cy,cz,ww){
      if(lod>=2)return;
      m.box(cx,cy,cz,ww,.14,1.05,timber);
      m.box(cx,cy+.82,cz+.49,ww,.1,.1,gold);
      for(let i=0;i<=4;i++)m.box(cx-ww/2+i*ww/4,cy+.14,cz+.49,.075,.68,.075,timber);
      for(const s of [-1,1])m.tube([cx+s*ww*.36,cy-.65,cz-.38],[cx+s*ww*.36,cy,cz+.38],.08,.08,timber,5);
    }
    m.box(0,y-.5,0,w+.25,.9,d+.25,stone);
    if(type===0){
      const top=body(0,0,w*.9,d*.92,3,y+.4,1);
      gable(0,top+.05,0,w+1,d+1,2.5,roof);balcony(0,y+2.55,d*.46+.43,w*.65);
    }else if(type===1){
      const top=body(0,0,w,d,2,y+.4,0);
      m.box(0,top,0,w+.65,.22,d+.65,roof);
      m.box(0,top+.22,-d*.12,w*.65,1.35,d*.57,wall);
      hip(0,top+1.57,-d*.12,w*.8,d*.72,1.7,roof);
      balcony(0,y+2.55,d/2+.42,w*.76);
    }else if(type===2){
      const top=body(0,0,w*.93,d*.93,4,y+.4,0);
      m.box(0,top,0,w+.5,.22,d+.5,light);
      for(const s of [-1,1]){
        m.box(s*w*.48,top+.2,0,.19,.57,d,stone);
        m.box(0,top+.2,s*d*.48,w,.57,.19,stone);
      }
      m.box(0,top+.22,-d*.12,w*.54,1.15,d*.5,wall);
      hip(0,top+1.37,-d*.12,w*.68,d*.65,1.1,roof);
    }else if(type===3){
      const top=body(-w*.17,-d*.08,w*.63,d*.84,3,y+.4,1);
      gable(-w*.17,top+.05,-d*.08,w*.72,d*.94,2.1,roof);
      const wing=body(w*.31,d*.14,w*.38,d*.63,1,y+.4,0);
      hip(w*.31,wing+.05,d*.14,w*.44,d*.75,1.1,roof);
      balcony(-w*.17,y+2.55,d*.34+.4,w*.54);
    }else if(type===4){
      const top=body(0,0,w,d,2,y+.4,0);
      hip(0,top+.05,0,w+.8,d+.8,1.1,roof);
      m.box(-w*.16,top+.35,-d*.12,w*.48,2.2,d*.46,wall);
      for(const s of [-1,1])arch(-w*.16,top+.7,-d*.12+s*d*.23,w*.24,1.5,s);
      hip(-w*.16,top+2.55,-d*.12,w*.61,d*.6,1.8,roof);
    }else if(type===5){
      const top=body(0,-d*.12,w*.93,d*.75,2,y+.4,0);
      gable(0,top+.05,-d*.12,w+ .6,d*.9,1.8,roof);
      for(const sx of [-1,0,1])m.box(sx*w*.38,y+.4,d*.44,.16,2.25,.16,timber);
      m.quad([-w/2,y+2.75,d*.52],[w/2,y+2.75,d*.52],[w/2,y+3.12,d*.19],[-w/2,y+3.12,d*.19],roof);
      for(let i=0;i<6;i++)m.box(-w*.42+i*w*.168,y+2.5,d*.52,w*.16,.25,.06,i%2?roof:gold);
    }else{
      const top=body(0,0,w*.95,d*.93,3,y+.4,0);
      m.box(0,top,0,w+.35,.24,d+.35,light);
      const r=Math.min(w,d)*.35;
      m.cone(0,top+.24,0,r,.48,stone,12,r);
      for(let j=0;j<4;j++){
        const a=j*Math.PI/8,b=(j+1)*Math.PI/8;
        m.cone(0,top+.72+Math.sin(a)*r*.85,0,Math.cos(a)*r,(Math.sin(b)-Math.sin(a))*r*.85,roof,12,Math.max(.03,Math.cos(b)*r));
      }
      m.gem(0,top+.72+r*.85,0,.16,.4,gold);
    }
    if(type!==6){
      m.box(w*.31,y+5.0,-d*.25,.43,1.8,.43,stone);
      m.box(w*.31,y+6.8,-d*.25,.57,.16,.57,timber);
    }
    const angle=turn*Math.PI/2,co=Math.cos(angle),si=Math.sin(angle);
    for(let i=0;i<m.v.length;i+=9){
      const a=m.v[i],b=m.v[i+2],nx=m.v[i+3],nz=m.v[i+5];
      const isWall=m.v[i+6]===wall[0]&&m.v[i+7]===wall[1]&&m.v[i+8]===wall[2],
        shade=isWall?.82+.18*Math.min(1,Math.max(0,(m.v[i+1]-y)/3)):1;
      out.v.push(x+a*co+b*si,m.v[i+1],z-a*si+b*co,nx*co+nz*si,m.v[i+4],-nx*si+nz*co,
        m.v[i+6]*shade,m.v[i+7]*shade,m.v[i+8]*shade);
    }
    const shadow=(a,b)=>[a,W.height(a,b)+.06,b];
    out.quad(shadow(x-width/2,z-depth/2),shadow(x+width/2+1.1,z-depth/2-.7),
      shadow(x+width/2+1.1,z+depth/2-.7),shadow(x-width/2,z+depth/2),[.25,.38,.28]);
  }
  return {house};
})();
