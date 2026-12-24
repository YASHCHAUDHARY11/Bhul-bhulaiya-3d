import { useState } from 'react';
import { demo } from '../net/realtime.js';

export default function Lobby({ code, status, onStart }) {
  const [input, setInput] = useState('');
  return (
    <main className="screen">
      <h1>Bhul<br />Bhulaiya</h1>
      <p>Find each other in the night streets before 2 minutes run out.</p>
      {code ? (
        <>
          <button className="code" onClick={() => navigator.clipboard?.writeText(code)}>{code} ⧉</button>
          <p role="status">{status}</p>
          <button onClick={() => location.reload()}>Back</button>
        </>
      ) : (
        <>
          <button onClick={() => onStart('host', String(1000 + Math.floor(Math.random() * 9000)))}>Create a game</button>
          <input inputMode="numeric" maxLength={4} placeholder="0000" aria-label="Room code"
            value={input} onChange={e => setInput(e.target.value.replace(/\D/g, ''))} />
          <button disabled={input.length !== 4} onClick={() => onStart('guest', input)}>Join with code</button>
        </>
      )}
      {demo && <small>Demo mode (no Supabase keys): use two windows of one browser.</small>}
    </main>
  );
}
