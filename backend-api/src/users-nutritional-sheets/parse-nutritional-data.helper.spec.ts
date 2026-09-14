import { parseNutritionalData } from './parse-nutritional-data.helper';

describe('parseNutritionalData', () => {
  it('parses a JSON string, as the frontend still sends today', () => {
    const result = parseNutritionalData(
      '{"personalInformation":{"gender":"F"}}',
    );
    expect(result).toEqual({ personalInformation: { gender: 'F' } });
  });

  it('passes an object through unchanged', () => {
    const value = { personalInformation: { gender: 'F' } };
    expect(parseNutritionalData(value)).toBe(value);
  });
});
