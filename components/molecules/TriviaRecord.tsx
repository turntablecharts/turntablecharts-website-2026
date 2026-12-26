import styled from 'styled-components';
import Theme from 'constants/Theme';
import media from 'constants/MediaQuery';

const MAX_GROOVES = 10;
const OUTER_RADIUS = 94;
const INNER_RADIUS = 56;
const IDLE = '#3d3d3d';

type Props = {
  total: number;
  answered: number;
  playing: boolean;
  value: string;
  caption: string;
};

/** Vinyl record showing quiz progress: one groove per question, or a single ring for long quizzes. */
const TriviaRecord = ({ total, answered, playing, value, caption }: Props) => {
  const spacing = total > 1 ? (OUTER_RADIUS - INNER_RADIUS) / (total - 1) : 0;
  const circumference = 2 * Math.PI * OUTER_RADIUS;

  const grooveColor = (index: number) => {
    if (!playing) return IDLE;
    if (index < answered) return Theme.colorPalette.ttcOrange;
    return index === answered ? Theme.colorPalette.white : IDLE;
  };

  return (
    <RecordStyling>
      <div className="shine" aria-hidden="true" />
      <svg viewBox="0 0 200 200" fill="none" role="img" aria-label={playing ? `${answered} of ${total} questions answered` : 'Vinyl record'}>
        {total <= MAX_GROOVES ? (
          Array.from({ length: total }, (_, index) => (
            <circle key={index} cx="100" cy="100" r={OUTER_RADIUS - index * spacing} stroke={grooveColor(index)} strokeWidth={total > 6 ? 2 : 3.5} />
          ))
        ) : (
          <>
            <circle cx="100" cy="100" r={OUTER_RADIUS} stroke={IDLE} strokeWidth="6" />
            <circle
              cx="100"
              cy="100"
              r={OUTER_RADIUS}
              stroke={Theme.colorPalette.ttcOrange}
              strokeWidth="6"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - (playing ? answered / total : 0))}
              transform="rotate(-90 100 100)"
            />
          </>
        )}
      </svg>
      <div className="label">
        <strong>{value}</strong>
        <span>{caption}</span>
      </div>
    </RecordStyling>
  );
};

export default TriviaRecord;

const RecordStyling = styled.div`
  --size: 380px;
  position: relative;
  width: var(--size);
  height: var(--size);
  border-radius: 50%;
  overflow: hidden;
  background: #161616;

  .shine, svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .shine {
    background: conic-gradient(
      from 20deg,
      rgba(255, 255, 255, 0) 0deg,
      rgba(255, 255, 255, 0.13) 28deg,
      rgba(255, 255, 255, 0) 58deg,
      rgba(255, 255, 255, 0) 180deg,
      rgba(255, 255, 255, 0.13) 208deg,
      rgba(255, 255, 255, 0) 238deg
    );
    animation: trivia-spin 6s linear infinite;
  }

  .label {
    position: absolute;
    inset: 27%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: ${Theme.colorPalette.ttcOrange};
    color: #111;
    line-height: 1.05;
  }
  .label strong { font-size: calc(var(--size) * 0.12); font-weight: 800; font-variant-numeric: tabular-nums; }
  .label span { font-size: max(11px, calc(var(--size) * 0.044)); font-weight: 700; }

  @keyframes trivia-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .shine { animation: none; } }

  ${media.smallDesktop`--size: 260px;`}
  ${media.mobileLarge`--size: 148px;`}
`;
