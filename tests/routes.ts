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
export const rail =
  '220 w,90 a,600,60 wdj,48 dg,20 g,51 dj,56 dg,22 g,184 w,46 wj,39 wg,55 w,50 wj,36 wg,45 w,92 wj,71 w,22 wdj,28 w,37 wg,35 w,49 wj,36 wg,21 w,40 awj,9 w,35 wg,15 w,60 awj,25 wg,18 w,51 wdj,142 w,100 wj,25 w,45 wg,51 w,100 wj,190 w,70 wg,105 w,46 wa,45 w,46 wd,88 w,70 wg,237 w,1 wdj,48 wd,20 wdg,24 wg,86 w,1 wdj,10 wd,38 w,44 wg,92 w,1 waj,64 wa,135 w,1 wdj,1 wd,47 w,44 wg,68 w,1 wdj,48 w,44 wg,89 w,1 wdj,283 w,' +
  '17,1 j,70,42 aw,9 a,6,1 w,12,1 a,19,1 j,70,28 ds,62 d,1 dj,70,50 aw,6 w,1 aw,235 w'
// Two eye stomps, then leave the relay on the blue wing pad. Roll into
// the drones after the third gate and join the usual line at the merge.
const blocks = rail.split(',')
export const wings = [
  ...blocks.slice(0, 13),
  '19 wj,22 wd,9 w',
  ...blocks.slice(14, 17),
  '4 w,1 wajg,145 wa,83 wdg,83 wa,1 waj,6 wa,95 w',
  ...blocks.slice(34),
].join(',')
// Dodge the dive, reflect the flywheel, reverse the sweep and stomp.
export const rally =
  '36 wa,40 w,17,1 j,232,57 d,90,1 g,30 w,50 a,80,20 d,1 dg,45 d,30 s,37,1 j,71,81 aw,240 w'
export const pads =
  '225 w,16,30 d,41 dj,55 g,69 wdjg,11 g,45 wdjg,30 wg,6 g,63 wjg,16 g,44 awjg,44 wg,8 g,69 awjg,8 g,34 wdj,47 wg,10 g,51 aj,44 ag,16 g,56 aj,68 ag,18 g,194 w,46 wj,39 wg,55 w,50 wj,36 wg,45 w,92 wj,71 w,22 wdj,28 w,37 wg,35 w,49 wj,36 wg,21 w,40 awj,9 w,35 wg,15 w,60 awj,25 wg,18 w,51 wdj,142 w,100 wj,25 w,45 wg,51 w,100 wj,190 w,70 wg,105 w,46 wa,45 w,46 wd,88 w,70 wg,238 w,1 wdj,48 wd,23 wdg,21 wg,86 w,1 wdj,12 wd,36 w,44 wg,93 w,1 waj,64 wa,134 w,1 wdj,1 wd,47 w,44 wg,69 w,1 wdj,48 w,44 wg,88 w,1 wdj,283 w,' +
  '11,1 w,5,1 j,70,42 aw,9 a,9,1 w,7,1 a,21,1 j,70,28 ds,62 d,1 dj,70,50 aw,4 w,1 aw,237 w'
export const tunnel =
  '60 w,190,20 d,64 wg,93 ag,97 wg,125 w,40 wg,134 w,43 aw,96 awj,9 w,16 awj,94 w,47 wdj,66 w,103 wdj,40 w,54 wdj,33 wg,37 w,50 wj,36 wg,15 w,67 wdj,45 w,36 awj,75 w,109 awj,53 w,100 wj,25 w,45 wg,51 w,100 wj,197 w,70 wg,105 w,46 wa,45 w,46 wd,88 w,70 wg,238 w,1 wdj,48 wd,13 wdg,31 wg,85 w,1 wdj,6 wd,42 w,44 wg,114 w,1 waj,65 wa,110 w,1 wdj,48 w,44 wg,68 w,1 wdj,48 w,44 wg,88 w,1 wdj,283 w,' +
  '10,1 w,6,1 j,70,42 aw,9 a,11,1 w,1,1 a,20,1 a,4,1 j,70,28 ds,62 d,1 dj,70,50 aw,9 w,1 aw,232 w'
