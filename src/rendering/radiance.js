import * as T from 'three';
import { pass } from './film.js';

// One tile for each horizontal slice of the occupied interior. This light
// cache uses the very same 3D cells as the colour volume. Packing the
// slices in a small 2D target lets WebGL 2 light them in one pass.
export const grid = `
  const ivec3 lowCorner=ivec3(7,2,52),span=ivec3(84,30,108);
  ivec2 address(ivec3 cell){
    return cell.xz+ivec2(cell.y%6,cell.y/6)*span.xz;
  }
`;
const surface = `
  float density(ivec3 cell){return texelFetch(roomVoxels,cell.zxy,0).a;}
  vec3 outward(ivec3 cell){
    const ivec3 dx=ivec3(1,0,0),dy=ivec3(0,1,0),dz=ivec3(0,0,1);
    if(cell.y<=4)return vec3(0.,1.,0.);
    if(cell.y>=29)return vec3(0.,-1.,0.);
    return vec3(density(cell-dx)-density(cell+dx),density(cell-dy)-density(cell+dy),density(cell-dz)-density(cell+dz));
  }
`;
const illuminate = `
  #include <packing>
  uniform highp sampler3D roomVoxels;
  uniform sampler2D solarDepth;
  uniform mat4 solarMatrix;
  uniform vec3 voxelOrigin;
  uniform float voxelWidth,beam;
  ${grid}
  ${surface}
  float visibleSun(vec3 p){
    vec3 uv=(solarMatrix*vec4(p,1.)).xyz;
    float depth=unpackRGBAToDepth(texture2D(solarDepth,uv.xy));
    return step(uv.z-.0005,depth);
  }
  void main(){
    ivec2 pixel=ivec2(gl_FragCoord.xy),tile=pixel/span.xz;
    ivec3 cell=lowCorner+ivec3(pixel.x%span.x,tile.y*6+tile.x,pixel.y%span.z);
    vec4 paint=texelFetch(roomVoxels,cell.zxy,0);
    if(paint.a<.5){gl_FragColor=vec4(0.);return;}
    vec3 pos=voxelOrigin+(vec3(cell)+.5)*voxelWidth;
    vec3 n=outward(cell);
    float confident=step(.02,dot(n,n));
    n=confident<.5?vec3(0.,.75,.0):normalize(n);
    vec3 hit=pos+.074*n;
    vec3 room=skyFill(hit,n);
    float sunlightHere=visibleSun(hit+sunRay*.051)*beam;
    vec3 direct=sunlight*sunScreen(hit)*sunlightHere*mix(.48,max(.11,dot(n,sunRay)),confident)*.31831;
    vec3 flux=paint.rgb*(room+direct);
    gl_FragColor=vec4(min(flux,vec3(2.4)),1.);
  }
`;

