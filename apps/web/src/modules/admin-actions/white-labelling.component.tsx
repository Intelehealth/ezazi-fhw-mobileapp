import { useEffect, useState, type ReactNode } from 'react';
import alertIcon from '../../assets/svgs/admin/alert-circle-red.svg';
import checkIcon from '../../assets/svgs/admin/check-circle-green.svg';
import { ConfirmDialogComponent } from '../../components/common/confirm-dialog.component';
import { ADMIN_CARD } from '../../components/admin-actions/admin-styles';
import { ColorFieldComponent } from '../../components/admin-actions/color-field.component';
import { ImageUploadCardComponent } from '../../components/admin-actions/image-upload-card.component';
import { LivePreviewComponent } from '../../components/admin-actions/live-preview.component';
import { LoadStateComponent } from '../../components/admin-actions/load-state.component';
import { PublishButtonComponent } from '../../components/admin-actions/publish-button.component';
import { SaveFooterComponent } from '../../components/admin-actions/save-footer.component';
import { SectionHeaderComponent } from '../../components/admin-actions/section-header.component';
import {
  useConfigStatus,
  useThemeConfig,
} from '../../hooks/queries/useAdminConfig';
import {
  useDiscardChanges,
  usePublishSection,
  useSaveTheme,
} from '../../hooks/mutations/useAdminConfigMutations';
import { showToast } from '../../services/toast';
import { formatDayShortMonthYear } from '../../utils/date-format';
import {
  APP_NAME_MAX_LENGTH,
  checkHelpTour,
  checkLogoFile,
  HEX_COLOR,
  isDefaultImage,
  LOGO_MAX_BYTES,
  LOGO_MIN_HEIGHT,
  LOGO_MIN_WIDTH,
  themeImageUrl,
} from '../../utils/theme-config';
import type {
  ConfigKeyStatus,
  ThemeImageKey,
  ThemeSave,
  ThemeSettings,
} from '../../types/admin-config.types';
import type { AdminBrandingSection } from './admin-sections';

const LOGO_HINT = `PNG, JPG or SVG · max ${LOGO_MAX_BYTES / (1024 * 1024)} MB · at least ${LOGO_MIN_WIDTH} × ${LOGO_MIN_HEIGHT} px`;

const CARD = `${ADMIN_CARD} p-6`;

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl bg-[#F9F6FF] p-5">
      <h3 className="text-lg font-bold text-[#450094]">{title}</h3>
      {children}
    </section>
  );
}

/** A picked logo, shown from the file until Save uploads it. */
interface PickedImage {
  file: File;
  url: string;
}

/** The form's values: what is saved until edited. */
interface Draft {
  appName: string;
  primaryColor: string;
  secondaryColor: string;
  helpTourConfig: string;
  logo: PickedImage | null;
  thumbnailLogo: PickedImage | null;
}

function draftOf(theme: ThemeSettings): Draft {
  return {
    appName: theme.appName,
    primaryColor: theme.primaryColor,
    secondaryColor: theme.secondaryColor,
    helpTourConfig: theme.helpTourConfig,
    logo: null,
    thumbnailLogo: null,
  };
}

/** An effect cleanup that lets a picked image's object URL go. */
function revokeOnChange(image: PickedImage | null) {
  return () => {
    if (image) URL.revokeObjectURL(image.url);
  };
}

/** The edits as one Save: only what differs from the saved branding. */
function changesOf(draft: Draft, theme: ThemeSettings): ThemeSave {
  const changes: ThemeSave = {};
  const appName = draft.appName.trim();
  if (appName !== theme.appName) changes.appName = appName;
  if (draft.primaryColor.toUpperCase() !== theme.primaryColor.toUpperCase())
    changes.primaryColor = draft.primaryColor.toUpperCase();
  if (draft.secondaryColor.toUpperCase() !== theme.secondaryColor.toUpperCase())
    changes.secondaryColor = draft.secondaryColor.toUpperCase();
  if (draft.helpTourConfig !== theme.helpTourConfig)
    changes.helpTourConfig = draft.helpTourConfig;
  if (draft.logo) changes.logo = draft.logo.file;
  if (draft.thumbnailLogo) changes.thumbnailLogo = draft.thumbnailLogo.file;
  return changes;
}

/** The application name; blank is refused, as the apps need one. */
function AppNameField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const blank = value.trim() === '';

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor="white-labelling-app-name"
        className="text-sm font-semibold text-[#18171B]"
      >
        Application name
      </label>
      <input
        id="white-labelling-app-name"
        type="text"
        value={value}
        maxLength={APP_NAME_MAX_LENGTH}
        aria-invalid={blank}
        aria-describedby="white-labelling-app-name-hint"
        onChange={event => onChange(event.target.value)}
        className="h-12 w-full max-w-[520px] rounded-lg border border-[#EFE8FF] bg-white px-4 text-sm text-[#18171B] outline-none focus:border-[#450094] aria-[invalid=true]:border-[#C4122F]"
      />
      <p
        id="white-labelling-app-name-hint"
        className={`text-xs ${blank ? 'text-[#C4122F]' : 'text-[#757889]'}`}
      >
        {blank
          ? 'Enter the application name.'
          : `Shown under the app icon. Up to ${APP_NAME_MAX_LENGTH} characters.`}
      </p>
    </div>
  );
}

