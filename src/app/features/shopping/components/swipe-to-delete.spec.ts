import { shouldDelete } from './swipe-to-delete';

const ROW_WIDTH = 360;

describe('shouldDelete', () => {
  it('deletes after dragging a quarter of the row', () => {
    expect(shouldDelete(-100, ROW_WIDTH, [])).toBe(true);
  });

  it('keeps the item after a short, slow drag', () => {
    const slow = [
      { x: 300, time: 0 },
      { x: 240, time: 400 },
    ];
    expect(shouldDelete(-60, ROW_WIDTH, slow)).toBe(false);
  });

  it('deletes after a short, quick flick', () => {
    const quick = [
      { x: 300, time: 0 },
      { x: 240, time: 60 },
    ];
    expect(shouldDelete(-60, ROW_WIDTH, quick)).toBe(true);
  });

  it('ignores a quick twitch of a few pixels', () => {
    const twitch = [
      { x: 300, time: 0 },
      { x: 280, time: 10 },
    ];
    expect(shouldDelete(-20, ROW_WIDTH, twitch)).toBe(false);
  });
});
