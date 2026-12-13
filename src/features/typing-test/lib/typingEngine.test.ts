import { describe, expect, it } from 'vitest';
import { computeTypingStats, getSpeedRank, isWordMatch } from './typingEngine';

describe('typingEngine', () => {
  it('so sánh khớp tuyệt đối tiếng Việt NFC (Windows) vs NFD (macOS)', () => {
    const nfc = 'tiếng'.normalize('NFC');
    const nfd = 'tiếng'.normalize('NFD');
    expect(nfc).not.toBe(nfd);
    expect(isWordMatch(nfd, nfc)).toBe(true);
    expect(isWordMatch('việt'.normalize('NFD'), 'việt'.normalize('NFC'))).toBe(true);
  });

  it('tính chuẩn Net WPM, Raw WPM, Accuracy và chi tiết ký tự', () => {
    const targets = ['xin', 'chào', 'việt', 'nam'];
    // Gõ đúng 3 từ, gõ sai 1 từ ("nam" -> "namm" dư 1 ký tự)
    const committed = ['xin', 'chào', 'việt', 'namm'];
    const stats = computeTypingStats(targets, committed, '', 30); // 0.5 phút

    expect(stats.correctWords).toBe(3);
    expect(stats.chars.extra).toBe(1);
    expect(stats.chars.incorrect).toBe(0);
    // 3 từ đúng: (3+1) + (4+1) + (4+1) = 14 ký tự / 5 / 0.5 phút = 5.6 -> 6 WPM
    expect(stats.netWpm).toBe(6);
    expect(stats.rawWpm).toBeGreaterThanOrEqual(stats.netWpm);
    expect(stats.accuracy).toBeLessThan(100);
    expect(stats.accuracy).toBeGreaterThan(90);
  });

  it('xếp hạng tốc độ WPM theo đúng các ngưỡng', () => {
    expect(getSpeedRank(20).label).toBe('Mới bắt đầu');
    expect(getSpeedRank(40).label).toBe('Trung bình');
    expect(getSpeedRank(60).label).toBe('Khá nhanh');
    expect(getSpeedRank(80).label).toBe('Chuyên nghiệp');
    expect(getSpeedRank(105).label).toBe('Siêu tốc');
  });
});
