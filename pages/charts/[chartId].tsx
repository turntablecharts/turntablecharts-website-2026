/* eslint-disable @next/next/no-img-element */
import Typography from 'components/atoms/typography';
import { GetStaticProps, GetStaticPaths } from 'next';
import Head from 'next/head';
import React, { useEffect } from 'react';
import styled from 'styled-components';
import { parse, format, getWeek, startOfWeek, endOfWeek, addWeeks, subWeeks } from 'date-fns';
import Theme from 'constants/Theme';
import { getChartById, getChartByIdAndWeekNumber, getChartCategories } from 'utility/ChartsApi/api';
import { ChartsByCategoryResponse } from 'utility/ChartsApi/types';
import { resolveUserTypeToTableData } from 'utility/helpers';
import RankPlusTrend from 'components/atoms/RankPlusTrend';
import SongEntry from 'components/molecules/SongEntry';
import NewEntryIcon from 'assets/icons/newEntry.svg';
import LeftArrow from 'assets/icons/left.svg';
import PlayIcon from 'assets/icons/play.svg';
import CancelIcon from 'assets/icons/cancel.svg';
import { TableContentLayout } from 'components/organisms/TableLayout';
import MyDatePicker from 'components/atoms/datePicker';
import media from 'constants/MediaQuery';
import { headingMixin } from 'constants/mixins';

const CHART_HEADER = {
  rank: {
    key: 'rank',
    label: 'Rank',
    active: true,
  },
  entry: {
    key: 'entry',
    label: 'Entry',
    active: true,
  },
  lastWeek: {
    key: 'lastWeek',
    label: (
      <span className="spantitle" title="Last week">
        Last Wk
      </span>
    ),
    active: true,
  },
  weeksOnChart: {
    key: 'weeksOnChart',
    label: (
      <span className="spantitle" title="Weeks on chart">
        WoC
      </span>
    ),
    active: true,
  },
  peak: {
    key: 'peak',
    label: 'Peak',
    active: true,
  },
  play: {
    key: 'play',
    label: '',
    active: true,
  },
};

const YEAR_END_CHART_HEADER = {
  ...CHART_HEADER,
  lastWeek: {
    ...CHART_HEADER.lastWeek,
    label: (
      <span className="spantitle" title="Last year">
        Last Yr
      </span>
    ),
  },
};

export const getStaticProps: GetStaticProps = async (context) => {
  const chartId = context.params?.chartId;

  try {
    const response = await getChartById(chartId as string);

    if (response.data) {
      let isYearEnd = /end of the year|year.end/i.test(response.data.category || '');
      try {
        const categories = await getChartCategories();
        const category = categories.data.find((item) => item.id === response.data.chartCategoryId);
        if (category) {
          isYearEnd = /^year[\s-]*end charts$/i.test(category.heading.trim());
        }
      } catch (error) {
        console.error('Unable to load chart categories:', error);
      }

      return {
        props: {
          chartData: response.data,
          isYearEnd,
        },
        revalidate: 1800,
      };
    }
  } catch (e) {
    return {
      props: {
        chartData: [],
      },
      revalidate: 10,
    };
  }

  return {
    notFound: true,
    revalidate: 1800,
  };
};

export const getStaticPaths: GetStaticPaths = async () => {
  return {
    paths: [],
    fallback: 'blocking',
  };
};

const colourLastWords = (title: string) => {
  const words = title.trim().split(/\s+/);
  if (words.length <= 2) {
    return <span style={{ color: Theme.colorPalette.ttcOrange, display: 'block' }}>{title}</span>;
  }
  const coloured = words.slice(-2).join(' ');
  const rest = words.slice(0, -2).join(' ');
  return (
    <>
      <span style={{ display: 'block' }}>{rest}</span>
      <span style={{ color: Theme.colorPalette.ttcOrange, display: 'block' }}>{coloured}</span>
    </>
  );
};

const getDateByWeekIndex = (index: string, year: number) => {
  return new Date(
    parse(index, 'I', new Date(year, 5, 1), {
      weekStartsOn: 5,
    }),
  );
};

