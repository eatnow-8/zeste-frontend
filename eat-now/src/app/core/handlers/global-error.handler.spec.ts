import { userMessage } from './global-error.handler';

describe('GlobalErrorHandler userMessage', () => {
  it('hides technical text and keeps messages meant for people', () => {
    expect(userMessage(new TypeError("Cannot read properties of undefined (reading 'status')"))).not.toContain('status');
    expect(userMessage(new Error('Room is full'))).toBe('Room is full');
  });
});
