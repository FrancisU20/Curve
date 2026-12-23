import { BadRequestException } from '@nestjs/common';
import { describeError } from './describe-error';

describe('describeError', () => {
  it.each([
    [
      `Unexpected token 'x', "{"password":"My-secret"x" is not valid JSON`,
      'Body is not valid JSON',
    ],
    [
      'invalid input syntax for type uuid: "My-secret"',
      'invalid input syntax for type uuid: [redacted]',
    ],
    [
      'date/time field value out of range: "My-secret"',
      'date/time field value out of range: [redacted]',
    ],
    [
      "Value 'My-secret' at 'username' failed",
      "Value [redacted] at 'username' failed",
    ],
    [`Value '${'My-secret'.repeat(50)}' at 'password'`, 'Value [redacted] at '],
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

  it('describeError_longHostileMessage_isBounded', () => {
    const startedAt = performance.now();
    const { message } = describeError(
      new Error('a'.repeat(9) + '"'.repeat(1e6)),
    );

    expect(message).toHaveLength(300);
    expect(performance.now() - startedAt).toBeLessThan(500);
  });

  it('describeError_validationFailure_listsReasons', () => {
    const error = new BadRequestException(['roles must be an array']);

    expect(describeError(error).message).toBe('roles must be an array');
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
