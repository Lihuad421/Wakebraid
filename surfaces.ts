import * as T from 'three'
import { rng } from './courses.ts'
import type { Palette } from './ocean.ts'
import { texture } from './forge.ts'
/** Seamless multi-octave stone. Built once per venue. The red channel
 * follows strata, green holds salt and moss, blue roughens speculars. */
function strata() {
  const rand = rng(72532)
  const n = 512
  const tex = texture(
    n,
    n,
    (g) => {
      const noise = (size: number) => {
        const table = Float32Array.from({ length: size * size }, rand)
        return (u: number, v: number) => {
          const x = Math.floor(u),
            y = Math.floor(v)
          const key = (i: number, j: number) =>
            table[(((i % size) + size) % size) + size * (((j % size) + size) % size)]
          const a = u - x,
            b = v - y
          return (
            (1 - a) * ((1 - b) * key(x, y) + b * key(x, y + 1)) +
            a * ((1 - b) * key(x + 1, y) + b * key(x + 1, y + 1))
          )
        }
      }
      const small = noise(128),
        large = noise(32),
        field = noise(8)
      const img = g.createImageData(n, n)
      for (let y = 0, i = 0; y < n; y++)
        for (let x = 0; x < n; x++, i += 4) {
          const u = x / n,
            v = y / n
          const base = field(u * 8, v * 8)
          const s = large(u * 32, v * 32),
            dust = small(u * 128, v * 128)
          const plane = v * 16 + base * 0.9 + s * 0.21 + dust * 0.041
          const crack = Math.abs(plane - Math.round(plane))
          const side = Math.abs(((u * 9 + 0.4 * base + v * 2) % 1) - 0.5)
          img.data[i] = Math.min(
            255,
            66 +
              base * 81 +
              (plane % 1) * 33 +
              Math.floor(s * 5) * 13 +
              dust * 24 -
              (crack < 0.05 ? 57 : 0) -
              (side < 0.041 ? 79 : 0),
          )
          img.data[i + 1] = Math.min(255, (base * 0.43 + s * 0.31 + dust * 0.22 + rand() * 0.04) * 255)
          img.data[i + 2] = rand() * 255
          img.data[i + 3] = 255
        }
      g.putImageData(img, 0, 0)
    },
    true,
  )
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}
function facade(p: Palette) {
  const rand = rng(442)
  const map = texture(512, 512, (g) => {
    g.fillStyle = p.night ? '#141e40' : '#255274'
    g.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 16; y++) {
      const o = y * 32
      for (let x = 0; x < 16; x++) {
        const i = x * 32
        const lit = rand()
        const day = ['#5084a1', '#639bb6', '#5a8bab', '#5882a2', '#356785', '#6195a8', '#6590a9']
        const night = ['#293667', '#142750', '#30518e', '#294177', '#588cb7', '#e9b45f', '#5ff8ec']
        g.fillStyle = (p.night ? night : day)[Math.floor((p.night ? lit * lit : lit) * 7)]
        g.fillRect(i + 1, o + 2, 30, 24)
        g.fillStyle = 'rgba(3,19,50,.38)'
        g.fillRect(i, o, 31, 4)
        g.fillStyle = 'rgba(221,249,255,.22)'
        if (lit > 0.4) g.fillRect(i + 7, o + 4, 12, 1)
        g.fillRect(i + 1, o, 1, 23)
        if (lit > 0.6) g.fillRect(i + 1, o + 8, 8, 18)
      }
      g.fillStyle = p.night ? '#334371' : '#aed6ec'
      g.fillRect(0, o + 29, 512, 3)
      g.fillStyle = p.night ? '#0b1938' : '#103653'
      g.fillRect(0, o + 27, 512, 2)
    }
    for (let x = 0; x < 4; x++) {
      g.fillStyle = p.night ? '#153265' : '#7cacbc'
      g.fillRect(x * 128, 0, 4, 512)
      g.fillStyle = p.night ? '#203355' : '#253654'
      g.fillRect(x * 128 + 4, 0, 3, 512)
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}
export function architecture(p: Palette) {
  const stone = strata(),
    window = facade(p)
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  // Explicit references keep disposal independent of the internal shader cache.
  Object.assign(mat, { stone, window })
  mat.onBeforeCompile = (program) => {
    Object.assign(program.uniforms, {
      cliffAtlas: { value: stone },
      paneAtlas: { value: window },
      capColor: { value: new T.Color(p.cap) },
      dusk: { value: p.night ? 1 : 0 },
    })
    program.vertexShader =
      `
   attribute float surface;
   varying vec3 vHere;
   varying vec3 vFace;
   varying float kind;
   ` +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vHere=position;vFace=normal;kind=surface;
  `,
      )
    program.fragmentShader =
      `
   uniform sampler2D cliffAtlas,paneAtlas;
   uniform float dusk;
   uniform vec3 capColor;
   varying vec3 vHere;
   varying vec3 vFace;
   varying float kind;
   ` +
      program.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    float altitude=max(0.,vHere.y);
    float wet=smoothstep(.2,3.2,altitude);
    vec3 emission=vec3(0.);
    vec3 vn=abs(vFace);
    float longitude=vn.x>vn.z?vHere.z:vHere.x;
    vec2 st=vec2(longitude,vHere.y);
    if(kind>.5&&kind<1.5){
     vec2 uv=vn.y>.72?vHere.xz:st;
     vec3 grain=texture2D(cliffAtlas,uv*.043).rgb;
     vec3 patches=texture2D(cliffAtlas,uv*.013+.138).rgb;
     vec3 veins=texture2D(cliffAtlas,uv*vec2(.073,.19)).rgb;
     vec3 rock=diffuseColor.rgb*(.31+.78*grain.r+.42*patches.r+.18*veins.r);
     float moss=smoothstep(.55,.73,patches.g+.15*grain.g+.13*vn.y-.06);
     diffuseColor.rgb=mix(rock,capColor*(.28+.67*veins.g+.37*grain.g),moss*.62);
     diffuseColor.rgb*=mix(.41,1.,wet);
     diffuseColor.rgb+=vec3(.11,.22,.23)*(1.-smoothstep(.08,.44,altitude));
    }else if(kind>1.5&&kind<2.5&&vn.y<.65){
     vec3 windows=texture2D(paneAtlas,st*vec2(.035,.031)).rgb;
     vec3 eye=normalize(cameraPosition-vHere);
     float reflection=pow(1.-abs(dot(eye,vFace)),2.);
     diffuseColor.rgb=windows*(.72+diffuseColor.rgb*.44)+reflection*vec3(.11,.22,.3);
     emission=windows*(.21+dusk*1.57)+reflection*.13;
    }else if(kind>2.5){
     vec2 uv=(vn.y>.72?vHere.xz:st)*vec2(.23,.47);
     vec2 gap=abs(fract(uv)-.5);
     float panel=max(gap.x,gap.y);
     vec3 grain=texture2D(cliffAtlas,uv*.12).rgb;
     diffuseColor.rgb*=.83+grain.g*.32-.32*smoothstep(.484,.499,panel);
     diffuseColor.rgb*=mix(.68,1.,wet);
    }
    diffuseColor.rgb*=.8+.2*smoothstep(.2,11.,altitude);
  `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    outgoingLight+=emission;
    #include <opaque_fragment>
  `,
        )
  }
  mat.customProgramCacheKey = () => 'wakeHarbour'
  return mat
}
