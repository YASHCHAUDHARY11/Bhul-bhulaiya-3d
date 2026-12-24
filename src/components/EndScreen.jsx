export default function EndScreen({ end, role, asked, onAgain }) {
  const [host, guest] = end.walked;
  const mine = role === 'host' ? host : guest, theirs = role === 'host' ? guest : host;
  return (
    <div className="screen end">
      {end.win && Array.from({ length: 40 }, (_, i) => (
        <span key={i} className="confetti" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) / 8}s` }}>
          {['🎊', '✨', '🌼', '💖'][i % 4]}
        </span>
      ))}
      <h2>{end.win ? '🎉 Mil gaye!' : '⏰ Time’s up!'}</h2>
      <p>Time: <b>{end.time}s</b><br />You walked <b>{Math.round(mine)} tiles</b><br />Partner walked <b>{Math.round(theirs)} tiles</b></p>
      <button disabled={asked} onClick={onAgain}>{asked ? 'Asking host…' : 'Play Again'}</button>
      <button onClick={() => location.reload()}>Leave</button>
    </div>
  );
}
