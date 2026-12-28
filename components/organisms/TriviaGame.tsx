import axios from 'axios';
import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from 'react-query';
import styled from 'styled-components';
import TriviaLeaderboard from 'components/molecules/TriviaLeaderboard';
import TriviaRecord from 'components/molecules/TriviaRecord';
import Theme from 'constants/Theme';
import media from 'constants/MediaQuery';
import { getQuizQuestions, submitQuizAnswers } from 'utility/QuizApi/api';
import { QuizAnswer, QuizOption, QuizQuestion, QuizResult } from 'utility/QuizApi/types';
import { formatSeconds } from 'utility/helpers';

type Screen = 'start' | 'question' | 'saving' | 'taken' | 'failed' | 'outdated' | 'result' | 'leaderboard';

const MAX_NAME_LENGTH = 100;
const LOCKED_STATUS = 423;
const MAX_RETRIES = 3;
const NEXT_QUESTION_DELAY_MS = 500;
const TICK_MS = 100;

const isLocked = (error: unknown) => axios.isAxiosError(error) && error.response?.status === LOCKED_STATUS;

const optionsOf = (question: QuizQuestion): { letter: QuizOption; text: string }[] => [
  { letter: 'A', text: question.optionA },
  { letter: 'B', text: question.optionB },
  { letter: 'C', text: question.optionC },
  { letter: 'D', text: question.optionD },
];

