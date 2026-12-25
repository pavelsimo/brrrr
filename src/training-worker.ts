import { train, type Demonstration } from './student.ts'
import type { Level } from './levels.ts'

// Only immutable input chunks cross the boundary. The owner of the run
// chooses the best lesson and persists it after validation completes.
self.onmessage = ({ data }: MessageEvent<{ level: Level; demo: Demonstration }>) => {
  self.postMessage(train(data.level, undefined, data.demo))
}
