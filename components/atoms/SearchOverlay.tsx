import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styled, { keyframes } from 'styled-components';
import media from 'constants/MediaQuery';
import { queryClient } from 'lib/react-query';
import { getChartById, getChartCategories } from 'utility/ChartsApi/api';
import { ChartsByCategoryResponse } from 'utility/ChartsApi/types';
import { getNewsByPageNumber } from 'utility/NewsApi/api';
import { NewsSummary } from 'utility/NewsApi/types';
import { createNewsSlug } from 'utility/slug';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const SearchOverlay: React.FC<Props> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [charts, setCharts] = useState<ChartsByCategoryResponse[]>([]);
  const [articles, setArticles] = useState<NewsSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus input, scroll lock & reset on open/close
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      setTimeout(() => inputRef.current?.focus(), 80);
    } else {
      document.body.style.overflow = '';
      setQuery('');
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setLoadError(false);
    setCharts([]);
    setArticles([]);

    const loadSearchData = async () => {
      try {
        const [chartResult, newsResult] = await Promise.allSettled([
          queryClient.fetchQuery('search-chart-categories', () => getChartCategories().then((response) => response.data), {
            staleTime: 300000,
            retry: false,
          }).then(async (data) => {
            if (!Array.isArray(data)) throw new Error('Invalid chart categories response');
            let nextCategory = 0;
            let failed = false;
            const loadNext = async () => {
              while (active && nextCategory < data.length) {
                const category = data[nextCategory++];
                try {
                  const chart = await queryClient.fetchQuery(['search-chart', category.id], async () => {
                    const response = await getChartById(category.id);
                    const result: unknown = response.data;
                    if (result && typeof result === 'object' &&
                      Object.getOwnPropertyDescriptor(result, 'payload')?.value === '') return null;
                    const chart = response.data;
                    if (!chart || !Array.isArray(chart.chartItems) || typeof chart.chartCategoryId !== 'number' ||
                      chart.chartItems.some((item) => !item || typeof item.title !== 'string' || typeof item.artiste !== 'string')) {
                      throw new Error(`Invalid chart response for category ${category.id}`);
                    }
                    return chart;
                  }, { staleTime: 300000, retry: false });
                  if (active && chart) setCharts((previous) => [...previous, chart]);
                } catch (error) {
                  failed = true;
                  console.error('Failed to load a chart for search:', error);
                }
              }
            };
            await Promise.all(Array.from({ length: Math.min(3, data.length) }, loadNext));
            return failed;
          }),
          queryClient.fetchQuery('search-recent-news', async () => {
            const response = await getNewsByPageNumber(1);
            if (!Array.isArray(response.data?.news) ||
              response.data.news.some((article) => !article || typeof article.id !== 'number' || typeof article.title !== 'string')) {
              throw new Error('Invalid news response');
            }
            return response.data.news;
          }, { staleTime: 300000, retry: false }).then((news) => {
            if (active) setArticles(news);
          }),
        ]);

        if (!active) return;
        let failed = false;
        if (chartResult.status === 'fulfilled') {
          failed = chartResult.value;
        } else {
          failed = true;
          console.error('Failed to load chart categories for search:', chartResult.reason);
        }
        if (newsResult.status === 'rejected') {
          failed = true;
          console.error('Failed to load articles for search:', newsResult.reason);
        }
        setLoadError(failed);
      } catch (error) {
        if (active) {
          console.error('Failed to load search data:', error);
          setLoadError(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadSearchData();
    return () => { active = false; };
  }, [isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  const clearQuery = () => {
    setQuery('');
    inputRef.current?.focus();
  };

  const term = query.trim().toLocaleLowerCase();
  const chartMatches = term ? charts.flatMap((chart) =>
    chart.chartItems
      .filter((item) => item.title.toLocaleLowerCase().includes(term) || item.artiste.toLocaleLowerCase().includes(term))
      .map((item) => ({ chart, item }))
  ) : [];
  const articleMatches = term ? articles.filter((article) => article.title.toLocaleLowerCase().includes(term)) : [];
  const hasResults = chartMatches.length > 0 || articleMatches.length > 0;
  const noResults = !!term && !loading && !hasResults && !loadError;

  if (!isOpen) return null;

  return (
    <Backdrop onClick={onClose}>
      <Panel onClick={e => e.stopPropagation()}>

        {/* ── Search bar ── */}
        <SearchBar>
          <SearchIconWrap>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.2"
              strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </SearchIconWrap>

          <Input
            ref={inputRef}
            value={query}
            onChange={handleChange}
            placeholder="Search artists, songs, articles..."
            aria-label="Search artists, songs and articles"
            autoComplete="off"
            spellCheck={false}
          />

          {query && (
            <ClearBtn onClick={clearQuery} aria-label="Clear search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </ClearBtn>
          )}

          <CancelBtn onClick={onClose}>Cancel</CancelBtn>
        </SearchBar>

        {/* ── Results ── */}
        <Results>
          {!query && (
            <Hint>Search the latest charts and 12 most recent articles.</Hint>
          )}

          {term && loading && (
            <LoadingState>
              <Spinner />
              <span>Searching…</span>
            </LoadingState>
          )}

          {noResults && (
            <EmptyState>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.5"
                strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <p>No chart or article matches for <strong>&quot;{query}&quot;</strong></p>
              <span>Try a different term. Search covers the latest charts and 12 most recent articles.</span>
            </EmptyState>
          )}

          {term && loadError && (
            <Hint>Some charts or articles could not be loaded. Results may be incomplete; reopen search to retry.</Hint>
          )}
          {chartMatches.length > 0 && (
            <Section>
              <SectionLabel>CHART RESULTS</SectionLabel>
              {chartMatches.map(({ chart, item }) => (
                <Link key={`${chart.chartCategoryId}-${item.id}`} href={`/charts/${chart.chartCategoryId}`} passHref>
                  <ResultLink onClick={onClose}>
                    <ResultText>{item.title} — {item.artiste}<ResultDetail>{chart.category} · #{item.rank}</ResultDetail></ResultText>
                  </ResultLink>
                </Link>
              ))}
            </Section>
          )}

          {articleMatches.length > 0 && (
            <Section>
              <SectionLabel>RECENT ARTICLES</SectionLabel>
              {articleMatches.map((article) => (
                <Link key={article.id} href={`/news/${createNewsSlug(article.id, article.title)}`} passHref>
                  <ResultLink onClick={onClose}>
                    <ResultText>{article.title}<ResultDetail>Read article</ResultDetail></ResultText>
                  </ResultLink>
                </Link>
              ))}
            </Section>
          )}

        </Results>
      </Panel>
    </Backdrop>
  );
};

export default SearchOverlay;

/* ── Animations ── */
const fadeIn = keyframes`from { opacity: 0; } to { opacity: 1; }`;
const slideDown = keyframes`
  from { opacity: 0; transform: translateY(-24px); }
  to   { opacity: 1; transform: translateY(0); }
`;
const spin = keyframes`to { transform: rotate(360deg); }`;

/* ── Styled components ── */
const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: rgba(0, 0, 0, 0.82);
  backdrop-filter: blur(8px);
  animation: ${fadeIn} 0.18s ease;
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const Panel = styled.div`
  width: 100%;
  max-width: 720px;
  background: #111;
  border-bottom-left-radius: 20px;
  border-bottom-right-radius: 20px;
  padding: 80px 32px 32px; /* top padding clears fixed navbar */
  animation: ${slideDown} 0.22s ease;
  max-height: 90vh;
  display: flex;
  flex-direction: column;

  ${media.tablet`
    max-width: 100%;
    border-radius: 0;
    padding: 72px 20px 24px;
  `}
`;

const SearchBar = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  background: #1e1e1e;
  border-radius: 12px;
  padding: 0 16px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  margin-bottom: 28px;
  flex-shrink: 0;
`;

const SearchIconWrap = styled.div`
  color: rgba(255, 255, 255, 0.4);
  display: flex;
  align-items: center;
  flex-shrink: 0;
`;

const Input = styled.input`
  flex: 1;
  background: none;
  border: none;
  outline: none;
  color: white;
  font-size: 1.05rem;
  font-family: 'Work Sans', sans-serif;
  font-weight: 400;
  padding: 14px 0;

  &::placeholder {
    color: rgba(255, 255, 255, 0.3);
  }
`;

const ClearBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(255, 255, 255, 0.4);
  display: flex;
  align-items: center;
  padding: 4px;
  border-radius: 50%;
  transition: color 0.2s;
  flex-shrink: 0;

  &:hover { color: white; }
`;

const CancelBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  color: rgba(255, 255, 255, 0.5);
  font-family: 'Work Sans', sans-serif;
  font-size: 0.9rem;
  font-weight: 500;
  padding: 4px 0 4px 8px;
  white-space: nowrap;
  flex-shrink: 0;
  border-left: 1px solid rgba(255, 255, 255, 0.1);
  transition: color 0.2s;

  &:hover { color: white; }
`;

const Results = styled.div`
  overflow-y: auto;
  flex: 1;
`;

const Hint = styled.p`
  color: rgba(255, 255, 255, 0.3);
  font-family: 'Work Sans', sans-serif;
  font-size: 0.9rem;
  text-align: center;
  margin-top: 40px;
`;

const LoadingState = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px 0;
  color: rgba(255, 255, 255, 0.4);
  font-family: 'Work Sans', sans-serif;
  font-size: 0.9rem;
`;

const Spinner = styled.div`
  width: 20px;
  height: 20px;
  border: 2px solid rgba(241, 146, 12, 0.25);
  border-top-color: #F1920C;
  border-radius: 50%;
  animation: ${spin} 0.7s linear infinite;
`;

const EmptyState = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 48px 0;
  color: rgba(255, 255, 255, 0.3);
  font-family: 'Work Sans', sans-serif;
  text-align: center;

  p {
    font-size: 1rem;
    color: rgba(255, 255, 255, 0.6);
    strong { color: white; }
  }

  span {
    font-size: 0.85rem;
  }
`;

const Section = styled.div`
  margin-bottom: 28px;
`;

const SectionLabel = styled.p`
  font-family: 'Work Sans', sans-serif;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 2.5px;
  color: #F1920C;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
`;

const ResultLink = styled.a`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 8px;
  border-radius: 8px;
  cursor: pointer;
  text-decoration: none;
  transition: background 0.15s;

  &:hover {
    background: rgba(255, 255, 255, 0.05);
  }
`;

const ResultText = styled.span`
  font-family: 'Work Sans', sans-serif;
  font-size: 0.95rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.85);
`;

const ResultDetail = styled.span`
  display: block;
  margin-top: 4px;
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.5);
`;
