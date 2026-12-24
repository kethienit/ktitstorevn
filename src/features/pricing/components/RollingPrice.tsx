import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { formatInt } from '../../../lib/format';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

interface Token {
  type: 'digit' | 'sep';
  char: string;
  key: string;
  /** Thứ tự chữ số từ trái sang phải (dùng cho stagger delay) */
  order: number;
}

interface RollingPriceProps {
  price: number | null;
  fallbackText: string;
  suffix?: string;
  className?: string;
}

/**
 * Hiệu ứng số tiền cuộn dọc kiểu Odometer (cảm hứng Lucian UX/UI #423).
 * - Các chữ số được gắn key theo hàng đơn vị từ phải sang trái để khi đổi
 *   từ 45.000 đ -> 135.000 đ -> 1.500.000 đ các cột cũ vẫn cuộn mượt không giật.
 * - Không chạy animation lúc mới mount trang, chỉ cuộn khi người dùng đổi kỳ hạn.
 */
export function RollingPrice({
  price,
  fallbackText,
  suffix = ' đ',
  className = '',
}: RollingPriceProps) {
  const [readyToAnimate, setReadyToAnimate] = useState(false);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setReadyToAnimate(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const tokens = useMemo<Token[] | null>(() => {
    if (price === null || !Number.isFinite(price) || price <= 0) return null;
    const formatted = formatInt(Math.round(price));
    const chars = formatted.split('');

    // Đếm tổng số chữ số để đánh key theo hàng đơn vị từ phải sang trái
    let totalDigits = 0;
    for (const ch of chars) {
      if (ch >= '0' && ch <= '9') totalDigits++;
    }

    let seenDigits = 0;
    return chars.map((ch) => {
      if (ch >= '0' && ch <= '9') {
        const placeFromRight = totalDigits - 1 - seenDigits;
        const order = seenDigits;
        seenDigits++;
        return {
          type: 'digit',
          char: ch,
          key: `d-${placeFromRight}`,
          order,
        };
      }
      // Dấu chấm phân tách nghìn: gắn key theo vị trí tính từ phải
      const digitsToRight = totalDigits - seenDigits;
      return {
        type: 'sep',
        char: ch,
        key: `s-${digitsToRight}`,
        order: seenDigits,
      };
    });
  }, [price]);

  if (!tokens) {
    return <span className={className}>{fallbackText}</span>;
  }

  return (
    <span className={`ktit-roll-num ${className}`}>
      <span className="sr-only">{fallbackText}</span>
      <span aria-hidden="true" className="inline-flex items-center">
        {tokens.map((tok) => {
          if (tok.type === 'sep') {
            return (
              <span key={tok.key} className="ktit-roll-sep">
                {tok.char}
              </span>
            );
          }
          const style = {
            '--d': Number(tok.char),
            '--k': tok.order,
          } as CSSProperties;
          return (
            <span key={tok.key} className="ktit-roll-col">
              <span
                className={`ktit-roll-track${readyToAnimate ? '' : ' is-instant'}`}
                style={style}
              >
                {DIGITS.map((d) => (
                  <b key={d}>{d}</b>
                ))}
              </span>
            </span>
          );
        })}
        {suffix && <span className="ktit-roll-sep whitespace-pre">{suffix}</span>}
      </span>
    </span>
  );
}
