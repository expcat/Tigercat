/**
 * Example site directories that use a different key from the kebab-case name
 * derived from the component name. Physical example directories stay unchanged.
 */
const FAMILY_EXAMPLE_KEYS: Record<string, string> = {
  'back-top': 'backtop',
  col: 'grid',
  'date-picker': 'datepicker',
  'qr-code': 'qrcode',
  row: 'grid',
  'time-picker': 'timepicker',
  'tree-map-chart': 'treemap-chart'
}

export function componentExampleKey(component: string): string {
  const kebab = component
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
  return FAMILY_EXAMPLE_KEYS[kebab] ?? kebab
}
