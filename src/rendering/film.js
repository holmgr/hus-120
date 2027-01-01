import * as T from 'three';
// All modes retain the exact framing and resolution. More integration
// time is optional, independent of the interactive photo-view setting.
export function photoPlan(
  width,
  height,
  mobile,
  maxTextureSize,
  ultra = false,
  trace = false,
  studio = false,
) {
  if (studio) {
    const limit = Math.min(mobile ? 2400 : 3840, maxTextureSize);
    const scale = Math.min(
      limit / Math.max(width, height),
      Math.sqrt((mobile ? 3200000 : 8294400) / (width * height)),
    );
    return {
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
      passes: mobile ? 112 : 224,
      ultra: true,
      trace,
      studio: true,
    };
  }
  const maxSide = Math.min(mobile ? 1920 : 2880, maxTextureSize);
  const scale = Math.min(
    maxSide / Math.max(width, height),
    Math.sqrt((mobile ? 2080000 : 4850000) / (width * height)),
  );
  const passes = (mobile ? 40 : 80) * (trace || ultra ? 2 : 1);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    passes,
    ultra: trace || ultra,
    trace,
  };
}
const quadVS = 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}';
export function pass(fragmentShader, uniforms, transparent = false) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const surface = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: quadVS,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      transparent,
    }),
  );
  scene.add(surface);
  return (renderer) => renderer.render(scene, camera);
}
const develop = `
  varying vec2 v;
  uniform float exposure;
  uniform vec3 development;
  vec3 film(vec3 light){
    // A very gentle neutral balance for the warm plaster. Apply
    // contrast to luminance before the shoulder so dark woods hold hue.
    vec3 balance=vec3(exp2(.262*development.y),1.,exp2(-.342*development.y));
    vec3 c=max(light*exposure*exp2(development.x)*balance*vec3(.996,1.009,1.04),vec3(0.));
    float grey=dot(c,vec3(.2126,.7152,.0722));
    c*=.936+.164*smoothstep(.03,.46,grey);
    float l=dot(c,vec3(.2126,.7152,.0722));
    if(development.z>.5){
      // A restrained shoulder gives polished wood and light plaster a
      // little latitude, with neutral shadows even under warm lighting.
      float ratio=(1.017+.043*smoothstep(.096,.30,l))/(1.+.118*l);
      c*=ratio;
      c=mix(c,vec3(l),.033*smoothstep(.8,2.1,l));
    }
    float peak=max(max(c.r,c.g),c.b);
    if(peak>.535){
      float top=.535+.465*(1.-exp(-2.151*(peak-.535)));
      c*=top/peak;
      c=mix(c,vec3(top),clamp(.178*(l-.52),0.,.36));
    }
    // A soft toe preserves detail in dark fabrics and shaded wood.
    c=1.024*c*c/(c+vec3(.0129))+.0027;
    c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.046);
    vec2 q=v-.5;
    c*=1.-.139*dot(q,q);
    return clamp(c,0.,1.);
  }
`;
const compose =
  develop +
  `
  uniform sampler2D beauty,shade,depth,bloom,emptyStreet;
  uniform vec2 px;
  uniform vec2 cam;
  uniform float aoPower,useAO,weight,fadeCar;
  void main(){
    vec3 c=texture2D(beauty,v).rgb;
    if(useAO>.5){
      float z=cam.x*cam.y/(cam.y-texture2D(depth,v).r*(cam.y-cam.x));
      vec3 val=vec3(0.);float wt=0.;
      for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
        vec2 st=vec2(float(x),float(y));vec4 s=texture2D(shade,v+px*st);
        float delta=abs(z-s.a)/max(.028,z*.012);
        float w=exp(-delta-.225*dot(st,st));
        val+=s.rgb*w;wt+=w;
      }
      vec3 ao=wt<.005?vec3(1.):val/wt;
      c*=pow(clamp(ao,vec3(.19),vec3(1.236)),vec3(.958,1.,1.04)*aoPower);
    }
    c+=texture2D(bloom,v).rgb*.137;
    if(weight>0.){gl_FragColor=vec4(min(c,vec3(15.)),weight);return;}
    vec3 developed=film(c);
    if(fadeCar>0.)developed=mix(developed,texture2D(emptyStreet,v).rgb,fadeCar);
    gl_FragColor=vec4(developed,1.);
    #include <colorspace_fragment>
  }`;
const bright = `
  varying vec2 v;
  uniform sampler2D beauty;
  uniform vec2 px;
  void main(){
    vec3 c=vec3(0.);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec3 a=texture2D(beauty,v+vec2(float(x),float(y))*1.47*px).rgb;
      float lum=max(max(a.x,a.y),a.z);
      c+=min(a,vec3(7.5))*smoothstep(.76,1.98,lum);
    }
    gl_FragColor=vec4(c/9.,1.);
  }`;
