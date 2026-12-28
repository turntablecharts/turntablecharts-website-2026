import Head from 'next/head';
import Link from 'next/link';
import styled from 'styled-components';
import Theme from 'constants/Theme';
import media from 'constants/MediaQuery';
import { headingMixin } from 'constants/mixins';

const games = [
  {
    title: 'The Chart Crossword',
    description: 'Put your music knowledge to the test with clues from the latest charts.',
    href: '/games/crossword',
    category: 'Music puzzle',
  },
  {
    title: 'Chart Search',
    description: 'Find Top 100 songs and artistes in a timed letter grid.',
    href: '/games/chart-search',
    category: 'Word game',
  },
  {
    title: 'TurnTable Trivia',
    description: 'Answer music questions against the clock and climb the leaderboard.',
    href: '/games/trivia',
    category: 'Trivia quiz',
  },
];

const GamesPage = () => (
  <>
    <Head>
      <title>Games | TurnTable Charts</title>
      <meta name="description" content="Play music games inspired by the TurnTable Charts." />
    </Head>
    <GamesPageStyling>
      <header className="games_header">
        <p className="eyebrow">TurnTable Charts</p>
        <h1>Games</h1>
        <p>Play your way through the charts.</p>
      </header>
      <div className="games_grid">
        {games.map((game) => (
          <Link key={game.href} href={game.href}>
            <a className="game_card">
              <span className="game_category">{game.category}</span>
              <span className="game_art" aria-hidden="true">
                <span>T</span><span>T</span><span>C</span><span>★</span>
              </span>
              <h2>{game.title}</h2>
              <p>{game.description}</p>
              <span className="game_cta">Play now <span aria-hidden="true">→</span></span>
            </a>
          </Link>
        ))}
      </div>
    </GamesPageStyling>
  </>
);

export default GamesPage;

const GamesPageStyling = styled.main`
  max-width: 1280px;
  min-height: 75vh;
  margin: 0 auto;
  padding: 180px 32px 120px;
  font-family: ${Theme.typography.hostGrotesk}, sans-serif;

  .games_header {
    text-align: center;
    margin-bottom: 64px;

    .eyebrow {
      color: ${Theme.colorPalette.ttcOrange};
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      margin-bottom: 16px;
    }

    h1 { ${headingMixin} }
    > p:last-child {
      color: rgba(255, 255, 255, 0.65);
      margin-top: 20px;
      font-size: 1rem;
    }
  }

  .games_grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
    gap: 24px;
  }

  .game_card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-height: 360px;
    padding: 32px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 20px;
    background: ${Theme.colorPalette.ttcBlack};
    color: ${Theme.colorPalette.white};
    text-decoration: none;
    transition: border-color 0.2s ease, transform 0.2s ease;

    &:hover, &:focus-visible {
      border-color: ${Theme.colorPalette.ttcOrange};
      transform: translateY(-4px);
    }

    h2 {
      font: 900 clamp(1.7rem, 3vw, 2.4rem)/1.05 'Nohemi', sans-serif;
      text-transform: uppercase;
      margin: 24px 0 12px;
    }

    p { color: rgba(255, 255, 255, 0.65); line-height: 1.6; }
  }

  .game_category {
    color: ${Theme.colorPalette.ttcOrange};
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .game_art {
    display: grid;
    grid-template-columns: repeat(2, 44px);
    gap: 4px;
    margin-top: 24px;

    span {
      display: grid;
      place-items: center;
      height: 44px;
      background: ${Theme.colorPalette.ttcOrange};
      color: ${Theme.colorPalette.black};
      font-weight: 800;
      font-size: 1.2rem;
    }
  }

  .game_cta {
    margin-top: auto;
    padding-top: 24px;
    color: ${Theme.colorPalette.ttcOrange};
    font-weight: 700;
  }

  ${media.mobileLarge`
    padding: 130px 20px 80px;
    .games_header { margin-bottom: 40px; }
    .game_card { padding: 24px; }
  `}
`;
