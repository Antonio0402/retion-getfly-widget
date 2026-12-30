import { describe, expect, it } from 'vitest';
import {
  computePopoverPlacement,
  normalizeSelectSearch,
} from '@/components/widget/WidgetSelect';

describe('normalizeSelectSearch', () => {
  it('removes Vietnamese diacritics and normalizes đ/Đ', () => {
    expect(normalizeSelectSearch('Việt Nam')).toBe('viet nam');
    expect(normalizeSelectSearch('Đà Nẵng')).toBe('da nang');
    expect(normalizeSelectSearch('  Hồ Chí Minh  ')).toBe('ho chi minh');
    expect(normalizeSelectSearch('Nâng Mũi')).toBe('nang mui');
  });
});

describe('computePopoverPlacement', () => {
  it('opens downward with top center origin when enough space exists below', () => {
    const coords = computePopoverPlacement(
      { top: 48, bottom: 78, left: 16, width: 220 },
      395,
      300
    );

    expect(coords.origin).toBe('top center');
    expect(coords.top).toBe(82);
    expect(coords.bottom).toBeUndefined();
    expect(coords.left).toBe(16);
    expect(coords.width).toBe(220);
    expect(coords.maxHeight).toBeLessThanOrEqual(168);
  });

  it('flips upward with bottom center origin when near the bottom of 300px iframe', () => {
    const coords = computePopoverPlacement(
      { top: 230, bottom: 260, left: 16, width: 320 },
      395,
      300
    );

    expect(coords.origin).toBe('bottom center');
    expect(coords.top).toBeUndefined();
    expect(coords.bottom).toBe(74);
    expect(coords.maxHeight).toBeGreaterThanOrEqual(84);
    expect(coords.maxHeight).toBeLessThanOrEqual(220);
  });

  it('clamps horizontal position and width strictly inside the 395px iframe', () => {
    const coords = computePopoverPlacement(
      { top: 60, bottom: 90, left: 320, width: 420 },
      395,
      300
    );

    expect(coords.width).toBe(383);
    expect(coords.left).toBe(6);
  });
});
