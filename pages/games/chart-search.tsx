import { GetStaticProps } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import Theme from 'constants/Theme';
import media from 'constants/MediaQuery';
import { getChartById } from 'utility/ChartsApi/api';
import { ChartsByCategoryResponse } from 'utility/ChartsApi/types';
import { normalizeAnswer } from 'utility/Crossword/generator';
import { findPath, generateChartSearch, isAdjacent, PLAY_SECONDS, ROUND_SECONDS, scoreWord } from 'utility/ChartSearch/game';

type Props = { chart: ChartsByCategoryResponse | null };

export const getStaticProps: GetStaticProps<Props> = async () => {
  try {
    const { data } = await getChartById(1);
    if (!data || !Array.isArray(data.chartItems)) throw new Error('Invalid Top 100 response');
    return { props: { chart: data }, revalidate: 1800 };
  } catch (error) {
    console.error('Failed to load the Top 100 for Chart Search:', error);
    return { props: { chart: null }, revalidate: 600 };
  }
};

const ChartSearch = ({ chart }: Props) => {
  const [now, setNow] = useState<number | null>(null);
  const [found, setFound] = useState<string[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [input, setInput] = useState('');
  const [rotation, setRotation] = useState(0);
  const [message, setMessage] = useState('');
  const [loadedKey, setLoadedKey] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const update = () => setNow(Math.floor(Date.now() / 1000));
    update();
    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, []);

  const round = now === null ? null : Math.floor(now / ROUND_SECONDS);
  const elapsed = now === null ? 0 : now % ROUND_SECONDS;
  const isBreak = now !== null && elapsed >= PLAY_SECONDS;
  const remaining = isBreak ? ROUND_SECONDS - elapsed : PLAY_SECONDS - elapsed;
  const puzzle = useMemo(() => chart && round !== null ? generateChartSearch(chart, round) : null, [chart, round]);
  const storageKey = chart && round !== null ? `ttc-chart-search:${chart.id}:${chart.weekNumber}:${round}` : '';

  useEffect(() => {
    if (!storageKey || !puzzle) return;
    setLoadedKey('');
    setSelected([]);
    setInput('');
    setMessage('');
    setRotation(0);
    try {
      const raw = localStorage.getItem(storageKey);
      const saved: unknown = raw ? JSON.parse(raw) : [];
      const valid = new Set(puzzle.answers.map((answer) => answer.answer));
      setFound(Array.isArray(saved) ? Array.from(new Set(saved.filter((value): value is string => typeof value === 'string' && valid.has(value)))) : []);
    } catch (error) {
      console.error('Could not restore Chart Search progress:', error);
      setFound([]);
      setMessage('Saved progress could not be restored.');
    }
    setLoadedKey(storageKey);
  }, [storageKey, puzzle]);

  useEffect(() => {
    if (!storageKey || loadedKey !== storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(found));
    } catch (error) {
      console.error('Could not save Chart Search progress:', error);
      setMessage('Progress could not be saved on this device.');
    }
  }, [found, loadedKey, storageKey]);

  const ready = !!puzzle && loadedKey === storageKey && now !== null;
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (!ready || isBreak || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|BUTTON|SELECT|A)$/.test(target.tagName))) return;
      if (event.key === ' ') {
        event.preventDefault();
        setRotation((value) => (value + 1) % 4);
      } else if (/^[a-z]$/i.test(event.key)) {
        event.preventDefault();
        setSelected([]);
        setInput((value) => value + event.key);
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [ready, isBreak]);

  const roundIsActive = () => {
    const current = Math.floor(Date.now() / 1000);
    return Math.floor(current / ROUND_SECONDS) === round && current % ROUND_SECONDS < PLAY_SECONDS;
  };
  const submit = () => {
    if (!puzzle || !ready || isBreak || !roundIsActive()) return;
    const word = normalizeAnswer(input);
    const match = puzzle.answers.find((answer) => answer.answer === word);
    if (word.length < 4) setMessage('Use at least four letters.');
    else if (!match || !findPath(puzzle.tiles, word)) setMessage('Not a chart answer on this board.');
    else if (found.includes(word)) setMessage('You already found that answer.');
    else {
      setFound((previous) => [...previous, word]);
      setMessage(`Found ${match.display}! +${scoreWord(word.length)} points${word === puzzle.bonus.answer ? ' and 10 bonus points' : ''}.`);
    }
    setInput('');
    setSelected([]);
  };

  const selectTile = (index: number) => {
    if (!puzzle || !ready || isBreak || !roundIsActive()) return;
    if (selected.includes(index)) {
      if (selected[selected.length - 1] === index) {
        const next = selected.slice(0, -1);
        setSelected(next);
        setInput(next.map((position) => puzzle.tiles[position]).join(''));
      } else setMessage('A tile can only be used once per answer.');
      return;
    }
    if (selected.length && !isAdjacent(selected[selected.length - 1], index)) {
      setMessage('Choose a touching tile, including diagonals.');
      return;
    }
    const next = [...selected, index];
    setSelected(next);
    setInput(next.map((position) => puzzle.tiles[position]).join(''));
    setMessage('');
  };

  const indexes = Array.from({ length: 25 }, (_, position) => {
    let row = Math.floor(position / 5);
    let col = position % 5;
    for (let turn = 0; turn < rotation; turn += 1) [row, col] = [4 - col, row];
    return row * 5 + col;
  });
  const points = found.reduce((sum, word) => sum + scoreWord(word.length) + (word === puzzle?.bonus.answer ? 10 : 0), 0);

  return (
    <>
      <Head>
        <title>Chart Search | TurnTable Charts</title>
        <meta name="description" content="Find Top 100 songs and artistes in a timed music word grid." />
      </Head>
      <Page>
        <header className="hero">
          <Link href="/games"><a className="back">← All games</a></Link>
          <span className="eyebrow">Official Nigeria Top 100</span>
          <h1>Chart <em>Search</em></h1>
          <p>Find the music. Beat the clock.</p>
        </header>
        {!chart ? (
          <div className="unavailable">The latest chart is unavailable. Please try again later.</div>
        ) : !ready || !puzzle ? (
          <div className="unavailable">{now !== null && !puzzle ? 'There are not enough chart answers to create a board right now.' : 'Preparing your board…'}</div>
        ) : (
          <>
            <div className="topline">
              <div><span className="eyebrow">This round</span><h2>{isBreak ? 'Round complete' : 'Find chart answers'}</h2></div>
              <button type="button" className="outline" onClick={() => setHelpOpen(!helpOpen)} aria-expanded={helpOpen} aria-controls="chart-search-instructions">How to play</button>
            </div>
            {helpOpen && (
              <section id="chart-search-instructions" className="instructions" aria-label="How to play Chart Search">
                <h2>How to play</h2>
                <p>Find song titles and artiste names from the current Official Nigeria Top 100.</p>
                <div className="instruction_grid">
                  <div>
                    <h3>Find answers</h3>
                    <p>Tap touching letters, including diagonals, without using a tile twice. Submit your selection, or type the answer and press Enter.</p>
                    <p>Answers must have at least four letters. Spaces, numbers and punctuation are ignored.</p>
                  </div>
                  <div>
                    <h3>Score points</h3>
                    <p>Longer answers earn more points. Solve the bonus clue for an extra 10 points.</p>
                  </div>
                  <div>
                    <h3>Watch the clock</h3>
                    <p>Each board lasts three minutes, followed by a 30-second break. Players using the same chart get the same board.</p>
                  </div>
                  <div>
                    <h3>Useful tips</h3>
                    <p>Rotate the board with the button, or press Space when the answer field isn’t focused. Your score is saved on this device.</p>
                  </div>
                </div>
              </section>
            )}
            <div className="layout">
              <section className="board_panel" aria-label="Chart Search board">
                <div className="board_header">
                  <div><strong>{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</strong><span>{isBreak ? ' until next round' : ' left in this round'}</span></div>
                  <button type="button" className="rotate" aria-label="Rotate board" onClick={() => setRotation((value) => (value + 1) % 4)}>↻</button>
                </div>
                <div className="board">
                  {indexes.map((index, position) => <button key={index} type="button" className={selected.includes(index) ? 'selected' : ''} disabled={isBreak} onClick={() => selectTile(index)} aria-label={`${puzzle.tiles[index]}, row ${Math.floor(position / 5) + 1}, column ${position % 5 + 1}`} aria-pressed={selected.includes(index)}>{puzzle.tiles[index]}</button>)}
                </div>
                <div className="bonus"><span>Bonus clue · +10 points</span><p>{puzzle.bonus.clue}</p><small>{puzzle.bonus.answer.length} letters</small></div>
                <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="answer_form">
                  <input ref={inputRef} aria-label="Your answer" value={input} disabled={isBreak} onChange={(event) => { setInput(event.target.value); setSelected([]); setMessage(''); }} placeholder="Tap letters or type an answer" />
                  <button type="submit" disabled={isBreak}>Submit</button>
                </form>
                <p className="feedback" aria-live="polite">{message || (isBreak ? 'A new board starts shortly.' : 'Tap the last tile again to undo.')}</p>
              </section>
              <section className="results">
                <div className="results_header"><h2>Found answers</h2><strong>{points} pts</strong></div>
                {found.length ? <ul>{found.map((word) => {
                  const answer = puzzle.answers.find((item) => item.answer === word);
                  return <li key={word}><span>{answer?.display}</span><b>+{scoreWord(word.length) + (word === puzzle.bonus.answer ? 10 : 0)}</b></li>;
                })}</ul> : <p>Your discoveries will appear here.</p>}
                {isBreak && <div className="missed"><h2>Answers you missed</h2>{puzzle.answers.filter((answer) => !found.includes(answer.answer)).length ? <ul>{puzzle.answers.filter((answer) => !found.includes(answer.answer)).map((answer) => <li key={answer.answer}><span>{answer.display}<small>{answer.clue}</small></span></li>)}</ul> : <p>You found them all.</p>}</div>}
                <p className="chart_note">Based on {chart.category}, week {chart.weekNumber}. Scores are stored on this device.</p>
              </section>
            </div>
          </>
        )}
      </Page>
    </>
  );
};

