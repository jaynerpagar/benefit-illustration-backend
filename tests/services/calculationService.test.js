import {
  calculateAge,
  convertToAnnualPremium,
  buildIllustration,
  calculate,
  CalculationError,
  validation
} from '../../src/services/calculationService.js';

const samplePolicy = {
  id: 'policy-1',
  name: 'Sample Policy',
  type: 'investment',
  min_age: 18,
  max_age: 60,
  min_premium: 1200,
  term_min: 10,
  term_max: 30,
  growth_rate: 0.04,
  base_charge_rate: 0.02,
  benefit_factor: 0.05,
  riders: [
    {
      id: 'rider-1',
      annual_charge: 100,
      growth_rate_modifier: 0.01,
      benefit_factor: 0.01
    },
    {
      id: 'rider-2',
      annual_charge: 0,
      growth_rate_modifier: 0,
      benefit_factor: 0
    }
  ]
};

describe('calculationService helpers', () => {
  describe('calculateAge', () => {
    test('calculates completed years respecting birthdays', () => {
      const dob = new Date('1990-06-15');
      const asOnBeforeBirthday = new Date('2025-06-14');
      const asOnOnBirthday = new Date('2025-06-15');

      expect(calculateAge(dob, asOnBeforeBirthday)).toBe(34);
      expect(calculateAge(dob, asOnOnBirthday)).toBe(35);
    });

    test('throws when dob invalid', () => {
      expect(() => calculateAge('invalid', new Date())).toThrow(CalculationError);
    });
  });

  describe('convertToAnnualPremium', () => {
    test('returns annual premium unchanged', () => {
      expect(convertToAnnualPremium(1200, 'annual')).toBe(1200);
    });

    test('converts monthly premiums', () => {
      expect(convertToAnnualPremium(100, 'monthly')).toBe(1200);
    });

    test('throws for invalid mode', () => {
      expect(() => convertToAnnualPremium(100, 'weekly')).toThrow(CalculationError);
    });
  });

  describe('buildIllustration', () => {
    test('generates rows for each year with growth, charges, and benefits', () => {
      const result = buildIllustration({
        term: 3,
        annualPremium: 1200,
        growthRate: 0.05,
        baseChargeRate: 0.02,
        riderAnnualCharge: 100,
        benefitFactor: 0.05,
        riderBenefitAddition: 0.01
      });

      expect(result.rows).toHaveLength(3);
      expect(result.maturityValue).toBeGreaterThan(0);
      expect(result.totalBenefit).toBeGreaterThan(0);
      expect(result.rows[0]).toHaveProperty('year', 1);
      expect(result.rows[0]).toHaveProperty('fundValue');
    });
  });

  describe('validation', () => {
    test('detects age out of range', () => {
      const errors = validation.isAgeInRange({ age: 70, policy: samplePolicy });
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe('AGE_OUT_OF_RANGE');
    });

    test('detects minimum premium not met', () => {
      const errors = validation.minPremium({ annualPremium: 1000, policy: samplePolicy });
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe('MIN_PREMIUM_NOT_MET');
    });

    test('detects invalid rider selection', () => {
      const errors = validation.ridersCompatibility({
        riderSelections: [{ riderId: 'unknown', selected: true }],
        policy: samplePolicy
      });
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe('INVALID_RIDER_SELECTION');
    });
  });
});

describe('calculate', () => {
  const baseParams = {
    policy: samplePolicy,
    term: 15,
    premium: 1200,
    premiumMode: 'annual',
    riderSelections: [{ riderId: 'rider-1', selected: true }],
    birthDate: '1990-06-15',
    asOnDate: '2025-06-16'
  };

  test('returns summary, illustration, and totals', () => {
    const result = calculate(baseParams);

    expect(result.summary).toMatchObject({
      policyName: samplePolicy.name,
      term: baseParams.term,
      age: 35
    });
    expect(result.illustration).toHaveLength(baseParams.term);
    expect(result.totals).toHaveProperty('maturityValue');
  });

  test('throws when validation fails', () => {
    expect(() => calculate({ ...baseParams, term: 100 })).toThrow(CalculationError);
  });

  test('handles missing policy gracefully', () => {
    expect(() => calculate({ ...baseParams, policy: null })).toThrow(CalculationError);
  });
});
