import { rail } from './routes.ts'

// Leave the rail demonstration at dispatch. Jump from the split pad,
// steer left, gather right, then release and center for the last pair.
const course = rail.split(',')
export const splitRun = [
  ...course.slice(0, 39),
  '16 w,66 wa,1 wajg,117 wa,73 wdg,240 w',
  ...course.slice(48),
].join(',')
