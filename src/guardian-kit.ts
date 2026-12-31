import type { Group } from 'three'
import type { Level } from './levels.ts'
import { founder } from './founders.ts'
import { headliner } from './headliners.ts'

// Build once per hardware cache entry. The performance closures need the
// very same joint objects that receive the materialization and hit shaders.
export function guardian(level: Level, warden: Group) {
  const model = founder(level) ?? headliner(level, warden)
  if (!model) throw new Error('Missing guardian for ' + level)
  return model
}
