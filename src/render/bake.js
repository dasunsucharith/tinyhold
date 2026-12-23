// The painted textures. They start empty, a few workers fill them side by side, and `baked` tells when all are done.
import * as THREE from 'three';
import { bakeNoise as noise, LAYERS } from './paint.js';
const crew = Array.from({ length: Math.max(2, Math.min(5, (navigator.hardwareConcurrency || 4) - 1)) }, () => new Worker(new URL('./paint.worker.js', import.meta.url), { type: 'module' })), jobs = [];
const job = (args, done) => jobs.push(new Promise((ok, no) => todo.push({ args, done, ok, no }))), todo = [];
const next = (w) => { const j = todo.shift(); if (!j) return w.terminate(); w.onmessage = (e) => { j.done(e.data); j.ok(); next(w); }; w.onerror = (e) => { j.no(e); next(w); }; w.postMessage(j.args); };
const fill = (t, args) => { job(args, (d) => { t.image.data.set(d); t.needsUpdate = true; }); return t; };
const soft = (t, any, wrap) => { t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = any; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export function bakeMaterials(n = 384) { const t = soft(new THREE.DataArrayTexture(new Uint8Array(n * n * LAYERS * 4), n, n, LAYERS), 8, true); for (let a = 0; a < LAYERS; a += 3) { const b = Math.min(LAYERS, a + 3); job(['bakeMaterials', n, a, b], (d) => { t.image.data.set(d, a * n * n * 4); t.needsUpdate = true; }); } return t; }
export const bakeCards = (n = 192) => fill(soft(new THREE.DataArrayTexture(new Uint8Array(n * n * 7 * 4), n, n, 7), 4), ['bakeCards', n]);
export function bakeNoise() { const t = new THREE.DataTexture(noise(), 256, 256, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
export const bakeWater = (n = 256) => fill(soft(new THREE.DataTexture(new Uint8Array(n * n * 4), n, n), 8, true), ['bakeWater', n]);
export function bakePuff(n = 48) { const t = new THREE.Data3DTexture(new Uint8Array(n * n * n), n, n, n); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; return fill(t, ['bakePuff', n]); }
export const baked = () => { while (crew.length) next(crew.pop()); return Promise.all(jobs); };
