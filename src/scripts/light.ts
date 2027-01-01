import { Color, DataTexture, FrontSide, LinearFilter, RedFormat, RepeatWrapping, DoubleSide, InstancedBufferAttribute, ShaderMaterial, Vector3, type InstancedMesh, type Texture } from "three";

// One set of lights for everything that is drawn here: sky, moon or rising sun, street lamps and the car's own lamps.
// Lengths are in road units; one is about eight metres.
export const LAMPS = 10;
/** Even noise, made once. Reading it costs a fraction of working it out for every pixel. */
const dust = () => { let seed = 7; const t = new DataTexture(Uint8Array.from({ length: 65536 }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 256), 256, 256, RedFormat); t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; return t; };
export const U = {
  hemi: { value: new Color() }, under: { value: new Color() }, sunC: { value: new Color() }, sunD: { value: new Vector3(0, 1, 0) }, lampC: { value: new Color() }, lamps: { value: Array.from({ length: LAMPS }, () => new Vector3(0, -99, 0)) },
  row: { value: new Vector3(0, 1, 0) }, car: { value: new Vector3() }, ahead: { value: new Vector3(0, 0, -1) }, metre: { value: 1 }, fogC: { value: new Color() }, glowC: { value: new Color() }, time: { value: 0 }, clear: { value: 0 }, dust: { value: dust() },
};
export const NOISE = `uniform sampler2D dust; float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return texture2D(dust, (i + f + .5)/256.).r; }`;
export const LIGHT = `uniform vec3 hemi, under, sunC, sunD, lampC, lamps[${LAMPS}], row, car, ahead, fogC, glowC; uniform float metre;
  /** The headlamps and the red glow behind, in metres from the car. */
  vec3 beams(vec3 p){ vec2 to = (p.xz - car.xz)*metre; float f = dot(to, ahead.xz), s = dot(to, vec2(-ahead.z, ahead.x)), away = max(f - 1.7, 0.), h = max(p.y - car.y, 0.)*metre;
    vec3 c = vec3(1.,.83,.6)*smoothstep(0., 2.4, away)*exp(-away*.055)*smoothstep(1.3 + away*.42, .1, abs(s))*exp(-h*.5/(1. + away*.12))*3.4; float b = max(-f - 1.9, 0.); return c + vec3(1.,.05,.025)*step(1.5, -f)*exp(-b*.75 - s*s*.5 - h)*.9; }
  /** The lamps stand at even distances along the road: the first of the few that reach this place. */
  int nearest(vec3 p){ return int(floor((row.x - p.z)/row.y + .5)) - 1; }
  vec3 street(vec3 p, vec3 n, float soft){ vec3 c = vec3(0.); int near = nearest(p), to = min(near + 3, ${LAMPS}); for (int i = max(near, 0); i < to; i++) { vec3 l = lamps[i] - p; float q = dot(l, l); if (q > 30.) continue; float k = 1. - q/30.; c += lampC*(max(0., dot(n, l)/sqrt(q)) + soft*.5)*k*k/(.35 + q); } return c; }
  vec3 shine(vec3 p, vec3 n, float soft){ vec3 c = mix(under, hemi, n.y*.5 + .5) + sunC*max(0., (dot(n, sunD) + soft)/(1. + soft));
    return c + street(p, n, soft) + beams(p)*(.55 + .45*soft); }
  vec3 haze(vec3 c, vec3 p){ vec3 v = p - cameraPosition; float d = length(v), k = smoothstep(6., 88., d)*.97; return mix(c, mix(fogC, glowC, pow(max(0., dot(v/d, sunD)), 9.)*.75), k); }`;
/** What comes between the camera and the car dissolves. */
const NEAR = `uniform float clear; void part(vec3 p){ if (clear > 0.) { float k = (distance(p, cameraPosition) - clear*.72)/max(clear*.2, 1e-4); if (k < 1. && k < fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; } }`;