export const volta =
  '120 w,95 wj,44 w,100 wj,35 wg,116 w,78 wg,220 a,150 w,150 d,150 s,110 w,16 wg,65 w,62 wj,36 wg,15 w,62 wj,36 wg,15 w,62 wj,36 wg,15 w,70 wj,285 w,99 wj,69 w,132 wj,97 w,46 wd,45 w,46 wa,88 w,70 wg,105 w,46 wd,45 w,46 wa,195 w,54 wdj,107 w,85 waj,21 w,52 wd,62 w,30 wa,189 w,1 wj,106 w,1 wj,222 w,1 wj,48 w,26 wg,77 w,1 wj,48 w,26 wg,85 w,1 wj,179 w,1 waj,48 wa,22 wag,22 wg,87 w,1 waj,11 wa,37 w,44 wg,92 w,1 wdj,64 wd,134 w,1 waj,1 wa,47 w,57 wg,61 w,1 waj,48 w,57 wg,55 w,1 waj,211 w,' +
  '63 aw,31 wg,87 g,15,86 d,2 dg,94 g,15,37 a,6,6 g,1 ag,132 g,15,295 w'
export const ampere =
  '60 w,65 wd,12 wdj,140 w,85 waj,51 w,72 wdj,60 w,48 wj,51 wa,72 wg,36 w,27 waj,68 wg,26 w,83 wajg,14 wg,49 w,62 wj,69 wg,37 w,58 wj,36 wg,45 w,52 wj,41 wg,45 w,62 wj,44 wg,64 w,58 wj,86 wg,47 w,133 wj,121 w,70 wg,39 w,46 wa,45 w,46 wd,21 w,70 wg,38 w,46 wa,45 w,46 wd,196 w,1 wdj,31 wd,17 w,44 wg,102 w,1 waj,48 wa,37 wag,7 wg,85 w,1 wdj,19 wd,221 w,1 wj,106 w,1 wj,293 w,' +
  '59 aw,3 w,1 aw,10 w,17 dw,69 d,46 aw,2 a,9 aw,10 w,1 aw,198 w'
export const blackwell =
  '273 w,70 wa,10 w,42 wj,41 wg,33 w,70 wdj,54 w,65 wj,140 w,95 wg,25 wdjg,63 wg,60 w,50 wdj,42 wg,60 w,34 wdj,59 wg,49 w,60 wj,83 wg,145 w,321 wg,31 w,173 wj,123 w,70 wg,105 w,46 wd,45 w,46 wa,88 w,70 wg,237 w,1 waj,3 wa,45 w,26 wg,78 w,1 waj,2 wa,46 w,26 wg,85 w,1 waj,1 wa,179 w,1 wdj,40 wd,8 w,44 wg,104 w,1 waj,48 wa,38 wag,6 wg,85 w,1 wdj,19 wd,239 w,' +
  '163,69 aw,17 w,4,1 w,209,104 d,6,1 d,189,64 as,7 s,25,301 w'
export const right =
  '273 w,70 wd,10 w,42 wj,41 wg,33 w,70 waj,54 w,65 wj,140 w,95 wg,25 wdjg,63 wg,60 w,50 wdj,42 wg,60 w,34 wdj,59 wg,49 w,60 wj,83 wg,145 w,321 wg,31 w,176 wj,121 w,70 wg,105 w,46 wd,45 w,46 wa,88 w,70 wg,238 w,1 waj,10 wa,38 w,26 wg,81 w,1 waj,5 wa,43 w,26 wg,86 w,1 waj,3 wa,177 w,1 wdj,38 wd,10 w,44 wg,104 w,1 waj,48 wa,37 wag,7 wg,85 w,1 wdj,19 wd,238 w,' +
  '15,1 w,147,69 aw,18 w,213,104 d,7,1 d,188,64 as,6 s,26,300 w'
export const core =
  '329 w,50 wj,31 wg,38 w,55 wj,32 wg,31 w,50 wj,90 wg,90 w,101 wg,13 wdjg,75 wg,60 w,50 wdj,42 wg,60 w,34 wdj,59 wg,49 w,60 wj,83 wg,145 w,321 wg,31 w,181 wj,122 w,70 wg,105 w,46 wd,45 w,46 wa,88 w,70 wg,237 w,1 wdj,4 wd,44 w,26 wg,78 w,1 wdj,3 wd,45 w,26 wg,86 w,1 wdj,2 wd,177 w,1 wdj,44 wd,4 w,44 wg,106 w,1 waj,48 wa,38 wag,6 wg,85 w,1 wdj,19 wd,238 w,' +
  '10,1 w,152,69 aw,17 w,11,1 w,202,104 d,7,1 d,188,64 as,6 s,26,300 w'
