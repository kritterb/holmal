import { shouldShowWhileScrolling } from './hide-on-scroll';

const page = (top: number) => ({ top, maxTop: 2000 });

describe('shouldShowWhileScrolling', () => {
  it('hides when scrolling down', () => {
    expect(shouldShowWhileScrolling(500, page(600), true)).toBe(false);
  });

  it('shows again when scrolling up', () => {
    expect(shouldShowWhileScrolling(600, page(500), false)).toBe(true);
  });

  it('ignores tiny movements', () => {
    expect(shouldShowWhileScrolling(600, page(603), false)).toBe(false);
  });

  it('always shows at the top and at the bottom', () => {
    expect(shouldShowWhileScrolling(0, page(20), false)).toBe(true);
    expect(shouldShowWhileScrolling(1900, page(1990), false)).toBe(true);
  });
});
