// A travelling field in metres. Nearby vertices share the low-frequency
// motion, with finer eddies at the tips. The rigid structure, rail and
// roller blinds never move. No UV scrolling or animation of a still image.
const branches = new Set(['bark', 'birch', 'leaves', 'needles', 'harvest', 'blossom']);
const rooted = new Set(['meadow', 'blades', 'hedge', 'bloom']);
export function windShader(shader, kind) {
  const tree = branches.has(kind),
    curtain = kind === 'curtain';
  if (!curtain && !tree && !rooted.has(kind)) return;
  const motion = curtain
    ? `
    // The top 7 cm stays fixed at the hooks. Only a light draught
    // reaches the room. Movement is mostly along the hanging cloth.
    float fall=1.-smoothstep(.0,2.52,wp.y);
    float wave=.7*sin(1.37*t-.886*wp.y+place)+.3*sin(2.27*t-1.42*wp.y+across*.47);
    float billow=.013*fall*(.73+.61*wave+.33*gust);
    vec2 shift=vec2(.016*fall*wave,billow);
    if(wp.x>7.72&&wp.z>3.7&&wp.z<8.19)shift=vec2(-billow,shift.x);
    else if(wp.z>8.85)shift.y=-billow;
    change=vec3(shift.x,.003*fall*wave*wave,shift.y);
  `
    : tree
      ? `
    float height=max(0.,wp.y+.2);
    float flex=smoothstep(.18,5.9,height)*(.49+.51*smoothstep(0.,2.8,height));
    float lean=.074*flex*(gust+.37*sin(2.02*t-.36*height+place));
    float side=.019*flex*sin(1.87*t-.46*height-.237*across);
    change=vec3(lean+.5*side,-.053*abs(lean),.41*lean-side);
    ${
      kind === 'leaves' || kind === 'needles'
        ? `
      float flutter=.009*smoothstep(.1,2.1,height)*sin(4.23*t+wp.y*3.1+across*1.94);
      change+=vec3(flutter,.62*flutter,-flutter*.29);`
        : ''
    }
  `
      : kind === 'hedge' || kind === 'bloom'
        ? `
    float top=smoothstep(-.18,1.05,wp.y);
    float shift=top*(.008*gust+.0043*sin(4.05*t-.917*wp.y+across*2.39));
    change=vec3(shift,.191*shift,shift*.43);
  `
        : `
    // The zero-v pair of a blade and the foot of a tuft are rooted.
    float blade=uv.y*uv.y;
    float wave=gust+.32*sin(4.54*t-1.208*across-1.7*place);
    float bend=${kind === 'meadow' ? '.046' : '.009'}*blade*wave;
    change=vec3(bend,-.129*abs(bend),.407*bend);
  `;
  shader.vertexShader =
    'uniform vec2 breeze;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    if(breeze.y>.00001){
      vec3 wp=(modelMatrix*vec4(transformed,1.)).xyz;
      float t=breeze.x;
      float place=dot(wp.xz,vec2(.612,.271));
      float across=dot(wp.xz,vec2(-.411,.907));
      float gust=.61*sin(1.62*t-place)+.29*sin(2.783*t-1.66*place+.651*across)+.16*sin(.729*t-.52*place);
      vec3 change;
      ${motion}
      // Batches retain their parent space. Transform a world-space
      // displacement back into local axes, including non-unit scales.
      mat3 basis=mat3(modelMatrix);
      transformed+=inverse(basis)*change*breeze.y;
    }
  `,
    );
}