// Transport light between occupied cells, independent of the taking
// camera. A Jacobi iteration uses the previous solution for every ray.
// The input to each step is B0 + rho * F(Bprev), so direct illumination
// is counted once. A one-cell partition still stops a ray. Thin two-sided
// samples without a reliable normal use both sides of the sheet.
const exchange = `
  uniform highp sampler3D roomVoxels;
  uniform highp sampler2D firstLight,previous;
  uniform int paths;
  uniform float angle;
  ${grid}
  ${surface}
  vec3 incoming(vec3 origin,vec3 direction){
    ivec3 cell=ivec3(floor(origin)),stepTo=ivec3(sign(direction));
    vec3 stride=1./max(abs(direction),vec3(.00001));
    vec3 next=(.5+(.5-fract(origin))*sign(direction))*stride;
    for(int i=0;i<56;i++){
      if(any(lessThan(cell,ivec3(0)))||any(greaterThanEqual(cell,span)))break;
      vec4 source=texelFetch(previous,address(cell),0);
      if(source.a>.5){
        float reach=length(vec3(cell)+.5-origin);
        return source.rgb*(.94-.39*smoothstep(14.,42.,reach));
      }
      vec3 axis=step(next.xyz,next.yzx)*step(next.xyz,next.zxy);
      cell+=ivec3(axis)*stepTo;next+=axis*stride;
    }
    return vec3(0.);
  }
  void main(){
    ivec2 pixel=ivec2(gl_FragCoord.xy),tile=pixel/span.xz;
    vec4 initial=texelFetch(firstLight,pixel,0);
    if(initial.a<.5){gl_FragColor=vec4(0.);return;}
    ivec3 cell=ivec3(pixel.x%span.x,tile.y*6+tile.x,pixel.y%span.z);
    ivec3 index=cell+lowCorner;
    vec3 paint=texelFetch(roomVoxels,index.zxy,0).rgb;
    vec3 normal=outward(index);
    bool twoSided=dot(normal,normal)<.02;
    vec3 n=twoSided?vec3(0.,1.,0.):normalize(normal);
    vec3 ax=normalize(cross(n,abs(n.y)<.953?vec3(0.,1.,0.):vec3(1.,0.,0.)));
    vec3 ay=cross(n,ax);
    // Stagger a low-discrepancy hemisphere across cells to avoid
    // imprinting a single window direction on a long plain wall.
    float turn=angle+6.283185*fract(dot(vec3(cell),vec3(.754878,.56984,.3214)));
    vec2 d=vec2(cos(turn),sin(turn));
    const mat2 rotor=mat2(-.73737,.67549,-.67549,-.73737);
    vec3 energy=vec3(0.);
    for(int k=0;k<paths;k++){
      float r=(float(k)+.5)/float(paths);
      float y=twoSided?2.*r-1.:sqrt(1.-r);
      vec3 dir=y*n+sqrt(max(0.,1.-y*y))*(d.x*ax+d.y*ay);
      vec3 offset=twoSided?dir*.89:n*.89+dir*.15;
      energy+=incoming(vec3(cell)+.5+offset,dir);
      d=rotor*d;
    }
    gl_FragColor=vec4(min(vec3(3.2),initial.rgb+.655*paint*energy/float(paths)),1.);
  }
`;

