import { clamp } from '../house/site.js';
import { gardenSeason } from './solar.js';
export const conditions = ['Clear', 'Overcast', 'Rain', 'Snow'];
export const weatherIcons = ['sun', 'cloud', 'rain', 'snow'];
export const weatherValue = (value) =>
  Number.isInteger(value) && value >= 0 && value < conditions.length ? value : 0;
export const weatherLink = (hash) => ['', '#overcast', '#rain', '#snow'].indexOf(hash);

// Weather is an independent setting. Keep the date, azimuth, lamp clock
// and sun elevation when switching between sky conditions. Snow replaces
// the planting with dormant branches without changing the saved calendar.
export function atmosphere(source, weather) {
  if (!weatherValue(weather)) return source;
  const rain = weather === 2,
    snow = weather === 3;
  const cloud = rain ? 0.996 : snow ? 0.937 : 0.882;
  const day = clamp((source.sky - 0.043) / 0.77, 0, 1);
  const scatter = (0.044 + 0.144 * day) * Math.min(1, source.power);
  const sky = (source.sky + scatter) * (rain ? 0.49 : snow ? 0.877 : 0.758);
  const lights = source.lights + (rain ? 0.178 : snow ? 0.086 : 0.077) * day;
  return {
    ...source,
    ...(snow ? gardenSeason('2026-01-21') : {}),
    sky,
    lights,
    cloud,
    power: source.power * (rain ? 0.019 : snow ? 0.094 : 0.115),
    disk: (source.disk ?? source.sky) * 0.008,
    exp: source.exp * (snow ? 0.971 : rain ? 1.078 : 1.04),
    density: rain ? 0.027 : snow ? 0.0375 : 0.014,
  };
}

export const weatherNoise = `
  float whash(vec2 a){
    vec3 b=fract(a.xyx*vec3(.103109,.11369,.13787));
    b+=dot(b,b.yzx+31.13);
    return fract((b.x+b.y)*b.z);
  }
  float wnoise(vec2 u){
    vec2 g=floor(u),f=fract(u);
    vec2 m=f*f*(3.-2.*f);
    return mix(mix(whash(g),whash(g+vec2(1.,0.)),m.x),mix(whash(g+vec2(0.,1.)),whash(g+vec2(1.)),m.x),m.y);
  }
`;
export const beadCode = `
  // A bead has a dim upper edge, a refracted centre and a pinpoint
  // return at its foot. All sizes are in glass coordinates.
  vec3 bead(vec2 meter,float scale,float density){
    vec2 st=meter*scale;
    vec2 cell=floor(st);
    float id=whash(cell);
    vec2 f=fract(st)-vec2(.26+.47*whash(cell+.744),.30+.38*whash(cell+19.2));
    float width=max(fwidth(st.x),fwidth(st.y));
    if(id>density||width>=1.16)return vec3(0.);
    float rad=.041+.141*whash(cell+3.492);
    f/=vec2(rad,rad*(1.12+.762*whash(cell+.378)));
    float r=length(f),rim=1.-smoothstep(.72,1.18,r);
    return (1.-smoothstep(.46,1.16,width))*vec3(rim,exp(-8.*dot(f-vec2(.31,-.34),f-vec2(.31,-.34))),rim*f.y);
  }
`;
export const cloudCode =
  weatherNoise +
  `
  uniform vec3 cloudAir;
  vec3 clouds(vec3 ray,vec3 sunward,vec3 base,vec3 skyPhoto){
    if(cloudAir.x<=0.)return base;
    // Two heights of stratus, stretched by the direction of the wind.
    vec2 p=ray.xz/(.12+max(.0,ray.y));
    vec2 u=mat2(.79,-.56,.64,.79)*p*1.83;
    float n=.5*wnoise(u+7.13)+.29*wnoise(2.353*u-1.6)+.14*wnoise(u*5.7)+.07*wnoise(u*13.8);
    float photo=dot(skyPhoto,vec3(.32,.54,.14));
    float dense=smoothstep(.259,.768,n);
    float height=smoothstep(-.04,.46,ray.y);
    float warm=pow(max(0.,dot(ray,sunward)),5.);
    vec3 colour=mix(fogTint*.96,vec3(.817,.9,.988)*cloudAir.y*(1.17-.52*dense+.13*n)+.183*min(1.7,photo)*vec3(.94,1.,1.03),height);
    colour+=vec3(1.,.959,.887)*(.48-.27*dense)*cloudAir.z*warm*(.33+.67*height);
    return mix(base,colour,cloudAir.x);
  }
`;