/** The help tour: JSON checked as it is typed (an array, as IH requires). */
function HelpTourField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const check = checkHelpTour(value);

  return (
    <div className="flex flex-col gap-3">
      <textarea
        aria-label="Help Tour JSON"
        value={value}
        rows={5}
        spellCheck={false}
        onChange={event => onChange(event.target.value)}
        placeholder="Enter your JSON here"
        className="w-full resize-y rounded-lg border border-[#EFE8FF] bg-white p-4 font-mono text-xs leading-5 text-[#18171B] outline-none focus:border-[#450094]"
      />
      {check.valid ? (
        <p className="flex items-center gap-1 text-xs text-[#007850]">
          <img src={checkIcon} alt="" className="h-3.5 w-3.5" />
          Valid JSON
        </p>
      ) : (
        <p className="flex items-center gap-1 text-xs text-[#C4122F]">
          <img src={alertIcon} alt="" className="h-3.5 w-3.5" />
          {value.trim()
            ? `Invalid JSON: ${check.message}`
            : 'Enter the help tour JSON'}
        </p>
      )}
    </div>
  );
}

/** The card's header: the section, View User Manual (no manual yet) and Publish. */
function Header({
  section,
  publish,
}: {
  section: AdminBrandingSection;
  publish: ReactNode;
}) {
  return (
    <SectionHeaderComponent
      icon={section.icon}
      title={section.title}
      subtitle={
        /* Disabled until there is a user manual to link to. */
        <button
          type="button"
          disabled
          title="The user manual isn't available yet"
          className="cursor-pointer text-xs font-semibold text-[#450094] underline disabled:cursor-not-allowed disabled:opacity-50"
        >
          View User Manual
        </button>
      }
      action={publish}
    />
  );
}

