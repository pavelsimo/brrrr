export function frames(script: string) {
  return script.split(',').flatMap((line) => {
    const [time, cmd = ''] = line.trim().split(' '),
      has = (c: string) => cmd.includes(c)
    return Array.from({ length: Number(time) }, (_, j) => ({
      x: +has('d') - +has('a'),
      z: +has('w') - +has('s'),
      jump: !j && has('j'),
      gather: has('g'),
    }))
  })
}

// Tick counts at 120 Hz. g holds Gather and j presses Jump on the first tick.
const inner =
  '46 wj,39 wg,55 w,50 wj,36 wg,45 w,92 wj,71 w,22 wdj,28 w,37 wg,35 w,49 wj,36 wg,21 w,40 awj,9 w,35 wg,15 w,60 awj,25 wg,18 w,51 wdj,85 w,57 w,100 wj,25 w,45 wg,51 w,100 wj,100 w'
export const rail = '220 w,90 a,600,60 wdj,48 dg,20 g,51 dj,56 dg,22 g,184 w,' + inner
export const pads =
  '225 w,16,30 d,41 dj,55 g,69 wdjg,11 g,45 wdjg,30 wg,6 g,63 wjg,16 g,44 awjg,44 wg,8 g,69 awjg,8 g,34 wdj,47 wg,10 g,51 aj,44 ag,16 g,56 aj,68 ag,18 g,194 w,' +
  inner
export const tunnel =
  '60 w,190,20 d,64 wg,93 ag,97 wg,125 w,40 wg,134 w,43 aw,96 awj,9 w,16 awj,94 w,47 wdj,66 w,103 wdj,40 w,54 wdj,33 wg,37 w,50 wj,36 wg,15 w,67 wdj,45 w,36 awj,75 w,109 awj,53 w,100 wj,25 w,45 wg,51 w,100 wj,100 w'
export const volta =
  '120 w,95 wj,44 w,100 wj,35 wg,116 w,86 wg,24 w,62 wj,36 wg,15 w,62 wj,36 wg,15 w,62 wj,36 wg,15 w,70 wj,285 w,99 wj,69 w,130 wj'
export const ampere =
  '60 w,65 wd,12 wdj,105 w,35 w,85 waj,51 w,72 wdj,60 w,48 wj,51 wa,72 wg,36 w,27 waj,68 wg,26 w,83 wajg,14 wg,49 w,62 wj,69 wg,37 w,58 wj,36 wg,45 w,52 wj,41 wg,45 w,62 wj,44 wg,64 w,58 wj,86 wg,47 w,160 wj'
export const blackwell =
  '273 w,70 wa,10 w,42 wj,41 wg,33 w,70 wdj,54 w,65 wj,140 w,95 wg,25 wdjg,63 wg,60 w,50 wdj,42 wg,60 w,34 wdj,59 wg,49 w,60 wj,83 wg,145 w,321 wg,31 w,181 wj'