export const kepler =
  '113 w,9 wa,9 w,27 wa,9 w,9 wa,9 w,9 wa,18 w,18 wa,63 w,66 wj,36 wg,69 wd,102 w,9 wd,9 w,27 wd,9 w,9 wd,9 w,18 wd,9 w,9 wd,9 w,9 wd,18 w,18 wd,63 w,66 wj,36 wg,84 w,27 wa,9 w,144 wa,18 w,9 wa,45 w,66 wj,36 wg,4 wa,90 w,90 wd,27 w,108 wa,27 w,66 wj,36 wg,99 w,9 wa,9 w,9 wa,9 w,9 wa,9 w,9 wa,36 w,99 wd,9 w,9 wd,54 w,66 wj,36 wg,166 w,46 wa,45 w,46 wd,21 w,70 wg,39 w,46 wa,45 w,46 wd,21 w,70 wg,292 w,1 wj,106 w,1 wj,222 w,65 wa,68 w,53 wd,43 w,53 wa,80 w,65 wd,177 w,1 wj,105 w,1 wj,222 w,1 wdj,48 wd,21 wdg,23 wg,87 w,1 wdj,10 wd,38 w,44 wg,92 w,1 waj,64 wa,166 w,' +
  '4 wg,17 dwg,1 wg,1 dwg,1 wg,2 dwg,2 wg,37 dw,24 w,1 awj,4 w,25 aw,3 w,1 aw,1 w,1 aw,2 w,1 aw,1 w,1 aw,2 w,1 aw,1 wg,1 awg,1 wg,1 awg,1 wg,1 awg,1 wg,1 awg,2 wg,1 awg,1 wg,1 awg,1 wg,1 awg,1 wg,1 awg,1 wg,2 awg,2 wg,1 awg,1 wg,2 awg,2 wg,1 awg,1 wg,2 awg,2 wg,2 awg,2 wg,2 awg,2 wg,2 awg,1 wg,1 awg,2 wg,1 awg,3 wg,1 awg,1 wg,2 awg,1 wg,1 awg,1 wg,1 awg,1 wg,2 awg,1 wg,1 awg,1 wg,1 awg,1 wg,1 awg,67 as,1 sj,4 as,28 s,7 ds,5 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,2 dsg,2 sg,1 dsg,3 sg,2 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,2 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,2 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,1 dsg,1 sg,17 dw,2 w,1 dw,349 w'
export const maxwell =
  '120 w,75 wdj,80 w,72 waj,68 w,84 wjd,15 wg,41 w,12 wjd,52 w,35 wg,51 w,60 wjd,4 w,35 wg,30,61 w,84 wja,15 wg,270,38 w,84 wja,15 wg,27 w,24 wja,40 w,35 wg,20 w,220 d,135 s,135 a,135 w,135 d,196 w,66 wja,33 wg,32 w,24 wjd,40 w,35 wg,30,48 w,90 wjd,9 wg,48 w,60 wjd,4 w,35 wg,56 w,66 wja,33 wg,36 w,30 wja,34 w,35 wg,52 w,90 wjd,9 wg,205 w,70 wg,39 w,46 wd,45 w,46 wa,21 w,70 wg,38 w,46 wd,45 w,46 wa,196 w,1 waj,48 wa,17 wag,27 wg,86 w,1 waj,8 wa,40 w,44 wg,114 w,1 wdj,65 wd,110 w,1 wdj,40 wd,8 w,44 wg,105 w,1 waj,48 wa,38 wag,6 wg,85 w,1 wdj,19 wd,221 w,1 wj,106 w,1 wj,287 w,46 wa,45 w,46 wd,22 w,70 wg,38 w,46 wa,45 w,46 wd,21 w,70 wg,238 w,100 w,53 wd,25 w,52 wj,31 wg,509 w,63 wa,199 w,' +
  '2,1 w,68,1 j,166,1 j,175,1 j,153,1 j,26,285 w'
export const pascal =
  '120 w,72 waj,80 w,41 wjd,23 w,31 wg,137,46 w,27 wjd,37 w,31 wg,182,38 w,42 wjd,22 w,31 wg,178,42 w,64 wj,31 wg,35 w,13 wjd,51 w,31 wg,181,39 w,37 wja,27 w,31 wg,179,41 w,40 wja,24 w,31 wg,178,42 w,64 wj,31 wg,34 w,27 wja,37 w,31 wg,177,44 w,42 wjd,22 w,31 wg,178,42 w,41 wjd,23 w,31 wg,178,42 w,64 wj,31 wg,34 w,27 wjd,37 w,31 wg,177,44 w,43 wja,21 w,31 wg,178,42 w,12 wja,52 w,31 wg,186,34 w,64 wj,31 wg,170 w,46 wa,45 w,46 wd,21 w,70 wg,38 w,46 wa,45 w,46 wd,22 w,70 wg,213 w,32 wd,26 wdj,20 w,26 wg,84 w,78 waj,109 w,1 wj,180 w,1 waj,2 wa,46 w,44 wg,68 w,1 waj,1 wa,47 w,44 wg,89 w,1 waj,1 wa,178 w,1 waj,48 w,26 wg,77 w,1 waj,48 w,26 wg,86 w,1 waj,350 w,' +
  '1,1 w,1,60 ds,10 d,5,1 s,4,1 d,2,78 w,2,59 as,15 a,1 as,2 a,1 as,2 a,1 as,41 a,70 w,1,1 w,1,83 dw,1 w,8 dw,12 w,1 dw,203 w'
