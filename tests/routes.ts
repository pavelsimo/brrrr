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
  '120 w,95 wj,44 w,100 wj,35 wg,116 w,78 wg,220 a,150 w,150 d,150 s,110 w,16 wg,65 w,62 wj,36 wg,15 w,62 wj,36 wg,15 w,62 wj,36 wg,15 w,70 wj,285 w,99 wj,69 w,150 wj'
export const ampere =
  '60 w,65 wd,12 wdj,105 w,35 w,85 waj,51 w,72 wdj,60 w,48 wj,51 wa,72 wg,36 w,27 waj,68 wg,26 w,83 wajg,14 wg,49 w,62 wj,69 wg,37 w,58 wj,36 wg,45 w,52 wj,41 wg,45 w,62 wj,44 wg,64 w,58 wj,86 wg,47 w,160 wj'
export const blackwell =
  '273 w,70 wa,10 w,42 wj,41 wg,33 w,70 wdj,54 w,65 wj,140 w,95 wg,25 wdjg,63 wg,60 w,50 wdj,42 wg,60 w,34 wdj,59 wg,49 w,60 wj,83 wg,145 w,321 wg,31 w,181 wj'
export const right =
  '273 w,70 wd,10 w,42 wj,41 wg,33 w,70 waj,54 w,65 wj,140 w,95 wg,25 wdjg,63 wg,60 w,50 wdj,42 wg,60 w,34 wdj,59 wg,49 w,60 wj,83 wg,145 w,321 wg,31 w,181 wj'
export const core =
  '329 w,50 wj,31 wg,38 w,55 wj,32 wg,31 w,50 wj,90 wg,90 w,101 wg,13 wdjg,75 wg,60 w,50 wdj,42 wg,60 w,34 wdj,59 wg,49 w,60 wj,83 wg,145 w,321 wg,31 w,181 wj'
export const kepler =
  '113 w,9 wa,9 w,27 wa,9 w,9 wa,9 w,9 wa,18 w,18 wa,63 w,66 wj,36 wg,69 wd,102 w,9 wd,9 w,27 wd,9 w,9 wd,9 w,18 wd,9 w,9 wd,9 w,9 wd,18 w,18 wd,63 w,66 wj,36 wg,84 w,27 wa,9 w,144 wa,18 w,9 wa,45 w,66 wj,36 wg,4 wa,90 w,90 wd,27 w,108 wa,27 w,66 wj,36 wg,99 w,9 wa,9 w,9 wa,9 w,9 wa,9 w,9 wa,36 w,99 wd,9 w,9 wd,54 w,66 wj,36 wg,126 w'
export const maxwell =
  '120 w,75 wdj,80 w,72 waj,45 w,23 w,84 wjd,15 wg,41 w,12 wjd,52 w,35 wg,51 w,60 wjd,4 w,35 wg,30,61 w,84 wja,15 wg,270,38 w,84 wja,15 wg,27 w,24 wja,40 w,35 wg,20 w,220 d,135 s,135 a,135 w,135 d,196 w,66 wja,33 wg,32 w,24 wjd,40 w,35 wg,30,48 w,90 wjd,9 wg,48 w,60 wjd,4 w,35 wg,56 w,66 wja,33 wg,36 w,30 wja,34 w,35 wg,52 w,90 wjd,9 wg,180 w'
export const pascal =
  '120 w,72 waj,80 w,41 wjd,23 w,31 wg,137,46 w,27 wjd,37 w,31 wg,182,38 w,42 wjd,22 w,31 wg,178,42 w,64 wj,31 wg,35 w,13 wjd,51 w,31 wg,181,39 w,37 wja,27 w,31 wg,179,41 w,40 wja,24 w,31 wg,178,42 w,64 wj,31 wg,34 w,27 wja,37 w,31 wg,177,44 w,42 wjd,22 w,31 wg,178,42 w,41 wjd,23 w,31 wg,178,42 w,64 wj,31 wg,34 w,27 wjd,37 w,31 wg,177,44 w,43 wja,21 w,31 wg,178,42 w,12 wja,52 w,31 wg,186,34 w,64 wj,31 wg,140 w'
export const turing =
  '113 w,9 wd,9 w,27 wd,9 w,9 wd,9 w,9 wd,18 w,18 wd,63 w,66 wj,36 wg,26 w,63 wj,37 wg,69 wa,135 w,18 wa,9 w,72 wa,9 w,9 wa,18 w,18 wa,72 w,66 wj,36 wg,26 w,63 wj,37 wg,106 w,18 wd,9 w,9 wd,9 w,126 wd,9 w,9 wd,27 w,9 wd,45 w,66 wj,36 wg,26 w,63 wj,37 wg,4 wd,20 w,220 s,120 w,120 d,120 a,120 s,120 d,228 w,90 wa,18 w,117 wd,27 w,66 wj,36 wg,26 w,63 wj,37 wg,6 wd,116 w,9 wa,9 w,27 wa,9 w,135 wa,18 w,9 wa,54 w,66 wj,36 wg,26 w,63 wj,37 wg,6 wa,94 w,117 wd,18 w,9 wd,36 w,9 wa,9 w,18 wa,27 w,9 wa,58 w,66 wj,36 wg,26 w,63 wj,37 wg,126 w'
