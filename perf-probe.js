// Injected only by profile-game.cjs. Never loaded by the game itself.
(() => {
  let active=false,gl=null,timer=null,queries=[],frame=null,previous=0;
  const sections={},stack=[],frames=[],gpu=[],counts={draws:0,triangles:0,shadowDraws:0,shadowTriangles:0,uploads:0,uploadBytes:0};
  const now=()=>performance.now();
  const perf=globalThis.__riftPerf={
    options:{},
    start(name){if(active)stack.push([name,now()]);},
    end(name){if(!active)return;const entry=stack.pop();if(!entry||entry[0]!==name)return;
      (sections[name]??=[]).push(now()-entry[1]);},
    begin(){for(const k of Object.keys(sections))delete sections[k];frames.length=0;gpu.length=0;
      for(const k of Object.keys(counts))counts[k]=0;previous=0;stack.length=0;active=true;},
    finish(){active=false;const summarize=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);
      return {n:a.length,mean:a.reduce((x,y)=>x+y,0)/a.length,p95:s[Math.floor((s.length-1)*.95)],max:s[s.length-1]};};
      return {frames:summarize(frames),spikesOver50:frames.filter(x=>x>50).length,
        spikesOver100:frames.filter(x=>x>100).length,sections:Object.fromEntries(Object.entries(sections).map(([k,v])=>[k,summarize(v)])),
        gpuTimerAvailable:!!timer,gpuMs:summarize(gpu),pendingGpuQueries:queries.length,counts:{...counts}};}
  };
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){const c=get.call(this,type,...args);
    if(c&&this.id==='world'&&type==='webgl'&&!gl){gl=c;timer=gl.getExtension('EXT_disjoint_timer_query');
      let framebuffer=null;const bind=gl.bindFramebuffer.bind(gl);
      gl.bindFramebuffer=(target,b)=>{framebuffer=b;return bind(target,b);};
      const draw=(mode,n,mult=1)=>{if(!active||mode!==gl.TRIANGLES)return;
        counts.draws++;counts.triangles+=n/3*mult;if(framebuffer){counts.shadowDraws++;counts.shadowTriangles+=n/3*mult;}};
      const arrays=gl.drawArrays.bind(gl),elements=gl.drawElements.bind(gl),buffer=gl.bufferData.bind(gl),sub=gl.bufferSubData.bind(gl);
      gl.drawArrays=(m,f,n)=>{draw(m,n);return arrays(m,f,n);};
      gl.drawElements=(m,n,t,o)=>{draw(m,n);return elements(m,n,t,o);};
      gl.bufferData=(target,data,...rest)=>{if(active){counts.uploads++;counts.uploadBytes+=typeof data==='number'?data:(data?.byteLength||0);}return buffer(target,data,...rest);};
      gl.bufferSubData=(target,offset,data,...rest)=>{if(active){counts.uploads++;counts.uploadBytes+=data?.byteLength||0;}return sub(target,offset,data,...rest);};
      const extGet=gl.getExtension.bind(gl);
      gl.getExtension=name=>{const e=extGet(name);if(e&&name==='ANGLE_instanced_arrays'&&!e.__profiled){
        const da=e.drawArraysInstancedANGLE.bind(e),de=e.drawElementsInstancedANGLE.bind(e);
        e.drawArraysInstancedANGLE=(m,f,n,c)=>{draw(m,n,c);return da(m,f,n,c);};
        e.drawElementsInstancedANGLE=(m,n,t,o,c)=>{draw(m,n,c);return de(m,n,t,o,c);};e.__profiled=true;}return e;};
    }return c;};
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=callback=>raf(t=>{
    if(callback.name!=='frame'||!active)return callback(t);
    if(previous)frames.push(t-previous);previous=t;
    if(timer&&queries.length){const q=queries[0];
      if(timer.getQueryObjectEXT(q,timer.QUERY_RESULT_AVAILABLE_EXT)){
        if(!gl.getParameter(timer.GPU_DISJOINT_EXT))gpu.push(timer.getQueryObjectEXT(q,timer.QUERY_RESULT_EXT)/1e6);
        timer.deleteQueryEXT(q);queries.shift();}}
    let q=null;if(timer&&queries.length<8){q=timer.createQueryEXT();timer.beginQueryEXT(timer.TIME_ELAPSED_EXT,q);}
    perf.start('frame.cpu');try{return callback(t);}finally{perf.end('frame.cpu');
      if(q){timer.endQueryEXT(timer.TIME_ELAPSED_EXT);queries.push(q);}}
  });
})();
