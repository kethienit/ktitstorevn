export interface CharBreakdown {
  correct: number;
  incorrect: number;
  extra: number;
  missed: number;
}

export interface TypingStats {
  netWpm: number;
  rawWpm: number;
  accuracy: number;
  elapsedSeconds: number;
  chars: CharBreakdown;
  correctWords: number;
  totalCommittedWords: number;
}

export interface SpeedRank {
  label: string;
  color: string;
  desc: string;
}

/** Chuẩn hóa Unicode dựng sẵn (NFC) để khớp tuyệt đối bộ gõ Telex/VNI trên macOS & Windows */
export function normalizeNfc(s: string): string {
  return s.normalize('NFC');
}

export function isWordMatch(typed: string, target: string): boolean {
  return normalizeNfc(typed) === normalizeNfc(target);
}

/**
 * Tính các chỉ số chuẩn quốc tế (Net WPM, Raw WPM, Accuracy %, Đúng/Sai/Dư/Thiếu).
 */
export function computeTypingStats(
  targets: string[],
  committedTyped: string[],
  activeTyped: string,
  elapsedSeconds: number,
): TypingStats {
  const chars: CharBreakdown = { correct: 0, incorrect: 0, extra: 0, missed: 0 };
  let correctWordChars = 0;
  let totalTypedChars = 0;
  let correctWords = 0;

  const evaluatePair = (rawTyped: string, rawTarget: string, isCommitted: boolean) => {
    const typed = normalizeNfc(rawTyped);
    const target = normalizeNfc(rawTarget);
    if (!isCommitted && typed.length === 0) return;

    const minLen = Math.min(typed.length, target.length);
    for (let i = 0; i < minLen; i++) {
      if (typed[i] === target[i]) chars.correct++;
      else chars.incorrect++;
    }
    if (typed.length > target.length) {
      chars.extra += typed.length - target.length;
    } else if (isCommitted && typed.length < target.length) {
      chars.missed += target.length - typed.length;
    }

    totalTypedChars += typed.length + (isCommitted ? 1 : 0);

    if (typed === target) {
      correctWords++;
      correctWordChars += target.length + (isCommitted ? 1 : 0);
    }
  };

  for (let i = 0; i < committedTyped.length && i < targets.length; i++) {
    evaluatePair(committedTyped[i], targets[i], true);
  }

  // Đánh giá từ đang gõ dở (nếu có) khi hết giờ
  if (committedTyped.length < targets.length && activeTyped.length > 0) {
    evaluatePair(activeTyped, targets[committedTyped.length], false);
  }

  const safeSec = Math.max(0.5, elapsedSeconds);
  const minutes = safeSec / 60;
  const netWpm = Math.max(0, Math.round(correctWordChars / 5 / minutes));
  const rawWpm = Math.max(0, Math.round(totalTypedChars / 5 / minutes));
  const totalEvaluatedTyped = chars.correct + chars.incorrect + chars.extra;
  const accuracy =
    totalEvaluatedTyped > 0 ? Math.round((chars.correct / totalEvaluatedTyped) * 100) : 100;

  return {
    netWpm,
    rawWpm,
    accuracy,
    elapsedSeconds,
    chars,
    correctWords,
    totalCommittedWords: committedTyped.length,
  };
}

export function getSpeedRank(wpm: number): SpeedRank {
  if (wpm >= 90) return { label: 'Siêu tốc', color: '#8B5CF6', desc: 'Tốc độ thuộc top 1% người gõ nhanh nhất!' };
  if (wpm >= 70) return { label: 'Chuyên nghiệp', color: '#10B981', desc: 'Phản xạ gõ 10 ngón rất mượt mà.' };
  if (wpm >= 50) return { label: 'Khá nhanh', color: '#2563EB', desc: 'Vượt mức trung bình văn phòng.' };
  if (wpm >= 30) return { label: 'Trung bình', color: '#F59E0B', desc: 'Tốc độ ổn định, luyện thêm để bứt phá!' };
  return { label: 'Mới bắt đầu', color: '#64748B', desc: 'Ưu tiên gõ chính xác trước khi tăng tốc.' };
}
