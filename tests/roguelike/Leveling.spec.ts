import {expect} from 'chai';
import {
  cumulativeXPForLevel,
  getLevel,
  getLevelProgress,
  xpToAdvanceFromLevel,
} from '../../src/common/roguelike/Leveling';

describe('Leveling x·log(x) curve', () => {
  it('starts at zero XP for level 0', () => {
    expect(cumulativeXPForLevel(0)).eq(0);
    expect(getLevel(0)).eq(0);
  });

  it('anchors level 1 at about 50 cumulative XP', () => {
    expect(cumulativeXPForLevel(1)).eq(50);
    expect(xpToAdvanceFromLevel(0)).eq(50);
    expect(getLevel(49)).eq(0);
    expect(getLevel(50)).eq(1);
  });

  it('increases per-level cost sub-quadratically', () => {
    const first = xpToAdvanceFromLevel(0);
    const mid = xpToAdvanceFromLevel(5);
    const late = xpToAdvanceFromLevel(10);

    expect(mid).gt(first);
    expect(late).gt(mid);
    // x·log(x) grows slower than x²: level-10 step should be well under 10× the first step.
    expect(late).lt(first * 10);
  });

  it('tracks progress toward the next level', () => {
    const progress = getLevelProgress(100);
    expect(progress.level).eq(1);
    expect(progress.xpIntoCurrentLevel).eq(50);
    expect(progress.xpForNextLevel).eq(xpToAdvanceFromLevel(1));
    expect(progress.xpToNextLevel).eq(progress.xpForNextLevel - 50);
  });

  it('matches cumulative thresholds from per-level costs', () => {
    let total = 0;
    for (let level = 0; level < 15; level++) {
      total += xpToAdvanceFromLevel(level);
      expect(cumulativeXPForLevel(level + 1)).eq(total);
      expect(getLevel(total)).eq(level + 1);
      expect(getLevel(total - 1)).eq(level);
    }
  });
});
