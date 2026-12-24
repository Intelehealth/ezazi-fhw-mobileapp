import { describe, expect, it } from 'vitest';
import { toAdminFieldTabs } from '../../utils/admin-fields';
import { apiField } from '../fixtures/admin-config';

describe('toAdminFieldTabs', () => {
  it('patient registration: one tab per section, address levels first, locks and derived fields', () => {
    const tabs = toAdminFieldTabs('patientRegistration', {
      registration: {
        sections: [
          {
            key: 'personal',
            label: { en: 'Personal' },
            isEnabled: true,
            fields: [
              apiField({
                id: 1,
                key: 'firstName',
                label: { en: 'First Name' },
                isLocked: true,
                isMandatory: true,
              }),
              apiField({
                id: 2,
                key: 'gender',
                label: { en: 'Gender' },
                isEditable: undefined,
                isLocked: true,
              }),
              apiField({
                id: 3,
                key: 'dateOfBirth',
                label: { en: 'Date of birth' },
              }),
              apiField({
                id: 4,
                key: 'age',
                label: { en: 'Age (years)' },
                derivedFrom: 'dateOfBirth',
              }),
            ],
          },
          {
            key: 'address',
            label: { en: 'Address' },
            isEnabled: true,
            addressHierarchy: {
              levels: [
                apiField({
                  id: 5,
                  key: 'country',
                  label: { en: 'Country' },
                  isEditable: undefined,
                }),
              ],
            },
            fields: [
              apiField({
                id: 6,
                key: 'postalCode',
                label: { en: 'Postal code' },
              }),
            ],
          },
        ],
      },
    });

    expect(tabs.map(t => [t.key, t.label])).toEqual([
      ['personal', 'Personal'],
      ['address', 'Address'],
    ]);
    const [personal, address] = tabs;
    expect(personal.fields.map(f => f.number)).toEqual(['1', '2', '3', '4']);
    expect(personal.fields[0]).toMatchObject({
      title: 'First Name',
      isLocked: true,
      canToggle: { isEnabled: false, isMandatory: false, isEditable: true },
    });
    expect(personal.fields[1]).toMatchObject({
      isEditable: null,
      canToggle: { isEditable: false },
    });
    expect(personal.fields[3]).toMatchObject({
      parentTitle: 'Date of birth',
      canToggle: { isEnabled: false, isMandatory: false, isEditable: false },
    });
    expect(address.fields.map(f => f.key)).toEqual(['country', 'postalCode']);
  });

  it('stage 3 / 4: numbers a follows-parent field under the row above it', () => {
    const tabs = toAdminFieldTabs('stage3', {
      stage3: {
        sections: [
          {
            key: 'deliveryDetails',
            label: { en: 'Woman delivery details' },
            isEnabled: true,
            fields: [
              apiField({
                id: 1,
                key: 'modeOfDelivery',
                label: { en: 'Mode of delivery' },
                isLocked: true,
                isMandatoryLocked: true,
              }),
              apiField({
                id: 2,
                key: 'modeOfDeliveryOther',
                followsParent: true,
              }),
              apiField({
                id: 3,
                key: 'perinealTear',
                label: { en: 'Perineal tear' },
                isMandatoryLocked: false,
              }),
              apiField({
                id: 4,
                key: 'perinealTearDegree',
                isMandatoryLocked: false,
              }),
            ],
          },
        ],
      },
    });

    const rows = tabs[0].fields;
    expect(rows.map(r => r.number)).toEqual(['1', '1.1', '2', '3']);
    expect(rows[1]).toMatchObject({
      parentTitle: 'Mode of delivery',
      canToggle: { isEnabled: false, isMandatory: false, isEditable: false },
    });
    expect(rows[0].canToggle).toEqual({
      isEnabled: false,
      isMandatory: false,
      isEditable: true,
    });
    expect(rows[2].canToggle).toEqual({
      isEnabled: true,
      isMandatory: true,
      isEditable: true,
    });
  });

  it("visit details: the backend's sections are the tabs, children nested under their parent option", () => {
    const tabs = toAdminFieldTabs('visitDetails', {
      visitDetails: {
        sections: [
          {
            key: 'admission',
            label: { en: 'Admission' },
            isEnabled: true,
            fields: [
              apiField({ id: 1, key: 'admissionDate', section: 'admission' }),
              apiField({ id: 2, key: 'hospitalId', section: 'admission' }),
            ],
          },
          {
            key: 'labourDetails',
            label: { en: 'Labour details' },
            isEnabled: true,
            fields: [
              apiField({ id: 3, key: 'labourOnset', section: 'labourDetails' }),
              apiField({
                id: 4,
                key: 'ruptureMembraneStatus',
                label: { en: 'Ruptured membrane' },
                section: 'labourDetails',
                isLocked: true,
                options: [
                  {
                    value: 'Known',
                    children: [
                      apiField({
                        id: 5,
                        key: 'rupturedMembranesDate',
                        parentKey: 'ruptureMembraneStatus',
                        parentValue: 'Known',
                      }),
                      apiField({
                        id: 6,
                        key: 'rupturedMembranesTime',
                        parentKey: 'ruptureMembraneStatus',
                        parentValue: 'Known',
                      }),
                    ],
                  },
                  { value: 'Unknown' },
                ],
              }),
            ],
          },
        ],
        parityVsAge: {},
      },
    });

    expect(tabs.map(t => [t.key, t.label])).toEqual([
      ['admission', 'Admission'],
      ['labourDetails', 'Labour details'],
    ]);
    const labour = tabs[1].fields;
    expect(labour.map(r => [r.key, r.number, r.parentTitle])).toEqual([
      ['labourOnset', '1', null],
      ['ruptureMembraneStatus', '2', null],
      ['rupturedMembranesDate', '2.1', 'Ruptured membrane'],
      ['rupturedMembranesTime', '2.2', 'Ruptured membrane'],
    ]);
    expect(labour[2].canToggle).toEqual({
      isEnabled: false,
      isMandatory: false,
      isEditable: false,
    });
  });

  it('numbers a child of a child a level further down', () => {
    const [tab] = toAdminFieldTabs('stage3', {
      stage3: {
        sections: [
          {
            key: 'newbornDetails',
            label: { en: 'Newborn details' },
            isEnabled: true,
            fields: [
              apiField({
                id: 1,
                key: 'congenitalAnomalies',
                label: { en: 'Congenital anomalies' },
                options: [
                  {
                    value: 'Yes',
                    children: [
                      apiField({
                        id: 2,
                        key: 'congenitalAnomalyType',
                        label: { en: 'Specify anomaly' },
                        followsParent: true,
                        options: [
                          {
                            value: 'Other',
                            children: [
                              apiField({
                                id: 3,
                                key: 'congenitalAnomalyOther',
                                followsParent: true,
                              }),
                            ],
                          },
                        ],
                      }),
                    ],
                  },
                ],
              }),
            ],
          },
        ],
      },
    });
    expect(tab.fields.map(r => [r.key, r.number, r.parentTitle])).toEqual([
      ['congenitalAnomalies', '1', null],
      ['congenitalAnomalyType', '1.1', 'Congenital anomalies'],
      ['congenitalAnomalyOther', '1.1.1', 'Specify anomaly'],
    ]);
  });

  it('throws on the old flat visit details shape', () => {
    expect(() =>
      toAdminFieldTabs('visitDetails', {
        visitDetails: { fields: [apiField()] },
      })
    ).toThrow('Unexpected response from the server.');
  });

  it('falls back to the admin name when a field has no English label', () => {
    const [tab] = toAdminFieldTabs('stage4', {
      stage4: {
        sections: [
          {
            key: 'womanMonitoring',
            label: null,
            isEnabled: true,
            fields: [apiField({ name: 'Pulse (woman)', label: null })],
          },
        ],
      },
    });
    expect(tab.label).toBe('womanMonitoring');
    expect(tab.fields[0]).toMatchObject({
      title: 'Pulse (woman)',
      label: { en: 'Pulse (woman)' },
    });
  });

  it('throws on a body of another shape', () => {
    expect(() =>
      toAdminFieldTabs('stage4', { stage3: { sections: [] } })
    ).toThrow('Unexpected response from the server.');
  });
});
