// Draws the two renders from one video, so both sides always show the same frame. The file holds, from the top: Resolve, Kestrel, and their difference times 16.
import { clamp, lerp, span, smooth, out, fit } from './util.js';
const VS = `attribute vec2 p; uniform vec4 box; uniform vec2 view; uniform vec2 turn; varying vec2 uv;
void main(){ uv=p; vec2 q=(p-.5)*box.zw; float c=cos(turn.x),s=sin(turn.x),z=1.+q.x*s/1500.; vec2 a=vec2(q.x*c,q.y); float r=turn.y; a=vec2(a.x*cos(r)-a.y*sin(r),a.x*sin(r)+a.y*cos(r))/z+box.xy; gl_Position=vec4(a.x/view.x*2.-1.,1.-a.y/view.y*2.,0,1); }`;
const FS = `precision highp float; varying vec2 uv; uniform sampler2D t; uniform vec4 box; uniform float panel,left,right,gain,wipe,light;
const float A=630./1576., D=316./1576.;
vec3 pic(float k){ return texture2D(t,vec2(uv.x,(clamp(uv.y,.002,.998)+k)*A)).rgb; }
void main(){ if(uv.x<left||uv.x>right) discard; vec3 c=pic(panel); if(uv.x<wipe){ c=texture2D(t,vec2(uv.x*.5,2.*A+clamp(uv.y,.004,.99)*D)).rgb*gain; }
 vec2 q=abs((uv-.5)*box.zw)-box.zw*.5+14.; float d=length(max(q,0.))-14.; float a=1.-smoothstep(-1.,.6,d); gl_FragColor=vec4(c*light*a,a); }`;

export function makeVersus(canvas, video) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: true }); if (!gl) return null;
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['box', 'view', 'turn', 'panel', 'left', 'right', 'gain', 'wipe', 'light'].map(k => [k, gl.getUniformLocation(pr, k)]));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([20, 16, 18]));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  let seen = -1, hand = null, seam = .5;
  const quad = o => { gl.uniform4f(U.box, o.x, o.y, o.w, o.w * 9 / 16); gl.uniform2f(U.turn, o.yaw ?? 0, o.roll ?? 0); for (const k of ['panel', 'left', 'right', 'gain', 'wipe', 'light']) gl.uniform1f(U[k], o[k] ?? { left: 0, right: 1, gain: 1, wipe: 0, light: 1, panel: 0 }[k]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  return {
    /** The visitor's pointer, 0 to 1 across the picture, or null to let the line move by itself */
    grab(x) { hand = x; },
    draw(p, now) {
      fit(canvas); const W = canvas.clientWidth, H = canvas.clientHeight, phone = W <= 820;
      if (video.readyState >= 2 && video.currentTime !== seen) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video); seen = video.currentTime; }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(U.view, W, H);
      const inn = out(span(p, 0, .13), 4), meet = smooth(span(p, .2, .34)), whole = Math.min(W * (phone ? .94 : .8), (H * (phone ? .5 : .66)) * 16 / 9), half = phone ? Math.min(W * .84, H * .27 * 16 / 9) : Math.min(W * .455, H * .52 * 16 / 9);
      const w = lerp(half, whole, meet), cy = H * (phone ? .47 : lerp(.47, .53, meet)), dx = phone ? 0 : (W * .235) * (1 - meet), dy = phone ? (half * 9 / 32 + 8) * (1 - meet) : 0, drift = Math.sin(now * .6) * 5 * (1 - meet), off = (1 - inn) * W * .95;
      const own = .5 + .34 * Math.sin((p - .36) * 26); seam += ((hand ?? own) - seam) * .16;
      const cut = meet >= 1 ? seam : lerp(0, .5, meet), sub = smooth(span(p, .6, .72)), gain = Math.pow(2, 4 * smooth(span(p, .755, .87))) / 16, yaw = (1 - inn) * .9 + (1 - meet) * (phone ? 0 : .16);
      if (meet < 1) seam = .5;
      const L = { x: W / 2 - dx - off, y: cy - dy + drift, w, yaw: -yaw, roll: (1 - inn) * -.12, panel: 0 }, R = { x: W / 2 + dx + off, y: cy + dy - drift, w, yaw, roll: (1 - inn) * .12, panel: 1 };
      if (sub < 1) { quad({ ...L, right: meet > 0 ? 1 : 1 }); quad({ ...R, left: cut, wipe: 0 }); }
      if (sub > 0) quad({ ...L, right: sub, wipe: 1.01, gain });
      const x0 = W / 2 - whole / 2;
      return { L, R, w, h: w * 9 / 16, cy, meet, inn, sub, seamX: sub > 0 && sub < 1 ? x0 + whole * sub : x0 + whole * cut, x0, whole, gain: gain * 16 };
    },
  };
}
