import { keyboardInset } from './keyboard-inset';

describe('keyboardInset', () => {
  it('is 0 without a keyboard', () => {
    expect(keyboardInset(844, { height: 844, offsetTop: 0 })).toBe(0);
  });

  it('is the covered height when the keyboard is open', () => {
    expect(keyboardInset(844, { height: 508, offsetTop: 0 })).toBe(336);
  });

  it('accounts for a scrolled visual viewport', () => {
    expect(keyboardInset(844, { height: 508, offsetTop: 120 })).toBe(216);
  });
});
