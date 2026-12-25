import { N } from '../maze/generator.js';

export function drawMinimap(canvas, g, got) {
  if (!canvas) return;
  const c = canvas.getContext('2d'), size = canvas.width, k = size / 46; // radar shows 23 units each way
  const X = x => size / 2 + (x - g.x) * k, Z = z => size / 2 + (z - g.z) * k;
  const dot = (p, color, r) => { c.fillStyle = color; c.beginPath(); c.arc(X(p.x), Z(p.z), r, 0, 7); c.fill(); };
  c.clearRect(0, 0, size, size);
  c.save();
  c.beginPath(); c.arc(size / 2, size / 2, size / 2, 0, 7); c.clip();
  c.fillStyle = '#10183099'; c.fillRect(0, 0, size, size);
  c.strokeStyle = '#b8936a'; c.lineWidth = 2 * k;
  g.maze.roads.forEach(path => {
    c.beginPath(); path.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](X(p.x), Z(p.z))); c.stroke();
  });
  c.fillStyle = '#e8d9c4';
  g.maze.boxes.forEach(b => c.fillRect(X(b.x - b.w / 2), Z(b.z - b.d / 2), b.w * k, b.d * k));
  g.maze.diyas.forEach((d, i) => dot(d, i in got ? '#666' : '#ffd24a', 4));
  if (g.pingSpot && Date.now() < g.pingSpot.until) dot(g.pingSpot, '#ff4f93', 9);
  c.restore();
  c.translate(size / 2, size / 2); c.rotate(-g.face);
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -11); c.lineTo(7, 8); c.lineTo(-7, 8); c.fill();
  c.setTransform(1, 0, 0, 1, 0, 0);
}
