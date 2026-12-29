import styles from './games.module.css';

export const metadata = {
  title: 'Game Zone | EWU Innovators',
  description: 'Games built by EWU Innovators. Play them in your browser.',
};

// To add another game: put its folder in public/games, then add a line here.
const games = [
  {
    name: 'Himrekha',
    text: 'Race down four great mountains on skis, a snowboard, a bike, a sled or a snowmobile.',
    note: 'Free to play on phone and computer',
    cover: '/games/himrekha-cover.jpg',
    play: '/games/himrekha/index.html',
  },
];

export default function GamesPage() {
  return (
    <section className={styles.zone}>
      <h2 className={styles.title}>
        <span>
          Game Zone
          <svg viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
            <path d="M2 9 Q150 -1 298 8" />
          </svg>
        </span>
        .
      </h2>
      <p className={styles.lead}>Games built by EWU Innovators. Pick one and play it here.</p>

      {games.map((g) => (
        // A plain link on purpose: the game is its own page, so the browser must open it fresh.
        <a key={g.name} className={styles.card} href={g.play}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={g.cover} alt="" width={1600} height={900} />
          <div className={styles.info}>
            <h3>{g.name}</h3>
            <p>{g.text}</p>
            <div className={styles.row}>
              <span className={styles.play}>Play now</span>
              <span className={styles.note}>{g.note}</span>
            </div>
          </div>
        </a>
      ))}
    </section>
  );
}
