import * as T from 'three';
import { pass } from './film.js';
import { grid } from './radiance.js';
import { buildTree, collectSurfaces, traceReach, rowWidth } from './bvh.js';

// The camera and focus still use the full rasterised scene. Between camera
// samples we ray trace diffuse visibility and reflected light from actual
// triangles, including those outside the frame. The longer paths use the
// same light cache as Ultra. Nothing runs while walking or editing.
export function raySupport({ half, webgl2, maxSize, units, memory = 8 }) {
  return !!(half && webgl2 && maxSize >= 8192 && units >= 12 && memory >= 4);
}
const trace = `
  varying vec2 v;
  uniform highp sampler2D nodes,geometryData,depth,litVoxels;
  uniform int endNode;
  uniform mat4 viewToRoom;
  uniform vec2 projection,viewShift,px,cam;
  uniform vec3 voxelOrigin;
  uniform float voxelWidth,transport,phase,rayIndex,daylight;
  const float reach=${traceReach};
  ${grid}
  ivec2 loc(int k){return ivec2(k%${rowWidth},k/${rowWidth});}
  vec3 closest(vec3 p,vec3 r,out float best,out vec3 perpendicular){
    vec3 inv=1./mix(vec3(1e-7),r,greaterThan(abs(r),vec3(1e-7)));
    best=reach;
    vec3 paint=vec3(0.);
    perpendicular=vec3(0.);
    int node=0;
    for(int stepIndex=0;stepIndex<576;stepIndex++){
      if(node>=endNode)break;
      vec4 a=texelFetch(nodes,loc(node*2),0);
      vec4 b=texelFetch(nodes,loc(node*2+1),0);
      vec3 u=(a.xyz-p)*inv,w=(b.xyz-p)*inv;
      vec3 enter=min(u,w),leave=max(u,w);
      float begin=max(max(enter.x,enter.y),max(0.,enter.z));
      float end=min(min(leave.x,leave.y),min(best,leave.z));
      int count=int(b.w),offset=int(a.w);
      if(end<begin){
        node=count>0?node+1:offset;
        continue;
      }
      node++;
      if(count==0)continue;
      for(int j=0;j<6;j++){
        if(j>=count)break;
        int k=(offset+j)*3;
        vec4 v0=texelFetch(geometryData,loc(k),0);
        vec4 e1=texelFetch(geometryData,loc(k+1),0);
        vec4 e2=texelFetch(geometryData,loc(k+2),0);
        vec3 h=cross(r,e2.xyz);
        float det=dot(e1.xyz,h);
        if(abs(det)<1.e-10)continue;
        vec3 start=p-v0.xyz;
        float t=dot(start,h)/det;
        if(t<0.||t>1.)continue;
        vec3 q=cross(start,e1.xyz);
        float s=dot(q,r)/det;
        if(s<0.||s+t>1.)continue;
        float d=dot(q,e2.xyz)/det;
        if(d<.0017||d>=best)continue;
        best=d;paint=vec3(v0.w,e1.w,e2.w);
        perpendicular=cross(e1.xyz,e2.xyz)*sign(det);
      }
    }
    return paint;
  }
  vec3 at(vec2 st){
    float z=cam.x*cam.y/(cam.y-texture2D(depth,st).r*(cam.y-cam.x));
    return vec3((2.*st-1.+viewShift)*z/projection,-z);
  }
  vec3 neighbour(vec2 st,vec3 point,vec2 offset){
    vec3 a=at(st+offset)-point,b=point-at(st-offset);
    return abs(a.z)<abs(b.z)?a:b;
  }
  // Independent per-pixel rotations of a low-discrepancy sequence
  // suppress the diagonal bands from a pair of linearly related hashes.
  float noise(uvec2 p){
    uint n=p.x*131071u+p.y*60493u;
    n^=n>>16u;n*=0x7feb352du;n^=n>>15u;
    n*=0x846ca68bu;n^=n>>16u;
    return float(n&0x00ffffffu)/16777216.;
  }
  void main(){
    vec2 st=(floor(v/px)+.5)*px;
    vec3 point=at(st);
    float z=-point.z;
    gl_FragColor=vec4(1.,1.,1.,z);
    if(z>43.)return;
    vec3 dx=neighbour(st,point,vec2(px.x,0.)),dy=neighbour(st,point,vec2(0.,px.y));
    vec3 n=mat3(viewToRoom)*normalize(cross(dx,dy));
    vec3 p=(viewToRoom*vec4(point,1.)).xyz;
    vec3 tangent=normalize(cross(n,abs(n.y)<.958?vec3(0.,1.,0.):vec3(1.,0.,0.)));
    float a=6.2831853*noise(uvec2(gl_FragCoord.xy))+phase;
    float xi=fract(noise(uvec2(gl_FragCoord.yx)+uvec2(273,749))+rayIndex*.754877666);
    vec3 direction=n*sqrt(1.-xi)+sqrt(xi)*(cos(a)*tangent+sin(a)*cross(n,tangent));
    float bias=max(.0014,min(.008,z*.00046));
    p+=n*bias;
    float d;vec3 normal;
    vec3 color=closest(p,direction,d,normal);
    if(d>=reach)return;
    vec3 hit=p+direction*d;
    normal=normalize(normal);
    float light=.149+.281*daylight;
    // Irradiance at the nearest hit. Sub-cell pieces (chair spindles,
    // handles, edges of cushions) use the actual triangle's albedo.
    vec3 returnLight=color*light*(.917+.323*normal.y);
    ivec3 cell=ivec3(floor((hit-voxelOrigin)/voxelWidth))-lowCorner;
    if(transport>.02&&all(greaterThanEqual(cell,ivec3(0)))&&all(lessThan(cell,span))){
      vec4 flux=texelFetch(litVoxels,address(cell),0);
      if(flux.a>.5)returnLight=mix(returnLight,flux.rgb,.49*transport);
    }
    // Cosine-weighted directions already account for the receiving
    // normal. Softly taper the short-range estimate into the light field.
    vec3 gain=(returnLight-light)/(returnLight+light+.081);
    float contact=1.-smoothstep(.007,.268,d);
    float strength=(.32+.56*contact)*(1.-smoothstep(.23,reach,d));
    vec3 chroma=color-vec3(dot(color,vec3(.2126,.7152,.0722)));
    vec3 result=vec3(1.)+strength*(gain+chroma*.36);
    gl_FragColor=vec4(clamp(result,vec3(.265),vec3(1.37)),z);
  }`;