const soften = `
  varying vec2 v;
  uniform sampler2D src;
  uniform vec2 stepSize;
  void main(){
    vec3 t=texture2D(src,v).rgb*.227027;
    t+=.316216*(texture2D(src,v+stepSize*1.384615).rgb+texture2D(src,v-stepSize*1.384615).rgb);
    t+=.070270*(texture2D(src,v+stepSize*3.230769).rgb+texture2D(src,v-stepSize*3.230769).rgb);
    gl_FragColor=vec4(t,1.);
  }`;
const printFS =
  develop +
  `
  uniform sampler2D negative,rest,moving;
  uniform bool breezeOn;
  uniform vec2 px;
  void main(){
    vec3 c=texture2D(negative,v).rgb;
    if(breezeOn){
      // A matched pair of unjittered renders shares all lighting. Only
      // changed pixels are applied to the accumulated linear photograph.
      vec3 base=texture2D(rest,v).rgb;
      vec3 air=texture2D(moving,v).rgb;
      vec3 delta=air-base;
      float amount=max(max(abs(delta.r),abs(delta.g)),abs(delta.b));
      vec3 transfer=clamp((c+.013)/(base+.013),vec3(.69),vec3(1.093));
      c=mix(c+delta*transfer,air*transfer,smoothstep(.087,.344,amount));
    }
    if(development.z>.5){
      vec3 a=texture2D(negative,v+vec2(px.x,0.)).rgb;
      vec3 b=texture2D(negative,v-vec2(px.x,0.)).rgb;
      vec3 d=texture2D(negative,v+vec2(0.,px.y)).rgb;
      vec3 e=texture2D(negative,v-vec2(0.,px.y)).rgb;
      vec3 diff=c-(a+b+d+e)*.25;
      c+=clamp(diff*.225,-.033*(.09+c),.049*(.09+c));
    }
    gl_FragColor=vec4(film(c),1.);
    #include <colorspace_fragment>
  }`;
// Average actual linear-light samples before the display transform. The
// previous image is blended by the GPU without a full-frame CPU readback.
export function makeFilm(renderer, half, uniforms, pixelSize) {
  const buffer = () =>
    new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type: half ? T.HalfFloatType : T.UnsignedByteType });
  const a = buffer(),
    b = buffer(),
    plate = buffer(),
    backdrop = buffer();
  const emptyStreet = { value: null },
    fadeCar = { value: 0 };
  const weight = { value: 0 },
    x = { value: new T.Vector2() },
    y = { value: new T.Vector2() };
  const lift = pass(bright, { beauty: uniforms.beauty, px: pixelSize });
  const across = pass(soften, { src: { value: a.texture }, stepSize: x });
  const down = pass(soften, { src: { value: b.texture }, stepSize: y });
  const output = pass(
    compose,
    { ...uniforms, weight, emptyStreet, fadeCar, bloom: { value: a.texture } },
    true,
  );
  const breezeOn = { value: false };
  const remember = pass(
    'varying vec2 v;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,v);}',
    { image: uniforms.beauty },
  );
  const print = pass(printFS, {
    breezeOn,
    moving: uniforms.beauty,
    rest: { value: backdrop.texture },
    negative: { value: plate.texture },
    exposure: uniforms.exposure,
    development: uniforms.development,
    px: pixelSize,
  });
  function resize(w, h) {
    const W = Math.ceil(w / 4),
      H = Math.ceil(h / 4);
    a.setSize(W, H);
    b.setSize(W, H);
    plate.setSize(w, h);
    backdrop.setSize(w, h);
    const spread = Math.max(1, Math.min(W, H) / 126);
    x.value.set(spread / W, 0);
    y.value.set(0, spread / H);
  }
  function finish(sample, fade = 0, clean = false, offscreen = null) {
    renderer.setRenderTarget(a);
    lift(renderer);
    renderer.setRenderTarget(b);
    across(renderer);
    renderer.setRenderTarget(a);
    down(renderer);
    weight.value = sample >= 0 ? 1 / (sample + 1) : 0;
    fadeCar.value = clean ? 0 : fade;
    emptyStreet.value = fadeCar.value > 0 ? backdrop.texture : null;
    if (sample < 0) {
      renderer.setRenderTarget(clean ? backdrop : offscreen);
      output(renderer);
      return;
    }
    const auto = renderer.autoClear;
    try {
      renderer.setRenderTarget(plate);
      renderer.autoClear = sample === 0;
      output(renderer);
    } finally {
      renderer.autoClear = auto;
      renderer.setRenderTarget(offscreen);
    }
    print(renderer);
  }
  function freeze() {
    // The empty driveway and wind are mutually exclusive. Reuse its
    // framebuffer instead of holding a second full-size image on mobile.
    renderer.setRenderTarget(backdrop);
    remember(renderer);
  }
  function present(motion = false) {
    renderer.setRenderTarget(null);
    breezeOn.value = motion;
    try {
      print(renderer);
    } finally {
      breezeOn.value = false;
    }
  }
  return { resize, finish, freeze, present };
}
export function radical(i, base) {
  let n = i + 1,
    r = 0,
    d = base;
  while (n) {
    r += (n % base) / d;
    n = Math.floor(n / base);
    d *= base;
  }
  return r - 0.5;
}
