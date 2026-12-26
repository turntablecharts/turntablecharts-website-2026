import { useQuery } from 'react-query';
import styled from 'styled-components';
import Theme from 'constants/Theme';
import media from 'constants/MediaQuery';
import { getQuizLeaderboard } from 'utility/QuizApi/api';
import { QuizResult } from 'utility/QuizApi/types';
import { formatSeconds } from 'utility/helpers';

const REFRESH_MS = 15 * 1000;

const TriviaLeaderboard = ({ result }: { result: QuizResult | null }) => {
  const { data, isLoading, isError, refetch } = useQuery('quiz-leaderboard', getQuizLeaderboard, { refetchInterval: REFRESH_MS });

  if (isLoading) return <Notice role="status">Loading the leaderboard…</Notice>;
  if (isError && !data) {
    return (
      <Notice role="alert">
        The leaderboard couldn’t load. <button type="button" onClick={() => refetch()}>Try again</button>
      </Notice>
    );
  }

  const entries = data ?? [];
  if (!entries.length) return <Notice>No one has played yet. Be the first on the board.</Notice>;

  const isPlayer = (name: string) => !!result && name === result.playerName;
  const rows = result && !entries.some((entry) => isPlayer(entry.playerName)) ? [...entries, result] : entries;

  return (
    <TableStyling>
      <thead>
        <tr>
          <th scope="col">Rank</th>
          <th scope="col">Player</th>
          <th scope="col">Correct</th>
          <th scope="col">Time</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((entry) => (
          <tr key={entry.playerName} className={isPlayer(entry.playerName) ? 'you' : ''}>
            <td className={entry.rank <= 3 ? 'top' : ''}>{entry.rank}</td>
            <th scope="row">
              {entry.playerName}
              {isPlayer(entry.playerName) && <span> (you)</span>}
            </th>
            <td>{entry.correctAnswers}</td>
            <td>{formatSeconds(entry.totalTimeMs)}</td>
          </tr>
        ))}
      </tbody>
    </TableStyling>
  );
};

export default TriviaLeaderboard;

const Notice = styled.p`
  margin-top: 36px;
  color: #c4c4c4;

  button {
    min-height: 44px;
    border: 0;
    background: none;
    color: ${Theme.colorPalette.ttcOrange};
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
`;

const TableStyling = styled.table`
  width: 100%;
  margin-top: 36px;
  border-collapse: collapse;
  table-layout: fixed;
  font-variant-numeric: tabular-nums;

  th, td { padding: 12px 16px; border-bottom: 1px solid #292929; font-size: 18px; line-height: 32px; text-align: right; }
  tbody tr:last-child > * { border-bottom: 0; }

  th:first-child, td:first-child { width: 14%; text-align: left; }
  th:nth-child(2) { width: 42%; text-align: left; }

  thead th { padding: 10px 16px; border-bottom-color: #555; color: #aaa; font-size: 14px; font-weight: 600; line-height: 1.5; }
  tbody th { font-weight: 600; overflow-wrap: anywhere; }
  tbody th span { color: ${Theme.colorPalette.ttcOrange}; font-weight: 700; }
  tbody td:first-child { font-family: 'Nohemi', sans-serif; font-weight: 900; font-size: 20px; }
  tbody td.top { color: ${Theme.colorPalette.ttcOrange}; font-size: 32px; }
  tbody td:nth-child(3) { font-weight: 700; }
  tbody td:nth-child(4) { color: #c4c4c4; }
  .you { background: #2a1b0b; }

  ${media.mobileLarge`
    th, td, thead th { padding-left: 8px; padding-right: 8px; }
  `}
`;
