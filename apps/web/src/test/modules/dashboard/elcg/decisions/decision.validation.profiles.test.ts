import {
  INFUSION_INPUT_ID,
  getRangeFor,
  getRangeProfileIds,
  type RangeProfileId,
} from '@ezazi/clinical-rules';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  emptyIvFluidRow,
  emptyOxytocinRow,
} from '../../../../../modules/dashboard/elcg/decisions/decision.rows';
import {
  ivFluidFormSchema,
  oxytocinFormSchema,
} from '../../../../../modules/dashboard/elcg/decisions/decision.validation';

/*
 * The ranges come from @ezazi/clinical-rules for the client's profile
 * (ARCHITECTURE_RULES §7a). `override` stands in for a profile that changes
 * a range — today's profiles all inherit the Android values.
 */
const override = vi.hoisted(() => ({
  range: null as null | {
    profile: string;
    id: string;
    value: { min: number; max: number } | null;
  },
}));
vi.mock('@ezazi/clinical-rules', async importOriginal => {
  const actual = await importOriginal<typeof import('@ezazi/clinical-rules')>();
  return {
    ...actual,
    getRangeFor: ((profile, id) => {
      const range = override.range;
      if (range && range.profile === profile && range.id === id) {
        return (
          range.value && { ...actual.getRangeFor(profile, id)!, ...range.value }
        );
      }
      return actual.getRangeFor(profile, id);
    }) as typeof actual.getRangeFor,
  };
});

afterEach(() => {
  override.range = null;
});

const OXYTOCIN = {
  ...emptyOxytocinRow(),
  strength: '5',
  infusionRate: '20',
  infusionStatus: 'Start',
};
const IV_FLUID = {
  ...emptyIvFluidRow(),
  type: 'Normal Saline',
  infusionRate: '20',
  infusionStatus: 'Continue',
};

/** The message on `field` for one row, or undefined when it passes. */
function messageOn(
  schema: ReturnType<typeof oxytocinFormSchema | typeof ivFluidFormSchema>,
  row: object,
  field: string
): string | undefined {
  const result = schema.safeParse({ rows: [row] });
  return result.error?.issues.find(issue => issue.path.at(-1) === field)
    ?.message;
}

describe.each(getRangeProfileIds())(
  "the decision dialogs under the '%s' range profile",
  profile => {
    const strength = getRangeFor(profile, INFUSION_INPUT_ID.STRENGTH)!;
    const rate = getRangeFor(profile, INFUSION_INPUT_ID.INFUSION_RATE)!;

    it("hold oxytocin strength to the profile's range", () => {
      const schema = oxytocinFormSchema(profile);
      const at = (value: number) =>
        messageOn(schema, { ...OXYTOCIN, strength: String(value) }, 'strength');

      expect(at(strength.min)).toBeUndefined();
      expect(at(strength.max)).toBeUndefined();
      expect(at(strength.min - 1)).toBe(
        `Strength should be between ${strength.min} to ${strength.max}`
      );
      expect(at(strength.max + 1)).toBeDefined();
    });

    it("hold the oxytocin and IV fluid infusion rate to the profile's range", () => {
      for (const [schema, row] of [
        [oxytocinFormSchema(profile), OXYTOCIN],
        [ivFluidFormSchema(profile), IV_FLUID],
      ] as const) {
        const at = (value: number) =>
          messageOn(
            schema,
            { ...row, infusionRate: String(value) },
            'infusionRate'
          );

        expect(at(rate.min)).toBeUndefined();
        expect(at(rate.max)).toBeUndefined();
        expect(at(rate.min - 1)).toBe(
          `Infusion rate should be between ${rate.min} to ${rate.max}`
        );
        expect(at(rate.max + 1)).toBeDefined();
      }
    });
  }
);

describe('a client range profile', () => {
  it('reaches the web: a profile that changes a range changes what the dialogs accept', () => {
    override.range = {
      profile: 'nepal',
      id: INFUSION_INPUT_ID.INFUSION_RATE,
      value: { min: 10, max: 40 },
    };
    const nepal = (rate: string) =>
      messageOn(
        ivFluidFormSchema('nepal'),
        { ...IV_FLUID, infusionRate: rate },
        'infusionRate'
      );
    const rateOn = (profile: RangeProfileId, rate: string) =>
      messageOn(
        oxytocinFormSchema(profile),
        { ...OXYTOCIN, infusionRate: rate },
        'infusionRate'
      );

    expect(nepal('8')).toBe('Infusion rate should be between 10 to 40');
    expect(nepal('45')).toBe('Infusion rate should be between 10 to 40');
    expect(nepal('40')).toBeUndefined();
    expect(rateOn('nepal', '50')).toBe(
      'Infusion rate should be between 10 to 40'
    );
    /* Other clients keep their own range. */
    expect(rateOn('default', '50')).toBeUndefined();
  });

  it('refuses to build a dialog whose range the package lacks, instead of guessing', () => {
    override.range = {
      profile: 'default',
      id: INFUSION_INPUT_ID.STRENGTH,
      value: null,
    };

    expect(() => oxytocinFormSchema('default')).toThrow(
      'No validation range for "oxytocinStrength" in profile "default"'
    );
  });
});
