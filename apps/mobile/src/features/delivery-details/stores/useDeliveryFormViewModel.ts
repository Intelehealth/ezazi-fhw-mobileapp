import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import {
  buildDeliverySummary,
  DELIVERY_FIELDS,
  DELIVERY_FIELD_ID as F,
  DELIVERY_SECTIONS,
  filterDigits,
  getDeliverySectionFields,
  isDeliveryFieldVisible,
} from '@ezazi/clinical-rules';
import type { DeliveryFieldId, DeliverySectionId, DeliverySummary, DeliveryWarning } from '@ezazi/clinical-rules';

import { useBirthWeightBounds, useDeliveryFields } from '@/core/config/published';
import type { FieldView } from '@/core/config/published';
import { getDb } from '@/core/db';
import { readDeliveryRecord } from '@/core/delivery/deliveryRecord';
import { readWriterIdentity } from '@/core/session/writerIdentity';
import { isoDayOf, nowMs } from '@/core/utils/datetime';
import { logger } from '@/core/utils/logger';

import { readDeliveryContext } from '../data/deliveryReader';
import { openDeliveryFormSession } from '../data/deliveryFormSession';
import { saveDelivery, updateDelivery } from '../data/deliveryRepository';
import { activeLabourDay, clampDateLimits, resolveDateLimit } from '../domain/dateLimits';
import {
  DELIVERY_TAB_IDS,
  deliveryValuesDiffer,
  fromDeliveryInput,
  initialDeliveryValues,
  LOCKED_IN_EDIT,
  isListInput,
  tabOfField,
  toDeliveryInput,
  withoutHiddenAnswers,
  type DeliveryFormValues,
} from '../domain/deliveryForm';
import {
  collectDeliveryErrors,
  createDeliveryFormSchema,
  deliveryErrorMessage,
  deliveryWarningMessage,
  type DeliveryRuleContext,
} from '../domain/deliveryForm.schema';

export type SaveState = 'idle' | 'saving' | 'failed';

export interface DeliveryTabView {
  id: DeliverySectionId;
  labelKey: string;
  androidLabel: string;
  errorCount: number;
}

export interface DeliveryFormViewModel {
  tabs: DeliveryTabView[];
  tabIndex: number;
  setTabIndex: (index: number) => void;
  isFirstTab: boolean;
  isLastTab: boolean;
  /** The inputs of a tab the form shows for the answers so far, in Android's order. */
  visibleFieldsOf: (tab: DeliverySectionId) => DeliveryFieldId[];
  /** The input as the admin configured it. */
  field: (id: DeliveryFieldId) => FieldView;
  value: (id: DeliveryFieldId) => string | string[];
  setValue: (id: DeliveryFieldId, value: string | string[]) => void;
  /** The input's Save error text, once its tab has been tried. */
  error: (id: DeliveryFieldId) => string | undefined;
  /** A non-blocking caution under an input (the prolonged third stage under the placenta time). */
  warning: (id: DeliveryFieldId) => string | undefined;
  /** The picker's earliest and latest day (`YYYY-MM-DD`) for a date input, from the config's limits. */
  dateLimits: (id: DeliveryFieldId) => { minDate: string | null; maxDate: string | null };
  /** Back in the bottom bar: the previous tab. */
  goBack: () => void;
  /** Next / Continue: checks this tab, then moves on; on the last tab: the full check and Save. */
  goNext: () => void;
  nextLabelKey: 'delivery.next' | 'delivery.continue' | 'delivery.save' | 'delivery.update';
  nextDisabled: boolean;
  /** Edit of a saved delivery (2026-12-29): the form opens with the stored answers. */
  isEdit: boolean;
  /** Read-only in Edit (`LOCKED_IN_EDIT`). */
  locked: (id: DeliveryFieldId) => boolean;
  /** Edit: an answer differs from the stored one (Update is enabled, leaving asks first). New form: always true. */
  hasChanges: boolean;
  saveState: SaveState;
  dismissSaveError: () => void;
  /** The visit already has a delivery (opened twice, or saved on another path): the form has nothing to do. */
  alreadyRecorded: boolean;
  /** Set when a try fails: the first input in error, for the tab to scroll to. `seq` is new each time, so the same input scrolls again. */
  focusRequest: { id: DeliveryFieldId; seq: number } | null;
}

