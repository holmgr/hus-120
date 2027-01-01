import { W } from './site.js';
import { swatchKey } from '../planner/design.js';

// One rail layout for the sewn cloth, the window lights and the sun.
// Order follows the six apertures, including the clear terrace door.
export const rails = [
  [3.085, 0.002, 0, 1.153, 'drape', 2.608, 0.114],
  [5.5, 0, 0, 1.625, 'ktextile', 2.62, 0.085],
  null,
  [W - 0.003, 6.053, -90, 1.63, 'sheer', 2.606, 0.072],
  [7.024, 10.9, 180, 1.56, 'guestCurtain', 2.611, 0.086],
  [1.128, 10.9, 180, 1.336, 'officeCurtain', 2.604, 0.065],
];
export const panelWidth = (width) => Math.min(width * 0.26, 0.48);
export const singlePanel = (index, cfg) => index === 0 && cfg.bedWall !== 0;
// Estimated linear transmittance in the folded part of each fabric.
const weave = {
  snow: [0.395, 0.369, 0.322],
  linen: [0.217, 0.165, 0.118],
  moss: [0.042, 0.083, 0.061],
  clear: [1, 1, 1],
};
export function fabricAt(i, cfg) {
  return rails[i] ? swatchKey(cfg, rails[i][4]) : 'clear';
}
export function transmissionAt(i, cfg) {
  return [...weave[fabricAt(i, cfg)], singlePanel(i, cfg) ? 1 : 0];
}

export const clothCode = `
  uniform vec4 textiles[6];
  // Along the rail, depth inside the reveal, stack centre and breadth.
  const vec4 tracks[6]=vec4[6](
    ${rails
      .map((q, i) => {
        if (!q) return 'vec4(0.)';
        const [x, z, , w, , , off] = q,
          b = panelWidth(w);
        return (
          'vec4(' +
          [i === 3 ? z : x, (i === 3 ? x : z) + (i < 2 ? 1 : -1) * (off + 0.037), w * 0.5 + b * 0.16, b]
            .map((n) => n.toFixed(5))
            .join(',') +
          ')'
        );
      })
      .join(',\n    ')}
  );
  float fold(int i,vec3 p,vec3 ray,float penumbra){
    if(i==2||textiles[i].r>.99)return 0.;
    vec4 track=tracks[i];
    float slope=i==3?ray.x:ray.z;
    if(abs(slope)<.0001)return 0.;
    float t=(track.y-(i==3?p.x:p.z))/slope;
    if(t<.001)return 0.;
    vec3 at=p+t*ray;
    float x=(i==3?at.z:at.x)-track.x;
    if(at.y>2.62||at.y<.018||abs(x)>1.4||(x<0.&&textiles[i].w>.5))return 0.;
    float u=abs(x)-track.z;
    float w=track.w*(.623-.047*at.y);
    // Fold depth seen obliquely makes a broader, softer penumbra. The
    // flared hem slightly closes the gap at the base of each panel.
    float tangent=abs((i==3?ray.z:ray.x)/slope);
    float edge=.018+penumbra+min(.103,.058*tangent);
    float pleat=cos(88.*u+1.63*at.y+.44*sin(9.*at.y));
    return (1.-smoothstep(w-edge,w+edge,abs(u)+.008*pleat))*(.921+.079*pleat);
  }
  vec3 sunScreen(vec3 p){
    if(interior<.5||cutaway>.5||p.y<-.01||p.y>2.704||p.x<0.||p.z<0.||p.x>8.31||p.z>10.94)return vec3(1.);
    vec3 filterRGB=vec3(1.);
    int i=sunRay.z<0.?(p.x<4.52?0:1):(p.x<4.52?5:4);
    if((sunRay.z<0.&&p.z<5.68)||(sunRay.z>0.&&p.z>6.36))
      filterRGB=mix(filterRGB,textiles[i].rgb,fold(i,p,sunRay,.008));
    if(sunRay.x>.001&&p.x>4.44)
      filterRGB*=mix(vec3(1.),textiles[3].rgb,fold(3,p,sunRay,.008));
    return filterRGB;
  }
`;
