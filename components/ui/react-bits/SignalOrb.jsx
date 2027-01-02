'use client';

import { useEffect, useRef } from 'react';
import { FRAGMENT, VERTEX } from './signal-orb-shader';
import './SignalOrb.css';

const SPEED = { idle: 0.1, listening: 0.44, thinking: 0.82 };
const LOW = [0.16, 0.46, 1], HIGH = [0.62, 0.87, 1]; // lighter than the room, so that it glows in it

function connect(canvas) {
  const gl = window.WebGL2RenderingContext && canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const place = name => gl.getUniformLocation(program, name);
  gl.uniform3fv(place('tint'), LOW);
  gl.uniform3fv(place('light'), HIGH);
  return { gl, time: place('time'), motion: place('motion'), resolution: place('resolution') };
}

/**
 * A blue ball of moving light for the interviewer. `state` is idle, listening or thinking, and `level` returns how loud
 * the voice is, from 0 to 1. It is only a picture, so the words on the page must say the same. Without WebGL 2 nothing
 * is drawn. It stands still when people prefer less motion, and rests while it is off screen.
 * Shortened from SignalOrb of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function SignalOrb({ state = 'idle', level, className = '' }) {
  const box = useRef(null);
  const latest = useRef({ state, level });
  const wake = useRef(() => {});

  useEffect(() => {
    latest.current = { state, level };
    wake.current();
  }, [state, level]);

  useEffect(() => {
    // A new canvas each time, because a browser allows only a few drawings and this one is given back at the end.
    const canvas = document.createElement('canvas');
    const drawing = connect(canvas);
    if (!drawing) return;
    const { gl } = drawing;
    const element = box.current;
    element.append(canvas);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, before = 0, time = 2, energy = 0, listening = 0, thinking = 0, speed = SPEED.idle, visible = true, lost = false;

    function draw(now) {
      frame = 0;
      if (!visible || lost) return;
      const { state: mood, level: loudness } = latest.current;
      const passed = before ? Math.min(0.05, (now - before) / 1000) : 0.016;
      const ease = still.matches ? 1 : 1 - Math.exp(-passed * 7.5);
      before = now;
      listening += ((mood === 'listening') - listening) * ease;
      thinking += ((mood === 'thinking') - thinking) * ease;
      speed += (SPEED[mood] - speed) * ease;
      const voice = mood === 'listening' && !still.matches ? loudness?.() ?? 0 : 0;
      energy += (voice - energy) * (1 - Math.exp(-passed * 16));
      if (!still.matches) time += passed * speed;
      gl.uniform1f(drawing.time, time);
      // A loud voice also makes the edge ripple, which the original keeps for speaking.
      gl.uniform4f(drawing.motion, energy, listening, thinking, energy * 0.8);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!still.matches) frame = requestAnimationFrame(draw);
    }
    const start = () => { if (!frame) { before = 0; frame = requestAnimationFrame(draw); } };
    wake.current = () => { if (!frame) start(); };

    function resize() {
      const size = element.clientWidth;
      if (!size) return;
      canvas.width = canvas.height = Math.round(size * Math.min(2, window.devicePixelRatio || 1));
      gl.viewport(0, 0, canvas.width, canvas.width);
      gl.uniform2f(drawing.resolution, canvas.width, size);
      start();
    }
    const sizes = new ResizeObserver(resize);
    const views = new IntersectionObserver(entries => {
      visible = entries.at(-1).isIntersecting;
      if (visible) start();
    });
    const gone = () => { lost = true; canvas.remove(); };
    resize();
    sizes.observe(element);
    views.observe(element);
    still.addEventListener('change', start);
    canvas.addEventListener('webglcontextlost', gone);
    return () => {
      cancelAnimationFrame(frame);
      wake.current = () => {};
      sizes.disconnect();
      views.disconnect();
      still.removeEventListener('change', start);
      canvas.removeEventListener('webglcontextlost', gone);
      canvas.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  return <div ref={box} className={`signal-orb ${className}`.trim()} data-state={state} aria-hidden="true" />;
}