interface DeliveryFormInput {
  visitUuid: string;
  /** 'edit': change the visit's saved delivery instead of saving a new one (2026-12-29). */
  mode?: 'new' | 'edit';
  /** The delivery was saved: leave the form (the screen goes back to the Timeline). */
  /** The summary of what was saved, read back from the database (for the success dialog, 2026-12-29). */
  onSaved: (summary: DeliverySummary) => void;
  /** The visit already had a delivery: leave, nothing was written. */
  onAlreadyRecorded: () => void;
}

const fieldsOf = (tab: DeliverySectionId): DeliveryFieldId[] => getDeliverySectionFields(tab).map((definition) => definition.id);

/**
 * The delivery form's ViewModel: three tabs over one react-hook-form, the package's Save rules through zod, and ONE
 * save at the end (no draft, labour ADR-0007; Android has one form and one Save). It holds the visit's Stage 1/2 cards while
 * the form is open (`openDeliveryFormSession`) and releases them when it goes away, saved or not. Next checks only its
 * own tab; the last tab's button runs every rule and saves, or jumps to the first tab in error.
 */
export function useDeliveryFormViewModel({
  visitUuid,
  mode = 'new',
  onSaved,
  onAlreadyRecorded,
}: DeliveryFormInput): DeliveryFormViewModel {
  const isEdit = mode === 'edit';
  const { t } = useTranslation();
  const fields = useDeliveryFields();
  const birthWeightBounds = useBirthWeightBounds();
  const openedAtMs = useRef(nowMs()); // the delivery encounter's time: when the form was opened (Android)
  const [activeLabourDiagnosed, setActiveLabourDiagnosed] = useState<string | null>(null);
  const [alreadyRecorded, setAlreadyRecorded] = useState(false);
  const [tabIndex, setTabIndex] = useState(0);
  const [tried, setTried] = useState<ReadonlySet<DeliverySectionId>>(() => new Set());
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [focusRequest, setFocusRequest] = useState<{ id: DeliveryFieldId; seq: number } | null>(null);
  // One save at a time, decided at the tap: state is not updated yet when a second quick tap arrives (the writer is
  // read asynchronously). Released when the checks or the save fail; kept after a save, as the screen is leaving.
  const saveLock = useRef(false);

  // The cards of this visit wait while the form is open; they go on if it is left.
  useEffect(() => {
    const session = openDeliveryFormSession(visitUuid);
    return () => void session.close();
  }, [visitUuid]);

  // What the form reads from the visit: the active-labour time (Save rule, date limit) and whether a delivery exists.
  useEffect(() => {
    try {
      const context = readDeliveryContext(visitUuid, getDb());
      setActiveLabourDiagnosed(context.activeLabourDiagnosed);
      if (!isEdit && (context.deliveryExists || context.postpartumStarted)) {
        setAlreadyRecorded(true);
      }
    } catch (error: unknown) {
      logger.error('[deliveryDetails] context read failed', visitUuid, error);
    }
  }, [visitUuid, isEdit]);

  const ruleContext: DeliveryRuleContext = useMemo(
    () => ({ activeLabourDiagnosed, birthWeightBounds, fields }),
    [activeLabourDiagnosed, birthWeightBounds, fields],
  );
  const schema = useMemo(() => createDeliveryFormSchema(ruleContext, t), [ruleContext, t]);
  const form = useForm<DeliveryFormValues>({ defaultValues: initialDeliveryValues(), resolver: zodResolver(schema) });
  const values = form.watch();

  // Edit: the stored answers, read once; the form starts from them and Update compares against them.
  const [storedValues, setStoredValues] = useState<DeliveryFormValues | null>(null);
  useEffect(() => {
    if (!isEdit) return;
    try {
      const record = readDeliveryRecord(visitUuid, getDb());
      if (!record) {
        logger.warn('[deliveryDetails] edit opened, but the visit has no saved delivery', visitUuid);
        return;
      }
      const stored = fromDeliveryInput(record.input);
      setStoredValues(stored);
      form.reset(stored);
    } catch (error: unknown) {
      logger.error('[deliveryDetails] the saved delivery could not be read for edit', visitUuid, error);
    }
    // form is stable (react-hook-form); read once per visit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visitUuid, isEdit]);
  const hasChanges = !isEdit || (storedValues !== null && deliveryValuesDiffer(values, storedValues));
  const errors = form.formState.errors as Partial<Record<DeliveryFieldId, { message?: string }>>;

  const input = useMemo(() => toDeliveryInput(values), [values]);
  const { warnings } = useMemo(() => collectDeliveryErrors(values, ruleContext, nowMs()), [values, ruleContext]);

  const tabs: DeliveryTabView[] = DELIVERY_SECTIONS.map((section) => ({
    id: section.id,
    labelKey: section.labelKey,
    androidLabel: section.androidLabel,
    // Only inputs the form shows count: a hidden input keeps no answer and no error.
    errorCount: fieldsOf(section.id).filter((id) => errors[id] && isDeliveryFieldVisible(id, input)).length,
  }));

  // Once a tab has been tried, its errors follow the answers: fixing one clears it at once.
  const revalidate = (attempted: ReadonlySet<DeliverySectionId>) => {
    const names = DELIVERY_FIELDS.filter((definition) => attempted.has(definition.section)).map((definition) => definition.id);
    if (names.length > 0) void form.trigger(names);
  };

  const setValue = (id: DeliveryFieldId, value: string | string[]) => {
    if (isEdit && LOCKED_IN_EDIT.includes(id)) return;
    const typed = id === F.BIRTH_WEIGHT && typeof value === 'string' ? filterDigits(value) : value;
    const next = withoutHiddenAnswers({ ...form.getValues(), [id]: typed });
    for (const definition of DELIVERY_FIELDS) {
      const current = form.getValues(definition.id);
      const wanted = next[definition.id];
      const changed = isListInput(definition.id)
        ? JSON.stringify(current) !== JSON.stringify(wanted)
        : current !== wanted;
      if (changed) form.setValue(definition.id, wanted, { shouldDirty: true });
    }
    revalidate(tried);
  };

  const askToFocus = (id: DeliveryFieldId | undefined) => {
    if (id) setFocusRequest((previous) => ({ id, seq: (previous?.seq ?? 0) + 1 }));
  };

  // Android stops at the first error and focuses it: the first tab in error opens and scrolls to that input.
  const jumpToFirstTabInError = (names: readonly DeliveryFieldId[]) => {
    const first = DELIVERY_TAB_IDS.findIndex((tab) => names.some((name) => tabOfField(name) === tab));
    if (first < 0) return;
    setTabIndex(first);
    askToFocus(fieldsOf(DELIVERY_TAB_IDS[first]!).find((id) => names.includes(id)));
  };

  const trySave = () => {
    if (saveLock.current) return;
    saveLock.current = true;
    setSaveState('saving');
    const allTabs: ReadonlySet<DeliverySectionId> = new Set(DELIVERY_TAB_IDS);
    setTried(allTabs);
    void form.handleSubmit(
      (submitted) => void save(submitted),
      (invalid) => {
        saveLock.current = false;
        setSaveState('idle');
        jumpToFirstTabInError(Object.keys(invalid) as DeliveryFieldId[]);
      },
    )();
  };

  const save = async (submitted: DeliveryFormValues) => {
    try {
      const writer = await readWriterIdentity();
      if (!writer) throw new Error('no logged-in writer');
      if (isEdit) {
        update(submitted, writer);
        return;
      }
      const result = saveDelivery(
        {
          visitUuid,
          input: toDeliveryInput(submitted),
          openedAtMs: openedAtMs.current,
          birthWeightBounds,
          writer,
          now: nowMs(),
        },
        getDb(),
      );
      switch (result.kind) {
        case 'saved': {
          // What the dialog shows is what is stored: read back, not the form's own copy. A failed read never hides the
          // save: the dialog then shows dashes.
          onSaved(readBackSummary());
          return;
        }
        case 'alreadySaved':
          setAlreadyRecorded(true);
          onAlreadyRecorded();
          return;
        case 'invalid':
          // The form checked the same rules, so this is a rule the form missed: say where, never write.
          logger.error('[deliveryDetails] the package refused answers the form accepted', result.errors);
          for (const error of result.errors) form.setError(error.id, { type: 'custom', message: deliveryErrorMessage(error, t) });
          saveLock.current = false;
          setSaveState('idle');
          jumpToFirstTabInError(result.errors.map((error) => error.id));
          return;
        case 'failed':
          throw result.error;
      }
    } catch (error: unknown) {
      logger.error('[deliveryDetails] save failed', error);
      saveLock.current = false;
      setSaveState('failed');
    }
  };

  const readBackSummary = () => {
    // What the dialog shows is what is stored: read back, not the form's own copy. A failed read never hides the save:
    // the dialog then shows dashes.
    try {
      return readDeliveryRecord(visitUuid, getDb())?.summary ?? buildDeliverySummary({});
    } catch (error: unknown) {
      logger.error('[deliveryDetails] saved, but the summary could not be read back', error);
      return buildDeliverySummary({});
    }
  };

  const update = (submitted: DeliveryFormValues, writer: NonNullable<Awaited<ReturnType<typeof readWriterIdentity>>>) => {
    const result = updateDelivery(
      { visitUuid, input: toDeliveryInput(submitted), birthWeightBounds, writer, now: nowMs() },
      getDb(),
    );
    switch (result.kind) {
      case 'updated':
      case 'unchanged':
        onSaved(readBackSummary());
        return;
      case 'invalid':
        logger.error('[deliveryDetails] the package refused edited answers the form accepted', result.errors);
        for (const error of result.errors) form.setError(error.id, { type: 'custom', message: deliveryErrorMessage(error, t) });
        saveLock.current = false;
        setSaveState('idle');
        jumpToFirstTabInError(result.errors.map((error) => error.id));
        return;
      case 'notEditable':
        throw new Error(`delivery not editable: ${result.reason}`);
      case 'failed':
        throw result.error;
    }
  };

  const isLastTab = tabIndex === DELIVERY_TAB_IDS.length - 1;

  const goNext = () => {
    if (isLastTab) {
      trySave();
      return;
    }
    // Next checks only this tab; an input on a later tab is not asked for yet.
    const tab = DELIVERY_TAB_IDS[tabIndex]!;
    const attempted = new Set(tried).add(tab);
    setTried(attempted);
    void form.trigger(fieldsOf(tab)).then((valid) => {
      if (valid) setTabIndex((index) => Math.min(index + 1, DELIVERY_TAB_IDS.length - 1));
      else askToFocus(fieldsOf(tab).find((id) => form.getFieldState(id).error));
    });
  };

  const warningFor = (id: DeliveryFieldId): string | undefined => {
    if (id !== F.PLACENTA_TIME) return undefined;
    const caution = warnings.find((warning): warning is DeliveryWarning => warning.kind === 'prolongedThirdStage');
    return caution ? deliveryWarningMessage(caution, t) : undefined;
  };

  const dateLimits = (id: DeliveryFieldId) => {
    const limits = fields[id].limits;
    const sources = {
      activeLabourDiagnosed,
      deliveryDate: typeof values[F.DATE_OF_DELIVERY] === 'string' && values[F.DATE_OF_DELIVERY] !== '' ? (values[F.DATE_OF_DELIVERY] as string) : null,
    };
    const now = nowMs();
    const resolved = { minDate: resolveDateLimit(limits?.minDate, now, sources), maxDate: resolveDateLimit(limits?.maxDate, now, sources) };
    // An admin's range may never hide a day Save accepts (e.g. maxDate "-1 days" would lock today out).
    if (id === F.DATE_OF_DELIVERY) return clampDateLimits(resolved, isoDayOf(now), activeLabourDay(sources));
    if (id === F.PLACENTA_DATE) return clampDateLimits(resolved, isoDayOf(now), sources.deliveryDate);
    return resolved;
  };

  return {
    tabs,
    tabIndex,
    setTabIndex,
    isFirstTab: tabIndex === 0,
    isLastTab,
    visibleFieldsOf: (tab) => fieldsOf(tab).filter((id) => isDeliveryFieldVisible(id, input)),
    field: (id) => fields[id],
    value: (id) => values[id] ?? (isListInput(id) ? [] : ''),
    setValue,
    error: (id) => errors[id]?.message,
    warning: warningFor,
    dateLimits,
    goBack: () => setTabIndex((index) => Math.max(0, index - 1)),
    goNext,
    nextLabelKey: isLastTab ? (isEdit ? 'delivery.update' : 'delivery.save') : tabIndex === 0 ? 'delivery.next' : 'delivery.continue',
    // Edit: Update waits for a change (decided 2026-12-29); Next and Continue never do.
    nextDisabled: saveState === 'saving' || (isLastTab && !hasChanges),
    isEdit,
    locked: (id) => isEdit && LOCKED_IN_EDIT.includes(id),
    hasChanges,
    saveState,
    dismissSaveError: () => setSaveState('idle'),
    alreadyRecorded,
    focusRequest,
  };
}
