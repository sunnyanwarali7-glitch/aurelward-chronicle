// Original illustrated inventory artwork, shared by the hotbar, satchel and exchange.
const RiftArt=(()=>{
  let serial=0;
  function icon(kind){
    const id="art"+(++serial),url=n=>"url(#"+id+n+")";
    const palettes={heal:["#ffb9c4","#e74a70","#87244d"],energy:["#b4f5ff","#36a3e7","#2456a5"],
      speed:["#bbffd0","#32c982","#146d65"],attack:["#ffcf85","#f05c35","#94264a"],
      defense:["#c8c0ff","#7564dc","#353887"],bean:["#c5f17a","#69b745","#276535"],
      food:["#ffb77d","#db4932","#77253b"],bounty:["#fff2a0","#e8a33b","#955327"],
      diamond:["#e5ffff","#61d9ef","#3760aa"],jewelry:["#fff0a5","#e8a34f","#844524"],
      material:["#e4c8ff","#aa67e4","#543b96"],fox:["#ffd9a1","#d96932","#773823"],
      rabbit:["#fff1d0","#c7a67d","#82654f"],bird:["#ffe4a0","#c18245","#67472f"]};
    const p=palettes[kind]||palettes.material,fill=kind==="food"||kind==="bean"?url("c"):url("c");
    let body="";
    if(["heal","energy","speed","attack","defense"].includes(kind)){
      const mark={heal:'<path d="M29 38h6v6h6v6h-6v6h-6v-6h-6v-6h6z" fill="#fff5df"/>',
        energy:'<path d="M34 36l-9 13h7l-3 10 12-16h-8z" fill="#eaffff"/>',
        speed:'<path d="M23 43l9 5-9 5m11-10 9 5-9 5" fill="none" stroke="#e3ffe4" stroke-width="3"/>',
        attack:'<path d="M34 36l-3 10-8 4 9 2 5 7 1-11 5-6-8 3z" fill="#fff1b2"/>',
        defense:'<path d="M32 37l11 5-2 9-9 7-9-7-2-9z" fill="#e3deff" stroke="#6454ab" stroke-width="2"/>'}[kind];
      body='<path d="M25 14h14v9l5 8c7 7 9 15 8 23-1 6-9 9-20 9s-19-3-20-9c-1-8 1-16 8-23l5-8z" fill="#b8e4e9" stroke="#477a86" stroke-width="2"/>'+
        '<path d="M18 36q14 5 28 0c5 8 6 15 3 20q-17 9-34 0c-3-6-1-14 3-20z" fill="'+fill+'"/>'+
        '<path d="M25 11q7-3 14 0v9q-7 3-14 0z" fill="#a76537" stroke="#67402e" stroke-width="2"/>'+
        '<path d="M23 21h18v5H23z" fill="#e4b95d" stroke="#876233" stroke-width="1.5"/>'+
        '<path d="M21 33q-7 9-5 17" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>'+mark;
    }else if(kind==="bean"){
      body='<path d="M12 37c2-16 18-25 33-20 13 4 13 15 6 22-7 7-15 4-19 10-5 9-18 7-21-1-1-3-1-7 1-11z" fill="'+fill+'" stroke="#396c2e" stroke-width="2.5"/>'+
        '<path d="M19 35q10-15 24-13M29 44q5-9 16-11" fill="none" stroke="#d8f48c" stroke-width="3" stroke-linecap="round"/>';
    }else if(kind==="food"){
      body='<path d="M31 24C14 13 8 30 13 44c4 15 13 18 20 13 8 5 18 0 22-15 4-16-6-27-19-18z" fill="'+fill+'" stroke="#813c31" stroke-width="2"/>'+
        '<path d="M32 27q-1-9 5-15" fill="none" stroke="#735034" stroke-width="4"/><path d="M36 19q5-13 17-10-4 12-17 10" fill="#68a545"/><path d="M19 29q-5 6-3 12" stroke="#ffd5a0" stroke-width="3" fill="none" stroke-linecap="round"/>';
    }else if(kind==="bounty"){
      body='<circle cx="32" cy="34" r="24" fill="'+fill+'" stroke="#805125" stroke-width="2.5"/><circle cx="32" cy="34" r="18" fill="none" stroke="#ffdf82" stroke-width="3"/>'+
        '<path d="M32 19l4 10 11 5-11 4-4 11-5-11-10-4 10-5z" fill="#ffe8a2" stroke="#a8652b" stroke-width="1.5"/>';
    }else if(kind==="diamond"||kind==="material"){
      body='<path d="M12 26l10-13 23 1 9 15-22 30z" fill="'+fill+'" stroke="#41688a" stroke-width="2"/>'+
        '<path d="M12 26l20 7 22-4M22 13l10 20 13-19M32 33v26" fill="none" stroke="#e6f7ff" stroke-width="2"/>'+
        '<path d="M22 13l10 20-20-7z" fill="#fff" opacity=".38"/>';
    }else if(kind==="jewelry"){
      body='<ellipse cx="32" cy="39" rx="19" ry="16" fill="none" stroke="#935b2d" stroke-width="7"/><ellipse cx="32" cy="37" rx="19" ry="16" fill="none" stroke="'+fill+'" stroke-width="5"/>'+
        '<path d="M22 20l10-9 11 9-11 12z" fill="#df6285" stroke="#ffe3a0" stroke-width="3"/>';
    }else if(kind==="fox"){
      body='<path d="M12 14l14 9 13-2 13-9-2 26-18 18-19-17z" fill="'+fill+'" stroke="#75422d" stroke-width="2"/>'+
        '<path d="M14 33l18 8 18-9-18 22z" fill="#ffe2b8"/><path d="M20 31l7 3m11 0 7-4" stroke="#52342b" stroke-width="3"/><path d="M28 42l4 5 5-5z" fill="#52342b"/>';
    }else if(kind==="rabbit"){
      body='<path d="M21 31Q12 7 22 6q8 4 9 23 1-23 10-24 9 5 1 28z" fill="'+fill+'" stroke="#795d48" stroke-width="2"/>'+
        '<ellipse cx="32" cy="40" rx="21" ry="17" fill="'+fill+'" stroke="#795d48" stroke-width="2"/><circle cx="23" cy="38" r="2.5" fill="#513d35"/><circle cx="41" cy="38" r="2.5" fill="#513d35"/><path d="M28 45l4 4 4-4z" fill="#c27d77"/>';
    }else if(kind==="bird"){
      body='<path d="M9 44q7-14 21-15 2-17 15-17 12 1 12 13-2 8-8 12-7 17-28 17L9 58l5-12z" fill="'+fill+'" stroke="#68462e" stroke-width="2"/>'+
        '<path d="M18 39q14-13 27-8-7 17-27 15z" fill="#ab693a"/><circle cx="46" cy="22" r="3" fill="#3f3026"/><path d="M56 25l7 4-8 3z" fill="#e5ac46"/>';
    }
    return '<svg class="item-art" viewBox="0 0 64 66" role="img" aria-label="'+kind+'"><defs><linearGradient id="'+id+'c" x1="0" x2=".8" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="'+p[0]+'"/><stop offset=".52" stop-color="'+p[1]+'"/><stop offset="1" stop-color="'+p[2]+'"/></linearGradient></defs><ellipse cx="32" cy="62" rx="20" ry="3" fill="#0b1721" opacity=".28"/>'+body+'</svg>';
  }
  return {icon};
})();