import '@/core/i18n';
import { act, renderHook } from '@testing-library/react-native';
import { DELIVERY_FIELD_ID as F, DELIVERY_FIELDS, DELIVERY_LIMITS, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';
import { FIELD_PATHS } from '@ezazi/schemas';
import type { ResolvedConfig } from '@ezazi/services';
import { PinnedConfig, deliveryFieldPath, useBirthWeightBounds, useDeliveryField, useDeliveryFields } from '..';
import { resetConfigRuntimeForTests, usePublishedConfigStore } from '../runtime/configStore';
import { resolveWithFallback } from '../runtime/fallback';
import { resetConfigForTests, setConfigForTests } from '../testing';
import fallbackDocument from '../runtime/default.json';

jest.mock('@/core/api/config.api', () => ({ fetchPublishedConfig: jest.fn() }));

const section = (key: string, fields: unknown[]) => ({ screens: { stage3: { sections: [{ key, fields }] } } });

beforeEach(() => resetConfigForTests());

describe('Stage 3 config, bundled Android document only (offline, no server config)', () => {
  it('has a config path for every delivery input and every Stage 3 path', () => {
    const paths = DELIVERY_FIELDS.map((def) => deliveryFieldPath(def.id));
    expect([...paths].sort()).toEqual(FIELD_PATHS.filter((path) => path.startsWith('stage3.')).sort());
  });

  it('shows every input and marks mandatory exactly the inputs the package requires', () => {
    const { result } = renderHook(() => DELIVERY_FIELDS.map((def) => ({ def, view: useDeliveryField(def.id) })));
    for (const { def, view } of result.current) {
      expect(view.visible).toBe(true);
      expect(view.editable).toBe(true);
      expect(view.required).toBe(def.required !== 'optional');
      expect(view.labelOverride).toBeNull();
    }
  });

  it('gives the enabled options in Android order, with Android stored values', () => {
    const { result } = renderHook(() => useDeliveryField(F.MODE_OF_DELIVERY));
    expect(result.current.options.map((option) => option.value)).toEqual([
      'Normal Vaginal Delivery',
      'Normal Vaginal Delivery with Episiotomy',
      'Ventouse Assisted Vaginal Delivery',
      'Forceps Assisted Vaginal Delivery',
      V.OTHER,
    ]);
  });

  it('gives the date and time limits: the delivery date not later than now (no earlier floor); placenta 30 / 60 minutes', () => {
    const { result } = renderHook(() => ({
      date: useDeliveryField(F.DATE_OF_DELIVERY),
      placentaTime: useDeliveryField(F.PLACENTA_TIME),
      weight: useDeliveryField(F.BIRTH_WEIGHT),
    }));
    // Android's pickers stop only at today; the active-labour rule is checked on Save.
    expect(result.current.date.limits?.minDate).toBeUndefined();
    expect(result.current.date.limits?.maxDate).toEqual({ value: 0, unit: 'days' });
    expect(result.current.placentaTime.limits?.interval).toEqual({
      from: 'stage3.deliveryDetails.deliveryTime',
      maxMinutes: DELIVERY_LIMITS.placentaIntervalMaxMinutes,
      warnAfterMinutes: DELIVERY_LIMITS.placentaIntervalWarnMinutes,
    });
    // Birth weight has no range in Android: no limit, no range.
    expect(result.current.weight.limits).toBeNull();
    expect(result.current.weight.range).toBeNull();
    expect(result.current.weight.validation).toBeNull();
  });

  it('gives text rules for the "Please specify" inputs', () => {
    const { result } = renderHook(() => useDeliveryField(F.AMTSL_OTHER));
    expect(result.current.validation).toMatchObject({ minLength: 1, inputType: 'Text' });
  });

  it('is the same for the Nepal and the default client (no per-client Stage 3 values)', () => {
    const doc = (profile: 'default' | 'nepal') => {
      const result = resolveWithFallback(null, profile);
      if (result.kind !== 'resolved') throw new Error('rejected');
      return Object.fromEntries(Object.entries(result.config.fields).filter(([path]) => path.startsWith('stage3.')));
    };
    expect(doc('nepal')).toEqual(doc('default'));
  });
});

describe('Stage 3 config, isEditable false (Android has no read-only Stage 3 input)', () => {
  it('keeps the document and shows every input editable', () => {
    const fields = DELIVERY_FIELDS.map((def) => ({ section: def.section, key: def.id }));
    expect(fields.length).toBeGreaterThan(0);
    const paths = DELIVERY_FIELDS.map((def) => deliveryFieldPath(def.id));
    const screens: Record<string, { key: string; fields: unknown[] }> = {};
    for (const path of paths) {
      const [, sectionKey, key] = path.split('.') as [string, string, string];
      (screens[sectionKey] ??= { key: sectionKey, fields: [] }).fields.push({ key, isEditable: false });
    }
    const doc = { schemaVersion: 1, configVersion: 2, screens: { stage3: { sections: Object.values(screens) } } };
    const resolved = resolveWithFallback(doc, 'default');
    expect(resolved.kind).toBe('resolved');
    setConfigForTests(doc);
    const { result } = renderHook(() => ({ all: useDeliveryFields(), one: useDeliveryField(F.MODE_OF_DELIVERY) }));
    for (const def of DELIVERY_FIELDS) expect(result.current.all[def.id].editable).toBe(true);
    expect(result.current.one.editable).toBe(true);
  });
});

describe('Stage 3 birth weight bounds (admin config only)', () => {
  const weightDoc = (validation: unknown) => ({ configVersion: 2, ...section('newbornDetails', [{ key: 'birthWeight', validation }]) });

  it('has no limit from the bundled document alone (offline, unconfigured)', () => {
    const { result } = renderHook(() => useBirthWeightBounds());
    expect(result.current).toEqual({});
  });

  it('applies a server min, a max, and both, while the Stage 1/2 clinical numbers are held back', () => {
    setConfigForTests(weightDoc({ min: 300 }));
    expect(renderHook(() => useBirthWeightBounds()).result.current).toEqual({ min: 300 });
    setConfigForTests(weightDoc({ max: 7000 }));
    expect(renderHook(() => useBirthWeightBounds()).result.current).toEqual({ max: 7000 });
    setConfigForTests(weightDoc({ min: 300, max: 7000, unit: 'g' }));
    expect(renderHook(() => useBirthWeightBounds()).result.current).toEqual({ min: 300, max: 7000 });
  });

  it('is the same for the Nepal and the default client', () => {
    const doc = { schemaVersion: 1, ...weightDoc({ min: 300, max: 7000 }) };
    const bounds = (profile: 'default' | 'nepal') => {
      const result = resolveWithFallback(doc, profile);
      if (result.kind !== 'resolved') throw new Error('rejected');
      return result.config.birthWeight;
    };
    expect(bounds('nepal')).toEqual(bounds('default'));
  });

  it('drops a bad side only and keeps the document', () => {
    setConfigForTests(weightDoc({ min: 300.5, max: 7000 }));
    expect(renderHook(() => useBirthWeightBounds()).result.current).toEqual({ max: 7000 });
  });

  it('keeps the cached bounds the same way (the cache path sets the same store)', () => {
    const cached = resolveWithFallback({ schemaVersion: 1, ...weightDoc({ min: 300 }) }, 'default');
    if (cached.kind !== 'resolved') throw new Error('rejected');
    expect(cached.config.birthWeight).toEqual({ min: 300 });
  });
});

describe('Stage 3 config, a server document', () => {
  it('applies a label override and follows the language', () => {
    setConfigForTests({
      configVersion: 2,
      ...section('placentaAndMembranes', [{ key: 'placentaStatus', label: { en: 'Placenta status', ne: 'पाठेघर' } }]),
    });
    const { result } = renderHook(() => useDeliveryField(F.PLACENTA_STATUS));
    expect(result.current.labelOverride).toBe('Placenta status');
  });

  it('applies a text rule and a date limit as sent', () => {
    setConfigForTests({
      configVersion: 2,
      screens: {
        stage3: {
          sections: [
            { key: 'deliveryDetails', fields: [{ key: 'modeOfDeliveryOther', validation: { maxLength: 40 } }] },
            { key: 'placentaAndMembranes', fields: [{ key: 'placentaDeliveryTime', validation: { interval: { from: 'stage3.deliveryDetails.deliveryTime', maxMinutes: 45 } } }] },
          ],
        },
      },
    });
    const { result } = renderHook(() => ({ other: useDeliveryField(F.MODE_OF_DELIVERY_OTHER), time: useDeliveryField(F.PLACENTA_TIME) }));
    expect(result.current.other.validation).toMatchObject({ minLength: 1, maxLength: 40 });
    expect(result.current.time.limits?.interval?.maxMinutes).toBe(45);
  });

  it('keeps a locked-mandatory input mandatory when the document makes it optional', () => {
    setConfigForTests({ configVersion: 2, ...section('placentaAndMembranes', [{ key: 'placentaStatus', isMandatory: false }]) });
    const { result } = renderHook(() => useDeliveryField(F.PLACENTA_STATUS));
    expect(result.current.required).toBe(true);
  });

  it('lets an admin make an input Android leaves optional mandatory', () => {
    setConfigForTests({ configVersion: 2, ...section('placentaAndMembranes', [{ key: 'placentaCordAbnormality', isMandatory: true }]) });
    const { result } = renderHook(() => useDeliveryField(F.PLACENTA_ABNORMALITY));
    expect(result.current.required).toBe(true);
  });

  it('ignores hiding a Stage 3 input: it stays shown and the rest of the document is used (field-level tolerance)', () => {
    const result = resolveWithFallback(
      { schemaVersion: 1, configVersion: 2, ...section('placentaAndMembranes', [{ key: 'placentaStatus', isEnabled: false, isMandatory: false }]) },
      'default',
    );
    expect(result.kind).toBe('resolved');
    setConfigForTests({ configVersion: 2, ...section('placentaAndMembranes', [{ key: 'placentaStatus', isEnabled: false }]) });
    const { result: field } = renderHook(() => useDeliveryField(F.PLACENTA_STATUS));
    expect(field.current.visible).toBe(true);
    expect(field.current.required).toBe(true);
  });

  it('ignores a renamed option value: the Android stored value stays', () => {
    setConfigForTests({
      configVersion: 2,
      ...section('placentaAndMembranes', [{ key: 'placentaStatus', options: [{ value: 'Fully delivered', isEnabled: true }] }]),
    });
    const { result } = renderHook(() => useDeliveryField(F.PLACENTA_STATUS));
    expect(result.current.options.map((option) => option.value)).toEqual(['Complete', 'Retained']);
  });

  it('applies a cached document the same way (the cache path sets the same store)', () => {
    const cached = resolveWithFallback(
      { schemaVersion: 1, configVersion: 3, ...section('placentaAndMembranes', [{ key: 'placentaStatus', label: { en: 'Placenta (cached)' } }]) },
      'default',
    );
    if (cached.kind !== 'resolved') throw new Error('rejected');
    act(() => usePublishedConfigStore.setState({ config: cached.config as ResolvedConfig }));
    const { result } = renderHook(() => useDeliveryField(F.PLACENTA_STATUS));
    expect(result.current.labelOverride).toBe('Placenta (cached)');
  });

  it('keeps the config the form opened with inside <PinnedConfig>', () => {
    const { result } = renderHook(() => useDeliveryField(F.PLACENTA_STATUS), { wrapper: PinnedConfig });
    setConfigForTests({ configVersion: 2, ...section('placentaAndMembranes', [{ key: 'placentaStatus', label: { en: 'Changed' } }]) });
    expect(result.current.labelOverride).toBeNull();
  });
});

describe('default.json Stage 3 equals the clinical-rules package (Android values)', () => {
  type Field = { key: string; isMandatory: boolean; options?: { value: string; isEnabled: boolean }[]; multiSelect?: boolean; validation?: Record<string, unknown> };
  const stage3 = (fallbackDocument as unknown as { screens: { stage3: { sections: { key: string; fields: Field[] }[] } } }).screens.stage3;
  const fieldOf = (path: string): Field => {
    const [, sectionKey, key] = path.split('.');
    return stage3.sections.find((entry) => entry.key === sectionKey)!.fields.find((entry) => entry.key === key)!;
  };

  it.each(DELIVERY_FIELDS.map((def) => [def.id, def] as const))('%s: options, multi-select and mandatory flag', (_id, def) => {
    const field = fieldOf(deliveryFieldPath(def.id));
    expect(field.isMandatory).toBe(def.required !== 'optional');
    const input = def.input;
    if ('options' in input) {
      expect(field.options!.map((option) => option.value)).toEqual(input.options.map((option) => option.value));
      expect(field.options!.every((option) => option.isEnabled)).toBe(true);
    } else {
      expect(field.options).toBeUndefined();
    }
    expect(field.multiSelect === true).toBe(input.kind === 'multiSelect');
  });

  it('carries no clinical number the package does not own: no birth weight range', () => {
    expect(fieldOf('stage3.newbornDetails.birthWeight').validation).toBeUndefined();
  });

  it('carries the placenta interval of the package, both ways', () => {
    const interval = (fieldOf('stage3.placentaAndMembranes.placentaDeliveryTime').validation as { interval: { maxMinutes: number; warnAfterMinutes: number } }).interval;
    expect(interval).toMatchObject({ maxMinutes: DELIVERY_LIMITS.placentaIntervalMaxMinutes, warnAfterMinutes: DELIVERY_LIMITS.placentaIntervalWarnMinutes });
  });

  it('carries APGAR options 0..10, as the package does', () => {
    const values = fieldOf('stage3.newbornDetails.apgar1').options!.map((option) => Number(option.value));
    expect(values).toEqual(Array.from({ length: DELIVERY_LIMITS.apgar.max - DELIVERY_LIMITS.apgar.min + 1 }, (_, i) => DELIVERY_LIMITS.apgar.min + i));
  });
});

afterAll(() => resetConfigRuntimeForTests());

describe('useDeliveryFields (every Stage 3 input at once)', () => {
  it('gives the same view as useDeliveryField for every input', () => {
    const { result } = renderHook(() => ({
      all: useDeliveryFields(),
      each: DELIVERY_FIELDS.map((def) => ({ id: def.id, view: useDeliveryField(def.id) })),
    }));
    expect(Object.keys(result.current.all)).toHaveLength(DELIVERY_FIELDS.length);
    for (const { id, view } of result.current.each) expect(result.current.all[id]).toEqual(view);
  });

  it('follows a server document and keeps the same object while nothing changes', () => {
    setConfigForTests({ configVersion: 2, ...section('newbornDetails', [{ key: 'sex', label: { en: 'Baby sex' } }]) });
    const { result, rerender } = renderHook(() => useDeliveryFields());
    expect(result.current[F.SEX].labelOverride).toBe('Baby sex');
    const first = result.current;
    rerender({});
    expect(result.current).toBe(first);
  });

  it('is pinned inside <PinnedConfig>: a new version does not change the form mid-entry', () => {
    const { result } = renderHook(() => useDeliveryFields(), { wrapper: PinnedConfig });
    act(() => setConfigForTests({ configVersion: 3, ...section('newbornDetails', [{ key: 'sex', label: { en: 'Changed later' } }]) }));
    expect(result.current[F.SEX].labelOverride).toBeNull();
  });
});
