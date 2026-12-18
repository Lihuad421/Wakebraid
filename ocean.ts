import * as T from 'three'
import { rng } from './courses.ts'
import type { Climate } from './courses.ts'
import { texture } from './forge.ts'

export const palettes = {
  bay: {
    sky: '#004eb8',
    fog: '#afdfff',
    cloud: '#fffafa',
    deep: '#012e62',
    reef: '#008ab3',
    sun: '#fff1c4',
    rock: '#495d66',
    cap: '#9db564',
    city: '#ebf7fc',
    sail: '#ff4832',
    shade: '#32607e',
    glow: '#d1ff45',
    night: false,
  },
  ember: {
    sky: '#705fae',
    fog: '#ffc392',
    cloud: '#ffe4b9',
    deep: '#1c305a',
    reef: '#905484',
    sun: '#ffda8c',
    rock: '#8e3934',
    cap: '#ff9d59',
    city: '#ffdeb4',
    sail: '#ff5c17',
    shade: '#573445',
    glow: '#7cffff',
    night: false,
  },
  aurora: {
    sky: '#040d36',
    fog: '#4379af',
    cloud: '#5a5498',
    deep: '#021234',
    reef: '#115887',
    sun: '#abadff',
    rock: '#2f416d',
    cap: '#bbecff',
    city: '#779acc',
    sail: '#fa388d',
    shade: '#151739',
    glow: '#24ffcf',
    night: true,
  },
  lagoon: {
    sky: '#0863be',
    fog: '#bdebe6',
    cloud: '#fffceb',
    deep: '#005663',
    reef: '#13cfaa',
    sun: '#ffedb3',
    rock: '#315d61',
    cap: '#6aad35',
    city: '#fdf3d6',
    sail: '#ffaa23',
    shade: '#315668',
    glow: '#edff65',
    night: false,
  },
}
export type Palette = (typeof palettes)[Climate]
const common = `
uniform vec3 zenith,horizon,sun,whiteCloud,solar;
uniform sampler2D grain;
uniform float clock,night;
varying vec3 world;
float n(vec2 p){return texture2D(grain,p/256.).r;}
float fb(vec2 p){
 float s=.5*n(p);
 p=mat2(1.66,1.13,-1.13,1.66)*p;
 s+=.255*n(p);
 p=mat2(1.75,-1.,1.,1.75)*p;
 s+=.143*n(p);
 s+=.08*n(p*2.);
 return s+.04*n(p*4.);
}
vec3 sky(vec3 d){
 float h=max(d.y,0.);
 vec3 c=mix(horizon,zenith,1.-exp(-4.6*h));
 float glint=max(dot(d,sun),0.);
 c+=solar*(pow(glint,6.)*.15+pow(glint,140.)*.45+pow(glint,1900.)*1.4);
 return c;
}`
const skyFS =
  common +
  `
void main(){
 vec3 d=normalize(world-cameraPosition);
 vec3 col=sky(d);
 vec2 p=d.xz/max(.045,d.y+.06);
 if(d.y>0.){
  vec2 uv=p*2.32+vec2(11.1+clock*.023,7.2);
  float c=fb(uv);
  float edge=smoothstep(.5,.67,c);
  vec3 cloud=mix(horizon*.69,whiteCloud*1.42,smoothstep(.45,.65,c+.075*fb(uv*1.6+sun.xz)));
  col=mix(col,cloud,edge*smoothstep(0.,.23,d.y)*(.97-night*.44));
  if(night>.5){
   float belt=.5+.5*sin(uv.x*.68+uv.y*.41+2.6*fb(uv*.7+clock*.04));
   col+=mix(vec3(.13,.1,.55),vec3(.02,.92,.6),belt)*pow(belt,4.)*smoothstep(.04,.37,d.y)*(.5+.5*n(vec2(uv.x*8.,uv.y*2.)));
   col+=vec3(1.)*step(.995,n(floor(uv*32.)+.5))*smoothstep(.15,.35,d.y);
  }
 }
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`
const waterFS =
  common +
  `
uniform vec3 abyss,reef;
uniform sampler2D reflection;
uniform float useMirror;
uniform mat4 mirrorVP;
uniform float detail;
vec2 curl(vec2 uv){
 vec2 u=uv*vec2(.18,.31);
 vec2 w=texture2D(grain,u/256.+clock*vec2(.001,.0005)).rg-.5;
 w+=.48*(texture2D(grain,u.yx/109.-clock*vec2(.002,.001)).rg-.5);
 w+=.34*(texture2D(grain,(uv.xy*.92+clock*vec2(.1,-.75))/256.).rg-.5);
 w+=.18*(texture2D(grain,(uv.yx*2.+clock*vec2(-1.,.6))/256.).rg-.5);
 return w;
}
void main(){
 vec3 view=normalize(cameraPosition-world);
 float dist=distance(cameraPosition,world);
 vec2 uv=world.xz;
 vec2 w=curl(uv);
 float closeness=1.-smoothstep(20.,330.,dist);
 vec3 norm=normalize(vec3(w.x*.24*closeness,1.,w.y*.24*closeness));
 float f=clamp(1.-dot(norm,view),0.,1.);
 float fr=.07+.82*pow(f,3.);
 vec3 ray=reflect(-view,norm);
 vec3 spec=sky(ray);
 if(useMirror>.5){
  vec4 proj=mirrorVP*vec4(world,1.);
  vec2 tc=proj.xy/proj.w*.5+.5;
  tc+=w*vec2(.024,.055)*closeness;
  vec3 object=texture2D(reflection,clamp(tc,.002,.998)).rgb;
  spec=mix(spec,object,smoothstep(0.,.04,min(min(tc.x,tc.y),min(1.-tc.x,1.-tc.y))));
 }
 float band=fb(uv*.061+clock*.06);
 vec3 col=mix(abyss,reef,clamp(band*1.4-.16+.35*norm.x,.05,1.));
 col*=.79+.35*band+norm.z*.6;
 if(detail>.5){
  float ripple=fb(vec2(dot(uv,vec2(.6,.4)),dot(uv,vec2(-.65,1.4)))+clock*.23);
  col+=reef*smoothstep(.67,.81,ripple)*.53*closeness;
 }
 col=mix(col,spec,fr);
 float gleam=max(dot(ray,sun),0.);
 col+=solar*(pow(gleam,500.)*1.56+pow(gleam,56.)*.16+pow(gleam,2050.)*3.);
 col+=vec3(.74,1.,1.)*smoothstep(.53,.78,w.x)*pow(f,1.5)*closeness*.35;
 col=mix(col,horizon,1.-exp(-pow(dist*.00175,2.)));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`
