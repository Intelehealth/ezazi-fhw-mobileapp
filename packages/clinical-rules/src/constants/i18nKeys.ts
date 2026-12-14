/** Translation key shapes. Build every key here; never write one by hand. */
const ROOT = 'partogram';

export function fieldLabelKey(fieldId: string): string {
  return `${ROOT}.field.${fieldId}`;
}

export function optionLabelKey(ownerId: string, slug: string): string {
  return `${ROOT}.option.${ownerId}.${slug}`;
}

export function sectionLabelKey(sectionId: string): string {
  return `${ROOT}.section.${sectionId}`;
}

export function infusionInputLabelKey(inputId: string): string {
  return `${ROOT}.infusion.${inputId}`;
}

export function validationMessageKey(id: string, reason: string): string {
  return `${ROOT}.validation.${id}.${reason}`;
}

export function outcomeLabelKey(outcomeId: string): string {
  return `${ROOT}.outcome.${outcomeId}`;
}

/** Stage 3 (Delivery Details) translation keys: one root, the same shapes as the partogram's. */
const DELIVERY_ROOT = 'delivery';

export function deliveryFieldLabelKey(fieldId: string): string {
  return `${DELIVERY_ROOT}.field.${fieldId}`;
}

export function deliveryOptionLabelKey(ownerId: string, slug: string): string {
  return `${DELIVERY_ROOT}.option.${ownerId}.${slug}`;
}

export function deliverySectionLabelKey(sectionId: string): string {
  return `${DELIVERY_ROOT}.section.${sectionId}`;
}

export function deliveryValidationMessageKey(id: string, reason: string): string {
  return `${DELIVERY_ROOT}.validation.${id}.${reason}`;
}
