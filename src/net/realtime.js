import { createClient } from '@supabase/supabase-js';
import { newSeed } from '../maze/generator.js';

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const demo = !URL_ || !KEY;
export const LIMIT = 120;

export function createSession({ role, code, getSelf, onRound, onMessage, onEnd, onStatus }) {
  const id = sessionStorage.getItem('bb-id') || Math.random().toString(36).slice(2);
  sessionStorage.setItem('bb-id', id);
  const s = { role, round: 0, seed: 0, start: 0, end: null, peer: null, peerId: null, lastSeen: 0 };
  let timer, transmit, close;
  s.send = m => transmit?.({ ...m, id, round: s.round });
  s.elapsed = () => (Date.now() - s.start) / 1000;

  const begin = (seed, round, el = 0) => {
    Object.assign(s, { seed, round, start: Date.now() - el * 1000, end: null, peer: null });
    onRound(seed);
  };
  const finish = end => { s.end = end; onEnd(end); };
  s.again = () => (role === 'host' ? begin(newSeed(), s.round + 1) : s.send({ t: 'again' }));

  function tick() {
    if (!s.round) { if (role === 'guest') s.send({ t: 'hello' }); return; }
    const me = getSelf();
    if (role === 'host' && !s.end) {
      const win = s.peer && s.peer.swaps === me.swaps && Math.hypot(me.x - s.peer.x, me.z - s.peer.z) < 0.9;
      if (win || s.elapsed() >= LIMIT)
        finish({ win: !!win, time: Math.min(LIMIT, Math.round(s.elapsed())), walked: [me.walked, s.peer?.walked || 0] });
    }
    s.send({ t: 'pos', ...me, ...(role === 'host' && { g: s.peerId, seed: s.seed, el: s.elapsed(), end: s.end }) });
  }

  function receive(m) {
    if (role === 'host') {
      if (m.t === 'hello') {
        if (s.peerId && s.peerId !== m.id && Date.now() - s.lastSeen < 6000)
          return s.send({ t: 'full', g: m.id });
        s.peerId = m.id; s.lastSeen = Date.now();
        if (!s.round) begin(newSeed(), 1);
        return;
      }
      if (m.id !== s.peerId) return;
    } else {
      if (m.t === 'full') { if (m.g === id) onStatus('That room is full.'); return; }
      if (m.t === 'pos') {
        if (m.g !== id) return;
        s.peerId = m.id;
        if (m.round !== s.round) begin(m.seed, m.round, m.el);
      } else if (m.id !== s.peerId) return;
    }
    s.lastSeen = Date.now();
    if (m.round !== s.round) return;
    if (m.t === 'again') { if (role === 'host' && s.end) begin(newSeed(), s.round + 1); return; }
    if (m.t === 'pos') {
      s.peer = m;
      if (role === 'guest' && m.end && !s.end) finish(m.end);
    }
    onMessage(m);
  }

  const ready = () => { if (!timer) timer = setInterval(tick, 100); };
  if (demo) {
    const bc = new BroadcastChannel('bhul-' + code);
    bc.onmessage = e => receive(e.data);
    transmit = m => bc.postMessage(m);
    close = () => bc.close();
    ready();
  } else {
    const client = createClient(URL_, KEY, { realtime: { params: { eventsPerSecond: 20 } } });
    const ch = client.channel('bhul-' + code);
    let joined = false;
    ch.on('broadcast', { event: 'm' }, ({ payload }) => receive(payload)).subscribe((st, err) => {
      joined = st === 'SUBSCRIBED'; // supabase-js rejoins by itself after drops
      const server = new window.URL(URL_).host.slice(0, 8);
      if (joined) {
        onStatus(`Server connected ✓ (${server}) as ${role === 'host' ? 'HOST, waiting for partner' : 'GUEST, waiting for host'}`);
        ready();
      } else onStatus(`Server problem: ${st} ${err?.message || ''} (${server})`);
    });
    transmit = m => joined && ch.send({ type: 'broadcast', event: 'm', payload: m });
    close = () => client.removeChannel(ch);
  }
  s.close = () => { clearInterval(timer); close(); };
  return s;
}