export default ChartSearch;

const Page = styled.main`
  min-height: 80vh;
  padding: 150px max(24px, calc((100vw - 1200px) / 2)) 100px;
  background: #0b0b0b;
  color: #fff;
  font-family: ${Theme.typography.hostGrotesk}, sans-serif;

  .hero { text-align: center; margin-bottom: 60px; }
  .back { display: block; color: #aaa; text-decoration: none; margin-bottom: 36px; font-size: .85rem; }
  .back:hover { color: ${Theme.colorPalette.ttcOrange}; }
  .eyebrow { color: ${Theme.colorPalette.ttcOrange}; font-size: .72rem; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
  h1 { font: 900 clamp(3.2rem, 8vw, 7rem)/.95 'Nohemi', sans-serif; text-transform: uppercase; margin: 18px 0; }
  h1 em { color: ${Theme.colorPalette.ttcOrange}; font-style: normal; }
  .hero p, .results > p { color: #aaa; }
  .topline, .board_header, .results_header { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
  .topline { margin-bottom: 24px; }
  .topline h2 { font-size: 1.4rem; margin-top: 6px; }
  button { font: inherit; cursor: pointer; }
  button:focus-visible, input:focus-visible, a:focus-visible { outline: 2px solid ${Theme.colorPalette.ttcOrange}; outline-offset: 3px; }
  .outline, .rotate { border: 1px solid #555; background: transparent; color: white; border-radius: 30px; padding: 10px 16px; }
  .rotate { border-radius: 8px; font-size: 1.4rem; padding: 4px 12px; }
  .instructions, .unavailable { background: #191919; border: 1px solid #333; border-radius: 12px; padding: 20px; color: #ccc; line-height: 1.7; margin-bottom: 24px; }
  .instructions h2 { color: #fff; font-size: 1.15rem; margin-bottom: 8px; }
  .instructions > p { margin-bottom: 20px; }
  .instruction_grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 32px; }
  .instruction_grid h3 { color: ${Theme.colorPalette.ttcOrange}; font-size: .75rem; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; margin-bottom: 6px; }
  .instruction_grid p { font-size: .9rem; }
  .instruction_grid p + p { margin-top: 8px; }
  .layout { display: grid; grid-template-columns: minmax(0, 480px) minmax(0, 1fr); gap: 48px; align-items: start; }
  .board_panel { border: 1px solid #343434; border-radius: 12px; padding: 22px; background: #171717; }
  .board_header { margin-bottom: 18px; }
  .board_header strong { font-size: 2rem; }
  .board_header span { color: #aaa; font-size: .8rem; }
  .board { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .board button { aspect-ratio: 1; border: 1px solid transparent; border-radius: 7px; background: #282828; color: white; font-size: clamp(1.3rem, 4vw, 2rem); font-weight: 800; }
  .board button:hover:not(:disabled), .board button.selected { background: ${Theme.colorPalette.ttcOrange}; color: #111; }
  .board button:disabled { cursor: default; opacity: .7; }
  .bonus { margin-top: 16px; padding: 14px; border: 1px solid ${Theme.colorPalette.ttcOrange}; border-radius: 8px; background: #2a1b0b; }
  .bonus span { color: ${Theme.colorPalette.ttcOrange}; font-size: .72rem; font-weight: 800; text-transform: uppercase; }
  .bonus p { margin: 7px 0; line-height: 1.4; }
  .bonus small { color: #aaa; }
  .answer_form { display: flex; gap: 8px; margin-top: 16px; }
  .answer_form input { min-width: 0; flex: 1; padding: 12px; background: #111; color: white; border: 1px solid #444; border-radius: 7px; font: inherit; }
  .answer_form button { border: 0; border-radius: 7px; background: ${Theme.colorPalette.ttcOrange}; color: #111; font-weight: 800; padding: 0 16px; }
  .answer_form button:disabled { opacity: .5; cursor: default; }
  .feedback { min-height: 2.5em; margin-top: 10px; color: #aaa; font-size: .8rem; line-height: 1.4; }
  .results_header { border-bottom: 1px solid #333; padding-bottom: 14px; }
  .results h2 { font-size: .9rem; letter-spacing: .1em; text-transform: uppercase; }
  .results_header strong { color: #111; background: ${Theme.colorPalette.ttcOrange}; border-radius: 30px; padding: 6px 12px; font-size: .8rem; }
  .results > p { margin-top: 18px; font-size: .9rem; }
  ul { list-style: none; padding: 0; margin: 0; }
  li { display: flex; justify-content: space-between; gap: 16px; padding: 13px 0; border-bottom: 1px solid #292929; }
  li b { color: ${Theme.colorPalette.ttcOrange}; }
  .missed { margin-top: 40px; }
  .missed h2 { padding-bottom: 14px; border-bottom: 1px solid #333; }
  .missed small { display: block; color: #999; margin-top: 5px; line-height: 1.4; }
  .chart_note { margin-top: 32px !important; color: #777 !important; }
  ${media.mobileLarge`
    padding: 125px 18px 70px;
    .hero { margin-bottom: 40px; }
    .layout { grid-template-columns: 1fr; gap: 36px; }
    .board_panel { padding: 14px; }
    .topline h2 { font-size: 1.1rem; }
    .instruction_grid { grid-template-columns: 1fr; gap: 18px; }
  `}
`;