const SingleChartPage: React.FC<{
  chartData: ChartsByCategoryResponse;
  isYearEnd?: boolean;
}> = ({ chartData, isYearEnd = false }) => {
  const [value] = React.useState<Date | null>(
    chartData.weekNumber ? getDateByWeekIndex(chartData.weekNumber?.toString(), new Date(chartData.dateCreated).getFullYear()) : new Date(),
  );

  const [changedWeek, setChangedWeek] = React.useState<{ year: number; week: number }>();
  const [requestedWeek, setRequestedWeek] = React.useState<{ year: number; week: number; categoryId: number }>();
  const [changedWeekChart, setChangedWeekChart] = React.useState<ChartsByCategoryResponse>();
  const [weekLoading, setWeekLoading] = React.useState(false);
  const [yearChart, setYearChart] = React.useState<ChartsByCategoryResponse>();
  const [requestedYear, setRequestedYear] = React.useState<{ year: number; categoryId: number }>();
  const [yearLoading, setYearLoading] = React.useState(false);
  const [chartError, setChartError] = React.useState('');

  useEffect(() => {
    setChangedWeek(undefined);
    setChangedWeekChart(undefined);
    setRequestedWeek(undefined);
    setWeekLoading(false);
    setYearChart(undefined);
    setRequestedYear(undefined);
    setYearLoading(false);
    setChartError('');
  }, [chartData]);

  useEffect(() => {
    if (isYearEnd || !requestedWeek || requestedWeek.categoryId !== chartData.chartCategoryId) return;

    let active = true;
    setWeekLoading(true);
    setChartError('');
    getChartByIdAndWeekNumber(chartData.chartCategoryId, requestedWeek.week, requestedWeek.year)
      .then(({ data }) => {
        if (!active) return;
        if (!data || !Array.isArray(data.chartItems)) {
          setChartError('No chart is available for the selected week.');
          return;
        }
        setChangedWeekChart(data);
        setChangedWeek({ week: requestedWeek.week, year: requestedWeek.year });
      })
      .catch((error) => {
        if (!active) return;
        console.error('Unable to load weekly chart:', error);
        setChartError('Unable to load the chart for the selected week. Please try again.');
      })
      .finally(() => {
        if (active) setWeekLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isYearEnd, requestedWeek, chartData.chartCategoryId]);

  useEffect(() => {
    if (!isYearEnd || requestedYear === undefined || requestedYear.categoryId !== chartData.chartCategoryId) return;

    let active = true;
    setYearLoading(true);
    setChartError('');
    const year = requestedYear.year;
    const fetchYear = () => getChartByIdAndWeekNumber(chartData.chartCategoryId, chartData.weekNumber, year);
    fetchYear()
      .catch(() => fetchYear())
      .then(({ data }) => {
        if (!active) return;
        if (!data || !Array.isArray(data.chartItems) || new Date(data.dateCreated).getFullYear() !== year) {
          setChartError(`No chart is available for ${year}.`);
          return;
        }
        setYearChart(data);
      })
      .catch((error) => {
        if (!active) return;
        console.error('Unable to load year-end chart:', error);
        setChartError(`Unable to load the chart for ${year}. Please try again.`);
      })
      .finally(() => {
        if (active) setYearLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isYearEnd, requestedYear, chartData.chartCategoryId, chartData.weekNumber]);

  const currentChart = (isYearEnd ? (yearChart?.chartCategoryId === chartData.chartCategoryId ? yearChart : undefined) : (changedWeekChart?.chartCategoryId === chartData.chartCategoryId ? changedWeekChart : undefined)) || chartData;
  const currentYear = new Date(currentChart.dateCreated).getFullYear();
  const latestYear = new Date(chartData.dateCreated).getFullYear();

  const selectYear = (year: number) => {
    if (year === currentYear || year > latestYear || year < 1900 || yearLoading) return;
    setChartError('');
    setRequestedYear({ year, categoryId: chartData.chartCategoryId });
  };

  const handleChange = (newValue: Date | null) => {
    if (newValue && !isNaN(newValue.getTime()) && !weekLoading) {
      setChartError('');
      setRequestedWeek({ year: newValue.getFullYear(), week: getWeek(newValue, { weekStartsOn: 5 }), categoryId: chartData.chartCategoryId });
    }
  };

  // Current date being displayed in the picker
  const currentDisplayDate = changedWeek
    ? getDateByWeekIndex(changedWeek.week.toString(), changedWeek.year)
    : value!;

  const handlePrevWeek = () => {
    const prev = subWeeks(currentDisplayDate, 1);
    handleChange(prev);
  };

  const canGoNext = currentDisplayDate < (value ?? new Date());
  const handleNextWeek = () => {
    if (!canGoNext) return;
    const next = addWeeks(currentDisplayDate, 1);
    handleChange(next);
  };

  const chartItems = currentChart.chartItems ?? [];
  const videosToPlay = chartItems.slice(0, 10);
  const videoToPlayIds = videosToPlay.map((video) => {
    if (!video.musicLink.includes('youtube')) return '';
    if (!video.musicLink.includes('v=')) return '';
    return video.musicLink.split('v=')[1].split('&')[0];
  });

  const [vidToPlay, setVidToPlay] = React.useState<string | null>(null);
  const [modalOpen, setModalOpen] = React.useState(false);

  const handlePlaySong = (url: string) => {
    setVidToPlay(url);
    setModalOpen(true);
  };

  const tableData = resolveUserTypeToTableData(
    [...chartItems].sort((a, b) => a.rank - b.rank),
    (cur) => ({
      rank: (
        <div className="center">
          <RankPlusTrend song={cur} />
        </div>
      ),
      entry: <SongEntry song={cur} setVid={handlePlaySong} />,
      lastWeek: <div className="center">{cur.lastPosition > 0 ? cur.lastPosition : cur.lastPosition < 0 ? '*' : <NewEntryIcon />}</div>,
      weeksOnChart: <div className="center">{cur.weeksOnChart}</div>,
      peak: <div className="center">{cur.highestPosition}</div>,
      play: (
        <div className="center">
          <button
            className="play_btn"
            onClick={() => {
              const vidID = cur.musicLink.split('v=')[1]?.split('&')[0];
              if (vidID) handlePlaySong(`https://www.youtube.com/embed/${vidID}?playsinline=1&rel=0`);
            }}
          >
            <PlayIcon />
          </button>
        </div>
      ),
    }),
  );

  return (
    <SingleChartPageStyling>
      <Head>
        <title>{`TurnTable Charts | ${currentChart.category}`}</title>
        <meta name="description" content={`TurnTable Charts | ${currentChart.category}`} />
      </Head>
      <div className="page_header">
        <Typography.Heading fontType="Nohemi" level={1} weight="black" className='heading'>
          {colourLastWords(currentChart.category)}
        </Typography.Heading>
        {isYearEnd && currentChart.weekNumber ? (
          <>
            <div className="date_wrapper">
              <button type="button" className="arrow_btn" onClick={() => selectYear(currentYear - 1)} disabled={yearLoading || currentYear <= 1900} aria-label="Previous year">
                <LeftArrow />
              </button>
              <div className="date_container year_container">
                <MyDatePicker
                  yearOnly
                  disabled={yearLoading}
                  mostRecentWeek={new Date(latestYear, 11, 31)}
                  value={new Date(currentYear, 0, 1)}
                  handleChange={(date) => {
                    if (date && !isNaN(date.getTime())) selectYear(date.getFullYear());
                  }}
                />
                <Typography.Text style={{ color: Theme.colorPalette.white }} fontType="WorkSans" level="large" weight="semiBold">
                  {currentYear}
                </Typography.Text>
              </div>
              <button type="button" className="arrow_btn arrow_right" onClick={() => selectYear(currentYear + 1)} disabled={yearLoading || currentYear >= latestYear} aria-label="Next year">
                <LeftArrow />
              </button>
            </div>
          </>
        ) : !isYearEnd && currentChart.weekNumber ? (
          <div className="date_wrapper">
            <button type="button" className="arrow_btn arrow_left" onClick={handlePrevWeek} disabled={weekLoading} aria-label="Previous week">
              <LeftArrow />
            </button>
            <div className="date_container">
              <MyDatePicker
                disabled={weekLoading}
                mostRecentWeek={value}
                value={changedWeek ? getDateByWeekIndex(changedWeek.week.toString(), changedWeek.year) : value}
                handleChange={handleChange}
              />
              <Typography.Text style={{ color: Theme.colorPalette.white }} fontType="WorkSans" level="large" weight="semiBold">
                {changedWeek
                  ? `${format(
                    startOfWeek(getDateByWeekIndex(changedWeek.week.toString(), changedWeek.year), {
                      weekStartsOn: 5,
                    }),
                    'MMM do',
                  )} - ${format(
                    endOfWeek(getDateByWeekIndex(changedWeek.week.toString(), changedWeek.year), {
                      weekStartsOn: 5,
                    }),
                    'MMM do, yyyy',
                  )}`
                  : `${format(startOfWeek(value!, { weekStartsOn: 5 }), 'MMM do')} - ${format(endOfWeek(value!, { weekStartsOn: 5 }), 'MMM do, yyyy')}`}
              </Typography.Text>

            </div>
            <button type="button" className="arrow_btn arrow_right" onClick={handleNextWeek} disabled={weekLoading || !canGoNext} aria-label="Next week">
              <LeftArrow />
            </button>
          </div>
        ) : null}
      </div>
      {chartError && (
        <div className="chart_notice">
          <div className="chart_notice_message" role="alert">{chartError}</div>
          <button type="button" className="chart_notice_close" onClick={() => setChartError('')} aria-label="Dismiss chart notification">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
      )}
      {/* Video Modal */}
      {modalOpen && vidToPlay && (
        <div className="video_modal_overlay" onClick={() => setModalOpen(false)}>
          <div className="video_modal_wrapper" onClick={(e) => e.stopPropagation()}>
            <button className="modal_close" onClick={() => setModalOpen(false)}>
              <CancelIcon />
            </button>
            <div className="video_modal">
              <iframe
                src={vidToPlay}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
      <div className="page_table">
        {yearLoading || weekLoading ? <div className="chart_spinner" role="status" aria-label="Loading chart" /> : <TableContentLayout columns={isYearEnd ? YEAR_END_CHART_HEADER : CHART_HEADER} data={tableData} />}
      </div>
    </SingleChartPageStyling>
  );
};

const SingleChartPageStyling = styled.div`
  max-width: 1280px;
  width: 95%;
  margin: 0 auto;

  .chart_notice {
    position: fixed;
    right: 24px;
    bottom: max(24px, env(safe-area-inset-bottom));
    z-index: 1200;
    display: flex;
    align-items: flex-start;
    gap: 16px;
    width: min(400px, calc(100vw - 32px));
    padding: 16px 16px 16px 18px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-left: 3px solid ${Theme.colorPalette.ttcYellow};
    border-radius: 8px;
    background: ${Theme.colorPalette.ttcBlack};
    color: ${Theme.colorPalette.white};
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
    font: 500 1rem/1.5 'Host Grotesk', sans-serif;

    ${media.mobileLarge`
      right: 16px;
      bottom: max(16px, env(safe-area-inset-bottom));
    `}
  }

  .chart_notice_message {
    flex: 1;
    min-width: 0;
  }

  .chart_notice_close {
    display: grid;
    place-items: center;
    flex: 0 0 32px;
    width: 32px;
    height: 32px;
    margin: -4px -4px -4px 0;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: ${Theme.colorPalette.white};
    font: 24px/1 'Host Grotesk', sans-serif;
    cursor: pointer;

    &:hover {
      background: rgba(255, 255, 255, 0.12);
    }

    &:focus-visible {
      outline: 2px solid ${Theme.colorPalette.ttcYellow};
      outline-offset: 2px;
    }
  }

  .charts_menu {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 50px;
    margin-top: 5px;

    .menu {
      padding: 7px 15px;
      border: 2px solid transparent;
      outline: none;
      color: ${Theme.colorPalette.textGrey};
      background: none;
      cursor: pointer;

      &:hover {
        color: ${Theme.colorPalette.ttcYellow};
      }

      &.active {
        color: ${Theme.colorPalette.ttcYellow};
        border-bottom: 2px solid ${Theme.colorPalette.ttcYellow};
      }
    }
  }
  .page_header {
    padding: 7vh 0 2vh;
    text-align: center;

  .heading {
    padding-top: 8rem;
    ${headingMixin}

    ${media.mobileLarge`
      font-size: clamp(30px, 9.5vw, 46px);
      white-space: nowrap;
    `}
    }
  

    .date_wrapper {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      margin-top: 20px;

      .arrow_btn {
        display: flex;
        align-items: center;
        justify-content: center;
        border: 0;
        padding: 0;
        background: transparent;
        cursor: pointer;
        opacity: 0.85;
        transition: opacity 0.2s ease;

        &:hover {
          opacity: 1;
        }

        &.disabled, &:disabled {
          opacity: 0.25;
          cursor: not-allowed;
          pointer-events: none;
        }

        svg {
          width: 36px;
          height: 36px;
        }
      }

      .arrow_right {
        transform: scaleX(-1);
      }

      .date_container {
        display: inline-flex;
        align-items: center;
        border: 1px solid ${Theme.colorPalette.white};
        border-radius: 60px;
        padding: 10px 12px;

        ${media.tablet`
          p {
            font-size: 14px;
          }
        `}

        .datepicker {
          display: inline-flex;

          .MuiInputAdornment-root {
            margin: 0;
          }

          .MuiIconButton-root {
            margin: 0;
            width: 40px;
            height: 40px;
          }

          svg {
            color: #ffffffff;
          }
        }
      }
      .date_container.year_container {
        justify-content: center;
        gap: 4px;
        min-width: 150px;
        padding: 10px 20px;

        .datepicker {
          flex: 0 0 auto;
          width: 44px;
        }
      }
    }
  }

  /* ---- Video modal ---- */
  .video_modal_overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.82);
    display: grid;
    place-items: center;
    z-index: 1500;
    backdrop-filter: blur(4px);
  }

  .video_modal_wrapper {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 10px;
    width: min(720px, 92vw);

    ${media.mobileLarge`
      width: 100vw;
      gap: 10px;
      padding: 0 12px;
    `}

    .modal_close {
      background: none;
      border: none;
      cursor: pointer;
      padding: 0;
      display: flex;
      opacity: 0.9;
      transition: opacity 0.2s, transform 0.15s;
      &:hover {
        opacity: 1;
        transform: scale(1.08);
      }
      svg {
        width: 36px;
        height: 36px;
        display: block;
      }
    }
  }

  .video_modal {
    width: 100%;
    aspect-ratio: 16 / 9;
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 0 60px rgba(0,0,0,0.8);

    ${media.mobileLarge`
      border-radius: 0;
    `}

    iframe {
      width: 100%;
      height: 100%;
      border: none;
    }
  }

  /* ---- Play button in table ---- */
  .play_btn {
    background: none;
    border: none;
    cursor: pointer;
    padding: 4px;
    display: grid;
    place-items: center;
    opacity: 0.8;
    transition: opacity 0.2s, transform 0.15s;
    &:hover {
      opacity: 1;
      transform: scale(1.15);
    }
    svg {
      display: block;
      width: 28px;
      height: 28px;
    }
  }

  .center {
    text-align: center;
    display: grid;
    place-items: center;
  }

  .page_table {
    padding: 24px 0 60px;
  }

  .chart_spinner {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 40vh;

    &::after {
      content: '';
      width: 44px;
      height: 44px;
      border: 4px solid rgba(255, 255, 255, 0.2);
      border-top-color: ${Theme.colorPalette.ttcYellow};
      border-radius: 50%;
      animation: chart-spin 0.8s linear infinite;
    }
  }

  @keyframes chart-spin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export default SingleChartPage;
