 // Fixed-step single-player simulation. Rendering and UI read state and events.
const RiftSim = (() => {
  const W=RiftWorld,dtFixed=1/30;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const itemDefs={
    heal:{name:"Healing draught",description:"Restores 55 health.",color:"#f2829c"},
    bean:{name:"Senzu Bean",description:"Fully restores health and energy.",color:"#a8df78"},
    energy:{name:"Aether vial",description:"Restores 55 energy.",color:"#6dcfff"},
    boost:{name:"Power bloom",description:"Increases damage by 25% for 12 seconds.",color:"#d1a1ff"}
  };
  function actor(id,c,x,z){
    return {id,characterId:c.id,x,z,y:W.ground(x,z),yaw:0,hp:c.maxHealth,energy:100,
      jump:0,vertical:0,grounded:true,dodge:0,dodgeCd:0,dodgeX:0,dodgeZ:0,
      guard:false,stun:0,hitFlash:0,attackCd:0,specialCd:0,action:0,actionMax:0,
      pose:"idle",speed:0,form:0,formCd:0,boost:0,ultimate:25,chain:0,alive:true,windup:0,
      brain:null};
  }
  function create(id,mode="trial"){
    const adventure=mode==="adventure",c=adventure?RiftData.henzo:RiftData.get(id);
    const start=adventure?W.city.arrival:{x:0,z:-12},player=actor("player",c,start.x,start.z);
    const positions=adventure?RiftAdventure.encounters.map(e=>[e.x,e.z]):[[10,9],[-13,25],[24,35]];
    const bots=positions.map(([x,z],i)=>{
      const b=actor("bot-"+i,RiftData.roster[(i*13+2)%60],x,z);
      b.brain={mode:adventure?RiftAdventure.encounters[i].kind:["patrol","circle","guardian"][i],wake:adventure?0:5+i*5,
        think:0,attack:0,originX:x,originZ:z,phase:i*2};
      b.hp=adventure?RiftAdventure.encounters[i].hp:[90,100,115][i];
      b.maxHp=b.hp;b.yaw=Math.PI;return b;
    });
    const w={tick:0,time:0,player,bots,items:[],
      inventory:{heal:1,bean:0,energy:1,boost:0},events:[],effects:[],result:null,mode,
      stats:{eliminations:0,damage:0,items:0}};
    return adventure?RiftAdventure.setup(w):w;
  }
  function move(a,dx,dz){
    if(!dx&&!dz)return;
    const x=a.x+dx,z=a.z+dz;
    if(!W.blocked(x,a.z))a.x=x;
    if(!W.blocked(a.x,z))a.z=z;
    a.y=W.ground(a.x,a.z);
  }
  function pose(a,name,duration){
    a.pose=name;a.action=duration;a.actionMax=duration;
  }
  function useItem(w,kind){
    if(w.mode==="adventure")return RiftAdventure.use(w,kind);
    const p=w.player,c=RiftData.get(p.characterId);
    if(w.result||!p.alive||!itemDefs[kind]||!w.inventory[kind])return false;
    if(kind==="heal"&&p.hp>=c.maxHealth||kind==="energy"&&p.energy>=100||
      kind==="bean"&&p.hp>=c.maxHealth&&p.energy>=100)return false;
    w.inventory[kind]--;
    if(kind==="heal")p.hp=Math.min(c.maxHealth,p.hp+55);
    if(kind==="bean"){p.hp=c.maxHealth;p.energy=100;}
    if(kind==="energy")p.energy=Math.min(100,p.energy+55);
    if(kind==="boost")p.boost=12;
    w.stats.items++;w.events.push({type:"item",kind});return true;
  }
  function collect(w){
    const p=w.player;
    const item=w.items.filter(i=>!i.taken&&distance(i,p)<2.5).sort((a,b)=>distance(a,p)-distance(b,p))[0];
    if(!item)return false;
    item.taken=true;w.inventory[item.kind]++;
    w.effects.push({type:"collect",x:item.x,y:W.ground(item.x,item.z)+1,z:item.z,yaw:0,color:[.65,.95,.8],life:.8,max:.8,range:3});
    w.events.push({type:"collect",kind:item.kind,x:item.x,z:item.z});return true;
  }
  function botInput(w,b,dt){
    const p=w.player,brain=b.brain,dx=p.x-b.x,dz=p.z-b.z,d=Math.hypot(dx,dz)||1;
    brain.phase+=dt;
    if(!p.alive)return {};
    if(w.time<brain.wake)return {yaw:brain.phase,x:Math.cos(brain.phase*.8)*.12,z:Math.sin(brain.phase*.8)*.12};
    if(b.windup>0){
      b.windup-=dt;
      if(b.windup<=0){brain.attack=2.1+(brain.mode==="guardian"?.7:0);brain.strikes=(brain.strikes||0)+1;return {yaw:Math.atan2(dx,dz),attack:true,special:brain.mode==="caster"||brain.strikes%3===0,ultimate:brain.mode==="warden"&&b.ultimate>=100};}
      return {yaw:Math.atan2(dx,dz)};
    }
    brain.attack=Math.max(0,brain.attack-dt);
    if(d>25)return {};
    const yaw=Math.atan2(dx,dz),data=RiftData.get(b.characterId),
      range=brain.mode==="caster"?data.special.range*.8:data.attack.range;
    if(d<range+1&&brain.attack<=0){
      b.windup=brain.mode==="warden"?1.75:brain.mode==="caster"?1.55:brain.mode==="guardian"?1.45:1.05;
      pose(b,"windup",b.windup);w.events.push({type:"telegraph",id:b.id});return {yaw};
    }
    const approach=brain.mode==="caster"&&d<range*.5?-.8:d>range*.8?1:0;
    const strafe=brain.mode==="circle"||brain.mode==="duelist"?Math.sin(brain.phase*1.8)*.85:
      brain.mode==="caster"?.45*Math.sin(brain.phase):brain.mode==="guardian"?.18:.35*Math.sin(brain.phase);
    return {x:dx/d*approach+Math.cos(yaw)*strafe,z:dz/d*approach-Math.sin(yaw)*strafe,yaw,
      guard:brain.mode==="sentinel"&&Math.sin(brain.phase*1.4)>.85};
  }
  function scheduledBotInput(w,b,dt){
    const d=distance(w.player,b),brain=b.brain;
    // Distant opponents already have no pursuit input. Keep their timers
    // advancing without evaluating steering every simulation tick.
    if(d>30&&!b.windup){
      brain.phase+=dt;brain.attack=Math.max(0,brain.attack-dt);
      brain.think=0;brain.cached=null;return {};
    }
    if(d>12&&!b.windup){
      brain.think=(brain.think||0)+dt;
      if(brain.cached&&brain.think<.1)return brain.cached;
      const elapsed=brain.think;brain.think=0;
      return brain.cached=botInput(w,b,elapsed);
    }
    brain.think=0;brain.cached=null;return botInput(w,b,dt);
  }
  function step(w,cmd={},dt=dtFixed){
    if(w.result)return;
    w.tick++;w.time+=dt;w.events=[];
    if(w.buffs)for(const k of Object.keys(w.buffs))w.buffs[k]=Math.max(0,w.buffs[k]-dt);
    const all=[w.player,...w.bots],attacks=[];
    for(const a of all){
      for(const k of ["dodge","dodgeCd","stun","hitFlash","attackCd","specialCd","form","formCd","boost","action"])
        a[k]=Math.max(0,a[k]-dt);
      if(!a.action)a.pose="idle";
      if(!a.alive)continue;
      const c=RiftData.get(a.characterId),input=a===w.player?cmd:scheduledBotInput(w,a,dt);
      if(Number.isFinite(input.yaw))a.yaw=input.yaw;
      a.guard=!!input.guard&&a.energy>0&&!a.dodge&&!a.stun;
      a.ultimate=Math.min(100,a.ultimate+dt*1.8);
      a.energy=Math.min(100,Math.max(0,a.energy+(a.guard?-7:12)*dt));
      if(input.jump&&a.grounded&&!a.stun){a.vertical=7;a.grounded=false;pose(a,"jump",.35);}
      if(!a.grounded){
        a.vertical-=18*dt;a.jump+=a.vertical*dt;
        if(a.jump<=0){a.jump=0;a.vertical=0;a.grounded=true;pose(a,"land",.2);w.events.push({type:"land",id:a.id});}
      }
      let mx=Number.isFinite(input.x)?input.x:0,mz=Number.isFinite(input.z)?input.z:0;
      const len=Math.max(1,Math.hypot(mx,mz));mx/=len;mz/=len;
      if(input.dodge&&!a.dodgeCd&&!a.stun&&a.energy>=14){
        a.dodge=.26;a.dodgeCd=1.25;a.energy-=14;
        const l=Math.hypot(mx,mz);
        a.dodgeX=l?mx/l:Math.sin(a.yaw);a.dodgeZ=l?mz/l:Math.cos(a.yaw);
        pose(a,"dodge",.26);w.events.push({type:"dodge",id:a.id});
      }
      if(input.transform&&!a.formCd&&a.energy>=35&&!a.stun){
        a.energy-=35;a.form=c.transformation.duration;a.formCd=c.transformation.cooldown;
        w.events.push({type:"form",id:a.id});
      }
      const canAttack=!a.stun&&!a.dodge&&!a.guard;
      if(canAttack&&input.ultimate&&a.ultimate>=100){
        a.ultimate=0;pose(a,"ultimate",.95);
        attacks.push({a,range:c.ultimate.range,damage:c.ultimate.damage,shape:"ring",ultimate:true});
        w.events.push({type:"ultimate",id:a.id});
      }else if(canAttack&&input.special&&!a.specialCd&&a.energy>=c.special.cost){
        a.energy-=c.special.cost;a.specialCd=c.special.cooldown;pose(a,"special",.65);
        attacks.push({a,range:c.special.range,damage:c.special.damage,shape:c.special.shape});
        w.events.push({type:"attack",id:a.id,shape:c.special.shape});
      }else if(canAttack&&input.attack&&!a.attackCd){
        a.attackCd=c.attack.rate;a.chain++;pose(a,a.chain%3===0?"kick":"attack",Math.min(.4,c.attack.rate));
        attacks.push({a,range:c.attack.range,damage:c.attack.damage,shape:c.attack.shape,primary:true});
        w.events.push({type:"attack",id:a.id,shape:c.special.shape});
      }
      let speed=input.run?7:4.6;
      if(a.guard)speed=2.2;
      if(a.stun)speed=0;
      if(["attack","kick","special","ultimate"].includes(a.pose))speed*=.55;
      if(a.brain?.mode==="warden")speed*=.85;
      if(a===w.player&&w.buffs?.speed)speed*=1.35;
      if(a.dodge){mx=a.dodgeX;mz=a.dodgeZ;speed=19;}
      a.speed=Math.hypot(mx,mz)*speed;
      move(a,mx*speed*dt,mz*speed*dt);
    }
    if(w.mode==="adventure")RiftAdventure.updatePet(w,dt);
    for(const hit of attacks){
      const {a,range,damage,shape,primary,ultimate}=hit,c=RiftData.get(a.characterId);
      w.effects.push({type:primary?("basic-"+shape):shape,x:a.x,y:a.y+1.1+a.jump,z:a.z,yaw:a.yaw,
        color:c.color,variant:c.variant,life:ultimate?.95:.42,max:ultimate?.95:.42,range:Math.min(range,11),ultimate:!!ultimate});
      for(const t of all){
        if(t===a||!t.alive||t.dodge||Math.abs(t.jump-a.jump)>1.7||(a!==w.player&&t!==w.player))continue;
        const d=distance(a,t),f=((t.x-a.x)*Math.sin(a.yaw)+(t.z-a.z)*Math.cos(a.yaw))/(d||1);
        const radial=(!primary&&(shape==="ring"||shape==="burst"||shape==="spiral"))||(primary&&shape==="ring");
        if(d>range||(!radial&&f<(shape==="ray"?.88:.38)))continue;
        const tc=RiftData.get(t.characterId),power=(a.form?c.transformation.multiplier:1)*(a.boost?1.25:1)*
          (a===w.player&&w.buffs?.attack?1.3:1)*(a===w.player?1+(w.charm||0)*.06:1);
        const facing=((a.x-t.x)*Math.sin(t.yaw)+(a.z-t.z)*Math.cos(t.yaw))/(d||1);
        const guarded=t.guard&&facing>0;
        const amount=damage*power*(guarded?1-tc.defense:1)*(t===w.player&&w.buffs?.defense?.7:1);
        t.hp=Math.max(0,t.hp-amount);t.hitFlash=.2;
        if(!guarded){t.stun=.14;pose(t,"hurt",.18);}
        if(a===w.player){w.stats.damage+=amount;a.ultimate=Math.min(100,a.ultimate+9);}
        w.events.push({type:guarded?"blocked":"hit",id:t.id,amount:Math.round(amount)});
        if(t.hp<=0){
          t.alive=false;t.guard=false;t.downAt=w.time;pose(t,"down",1.5);
          if(a===w.player)w.stats.eliminations++;
          if(w.mode==="adventure"&&t!==w.player)RiftAdventure.drop(w,t);
          else if(w.mode==="trial"&&t!==w.player){
            const index=Number(t.id.split("-")[1]);
            w.items.push({id:index,x:t.x,z:t.z,kind:["heal","bean","boost"][index%3],taken:false});
          }
          w.events.push({type:"down",id:t.id});
        }
      }
    }
    for(const f of w.effects)f.life-=dt;
    w.effects=w.effects.filter(f=>f.life>0);
    if(!w.player.alive)w.result="defeat";
    else if(w.mode==="adventure"){
      if(RiftAdventure.goalReady(w)&&distance(w.player,W.city.goal)<3)w.result="victory";
    }else if(w.bots.every(b=>!b.alive))w.result="victory";
  }
  return {create,step,useItem,collect,itemDefs,distance,dtFixed,height:W.height};
})();
