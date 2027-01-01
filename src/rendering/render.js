import { atmosphere, cloudCode, beadCode, surfaceWeather, weatherValue } from './weather.js';
import { precipitation } from './precipitation.js';
import { openSkyCode, skyVisibility } from './skylight.js';
import { crownTexture } from '../house/garden.js';
import { studyLight, clockText, presetMinutes } from './solar.js';
import * as T from 'three';
import { pass, makeFilm, radical, photoPlan } from './film.js';
import { streetFade } from '../house/driveway.js';
import { contactAtlas, floorContact } from './contact.js';
import { localLights, fixtureCode } from '../house/fixtures.js';
import { lightAtlas, portalCode } from './luminaire.js';
import { windShader } from './breeze.js';
import { reflections } from './reflections.js';
import { glossViews, glossCode, wetGloss } from './gloss.js';
import { specularRoom, lustreCode } from './lustre.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { V } from './geometry.js';
import { M, applianceTime } from './materials.js';
import { localTrace, raySupport, traceFilter } from './tracing.js';
import { diffuseField, secondaryLight } from './radiance.js';
import { colourVolume, diffuseTrace } from './volume.js';
import { clamp, superb } from '../house/site.js';

// Analytical sky and lamp fill, in addition to the shadow-casting sun. Light
// arrives along the five window axes and the glazed kitchen door. These are
// artistic estimates of fill light around the calculated solar direction.
const shaderHead = `
varying vec3 sitePosition;
uniform float daylight;
uniform float lamps;
uniform float cutaway;
uniform float interiorEye;
uniform vec3 sunlight,sunRay,seasonTint;
uniform vec4 calendar;
uniform vec3 atmosphere;
uniform float festoon;
${openSkyCode}
uniform vec3 pendantAt;
uniform vec4 bedside[2];
uniform vec4 carPose;
uniform vec3 carLight;
// Evaluate both dipped beams relative to the moving car. Lateral falloff
// widens with distance. A low upper cutoff keeps light off the eaves.
vec3 drivewayLight(vec3 p,vec3 n){
  if(carLight.x+carLight.y+carLight.z<.002||p.y>1.72||p.z<11.135)return vec3(0.);
  vec2 rel=p.xz-carPose.xy;
  float along=dot(rel,carPose.zw);
  float across=abs(dot(rel,vec2(carPose.w,-carPose.z)));
  float front=step(0.,along);
  float range=abs(along)-2.27;
  if(range<0.||range>13.)return vec3(0.);
  float vertical=mix(.70,.545,front)-p.y;
  float width=mix(.27,.20,front)+range*mix(.57,.34,front);
  vec2 reach=(across+vec2(-.652,.652))/width;
  vec2 field=exp(-reach*reach);
  float spread=max(field.x,field.y)+.56*min(field.x,field.y);
  float fade=smoothstep(.04,.40,range)*(1.-smoothstep(6.5,12.95,range));
  float drop=smoothstep(-.18,.055,vertical-.015*range)*(1.-smoothstep(.20,.36,(vertical-.075)/(.53+range)));
  vec3 incoming=normalize(vec3(-rel.x,vertical,-rel.y));
  float incidence=max(dot(incoming,n),0.);
  float effect=spread*fade*(.22+.78*incidence);
  vec3 white=vec3(.90,.965,1.);
  vec3 beams=white*carLight.x*7.1*drop/(.56+range*range*.115);
  vec3 rear=(vec3(1.,.026,.007)*carLight.y*2.7+white*carLight.z*2.8)*smoothstep(-.68,.36,vertical)/(1.+range*range*1.14);
  return effect*mix(rear,beams,front);
}
${portalCode}
${fixtureCode}
${floorContact}
float fixture(vec3 d,vec3 n,float radius){
  float r2=dot(d,d);
  return (.22+.85*max(0.,dot(n,d)*inversesqrt(max(.01,r2)))) * radius/(.48*radius+r2);
}
float outdoorLamp(vec3 d,vec3 n){
  float r2=dot(d,d);
  float incidence=max(0.,dot(n,d)*inversesqrt(r2+.004));
  float drop=abs(d.y)-.12;
  float width=max(.0,drop)*.66;
  float cone=(1.-smoothstep(.64*width+.043,1.52*width+.151,length(d.xz)))*smoothstep(.006,.156,drop);
  float wash=.24+.986*incidence;
  return (.118+1.049*cone)*wash/(.23+.72*r2);
}
// The same window positions used by the indoor light solve cast
// diffuse spill onto the decking and paving after dusk. A finite source
// spreads the light close to a sill, with less escaping past dark cloth.
float roomSpill(int i,vec3 p,vec3 n,float area){
  vec3 d=opening[i]-p;
  float face=i==3?-d.x:i<3?d.z:-d.z;
  if(face<.203)return 0.;
  float r2=dot(d,d);
  float angular=face*inversesqrt(r2+.094);
  float incidence=max(0.,dot(n,d)*inversesqrt(r2+.022));
  return (.074+.91*incidence)*area*angular/(r2+.427*area)*mix(.807,1.,textiles[i].g)*mix(.14,1.,smoothstep(.59,2.14,shadeDrop[i]));
}
float readingLamp(vec3 p,vec3 n,vec4 lamp){
  vec3 ray=p-vec3(lamp.x,1.14,lamp.y);
  float r2=dot(ray,ray);
  vec3 dir=ray*inversesqrt(r2+.001);
  float cone=smoothstep(.57,.96,dot(dir,normalize(vec3(lamp.z,-.47,lamp.w))));
  float reflection=.20+.80*max(0.,dot(n,-dir));
  return (.081+.29*cone)*reflection*(1.-smoothstep(.41,1.24,r2))/(r2+.088);
}
vec3 skyFill(vec3 p, vec3 n){
  float above=smoothstep(2.78,3.01,p.y);
  float outX=smoothstep(8.36,8.52,p.x)+1.-smoothstep(-.23,-.09,p.x);
  float outZ=smoothstep(10.98,11.09,p.z)+1.-smoothstep(-.19,-.08,p.z);
  float outside=min(1.,outX+outZ+above);
  float roofShade=(.46+.225*n.y)*daylight+.042;
  vec3 outdoor=vec3(.87,.947,1.04)*roofShade;
  #ifdef OPEN_AIR
    outside=1.;
  #endif
  if(outside>.999) {
    float cover=skyCover(p,n);
    outdoor*=vec3(1.)-vec3(.514,.532,.53)*cover;
    // Reflected pavement and grass lift the deep shade under the eaves.
    float nearHouse=(1.-smoothstep(.72,2.38,min(abs(p.z-11.31),abs(p.z+.42))))*(1.-smoothstep(2.56,3.54,p.y));
    outdoor+=daylight*vec3(.096,.102,.069)*nearHouse*(.52-.47*n.y);
    vec3 fill=vec3(0.);
    if(p.z>9.6&&p.z<17.3){
      fill+=lampFlux[23]*(1.114*outdoorLamp(vec3(3.896,1.926,11.44)-p,n)+.349*fixture(vec3(3.78,1.835,11.66)-p,n,2.1));
      fill+=vec3(1.,.612,.315)*lamps*outdoorLamp(vec3(-4.076,1.69,11.44)-p,n);
      fill+=.693*pool[4]*roomSpill(4,p,n,2.12)+.653*pool[3]*roomSpill(5,p,n,1.73);
    }
    if(p.x>8.6&&p.x<14.&&p.z>=0.&&p.z<11.25)fill+=(.653*pool[0]+.224*pool[1])*roomSpill(3,p,n,1.82);
    if(p.z<0. && p.z>-7.8 && p.x>=-3.1 && p.x<12.5){
      fill+=lampFlux[24]*outdoorLamp(vec3(7.888,1.876,-.551)-p,n)+lampFlux[25]*outdoorLamp(vec3(2.263,1.866,-.539)-p,n);
      fill+=lampFlux[26]*outdoorLamp(vec3(9.728,1.75,-1.64)-p,n);
      fill+=.638*pool[2]*roomSpill(0,p,n,1.73)+pool[1]*(.864*roomSpill(1,p,n,2.12)+.881*roomSpill(2,p,n,1.4));
      // Integrate the drooping cable as a row of nearby point sources.
      if(festoon>.5){
        float index=clamp(floor((p.x-.14)/.53522),0.,17.);
        float row=.119*fixture(vec3(5.,2.15,-1.45)-p,n,7.);
        for(int i=-2;i<=2;i++){
          float along=index+float(i);
          float xx=.14+.53522*(along+.5);
          float yy=2.284-.252*abs(sin((along+.5)*.349066));
          if(along>=0.&&along<=17.)row+=.221*fixture(vec3(xx,yy,-3.235)-p,n,1.02);
        }
        fill+=row*lampFlux[27];
      }
    }
    if(p.z<0.)fill+=localLight(p,n);
    return (outdoor+fill)*floorLight(p,n)+drivewayLight(p,n);
  }
  float south=smoothstep(4.16,4.87,p.x);
  float back=1.-smoothstep(3.12,3.85,p.z);
  float front=smoothstep(7.58,8.5,p.z);
  float lounge=south*(1.-smoothstep(8.56,8.86,p.z));
  float wet=(1.-smoothstep(2.36,2.62,p.x))*(1.-back)*(1.-front);
  float hall=(1.-south)*(1.-wet)*(1.-back)*(1.-front*.18);
  float sky=0.;
  vec3 lit=vec3(0.);
  // One code path for all the aperture samples. Keeping the loop bounds
  // local to each part of the house trims the programs sent to the GPU.
  const float areas[6]=float[6](1.72,2.24,1.58,2.04,2.24,1.72);
  int first=back>.01&&south<.99?0:lounge>.01?1:front>.01?4:8;
  int last=lounge>.01?8:front>.01?6:1;
  for(int j=first;j<last;j++){
    float factor=j==0?back*(1.-south):j==4?front*south:j==5?front*(1.-south):lounge;
    if(factor<.0001)continue;
    float amount=visibility(j,p,n,areas[min(j,5)])*factor;
    if(j<6)sky+=amount;
    else if(j==6)lit+=lampFlux[16]*amount*fixture(pendantAt-p,n,1.17)*hasPendant*1.53;
    else if(readerAt.x>-.01){
      vec3 delta=readerAt-p;
      float shade=1.;
      if(readerAt.y<1.3){
        // Soft intersecting bands close to the open bamboo weave. Fade
        // before the pattern can alias on distant or grazing surfaces.
        float r=max(length(delta.xz),.001),a=atan(delta.x,delta.z+.00001)*52.;
        float b=clamp(delta.y/r,-1.7,1.7)*43.;
        float slits=.5+.25*(cos(a+b)+cos(a-b));
        float nearShade=(1.-smoothstep(.42,1.48,r))*(1.-smoothstep(.77,1.5,abs(delta.y)/r));
        shade=.944+nearShade*(slits-.5)*.614;
      }
      lit+=lampFlux[17]*amount*fixture(delta,n,.84)*shade*1.36;
    }
  }
  float floorBounce=smoothstep(-.8,.58,-n.y);
  vec3 base=mix(vec3(.202,.224,.254),vec3(.304,.282,.252),floorBounce);
  // Room-scale bounce in addition to the direct window contribution.
  float envelope=.16*exp(-abs(p.z)*.65)+.097*exp(-abs(10.9-p.z)*.62)+.128*exp(-abs(8.35-p.x)*.89-abs(6.07-p.z)*.45);
  base*=.968+.095*n.y-.078*hall-.21*wet+envelope*1.64*(1.-wet);
  base+=vec3(.056,.053,.049)*hall;
  float under=1.-.24*(1.-smoothstep(0.,.39,p.y))*(1.-abs(n.y));
  float edges=min(min(p.x,8.294-p.x),min(p.z,10.901-p.z));
  float coving=1.-.16*(1.-smoothstep(0.,.63,edges))*(.45+.55*abs(n.y));
  // Light returned from the ceiling and walls inherits both the colour
  // and power of the fittings that are actually switched on in this room.
  vec3 openRoom=mix(pool[1],pool[0],smoothstep(3.65,7.44,p.z));
  vec3 frontPool=mix(pool[3],pool[4],south);
  vec3 wetPool=p.z>5.09?pool[6]:p.x<1.486?pool[8]:pool[7];
  vec3 fill=pool[2]*back*(1.-south)+frontPool*front+wetPool*wet+pool[5]*hall+openRoom*lounge;
  vec3 indirect=base*(.731*daylight+.025)+vec3(.91,.982,1.076)*sky*daylight*3.14;
  indirect+=fill*(.069+.028*floorBounce)+(.104*pool[1]+.045*pool[0])*lounge;
  if(lounge>.002){
    // A long diffuser under the cupboards. Integrate along its length so
    // the ledge rolls off softly at both ends, with a separate hob beam.
    vec3 bar=vec3(8.012,1.43,clamp(p.z,.043,3.257))-p;
    float d2=dot(bar,bar);
    float incidence=.123+.877*max(0.,dot(n,bar)*inversesqrt(d2+.001));
    float led=incidence*(1.-smoothstep(.26,1.358,d2))*smoothstep(-.105,.198,bar.y);
    lit+=lampFlux[20]*lounge*.46*led/sqrt(.069+d2);
    vec3 hob=vec3(7.834,1.404,2.56)-p;
    lit+=lampFlux[29]*lounge*fixture(hob,n,.345)*smoothstep(.25,.911,hob.y*inversesqrt(dot(hob,hob)+.01));
    lit+=lounge*(.228*pool[1]*fixture(vec3(7.08,2.4,2.30)-p,n,1.27)+
       .332*pool[0]*fixture(vec3(6.34,2.40,6.63)-p,n,2.1));
  }
  if(back>.001)lit+=lampFlux[13]*fixture(vec3(2.116,2.166,1.584)-p,n,1.38)*back*(1.-south)*.764;
  if(front>.001){
    vec3 drop=vec3(0.,.16,0.)-p;
    lit+=.78*front*mix(lampFlux[14]*fixture(downAt[14]+drop,n,1.22),lampFlux[15]*fixture(downAt[15]+drop,n,1.22),south);
  }
  if(hall>.001)for(int i=0;i<3;i++)lit+=.623*lampFlux[i]*fixture(downAt[i]-p,n,1.87)*hall;
  if(wet>.001){
    bool bath=p.z>5.087;
    float mirrorLight=fixture(vec3(1.95,1.86,bath?7.279:3.47)-p,n,.522)+.44*fixture(vec3(1.95,1.173,bath?7.37:3.363)-p,n,.209);
    lit+=lampFlux[bath?21:22]*wet*mirrorLight*.735*(bath?1.:smoothstep(1.4,1.59,p.x));
    lit+=wet*wetPool*(.148+.34*fixture(vec3(1.28,2.59,bath?6.46:4.06)-p,n,1.698));
  }
  indirect+=lit;
  indirect+=overhead(p,n,lounge,hall,wet,back,front,south)+localLight(p,n);
  if(p.z>9.2&&p.x>2.42&&p.x<4.4){
    vec3 pane=vec3(3.061,clamp(p.y,.762,1.891),11.053)-p;
    indirect+=vec3(.877,.946,1.)*daylight*fixture(pane,n,.051)*.641;
  }
  if(bedside[0].x>-.01&&p.y<2.32&&p.x<4.6&&p.z<3.19){
    indirect+=1.063*(lampFlux[18]*readingLamp(p,n,bedside[0])+lampFlux[19]*readingLamp(p,n,bedside[1]));
  }
  // Opening the roof admits a little extra skylight. Keep the chosen
  // sun angle, warmth and evening fixtures when inspecting the cutaway.
  vec3 openSky=(vec3(.61,.59,.56)+.13*n.y)*daylight+vec3(.137,.142,.16)*lamps;
  indirect=mix(indirect*under*coving,openSky,cutaway*(.30+.386*daylight));
  return mix(indirect,outdoor,outside)*floorLight(p,n);
}`;
// Contact with the road tracks the animated axles, even when the body
// turns, reverses or drives away. Preserve the aggregate under the shade.
const tyreContact = `
  uniform float carPresent;
  float pavement(vec3 p){
    // Unlike the aggregate in the surface scan, the broad variations
    // are tied to the street, without repeating at each UV boundary.
    vec2 g=p.xz;
    float grain=sin(g.y*1.41+sin(g.x*1.33))*sin(g.x*3.47-g.y*1.14);
    float mottle=cos(g.y*4.53+sin(g.x*6.66))*sin(g.x*5.7+g.y*3.78);
    float lane=1.-smoothstep(.15,.43,abs(abs(g.x-5.475)-.781));
    float path=smoothstep(12.32,13.07,g.y)*(1.-smoothstep(16.48,17.41,g.y));
    float join=(1.-smoothstep(.003,.057,abs(g.y-17.219+.006*grain)))*step(g.x,7.815)*step(-57.,g.x);
    float surface=.071*grain+.029*mottle;
    float run=1.-smoothstep(.177,.52,abs(abs(g.y-19.971-.035*grain)-.834));
    float street=step(g.x,7.)*step(-53.9,g.x);
    return 1.+surface-.087*path*lane-.244*join-.081*run*street;
  }
  float roadShade(vec3 p){
    if(carPresent<.5||p.z<11.26)return 1.;
    vec2 delta=p.xz-carPose.xy;
    float z=dot(delta,carPose.zw);
    float x=abs(dot(delta,vec2(carPose.w,-carPose.z)));
    vec2 ext=vec2(x,abs(z))-vec2(${(superb.width * 0.5 - 0.205).toFixed(4)},${(superb.length * 0.5 - 0.335).toFixed(4)});
    float body=1.-smoothstep(-.23,.47,length(max(ext,0.))+min(0.,max(ext.x,ext.y)));
    vec2 contact=vec2(x-(z>0.?${(superb.frontTrack * 0.5).toFixed(4)}:${(superb.rearTrack * 0.5).toFixed(4)}),
      z-(z>0.?${superb.frontAxle.toFixed(4)}:${(superb.frontAxle - superb.wheelbase).toFixed(4)}));
    float patchSize=length(contact*vec2(1.,.73));
    float diffuse=1.-smoothstep(.0,.445,patchSize);
    float tyre=1.-smoothstep(.066,.151,patchSize);
    return (1.-.714*body)*(1.-.74*diffuse)*(1.-.906*tyre);
  }
`;
// Stochastic tiling on a world-space triangular lattice. The slope,
// lawn and distant meadow use the same coordinates at their seams.
const grassSurface = `
  float fieldHash(vec2 q){
    vec3 n=fract(q.xyx*vec3(.1031,.1030,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
  }
  float fieldNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(fieldHash(i),fieldHash(i+vec2(1.,0.)),f.x),
      mix(fieldHash(i+vec2(0.,1.)),fieldHash(i+vec2(1.,1.)),f.x),f.y)-.5;
  }
  vec2 phaseAt(vec2 key){return vec2(fieldHash(key),fieldHash(key+vec2(16.34,1.79)));}
  vec3 meadowMap(sampler2D turf,vec2 xz){
    vec2 uv=xz/2.535,dx=dFdx(uv),dy=dFdy(uv);
    vec2 p=mat2(1.,0.,-.57735,1.1547)*uv*2.52;
    vec2 i=floor(p),st=fract(p);
    if(st.x+st.y>1.){i+=1.;st=1.-st;}
    vec2 axis=sign(p-i);
    vec3 w=vec3(1.-st.x-st.y,st);
    w*=w;w/=dot(w,vec3(1.));
    vec3 tint=w.x*textureGrad(turf,uv+phaseAt(i),dx,dy).rgb;
    tint+=w.y*textureGrad(turf,uv+phaseAt(i+vec2(axis.x,0.)),dx,dy).rgb;
    tint+=w.z*textureGrad(turf,uv+phaseAt(i+vec2(0.,axis.y)),dx,dy).rgb;
    return tint;
  }
`;
function wireMaterial(m, shared, gloss, lustre) {
  if (!m.isMeshStandardMaterial || m.userData.illuminated) return;
  m.userData.illuminated = true;
  const coating = m.userData.custom;
  const lustrous =
    coating === 'stainless' ||
    coating === 'glazeWhite' ||
    (!coating && (m.name.startsWith('glaze') || (!m.transparent && m.metalness > 0.2)));
  const grass = m.name === 'lawn',
    drapes = coating === 'drapery' || coating === 'curtain';
  const foliage = ['leaves', 'hedge', 'meadow', 'needles'].includes(coating);
  const outdoor =
    foliage ||
    [
      'blades',
      'fallen',
      'carpet',
      'blossom',
      'asphalt',
      'coachwork',
      'vehicleWindow',
      'quietGlass',
      'occupiedGlass',
    ].includes(coating);
  const rainReceiver = m.name.endsWith('deck')
    ? 'boards'
    : coating === 'asphalt' || m.name.startsWith('paving')
      ? 'rain'
      : '';
  const polished = coating === 'floor' || coating === 'counter';
  const vehicle = coating === 'vehicleWindow' || coating === 'coachwork';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    windShader(s, coating || m.name);
    if (coating === 'luminaire') {
      s.vertexShader =
        'attribute float circuit; varying float socketNumber;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n socketNumber=circuit;',
        );
      s.fragmentShader =
        'varying float socketNumber;\n' +
        s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        int slot=int(floor(socketNumber+.5));
        if(slot<0)totalEmissiveRadiance*=.447+1.79*lamps;
        else{
          vec3 rgb=lampFlux[slot];
          if(slot==28&&rgb.r<.001)discard;
          vec3 colour=mix(totalEmissiveRadiance,vec3(totalEmissiveRadiance.r),.469);
          totalEmissiveRadiance=2.61*rgb*colour;
        }
      `,
        );
    }
    if (coating === 'festoon')
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      totalEmissiveRadiance*=lampFlux[27]*3.05;
    `,
      );
    if (coating === 'parasol')
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      totalEmissiveRadiance*=daylight*(.74+.84*sunRay.y);
    `,
      );
    if (coating === 'amber')
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      totalEmissiveRadiance*=lampFlux[28]*2.05;
    `,
      );
    if (drapes)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      totalEmissiveRadiance*=.034+daylight*(.368+.763*smoothstep(.22,1.04,sitePosition.y)*(1.-smoothstep(1.86,2.62,sitePosition.y)));
    `,
      );
    if (grass)
      s.fragmentShader =
        grassSurface +
        '\n' +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          `
      diffuseColor.rgb*=meadowMap(map,sitePosition.xz);
    `,
        );
    if (coating === 'asphalt') s.fragmentShader = tyreContact + '\n' + s.fragmentShader;
    if (lustrous || coating === 'crystal') {
      Object.assign(s.uniforms, lustre.uniforms);
      s.fragmentShader = lustreCode + '\n' + s.fragmentShader;
    }
    if (polished || rainReceiver) {
      Object.assign(s.uniforms, gloss[rainReceiver || coating]);
      s.fragmentShader = glossCode + (rainReceiver ? wetGloss : '') + '\n' + s.fragmentShader;
    }
    s.vertexShader =
      'varying vec3 sitePosition;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n sitePosition=(modelMatrix*vec4(transformed,1.)).xyz;',
      );
    s.fragmentShader =
      (outdoor ? '#define OPEN_AIR\n' : '') +
      shaderHead +
      surfaceWeather +
      (vehicle ? beadCode : '') +
      '\n' +
      s.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `
      vec3 siteNormal = inverseTransformDirection(normal,viewMatrix);
      ${coating === 'blades' || coating === 'meadow' ? 'siteNormal.y=abs(siteNormal.y);normal=(viewMatrix*vec4(siteNormal,0.)).xyz;' : ''}
      #ifndef OPEN_AIR
        ${
          drapes
            ? ''
            : `vec3 screenColour=sunScreen(sitePosition);
        reflectedLight.directDiffuse*=screenColour;
        reflectedLight.directSpecular*=screenColour;`
        }
      #endif
      irradiance+=PI*skyFill(sitePosition,siteNormal);
      #include <lights_fragment_end>
    `,
      );
    const response = `
       vec3 toEye=normalize(cameraPosition-sitePosition);
       #ifndef OPEN_AIR
         outgoingLight+=highlights(sitePosition,siteNormal,toEye,roughnessFactor,metalnessFactor,diffuseColor.rgb);
       #endif
       // The taking camera sets adaptation for reflections as well as the
       // main view. Passing a doorway changes exposure over a short distance.
       float exteriorPoint=clamp(1.-smoothstep(-.40,-.12,sitePosition.z)+smoothstep(10.944,11.125,sitePosition.z)+smoothstep(8.42,8.65,sitePosition.x)+smoothstep(2.74,2.88,sitePosition.y)+1.-smoothstep(-.1,.0,sitePosition.x),0.,1.);
       outgoingLight*=1.+1.15*interiorEye*exteriorPoint*daylight-.722*(1.-interiorEye)*(1.-exteriorPoint)*daylight*(1.-cutaway);
       ${
         coating === 'occupiedGlass' || coating === 'quietGlass'
           ? `
         float skyReflection=pow(1.-clamp(dot(toEye,siteNormal),0.,1.),3.);
         outgoingLight*=vec3(.475,.592,.632);
         outgoingLight+=vec3(.037,.068,.107)*daylight*(.64+.81*skyReflection);
         ${coating === 'occupiedGlass' ? 'outgoingLight+=vec3(1.,.49,.182)*smoothstep(.19,1.17,lamps)*(.136+diffuseColor.g*1.97);' : ''}
       `
           : ''
       }
       ${coating === 'asphalt' ? 'outgoingLight*=roadShade(sitePosition)*pavement(sitePosition);' : ''}
       ${lustrous || polished ? `outgoingLight+=fixtureHighlights(sitePosition,siteNormal,toEye,roughnessFactor,metalnessFactor,diffuseColor.rgb);` : ''}
       ${lustrous ? `outgoingLight+=specularDetail(sitePosition,siteNormal,toEye,roughnessFactor,metalnessFactor,diffuseColor.rgb,reflectedLight.indirectSpecular,${coating === 'stainless' ? '1.' : '0.'});` : ''}
       ${
         coating === 'crystal'
           ? `
         float fresnel=pow(1.-clamp(dot(siteNormal,toEye),0.,1.),3.8);
         diffuseColor.a=clamp(.05+.72*fresnel,.055,.7);
         if(localStrength>.001&&all(greaterThan(sitePosition,localLower))&&all(lessThan(sitePosition,localUpper))){
           vec3 ray=reflect(-toEye,siteNormal);
           vec3 env=reflectedRoom(sitePosition,ray,.63);
           outgoingLight=mix(outgoingLight*.34,env,.832)*vec3(.90,.958,.99);
           diffuseColor.a+=min(.13,.21*dot(env,vec3(.21,.72,.07)));
         }
       `
           : ''
       }
       ${polished ? 'outgoingLight=polish(outgoingLight,sitePosition,siteNormal,toEye,roughnessFactor);' : ''}
       ${
         coating === 'indoorLeaf'
           ? `
         float leafThrough=max(0.,-dot(siteNormal,sunRay));
         outgoingLight+=diffuseColor.rgb*(.033+.139*daylight*leafThrough)*vec3(1.02,1.19,.47);
       `
           : ''
       }
       ${
         foliage
           ? `
         float leafSky=.51+.49*siteNormal.y;
         float through=pow(max(0.,-dot(siteNormal,sunRay)),1.54);
         float patchTint=sin(sitePosition.x*3.57+sitePosition.z*2.35)*cos(sitePosition.z*3.43+sitePosition.y*1.77);
         float shoot=sin(14.71*sitePosition.y+sitePosition.z*4.68)*sin(11.13*sitePosition.x+sitePosition.z*9.15);
         outgoingLight+=diffuseColor.rgb*daylight*(.123*leafSky+.384*through)*mix(vec3(1.),sunlight,.58);
         outgoingLight*=vec3(1.,1.02,.92)+(.123*patchTint+.045*shoot);
         ${
           coating === 'leaves'
             ? `
           vec3 autumn=seasonTint+calendar.y*vec3(.68*patchTint,-.297*patchTint,.139*shoot);
           outgoingLight*=mix(vec3(1.),autumn,smoothstep(.0,.32,calendar.w));
           outgoingLight*=1.+.147*calendar.x;
         `
             : coating === 'needles'
               ? 'outgoingLight*=1.-.205*calendar.z;'
               : `
           vec3 summer=vec3(1.,1.,1.)+calendar.x*vec3(.105,.181,.045);
           vec3 chill=vec3(.927,.671,.863)+vec3(.215,.12,.029)*patchTint;
           vec3 dry=vec3(1.47,.84,.515);
           outgoingLight*=mix(mix(summer,dry,calendar.y*${coating === 'meadow' ? '.89' : '.472'}),${coating === 'meadow' ? 'vec3(1.548,.773,.758)' : 'chill'},calendar.z);
           outgoingLight*=.689+.315*smoothstep(-.13,.732,sitePosition.y);
         `
         }
       `
           : ''
       }
       ${
         coating === 'meadow'
           ? `
         // The tops catch skylight above the darker, sheltered roots.
         outgoingLight+=diffuseColor.rgb*vec3(.39,.425,.24)*daylight;
         outgoingLight*=vec3(1.09,1.04,.98);
       `
           : ''
       }
       ${coating === 'blossom' ? 'outgoingLight+=diffuseColor.rgb*vec3(.317,.246,.253)*daylight;' : ''}
       ${coating === 'fallen' || coating === 'carpet' ? 'outgoingLight*=1.-.38*calendar.z;' : ''}
       ${
         grass || coating === 'blades'
           ? `
         vec2 ground=sitePosition.xz;
         float patchiness=${grass ? 'fieldNoise(ground*1.13)+fieldNoise(ground*.156)+.76*fieldNoise(ground*5.6)' : 'sin(ground.x*3.86+sin(ground.y*2.35))*cos(ground.y*4.83+ground.x*2.01)'};
         float clump=sin(ground.y*14.12+ground.x*4.69)*sin(ground.x*18.62+ground.y*11.01);
         float stripe=sin(ground.y*5.31+.079*ground.x+.05*sin(ground.x));
         outgoingLight*=vec3(1.)+patchiness*vec3(.286,.146,.039)+(.044*clump+.025*stripe)*(1.-smoothstep(8.,34.,length(ground)));
         ${
           grass
             ? `
         float broad=fieldNoise(ground*.0445)+.57*fieldNoise(ground*.131);
         float margin=max(smoothstep(7.21,9.12,-ground.y),smoothstep(22.84,25.36,ground.y)*(1.-smoothstep(12.,17.,-ground.x)));
         outgoingLight*=vec3(1.)+margin*(broad*vec3(.341,.238,.091)+vec3(.073,.012,.048));
         `
             : ''
         }
         vec3 summer=vec3(1.)+vec3(.117,.18,.036)*calendar.x;
         vec3 straw=vec3(1.29,.911,.834)+patchiness*vec3(.138,.083,.01);
         outgoingLight*=mix(mix(summer,straw,calendar.y),vec3(1.063,.697,1.016),calendar.z);
       `
           : ''
       }
       ${
         coating === 'satin' || coating === 'weave'
           ? `
         // A thin layer of fibres scatters the actual light falling on the
         // cloth. The rim therefore fades with a dimmer and in deep folds.
         float mu=clamp(abs(dot(toEye,siteNormal)),0.,1.);
         vec3 facing=reflectedLight.indirectDiffuse+reflectedLight.directDiffuse;
         vec3 tint=sqrt(max(diffuseColor.rgb,vec3(.001)));
         vec3 returnLight=clamp(facing/(diffuseColor.rgb+vec3(.018)),vec3(0.),vec3(1.63));
         float nap=pow(1.-mu,2.95);
         ${
           coating === 'satin'
             ? `
           // The cotton warp and weft run at right angles down alternating
           // bands. Derive their directions from the deformed cloth itself.
           vec3 dp1=dFdx(sitePosition),dp2=dFdy(sitePosition);
           vec2 st1=dFdx(vMapUv),st2=dFdy(vMapUv);
           vec3 warp=dp1*st2.y-dp2*st1.y;
           vec3 weft=dp1*st2.x-dp2*st1.x;
           vec3 thread=mix(warp,weft,smoothstep(.563,.711,roughnessFactor));
           float along=dot(toEye,thread)*inversesqrt(dot(thread,thread)+1.e-14);
           float glow=pow(max(0.,1.-along*along),3.);
           outgoingLight+=tint*returnLight*(.091+.491*nap+.188*glow*(1.-mu));
         `
             : `
           float grazing=pow(1.-mu,1.61);
           vec3 fibre=mix(diffuseColor.rgb,tint,.58);
           outgoingLight+=fibre*returnLight*(.046+.264*nap+.12*grazing);
         `
         }
       `
           : ''
       }
       if(atmosphere.y>.5&&exteriorPoint>.85&&cutaway<.5){
         outgoingLight=outdoorFinish(outgoingLight,sitePosition,siteNormal,toEye,${grass || coating === 'blades' ? '1.' : foliage ? '.76' : '0.'},${vehicle || coating === 'quietGlass' || coating === 'occupiedGlass' ? '1.' : '0.'});
         ${rainReceiver ? 'outgoingLight=wetPaving(outgoingLight,sitePosition,siteNormal,toEye,' + (rainReceiver === 'boards' ? '1.' : '0.') + ');' : ''}
       }
       #include <opaque_fragment>
    `;
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', response);
    if (vehicle) {
      const windshield = coating === 'vehicleWindow';
      const glassReflect = `
        vec3 deltaV = normalize(sitePosition - cameraPosition);
        vec3 facing = inverseTransformDirection(normal,viewMatrix);
        vec3 Rstreet = reflect(deltaV, facing);
        float glancing = pow(1.-clamp(-dot(deltaV, facing),0.,1.),4.);
        vec3 street = textureCube(streetMap,Rstreet,${windshield ? '0.46' : '1.88'}).rgb;
        ${
          windshield
            ? `
        float bounce = 0.12 + 0.63 * glancing;
        outgoingLight = outgoingLight*.70+street*bounce;
        diffuseColor.a = mix(diffuseColor.a,0.96,glancing);`
            : `
        outgoingLight = mix(outgoingLight,street,.046+glancing*.42);`
        }
        if(atmosphere.y>.5&&atmosphere.z<.5&&cutaway<.5){
          // Use car-space metres so beads follow the vehicle through a turn.
          vec2 posCar=sitePosition.xz-carPose.xy;
          vec3 localCar=vec3(dot(posCar,vec2(carPose.w,-carPose.z)),sitePosition.y,dot(posCar,carPose.zw));
          vec2 surface=localCar.xz+localCar.y*vec2(.676,-.726);
          vec3 drops=bead(surface,35.6,.69)+.79*bead(surface+.692,87.31,.71);
          float highLight=max(.0,dot(street,vec3(.21,.72,.07)));
          vec3 scatter=(.093+daylight*.64+highLight*.64)*vec3(.742,.867,1.);
          ${
            windshield
              ? `
          outgoingLight=outgoingLight*(1.-.171*drops.x)+scatter*((.119-.174*drops.z)*drops.x+.761*drops.y);
          diffuseColor.a=min(.993,diffuseColor.a+.19*drops.x+.26*drops.y);`
              : `
          outgoingLight=outgoingLight*(1.-.062*drops.x)+scatter*((.019-.082*drops.z)*drops.x+.352*drops.y);`
          }
        }
        #include <opaque_fragment>
      `;
      s.fragmentShader =
        'uniform samplerCube streetMap;\n' +
        s.fragmentShader.replace('#include <opaque_fragment>', glassReflect);
    }
  };
  m.customProgramCacheKey = () =>
    'hus120' +
    rainReceiver +
    (coating || (grass ? 'turf' : lustrous ? 'lustre' : ['bark', 'birch'].includes(m.name) ? m.name : ''));
}
// Reconstruct view-space points from the resolved depth. The compact screen
// pass adds contact shadows for fine details without per-object shadow maps.
const ambientFS = `
  ${diffuseTrace}
  ${secondaryLight}
  varying vec2 v;
  ${traceFilter}
  uniform sampler2D depth;
  uniform vec2 px;
  uniform vec2 cam;
  uniform vec2 projection,viewShift;
  uniform float range,phase;
  uniform vec4 worldHeight;
  float linearZ(vec2 uv) {return cam.x*cam.y/(cam.y-texture2D(depth,uv).r*(cam.y-cam.x));}
  vec3 at(vec2 uv){
    // Depth is nearest-filtered at a higher resolution than this pass.
    // Reconstruct from the exact texel centre, otherwise the mismatch
    // produces alternating dark lines on long, flat surfaces.
    vec2 sampleUV=(floor(uv/px)+.5)*px;
    float z=linearZ(sampleUV);
    return vec3((2.*sampleUV-1.+viewShift)*z/projection,-z);
  }
  float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  void main(){
    vec2 centre=(floor(v/px)+.5)*px;
    vec3 p=at(centre);float z=-p.z;
    if(z>43.){gl_FragColor=vec4(1.,1.,1.,z);return;}
    vec3 l=at(centre-vec2(px.x,0.)),r=at(centre+vec2(px.x,0.));
    vec3 t=at(centre+vec2(0.,px.y)),b=at(centre-vec2(0.,px.y));
    vec3 dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l;
    vec3 dy=abs(t.z-p.z)<abs(b.z-p.z)?t-p:p-b;
    vec3 n=normalize(cross(dx,dy));
    float o=0.,seed=hash(floor(gl_FragCoord.xy));
    float height=dot(worldHeight,vec4(p,1.));
    float phi=6.283185*seed+phase;vec2 dir=vec2(cos(phi),sin(phi));
    const mat2 rotor=mat2(-.73737,.67549,-.67549,-.73737);
    for(int i=0;i<24;i++){
      float stepR=(float(i)+.35+seed*.61)/24.;
      float rr=range*(.013+.987*stepR*stepR);
      vec2 uv=clamp(centre+dir*projection*.5*rr/z,px,1.-px);
      vec3 q=at(uv)-p;float d=length(q);
      float a=max(0.,dot(q,n)/max(d,.0001)-.052);
      float small=1.-smoothstep(.027,.151,d);
      o+=a*(1.-smoothstep(.03,range*1.27,d))*smoothstep(.001,.008,d)*(1.+.45*small);
      dir=rotor*dir;
    }
    float strength=mix(.145,.104,smoothstep(.03,.46,height));
    strength*=1.-.296*smoothstep(2.21,2.64,height);
    vec3 bounce=roomBounce(p,n,phi)*secondary(p,n,phi,seed);
    if(traced>.5){
      // Replace part of the near-field screen and voxel estimates with
      // measured visibility. Keep subpixel detail at the camera resolution.
      bounce=mix(vec3(1.),bounce,.914)*resolveLight(z);
      strength*=.823;
    }
    gl_FragColor=vec4(exp(-o*strength*.930)*bounce,z);
  }`;
export const times = [
  {
    name: 'Daylight',
    pos: [12, 8.45, -4.55],
    power: 3.42,
    tint: '#fff1d8',
    sky: 1,
    lights: 0.057,
    exp: 1.04,
    top: '#6cafe2',
    fog: '#e9f2f3',
  },
  {
    name: 'Morning',
    pos: [3.35, 6.84, -13],
    power: 4.34,
    tint: '#ffdfa7',
    sky: 0.84,
    lights: 0.12,
    exp: 1.03,
    top: '#88bfe3',
    fog: '#fff2d5',
  },
  {
    name: 'Golden hour',
    pos: [8, 4.7, 13.4],
    power: 4.42,
    tint: '#ffb86f',
    sky: 0.58,
    lights: 0.41,
    exp: 1.06,
    top: '#7c9dc1',
    fog: '#ffe2cb',
  },
  {
    name: 'Evening',
    pos: [-7, 5, 11],
    power: 0.31,
    tint: '#a7c3ff',
    sky: 0.088,
    lights: 1.17,
    exp: 1.0,
    top: '#162748',
    fog: '#657ea9',
  },
];
// The upper hemisphere is a photographic panorama in linear light. Align
// the azimuth of the brightest cloud bank with the sun used for shadows.
// Below the horizon only the actual model and distance haze are visible.
function makeSky(scene) {
  const uniforms = {
    cloudAir: { value: V() },
    fogTint: { value: new T.Color() },
    sun: { value: V() },
    panorama: { value: M.sky[0] },
    horizon: { value: M.sky[0] },
    crossfade: { value: 0 },
    horizonU: { value: 0.585 },
    horizonTint: { value: V(1, 1, 1) },
    lightLevel: { value: 1 },
    azimuth: { value: 0.585 },
    tint: { value: V(1, 1, 1) },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(102, 40, 22),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww;}`,
      fragmentShader: `
    varying vec3 d;
    uniform vec3 fogTint,sun,tint;
    uniform sampler2D panorama,horizon;
    uniform vec3 horizonTint;
    uniform float crossfade,horizonU;
    uniform float lightLevel,azimuth;
    ${cloudCode}
    void main(){
      vec3 ray=normalize(d),source=normalize(sun);
      float mu=max(0.,dot(ray,source));
      float a=atan(ray.x*source.z-ray.z*source.x,dot(ray.xz,source.xz));
      float height=asin(clamp(ray.y,0.,1.))*.63661977;
      vec2 uv=vec2(azimuth+a*.15915494,height);
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
      vec3 image=textureGrad(panorama,uv,dx,dy).rgb;
      vec3 skyColour=image*tint;
      if(crossfade>.0){
        vec2 st=uv+vec2(horizonU-azimuth,0.);
        skyColour=mix(skyColour,textureGrad(horizon,st,dx,dy).rgb*horizonTint,crossfade);
      }
      vec3 c=mix(fogTint*.87,skyColour,smoothstep(-.032,.073,height));
      vec3 light=vec3(1.,.819,.60)*lightLevel;
      c+=(pow(mu,18.)*.235+pow(mu,140.)*1.04+pow(mu,1950.)*4.8)*light;
      c+=smoothstep(.99989,.999966,mu)*light*21.;
      gl_FragColor=vec4(clouds(ray,source,c,skyColour),1.);
    }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 990;
  scene.add(sky);
  return sky;
}
export function engine(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  const gl = renderer.getContext();
  const half = !!(
    gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
  );
  const mobile = matchMedia('(pointer:coarse)').matches || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 8192;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(65, 1, 0.038, 141);
  const sun = new T.DirectionalLight();
  const shared = {
    breeze: { value: new T.Vector2() },
    atmosphere: { value: V() },
    calendar: { value: new T.Vector4(0, 0, 0, 1) },
    seasonTint: { value: V(1, 1, 1) },
    sunRay: { value: V() },
    festoon: { value: 1 },
    carPresent: { value: 0 },
    interiorEye: { value: 0 },
    bedside: { value: [new T.Vector4(), new T.Vector4()] },
    carPose: { value: new T.Vector4() },
    carLight: { value: V(0, 0, 0) },
    streetMap: { value: null },
    daylight: { value: 1 },
    lamps: { value: 0 },
    sunlight: { value: new T.Color() },
    cutaway: { value: 0 },
    pendantAt: { value: V(5.8, 1.83, 1.75) },
  };
  const skyLight = skyVisibility(renderer, scene, shared, mobile);
  const atlas = lightAtlas(renderer, scene, shared, mobile);
  const fittings = localLights(renderer, scene, shared, mobile);
  const contact = contactAtlas(renderer, scene, shared, mobile);
  scene.add(sun, sun.target);
  sun.target.position.set(4.25, 0.25, 5.55);
  const sky = makeSky(scene);
  scene.background = new T.Color('#dfe4e1');
  scene.fog = new T.FogExp2('#e6f0fa', 0.018);
  const generator = new T.PMREMGenerator(renderer),
    env = new RoomEnvironment();
  scene.environment = generator.fromScene(env, 0.04).texture;
  env.dispose();
  generator.dispose();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  const side = Math.min(renderer.capabilities.maxTextureSize, mobile ? 2048 : 4096);
  sun.shadow.mapSize.set(side, side);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 0.25, far: 52 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.000081;
  sun.shadow.normalBias = 0.014;
  const samples = Math.min(mobile ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES) || 0);
  const target = new T.WebGLRenderTarget(1, 1, {
    type: half ? T.HalfFloatType : T.UnsignedByteType,
    samples,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  });
  const storm = precipitation(renderer, scene, camera, shared, target, mobile);
  const ao = new T.WebGLRenderTarget(1, 1, {
    type: half ? T.HalfFloatType : T.UnsignedByteType,
    depthBuffer: false,
  });
  const proj = { value: new T.Vector2() },
    viewShift = { value: new T.Vector2() },
    cam = { value: new T.Vector2(0.038, 141) },
    range = { value: 0.58 },
    px = { value: new T.Vector2() },
    invAO = { value: new T.Vector2() },
    exposure = { value: 1 };
  const depth = { value: target.depthTexture },
    useAO = { value: half ? 1 : 0 },
    aoPower = { value: 1.52 };
  const worldHeight = { value: new T.Vector4() },
    phase = { value: 0 };
  const volume = colourVolume(scene);
  const influence = diffuseField(renderer, sun, volume, shared, shaderHead);
  const lightingUniforms = {
    depth,
    cam,
    projection: proj,
    viewShift,
    px,
    range,
    worldHeight,
    phase,
    viewToRoom: { value: camera.matrixWorld },
    ...volume.uniforms,
    ...influence.uniforms,
  };
  const canTrace = raySupport({
    half,
    webgl2: renderer.capabilities.isWebGL2,
    maxSize: renderer.capabilities.maxTextureSize,
    units: renderer.capabilities.maxTextures,
    memory: navigator.deviceMemory,
  });
  const rayLight = localTrace(renderer, scene, camera, mobile, lightingUniforms);
  const ambient = pass(ambientFS, { ...lightingUniforms, ...rayLight.uniforms });
  const proofTarget = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  proofTarget.texture.colorSpace = T.SRGBColorSpace;
  const development = { value: V() };
  const film = makeFilm(
    renderer,
    half,
    {
      development,
      beauty: { value: target.texture },
      shade: { value: ao.texture },
      cam,
      depth,
      px: invAO,
      exposure,
      useAO,
      aoPower,
    },
    px,
  );
  let weather = 0,
    time = 0,
    current = times[0],
    mode = 'walk',
    width = 0,
    height = 0,
    ratio = 1;
  let studio = null;
  const opticalCentre = V(),
    lensX = V(),
    lensY = V();
  function outputPlan(ultra = false, trace = false, large = false, aspect = 0) {
    return photoPlan(
      aspect || width,
      aspect ? 1 : height,
      mobile,
      renderer.capabilities.maxTextureSize,
      ultra,
      !!trace && canTrace,
      large,
    );
  }
  let backdropValid = false;
  const backdropView = new T.Matrix4(),
    savedBeams = V();
  function resize(w, h, dpr = window.devicePixelRatio, print = null) {
    const fromProof = studio?.proof;
    studio = print;
    development.value.set(print?.grade?.[0] || 0, print?.grade?.[1] || 0, print?.studio ? 1 : 0);
    width = Math.max(1, Math.floor(w));
    height = Math.max(1, Math.floor(h));
    ratio = Math.min(dpr, mobile ? 1.6 : 2, Math.sqrt((mobile ? 1820000 : 4000000) / (width * height)));
    const W = studio?.width || Math.max(1, Math.round(width * ratio)),
      H = studio?.height || Math.max(1, Math.round(height * ratio));
    // Subpixel lenses already supersample the print, avoiding a second
    // large multisample framebuffer on phones and integrated GPUs.
    if (target.samples !== (studio ? 0 : samples)) {
      target.dispose();
      target.samples = studio ? 0 : samples;
    }
    if (studio?.proof) proofTarget.setSize(W, H);
    else if (!fromProof || canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    backdropValid = false;
    if (studio?.trace && canTrace) rayLight.resize(W, H, !!studio.studio);
    else rayLight.release();
    const ambientScale = studio?.studio ? 1 : studio?.trace ? 0.94 : studio?.ultra ? 1 : studio ? 0.84 : 0.67;
    target.setSize(W, H);
    film.resize(W, H);
    ao.setSize(Math.ceil(W * ambientScale), Math.ceil(H * ambientScale));
    px.value.set(1 / W, 1 / H);
    invAO.value.set(1 / ao.width, 1 / ao.height);
  }
  const crowns = new Set(),
    seasonal = new Set();
  const inSummer = { bloom: true, harvest: true, blossom: false, fallen: false, carpet: false };
  const seasonality = (m) => {
    m.visible = current[m.userData.custom] ?? inSummer[m.userData.custom];
  };
  function dress(m) {
    const role = m.userData.branch || '';
    const stage =
      role.startsWith('fruit') && current.blossom ? Math.min(3, current.leafStage) : (current.leafStage ?? 6);
    m.visible = stage > 0 || !role.endsWith('Spray');
    m.map = crownTexture(m.userData.crown, stage);
    // Cold wood, bud break, then mature leaf colour. Batch vertex
    // colours also modulate the neutral branch texture in winter.
    m.color.setRGB(...(stage === 0 ? [1.32, 0.88, 1.52] : stage === 1 ? [1.16, 0.941, 1.065] : [1, 1, 1]));
    m.alphaTest = 0.191 + (0.279 * stage) / 6;
  }
  function lighting(i, newMode = mode, next = weather) {
    const changed = weather !== weatherValue(next);
    weather = weatherValue(next);
    if (changed) {
      lustre.invalidate();
      influence.invalidate();
      lastProbe = '';
      storm.invalidate();
    }
    if (mode !== newMode) storm.invalidate();
    backdropValid = false;
    if (mode !== newMode) {
      fittings.invalidate();
      contact.invalidate();
      volume.invalidate();
      skyLight.invalidate();
    }
    if (time !== i || mode !== newMode) {
      lustre.invalidate();
      influence.invalidate();
    }
    time = i;
    mode = newMode;
    const lastStage = current.leafStage ?? 6;
    const wasInBloom = current.blossom;
    const custom = typeof i === 'object',
      t = (current = atmosphere(custom ? studyLight(i) : times[i], weather)),
      cut = mode === 'doll';
    shared.atmosphere.value.set(t.cloud || 0, weather > 1 ? 1 : 0, weather === 3 ? 1 : 0);
    if ((t.leafStage ?? 6) !== lastStage || wasInBloom !== t.blossom) {
      skyLight.invalidate();
      storm.invalidate();
    }
    shared.calendar.value.set(t.spring ?? 0, t.amber ?? 0, t.cold ?? 0, (t.leafStage ?? 6) / 6);
    applianceTime(clockText(custom ? t.minute : presetMinutes[i]));
    for (const m of crowns) dress(m);
    for (const m of seasonal) seasonality(m);
    sky.visible = !cut;
    if (custom) {
      scene.fog.color.setRGB(...t.fog);
      scene.background.copy(scene.fog.color);
      shared.seasonTint.value.set(...t.foliage);
    } else {
      scene.fog.color.set(t.fog);
      scene.background.set(cut ? ['#d9ddd9', '#e3dfd3', '#dccdbf', '#44536c'][i] : t.fog);
      shared.seasonTint.value.set(...(t.foliage || [1, 1, 1]));
    }
    if (weather) {
      scene.fog.color.lerp(new T.Color(0.72, 0.807, 0.918).multiplyScalar(0.139 + 1.184 * t.sky), 0.792);
      if (!cut) scene.background.copy(scene.fog.color);
    }
    scene.fog.density = cut ? 0 : (t.density ?? 0.0065);
    const light = V(...t.pos)
      .normalize()
      .multiplyScalar(footprint > 13 ? footprint * 1.35 : 23);
    sun.position.copy(sun.target.position).add(light);
    sun.intensity = t.power * (cut ? 0.588 : 1);
    if (custom) sun.color.setRGB(...t.tint);
    else sun.color.set(t.tint);
    shared.daylight.value = t.sky;
    shared.lamps.value = t.lights;
    fittings.tune();
    shared.cutaway.value = cut ? 1 : 0;
    shared.sunlight.value.copy(sun.color);
    shared.sunRay.value.copy(light).normalize();
    scene.environmentIntensity = 0.059 + (cut ? 0.118 : 0.066) * t.sky;
    const air = sky.material.uniforms;
    const [a, b, f] = t.pair || [i, i, 0],
      u = [0.586, 0.606, 0.602, 0.593];
    const colour = [
      [1.25, 1.48, 1.94],
      [1.24, 1.23, 1.195],
      [1.4, 1.032, 0.838],
      [0.251, 0.34, 0.525],
    ];
    air.cloudAir.value.set(t.cloud || 0, 0.087 + 1.46 * t.sky, t.sky);
    air.fogTint.value.copy(scene.fog.color);
    air.panorama.value = M.sky[a];
    air.azimuth.value = u[a];
    air.tint.value.set(...colour[a]);
    if (custom && a === 3) air.tint.value.multiplyScalar(0.34 + 0.66 * clamp((t.elevation + 10) / 9, 0, 1));
    air.horizon.value = M.sky[b];
    air.horizonU.value = u[b];
    air.horizonTint.value.set(...colour[b]);
    air.crossfade.value = f;
    air.sun.value.copy(light);
    air.lightLevel.value = t.disk ?? t.sky;
    if (custom) lastProbe = '';
    exposure.value = t.exp;
    aoPower.value = cut ? 1.615 : 1.52;
    range.value = cut ? 0.88 : 0.69;
    renderer.shadowMap.needsUpdate = true;
  }
  async function warm() {
    if (!gl.getExtension('KHR_parallel_shader_compile')) return;
    // Submit material programs together, before the first mesh needs its
    // uniforms. Use the same linear target as the subsequent beauty pass.
    const old = renderer.getRenderTarget();
    let compiling;
    try {
      renderer.setRenderTarget(target);
      compiling = renderer.compileAsync(scene, camera);
    } finally {
      renderer.setRenderTarget(old);
    }
    if (useAO.value > 0) volume.bake();
    await compiling;
  }
  function movingFurniture() {
    storm.invalidate();
    fittings.move();
    contact.invalidate();
    backdropValid = false;
    renderer.shadowMap.needsUpdate = true;
  }
  function prepare(root) {
    storm.invalidate();
    if (root === scene || root.userData.outdoors) skyLight.invalidate();
    backdropValid = false;
    fittings.invalidate();
    atlas.invalidate();
    contact.invalidate();
    volume.invalidate();
    influence.invalidate();
    lustre.invalidate();
    lastProbe = '';
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (m.userData.crown !== undefined) {
        crowns.add(m);
        dress(m);
      }
      if (Object.hasOwn(inSummer, m.userData.custom)) {
        seasonal.add(m);
        seasonality(m);
      }
      wireMaterial(m, shared, gloss, lustre);
    });
    renderer.shadowMap.needsUpdate = true;
  }
  // A single, low-resolution capture is sufficient for the windows and
  // pearl finish. It changes with the garden and the light, not with the eye.
  let vehicle = null,
    probe = null,
    lastProbe = '';
  function controlLights(d) {
    fittings.tune(d);
    backdropValid = false;
    lastProbe = '';
    influence.invalidate();
    lustre.invalidate();
    storm.invalidate();
  }
  function vehicleMoved() {
    storm.invalidate();
  }
  function driveway(active) {
    vehicle = active;
    vehicle.userData.skipVolume = true;
    lastProbe = '';
  }
  const bounds = new T.Sphere(V(superb.x, 0.65, superb.z), 2.74);
  const ahead = new T.Frustum(),
    matrix = new T.Matrix4();
  function street() {
    if (!vehicle?.visible || mode === 'doll' || lastProbe === mode + time) return;
    ahead.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    if (!ahead.intersectsSphere(bounds) || (mode === 'walk' && camera.position.z < 6)) return;
    if (!probe) {
      const cube = new T.WebGLCubeRenderTarget(mobile ? 128 : 256, {
        type: half ? T.HalfFloatType : T.UnsignedByteType,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      });
      probe = new T.CubeCamera(0.11, 141, cube);
      probe.position.set(superb.x, 0.964, superb.z);
    }
    const before = renderer.shadowMap.needsUpdate;
    savedBeams.copy(shared.carLight.value);
    shared.carLight.value.set(0, 0, 0);
    vehicle.visible = false;
    shared.carPresent.value = 0;
    try {
      probe.update(renderer, scene);
      shared.streetMap.value = probe.renderTarget.texture;
      lastProbe = mode + time;
    } finally {
      vehicle.visible = true;
      shared.carPresent.value = 1;
      shared.carLight.value.copy(savedBeams);
      if (before) renderer.shadowMap.needsUpdate = true;
    }
  }
  const lustre = specularRoom(renderer, scene, camera, mobile, half);
  const gloss = glossViews(renderer, scene, camera, mobile, half);
  const reflect = reflections(renderer, scene, camera, mobile, half);
  const sunCentre = V();
  function scenePass(sample = -1) {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    if (useAO.value > 0) {
      influence.solve(shared.interiorEye.value, sample, !!studio?.ultra, !!studio?.studio);
      if (studio?.trace && canTrace && sample >= 0) rayLight.render(sample);
      renderer.setRenderTarget(ao);
      ambient(renderer);
    }
  }
  // Fade the entire vehicle, including glass, lights and ground shadows,
  // as it crosses the edge of an overhead model. Cache the empty view
  // until the camera, lighting, viewport or scene changes.
  function emptyView() {
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (backdropValid && backdropView.equals(matrix)) return;
    savedBeams.copy(shared.carLight.value);
    try {
      vehicle.visible = false;
      shared.carPresent.value = 0;
      shared.carLight.value.set(0, 0, 0);
      renderer.shadowMap.needsUpdate = true;
      scenePass();
      film.finish(-1, 0, true);
      backdropView.copy(matrix);
      backdropValid = true;
    } finally {
      vehicle.visible = true;
      shared.carPresent.value = 1;
      shared.carLight.value.copy(savedBeams);
      renderer.shadowMap.needsUpdate = true;
    }
  }
  // Match shadow coverage to the scale of the scene. The close camera
  // keeps a centimetre-scale map. The two wider views cover a street or
  // the entire quarter without wasting resolution inside the house.
  let footprint = 0;
  function fitSun() {
    const wide = mode === 'exterior' ? camera.position.y : 0;
    // Centre an eye-level street study on the observer, with enough
    // margin for the façades opposite. The house map would leave the
    // northern carport and the entrance road with no cast shadows.
    const { x, z } = camera.position;
    const remote = mode === 'walk' && (x < -6 || x > 13 || z > 24.4 || z < -6.6);
    const next = wide > 40 ? 103 : remote ? 29 : wide > 11 || x < -10 || z > 27 ? 51 : 13;
    if (next === footprint && (!remote || (sun.target.position.x === x && sun.target.position.z === z)))
      return;
    const dir = V().subVectors(sun.position, sun.target.position).normalize();
    footprint = next;
    if (remote) sun.target.position.set(x, 0.3, z);
    else if (next === 103) sun.target.position.set(-25, 0.3, 36);
    else if (next === 51) sun.target.position.set(-15, 0.3, 14);
    else sun.target.position.set(4.25, 0.25, 5.55);
    sun.position.copy(sun.target.position).addScaledVector(dir, next === 13 ? 23 : next * 1.35);
    Object.assign(sun.shadow.camera, {
      left: -next,
      right: next,
      top: next,
      bottom: -next,
      far: next === 13 ? 52 : next * 2.85,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.014 * Math.max(1, next / 19);
    renderer.shadowMap.needsUpdate = true;
    influence.invalidate();
  }
  function draw(sample = -1) {
    hasRest = false;
    shared.breeze.value.y = 0;
    fitSun();
    // The first accumulation sample is the moving view, with no jitter.
    // A paused frame then resolves without an initial switch in exposure.
    const high = sample > 0;
    if (mode === 'exterior')
      scene.fog.density =
        clamp(0.224 / camera.position.distanceTo(sun.target.position), 0.0014, 0.0085) *
        (current.density ? current.density / 0.0085 : 1);
    const pos = camera.position,
      a = camera.projectionMatrix.elements;
    shared.photographic.value = high ? 1 : 0;
    const interior =
      mode === 'walk'
        ? T.MathUtils.smoothstep(pos.x, -0.4, 0.15) *
          T.MathUtils.smoothstep(pos.z, -0.81, 0.71) *
          (1 - T.MathUtils.smoothstep(pos.z, 10.32, 11.95)) *
          (1 - T.MathUtils.smoothstep(pos.x, 7.99, 9.19))
        : 0;
    shared.interiorEye.value = interior;
    exposure.value =
      current.exp * (1 + (0.147 + 0.049 * current.sky) * interior + (mode === 'doll' ? 0.052 : 0));
    const inside = mode === 'walk' && pos.x > -0.81 && pos.x < 10.15 && pos.z > -3.7 && pos.z < 12.5;
    const u = high ? radical(sample, 2) : 0,
      v = high ? radical(sample, 3) : 0;
    shared.carPresent.value = vehicle?.visible ? 1 : 0;
    if (useAO.value > 0) volume.bake();
    contact.bake();
    skyLight.bake();
    storm.collect();
    fittings.bake(mode !== 'doll');
    if (sample <= 0) {
      gloss.clear();
      lustre.clear();
      scene.traverse((o) => {
        if (o.userData.reflect) o.visible = false;
      });
      atlas.bake(inside);
      street();
      lustre.update(interior, mode === 'walk');
      reflect(mode !== 'doll', studio, current.sky, weather);
      gloss.update(interior, studio, weather === 2 && mode !== 'doll');
    }
    if (high) atlas.bake(inside, u, v, !!studio?.ultra);
    const j = a[8],
      k = a[9];
    if (high) {
      a[8] += (2 * radical(sample, 5)) / target.width;
      a[9] += (2 * radical(sample, 7)) / target.height;
      if (studio?.focus) {
        // Thin lens. Offset in the two local camera axes and shear the
        // image plane back to keep every point at focus depth stationary.
        const alpha = radical(sample, 17) * Math.PI * 2;
        const radius = Math.min(0.012, 0.0068 * a[5]) * Math.sqrt(0.5 + radical(sample, 19));
        const dx = radius * Math.cos(alpha),
          dy = radius * Math.sin(alpha);
        opticalCentre.copy(camera.position);
        lensX.setFromMatrixColumn(camera.matrixWorld, 0);
        lensY.setFromMatrixColumn(camera.matrixWorld, 1);
        camera.position.addScaledVector(lensX, dx).addScaledVector(lensY, dy);
        camera.updateMatrixWorld(true);
        a[8] -= (a[0] * dx) / studio.focus;
        a[9] -= (a[5] * dy) / studio.focus;
      }
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      const theta = sample * 2.399963,
        spread =
          Math.sqrt(0.5 + radical(sample, 11)) *
          (weather ? 3.7 : time === 3 ? 1.44 : current.pair ? 0.114 : 0.504);
      sunCentre.copy(sun.position);
      sun.position.x += Math.cos(theta) * spread;
      sun.position.z += Math.sin(theta) * spread;
      sun.position.y += radical(sample, 13) * spread * 0.92;
      renderer.shadowMap.needsUpdate = true;
    }
    const w = camera.matrixWorld.elements;
    worldHeight.value.set(w[1], w[5], w[9], w[13]);
    phase.value = high ? sample * 2.399963 : 0;
    proj.value.set(a[0], a[5]);
    viewShift.value.set(a[8], a[9]);
    cam.value.set(camera.near, camera.far);
    try {
      const fade = sample < 0 && vehicle?.visible ? streetFade(mode, vehicle.userData.distance) : 0;
      if (fade > 0) emptyView();
      else backdropValid = false;
      scenePass(sample);
      film.finish(sample, fade, false, studio?.proof ? proofTarget : null);
      if (weather > 1) storm.paint(fallTime(studio));
    } finally {
      if (high) {
        if (studio?.focus) {
          camera.position.copy(opticalCentre);
          camera.updateMatrixWorld(true);
        }
        a[8] = j;
        a[9] = k;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        sun.position.copy(sunCentre);
        renderer.shadowMap.needsUpdate = true;
      }
    }
  }
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  function fallTime(freeze) {
    return quiet.matches || freeze ? 0 : performance.now() * 0.001;
  }
  let hasRest = false;
  function animateWeather(wind = 0, elapsed = 0, sharp = true) {
    if ((!wind && weather < 2) || quiet.matches || studio || mode === 'doll') return false;
    if (wind) {
      // Lock the shadow, room and reflection caches. The pair is made
      // with one identical lens and sun on the actual 3D geometry.
      const refresh = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.needsUpdate = false;
      try {
        if (!hasRest && sharp) {
          shared.breeze.value.set(0, 0);
          renderer.setRenderTarget(target);
          renderer.render(scene, camera);
          film.freeze();
          hasRest = true;
          backdropValid = false;
        }
        shared.breeze.value.set(elapsed, (wind === 2 ? 1.72 : 1) * Math.min(1, elapsed * 1.52));
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        if (sharp) film.present(true);
        else film.finish(-1);
      } finally {
        renderer.shadowMap.needsUpdate = refresh;
        shared.breeze.value.y = 0;
      }
    } else if (sharp) film.present();
    else film.finish(-1);
    if (weather > 1) storm.paint(fallTime(false));
    return true;
  }
  function proof() {
    const { width: w, height: h } = proofTarget;
    const pixels = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(proofTarget, 0, 0, w, h, pixels);
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d'),
      image = ctx.createImageData(w, h);
    for (let i = 0; i < h; i++)
      image.data.set(pixels.subarray(i * w * 4, (i + 1) * w * 4), (h - 1 - i) * w * 4);
    ctx.putImageData(image, 0, 0);
    return out;
  }
  lighting(0);
  return {
    proof,
    mobile,
    controlLights,
    animateWeather,
    get weather() {
      return weather;
    },
    renderer,
    scene,
    camera,
    shared,
    resize,
    outputPlan,
    canTrace,
    rayLight,
    warm,
    draw,
    samples: mobile ? 16 : 32,
    lighting,
    prepare,
    movingFurniture,
    vehicleMoved,
    driveway,
    atlas,
    sun,
    exposure,
    aoPower,
    useAO,
    target,
    get size() {
      return { width, height, ratio };
    },
    get time() {
      return time;
    },
    get dark() {
      return time === 3 || !!current.dark;
    },
  };
}
