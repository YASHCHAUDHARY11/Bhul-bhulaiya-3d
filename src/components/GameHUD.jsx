const HEAT = { cold: ['🧊 Freezing', '#6fd3ff'], warm: ['🌤️ Warm', '#ffd23f'],
  hot: ['🔥 Hot', '#ff8a3d'], close: ['💓 SO CLOSE!', '#ff4f93'] };

export default function GameHUD({ left = 120, heat = 'cold', lost, cool = 0, frozen, toast, code, flash, mine = 0, theirs = 0, onPing, onEmote }) {
  const [label, color] = HEAT[heat];
  return (
    <div className="hud">
      {frozen && <div className="ice" />}
      {!!flash && <div key={flash} className="flash" />}
      <div className="emotes">
        {['👀', '🏃', '😵', '😂'].map((e, i) => <button key={e} onPointerDown={() => onEmote(i)}>{e}</button>)}
      </div>
      <div className="top">
        <b>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>
        <span className="pill" style={{ color }}>{lost ? '📡 Waiting for partner' : label}</span>
        <button onClick={() => navigator.clipboard?.writeText(code)}>{code} ⧉</button>
      </div>
      <div className="score">You: {mine} | Partner: {theirs}</div>
      {toast && <div className="toast">{toast}</div>}
      <button className="ping" disabled={cool > 0} onPointerDown={onPing}>{cool > 0 ? cool + 's' : '📣 Awaaz Do'}</button>
    </div>
  );
}