const TriviaGame = () => {
  const queryClient = useQueryClient();
  const { data, error, isLoading, isError, isFetching, refetch } = useQuery('quiz-questions', getQuizQuestions, {
    refetchOnWindowFocus: false,
    retry: (failures, reason) => !isLocked(reason) && failures < MAX_RETRIES,
  });
  const locked = isLocked(error);
  const opensAt = axios.isAxiosError(error) ? (error.response?.data as { opensAt?: string } | undefined)?.opensAt : undefined;

  const [screen, setScreen] = useState<Screen>('start');
  const [name, setName] = useState('');
  const [newName, setNewName] = useState('');
  const [nameError, setNameError] = useState('');
  // Fixed when the quiz starts, so a refetch can't change the questions mid-game.
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [picked, setPicked] = useState<QuizOption | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<QuizResult | null>(null);

  const startedAt = useRef(0);
  const answered = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const index = answers.length;
  const question = questions[index];
  const isQuestion = screen === 'question' && !!question;
  const total = questions.length || data?.length || 0;

  // Each new question restarts the clock.
  useEffect(() => {
    if (!isQuestion) return;
    startedAt.current = performance.now();
    answered.current = false;
    setElapsed(0);
    setPicked(null);
  }, [isQuestion, index]);

  useEffect(() => {
    if (!isQuestion || picked) return;
    const timer = window.setInterval(() => setElapsed(performance.now() - startedAt.current), TICK_MS);
    return () => window.clearInterval(timer);
  }, [isQuestion, index, picked]);

  // Move focus with the content so keyboard and screen reader users follow along.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [screen, index]);

  const save = async (playerName: string, finalAnswers: QuizAnswer[]) => {
    setScreen('saving');
    try {
      const saved = await submitQuizAnswers({ playerName, answers: finalAnswers });
      setResult(saved);
      setScreen('result');
      queryClient.invalidateQueries('quiz-leaderboard');
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      if (status === 409) setScreen('taken');
      else if (status === 400) setScreen('outdated');
      else setScreen('failed');
    }
  };

  const start = (event: FormEvent) => {
    event.preventDefault();
    if (!data?.length) return;
    const playerName = name.trim();
    if (!playerName) {
      setNameError('Enter your name to start.');
      return;
    }
    setName(playerName);
    setQuestions(data);
    setAnswers([]);
    setScreen('question');
  };

  const pick = (selectedOption: QuizOption) => {
    if (answered.current) return;
    answered.current = true;
    const timeTakenMs = Math.max(1, Math.round(performance.now() - startedAt.current));
    setElapsed(timeTakenMs);
    setPicked(selectedOption);

    const nextAnswers = [...answers, { questionId: question.id, selectedOption, timeTakenMs }];
    window.setTimeout(() => {
      setAnswers(nextAnswers);
      if (nextAnswers.length === questions.length) save(name, nextAnswers);
    }, NEXT_QUESTION_DELAY_MS);
  };

  const rename = (event: FormEvent) => {
    event.preventDefault();
    const playerName = newName.trim();
    if (!playerName) {
      setNameError('Enter a new name.');
      return;
    }
    setName(playerName);
    setNewName('');
    save(playerName, answers);
  };

  const startAgain = () => {
    setQuestions([]);
    setAnswers([]);
    setScreen('start');
    refetch();
  };

  const renderStartForm = () => {
    if (isLoading) return <p className="notice" role="status">Loading the questions…</p>;
    if (locked) {
      return (
        <div className="notice">
          <p className="opens">{opensAt ? `The quiz opens at ${opensAt}` : 'The quiz isn’t open yet'}</p>
          <button type="button" className="cta" disabled={isFetching} onClick={() => refetch()}>{isFetching ? 'Checking…' : 'Check if it’s open'}</button>
        </div>
      );
    }
    if (isError) {
      return (
        <div className="notice" role="alert">
          <p>The quiz couldn’t load. Check your connection and try again.</p>
          <button type="button" className="cta" onClick={() => refetch()}>Try again</button>
        </div>
      );
    }
    if (!data?.length) return <p className="notice">There’s no quiz running right now. Check back soon.</p>;

    return (
      <>
        <form onSubmit={start} noValidate>
          <label htmlFor="trivia-name">Your name</label>
          <div className="field">
            <input
              id="trivia-name"
              type="text"
              maxLength={MAX_NAME_LENGTH}
              autoComplete="nickname"
              placeholder="Shown on the leaderboard"
              value={name}
              aria-describedby="trivia-name-error"
              onChange={(event) => { setName(event.target.value); setNameError(''); }}
            />
            <button type="submit" className="cta">Start quiz</button>
          </div>
          <p id="trivia-name-error" className="error" role="alert">{nameError}</p>
        </form>
        <p className="hint">The clock starts with the first question.</p>
      </>
    );
  };

  const quickest = Math.min(...answers.map((answer) => answer.timeTakenMs));
  const slowest = Math.max(...answers.map((answer) => answer.timeTakenMs));

  return (
    <GameStyling>
      {(screen === 'start' || isQuestion) && (
        <div className="play">
          <div className="content">
            {screen === 'start' ? (
              <>
                <h1 className="title" ref={heading} tabIndex={-1}>TurnTable<br /><em>Trivia</em></h1>
                <p className="intro"><strong>How well do you know NG music?</strong><br />Test your knowledge. Claim a spot on the leaderboard. Fastest correct answers win!</p>
                {renderStartForm()}
                {!locked && <button type="button" className="text_button" onClick={() => setScreen('leaderboard')}>See the leaderboard →</button>}
              </>
            ) : (
              <>
                <p className="progress">Question {index + 1} of {total}</p>
                <h1 className="question" ref={heading} tabIndex={-1}>{question.question}</h1>
                <div className="options">
                  {optionsOf(question).map(({ letter, text }) => (
                    <button key={`${question.id}-${letter}`} type="button" className={picked === letter ? 'option picked' : 'option'} aria-pressed={picked === letter} onClick={() => pick(letter)}>
                      <b>{letter}</b><span>{text}</span>
                    </button>
                  ))}
                </div>
                <p className="hint">Your first tap is your final answer.</p>
              </>
            )}
          </div>
          {total > 0 && (
            <div className="record">
              <TriviaRecord
                total={total}
                answered={picked ? index + 1 : index}
                playing={isQuestion}
                value={isQuestion ? (elapsed / 1000).toFixed(1) : String(total)}
                caption={isQuestion ? 'seconds' : total === 1 ? 'question' : 'questions'}
              />
            </div>
          )}
        </div>
      )}

      {screen === 'saving' && (
        <div className="narrow" role="status"><h1 className="message" ref={heading} tabIndex={-1}>Saving your score…</h1></div>
      )}

      {screen === 'taken' && (
        <div className="narrow">
          <h1 className="message" ref={heading} tabIndex={-1}>That name<br />is taken</h1>
          <p className="intro">Someone called {name} has already played. Pick another name to save your score. Your answers and time are safe.</p>
          <form onSubmit={rename} noValidate>
            <label htmlFor="trivia-new-name">New name</label>
            <div className="field">
              <input
                id="trivia-new-name"
                type="text"
                maxLength={MAX_NAME_LENGTH}
                value={newName}
                aria-describedby="trivia-new-name-error"
                onChange={(event) => { setNewName(event.target.value); setNameError(''); }}
              />
              <button type="submit" className="cta">Save my score</button>
            </div>
            <p id="trivia-new-name-error" className="error" role="alert">{nameError}</p>
          </form>
        </div>
      )}

      {screen === 'failed' && (
        <div className="narrow">
          <h1 className="message" ref={heading} tabIndex={-1}>Score not saved</h1>
          <p className="intro">We couldn’t reach the server. Your answers and time are still here, so keep this page open and try again.</p>
          <div className="actions"><button type="button" className="cta" onClick={() => save(name, answers)}>Try again</button></div>
        </div>
      )}

      {screen === 'outdated' && (
        <div className="narrow">
          <h1 className="message" ref={heading} tabIndex={-1}>The quiz changed</h1>
          <p className="intro">The questions were updated while you were playing, so this score couldn’t be saved. You can play the new version with the same name.</p>
          <div className="actions"><button type="button" className="cta" onClick={startAgain}>Start again</button></div>
        </div>
      )}

      {screen === 'result' && result && (
        <div className="result">
          <div>
            <p className="greeting">Nice one, {result.playerName}. You got</p>
            <h1 className={result.totalAnswers > 9 ? 'score long' : 'score'} ref={heading} tabIndex={-1} aria-label={`${result.correctAnswers} out of ${result.totalAnswers}`}><em>{result.correctAnswers}</em>/{result.totalAnswers}</h1>
            <p className="summary">You’re <strong>number {result.rank}</strong> on the leaderboard, with a total time of <strong>{formatSeconds(result.totalTimeMs)}</strong>.</p>
            <div className="actions">
              <button type="button" className="cta" onClick={() => setScreen('leaderboard')}>See the leaderboard</button>
              <Link href="/games"><a className="secondary">More games</a></Link>
            </div>
          </div>
          <section>
            <h2>Time per question</h2>
            <ol>
              {answers.map((answer, position) => (
                <li key={answer.questionId}>
                  <span>{position + 1}</span>
                  <div className="track"><div className={answer.timeTakenMs === quickest ? 'bar quickest' : 'bar'} style={{ width: `${(answer.timeTakenMs / slowest) * 100}%` }} /></div>
                  <b>{formatSeconds(answer.timeTakenMs)}</b>
                </li>
              ))}
            </ol>
            <p className="hint">Your quickest answer is in orange.</p>
          </section>
        </div>
      )}

      {screen === 'leaderboard' && (
        <>
          <div className="board_header">
            <div>
              <h1 className="board_title" ref={heading} tabIndex={-1}>Leaderboard</h1>
              <p>Most correct answers first. Ties go to the fastest.</p>
            </div>
            {!result && <button type="button" className="cta" onClick={() => setScreen('start')}>Play the quiz</button>}
          </div>
          <TriviaLeaderboard result={result} />
        </>
      )}
    </GameStyling>
  );
};

