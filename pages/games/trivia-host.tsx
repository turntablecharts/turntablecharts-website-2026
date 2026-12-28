import axios from 'axios';
import Head from 'next/head';
import { FormEvent, useState } from 'react';
import styled from 'styled-components';
import Theme from 'constants/Theme';
import media from 'constants/MediaQuery';
import { setQuizOpen } from 'utility/QuizApi/api';

const WRONG_CODE_STATUS = 403;

const TriviaHostPage = () => {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const change = async (isOpen: boolean) => {
    if (!code.trim()) {
      setMessage('Enter the host code.');
      return;
    }
    setIsSaving(true);
    setMessage('');
    try {
      const saved = await setQuizOpen(code.trim(), isOpen);
      setMessage(saved.isOpen ? 'The quiz is open. Everyone can play now.' : 'The quiz is locked. Nobody new can start.');
    } catch (error) {
      const wrongCode = axios.isAxiosError(error) && error.response?.status === WRONG_CODE_STATUS;
      setMessage(wrongCode ? 'That code isn’t right.' : 'That didn’t work. Check your connection and try again.');
    }
    setIsSaving(false);
  };

  const open = (event: FormEvent) => {
    event.preventDefault();
    change(true);
  };

  return (
    <>
      <Head>
        <title>Trivia host | TurnTable Charts</title>
        <meta name="robots" content="noindex" />
      </Head>
      <HostStyling>
        <h1>Trivia host</h1>
        <p>Enter the host code to open the quiz for everyone, or to lock it again.</p>
        <form onSubmit={open}>
          <label htmlFor="host-code">Host code</label>
          <input id="host-code" type="password" inputMode="numeric" autoComplete="off" value={code} onChange={(event) => { setCode(event.target.value); setMessage(''); }} />
          <div className="actions">
            <button type="submit" className="open" disabled={isSaving}>Open the quiz</button>
            <button type="button" disabled={isSaving} onClick={() => change(false)}>Lock the quiz</button>
          </div>
        </form>
        <p className="status" role="status">{isSaving ? 'Saving…' : message}</p>
      </HostStyling>
    </>
  );
};

export default TriviaHostPage;

const { ttcOrange, white } = Theme.colorPalette;

const HostStyling = styled.main`
  min-height: 85vh;
  padding: 144px max(20px, calc((100vw - 480px) / 2)) 80px;
  background: #0b0b0b;
  color: ${white};
  font-family: ${Theme.typography.hostGrotesk}, sans-serif;
  line-height: 1.5;

  h1 { margin-bottom: 16px; font: 900 48px/1 'Nohemi', sans-serif; }
  form { margin-top: 32px; }
  label { display: block; margin-bottom: 8px; font-weight: 600; }
  input { width: 100%; height: 56px; padding: 0 18px; border: 1px solid #6b6b6b; border-radius: 8px; background: #111; color: ${white}; font-size: 20px; }
  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 16px; }
  button { height: 56px; border: 1px solid #6b6b6b; border-radius: 8px; background: none; color: ${white}; font: inherit; font-weight: 700; cursor: pointer; }
  button:disabled { opacity: 0.6; cursor: default; }
  .open { border-color: ${ttcOrange}; background: ${ttcOrange}; color: #111; }
  button:focus-visible, input:focus-visible { outline: 2px solid ${ttcOrange}; outline-offset: 3px; }
  .status { min-height: 28px; margin-top: 20px; font-size: 18px; font-weight: 600; }

  ${media.mobileLarge`
    padding-top: 112px;
  `}
`;
