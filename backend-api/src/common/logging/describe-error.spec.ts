import { describeError } from './describe-error';

describe('describeError', () => {
  it.each([
    [
      `Unexpected token 'x', "{"password":"My-secret"x" is not valid JSON`,
      `Unexpected token 'x', [redacted] is not valid JSON`,
    ],
    [
      'invalid input syntax for type uuid: "My-secret"',
      'invalid input syntax for type uuid: [redacted]',
    ],
    [
      "Value 'My-secret' at 'username' failed",
      "Value [redacted] at 'username' failed",
    ],
    [
      'duplicate key value violates unique constraint "UQ_users_email"',
      'duplicate key value violates unique constraint "UQ_users_email"',
    ],
  ])('describeError_%s_keepsOnlySafeText', (message, expected) => {
    const details = describeError(new Error(message));

    expect(details.message).toBe(expected);
    expect(details.stack).toMatch(/^\s+at /);
    expect(details.stack).not.toContain('My-secret');
  });

  it('describeError_scopedPackageFrame_keepsItsPath', () => {
    const frame = '    at run (/app/node_modules/@nestjs/core/router.js:38:29)';
    const error = Object.assign(new Error('failure'), {
      stack: `Error: failure\n${frame}`,
    });

    expect(describeError(error).stack).toBe(frame);
  });

  it('describeError_nonErrorValue_omitsItsContent', () => {
    expect(describeError({ password: 'My-secret' })).toEqual({
      name: 'object',
    });
  });
});
