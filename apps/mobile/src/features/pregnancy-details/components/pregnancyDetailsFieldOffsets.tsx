import { createContext, useContext } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import type { FieldPath } from 'react-hook-form';
import type { PregnancyDetailsFormValues } from '../domain/pregnancyDetailsForm.schema';

/** A form path a Continue can fail on, e.g. 'labour.labourOnset'. */
export type PregnancyDetailsFieldPath = FieldPath<PregnancyDetailsFormValues>;

/** Where each field's block sits in its step, by path. Filled by onLayout. */
export type PregnancyDetailsFieldOffsets = Partial<Record<PregnancyDetailsFieldPath, number>>;

/** Gives a block's onLayout. The block holds every path passed in. */
export type RecordFieldOffset = (
  ...paths: PregnancyDetailsFieldPath[]
) => (event: LayoutChangeEvent) => void;

/** Writes each block's y into `offsets`, under every path it holds. */
export function createFieldOffsetRecorder(
  offsets: PregnancyDetailsFieldOffsets,
): RecordFieldOffset {
  return (...paths) =>
    (event) => {
      const { y } = event.nativeEvent.layout;
      paths.forEach((path) => {
        offsets[path] = y;
      });
    };
}

const ignore: RecordFieldOffset = () => () => undefined;

const FieldOffsetsContext = createContext<RecordFieldOffset>(ignore);

/** The screen wraps the open step in this. A step rendered alone records nothing. */
export const PregnancyDetailsFieldOffsetsProvider = FieldOffsetsContext.Provider;

export function usePregnancyDetailsFieldOffset(): RecordFieldOffset {
  return useContext(FieldOffsetsContext);
}