export function diffuseField(renderer, sun, volume, shared, lightCode) {
  const buffer = () =>
    new T.WebGLRenderTarget(504, 540, {
      type: T.HalfFloatType,
      depthBuffer: false,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
  const field = buffer(),
    relay = [buffer(), buffer()];
  const solarDepth = { value: null },
    beam = { value: 0 },
    solarMatrix = { value: sun.shadow.matrix };
  const shade = pass(lightCode + '\n' + illuminate, {
    ...shared,
    ...volume.uniforms,
    solarDepth,
    beam,
    solarMatrix,
  });
  const firstLight = { value: field.texture },
    previous = { value: null },
    paths = { value: 0 },
    angle = { value: 0 };
  const reflect = pass(exchange, { ...volume.uniforms, firstLight, previous, paths, angle });
  let dirty = true,
    refined = 0;
  const factor = { value: 0 },
    sequence = { value: 0 },
    quality = { value: 0 };
  const uniforms = {
    litVoxels: { value: null },
    transport: factor,
    sequence,
    quality,
    daylight: shared.daylight,
  };
  function solve(interior, sample, ultra = false, studio = false) {
    const level = studio ? 2 : ultra ? 1 : 0;
    factor.value = 0;
    quality.value = level;
    if (interior <= 0.005 || sample < 0 || !sun.shadow.map) return;
    if (dirty || refined !== level) {
      solarDepth.value = sun.shadow.map.texture;
      beam.value = sun.intensity;
      const before = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(field);
        shade(renderer);
        previous.value = firstLight.value;
        paths.value = studio ? 64 : ultra ? 42 : 16;
        for (let i = 0; i < (studio ? 5 : 3); i++) {
          const next = relay[i % 2];
          angle.value = i * 2.399963;
          renderer.setRenderTarget(next);
          reflect(renderer);
          previous.value = next.texture;
        }
        uniforms.litVoxels.value = previous.value;
        refined = level;
        dirty = false;
      } finally {
        renderer.setRenderTarget(before);
      }
    }
    factor.value = interior;
    sequence.value = sample;
  }
  return {
    uniforms,
    solve,
    invalidate() {
      dirty = true;
    },
  };
}

// Trace cosine-weighted rays in world space. A 3D grid walk finds the
// first surface even when it is off camera. Successive film samples use
// different directions. Spatial integration is bilateral in film.js.
export const secondaryLight = `
  ${grid}
  uniform highp sampler2D litVoxels;
  uniform float transport,sequence,daylight,quality;
  vec3 gatherRadiance(vec3 start,vec3 dir){
    ivec3 cell=ivec3(floor(start));
    ivec3 stepTo=ivec3(sign(dir));
    vec3 inv=1./max(abs(dir),vec3(.00001));
    vec3 next=(.5+(.5-fract(start))*sign(dir))*inv;
    for(int i=0;i<44;i++){
      if(any(lessThan(cell,ivec3(0)))||any(greaterThanEqual(cell,span)))break;
      vec4 source=texelFetch(litVoxels,address(cell),0);
      if(source.a>.5){
        float range=length(vec3(cell)+.5-start)*voxelWidth;
        // The direct model already contains a neutral ambient floor.
        // Replace a share of that floor with nearby reflected radiance.
        float base=.119+.183*daylight;
        vec3 gain=(source.rgb-vec3(base))/(source.rgb+base+.14);
        // The first cell can be a thin wall, a towel or the receiving
        // surface itself. Closer than two cells the contact pass has more
        // information than this grid. Blend the two ranges to avoid a
        // square imprint behind thin objects.
        float distanceFade=smoothstep(.096,.35,range)*(1.-smoothstep(1.13,3.54,range));
        return gain*distanceFade*(.419+.132*daylight);
      }
      vec3 axis=step(next.xyz,next.yzx)*step(next.xyz,next.zxy);
      cell+=ivec3(axis)*stepTo;next+=axis*inv;
    }
    return vec3(0.);
  }
  vec3 secondary(vec3 pos,vec3 normal,float turn,float noise){
    if(transport<.005)return vec3(1.);
    vec3 p=(viewToRoom*vec4(pos,1.)).xyz;
    if(p.y<-.01||p.y>2.71||p.x<0.||p.z<0.||p.x>8.31||p.z>10.94)return vec3(1.);
    vec3 n=mat3(viewToRoom)*normal;
    vec3 start=(p-voxelOrigin)/voxelWidth-vec3(lowCorner)+n*1.07;
    vec3 ax=normalize(cross(n,abs(n.y)<.953?vec3(0.,1.,0.):vec3(1.,0.,0.)));
    vec3 t=cos(turn)*ax+sin(turn)*cross(n,ax);
    float u=.035+.923*fract(noise*13.53+.75487767*sequence);
    // Integrate over the receiver footprint as well as over direction.
    // Two counterbalanced offsets have no directional bias at rest.
    float phi=turn*1.927+sequence*1.439+noise*5.73;
    vec3 jitter=.641*(cos(phi)*ax+sin(phi)*cross(n,ax));
    vec3 delta=gatherRadiance(start+jitter,n*sqrt(1.-u)+t*sqrt(u));
    delta+=gatherRadiance(start-jitter,n*sqrt(u)-t*sqrt(1.-u));
    if(quality>.5){
      vec3 side=cross(n,t);
      vec3 offset=cross(n,jitter)*.85;
      float c=fract(u+.381966);
      delta+=gatherRadiance(start+offset,n*sqrt(1.-c)+side*sqrt(c));
      delta+=gatherRadiance(start-offset,n*sqrt(c)-side*sqrt(1.-c));
      delta*=.5;
    }
    if(quality>1.5){
      // An extra pair of wider, decorrelated directions for print.
      vec3 slope=normalize(.707*t+.707*cross(n,t));
      float a=fract(u+.7263);
      delta+=.5*(gatherRadiance(start+.527*slope,n*sqrt(1.-a)+slope*sqrt(a))
        +gatherRadiance(start-.527*slope,n*sqrt(a)-slope*sqrt(1.-a)));
      delta*=.666667;
    }
    return vec3(1.)+delta*transport*.5;
  }
`;
