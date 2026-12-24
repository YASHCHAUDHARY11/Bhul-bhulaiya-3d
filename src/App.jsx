import { useEffect, useRef, useState } from 'react';
import Lobby from './components/Lobby.jsx';
import GameHUD from './components/GameHUD.jsx';
import EndScreen from './components/EndScreen.jsx';
import { Scene3D } from './game/Scene3D.js';
import { Controls } from './game/Controls.js';
import { buildMaze, N } from './maze/generator.js';
import { createSession, LIMIT } from './net/realtime.js';

const R = 0.22;
function collide(g, grid) { // push the player circle out of nearby wall squares
  const cx = Math.round(g.x), cz = Math.round(g.z);
  for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) {
    if (!grid[z]?.[x]) continue;
    const dx = g.x - Math.max(x - 0.5, Math.min(g.x, x + 0.5));
    const dz = g.z - Math.max(z - 0.5, Math.min(g.z, z + 0.5));
    const d = Math.hypot(dx, dz);
    if (d > 0 && d < R) { g.x += (dx / d) * (R - d); g.z += (dz / d) * (R - d); }
  }
}

export default function App() {
  const [status, setStatus] = useState('');
  const [code, setCode] = useState('');
  const [round, setRound] = useState(0);
  const [end, setEnd] = useState(null);
  const [hud, setHud] = useState({});
  const [asked, setAsked] = useState(false);
  const stage = useRef(), session = useRef(), game = useRef(), scene = useRef(), audio = useRef();

  const unlock = () => { audio.current ||= new (window.AudioContext || window.webkitAudioContext)(); audio.current.resume(); };
  const chime = () => {
    const a = audio.current;
    if (!a) return;
    [660, 990].forEach((f, i) => {
      const o = a.createOscillator(), v = a.createGain(), t = a.currentTime + i * 0.13;
      o.frequency.value = f;
      v.gain.setValueAtTime(0.15, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      o.connect(v).connect(a.destination); o.start(t); o.stop(t + 0.4);
    });
  };
  const toast = (text, ms = 2500) => Object.assign(game.current, { toast: text, toastUntil: Date.now() + ms });
  const bearing = p => Math.atan2(-(p.x - game.current.x), -(p.z - game.current.z));

  function start(role, room) {
    unlock(); setCode(room);
    setStatus(role === 'host' ? 'Share this code and keep the screen open.' : 'Looking for the room…');
    session.current = createSession({
      role, code: room, onStatus: setStatus, onEnd: setEnd,
      getSelf: () => {
        const g = game.current;
        return { x: g.x, z: g.z, yaw: g.yaw, walked: g.walked, used: g.used };
      },
      onRound: seed => {
        const maze = buildMaze(seed), s = role === 'host' ? 1 : N - 2;
        const d = role === 'host' ? 1 : -1;
        const yaw = maze.grid[s][s + d] ? (d > 0 ? Math.PI : 0) : (-d * Math.PI) / 2;
        game.current = { maze, seed, role, x: s, z: s, yaw, walked: 0, used: [], frozen: 0, spin: 0, ping: 0, buzz: 0 };
        setEnd(null); setAsked(false); setHud({}); setRound(n => n + 1);
      },
      onMessage: m => {
        const g = game.current;
        if (m.t === 'pos') m.used.forEach((u, i) => { if (u) g.used[i] = true; });
        if (m.t === 'ping' || m.t === 'decoy') {
          const fake = m.t === 'decoy';
          scene.current?.showArrow(fake ? Math.random() * 6.28 : bearing(m), fake ? 3000 : 2000);
          toast('Awaaz aayi! Follow the arrow'); chime();
        }
      },
    });
  }

  function spring(i) {
    const g = game.current, { type } = g.maze.traps[i];
    g.used[i] = true;
    if (type === 'banana') {
      const spots = g.maze.open.filter(p => Math.hypot(p.x - g.x, p.z - g.z) > 3);
      const p = spots[(Math.random() * spots.length) | 0];
      g.x = p.x; g.z = p.z; g.spin = Math.PI * 4;
      scene.current.last.me = null;
      toast('🍌 Phisal gaye!');
    } else if (type === 'ghost') {
      session.current.send({ t: 'decoy' });
      toast('👻 A ghost is fooling your partner');
    } else { g.frozen = Date.now() + 3000; toast('🥶 Kulfi ban gaye!', 3000); }
  }

  useEffect(() => {
    if (!round) return;
    const g = game.current;
    const view = (scene.current = new Scene3D(stage.current, g.maze, g.seed, g.role));
    const controls = new Controls(stage.current);
    let raf, last = performance.now(), hudAt = 0;
    const loop = t => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((t - last) / 1000, 0.05); last = t;
      const s = session.current, now = Date.now();
      const input = controls.read(dt);
      g.yaw += input.look;
      g.spin = Math.max(0, g.spin - dt * 12);
      if (!s.end && now > g.frozen) {
        const sin = Math.sin(g.yaw), cos = Math.cos(g.yaw), ox = g.x, oz = g.z;
        g.x += (-sin * input.f + cos * input.s) * 2 * dt;
        g.z += (-cos * input.f - sin * input.s) * 2 * dt;
        collide(g, g.maze.grid);
        g.walked += Math.hypot(g.x - ox, g.z - oz);
        g.maze.traps.forEach((trap, i) => {
          if (!g.used[i] && Math.hypot(trap.x - g.x, trap.z - g.z) < 0.4) spring(i);
        });
      }
      view.render(g, s.peer, g.used, g.spin);
      if (t - hudAt < 150) return;
      hudAt = t;
      const d = s.peer ? Math.hypot(s.peer.x - g.x, s.peer.z - g.z) : 99;
      const lost = now - s.lastSeen > 4000;
      if (!s.end && !lost && d <= 3 && now - g.buzz > 1200) { g.buzz = now; navigator.vibrate?.([30, 80, 30]); }
      setHud({
        left: Math.max(0, Math.ceil(LIMIT - s.elapsed())), lost,
        heat: d <= 3 ? 'close' : d <= 6 ? 'hot' : d <= 11 ? 'warm' : 'cold',
        cool: Math.max(0, Math.ceil((g.ping - now) / 1000)),
        frozen: now < g.frozen, toast: now < g.toastUntil ? g.toast : '',
      });
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); controls.dispose(); view.dispose(); };
  }, [round]);

  useEffect(() => () => session.current?.close(), []);

  const ping = () => {
    const g = game.current, s = session.current;
    if (!s.peer || s.end || Date.now() < g.ping) return;
    unlock(); g.ping = Date.now() + 10000;
    s.send({ t: 'ping', x: g.x, z: g.z });
    scene.current.showArrow(bearing(s.peer), 2000); chime();
  };

  if (!round) return <Lobby code={code} status={status} onStart={start} />;
  return (
    <>
      <div ref={stage} className="stage" onPointerDown={unlock} />
      <GameHUD {...hud} code={code} onPing={ping} />
      {end && <EndScreen end={end} role={session.current.role} asked={asked}
        onAgain={() => { if (session.current.role === 'guest') setAsked(true); session.current.again(); }} />}
    </>
  );
}
