(() => {
  const $=id=>document.getElementById(id),canvas=$("world");
  let mode="adventure",selected="henzo",world=RiftSim.create(selected,mode),screen="menu",modal="",storyIndex=0,storyStarted=0,sprintLocked=false;
  let yaw=0,pitch=.28,zoom=5.8,camYaw=0,camPitch=.28,camZoom=5.8,acc=0,last=0,clock=0,endAge=0,drag=null,mousePoint=null,toastTimer=0,mapTick=0,hudTick=0;
  let loadingMatch=false,loadGeneration=0,loadTimer=0;
  const keys=new Set(),pending={},settings={quality:"auto",sensitivity:.6,motion:true,sound:true,sprintLock:false,pet:"fox",perf:false,
    shadows:true,effects:true,adaptive:true};
  try{Object.assign(settings,JSON.parse(localStorage.getItem("rift-settings")||"{}"));}catch(_){}
  if(!settings.cameraV3){settings.sensitivity=Math.min(settings.sensitivity,.65);settings.cameraV3=true;save();}
  function save(){try{localStorage.setItem("rift-settings",JSON.stringify(settings));}catch(_){}}
  const glyphs={heal:"✚",bean:"❧",energy:"✦",boost:"✿"};
  function toast(s){$("toast").textContent=s;$("toast").style.opacity=1;clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$("toast").style.opacity=0,1400);}
  let audio=null,frameAverage=1/60,perfTick=0,renderScale=1,scaleTick=0,qualityTick=0,autoQuality="low",
    adaptiveProbe=null,probeCooldown=0,skillSignature="",walletSignature=-1,barSignature="";
  function sound(type){
    if(!settings.sound)return;
    try{
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      audio=audio||new AC();if(audio.state==="suspended")audio.resume().catch(()=>{});
      const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
      o.type=type==="hit"?"triangle":"sine";o.frequency.setValueAtTime({attack:280,hit:155,collect:620,form:420,ui:480}[type]||350,t);
      o.frequency.exponentialRampToValueAtTime(type==="collect"?950:180,t+.11);
      g.gain.setValueAtTime(.035,t);g.gain.exponentialRampToValueAtTime(.001,t+.14);
      o.connect(g);g.connect(audio.destination);o.onended=()=>{o.disconnect();g.disconnect();};o.start(t);o.stop(t+.15);
    }catch(_){}
  }
  function createWorld(){const w=RiftSim.create(selected,mode);if(w.pet)w.pet.type=settings.pet||"fox";return w;}
  function clearInput(){
    keys.clear();drag=null;mousePoint=null;sprintLocked=false;
    if(document.pointerLockElement===canvas)document.exitPointerLock?.();
    for(const k of Object.keys(pending))delete pending[k];
  }
  function showScreen(next){
    if(loadingMatch){loadingMatch=false;loadGeneration++;clearTimeout(loadTimer);$("loading").hidden=true;}
    screen=next;last=0;if(next==="menu"){mode="adventure";selected="henzo";}closeModal();clearInput();acc=0;
    $("menu").hidden=next!=="menu";$("lobby").hidden=next!=="lobby";$("hud").hidden=next!=="field";$("story").hidden=next!=="story";
    document.body.classList.toggle("cinematic",next==="story");
    document.body.classList.toggle("field",next==="field");
    if(next==="menu"||next==="lobby"){world=createWorld();updateHero();}
  }
  function openModal(kind,html,wide=false){
    modal=kind;clearInput();$("dialog").className="dialog glass"+(wide?" wide":"");
    $("dialog").innerHTML=html;$("overlay").hidden=false;
  }
  function closeModal(){modal="";$("overlay").hidden=true;clearInput();}
  function updateHero(){
    const c=RiftData.get(selected);
    $("previewName").textContent=c.name;$("previewStyle").textContent=c.classification+" · "+c.styleName;
    $("heroSelect").value=selected;$("heroSelect").disabled=mode==="adventure";$("modeSelect").value=mode;
    $("heroDetails").innerHTML="<strong>"+c.classification+" · "+c.styleName+"</strong>"+
      "Health "+c.maxHealth+" · Attack "+c.attack.damage+" · Special "+c.special.shape+
      "<br>Guard efficiency "+Math.round(c.defense*100)+"%";
  }
  function choose(id){selected=mode==="adventure"?"henzo":RiftData.get(id).id;world=createWorld();updateHero();}
  $("heroSelect").innerHTML='<option value="henzo">HENZO · Human</option>'+RiftData.roster.map(c=>'<option value="'+c.id+'">'+c.name+" · "+c.classification+"</option>").join("");
  $("heroSelect").onchange=e=>choose(e.target.value);
  $("modeSelect").onchange=e=>{mode=e.target.value;choose(mode==="adventure"?"henzo":RiftData.roster[0].id);};
  function codex(){
    let viewed=selected;
    openModal("codex",'<div class="kicker">CHAMPION ARCHIVE</div><h2>Character archive</h2>'+
      '<p>Explore the 60 champion records and their five combat styles.</p>'+
      '<label for="codexSelect">Champion</label><select id="codexSelect">'+
      [RiftData.henzo,...RiftData.roster].map(r=>'<option value="'+r.id+'" '+(r.id===viewed?"selected":"")+'>'+r.name+" · "+r.classification+"</option>").join("")+
      '</select><div id="codexDetails" class="hero-details"></div><div class="row"><button data-action="close">Close</button>'+
      '<button class="primary" data-action="play">Lobby</button></div>',true);
    function details(){const r=RiftData.get(viewed);$("codexDetails").innerHTML="<strong>"+r.classification+" · "+r.styleName+
      "</strong>Health "+r.maxHealth+" · "+r.attack.name+" "+r.attack.damage+" · Reach "+r.attack.range+" m<br>Special: "+r.special.name+" ("+r.special.shape+")"+
      " · "+r.special.damage+" damage · "+r.special.cost+" energy<br>Transformation: 8 seconds · +30% power";}
    details();$("codexSelect").onchange=e=>{viewed=e.target.value;details();};
  }
  function settingsModal(){
    openModal("settings",'<div class="kicker">PREFERENCES</div><h2>Settings</h2>'+
      '<div class="setting"><span>Render quality</span><select id="quality"><option>auto</option><option>low</option><option>medium</option><option>high</option></select></div>'+
      '<div class="setting"><span>World shadows</span><input id="shadows" type="checkbox"></div>'+
      '<div class="setting"><span>Animated effects</span><input id="effects" type="checkbox"></div>'+
      '<div class="setting"><span>Adaptive resolution</span><input id="adaptive" type="checkbox"></div>'+
      '<div class="setting"><span>Mouse sensitivity</span><input id="sensitivity" type="range" min=".2" max="1.5" step=".1"></div>'+
      '<p>Move the mouse over the scene to look. Use Lock mouse for continuous rotation and Esc to release it.</p>'+
      '<div class="setting"><span>Menu camera motion</span><input id="motion" type="checkbox"></div>'+
      '<div class="setting"><span>Sound effects</span><input id="sound" type="checkbox"></div>'+
      '<div class="setting"><span>Sprint lock</span><input id="sprintLock" type="checkbox"></div><div class="setting"><span>Performance display</span><input id="perfSetting" type="checkbox"></div>'+
      '<button class="primary full" data-action="close">Done</button>');
    $("perfSetting").checked=settings.perf;
    for(const k of ["shadows","effects","adaptive"])$(k).checked=settings[k];
    $("quality").value=settings.quality;$("sensitivity").value=settings.sensitivity;
    $("motion").checked=settings.motion;$("sound").checked=settings.sound;$("sprintLock").checked=settings.sprintLock;
    for(const k of ["quality","sensitivity","motion","sound","sprintLock","perfSetting","shadows","effects","adaptive"])$(k).oninput=e=>{
      if(k==="perfSetting"){settings.perf=e.target.checked;save();return;}
      settings[k]=e.target.type==="checkbox"?e.target.checked:k==="sensitivity"?Number(e.target.value):e.target.value;save();
    };
  }
  const slotKeys=["heal","bean","energy","food","speed","attack","defense"];
  const art={};for(const k of [...slotKeys,"bounty","diamond","jewelry","material","fox","rabbit","bird"])art[k]=RiftArt.icon(k);
  const icons=art;
  let activeSlot=0;
  function pets(){
    openModal("pets",'<div class="kicker">COMPANIONS</div><h2>Choose a companion</h2><p>Your companion follows HENZO through the city.</p><div class="pet-grid">'+
      ["fox","rabbit","bird"].map(k=>'<button data-pet="'+k+'" class="'+(settings.pet===k?"chosen":"")+'">'+art[k]+'<strong>'+k[0].toUpperCase()+k.slice(1)+'</strong></button>').join("")+
      '</div><button class="full" data-action="close">Done</button>');
  }
  function confirmBuy(k){
    const d=RiftAdventure.items[k];if(!d)return;
    openModal("confirm",'<div class="kicker">CITY EXCHANGE</div><h2>Confirm purchase</h2><div class="item-row"><span class="icon">'+art[k]+
      '</span><div class="desc"><strong>'+d.name+'</strong>'+d.price+' BOUNTY</div></div><p>Balance after purchase · '+(world.wallet-d.price)+
      ' BOUNTY</p><div class="row"><button data-action="trade">Cancel</button><button class="primary" data-confirm="'+k+'">Confirm purchase</button></div>');
  }
  function inventory(){
    if(mode==="adventure"){
      openModal("inventory",'<div class="kicker">HENZO · SATCHEL</div><h2>Inventory</h2><p>BOUNTY '+world.wallet+' · Resonance charm +'+world.charm+'</p><div class="list">'+
        Object.entries(RiftAdventure.items).map(([k,d])=>'<div class="item-row"><span class="icon">'+icons[k]+'</span><div class="desc"><strong>'+d.name+" × "+world.bag[k]+'</strong>'+d.description+'</div>'+
          (d.kind==="consumable"?'<button data-use="'+k+'" '+(!world.bag[k]?"disabled":"")+'>Use</button>':"")+'</div>').join("")+
        '</div><button class="full" data-action="close">Return to field</button>');return;
    }
    openModal("inventory",'<div class="kicker">FIELD SUPPLIES</div><h2>Inventory</h2>'+
      '<p>Match time is paused while the inventory is open.</p><div class="list">'+
      Object.entries(RiftSim.itemDefs).map(([k,d],i)=>'<div class="item-row"><span class="icon" style="color:'+d.color+'">'+glyphs[k]+
        '</span><div class="desc"><strong>'+d.name+" × "+world.inventory[k]+"</strong>"+d.description+
        '</div><button data-use="'+k+'" '+(!world.inventory[k]?"disabled":"")+'>Use '+(i+1)+'</button></div>').join("")+
      '</div><button class="full" data-action="close">Return to field</button>');
  }
  function use(k){
    if(RiftSim.useItem(world,k)){toast((mode==="adventure"?RiftAdventure.items[k]:RiftSim.itemDefs[k]).name+" used");sound("collect");if(modal==="inventory")inventory();}
    else toast("Item is unavailable or unnecessary");
  }
  function trade(){
    const buyKeys=["food","heal","bean","energy","speed","attack","defense","material"];
    const sellKeys=["diamond","jewelry","material"];
    openModal("shop",'<div class="kicker">NAMI’S TRADING POST</div><h2>City exchange</h2><p>BOUNTY '+world.wallet+' · Charm +'+world.charm+'</p>'+
      '<div class="trade-grid">'+buyKeys.map(k=>{const d=RiftAdventure.items[k];return '<div class="item-row"><span class="icon">'+icons[k]+
        '</span><div class="desc"><strong>'+d.name+'</strong>'+d.price+' BOUNTY</div><button data-buy="'+k+'" '+(world.wallet<d.price?"disabled":"")+'>Buy</button></div>';}).join("")+
      '</div><div class="kicker">SELL TREASURE</div><div class="trade-grid">'+sellKeys.map(k=>{const d=RiftAdventure.items[k];return '<div class="item-row"><div class="desc"><strong>'+d.name+' × '+world.bag[k]+'</strong>'+d.sell+' BOUNTY each</div><button data-sell="'+k+'" '+(!world.bag[k]?"disabled":"")+'>Sell</button></div>';}).join("")+
      '</div><button class="full" data-action="upgrade" '+(world.charm>=3||world.wallet<40*(world.charm+1)||world.bag.material<world.charm+1?"disabled":"")+'>Upgrade charm · '+40*(world.charm+1)+' BOUNTY + '+(world.charm+1)+' fragments</button>'+
      '<button class="quiet full" data-action="close">Close exchange</button>',true);
  }
  function interact(){
    const hit=RiftAdventure.nearby(world);
    if(!hit){toast("Nothing nearby to interact with");return;}
    const d=hit.data;
    if(hit.type==="drop"){
      if(RiftAdventure.collect(world,d)){
        world.effects.push({type:"collect",x:d.x,y:RiftWorld.ground(d.x,d.z)+1,z:d.z,color:[.95,.77,.34],life:.8,max:.8});
        toast(d.kind==="bounty"?"+"+d.count+" BOUNTY":RiftAdventure.items[d.kind].name+" × "+d.count);sound("collect");
      }
    }else if(hit.type==="beacon"){
      toast(RiftAdventure.survey(world,d.index)?"Survey lantern recorded · "+world.survey.filter(Boolean).length+"/3":"Lantern already recorded");
      sound("collect");
    }else if(hit.type==="npc"){
      if(d.role==="shop"){trade();return;}
      openModal("dialogue",'<div class="kicker">AURELWARD CITIZEN</div><h2>'+d.name+'</h2>'+
        d.lines.map(line=>'<p>“'+line+'”</p>').join("")+
        (d.role==="quest"?'<p>Survey progress '+world.survey.filter(Boolean).length+'/3</p>'+
          '<button class="full" data-action="claim" '+(!world.survey.every(Boolean)||world.surveyPaid?"disabled":"")+'>Claim survey reward</button>':"")+
        '<button class="quiet full" data-action="close">Farewell</button>');
    }else if(hit.type==="goal")toast(RiftAdventure.goalReady(world)?"Palace entrance reached":"The warden still guards the palace");
  }
  const chapters=[
    ["I · THE CITY GATE","Aurelward","HENZO arrives at the gates of Aurelward. Beyond the walls, the palace beacon has fallen silent."],
    ["II · THE WARNING","Captain Ilya","“The warden has sealed the palace. Follow the central avenue, speak to the citizens, and keep your guard ready.”"],
    ["III · THE PATH","The palace awaits","Reach the palace entrance to the north. Defeat the warden, gather rewards and prepare at the trading post."]
  ];
  function storyPage(){
    storyStarted=clock;
    const fade=$("sceneFade");fade.classList.remove("run");void fade.offsetWidth;fade.classList.add("run");
    const [chapter,title,line]=chapters[storyIndex];$("storyChapter").textContent=chapter;
    $("storyTitle").textContent=title;$("storyLine").textContent=line;
  }
  function finishStory(){camYaw=0;camPitch=pitch;camZoom=zoom;showScreen("field");toast("Reach the palace · E to interact");}
  function pause(){
    openModal("pause",'<div class="kicker">EXPEDITION PAUSED</div><h2>Field menu</h2>'+
      '<div class="list"><button class="primary" data-action="close">Resume</button>'+
      '<button data-action="inventory">Inventory</button><button data-action="settings">Settings</button>'+
      '<button data-action="lobby">Return to lobby</button></div>');
  }
  function result(){
    const win=world.result==="victory";
    openModal("result",'<div class="kicker">'+(win?"EXPEDITION COMPLETE":"CHAMPION ELIMINATED")+
      '</div><h2>'+(win?"Victory":"Eliminated")+'</h2><p>'+(win?(mode==="adventure"?"The palace entrance is yours.":"The Reach is yours."):"Your expedition has ended.")+
      '</p><div class="hero-details"><strong>Match results</strong>Eliminations '+world.stats.eliminations+
      ' · Damage '+Math.round(world.stats.damage)+'<br>Items used '+world.stats.items+' · Time '+format(world.time)+
      '</div><div class="row"><button class="primary" data-action="retry">Retry</button>'+
      '<button data-action="lobby">Return to lobby</button></div>');
  }
  function format(t){const s=Math.floor(t);return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");}
  function loadMatch(skipStory=false){
    const generation=++loadGeneration;clearTimeout(loadTimer);loadingMatch=true;
    closeModal();$("loading").hidden=false;$("loadText").textContent="Preparing champions";
    $("loadFill").style.width="28%";
    loadTimer=setTimeout(()=>{
      if(generation!==loadGeneration)return;
      world=createWorld();$("loadText").textContent=mode==="adventure"?"Entering Aurelward":"Entering the field trial";$("loadFill").style.width="75%";
      loadTimer=setTimeout(()=>{
        if(generation!==loadGeneration)return;
        loadingMatch=false;
        yaw=camYaw=0;pitch=camPitch=.28;zoom=camZoom=5.8;endAge=0;
        if(mode==="adventure"&&!skipStory){storyIndex=0;showScreen("story");storyPage();}else showScreen("field");
        $("loadFill").style.width="100%";$("loading").hidden=true;
      },350);
    },300);
  }
  function action(a){
    sound("ui");
    if(a==="play"||a==="lobby")showScreen("lobby");
    else if(a==="menu")showScreen("menu");
    else if(a==="codex")codex();
    else if(a==="settings")settingsModal();
    else if(a==="lockCamera"){
      if(document.pointerLockElement===canvas)document.exitPointerLock?.();
      else if(canvas.requestPointerLock){
        try{const request=canvas.requestPointerLock();request?.catch(()=>toast("Mouse lock unavailable · move over the scene to look"));}
        catch(_){toast("Mouse lock unavailable · move over the scene to look");}
      }else toast("Mouse lock unavailable · move over the scene to look");
    }
    else if(a==="pets")pets();
    else if(a==="trade")trade();
    else if(a==="useSlot")use(slotKeys[activeSlot]);
    else if(a==="inventory")inventory();
    else if(a==="close")closeModal();
    else if(a==="start")loadMatch();
    else if(a==="retry")loadMatch(true);
    else if(a==="nextStory"){if(++storyIndex>=chapters.length)finishStory();else storyPage();}
    else if(a==="skipStory")finishStory();
    else if(a==="claim"){if(RiftAdventure.claim(world)){toast("Survey reward · +80 BOUNTY");interact();}}
    else if(a==="upgrade"){if(RiftAdventure.upgrade(world))toast("Resonance charm upgraded");trade();}
    else if(a==="spin"){
      const n=new Uint32Array(1);if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(n);else n[0]=Math.random()*4294967296;
      choose(RiftData.roster[Math.floor(n[0]/4294967296*60)].id);toast("Champion selected");
    }
  }
  document.addEventListener("click",e=>{
    const b=e.target.closest("button");if(!b||b.disabled)return;
    if(b.dataset.action)action(b.dataset.action);
    if(b.dataset.use)use(b.dataset.use);
    if(b.dataset.buy)confirmBuy(b.dataset.buy);
    if(b.dataset.confirm){if(RiftAdventure.buy(world,b.dataset.confirm))toast("Purchase added to inventory");trade();}
    if(b.dataset.pet){settings.pet=b.dataset.pet;if(world.pet)world.pet.type=settings.pet;save();pets();}
    if(b.dataset.slot!==undefined){activeSlot=Number(b.dataset.slot);hud();}
    if(b.dataset.sell){RiftAdventure.sell(world,b.dataset.sell);trade();}
  });
  const held=(...codes)=>codes.some(k=>keys.has(k));
  const gameKeys=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","ControlLeft","ControlRight","ShiftLeft","ShiftRight","KeyJ","KeyQ","KeyR","KeyF","KeyE","KeyI","KeyT","Digit1","Digit2","Digit3","Digit4","Digit5","Digit6","Digit7","KeyV"]);
  window.addEventListener("keydown",e=>{
    if(loadingMatch)return;
    if(e.code==="Escape"){
      if(modal&&modal!=="result")closeModal();else if(!modal&&screen==="field"&&!world.result)pause();
      else if(!modal&&screen==="lobby")showScreen("menu");return;
    }
    if(screen!=="field"||world.result)return;
    if(modal){
      if(modal==="inventory"&&!e.repeat&&/^Digit[1-7]$/.test(e.code)){
        const k=(mode==="adventure"?slotKeys:Object.keys(RiftSim.itemDefs))[Number(e.code.slice(-1))-1];if(k)use(k);
      }
      else if(modal==="inventory"&&e.code==="KeyI"&&!e.repeat)closeModal();
      return;
    }
    if(!gameKeys.has(e.code))return;
    e.preventDefault();keys.add(e.code);
    if(e.repeat)return;
    if(e.code==="KeyI"){inventory();return;}
    if(e.code==="KeyV"&&mode==="adventure"){use(slotKeys[activeSlot]);return;}
    if(e.code==="KeyE"&&mode==="adventure"){interact();return;}
    if(settings.sprintLock&&(e.code==="ShiftLeft"||e.code==="ShiftRight")){sprintLocked=!sprintLocked;toast(sprintLocked?"Sprint lock on":"Sprint lock off");return;}
    const items=mode==="adventure"?slotKeys:["heal","bean","energy","boost"];
    if(/^Digit[1-7]$/.test(e.code)){const i=Number(e.code.slice(-1))-1;if(mode==="adventure"){activeSlot=i;hud();toast(RiftAdventure.items[slotKeys[i]].name+" · V to use");}else if(items[i])use(items[i]);return;}
    const map={Space:"jump",ControlLeft:"dodge",ControlRight:"dodge",KeyQ:"special",KeyR:"transform",KeyT:"ultimate",KeyE:"collect"};
    if(map[e.code])pending[map[e.code]]=true;
  });
  window.addEventListener("keydown",e=>{if(e.code==="F3"&&!e.repeat){e.preventDefault();settings.perf=!settings.perf;save();}});
  window.addEventListener("keyup",e=>keys.delete(e.code));
  window.addEventListener("blur",()=>{clearInput();if(screen==="field"&&!modal&&!world.result)pause();});
  window.addEventListener("pointercancel",()=>{drag=null;keys.delete("MouseLeft");keys.delete("MouseRight");});
  function rotateCamera(dx,dy){
    const rate=.0045*settings.sensitivity;
    yaw=Math.atan2(Math.sin(yaw-RiftWorld.clamp(dx,-180,180)*rate),Math.cos(yaw-RiftWorld.clamp(dx,-180,180)*rate));
    pitch=RiftWorld.clamp(pitch+RiftWorld.clamp(dy,-180,180)*rate,-.22,1.1);
  }
  document.addEventListener("pointerlockchange",()=>{
    mousePoint=null;keys.delete("MouseLeft");keys.delete("MouseRight");
    $("lockCamera").textContent=document.pointerLockElement===canvas?"Unlock mouse":"Lock mouse";
  });
  canvas.addEventListener("pointerenter",e=>{mousePoint={x:e.clientX,y:e.clientY};});
  canvas.addEventListener("pointerleave",()=>{mousePoint=null;});
  canvas.addEventListener("pointerdown",e=>{
    if(screen!=="field"||modal||world.result)return;
    if(e.pointerType==="touch"){drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);return;}
    mousePoint={x:e.clientX,y:e.clientY};
    keys.add(e.button===2?"MouseRight":"MouseLeft");
    if(e.button===0)pending.attack=true;
  });
  canvas.addEventListener("pointermove",e=>{
    if(screen!=="field"||modal||world.result)return;
    if(e.pointerType==="touch"){
      if(drag){rotateCamera(e.clientX-drag.x,e.clientY-drag.y);drag={x:e.clientX,y:e.clientY};}
      return;
    }
    if(document.pointerLockElement===canvas)rotateCamera(e.movementX,e.movementY);
    else if(mousePoint)rotateCamera(e.clientX-mousePoint.x,e.clientY-mousePoint.y);
    mousePoint={x:e.clientX,y:e.clientY};
  });
  function pointerEnd(e){
    drag=null;keys.delete("MouseRight");keys.delete("MouseLeft");
  }
  canvas.addEventListener("pointerup",pointerEnd);canvas.addEventListener("pointercancel",pointerEnd);
  window.addEventListener("pointerup",pointerEnd);
  canvas.addEventListener("contextmenu",e=>e.preventDefault());
  canvas.addEventListener("wheel",e=>{if(screen!=="field"||modal)return;e.preventDefault();
    zoom=RiftWorld.clamp(zoom+e.deltaY*.006,4,11);},{passive:false});
  function update(){
    const f=Number(held("KeyW","ArrowUp"))-Number(held("KeyS","ArrowDown"));
    const s=Number(held("KeyD","ArrowRight"))-Number(held("KeyA","ArrowLeft"));
    if(pending.collect){
      if(RiftSim.collect(world)){toast("Supply collected");sound("collect");}
      else toast("No supplies nearby");
    }
    const cmd={x:Math.sin(yaw)*f-Math.cos(yaw)*s,z:Math.cos(yaw)*f+Math.sin(yaw)*s,yaw,
      run:settings.sprintLock?sprintLocked:held("ShiftLeft","ShiftRight"),guard:held("KeyF","MouseRight"),
      attack:held("KeyJ","MouseLeft"),...pending};
    for(const a of [world.player,...world.bots])a.previous={x:a.x,y:a.y,z:a.z,jump:a.jump,yaw:a.yaw};
    RiftSim.step(world,cmd,1/30);for(const k of Object.keys(pending))delete pending[k];
    for(const ev of world.events){
      if(ev.type==="attack"&&ev.id==="player")sound("attack");
      if(ev.type==="hit"&&ev.id==="player"){toast("Hit · Guard or dodge");sound("hit");}
      if(ev.type==="form"&&ev.id==="player"){toast("Ascendant form");sound("form");}
      if(ev.type==="down"&&ev.id!=="player")toast("Rival eliminated");
    }
  }
  const map=$("map").getContext("2d"),mapBase=document.createElement("canvas");
  mapBase.width=mapBase.height=320;
  let mapReady=false;
  function initMap(){
    if(mapReady)return;mapReady=true;
    const mb=mapBase.getContext("2d"),image=mb.createImageData(320,320),pixels=image.data;
    for(let x=0;x<320;x+=2)for(let z=0;z<320;z+=2){
      const wx=x-160,wz=160-z,h=RiftWorld.height(wx,wz);
      const c=RiftWorld.riverDist(wx,wz)<5&&wz<63?[82,166,181]:
        RiftWorld.roadDistance(wx,wz)<2?[183,164,126]:h>18?[120,135,135]:[100,142,105];
      for(let j=0;j<2;j++)for(let i=0;i<2;i++){
        const n=((z+j)*320+x+i)*4;pixels[n]=c[0];pixels[n+1]=c[1];pixels[n+2]=c[2];pixels[n+3]=255;
      }
    }
    mb.putImageData(image,0,0);
  }
  function drawMap(){
    initMap();
    const p=world.player,scale=1.65;
    map.fillStyle="#29493e";map.fillRect(0,0,160,160);
    map.save();map.translate(80,80);map.scale(scale,scale);map.drawImage(mapBase,-160-p.x,-160+p.z);
    for(const [x,z,w,d] of RiftWorld.houses){map.fillStyle="#e3cf9d";map.fillRect(x-p.x-w/2,p.z-z-d/2,w,d);}
    for(const b of world.bots)if(b.alive&&RiftSim.distance(b,p)<22){
      map.fillStyle="#f2927d";map.beginPath();map.arc(b.x-p.x,p.z-b.z,1.7,0,Math.PI*2);map.fill();
    }
    map.restore();map.save();map.translate(80,80);map.rotate(-yaw);
    map.fillStyle="#fff5d4";map.beginPath();map.moveTo(0,-8);map.lineTo(-5,5);map.lineTo(5,5);map.closePath();map.fill();map.restore();
  }
  function hud(){
    const p=world.player,c=RiftData.get(p.characterId);
    $("heroName").textContent=c.name;$("styleName").textContent=c.styleName+(p.form?" · Ascendant":"")+(p.boost?" · Boost":"");
    $("hpFill").style.width=p.hp/c.maxHealth*100+"%";$("hpText").textContent=Math.ceil(p.hp)+" / "+c.maxHealth+" HP";
    $("energyFill").style.width=p.energy+"%";$("energyText").textContent=Math.floor(p.energy)+" / 100 EN";
    $("remaining").textContent=mode==="adventure"?(RiftAdventure.goalReady(world)?"Palace entrance":"Reach the palace"):((p.alive?1:0)+world.bots.filter(b=>b.alive).length)+" champions";$("timer").textContent=(mode==="adventure"?Math.round(RiftSim.distance(p,RiftWorld.city.goal))+" m · ":"")+format(world.time);
    const skills=[["J","Attack",p.attackCd],["Ctrl","Dodge",p.dodgeCd],["F","Guard",0],["Q","Special",p.specialCd],["R","Form",p.formCd],["T",p.ultimate<100?Math.floor(p.ultimate)+"%":"Ultimate",0],["I","Items",0]];
    const signature=skills.map(([k,n,cd])=>k+":"+(cd>0?cd.toFixed(1):n)).join("|");
    if(signature!==skillSignature){
      $("skills").innerHTML=skills.map(([k,n,cd])=>'<div class="skill '+(cd>0?"cool":"")+'"><b>'+k+"</b>"+(cd>0?cd.toFixed(1):n)+"</div>").join("");
      skillSignature=signature;
    }
    $("hotbar").hidden=mode!=="adventure";
    if(mode==="adventure"){
      const signature=activeSlot+":"+slotKeys.map(k=>world.bag[k]).join(",");
      if(signature!==barSignature||!$("hotbar").children.length){
      const bar=slotKeys.map((k,i)=>'<button data-slot="'+i+'" title="'+RiftAdventure.items[k].name+'" class="'+(i===activeSlot?"selected":"")+'"><b>'+(i+1)+'</b>'+art[k]+'<small>'+world.bag[k]+'</small></button>').join("")+
        '<button class="use-slot" data-action="useSlot" title="Use selected item">Use <small>V</small></button>';
      $("hotbar").innerHTML=bar;barSignature=signature;
      }
    }
    $("bountyBadge").hidden=mode!=="adventure";
    if(mode==="adventure"&&walletSignature!==world.wallet){
      $("bountyBadge").innerHTML=art.bounty+'<span>BOUNTY <strong>'+world.wallet+'</strong></span>';walletSignature=world.wallet;
    }
    const interaction=mode==="adventure"?RiftAdventure.nearby(world):null;
    const near=world.items.filter(i=>!i.taken&&RiftSim.distance(i,p)<2.5)[0];
    $("hint").hidden=!near&&!interaction;
    if(interaction)$("hint").textContent="E · "+(interaction.type==="npc"?"Talk to "+interaction.data.name:interaction.type==="beacon"?"Inspect survey lantern":interaction.type==="goal"?"Palace entrance":"Pick up "+(interaction.data.kind==="bounty"?"BOUNTY":RiftAdventure.items[interaction.data.kind].name));
    else if(near)$("hint").textContent="E · Collect "+RiftSim.itemDefs[near.kind].name;
    if(clock-mapTick>.15){drawMap();mapTick=clock;}
  }
  const renderActors=new WeakMap(),renderView={bots:[]};
  function renderState(){
    if(screen!=="field")return world;
    const alpha=RiftWorld.clamp(acc*30,0,1);
    function interpolate(a){
      const b=a.previous;if(!b)return a;
      let v=renderActors.get(a);if(!v){v={};renderActors.set(a,v);}Object.assign(v,a);
      for(const k of ["x","y","z","jump"])v[k]=b[k]+(a[k]-b[k])*alpha;
      v.yaw=b.yaw+Math.atan2(Math.sin(a.yaw-b.yaw),Math.cos(a.yaw-b.yaw))*alpha;
      return v;
    }
    const bots=renderView.bots;Object.assign(renderView,world);renderView.bots=bots;
    renderView.player=interpolate(world.player);bots.length=world.bots.length;
    for(let i=0;i<bots.length;i++)bots[i]=interpolate(world.bots[i]);return renderView;
  }
  function fail(err){$("loading").hidden=true;$("error").hidden=false;$("error").textContent="Unable to start the 3D scene. "+err.message;}
  // Explicitly opt-in local test controls for repeatable browser verification.
  let testCamera=null;
  if(new URLSearchParams(location.search).get("devtest")==="1"){
    window.__riftTest={
      snapshot:()=>({screen,modal,wallet:world.wallet,bag:{...world.bag},drops:(world.drops||[]).map(d=>({...d})),
        bots:world.bots.map(b=>({x:b.x,z:b.z,hp:b.hp,alive:b.alive})),player:{x:world.player.x,z:world.player.z,hp:world.player.hp,
          energy:world.player.energy,pose:world.player.pose},pet:world.pet?{x:world.pet.x,z:world.pet.z,type:world.pet.type}:null,
        time:world.time,effects:world.effects.length,result:world.result,loadingMatch}),
      health:hp=>{if(screen==='field'&&Number.isFinite(hp))world.player.hp=Math.max(1,Math.min(hp,RiftData.get(world.player.characterId).maxHealth));},
      place:(x,z,angle=0)=>{
        if(screen!=="field"||RiftWorld.blocked(x,z))return false;
        Object.assign(world.player,{x,z,y:RiftWorld.ground(x,z),yaw:angle,previous:null});
        yaw=camYaw=angle;return true;
      },
      camera:(eye,at)=>{testCamera=eye&&at?{eye,at}:null;},
      quality:q=>{if(["auto","low","medium","high"].includes(q))settings.quality=q;},
      view:()=>({yaw,pitch,zoom,camYaw,camPitch,camZoom}),
      cameraState:()=>({...RiftRender.cameraState})
    };
  }
  async function boot(){
    try{
      $("loadFill").style.width="35%";
      const progress=p=>{
        $("loadFill").style.width=(35+p*65)+"%";
        $("loadText").textContent=p<.8?"Building Aurelward":"Finishing the frontier";
      };
      let render=await RiftRender.init(canvas,settings.quality,progress),gpuLost=false;
      canvas.addEventListener("webglcontextlost",e=>{
        e.preventDefault();gpuLost=true;render?.dispose();render=null;
        $("loading").hidden=false;$("loadText").textContent="Restoring graphics";clearInput();
      });
      canvas.addEventListener("webglcontextrestored",async()=>{
        try{render=await RiftRender.init(canvas,settings.quality,progress);gpuLost=false;last=0;acc=0;$("loading").hidden=true;}
        catch(err){fail(err);}
      });
      document.addEventListener("visibilitychange",()=>{
        last=0;acc=0;
        if(document.hidden){clearInput();if(screen==="field"&&!modal&&!world.result&&!loadingMatch)pause();}
      });
      const capture=new URLSearchParams(location.search).get("capture");
      $("loadFill").style.width="100%";showScreen("menu");$("loading").hidden=true;
      if(capture==="lobby")showScreen("lobby");
      if(capture==="field")showScreen("field");
      function frame(t){
        try{
          if(gpuLost||!render){last=0;requestAnimationFrame(frame);return;}
          const rawDt=last?(t-last)/1000:0,dt=Math.min(.3,rawDt),simDt=Math.min(.25,rawDt);last=t;clock+=dt;
          if(rawDt>0&&rawDt<2){const a=1-Math.exp(-rawDt*1.6);frameAverage+=a*(rawDt-frameAverage);}
          if(!settings.adaptive){renderScale=1;adaptiveProbe=null;}
          else if(t-scaleTick>2000){
            // A smaller framebuffer only helps when pixel work is the bottleneck.
            if(adaptiveProbe){
              if(frameAverage>adaptiveProbe.frameTime*.97){
                renderScale=adaptiveProbe.scale;probeCooldown=t+10000;
              }
              adaptiveProbe=null;
            }else if(frameAverage>1/29&&renderScale>.7&&t>probeCooldown){
              adaptiveProbe={scale:renderScale,frameTime:frameAverage};
              renderScale=Math.max(.7,Math.round((renderScale-.1)*10)/10);
            }else if(frameAverage<1/38&&renderScale<1&&t>probeCooldown){
              renderScale=Math.min(1,Math.round((renderScale+.05)*20)/20);
            }
            scaleTick=t;
          }
          if(settings.quality==="auto"&&t-qualityTick>6000){
            if(frameAverage<1/48)autoQuality=autoQuality==="low"?"medium":"high";
            else if(frameAverage>1/32)autoQuality="low";
            qualityTick=t;
          }
          $("perf").hidden=!settings.perf;
          if(settings.perf&&clock-perfTick>.4){const s=RiftRender.stats;$("perf").textContent=Math.round(1/frameAverage)+" FPS · "+(frameAverage*1000).toFixed(1)+" ms · "+s.calls+" draws · "+Math.round(s.triangles/1000)+"k triangles · "+(settings.quality==="auto"?autoQuality:settings.quality)+" "+Math.round(renderScale*100)+"%";perfTick=clock;}
          if(screen==="field"&&!loadingMatch){
            if(world.result&&!modal){endAge+=dt;if(endAge>1.5)result();}
            else if(!modal&&!world.result){
              acc+=simDt;let steps=0;while(acc>=1/30&&steps++<7){update();acc-=1/30;if(world.result){endAge=0;break;}}
              if(steps>=7)acc=Math.min(acc,1/30);
            }
            if(clock-hudTick>.1){hud();hudTick=clock;}
          }
          const blend=1-Math.exp(-22*dt);
          camYaw+=Math.atan2(Math.sin(yaw-camYaw),Math.cos(yaw-camYaw))*blend;
          camPitch+=(pitch-camPitch)*blend;camZoom+=(zoom-camZoom)*blend;
          render(renderState(),{yaw:camYaw,pitch:camPitch,zoom:camZoom},clock,screen!=="field",{...settings,presentation:screen,autoQuality,endAge,testCamera,renderScale,frameDt:simDt,victory:screen==="field"&&world.result==="victory",...(screen==="story"?{cinematic:storyIndex,storyAge:clock-storyStarted}:{})});
          if(capture){document.body.dataset.captureReady=capture;return;}
          requestAnimationFrame(frame);
        }catch(err){fail(err);}
      }
      requestAnimationFrame(frame);
    }catch(err){fail(err);}
  }
  // Let the loading screen paint before generating GPU geometry.
  requestAnimationFrame(()=>requestAnimationFrame(boot));
})();