const vertex = `varying vec3 world;
void main(){
 vec4 q=modelMatrix*vec4(position,1.);
 world=q.xyz;
 gl_Position=projectionMatrix*viewMatrix*q;
}`

export function lightRig(s: T.Scene, key: Climate, studio = false) {
  const p = palettes[key],
    night = p.night
  const sky = new T.HemisphereLight(
    studio ? '#f8fbff' : p.cloud,
    studio ? '#b1c1d2' : night ? '#808fff' : '#85b3ca',
    studio ? 1.65 : night ? 1.35 : 1.57,
  )
  const dir = new T.DirectionalLight(studio ? '#fff3db' : p.sun, studio ? 2.24 : night ? 1.88 : 2.26)
  dir.position.set(-110, 164, -86)
  const rim = new T.DirectionalLight(
    studio ? '#adf1ff' : night ? '#7bfff3' : '#fdf3e6',
    studio ? 1.7 : night ? 1.05 : 0.62,
  )
  rim.position.set(3, 1, 1)
  s.add(sky, dir, rim)
  // Narrow white softboxes in a panoramic texture light the cockpit and paint.
  const env = texture(512, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, studio ? '#496682' : p.sky)
    g.addColorStop(0.45, studio ? '#bcc9e1' : p.cloud)
    g.addColorStop(0.49, '#faffff')
    g.addColorStop(0.51, '#223644')
    g.addColorStop(0.84, p.deep)
    g.addColorStop(1, '#05111e')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 512, 256)
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = '#fff'
      ctx.fillRect(i * 91 + 8, 51, 22, 65)
      ctx.fillRect(i * 91 + 37, 46, 6, 70)
    }
  })
  env.mapping = T.EquirectangularReflectionMapping
  s.environment = env
  s.environmentIntensity = studio ? 0.81 : 0.61
  return env
}
export class Ocean {
  sky: T.Mesh
  water: T.Mesh
  env: T.Texture
  target = new T.WebGLRenderTarget(480, 270, { type: T.UnsignedByteType, depthBuffer: true })
  mirror = new T.PerspectiveCamera()
  uniforms: Record<string, T.IUniform>
  scene: T.Scene
  constructor(s: T.Scene, key: Climate) {
    this.scene = s
    const pal = palettes[key],
      r = rng(1244)
    const bytes = new Uint8Array(256 * 256 * 4)
    for (let i = 0; i < bytes.length; i++) bytes[i] = r() * 256
    const grain = new T.DataTexture(bytes, 256, 256, T.RGBAFormat)
    grain.generateMipmaps = true
    grain.wrapS = grain.wrapT = T.RepeatWrapping
    grain.minFilter = T.LinearMipmapLinearFilter
    grain.magFilter = T.LinearFilter
    grain.needsUpdate = true
    const u = (this.uniforms = {
      grain: { value: grain },
      zenith: { value: new T.Color(pal.sky) },
      horizon: { value: new T.Color(pal.fog) },
      whiteCloud: { value: new T.Color(pal.cloud) },
      abyss: { value: new T.Color(pal.deep) },
      reef: { value: new T.Color(pal.reef) },
      solar: { value: new T.Color(pal.sun) },
      sun: { value: new T.Vector3(-0.64, key === 'ember' ? 0.125 : 0.44, -0.83).normalize() },
      clock: { value: 0 },
      night: { value: pal.night ? 1 : 0 },
      mirrorVP: { value: new T.Matrix4() },
      useMirror: { value: 0 },
      detail: { value: 1 },
      reflection: { value: this.target.texture },
    })
    this.sky = new T.Mesh(
      new T.SphereGeometry(1550, 32, 16),
      new T.ShaderMaterial({
        uniforms: u,
        vertexShader: vertex,
        fragmentShader: skyFS,
        side: T.BackSide,
        depthWrite: false,
      }),
    )
    this.sky.renderOrder = -500
    this.water = new T.Mesh(
      new T.PlaneGeometry(5600, 5600),
      new T.ShaderMaterial({ uniforms: u, vertexShader: vertex, fragmentShader: waterFS }),
    )
    this.water.rotation.x = -Math.PI / 2
    s.add(this.sky, this.water)
    this.env = lightRig(s, key)
    s.fog = new T.FogExp2(pal.fog, pal.night ? 0.0028 : 0.00267)
    s.background = new T.Color(pal.fog)
  }
  draw(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, time: number, quality: number) {
    const u = this.uniforms
    this.sky.position.copy(camera.position)
    u.clock.value = time
    u.detail.value = quality >= 1 ? 1 : 0
    u.useMirror.value = quality >= 1 ? 1 : 0
    if (quality >= 1) {
      const w = quality === 2 ? 768 : 432
      this.target.setSize(w, Math.max(128, Math.round(w / camera.aspect)))
      const mirror = this.mirror
      const dir = camera.getWorldDirection(new T.Vector3())
      mirror.copy(camera)
      mirror.position.y *= -1
      dir.y *= -1
      const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
      up.y *= -1
      mirror.up.copy(up)
      mirror.lookAt(dir.add(mirror.position))
      mirror.updateMatrixWorld()
      u.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
      this.water.visible = false
      renderer.setRenderTarget(this.target)
      renderer.render(this.scene, mirror)
      renderer.setRenderTarget(null)
      this.water.visible = true
    }
    renderer.render(this.scene, camera)
  }
  release() {
    this.target.dispose()
    this.env.dispose()
  }
}
