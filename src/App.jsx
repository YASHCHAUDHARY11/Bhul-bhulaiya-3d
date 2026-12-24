import { useEffect, useRef, useState } from 'react';
import Lobby from './components/Lobby.jsx';
import GameHUD from './components/GameHUD.jsx';
import EndScreen from './components/EndScreen.jsx';
import { Scene3D } from './game/Scene3D.js';
import { Controls } from './game/Controls.js';
import { buildMaze, N } from './maze/generator.js';
import { createSession, LIMIT } from './net/realtime.js';

const R = 0.22;
const EMOTES = ['👀 Peeche dekho!', '🏃 Idhar aao!', '😵 Kho gaya main!', '😂'];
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
  const [dare, setDare] = useState(0);
  const stage = useRef(), session = useRef(), game = useRef(), scene = useRef(), audio = useRef();

  const unlock = () => { audio.current ||= new (window.AudioContext || window.webkitAudioContext)(); audio.current.resume(); };
  const chime = (notes = [660, 990]) => {
    const a = audio.current;
    if (!a) return;
    notes.forEach((f, i) => {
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
        return { x: g.x, z: g.z, yaw: g.yaw, walked: g.walked, used: g.used, swaps: g.swaps, swapTo: g.swapTo };
      },
      onRound: seed => {
        const maze = buildMaze(seed), s = role === 'host' ? 1 : N - 2;
        const d = role === 'host' ? 1 : -1;
        const yaw = maze.grid[s][s + d] ? (d > 0 ? Math.PI : 0) : (-d * Math.PI) / 2;
        game.current = { maze, seed, role, x: s, z: s, yaw, walked: 0, used: [], frozen: 0, spin: 0, ping: 0, buzz: 0, boost: 0, swaps: 0, swapTo: null, flash: 0, emote: 0 };
        setDare(seed % 97);
        setEnd(null); setAsked(false); setHud({}); setRound(n => n + 1);
      },
      onMessage: m => {
        const g = game.current;
        if (m.t === 'pos') {
          m.used.forEach((u, i) => { if (u) g.used[i] = true; });
          if (m.swaps > g.swaps) { // partner took the swap orb
            g.swaps = m.swaps;
            jump(m.swapTo);
          }
        }
        if (m.t === 'emote') { toast(`Partner: ${EMOTES[m.i]}`); chime([440 + m.i * 110, 880, 550 + m.i * 90]); }
        if (m.t === 'dare') setDare(m.i);
        if (m.t === 'ping' || m.t === 'decoy') {
          const fake = m.t === 'decoy';
          const spots = g.maze.open;
          const p = fake ? spots[(Math.random() * spots.length) | 0] : m;
          scene.current?.showArrow(bearing(p), fake ? 3000 : 2000);
          scene.current?.beam('peer', p.x, p.z, fake ? 3000 : 2500);
          toast('Awaaz aayi! Look for the light'); chime();
        }
      },
    });
  }

  function jump(p) {
    const g = game.current;
    g.x = p.x; g.z = p.z; g.flash = Date.now();
    if (scene.current) scene.current.last.me = null;
    toast('🔄 Jagah Badal! You swapped places!'); chime([300, 600, 1200]);
  }

  function spring(i) {
    const g = game.current, { type } = g.maze.traps[i];
    g.used[i] = true;
    if (type === 'chai') {
      g.boost = Date.now() + 5000; toast('⚡ Chai Boost! Bhaago!');
    } else if (type === 'swap') {
      const p = session.current.peer;
      if (!p) return toast('🔄 The swap fizzled');
      g.swaps += 1; g.swapTo = { x: g.x, z: g.z };
      jump(p);
    } else if (type === 'banana') {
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
      // gentle auto-align toward diagonal movement; a right-thumb drag always wins
      if (!input.dragging && now > g.frozen && input.f > 0.3) g.yaw -= input.s * 0.6 * dt;
      g.spin = Math.max(0, g.spin - dt * 12);
      if (!s.end && now > g.frozen) {
        const speed = now < g.boost ? 3.4 : 2;
        const sin = Math.sin(g.yaw), cos = Math.cos(g.yaw), ox = g.x, oz = g.z;
        g.x += (-sin * input.f + cos * input.s) * speed * dt;
        g.z += (-cos * input.f - sin * input.s) * speed * dt;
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
        frozen: now < g.frozen, flash: now - g.flash < 500 ? g.flash : 0, toast: now < g.toastUntil ? g.toast : '',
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
    scene.current.beam('me', g.x, g.z, 2500);
  };
  const emote = i => {
    const g = game.current;
    if (Date.now() < g.emote) return;
    unlock(); g.emote = Date.now() + 1500;
    session.current.send({ t: 'emote', i });
    toast(`You: ${EMOTES[i]}`, 1200);
  };
  const shuffle = () => {
    const i = dare + 1 + Math.floor(Math.random() * 4);
    setDare(i); session.current.send({ t: 'dare', i });
  };

  if (!round) return <Lobby code={code} status={status} onStart={start} />;
  return (
    <>
      <div ref={stage} className="stage" onPointerDown={unlock} />
      <GameHUD {...hud} code={code} onPing={ping} onEmote={emote} />
      {end && <EndScreen end={end} role={session.current.role} asked={asked} dare={dare} onShuffle={shuffle}
        onAgain={() => { if (session.current.role === 'guest') setAsked(true); session.current.again(); }} />}
    </>
  );
}
