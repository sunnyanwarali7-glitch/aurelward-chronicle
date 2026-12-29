// Build world meshes off the animation thread. Transfer ownership of the packed vertices.
importScripts("world.js","architecture.js","renderer.js");
self.onmessage=({data})=>{
  const mesh=RiftRender.buildChunk(data.x,data.z,data.size,data.instanced,data.lod);
  self.postMessage({buffer:mesh.vertices.buffer,ranges:mesh.ranges},[mesh.vertices.buffer]);
};
