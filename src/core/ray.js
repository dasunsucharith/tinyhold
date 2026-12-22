// Which block a line of sight meets first.
import { H } from '../world/world.js';
export function raycast(w, o, d, max, inside) {
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z); const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z), ix = Math.abs(1 / d.x), iy = Math.abs(1 / d.y), iz = Math.abs(1 / d.z); let tx = (sx > 0 ? x + 1 - o.x : o.x - x) * ix, ty = (sy > 0 ? y + 1 - o.y : o.y - y) * iy, tz = (sz > 0 ? z + 1 - o.z : o.z - z) * iz, t = 0, nx = 0, ny = 0, nz = 0;
  while (t < max) { if (tx < ty && tx < tz) { x += sx; t = tx; tx += ix; nx = -sx; ny = nz = 0; } else if (ty < tz) { y += sy; t = ty; ty += iy; ny = -sy; nx = nz = 0; } else { z += sz; t = tz; tz += iz; nz = -sz; nx = ny = 0; } if (y < 1) return null; if (y >= H || !inside(x, z) || !w.peek(x >> 5, z >> 5)) continue; const id = w.get(x, y, z); if (id) return { x, y, z, nx, ny, nz, id, t }; }
  return null;
}