// Roof height comes from an orthographic render of the real scene, so
// the pergola slats, eaves, vehicles and trees cast precipitation shadows.
export const coverCode = `
  uniform sampler2D catchment;
  float exposedToSky(vec3 p){
    vec2 uv=vec2(p.x-4.,5.-p.z)/46.+.5;
    if(min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))<.001)return 1.;
    float top=19.9-texture2D(catchment,uv).r*24.;
    return smoothstep(-.108,-.023,p.y-top);
  }
`;
export const surfaceWeather =
  weatherNoise +
  coverCode +
  `
  vec3 outdoorFinish(vec3 c,vec3 p,vec3 n,vec3 eye,float green,float fragile){
    if(atmosphere.y<.001||p.y< -1.08)return c;
    float open=exposedToSky(p);
    vec2 site=p.xz+vec2(p.y*.51,-p.y*.45);
    float variation=wnoise(site*1.67)*.54+wnoise(site*7.13)*.32+wnoise(site*32.)*.14;
    if(atmosphere.z>.5){
      float slope=n.y+green*.18;
      float dust=smoothstep(.177,.6,slope+(variation-.52)*.62);
      float hold=mix(1.,.19,fragile);
      float depth=dust*(.24+.76*open)*hold;
      if(green>.1)depth=max(depth,green*(.3+.46*variation)*(.51+.49*open));
      float taps=skyCover(p,vec3(0.,1.,0.));
      float shade=(.384+.45*max(n.y,0.)+.084*variation)*(1.-.52*taps);
      // Snow also scatters the blue skylight left after sunset.
      float skylight=daylight+.088*(1.-smoothstep(.03,.389,daylight));
      vec3 ice=vec3(.787,.881,1.)*skylight*shade*(.765+.43*variation);
      // Keep local occlusion, cast shadows and warm porch spill visible.
      vec3 illuminated=c*min(1.65,.53/max(.09,dot(c,vec3(.32,.54,.14))));
      vec3 bounce=vec3(.165,.173,.176)*daylight*max(.0,n.y);
      vec3 snow=ice+.27*illuminated+.094*c+bounce;
      // Pressed snow on the shared street and the two wheel tracks
      // turning into the bay. Fade it under the parked tyres.
      if(p.y<-.10&&p.z>12.5&&p.x>-.14){
        float breakup=wnoise(p.xz*36.3)*.51+wnoise(p.xz*16.)*.49;
        float offset=abs(p.x-5.475)+.042*sin(2.07*p.z)+.079*(breakup-.5);
        float lane=min(abs(offset-.788),abs(p.z-18.42+.026*sin(p.x*4.324)+breakup*.083));
        float packed=(1.-smoothstep(.067,.186,lane))*smoothstep(12.73,13.27,p.z);
        depth*=1.-(.31+.39*breakup)*packed*(1.-smoothstep(18.47,18.96,p.z));
        depth*=1.-.328*smoothstep(17.23,17.78,p.z)*(1.-smoothstep(20.3,21.393,p.z));
      }
      return mix(c,snow,min(.993,depth));
    }
    float damp=(.24+.76*open)*(.69+.26*variation);
    float gloss=pow(1.-clamp(dot(n,eye),0.,1.),4.);
    return c*(1.-damp*(.171+.126*max(0.,n.y)))+damp*daylight*gloss*vec3(.063,.078,.107);
  }
`;
