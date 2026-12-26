import Head from 'next/head';
import TriviaGame from 'components/organisms/TriviaGame';

const TriviaPage = () => (
  <>
    <Head>
      <title>Chart Trivia | TurnTable Charts</title>
      <meta name="description" content="Test your music knowledge, beat the clock and climb the TurnTable Charts trivia leaderboard." />
      <meta property="og:title" content="Chart Trivia | TurnTable Charts" />
      <meta property="og:description" content="How well do you know the music?" />
    </Head>
    <TriviaGame />
  </>
);

export default TriviaPage;
