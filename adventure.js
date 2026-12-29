// Adventure content and economy. Supplies enter the world only through encounters.
const RiftAdventure = (() => {
  const W=RiftWorld;
  const heroId="henzo";
  const items={
    food:{name:"Sunfruit",kind:"consumable",price:25,sell:8,description:"Restores 35 health."},
    heal:{name:"Healing draught",kind:"consumable",price:35,sell:12,description:"Restores 55 health."},
    bean:{name:"Senzu Bean",kind:"consumable",price:95,sell:35,description:"Restores all health and energy."},
    energy:{name:"Aether vial",kind:"consumable",price:40,sell:14,description:"Restores 55 energy."},
    speed:{name:"Speed Boost Potion",kind:"consumable",price:65,sell:22,description:"Increases movement speed for 15 seconds."},
    attack:{name:"Attack Boost Potion",kind:"consumable",price:70,sell:25,description:"Increases attack power for 15 seconds."},
    defense:{name:"Defence Boost Potion",kind:"consumable",price:70,sell:25,description:"Reduces incoming damage for 15 seconds."},
    diamond:{name:"Rare Diamond",kind:"treasure",price:0,sell:110,description:"A rare crystalline treasure."},
    jewelry:{name:"Sunstone Jewellery",kind:"treasure",price:0,sell:65,description:"A crafted city ornament."},
    material:{name:"Aether Fragment",kind:"material",price:30,sell:8,description:"Used to upgrade your resonance charm."}
  };
  const npcs=[
    {id:"guide",name:"Captain Ilya",x:-5,z:-89,characterId:"rift-04",role:"guide",
      lines:["Welcome to Aurelward, HENZO. The palace beacon has gone dark.","Follow the bright central avenue north. The warden guards the palace steps."]},
    {id:"merchant",name:"Nami the trader",x:8,z:-55,characterId:"rift-05",role:"shop",
      lines:["Welcome to my stall. I trade supplies and buy treasures for BOUNTY."]},
    {id:"scholar",name:"Archivist Ren",x:-8,z:-25,characterId:"rift-01",role:"quest",
      lines:["Three survey lanterns record the city's history. Inspect them for me and I will reward your findings."]},
    {id:"steward",name:"Steward Sora",x:5,z:70,characterId:"rift-03",role:"palace",
      lines:["The palace is beyond these steps. Defeat the warden and approach the entrance."]},
    {id:"gardener",name:"Mira the gardener",x:-4,z:-73,characterId:"rift-12",role:"citizen",outfit:[.39,.57,.34],
      lines:["The sunflowers turn toward the palace beacon. We hope it will shine again soon."]},
    {id:"artisan",name:"Tarin the artisan",x:4,z:-35,characterId:"rift-22",role:"citizen",outfit:[.67,.39,.24],
      lines:["These roof tiles were fired by the river. Each district has its own colors."]},
    {id:"courier",name:"Aya the courier",x:-4,z:12,characterId:"rift-31",role:"citizen",outfit:[.43,.42,.68],
      lines:["The bridges are still open. You can reach the western gardens across the river."]},
    {id:"elder",name:"Elder Vale",x:4,z:52,characterId:"rift-41",role:"citizen",outfit:[.7,.52,.31],
      lines:["Three survey lanterns mark the old city route. Archivist Ren can reward your findings."]}
  ];
  const beacons=[{x:-8,z:-65},{x:8,z:-25},{x:-8,z:35}];
  const encounters=[
    {x:5,z:-58,kind:"sentinel",hp:95,level:1},
    {x:-7,z:-17,kind:"duelist",hp:110,level:2},
    {x:9,z:29,kind:"caster",hp:125,level:3},
    {x:0,z:66,kind:"warden",hp:240,level:5}
  ];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  // Short, obstacle-checked walks leave important service NPCs at their posts.
  const routes=new Map();
  function citizenPose(n,w){
    const index=npcs.indexOf(n),baseYaw=.35+index*.73;
    let x=n.x,z=n.z,yaw=baseYaw,speed=0;
    if(n.role==="citizen"){
      if(!routes.has(n.id)){
        let end=[n.x,n.z];
        for(const a of [baseYaw,baseYaw+Math.PI/2,baseYaw+Math.PI,baseYaw-Math.PI/2]){
          const dx=Math.sin(a)*2.1,dz=Math.cos(a)*2.1;
          if([.25,.5,.75,1].every(k=>!W.blocked(n.x+dx*k,n.z+dz*k,.4))){end=[n.x+dx,n.z+dz];break;}
        }
        routes.set(n.id,end);
      }
      const [ex,ez]=routes.get(n.id),dx=ex-n.x,dz=ez-n.z,
        t=((w.time||0)/(14+index*.8)+index*.137)%1,heading=Math.atan2(dx,dz);
      let k=0;
      if(t<.32){k=smooth(t/.32);yaw=heading;speed=Math.sin(Math.PI*t/.32)*1.2;}
      else if(t<.5){k=1;yaw=turn(heading,heading+Math.PI,smooth((t-.32)/.18));}
      else if(t<.82){k=1-smooth((t-.5)/.32);yaw=heading+Math.PI;speed=Math.sin(Math.PI*(t-.5)/.32)*1.2;}
      else {yaw=turn(heading+Math.PI,heading+Math.PI*2,smooth((t-.82)/.18));}
      x+=dx*k;z+=dz*k;if(!dx&&!dz)speed=0;
    }
    const d=dist({x,z},w.player),attention=1-smooth((d-2)/2);
    if(attention>0){yaw=turn(yaw,Math.atan2(w.player.x-x,w.player.z-z),attention);speed*=1-attention;}
    return {x,z,yaw,speed,talking:d<2.5};
  }
  function setup(w){
    w.mode="adventure";w.wallet=0;w.bag={food:0,heal:1,bean:0,energy:1,speed:0,attack:0,defense:0,diamond:0,jewelry:0,material:0};
    w.drops=[];w.survey=[false,false,false];w.surveyPaid=false;w.charm=0;w.buffs={speed:0,attack:0,defense:0};
    w.pet={type:"fox",x:w.player.x-1.5,z:w.player.z-1.5,y:w.player.y,yaw:0,phase:0};
    w.stats.loot=0;return w;
  }
  function drop(w,b){
    const i=Number(b.id.split("-")[1]),rewards=[
      [["bounty",35],["food",1],["material",1]],
      [["bounty",45],["jewelry",1],["speed",1]],
      [["bounty",55],["diamond",1],["attack",1]],
      [["bounty",120],["diamond",2],["defense",1],["bean",1],["material",3]]
    ][i]||[];
    rewards.forEach(([kind,count],j)=>{
      const a=j*2*Math.PI/rewards.length,x=b.x+Math.cos(a)*1.05,z=b.z+Math.sin(a)*1.05;
      w.drops.push({id:b.id+"-"+j,kind,count,x:W.blocked(x,z)?b.x:x,z:W.blocked(x,z)?b.z:z,taken:false});
    });
  }
  function nearby(w){
    const p=w.player;
    const choices=[
      ...w.drops.filter(d=>!d.taken).map(d=>({type:"drop",data:d})),
      ...npcs.map(n=>({type:"npc",data:{...n,...citizenPose(n,w)}})),
      ...beacons.map((b,i)=>({type:"beacon",data:{...b,index:i}})),
      {type:"goal",data:W.city.goal}
    ];
    return choices.filter(c=>dist(c.data,p)<3).sort((a,b)=>dist(a.data,p)-dist(b.data,p))[0]||null;
  }
  function collect(w,d){
    if(!d||d.taken||dist(d,w.player)>3||w.result)return false;
    d.taken=true;if(d.kind==="bounty")w.wallet+=d.count;else w.bag[d.kind]+=d.count;
    w.stats.loot++;return true;
  }
  function survey(w,i){
    if(w.survey[i])return false;w.survey[i]=true;return true;
  }
  function claim(w){
    if(w.surveyPaid||!w.survey.every(Boolean))return false;
    w.surveyPaid=true;w.wallet+=80;return true;
  }
  function buy(w,k){
    const d=items[k];if(!d||d.price<=0||w.wallet<d.price)return false;
    w.wallet-=d.price;w.bag[k]++;return true;
  }
  function sell(w,k){
    const d=items[k];if(!d||!["treasure","material"].includes(d.kind)||!w.bag[k])return false;
    w.bag[k]--;w.wallet+=d.sell;return true;
  }
  function upgrade(w){
    const cost=40*(w.charm+1),m=w.charm+1;
    if(w.charm>=3||w.wallet<cost||w.bag.material<m)return false;
    w.wallet-=cost;w.bag.material-=m;w.charm++;return true;
  }
  function use(w,k){
    const p=w.player,c=RiftData.get(p.characterId);
    if(w.result||!w.bag[k]||items[k]?.kind!=="consumable")return false;
    if((k==="heal"||k==="food")&&p.hp>=c.maxHealth||k==="energy"&&p.energy>=100||k==="bean"&&p.hp>=c.maxHealth&&p.energy>=100)return false;
    w.bag[k]--;
    if(k==="food")p.hp=Math.min(c.maxHealth,p.hp+35);
    if(k==="heal")p.hp=Math.min(c.maxHealth,p.hp+55);
    if(k==="bean"){p.hp=c.maxHealth;p.energy=100;}
    if(k==="energy")p.energy=Math.min(100,p.energy+55);
    if(k in w.buffs)w.buffs[k]=15;
    w.stats.items++;return true;
  }
  function updatePet(w,dt){
    const p=w.pet,h=w.player;if(!p)return;
    const follow=p.type==="rabbit"?1.65:2.1,orbit=p.type==="bird"?Math.sin(w.time*1.7)*1.15:0;
    const tx=h.x-Math.sin(h.yaw)*follow+Math.cos(h.yaw)*orbit,tz=h.z-Math.cos(h.yaw)*follow-Math.sin(h.yaw)*orbit,
      dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);
    if(d>18){p.x=tx;p.z=tz;}else if(d>.25){
      const rate=p.type==="rabbit"?5.8:p.type==="bird"?7:4.8;
      const k=Math.min(d,dt*(d>4?8:rate))/d,nx=p.x+dx*k,nz=p.z+dz*k;
      if(!W.blocked(nx,p.z,.2))p.x=nx;if(!W.blocked(p.x,nz,.2))p.z=nz;
      const target=Math.atan2(dx,dz);p.yaw+=Math.atan2(Math.sin(target-p.yaw),Math.cos(target-p.yaw))*Math.min(1,dt*9);
    }
    p.phase+=dt*(d>.3?5:1);
    p.y=W.ground(p.x,p.z)+(p.type==="bird"?1.15+Math.sin(p.phase)*.15:
      p.type==="rabbit"&&d>.3?Math.max(0,Math.sin(p.phase*2))*.11:0);
  }
  function goalReady(w){return !w.bots.find(b=>b.id==="bot-3").alive;}
  return {heroId,items,npcs,beacons,encounters,setup,drop,nearby,citizenPose,collect,survey,claim,buy,sell,upgrade,use,updatePet,goalReady};
})();