function WhiteLabellingForm({
  section,
  theme,
  status,
  statusFailed,
  publish,
}: {
  section: AdminBrandingSection;
  theme: ThemeSettings;
  status: ConfigKeyStatus | undefined;
  statusFailed: boolean;
  publish: ReturnType<typeof usePublishSection>;
}) {
  const save = useSaveTheme(section);
  const discard = useDiscardChanges(section);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  /* The form starts over whenever the saved branding changes: after a Save or Discard. */
  const [draft, setDraft] = useState(() => draftOf(theme));
  const [shown, setShown] = useState(theme);
  if (theme !== shown) {
    setShown(theme);
    setDraft(draftOf(theme));
  }
  const edit = (change: Partial<Draft>) =>
    setDraft(current => ({ ...current, ...change }));

  /* A picked logo's object URL is let go once it is replaced or the form starts over. */
  useEffect(() => revokeOnChange(draft.logo), [draft.logo]);
  useEffect(() => revokeOnChange(draft.thumbnailLogo), [draft.thumbnailLogo]);

  const changes = changesOf(draft, theme);
  const dirty = Object.keys(changes).length > 0;
  const valid =
    draft.appName.trim() !== '' &&
    HEX_COLOR.test(draft.primaryColor) &&
    HEX_COLOR.test(draft.secondaryColor) &&
    checkHelpTour(draft.helpTourConfig).valid;

  const pending = status ? !status.published : false;
  /* A saved draft goes back to the published version on the server; unsaved edits only leave the form. */
  const draftSaved = pending && Boolean(status?.lastPublish);
  const canDiscard = dirty || draftSaved;

  const pick = async (key: ThemeImageKey, file: File) => {
    const problem = await checkLogoFile(file);
    if (problem) {
      showToast('Upload Failed', problem, 'error');
      return;
    }
    edit({ [key]: { file, url: URL.createObjectURL(file) } });
  };

  const imageUrl = (key: ThemeImageKey) =>
    draft[key]?.url ?? themeImageUrl(theme[key]);
  const previewColor = (value: string, saved: string) =>
    HEX_COLOR.test(value) ? value.toUpperCase() : saved;

  const lastPublish = status?.lastPublish;

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
      <section className={CARD}>
        <Header
          section={section}
          publish={
            <PublishButtonComponent
              sectionTitle={section.title}
              status={status}
              statusFailed={statusFailed}
              blockedReason={
                dirty ? 'Save the draft before publishing' : undefined
              }
              disabled={save.isPending || discard.isPending}
              publishing={publish.isPending}
              onPublish={() => publish.mutate()}
            />
          }
        />

        <div className="flex flex-col gap-4">
          <Panel title="App Identity">
            <AppNameField
              value={draft.appName}
              onChange={appName => edit({ appName })}
            />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ImageUploadCardComponent
                label="Upload Logo"
                title={
                  draft.logo
                    ? draft.logo.file.name
                    : isDefaultImage(theme.logo)
                      ? 'Default eZazi logo'
                      : 'Custom logo'
                }
                hint={LOGO_HINT}
                imageUrl={imageUrl('logo')}
                uploading={save.isPending && Boolean(draft.logo)}
                onPick={file => void pick('logo', file)}
              />
              <ImageUploadCardComponent
                label="Upload Thumbnail Logo"
                title={
                  draft.thumbnailLogo
                    ? draft.thumbnailLogo.file.name
                    : isDefaultImage(theme.thumbnailLogo)
                      ? 'Default eZazi thumbnail'
                      : 'Custom thumbnail'
                }
                hint={LOGO_HINT}
                imageUrl={imageUrl('thumbnailLogo')}
                uploading={save.isPending && Boolean(draft.thumbnailLogo)}
                onPick={file => void pick('thumbnailLogo', file)}
              />
            </div>
          </Panel>

          <Panel title="Brand Colors">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ColorFieldComponent
                label="Primary Color"
                hint="Main buttons and key actions, Add Patient and Continue."
                value={draft.primaryColor}
                savedValue={theme.primaryColor}
                onChange={primaryColor => edit({ primaryColor })}
              />
              <ColorFieldComponent
                label="Secondary Color"
                hint="Step indicator, icons, links and selected states."
                value={draft.secondaryColor}
                savedValue={theme.secondaryColor}
                onChange={secondaryColor => edit({ secondaryColor })}
              />
            </div>
          </Panel>

          <Panel title="Help Tour JSON">
            <HelpTourField
              value={draft.helpTourConfig}
              onChange={helpTourConfig => edit({ helpTourConfig })}
            />
          </Panel>
        </div>

        <SaveFooterComponent
          status={status}
          dirty={dirty}
          canDiscard={canDiscard}
          discarding={discard.isPending}
          onDiscard={() => setConfirmingDiscard(true)}
          save={{
            canSave: dirty && valid,
            saving: save.isPending,
            onSave: () => save.mutate(changes),
          }}
        />
      </section>

      <aside className="xl:sticky xl:top-4">
        <LivePreviewComponent
          logoUrl={imageUrl('logo')}
          primaryColor={previewColor(draft.primaryColor, theme.primaryColor)}
          secondaryColor={previewColor(
            draft.secondaryColor,
            theme.secondaryColor
          )}
        />
      </aside>

      {confirmingDiscard && (
        <ConfirmDialogComponent
          message={
            draftSaved && lastPublish
              ? `Discard the ${section.title} draft${dirty ? ' and your unsaved edits' : ''}? The branding goes back to version ${lastPublish.version}, published on ${formatDayShortMonthYear(lastPublish.publishedAt, { comma: false })}.`
              : `Discard your unsaved ${section.title} edits? The form goes back to what is saved.`
          }
          cancelText="Cancel"
          confirmText="Discard"
          onClose={confirmed => {
            setConfirmingDiscard(false);
            if (!confirmed) return;
            if (draftSaved) {
              /* Also drops the unsaved edits when the published values match the draft's. */
              discard.mutate(undefined, {
                onSuccess: () => setDraft(draftOf(theme)),
              });
            } else {
              setDraft(draftOf(theme));
            }
          }}
        />
      )}
    </div>
  );
}

/**
 * White Labelling: the app name, logos, brand colours and help tour, with a
 * live preview beside them. Edits stay in the form (the preview follows
 * them) until Save Draft stores them all at once; they stay a draft until
 * Publish, after a confirmation, releases them to the apps. Discard Changes
 * drops unsaved edits, and takes a saved draft back to the published
 * version.
 */
export function WhiteLabellingComponent({
  section,
}: {
  section: AdminBrandingSection;
}) {
  const { data: theme, isPending, error, refetch } = useThemeConfig();
  const { data: status, isError: statusFailed } = useConfigStatus();
  const publish = usePublishSection(section);
  const sectionStatus = status?.keys.find(key => key.key === section.configKey);

  if (theme) {
    return (
      <WhiteLabellingForm
        section={section}
        theme={theme}
        status={sectionStatus}
        statusFailed={statusFailed}
        publish={publish}
      />
    );
  }

  return (
    <section className={CARD}>
      <Header
        section={section}
        publish={
          <PublishButtonComponent
            sectionTitle={section.title}
            status={undefined}
            statusFailed={false}
            publishing={false}
            onPublish={publish.mutate}
          />
        }
      />
      <LoadStateComponent
        what="branding"
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
      />
    </section>
  );
}