export const traceFilter = `
  uniform sampler2D rayMap;
  uniform float traced;
  uniform vec2 traceStep;
  vec3 resolveLight(float z){
    vec2 gridPos=v/traceStep-.5;
    vec2 st=(floor(gridPos)+.5)*traceStep,r=fract(gridPos);
    vec3 sum=vec3(0.);float norm=0.;
    for(int j=0;j<2;j++)for(int i=0;i<2;i++){
      vec2 k=vec2(float(i),float(j));
      vec2 weight=mix(1.-r,r,k);
      vec4 s=texture2D(rayMap,st+k*traceStep);
      float falloff=abs(z-s.a)/(.006+z*.0067);
      float g=weight.x*weight.y/(1.+falloff*falloff);
      sum+=s.rgb*g;norm+=g;
    }
    return (sum+.001)/(norm+.001);
  }`;

function field(a) {
  const m = new T.DataTexture(a, rowWidth, a.length / (4 * rowWidth), T.RGBAFormat, T.FloatType);
  m.needsUpdate = true;
  return m;
}
export function localTrace(renderer, scene, camera, compact, common) {
  const result = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    type: T.HalfFloatType,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  });
  const nodes = { value: null },
    geometryData = { value: null },
    endNode = { value: 0 },
    rayIndex = { value: 0 };
  const traced = { value: 0 },
    rayMap = { value: null },
    traceStep = { value: new T.Vector2() };
  const draw = pass(trace, { ...common, nodes, geometryData, endNode, rayIndex });
  let triangles = 0;
  function release() {
    nodes.value?.dispose();
    geometryData.value?.dispose();
    nodes.value = geometryData.value = rayMap.value = null;
    endNode.value = traced.value = triangles = 0;
    result.setSize(1, 1);
  }
  let studio = false;
  function resize(w, h, large = false) {
    studio = large;
    release();
    const scale = Math.min(
      0.67,
      Math.sqrt((studio ? (compact ? 492000 : 1468000) : compact ? 356000 : 894000) / (w * h)),
    );
    result.setSize(Math.ceil(w * scale), Math.ceil(h * scale));
    traceStep.value.set(1 / result.width, 1 / result.height);
  }
  function render(sample) {
    if (sample === 0 || !nodes.value) {
      const tree = buildTree(
        collectSurfaces(scene, camera, studio ? (compact ? 221000 : 527000) : compact ? 173000 : 432000),
      );
      nodes.value = field(tree.nodes);
      geometryData.value = field(tree.triangles);
      endNode.value = tree.used;
      triangles = tree.count;
    }
    rayIndex.value = sample;
    renderer.setRenderTarget(result);
    draw(renderer);
    traced.value = 1;
    rayMap.value = result.texture;
  }
  return {
    resize,
    release,
    render,
    uniforms: { traced, rayMap, traceStep },
    get triangles() {
      return triangles;
    },
  };
}
