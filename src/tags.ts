const palette = {
  blue: '#0b5cab',
  red: '#c2202e',
  green: '#16713a',
  purple: '#6a3d9a',
  orange: '#a34700',
  teal: '#0b6a75',
};

/** A tag works without a line here. Add one to choose its colour, or when its name isn't the tag with a capital. */
const chosen: Record<string, { name?: string; color?: keyof typeof palette }> = {
  agents: { color: 'blue' },
  android: { color: 'green' },
  automation: { color: 'teal' },
  backups: { color: 'teal' },
  'claude-code': { name: 'Claude Code', color: 'orange' },
  clojurescript: { name: 'ClojureScript', color: 'green' },
  'computer-vision': { color: 'purple' },
  cost: { color: 'purple' },
  emacs: { color: 'purple' },
  games: { color: 'red' },
  git: { color: 'red' },
  ios: { name: 'iOS', color: 'blue' },
  javascript: { name: 'JavaScript', color: 'orange' },
  memory: { color: 'green' },
  mentoring: { color: 'green' },
  monitoring: { color: 'orange' },
  notes: { color: 'teal' },
  'objective-c': { name: 'Objective-C', color: 'teal' },
  'prompt-injection': { color: 'red' },
  python: { color: 'teal' },
  robotics: { color: 'orange' },
  school: { color: 'orange' },
  security: { color: 'orange' },
  smalltalk: { color: 'purple' },
  startups: { color: 'red' },
  swift: { color: 'orange' },
  testing: { color: 'red' },
  xbox: { color: 'green' },
};

export function tag(id: string) {
  const colors = Object.keys(palette) as (keyof typeof palette)[];
  const { name, color } = chosen[id] ?? {};
  const sum = [...id].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return { name: name ?? (id[0].toUpperCase() + id.slice(1)).replace(/-/g, ' '), color: palette[color ?? colors[sum % colors.length]] };
}
