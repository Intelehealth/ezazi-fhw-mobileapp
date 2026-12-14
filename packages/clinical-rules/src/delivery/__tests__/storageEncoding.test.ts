import { describe, it, expect } from 'vitest';
import { encodeAmtsl, encodeBirthType, encodeCongenitalAnomaly, encodeWithDetails } from '../../storage/deliveryText';

/**
 * A literal port of Android's encoders (`DeliveryDetailsUIController.handleOtherField`, `WomenDeliveryDetailsActivity.
 * handleConditionalField`, whitelabel-master 4a010a3) is the reference; the package must match it on every case.
 */
function androidHandleOtherField(main: string | null, other: string | null, triggers = ['Other']): string {
  if (main === null) return '';
  const m = main.trim();
  const details = (other ?? '').trim();
  const items = m.split(',').map((i) => i.trim());
  const triggered = items.some((item) => triggers.some((t) => t.toLowerCase() === item.toLowerCase()));
  return triggered && details.length > 0 ? `${m} - ${details}` : m;
}

function androidHandleConditionalField(key: string, yesNo: string | null, selected: string | null, other: string | null): string {
  const clean = yesNo?.trim();
  if (!clean) return '';
  const parts = [`"${key}": "${clean}"`];
  if (clean.toLowerCase() === 'yes') {
    const options = selected?.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
    if (options && options.length > 0) parts.push(`"${key}": [${options.map((o) => `"${o}"`).join(', ')}]`);
    const cleanOther = other?.trim();
    if (cleanOther) parts.push(`"other_text": "${cleanOther}"`);
  }
  return `{ ${parts.join(', ')} }`;
}

describe('encodeWithDetails (Android handleOtherField)', () => {
  const cases: [string | null, string | null, string[]?][] = [
    ['Other', 'Vacuum', undefined],
    ['Other', '', undefined],
    ['Other', '  ', undefined],
    ['Other', null, undefined],
    ['other', 'x', undefined],
    ['Normal Vaginal Delivery', 'ignored', undefined],
    ['Yes', 'cord around neck', ['Yes']],
    ['No', 'ignored', ['Yes']],
    ['A, B, Other', 'details', undefined],
    ['A,Other', 'details', undefined],
    [' Other ', ' padded ', undefined],
    [null, 'x', undefined],
    ['', 'x', undefined],
  ];
  it.each(cases)('%j + %j', (main, other, triggers) => {
    expect(encodeWithDetails(main, other, triggers)).toBe(androidHandleOtherField(main, other, triggers));
  });

  it('stores the documented shapes', () => {
    expect(encodeWithDetails('Other', 'Vacuum')).toBe('Other - Vacuum');
    expect(encodeWithDetails('Yes', 'cord', ['Yes'])).toBe('Yes - cord');
    expect(encodeWithDetails('No', 'cord', ['Yes'])).toBe('No');
  });
});

describe('encodeAmtsl', () => {
  it('joins the picks with ", " and appends the free text to the WHOLE string', () => {
    expect(encodeAmtsl(['Oxytocin 10 IU intramuscular (IM)', 'Other'], 'Ergometrine')).toBe('Oxytocin 10 IU intramuscular (IM), Other - Ergometrine');
  });
  it('None alone is "None"; no Other means no details', () => {
    expect(encodeAmtsl(['None'], 'ignored')).toBe('None');
    expect(encodeAmtsl(['Misoprostol 400 µg Oral'], 'ignored')).toBe('Misoprostol 400 µg Oral');
  });
  it('matches the Android reference', () => {
    const picks = ['Oxytocin 10 IU slow intravenous (IV)', 'Carbetocin 100 µg intravenous (IV)', 'Other'];
    expect(encodeAmtsl(picks, 'free')).toBe(androidHandleOtherField(picks.join(', '), 'free'));
  });
});

describe('encodeBirthType', () => {
  it('writes Stillbirth-Fresh / Stillbirth-Macerated with a hyphen and no spaces', () => {
    expect(encodeBirthType('Stillbirth', 'Fresh')).toBe('Stillbirth-Fresh');
    expect(encodeBirthType('Stillbirth', 'Macerated')).toBe('Stillbirth-Macerated');
  });
  it('keeps "Stillbirth" when no type was picked, and never decorates a Live Birth', () => {
    expect(encodeBirthType('Stillbirth', null)).toBe('Stillbirth');
    expect(encodeBirthType('Live Birth', 'Fresh')).toBe('Live Birth');
    expect(encodeBirthType(null, 'Fresh')).toBe('');
  });
});

describe('encodeCongenitalAnomaly (hand-built text, duplicate key included)', () => {
  it('No: one key', () => {
    expect(encodeCongenitalAnomaly('No', [], null)).toBe('{ "CONGENITAL_ANOMALY": "No" }');
  });
  it('Yes: the key TWICE, then other_text, exactly as Android writes it', () => {
    expect(encodeCongenitalAnomaly('Yes', ['Hypospadias', 'Other'], 'rare')).toBe(
      '{ "CONGENITAL_ANOMALY": "Yes", "CONGENITAL_ANOMALY": ["Hypospadias", "Other"], "other_text": "rare" }',
    );
  });
  it('Yes without a list or text: only the first key', () => {
    expect(encodeCongenitalAnomaly('Yes', [], '')).toBe('{ "CONGENITAL_ANOMALY": "Yes" }');
  });
  it('unanswered is empty; the text is NOT escaped (Android compatibility)', () => {
    expect(encodeCongenitalAnomaly(null, ['x'], 'y')).toBe('');
    expect(encodeCongenitalAnomaly('Yes', ['Other'], 'say "hi"')).toContain('"other_text": "say "hi""');
  });
  it('matches the Android reference on a grid', () => {
    const lists = [[], ['Hypospadias'], ['Gastroschisis', 'Other'], ['Oro-facial clefts (Cleft lip/cleft palate)']];
    for (const answer of ['Yes', 'No', 'yes', null, ' Yes ']) {
      for (const list of lists) {
        for (const other of [null, '', 'note']) {
          expect(encodeCongenitalAnomaly(answer, list, other)).toBe(androidHandleConditionalField('CONGENITAL_ANOMALY', answer, list.join(', '), other));
        }
      }
    }
  });
});
