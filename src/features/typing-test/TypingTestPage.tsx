import {
  AlertTriangle,
  Award,
  Check,
  Clock,
  Copy,
  Hash,
  History,
  Keyboard,
  RotateCcw,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Card, CardTitle } from '../../components/ui/Card';
import { SlidingTrack } from '../../components/ui/SlidingTrack';
import { timeAgo } from '../../lib/format';
import { WpmChart, type WpmSample } from './components/WpmChart';
import { generateTestWords, type CorpusMode } from './data/wordBanks';
import { useTypingRecords } from './hooks/useTypingRecords';
import { playKeyClick } from './lib/soundFx';
import {
  computeTypingStats,
  getSpeedRank,
  isWordMatch,
  normalizeNfc,
  type TypingStats,
} from './lib/typingEngine';

type MeasureMode = 'time' | 'words';
const TIME_OPTIONS = [15, 30, 60, 120] as const;
const WORD_OPTIONS = [25, 50, 100] as const;

const CORPUS_LABELS: Record<CorpusMode, string> = {
  'vi-words': 'VN Từ phổ biến',
  'vi-paragraphs': 'VN Đoạn văn',
  'en-words': 'English',
  code: 'Code',
};

export default function TypingTestPage() {
  const records = useTypingRecords();

  // Cấu hình bài test
  const [corpus, setCorpus] = useState<CorpusMode>('vi-words');
  const [measureMode, setMeasureMode] = useState<MeasureMode>('time');
  const [timeLimit, setTimeLimit] = useState<number>(30);
  const [wordLimit, setWordLimit] = useState<number>(50);
  const [withPunctuation, setWithPunctuation] = useState(false);
  const [withNumbers, setWithNumbers] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  // Trạng thái phiên gõ
  const [words, setWords] = useState<string[]>(() =>
    generateTestWords({ corpus: 'vi-words', targetCount: 140, withPunctuation: false, withNumbers: false }),
  );
  const [wordIdx, setWordIdx] = useState(0);
  const [committed, setCommitted] = useState<string[]>([]);
  const [activeInput, setActiveInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'running' | 'finished'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [samples, setSamples] = useState<WpmSample[]>([]);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [tabArmed, setTabArmed] = useState(false);
  const [finalStats, setFinalStats] = useState<TypingStats | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const wordContainerRef = useRef<HTMLDivElement>(null);
  const activeWordRef = useRef<HTMLSpanElement>(null);
  const [scrollY, setScrollY] = useState(0);
  const startTimeRef = useRef<number | null>(null);
  const tabArmedTimerRef = useRef<number | null>(null);
  const latestStateRef = useRef({ words, committed, activeInput });
  latestStateRef.current = { words, committed, activeInput };

  const configKey = `${corpus}:${measureMode}:${measureMode === 'time' ? timeLimit : wordLimit}`;
  const modeLabel = `${CORPUS_LABELS[corpus]} · ${measureMode === 'time' ? `${timeLimit}s` : `${wordLimit} từ`}`;
  const currentBest = records.bestByConfig[configKey] ?? 0;

  const resetTest = useCallback(
    (overrides?: {
      nextCorpus?: CorpusMode;
      nextMeasure?: MeasureMode;
      nextTime?: number;
      nextWords?: number;
      nextPunct?: boolean;
      nextNums?: boolean;
    }) => {
      const c = overrides?.nextCorpus ?? corpus;
      const m = overrides?.nextMeasure ?? measureMode;
      const wLim = overrides?.nextWords ?? wordLimit;
      const tLim = overrides?.nextTime ?? timeLimit;
      const p = overrides?.nextPunct ?? withPunctuation;
      const n = overrides?.nextNums ?? withNumbers;
      const count = m === 'words' ? wLim : Math.max(120, Math.round(tLim * 3.5));

      setWords(generateTestWords({ corpus: c, targetCount: count, withPunctuation: p, withNumbers: n }));
      setWordIdx(0);
      setCommitted([]);
      setActiveInput('');
      setStatus('idle');
      setElapsedSec(0);
      setSamples([]);
      setScrollY(0);
      setFinalStats(null);
      setIsNewBest(false);
      setTabArmed(false);
      startTimeRef.current = null;
      window.setTimeout(() => inputRef.current?.focus(), 20);
    },
    [corpus, measureMode, wordLimit, timeLimit, withPunctuation, withNumbers],
  );

  const finishTest = useCallback(
    (finalCommitted: string[], finalActive: string, durationSec: number) => {
      const stats = computeTypingStats(latestStateRef.current.words, finalCommitted, finalActive, durationSec);
      setStatus('finished');
      setFinalStats(stats);
      const { isNewBest: nb } = records.recordRun({
        configKey,
        corpus,
        modeLabel,
        netWpm: stats.netWpm,
        rawWpm: stats.rawWpm,
        accuracy: stats.accuracy,
      });
      setIsNewBest(nb);
    },
    [configKey, corpus, modeLabel, records.recordRun],
  );

  // Bộ đếm thời gian 1 giây & ghi nhận biểu đồ WPM từng giây
  useEffect(() => {
    if (status !== 'running') return;
    const id = window.setInterval(() => {
      if (!startTimeRef.current) return;
      const sec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      setElapsedSec(sec);
      const live = computeTypingStats(
        latestStateRef.current.words,
        latestStateRef.current.committed,
        latestStateRef.current.activeInput,
        sec,
      );
      setSamples((prev) => {
        if (prev.length > 0 && prev[prev.length - 1].second === sec) return prev;
        return [...prev, { second: sec, netWpm: live.netWpm, rawWpm: live.rawWpm }];
      });

      if (measureMode === 'time' && sec >= timeLimit) {
        window.clearInterval(id);
        finishTest(latestStateRef.current.committed, latestStateRef.current.activeInput, timeLimit);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [status, measureMode, timeLimit, finishTest]);

  // Cuộn mượt khung 3 dòng khi gõ sang dòng thứ 2+
  useEffect(() => {
    const wordEl = activeWordRef.current;
    if (!wordEl) return;
    const lineHeight = 44;
    const top = wordEl.offsetTop;
    if (top > lineHeight) {
      setScrollY(top - lineHeight);
    } else {
      setScrollY(0);
    }
  }, [wordIdx]);

  // Phím tắt Esc hoặc Tab -> Enter để chơi lại nhanh (bỏ qua khi có modal/Ctrl K mở hoặc focus ngoài vùng gõ)
  useEffect(() => {
    const onGlobalKey = (e: globalThis.KeyboardEvent) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const isExternalField =
        target &&
        target !== inputRef.current &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isExternalField) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        resetTest();
      } else if (e.key === 'Tab') {
        const insideTypingArea =
          target === inputRef.current ||
          target === document.body ||
          target === document.documentElement;
        if (!insideTypingArea) return;
        e.preventDefault();
        setTabArmed(true);
        if (tabArmedTimerRef.current !== null) {
          window.clearTimeout(tabArmedTimerRef.current);
        }
        tabArmedTimerRef.current = window.setTimeout(() => {
          setTabArmed(false);
          tabArmedTimerRef.current = null;
        }, 1500);
      } else if (e.key === 'Enter' && tabArmed) {
        e.preventDefault();
        resetTest();
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => {
      window.removeEventListener('keydown', onGlobalKey);
      if (tabArmedTimerRef.current !== null) {
        window.clearTimeout(tabArmedTimerRef.current);
        tabArmedTimerRef.current = null;
      }
    };
  }, [tabArmed, resetTest]);

  const handleInputChange = (val: string) => {
    if (status === 'finished') return;

    if (status === 'idle' && val.length > 0) {
      startTimeRef.current = Date.now();
      setStatus('running');
    }

    // Chốt từ khi người dùng bấm phím Space (ngoài quá trình ghép dấu IME)
    if (!isComposing && val.endsWith(' ')) {
      const trimmed = val.trimEnd();
      if (!trimmed) {
        setActiveInput('');
        return;
      }
      const nextCommitted = [...committed, trimmed];
      const nextIdx = wordIdx + 1;
      if (soundOn) playKeyClick(!isWordMatch(trimmed, words[wordIdx] ?? ''));

      setCommitted(nextCommitted);
      setWordIdx(nextIdx);
      setActiveInput('');

      // Kiểm tra kết thúc ở chế độ theo số từ
      if (measureMode === 'words' && nextIdx >= wordLimit) {
        const dur = startTimeRef.current ? Math.max(0.5, (Date.now() - startTimeRef.current) / 1000) : 1;
        finishTest(nextCommitted, '', dur);
      }
      return;
    }

    setActiveInput(val);
    if (soundOn && val.length > activeInput.length) {
      const target = normalizeNfc(words[wordIdx] ?? '');
      const typed = normalizeNfc(val);
      const isErr = !isComposing && !target.startsWith(typed);
      playKeyClick(isErr);
    }

    // Tự động kết thúc ngay khi gõ chính xác ký tự cuối cùng của từ cuối ở chế độ số từ
    if (
      !isComposing &&
      measureMode === 'words' &&
      wordIdx === wordLimit - 1 &&
      isWordMatch(val, words[wordIdx] ?? '')
    ) {
      const nextCommitted = [...committed, val];
      const dur = startTimeRef.current ? Math.max(0.5, (Date.now() - startTimeRef.current) / 1000) : 1;
      setCommitted(nextCommitted);
      setWordIdx(wordIdx + 1);
      setActiveInput('');
      finishTest(nextCommitted, '', dur);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
    // Cho phép nhấn Backspace quay lại từ trước đó nếu từ trước bị gõ sai
    if (e.key === 'Backspace' && activeInput === '' && wordIdx > 0) {
      const prevIdx = wordIdx - 1;
      const prevTyped = committed[prevIdx] ?? '';
      if (!isWordMatch(prevTyped, words[prevIdx] ?? '')) {
        e.preventDefault();
        setCommitted((c) => c.slice(0, prevIdx));
        setWordIdx(prevIdx);
        setActiveInput(prevTyped);
      }
    }
  };

  const liveStats = useMemo(
    () => computeTypingStats(words, committed, activeInput, Math.max(1, elapsedSec)),
    [words, committed, activeInput, elapsedSec],
  );

  const handleCopyShare = async () => {
    if (!finalStats) return;
    const rank = getSpeedRank(finalStats.netWpm);
    const text = `⚡ KTIT Store Typing Test (${modeLabel}): ${finalStats.netWpm} WPM · Độ chính xác ${finalStats.accuracy}% · Hạng: ${rank.label}!`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      /* bỏ qua */
    }
  };

  const allowRandomExtras = corpus === 'vi-words' || corpus === 'en-words';

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Thanh cấu hình gọn 1 hàng (Toolbar kiểu Monkeytype) */}
      <Card className="flex flex-wrap items-center justify-between gap-2.5 !p-3">
        {/* Kho văn bản */}
        <SlidingTrack
          activeIndex={(['vi-words', 'vi-paragraphs', 'en-words', 'code'] as const).indexOf(corpus)}
          className="ktit-seg-track flex flex-wrap items-center gap-1"
        >
          {(['vi-words', 'vi-paragraphs', 'en-words', 'code'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setCorpus(c);
                resetTest({ nextCorpus: c });
              }}
              className={`ktit-seg-btn px-2.5 py-1.5 text-xs${
                corpus === c ? ' is-active' : ''
              }`}
            >
              {CORPUS_LABELS[c]}
            </button>
          ))}
        </SlidingTrack>

        {/* Chế độ Thời gian / Số từ */}
        <div className="flex flex-wrap items-center gap-1.5">
          <SlidingTrack
            activeIndex={measureMode === 'time' ? 0 : 1}
            className="ktit-seg-track flex items-center gap-0.5"
          >
            <button
              type="button"
              onClick={() => {
                setMeasureMode('time');
                resetTest({ nextMeasure: 'time' });
              }}
              className={`ktit-seg-btn inline-flex items-center gap-1 px-2 py-1 text-xs${
                measureMode === 'time' ? ' is-active' : ''
              }`}
            >
              <Clock className="h-3.5 w-3.5" /> Giây
            </button>
            <button
              type="button"
              onClick={() => {
                setMeasureMode('words');
                resetTest({ nextMeasure: 'words' });
              }}
              className={`ktit-seg-btn inline-flex items-center gap-1 px-2 py-1 text-xs${
                measureMode === 'words' ? ' is-active' : ''
              }`}
            >
              <Hash className="h-3.5 w-3.5" /> Từ
            </button>
          </SlidingTrack>

          <SlidingTrack
            activeIndex={(
              (measureMode === 'time' ? TIME_OPTIONS : WORD_OPTIONS) as readonly number[]
            ).indexOf(measureMode === 'time' ? timeLimit : wordLimit)}
            measureKey={measureMode}
            className="ktit-seg-track num flex items-center gap-1"
          >
            {(measureMode === 'time' ? TIME_OPTIONS : WORD_OPTIONS).map((v) => {
              const active = measureMode === 'time' ? timeLimit === v : wordLimit === v;
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    if (measureMode === 'time') {
                      setTimeLimit(v);
                      resetTest({ nextTime: v });
                    } else {
                      setWordLimit(v);
                      resetTest({ nextWords: v });
                    }
                  }}
                  className={`ktit-seg-btn px-2 py-1 text-xs${
                    active ? ' is-active' : ''
                  }`}
                >
                  {measureMode === 'time' ? `${v}s` : v}
                </button>
              );
            })}
          </SlidingTrack>
        </div>

        {/* Tùy chọn Dấu câu, Số & Âm thanh */}
        <div className="flex items-center gap-1.5">
          {allowRandomExtras && (
            <>
              <button
                type="button"
                onClick={() => {
                  const next = !withPunctuation;
                  setWithPunctuation(next);
                  resetTest({ nextPunct: next });
                }}
                className={`rounded-lg border px-2 py-1 text-xs font-semibold ${
                  withPunctuation
                    ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                    : 'border-slate-200 text-slate-500 dark:border-gray-700 dark:text-slate-400'
                }`}
              >
                .,?!
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !withNumbers;
                  setWithNumbers(next);
                  resetTest({ nextNums: next });
                }}
                className={`num rounded-lg border px-2 py-1 text-xs font-semibold ${
                  withNumbers
                    ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                    : 'border-slate-200 text-slate-500 dark:border-gray-700 dark:text-slate-400'
                }`}
              >
                0-9
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            title={soundOn ? 'Tắt âm thanh gõ phím' : 'Bật âm thanh gõ phím cơ'}
            aria-label="Bật tắt âm thanh gõ phím"
            className={`grid h-8 w-8 place-items-center rounded-lg border ${
              soundOn
                ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                : 'border-slate-200 text-slate-400 dark:border-gray-700'
            }`}
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </Card>

      {/* ===== GIAO DIỆN ĐANG GÕ ===== */}
      {status !== 'finished' ? (
        <Card
          className="space-y-4"
          onClick={() => inputRef.current?.focus()}
        >
          {/* Thanh thông số thời gian thực */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-gray-800">
            <div className="num flex items-center gap-5">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {measureMode === 'time' ? 'Thời gian' : 'Tiến độ'}
                </div>
                <div className="text-2xl font-extrabold text-amber-500 dark:text-amber-400">
                  {measureMode === 'time' ? `${Math.max(0, timeLimit - elapsedSec)}s` : `${wordIdx}/${wordLimit}`}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">WPM</div>
                <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400">
                  {status === 'running' ? liveStats.netWpm : 0}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Chính xác</div>
                <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {status === 'running' ? `${liveStats.accuracy}%` : '100%'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {currentBest > 0 && (
                <span className="num inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-600 dark:bg-amber-400/15 dark:text-amber-300">
                  <Trophy className="h-3.5 w-3.5" /> PB: {currentBest} WPM
                </span>
              )}
              {capsLockOn && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600 dark:bg-red-500/15 dark:text-red-400">
                  <AlertTriangle className="h-3.5 w-3.5" /> Caps Lock đang bật
                </span>
              )}
            </div>
          </div>

          {/* Khung văn bản 3 dòng cuộn mượt */}
          <div className="relative h-[132px] overflow-hidden rounded-2xl bg-slate-50/70 px-4 py-2 dark:bg-gray-950/60">
            <div
              ref={wordContainerRef}
              className="flex flex-wrap gap-x-2.5 gap-y-2 text-xl leading-[36px] transition-transform duration-200 sm:text-2xl"
              style={{ transform: `translateY(-${scrollY}px)` }}
            >
              {words.map((word, idx) => {
                const isActive = idx === wordIdx;
                const isDone = idx < wordIdx;
                const typed = isDone ? committed[idx] ?? '' : isActive ? activeInput : '';
                const targetNfc = normalizeNfc(word);
                const typedNfc = normalizeNfc(typed);
                const wordWrong = isDone && !isWordMatch(typed, word);

                return (
                  <span
                    key={`${idx}-${word}`}
                    ref={isActive ? activeWordRef : undefined}
                    className={`rounded-md px-1 transition-colors ${
                      isActive ? 'bg-blue-500/15 ring-1 ring-blue-500/40' : ''
                    } ${wordWrong ? 'underline decoration-red-500 decoration-2 underline-offset-4' : ''}`}
                  >
                    {targetNfc.split('').map((ch, ci) => {
                      let cls = 'text-slate-400 dark:text-slate-600';
                      if (ci < typedNfc.length) {
                        if (typedNfc[ci] === ch) {
                          cls = 'text-slate-900 dark:text-white font-semibold';
                        } else if (isActive && isComposing && ci === typedNfc.length - 1) {
                          // Đang ghép dấu Telex/VNI -> không tô đỏ giả
                          cls = 'text-blue-600 dark:text-blue-400';
                        } else {
                          cls = 'text-red-500 dark:text-red-400';
                        }
                      }
                      return (
                        <span key={ci} className={cls}>
                          {ch}
                        </span>
                      );
                    })}
                    {/* Ký tự gõ dư */}
                    {typedNfc.length > targetNfc.length && (
                      <span className="text-red-500/80 dark:text-red-400/80">
                        {typedNfc.slice(targetNfc.length)}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Ô gõ thực tế hỗ trợ hoàn hảo Telex/VNI & bàn phím điện thoại */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Keyboard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                autoFocus
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={activeInput}
                onChange={(e) => handleInputChange(e.target.value)}
                onKeyDown={handleKeyDown}
                onCompositionStart={() => setIsComposing(true)}
                onCompositionEnd={(e) => {
                  setIsComposing(false);
                  handleInputChange(e.currentTarget.value);
                }}
                placeholder={status === 'idle' ? 'Bắt đầu gõ từ đầu tiên để tính giờ (Space để qua từ)...' : 'Đang gõ...'}
                className="w-full rounded-xl border-2 border-blue-500/40 bg-white py-3 pl-10 pr-4 text-base font-semibold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 dark:border-blue-500/30 dark:bg-gray-900 dark:text-white"
              />
            </div>

            <button
              type="button"
              onClick={() => resetTest()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-gray-800 dark:text-slate-200 dark:hover:bg-gray-700"
            >
              <RotateCcw className="h-4 w-4" /> Chơi lại
            </button>
          </div>

          <p className="text-center text-[11px] text-slate-400">
            Mẹo: Nhấn <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-bold dark:bg-gray-800">Esc</kbd> hoặc{' '}
            <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-bold dark:bg-gray-800">Tab</kbd> +{' '}
            <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-bold dark:bg-gray-800">Enter</kbd> để làm mới bài test tức thì.
          </p>
        </Card>
      ) : (
        /* ===== MÀN HÌNH TỔNG KẾT KẾT QUẢ ===== */
        finalStats && (
          <div className="space-y-5">
            <Card className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
                    style={{ background: getSpeedRank(finalStats.netWpm).color }}
                  >
                    <Award className="h-3.5 w-3.5" /> {getSpeedRank(finalStats.netWpm).label}
                  </span>
                  {isNewBest && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700 dark:bg-amber-400/20 dark:text-amber-300">
                      <Trophy className="h-3.5 w-3.5" /> Kỷ lục cá nhân mới!
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium text-slate-400">{modeLabel}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-blue-50/70 p-4 dark:bg-blue-500/10">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Net WPM</div>
                  <div className="num mt-1 text-4xl font-extrabold text-blue-600 dark:text-blue-400">
                    {finalStats.netWpm}
                  </div>
                </div>
                <div className="rounded-2xl bg-emerald-50/70 p-4 dark:bg-emerald-500/10">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Độ chính xác</div>
                  <div className="num mt-1 text-4xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {finalStats.accuracy}%
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-gray-800/60">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Raw WPM</div>
                  <div className="num mt-1 text-3xl font-extrabold text-slate-900 dark:text-white">
                    {finalStats.rawWpm}
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-gray-800/60">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Ký tự (Đ/S/D/T)</div>
                  <div className="num mt-2 text-base font-bold text-slate-800 dark:text-slate-100">
                    <span className="text-emerald-600">{finalStats.chars.correct}</span>/
                    <span className="text-red-500">{finalStats.chars.incorrect}</span>/
                    <span className="text-amber-500">{finalStats.chars.extra}</span>/
                    <span className="text-slate-400">{finalStats.chars.missed}</span>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">{getSpeedRank(finalStats.netWpm).desc}</p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => resetTest()}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                >
                  <RotateCcw className="h-4 w-4" /> Chơi lại ngay
                </button>
                <button
                  type="button"
                  onClick={handleCopyShare}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200"
                >
                  {copiedShare ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                  {copiedShare ? 'Đã chép kết quả!' : 'Copy chia sẻ kết quả'}
                </button>
              </div>
            </Card>

            <WpmChart samples={samples} />
          </div>
        )
      )}

      {/* Lịch sử & Kỷ lục cá nhân */}
      {records.history.length > 0 && (
        <Card>
          <CardTitle
            icon={<History className="h-4 w-4" />}
            action={
              <button
                type="button"
                onClick={records.clearHistory}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:bg-red-50 hover:text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" /> Xóa lịch sử
              </button>
            }
          >
            Lịch sử gõ gần đây ({records.history.length})
          </CardTitle>

          <div className="overflow-x-auto">
            <table className="num w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left font-bold uppercase text-slate-400 dark:border-gray-800">
                  <th className="py-2 pr-3">Chế độ</th>
                  <th className="px-3 py-2 text-right">Net WPM</th>
                  <th className="px-3 py-2 text-right">Raw</th>
                  <th className="px-3 py-2 text-right">Chính xác</th>
                  <th className="py-2 pl-3 text-right">Thời điểm</th>
                </tr>
              </thead>
              <tbody>
                {records.history.map((h) => (
                  <tr key={h.id} className="border-b border-slate-100 dark:border-gray-800/70">
                    <td className="py-2 pr-3 font-semibold text-slate-700 dark:text-slate-200">{h.modeLabel}</td>
                    <td className="px-3 py-2 text-right font-extrabold text-blue-600 dark:text-blue-400">
                      {h.netWpm} WPM
                    </td>
                    <td className="px-3 py-2 text-right text-slate-500">{h.rawWpm}</td>
                    <td className="px-3 py-2 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                      {h.accuracy}%
                    </td>
                    <td className="py-2 pl-3 text-right text-slate-400">{timeAgo(h.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
