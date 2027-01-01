import * as T from 'three';
import { weatherNoise, beadCode } from './weather.js';
import { projectedArea, reflectionFrame, prioritise } from './optics.js';
import { lineOfSight } from '../viewer/walk.js';

// A flat mirror is also a window. From the reflected eye, project only the
// rectangle bounded by its edges. This keeps small mirrors inexpensive and
// clips everything between the virtual camera and the back of the glass.
export function mirror(parent, x, y, z, w, h, kind = 'vanity') {
  const appliance = ['appliance', 'steel', 'laundry'].includes(kind),
    tv = kind === 'tv',
    room = kind === 'innerPane',
    pane = room || kind === 'window' || kind === 'next',
    shower = kind === 'shower';
  const geometry =
    kind === 'round' || kind === 'laundry' ? new T.CircleGeometry(w * 0.5, 64) : new T.PlaneGeometry(w, h);
  const surface = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: pane || shower || appliance,
      depthWrite: !pane && !shower && !appliance,
      uniforms: {
        wet: { value: 0 },
        extent: { value: new T.Vector2(w, h) },
        image: { value: null },
        grip: { value: new T.Vector2() },
        tv: { value: tv ? 1 : 0 },
        pane: {
          value:
            kind === 'steel'
              ? 6
              : kind === 'laundry'
                ? 5
                : appliance
                  ? 4
                  : room
                    ? 3
                    : shower
                      ? 2
                      : pane
                        ? 1
                        : 0,
        },
        day: { value: 1 },
      },
      vertexShader: `
      varying vec2 coord;
      varying vec3 eye;
      varying vec3 n;
      varying vec3 localView;
      void main(){
        coord=vec2(1.-uv.x,uv.y);
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        n=normalMatrix*normal;
        localView=-vec3(dot(eye,modelViewMatrix[0].xyz),-dot(eye,modelViewMatrix[1].xyz),-dot(eye,modelViewMatrix[2].xyz));
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      varying vec2 coord;
      varying vec3 eye;
      varying vec3 n;
      varying vec3 localView;
      uniform sampler2D image;
      uniform float tv,pane,day;
      uniform vec2 grip,extent;
      uniform float wet;
      ${weatherNoise}
      ${beadCode}
      void main(){
        // Roughness is in surface units so changing the capture resolution
        // does not change the finish. Fine scratches remain on the material
        // underneath this reflected layer.
        vec2 texels=vec2(textureSize(image,0))/extent;
        float density=max(texels.x,texels.y);
        float incidence=clamp(dot(normalize(n),normalize(eye)),0.,1.);
        float grazing=pow(1.-incidence,4.7);
        float fresnel=.041+.959*grazing;
        vec2 border=min(coord,1.-coord)*extent;
        float edge=1.-smoothstep(.0,.009,min(border.x,border.y));
        vec2 tilt=normalize(localView).xy;
        float radii=pane>5.5?.036:pane>4.5?.0037:pane>3.5?.005:pane>.5?.0018:tv>.5?.0033:.00066;
        float lod=max(0.,log2(max(.01,density*radii)));
        vec3 reflection=textureLod(image,coord,lod).rgb;
        if(pane>5.5){
          // A brushed stainless door smears highlights along the grain.
          vec2 stretch=vec2(0.,.047/extent.y);
          vec3 blurred=reflection*.38;
          blurred+=.24*(textureLod(image,coord-stretch,lod).rgb+textureLod(image,coord+stretch,lod).rgb);
          blurred+=.07*(textureLod(image,coord-2.*stretch,lod).rgb+textureLod(image,coord+2.*stretch,lod).rgb);
          gl_FragColor=vec4(min(blurred,vec3(1.7))*vec3(.85,.89,.954),(.146+.172*grazing)*(1.-.32*edge));
        }else if(pane>4.5){
          // The washing machine's domed window compresses the reflected
          // room and catches a stronger glint around its curved perimeter.
          vec2 lens=coord-.5;
          float r=dot(lens,lens)*4.;
          vec2 uv=.5+lens*(.81+.16*r)+tilt*.039*(1.-r);
          reflection=textureLod(image,uv,lod+r*.7).rgb;
          gl_FragColor=vec4(min(reflection,vec3(2.6))*vec3(.79,.88,.933),.091+.184*grazing+.148*r*r);
        }else if(pane>3.5){
          gl_FragColor=vec4(min(reflection,vec3(2.3))*vec3(.839,.883,.952),.081+.317*grazing+.017*edge);
        }else if(pane>2.5){
          vec3 echo=textureLod(image,coord+.012*tilt/extent,lod+.7).rgb;
          float room=.053+.132*pow(1.-clamp(day,0.,1.),1.6);
          float strength=room+.591*grazing+.051*edge;
          gl_FragColor=vec4(mix(reflection,echo,.181)*vec3(.931,.982,.956),strength);
        }else if(pane>1.5){
          float x=(coord.x-.5)*.744*(grip.x>.5?1.:-1.);
          float hole=length(vec2(x-.280,(coord.y-.5)*1.936-.045));
          if(hole<.021)discard;
          gl_FragColor=vec4(reflection*vec3(.895,.99,.97),fresnel*.792+.091*edge);
        }else if(pane>.5){
          // Two echoes in the insulating unit, separated most strongly at
          // grazing angles. A slight bow is tied to the pane itself.
          float sky=smoothstep(.046,.95,day);
          float angle=pow(1.-incidence,2.);
          vec2 bowed=coord+sin(coord*6.283)*(.00083+.00175*angle);
          reflection=textureLod(image,bowed,lod).rgb;
          vec3 echo=textureLod(image,bowed-.017*tilt/extent,lod+.58).rgb;
          vec3 tint=mix(vec3(.425,.493,.541),vec3(.166,.20,.214),sky);
          float level=dot(reflection,vec3(.2126,.7152,.0722));
          float alpha=mix(.098,.484,sky)+.101*smoothstep(.06,.68,level)+.394*angle+.051*edge;
          gl_FragColor=vec4(mix(reflection,echo,.162)*(tint+vec3(.27*angle))+.002,min(alpha,.942));
        }else{
          vec3 silver=reflection*vec3(.911,.953,.929)*(1.-edge*.08)+vec3(.005,.007,.008);
          vec3 dark=vec3(.004,.006,.009)+reflection*(.051+.241*grazing);
          gl_FragColor=vec4(mix(silver,dark,tv),1.);
        }
        if(wet>.5){
          vec2 pos=coord*extent;
          vec3 b=bead(pos,27.7,.54)+.72*bead(pos*.99+3.24,61.07,.58);
          float hint=.45+.55*(1.-smoothstep(.62,1.,coord.y));
          gl_FragColor.rgb+=hint*((.118-.202*b.z)*b.x+b.y*.856)*vec3(.71,.81,1.)*(.105+day);
          gl_FragColor.a=min(.976,gl_FragColor.a+hint*(.173*b.x+.45*b.y));
        }
      }`,
    }),
  );
  surface.userData.reflect = { w, h, kind };
  if (pane && !room) surface.rotation.y = Math.PI;
  if (pane || shower || appliance) surface.renderOrder = 4;
  surface.position.set(x, y, z);
  surface.visible = false;
  parent.add(surface);
  return surface;
}
export function reflections(renderer, scene, camera, compact, half) {
  const frustum = new T.Frustum(),
    projection = new T.Matrix4(),
    virtual = new T.PerspectiveCamera();
  const center = new T.Vector3(),
    eye = new T.Vector3();
  const pool = [];
  function target(i, { o, kind, area }, studio) {
    const { w, h } = o.userData.reflect;
    const fine = ['vanity', 'round', 'tv'].includes(kind);
    // Quantise resolutions. A camera moving past a door should not
    // reallocate the framebuffer at every step.
    const limit = studio?.studio
      ? compact
        ? 942
        : 1824
      : studio?.ultra
        ? compact
          ? 704
          : 1536
        : studio
          ? compact
            ? 576
            : 1152
          : compact
            ? 352
            : 704;
    const side =
      kind === 'next'
        ? compact
          ? 128
          : 224
        : Math.round(
            limit * (area > 0.126 || (fine && area > 0.031) ? 1 : area > 0.023 || fine ? 0.697 : 0.389),
          );
    const width = Math.max(16, Math.round((w / Math.max(w, h)) * side)),
      height = Math.max(16, Math.round((h / Math.max(w, h)) * side));
    if (!pool[i])
      pool[i] = new T.WebGLRenderTarget(width, height, {
        type: half ? T.HalfFloatType : T.UnsignedByteType,
        samples: 0,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      });
    pool[i].setSize(width, height);
    return pool[i];
  }
  return function update(enabled, studio = false, day = 1, weather = 0) {
    scene.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const see = [],
      p = camera.position;
    scene.traverse((o) => {
      const spec = o.userData.reflect;
      if (!spec) return;
      o.visible = false;
      if (!enabled || !frustum.intersectsObject(o)) return;
      for (let a = o.parent; a; a = a.parent) if (!a.visible) return;
      center.setFromMatrixPosition(o.matrixWorld);
      const distance = center.distanceTo(p),
        kind = spec.kind;
      if (distance > 42) return;
      const area = projectedArea(o, camera);
      if (area < 0.000037) return;
      if (kind === 'appliance' || kind === 'steel') {
        if (distance > 7.5 || p.x < 4.4 || p.z < -0.21 || p.z > 8.85) return;
      } else if (kind === 'laundry') {
        if (p.x > 2.9 || p.z < 5 || p.z > 7.76) return;
      } else if (kind === 'innerPane') {
        if (
          distance > 10.9 ||
          !lineOfSight(p, o.localToWorld(eye.set(0, 0, 0.33)), scene.userData.planConfig)
        )
          return;
      } else if (kind === 'window' || kind === 'next') {
        if (p.x > 0.05 && p.x < 8.05 && p.z > 0.02 && p.z < 10.95) return;
      } else if (
        distance > (kind === 'tv' ? 7.2 : 5.7) ||
        !lineOfSight(p, eye.copy(center).lerp(p, 0.036 / distance), scene.userData.planConfig)
      )
        return;
      o.material.uniforms.day.value = day;
      o.material.uniforms.wet.value =
        weather === 2 && distance < 7.7 && ['window', 'innerPane', 'next'].includes(kind) ? 1 : 0;
      see.push({
        o,
        kind,
        area,
        score: prioritise(kind, area),
        second: ['vanity', 'round', 'tv'].includes(kind),
      });
    });
    if (!see.length) return;
    see.sort((a, b) => b.score - a.score);
    see.length = Math.min(see.length, compact ? 5 : 7);
    // The main mirrors can see the reflected light on finished panes and
    // appliances. A pass never samples its own target, even on a slot change.
    see.sort((a, b) => a.second - b.second);
    const previous = renderer.getRenderTarget(),
      lit = [];
    let second = false;
    try {
      for (let i = 0; i < see.length; i++) {
        const { o } = see[i];
        if (!reflectionFrame(o, p, virtual)) continue;
        if (!second && see[i].second) {
          second = true;
          for (const m of lit) m.visible = true;
        }
        const f = target(i, see[i], studio);
        renderer.setRenderTarget(f);
        renderer.render(scene, virtual);
        o.material.uniforms.image.value = f.texture;
        lit.push(o);
      }
    } finally {
      renderer.setRenderTarget(previous);
      for (const o of lit) o.visible = true;
    }
  };
}