export default TriviaGame;

const { ttcOrange, white } = Theme.colorPalette;

const GameStyling = styled.main`
  min-height: 85vh;
  padding: 144px max(40px, calc((100vw - 1080px) / 2)) 80px;
  background: #0b0b0b;
  color: ${white};
  font-family: ${Theme.typography.hostGrotesk}, sans-serif;
  line-height: 1.5;

  button { font: inherit; cursor: pointer; }
  button:focus-visible, input:focus-visible, a:focus-visible { outline: 2px solid ${ttcOrange}; outline-offset: 3px; }
  h1 { font-family: 'Nohemi', sans-serif; font-weight: 900; overflow-wrap: break-word; }
  h1:focus { outline: none; }
  em { color: ${ttcOrange}; font-style: normal; }

  .play { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 72px; align-items: center; }
  .title { font-size: min(7.8vw, 100px); line-height: 0.9; letter-spacing: -0.01em; text-transform: uppercase; }
  .intro { max-width: 520px; margin-top: 24px; color: #c4c4c4; font-size: 18px; overflow-wrap: break-word; }
  .intro strong { color: ${white}; }
  .hint { margin-top: 20px; color: #aaa; font-size: 14px; }
  .notice { margin-top: 36px; color: #c4c4c4; }
  .notice .cta { margin-top: 16px; }
  .opens { color: ${white}; font-size: 28px; font-weight: 700; line-height: 1.2; }

  form { max-width: 620px; margin-top: 36px; }
  .content form { max-width: 520px; }
  form + .hint { margin-top: 8px; }
  label { display: block; margin-bottom: 8px; font-weight: 600; }
  .field, .actions { display: flex; flex-wrap: wrap; gap: 10px; }
  .actions { margin-top: 32px; }
  input {
    flex: 1 1 260px;
    min-width: 0;
    height: 56px;
    padding: 0 18px;
    border: 1px solid #6b6b6b;
    border-radius: 8px;
    background: #111;
    color: ${white};
  }
  .error { min-height: 24px; margin-top: 8px; color: #ffb454; font-size: 14px; }

  .cta, .secondary { height: 56px; padding: 0 32px; border-radius: 8px; }
  .cta { border: 0; background: ${ttcOrange}; color: #111; font-weight: 800; }
  .cta:hover { background: #ffa92e; }
  .secondary { display: flex; align-items: center; border: 1px solid #6b6b6b; font-weight: 700; }
  .secondary:hover { border-color: ${ttcOrange}; }
  .text_button { min-height: 44px; margin-top: 20px; border: 0; background: none; color: ${ttcOrange}; font-weight: 700; }

  .progress { margin-bottom: 16px; color: ${ttcOrange}; font-weight: 700; }
  .question { font-size: clamp(28px, 3.7vw, 46px); font-weight: 700; line-height: 1.12; text-wrap: balance; }
  .options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-top: 36px; }
  .option {
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: 76px;
    padding: 14px 18px;
    border: 1px solid #4a4a4a;
    border-radius: 12px;
    background: #171717;
    color: ${white};
    font-size: 18px;
    font-weight: 600;
    text-align: left;
  }
  .option span { min-width: 0; overflow-wrap: anywhere; }
  .option b { flex: none; width: 24px; color: ${ttcOrange}; font: 900 24px/1 'Nohemi', sans-serif; }
  @media (hover: hover) { .option:hover { border-color: ${ttcOrange}; } }
  .option.picked { border-color: ${ttcOrange}; background: ${ttcOrange}; color: #111; }
  .option.picked b { color: #111; }

  .narrow { max-width: 620px; margin: 40px auto 0; }
  .message { font-size: clamp(44px, 6.4vw, 76px); line-height: 0.95; text-transform: uppercase; }

  .result { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 80px; align-items: center; }
  .greeting { font-size: 20px; font-weight: 600; overflow-wrap: anywhere; }
  .score { margin-top: 28px; font-size: clamp(120px, 19vw, 230px); line-height: 0.86; letter-spacing: -0.02em; white-space: nowrap; }
  .score.long { font-size: clamp(84px, 12vw, 150px); }
  .summary { margin-top: 24px; color: #c4c4c4; font-size: 20px; text-wrap: balance; }
  .summary strong { color: ${white}; }
  h2 { margin-bottom: 20px; font: 700 24px/1.3 'Nohemi', sans-serif; }
  ol { display: grid; gap: 16px; list-style: none; }
  li { display: flex; align-items: center; gap: 16px; font-variant-numeric: tabular-nums; }
  li > span { flex: none; width: 24px; color: #aaa; }
  li b { flex: none; min-width: 52px; font-weight: 600; text-align: right; }
  .track { flex: 1; min-width: 0; height: 12px; border-radius: 6px; background: #232323; }
  .bar { height: 100%; border-radius: 6px; background: #8b8b8b; }
  .bar.quickest { background: ${ttcOrange}; }

  .board_header { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 24px; }
  .board_header p { margin-top: 16px; color: #c4c4c4; }
  .board_title { font-size: clamp(42px, 7.4vw, 92px); line-height: 0.9; text-transform: uppercase; }

  ${media.smallDesktop`
    .play { gap: 40px; }
  `}

  ${media.mobileLarge`
    padding: 98px 20px 56px;
    .play { grid-template-columns: minmax(0, 1fr); gap: 28px; }
    .title { font-size: min(14.5vw, 100px); }
    .record { order: -1; }
    .options { grid-template-columns: minmax(0, 1fr); gap: 10px; }
    .result { grid-template-columns: minmax(0, 1fr); gap: 40px; }
    .cta { flex: 1 1 100%; }
  `}
`;