interface Kind { map?: Texture; cut?: boolean; sway?: number; soft?: number; fade?: number; tint?: Color; metal?: boolean }
/** Leaves, bark, stone and steel. \`color\` on the corners holds how much of the sky they see. */
export const matter = ({ map, cut, sway = 0, soft = 0, fade = 0, tint = new Color(1, 1, 1), metal }: Kind) => new ShaderMaterial({
  uniforms: { ...U, map: { value: map }, tint: { value: tint }, bake: { value: 0 } }, vertexColors: true, side: cut ? DoubleSide : FrontSide, alphaToCoverage: !!cut,
  vertexShader: `uniform float time, clear; varying vec2 u; varying vec3 c, w, n, lit; ${LIGHT} void main(){ u = uv; c = color; mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = m*instanceMatrix;
      #ifdef USE_INSTANCING_COLOR
        c *= instanceColor;
      #endif
    #endif
    vec4 q = m*vec4(position, 1.); ${fade ? `q = m*vec4(position*vec3(1., smoothstep(${fade.toFixed(1)}, ${(fade * 0.7).toFixed(1)}, distance((m*vec4(0.,0.,0.,1.)).xz, cameraPosition.xz)), 1.), 1.);` : ""}
    ${fade ? "if (clear > 0. && distance(q.xyz, cameraPosition) < clear*.95) q.xyz = (m*vec4(0.,0.,0.,1.)).xyz;" : ""}
    ${sway ? `float k = ${sway.toFixed(4)}*position.y*(.4 + length(position.xz))*length(m[1].xyz); q.x += sin(time*1.3 + m[3].x*3. + m[3].z + position.y*4.)*k; q.z += cos(time*1.1 + m[3].z*2. + position.x*6.)*k;` : ""}
    w = q.xyz; n = normalize(mat3(m)*normal); lit = shine(w, n, ${soft.toFixed(2)}); gl_Position = projectionMatrix*viewMatrix*q; }`,
  fragmentShader: `uniform sampler2D map; uniform vec3 tint; uniform float bake; varying vec2 u; varying vec3 c, w, n, lit; ${LIGHT} ${NEAR} ${NOISE}
    void main(){ part(w); vec3 k = c*tint; float a = 1.;
      ${map ? "vec4 t = texture2D(map, u); k *= t.rgb*t.rgb*1.15 + t.rgb*.06; a = t.a;" : "k *= .75 + .5*noise(w.xy*40. + w.z*31.);"}
      ${cut ? "a = clamp((a*(1. + .25*max(0., log2(max(length(dFdx(u)), length(dFdy(u)))*512.))) - .42)/max(fwidth(a), .08) + .5, 0., 1.); if (a < .06) discard;" : ""}
      vec3 m = normalize(n); if (bake > 1.5) { gl_FragColor = vec4(m*.5 + .5, a); return; } if (bake > .5) { gl_FragColor = vec4(sqrt(k), a); return; }
      vec3 o = k*lit; ${metal ? "vec3 r = reflect(normalize(w - cameraPosition), m); o += fogC*smoothstep(-.3, .6, r.y)*.28 + sunC*pow(max(0., dot(r, sunD)), 24.)*.6;" : ""}
      gl_FragColor = vec4(haze(o, w), a); }`,
});
/** A whole tree on one upright card that turns to the camera: its colours and the way its leaves face. */
export const flat = (map: Texture, face: Texture, wide: number, high: number) => new ShaderMaterial({
  uniforms: { ...U, map: { value: map }, face: { value: face } }, alphaToCoverage: true, side: DoubleSide,
  vertexShader: `varying vec2 u; varying vec3 w, tone, right, front, lit; ${LIGHT} void main(){ u = uv; vec3 o = (modelMatrix*vec4(instanceMatrix[3].xyz, 1.)).xyz; float size = length(instanceMatrix[0].xyz), tall = length(instanceMatrix[1].xyz); front = normalize(vec3(cameraPosition.x - o.x, 0., cameraPosition.z - o.z)); right = vec3(front.z, 0., -front.x);
    tone = vec3(1.);
    #ifdef USE_INSTANCING_COLOR
      tone = instanceColor;
    #endif
    float turn = fract(o.x*7.31 + instanceMatrix[3].z*3.7) > .5 ? 1. : -1.; w = o + right*position.x*${wide.toFixed(3)}*size*turn + vec3(0., (position.y + .5)*${high.toFixed(3)}*tall, 0.); right *= turn; lit = street(w, normalize(front + vec3(0., .6, 0.)), .6) + beams(w); gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); }`,
  fragmentShader: `uniform sampler2D map, face; varying vec2 u; varying vec3 w, tone, right, front, lit; ${LIGHT} ${NEAR}
    void main(){ part(w); vec4 t = texture2D(map, u); float a = clamp((t.a - .38)/max(fwidth(t.a), .12) + .5, 0., 1.); if (a < .06) discard; vec3 f = texture2D(face, u).xyz*2. - 1., n = normalize(right*f.x + vec3(0., f.y, 0.) + front*f.z); vec3 k = t.rgb/max(t.a, .3);
      gl_FragColor = vec4(haze(k*k*tone*(mix(under, hemi, n.y*.5 + .5) + sunC*max(0., (dot(n, sunD) + .35)/1.35) + lit), w), a); }`,
});
/** Small lamps and reflectors. They shine by themselves. */
export const shiny = (color: Color) => new ShaderMaterial({ uniforms: { ...U, color: { value: color } }, vertexShader: "varying vec3 w; void main(){ vec4 q = modelMatrix*instanceMatrix*vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix*viewMatrix*q; }", fragmentShader: `uniform vec3 color; varying vec3 w; ${LIGHT} ${NEAR} void main(){ part(w); gl_FragColor = vec4(haze(color, w), 1.); }` });
export const paint = (m: InstancedMesh, most: number) => { m.instanceColor = new InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3); };
