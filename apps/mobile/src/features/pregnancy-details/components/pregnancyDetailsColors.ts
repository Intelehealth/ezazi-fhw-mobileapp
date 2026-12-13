/**
 * Figma hexes with no theme token (C5). They live in the feature, not in
 * theme.ts, which already conflicts at merge. Named by use, as theme.ts does.
 */
export const pregnancyDetailsColors = {
  tintedFill: '#F8F7FE', // EDD box, gravida card, unselected choice button
  gravidaValueBorder: '#CFC9EA', // the gravida value box
  doctorChevron: '#A4A7AE', // chevron on the two doctor fields
  gradientButtonBorder: '#FFFFFF1F', // the gradient button's 2dp border
} as const;
