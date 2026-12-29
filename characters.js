// Character data is independent of rendering and simulation.
const RiftData = (() => {
  const classes=["Legend","Demon","Monster","Savior","Human"];
  const names=["Aster","Kael","Mira","Vale","Nyra","Orin","Luma","Eris","Sol","Iris","Rune","Zeph"];
  const titles=["Dawn","Ash","Wild","Halo","Mist"];
  const colors=[[.28,.79,1],[.98,.32,.48],[.65,.43,1],[1,.76,.28],[.26,.9,.66]];
  const styles=[
    {name:"Astral duelist",range:3.5,damage:19,rate:.42,specialRange:8,special:38,shape:"arc",defense:.55},
    {name:"Ember striker",range:3,damage:24,rate:.62,specialRange:5,special:48,shape:"burst",defense:.45},
    {name:"Primal guardian",range:3.8,damage:22,rate:.7,specialRange:6,special:36,shape:"ring",defense:.7},
    {name:"Solar caster",range:9,damage:13,rate:.52,specialRange:12,special:32,shape:"ray",defense:.5},
    {name:"Wind dancer",range:4.4,damage:15,rate:.32,specialRange:9,special:31,shape:"spiral",defense:.5}
  ];
  const roster=Array.from({length:60},(_,i)=>{
    const k=i%5,s=styles[k],variant=Math.floor(i/5),owner=names[variant];
    return {id:"rift-"+String(i+1).padStart(2,"0"),name:names[Math.floor(i/5)]+" "+titles[k],
      classification:classes[k],color:colors[k].map((v,j)=>Math.min(1,v*(.87+(Math.floor(i/5)%4)*.045)+(j===(Math.floor(i/5)%3)?.025:0))),style:k,variant,styleName:s.name+" · "+owner,
      maxHealth:[160,155,180,145,150][k],energy:100,
      attack:{name:owner+" · "+["Astral Sweep","Ember Flurry","Guardian Ring","Solar Ray","Gale Step"][k],range:s.range,damage:s.damage+(Math.floor(i/5)%3)-1,rate:s.rate+variant*.002,shape:s.shape},
      special:{name:owner+" · "+["Astral Nova","Ember Bloom","Titan Halo","Solar Flare","Cyclone Veil"][k],range:s.specialRange,damage:s.special+(Math.floor(i/5)%4)-1,shape:s.shape,cost:28,cooldown:2.5},
      ultimate:{name:owner+" · "+["Starfall Halo","Inferno Bloom","Earth Resonance","Solar Zenith","Tempest Crown"][k],damage:70+k*2,range:10+k*.4},
      defense:s.defense,transformation:{duration:8,cooldown:25,multiplier:1.3}};
  });
  const henzo={id:"henzo",name:"HENZO",classification:"Human",style:0,variant:12,
    styleName:"Rift martial artist",color:[.18,.72,.86],maxHealth:170,energy:100,defense:.58,
    attack:{name:"Comet strike",range:2.9,damage:22,rate:.39,shape:"arc"},
    special:{name:"Rift palm",range:6,damage:37,shape:"burst",cost:28,cooldown:2.5},
    ultimate:{name:"Heavenfall Pulse",damage:78,range:11},transformation:{duration:8,cooldown:25,multiplier:1.3}};
  const byId=new Map([...roster,henzo].map(c=>[c.id,c]));
  return {classes,styles,roster,henzo,get:id=>byId.get(id)||roster[0]};
})();