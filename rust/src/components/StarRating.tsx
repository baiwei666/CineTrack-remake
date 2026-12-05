import React from 'react';
import { Star } from 'lucide-react';

/**
 * 星级评分。
 * 填充色默认取设计令牌里的香槟金，未填充用月光钢，
 * 不写死 Tailwind 颜色，保证深浅主题都成立。
 */
const StarRating = ({
  rating,
  max = 10,
  size = 16,
  color,
}: {
  rating: number;
  max?: number;
  size?: number;
  color?: string;
}) => {
  const stars = [];
  const normalizedRating = (rating / max) * 5;
  const filled = color ?? 'var(--champagne)';
  const empty = 'var(--moon-steel)';

  for (let i = 1; i <= 5; i++) {
    if (i <= normalizedRating) {
      stars.push(<Star key={i} size={size} style={{ color: filled }} fill="currentColor" />);
    } else if (i - 0.5 <= normalizedRating) {
      stars.push(
        <div key={i} className="relative">
          <Star size={size} style={{ color: empty }} />
          <div className="absolute inset-0 overflow-hidden w-1/2">
            <Star size={size} style={{ color: filled }} fill="currentColor" />
          </div>
        </div>
      );
    } else {
      stars.push(<Star key={i} size={size} style={{ color: empty }} />);
    }
  }
  return <div className="flex gap-0.5">{stars}</div>;
};

export default StarRating;
