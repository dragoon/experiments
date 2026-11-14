import { hashSeed, PRESETS } from './settings.js';

const vertexSource = `#version 300 es
in vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`;
const fragmentSource = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform vec2 u_resolution;
uniform vec2 u_seed;
uniform float u_time;
uniform float u_intensity;
uniform float u_palette;
uniform int u_layers;
uniform bool u_reflection;

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1)),f.x),f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, gain = .5;
  for(int i=0;i<4;i++){sum+=gain*noise(p);p=p*2.03+vec2(11.7,4.3);gain*=.5;}
  return sum;
}
float mountain(float x, float layer) {
  float offset = u_seed.x * .1 + layer * 35.7;
  return .205 + layer * .023 + .09 * noise(vec2(x * 3.3 + offset, 3.1))
    + .052 * noise(vec2(x * 9.0 + offset, 5.6)) + .018 * noise(vec2(x * 25.0 + offset, 9.8))
    + .008 * noise(vec2(x * 65.0 + offset, 11.0));
}
vec3 stars(vec2 p) {
  vec3 light = vec3(0);
  for(int i=0;i<2;i++) {
    float grid = i==0 ? 125.0 : 62.0;
    vec2 cell = floor(p*grid), local = fract(p*grid)-.5;
    vec2 key = cell+u_seed+float(i)*127.0;
    float chance = hash21(key);
    vec2 offset=vec2(hash21(key+13.0),hash21(key+47.0))-.5;
    float dist=length(local-offset*.65);
    float radius=i==0 ? .038 : .045;
    float star=exp(-dist*dist/(radius*radius)) * step(.975,chance);
    // Slight halo on the rare bright stars; positions never change with time.
    star+=.06*exp(-dist*dist/.035)*step(.997,chance);
    light+=vec3(.69,.81,1.0)*star*(i==0?.65:1.05);
  }
  return light;
}
vec3 sky(vec2 p) {
  float horizon=exp(-max(0.0,p.y-.23)*3.0);
  vec3 col=mix(vec3(.009,.016,.040),vec3(.045,.095,.125),horizon*.6);
  float haze=fbm(vec2(p.x*2.2,p.y*3.0)+u_seed*.03);
  col+=vec3(.015,.022,.033)*haze;
  col+=stars(p)*smoothstep(.28,.6,p.y);
  float t=u_time*.065;
  vec3 aurora=vec3(0);
  for(int i=0;i<4;i++) {
    if(i>=u_layers) break;
    float fi=float(i);
    float key=u_seed.x*.019+fi*7.7;
    float x=p.x + .055*sin(p.y*3.0+fi+t*.35);
    float phase=x*(3.5+fi*.8)+key+t*(.16+fi*.035);
    // Nested waves fold the lower edge, while a slow domain warp keeps it flowing.
    float fold=sin(phase*2.1+1.8*sin(phase*.77+t*.18));
    float base=.39+fi*.092+.068*sin(phase*1.15)+(.055+fi*.008)*fold;
    base+=.025*(noise(vec2(x*4.0+key,t*.25))-0.5);
    float h=p.y-base;
    float reach=.18+.075*sin(phase*.8+key)*sin(phase*.8+key);
    // Slight convergence towards the zenith gives the rays perspective.
    float rayX=x+h*(.13*sin(phase*.45)+.05*cos(phase*2.0));
    float drift=t*.07;
    float fine=noise(vec2(rayX*270.0+key+drift,fi*5.1+u_seed.y));
    float medium=noise(vec2(rayX*95.0+key-drift,fi*7.3+u_seed.y));
    float threads=.24+.65*pow(fine,2.0)+.65*pow(medium,3.0);
    float broad=.3+.7*noise(vec2(rayX*9.0+key,t*.13+fi));
    float body=exp(-max(h,0.0)/reach*3.2)*smoothstep(-.009,.018,h);
    body*=1.0-smoothstep(reach*.65,reach*1.5,h);
    float hem=exp(-abs(h-.009)*100.0)*.26;
    float veil=exp(-abs(h-.045)*13.0)*.065;
    float edgeFade=smoothstep(-1.35,-.9,x)*(1.0-smoothstep(.95,1.4,x));
    float brightness=(body*threads+hem+veil)*broad*edgeFade;
    float purple=u_palette==1.0 ? smoothstep(-.015,.105,h)*.96 : smoothstep(.025,.23,h)*.48;
    vec3 green=mix(vec3(.16,.95,.47),vec3(.28,.9,.62),noise(vec2(key,2.0)));
    if(u_palette==2.0) green=vec3(.38,1.0,.44);
    vec3 tint=mix(green,vec3(.7,.25,1.0),purple);
    aurora+=tint*brightness*(i==0?.85:.64);
  }
  col+=aurora*u_intensity*1.5;
  // Three quiet mountain ridges with atmospheric separation.
  for(int i=2;i>=0;i--) {
    float fi=float(i), ridge=mountain(p.x,fi);
    vec3 terrain=i==2?vec3(.029,.052,.073):(i==1?vec3(.014,.027,.040):vec3(.006,.014,.025));
    float aa=1.5/u_resolution.y;
    col=mix(col,terrain,1.0-smoothstep(ridge-aa,ridge+aa,p.y));
  }
  return col;
}
void main() {
  vec2 uv=gl_FragCoord.xy/u_resolution;
  // Preserve the landscape's vertical proportions on narrow screens.
  float aspect=u_resolution.x/u_resolution.y;
  vec2 p=vec2((uv.x-.5)*aspect,uv.y);
  float waterline=.224;
  vec3 col;
  if(u_reflection && p.y<waterline) {
    float depth=(waterline-p.y)/waterline;
    float ripple=sin(p.y*490.0+u_time*.45+noise(vec2(p.x*15.0,p.y*90.0))*4.0);
    vec2 reflected=vec2(p.x+ripple*.003*depth,2.0*waterline-p.y);
    reflected.y+=sin(p.y*260.0+u_time*.25)*.0018*depth;
    col=sky(reflected)*mix(.55,.28,depth);
    col+=vec3(.008,.018,.025)*(1.0-depth);
    col*=.91+.09*sin(p.y*620.0+ripple);
  } else {col=sky(p);}
  float vignette=1.0-.24*pow(length((uv-.5)*vec2(1.0,.85)),1.4);
  col*=vignette;
  col=vec3(1)-exp(-col*1.45);
  col=pow(col,vec3(.88));
  col+=(hash21(gl_FragCoord.xy)-.5)/255.0;
  fragColor=vec4(col,1);
}
`;

export class AuroraRenderer {
  constructor(canvas, settings, { onError, onRestore } = {}) {
    this.canvas = canvas;
    this.settings = settings;
    this.onError = onError;
    this.onRestore = onRestore;
    this.time = 0;
    this.paused = false;
    this.lost = false;
    this.frame = null;
    this.lastTime = null;
    this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
    if (!this.gl) throw new Error('This browser could not create a WebGL2 context. Try enabling graphics acceleration or using a recent browser.');
    this.initialise();
    this.resizeObserver = new ResizeObserver(() => { this.resize(); this.render(); });
    this.resizeObserver.observe(canvas);
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault(); this.lost = true; this.stop();
      this.onError?.('The graphics context was interrupted. The sky will resume when graphics become available, or you can try again.');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      try { this.initialise(); this.lost = false; this.render(); this.onRestore?.(); this.start(); }
      catch (error) { this.lost = true; this.onError?.(error.message); }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stop(); else { this.lastTime = null; this.render(); this.start(); }
    });
    this.resize();
    this.render();
  }
  initialise() {
    const gl = this.gl;
    const compile = (type, source) => {
      const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader); gl.deleteShader(shader); throw new Error(`Unable to compile the aurora shader: ${message}`);
      }
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, vertexSource), fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram(); gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
    gl.deleteShader(vertex); gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Unable to link the aurora shader: ${gl.getProgramInfoLog(program)}`);
    this.program = program; gl.useProgram(program);
    const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'a_position'); gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    this.uniforms = Object.fromEntries(['resolution','seed','time','intensity','palette','layers','reflection'].map(key => [key, gl.getUniformLocation(program, `u_${key}`)]));
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5, 1600 / rect.width, Math.sqrt(1300000 / (rect.width * rect.height)));
    const width = Math.max(1, Math.round(rect.width * scale)), height = Math.max(1, Math.round(rect.height * scale));
    if (this.canvas.width !== width || this.canvas.height !== height) { this.canvas.width = width; this.canvas.height = height; }
  }
  setSettings(settings, resetTime = false) {
    this.settings = settings;
    if (resetTime) { this.time = 0; this.lastTime = null; }
    this.render(); this.stop(); this.start();
  }
  setPaused(value) { this.paused = value; this.stop(); this.render(); this.start(); }
  render() {
    if (this.lost) return;
    const gl = this.gl, u = this.uniforms, s = this.settings, preset = PRESETS[s.preset];
    const seed = hashSeed(s.seed);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.useProgram(this.program);
    gl.uniform2f(u.resolution, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.seed, (seed & 65535) / 65.535, (seed >>> 16) / 65.535);
    gl.uniform1f(u.time, this.time); gl.uniform1f(u.intensity, s.intensity / 100);
    gl.uniform1f(u.palette, preset.palette); gl.uniform1i(u.layers, preset.layers); gl.uniform1i(u.reflection, s.reflection ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  start() {
    if (this.paused || this.lost || document.hidden || this.settings.speed === 0 || this.frame !== null) return;
    const tick = now => {
      this.frame = null;
      if (this.lastTime !== null) this.time += Math.min((now-this.lastTime)/1000, .1)*this.settings.speed;
      this.lastTime = now; this.render(); this.start();
    };
    this.frame = requestAnimationFrame(tick);
  }
  stop() { if (this.frame !== null) cancelAnimationFrame(this.frame); this.frame = null; this.lastTime = null; }
  capture() {
    if (this.lost) throw new Error('Wait for the sky to reconnect before saving an image.');
    // Capture synchronously after drawing; no permanent preserved GPU buffer needed.
    this.render();
    const output = document.createElement('canvas'); output.width = this.canvas.width; output.height = this.canvas.height;
    const context = output.getContext('2d');
    if (!context) throw new Error('The browser could not create the image.');
    context.drawImage(this.canvas, 0, 0);
    return output;
  }
}