export const turing =
  '113 w,9 wd,9 w,27 wd,9 w,9 wd,9 w,9 wd,18 w,18 wd,63 w,66 wj,36 wg,26 w,63 wj,37 wg,69 wa,135 w,18 wa,9 w,72 wa,9 w,9 wa,18 w,18 wa,72 w,66 wj,36 wg,26 w,63 wj,37 wg,106 w,18 wd,9 w,9 wd,9 w,126 wd,9 w,9 wd,27 w,9 wd,45 w,66 wj,36 wg,26 w,63 wj,37 wg,4 wd,20 w,220 s,120 w,120 d,120 a,120 s,120 d,228 w,90 wa,18 w,117 wd,27 w,66 wj,36 wg,26 w,63 wj,37 wg,6 wd,116 w,9 wa,9 w,27 wa,9 w,135 wa,18 w,9 wa,54 w,66 wj,36 wg,26 w,63 wj,37 wg,6 wa,94 w,117 wd,18 w,9 wd,36 w,9 wa,9 w,18 wa,27 w,9 wa,58 w,66 wj,36 wg,26 w,63 wj,37 wg,212 w,70 wg,5 w,46 wd,45 w,34 wa,12 wga,58 wg,5 w,46 wd,45 w,34 wa,12 wga,58 wg,293 w,1 wj,105 w,1 wj,222 w,1 wdj,48 wd,15 wdg,29 wg,85 w,1 wdj,7 wd,41 w,44 wg,115 w,1 waj,65 wa,110 w,1 wdj,1 wd,47 w,26 wg,77 w,1 wdj,48 w,26 wg,85 w,1 wdj,179 w,1 wdj,42 wd,6 w,44 wg,105 w,1 waj,48 wa,37 wag,7 wg,86 w,1 wdj,20 wd,220 w,1 wj,106 w,1 wj,286 w,46 wa,45 w,35 wd,11 wgd,59 wg,4 w,46 wa,45 w,35 wd,11 wgd,59 wg,4 w,46 wa,45 w,46 wd,196 w,1 waj,48 wa,18 wag,26 wg,86 w,1 waj,8 wa,40 w,44 wg,91 w,1 wdj,64 wd,134 w,1 waj,48 w,57 wg,61 w,1 waj,48 w,57 wg,54 w,1 waj,234 w,1 wj,106 w,1 wj,222 w,1 waj,48 w,44 wg,68 w,1 waj,48 w,44 wg,88 w,1 waj,284 w,' +
  '10,1 w,85,8 aw,5 w,1,10 d,1 dw,1 d,2 dw,1 d,2 dw,1 d,1 dw,1 d,2 dw,1 d,2 dw,1 d,1 dw,1 d,1 dw,1 d,2 dw,1 d,2 dw,1 d,1 dw,1 d,1 dw,1 d,2 dw,1 d,1 dw,1 d,1 dw,1 d,2 dw,1 d,1 dw,1 d,1 dw,1 d,2 dw,1 d,1 dw,1 d,2 dw,1 dwj,6 d,5,69 as,12 a,3 as,13 a,73,6 dw,6 w,48 aw,14 a,1 as,1 asj,4 as,1 a,6,55 ds,23 d,1,1 s,1,2 d,1 ds,7 d,79,28 dw,15 w,9 aw,2 w,1 aw,1 w,1 a,2,1 a,2,1 a,1,1 a,2,1 a,1,2 s,1 as,3 s,1 asj,2 s,9,255 w'

export const rubin =
  '626 w,80 awj,112 w,80 dwj,498 w,70 wg,35 w,1 wj,109 w,120 wj,544 w,46 wd,45 w,34 wa,12 wga,58 wg,5 w,46 wd,45 w,34 wa,12 wga,58 wg,5 w,46 wd,45 w,46 wa,659 w,45 waj,24 wg,54 w,103 wd,43 w,84 wa,62 w,18 wd,216 w,310 wj,56 aw,30,110 j,80 d,90 g,40 a,25,100 j,330 w'
