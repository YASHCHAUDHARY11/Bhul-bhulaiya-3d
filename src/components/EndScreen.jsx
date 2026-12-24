const DARES = ['Send a dramatic filmy voice note', 'Let the winner pick tonight’s movie or food',
  'Skip Awaaz Do in the next round', 'Send your funniest selfie', 'Say one filmy dialogue on a call',
  'Accept a silly nickname from the winner for a day', 'Share one favourite memory of you two'];

export default function EndScreen({ end, role, asked, onAgain, dare, onShuffle }) {
  const me = role === 'host' ? 0 : 1, a = end.p[me], b = end.p[1 - me];
  const tie = end.winner < 0, won = end.winner === me;
  const rows = [['Diyas collected', 'diyas'], ['Trap / power-up', 'bonus'], ['Found each other', 'meet'],
    ['Steps walked', 'walked'], ['Total score', 'total']];
  return (
    <div className="screen end">
      {won && Array.from({ length: 40 }, (_, i) => (
        <span key={i} className="confetti" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) / 8}s` }}>
          {['🎊', '✨', '🪔', '🌼'][i % 4]}
        </span>
      ))}
      <h2>{tie ? '🤝 It’s a Tie!' : won ? 'YOU WON! 🏆' : 'YOU LOST! 😅'}</h2>
      <p>{end.win ? `You found each other in ${end.time}s` : 'Time’s up!'}</p>
      <table><tbody>
        <tr><th /><th>You</th><th>Partner</th></tr>
        {rows.map(([label, k]) => <tr key={k}><td>{label}</td><td>{a[k]}</td><td>{b[k]}</td></tr>)}
      </tbody></table>
      <div className="dare">
        <b>{tie ? 'It’s a Tie! Both do the dare!' : won ? 'Your partner’s dare:' : 'Your dare:'}</b>
        <p>🎴 {DARES[dare % DARES.length]}</p>
        <button onClick={onShuffle}>Shuffle dare</button>
      </div>
      <button disabled={asked} onClick={onAgain}>{asked ? 'Asking host…' : 'Play Again'}</button>
      <button onClick={() => location.reload()}>Leave</button>
    </div>
  );
}
