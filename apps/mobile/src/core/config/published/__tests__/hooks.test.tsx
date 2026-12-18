import '@/core/i18n';
import { act, render, renderHook, screen } from '@testing-library/react-native';
import type { ResolvedConfig } from '@ezazi/services';
import type { ReactNode } from 'react';
import { Text } from '@/core/ui/Text';
import { ConfigField, PinnedConfig, useAlertTable, useFeature, useField, useRangeTable, useRiskScore } from '..';
import { resetConfigRuntimeForTests, usePublishedConfigStore } from '../runtime/configStore';
import { resolveWithFallback } from '../runtime/fallback';

jest.mock('@/core/api/config.api', () => ({ fetchPublishedConfig: jest.fn() }));

function serverConfig(doc: Record<string, unknown>): ResolvedConfig {
  const result = resolveWithFallback({ schemaVersion: 1, ...doc }, 'default');
  if (result.kind !== 'resolved') throw new Error(JSON.stringify(result.issues));
  return result.config;
}

const hideMiddleName = (configVersion: number) =>
  serverConfig({
    configVersion,
    screens: { registration: { sections: [{ key: 'personal', fields: [{ key: 'middleName', isEnabled: false }] }] } },
  });

const publish = (config: ResolvedConfig) => act(() => usePublishedConfigStore.setState({ config }));

beforeEach(() => resetConfigRuntimeForTests());

describe('useFeature / useField / useRangeTable', () => {
  it('read the live config and follow a new version', () => {
    const { result } = renderHook(() => ({
      stage4: useFeature('stage4'),
      middle: useField('registration.personal.middleName'),
    }));
    expect(result.current.stage4).toBe(true);
    expect(result.current.middle.visible).toBe(true);

    publish(serverConfig({ configVersion: 2, features: { stage4: { isEnabled: false } } }));
    expect(result.current.stage4).toBe(false);
  });

  it('give the code layers\' ranges, alerts and risk numbers while clinical sign-off is off', () => {
    publish(
      serverConfig({
        configVersion: 2,
        riskScore: { redObs: 2 },
        screens: { stage1: { fields: [{ key: 'pulse', validation: { min: 40, max: 200 }, alert: { below: 50, atOrAbove: 130 } }] } },
      }),
    );
    const { result } = renderHook(() => ({
      s1: useRangeTable('stage1'),
      field: useField('stage1.pulse'),
      alerts: useAlertTable('stage1'),
      risk: useRiskScore(),
    }));
    expect(result.current.s1.pulse).toMatchObject({ min: 30, max: 250 });
    expect(result.current.field.range).toMatchObject({ min: 30, max: 250 });
    expect(result.current.field.validation).not.toHaveProperty('min', 40);
    expect(result.current.alerts.pulse).toMatchObject({ below: 60, atOrAbove: 120 });
    expect(result.current.risk.redObs).toBe(1);
  });
});

describe('<PinnedConfig>', () => {
  it('keeps the config the form opened with, and does not re-render on a new version', () => {
    const wrapper = ({ children }: { children: ReactNode }) => <PinnedConfig>{children}</PinnedConfig>;
    let renders = 0;
    const { result } = renderHook(
      () => {
        renders += 1;
        return useField('registration.personal.middleName');
      },
      { wrapper },
    );
    const before = renders;
    publish(hideMiddleName(2));
    expect(result.current.visible).toBe(true);
    expect(renders).toBe(before);
  });
});

describe('<ConfigField>', () => {
  it('renders the field with its config, and nothing once hidden', () => {
    render(
      <ConfigField path="registration.personal.middleName">
        {(field) => <Text>{`middle required=${String(field.required)}`}</Text>}
      </ConfigField>,
    );
    expect(screen.getByText('middle required=false')).toBeTruthy();
    publish(hideMiddleName(2));
    expect(screen.queryByText(/middle/)).toBeNull();
  });
});
