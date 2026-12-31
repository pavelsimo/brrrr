import { cities, trials } from './notes.mjs'

const moves = {
  tesla: 'Cut the copper bend and release',
  hopper: 'Leave the rear car and catch the front',
  'hopper-local': 'Miss the express and ride the belt',
  volta: 'Chain four rows above the understory',
  ampere: 'Lock the presses from opposite sides',
  'ampere-rescue': 'Rescue friends at the outer switches',
  'fermi-rescue': 'Play three keys to bring the crew back',
  'ampere-center': 'Run the center line through the presses',
  kepler: 'Carve the ice through both docks',
  rubin: 'Hop across moving traffic',
  fermi: 'Strike the drum and follow the pulse',
  maxwell: 'Run the seams between three loads',
  pascal: 'Jump from piston three to five',
  turing: 'Gather and release on a folding deck',
  blackwell: 'Carry the inside turn into the docks',
  ada: 'Switch to a roof in midair',
}

export function clipInfo(id) {
  const name = id.split('-')[0]
  return {
    title: String(1 + Object.keys(cities).indexOf(name)).padStart(2, '0') + '   ' + cities[name][0],
    move: moves[id],
    kind: trials.includes(name) ? 'STAGED START' : 'FROM FULL RUN',
  }
}

// Draw into a separate canvas to keep these annotations out of the game.
export function setupCamera() {
  const film = document.createElement('canvas')
  film.width = 768
  film.height = 528
  const c = film.getContext('2d')
  window.annotate = (canvas, info, g, i, jump) => {
    c.fillStyle = '#0c1624'
    c.fillRect(0, 0, 768, 528)
    c.drawImage(canvas, 0, 49, 768, 432)
    c.textAlign = 'left'
    c.font = 'bold 21px sans-serif'
    c.fillStyle = '#78edca'
    c.fillText(info.title, 16, 32)
    c.fillStyle = '#f2f4ff'
    c.textAlign = 'right'
    c.font = 'bold 19px sans-serif'
    c.fillText(info.move, 752, 32)
    c.textAlign = 'left'
    c.font = 'bold 13px sans-serif'
    c.fillStyle = '#b7c8df'
    c.fillText(info.kind, 16, 510)
    c.textAlign = 'center'
    let x = 170
    for (const [label, active, width] of [
      ['W', i.z > 0, 31],
      ['A', i.x < 0, 31],
      ['S', i.z < 0, 31],
      ['D', i.x > 0, 31],
      ['JUMP', jump, 65],
      ['BRAKE', i.brake, 71],
      [i.gather ? 'GATHER' : 'SPREAD', true, 94],
    ]) {
      c.fillStyle = active ? (i.gather && label === 'GATHER' ? '#ffd07d' : '#78edca') : '#253449'
      c.fillRect(x, 491, width, 27)
      c.fillStyle = active ? '#0c1624' : '#aec1d6'
      c.fillText(label, x + width / 2, 509)
      x += width + 5
    }
    c.fillStyle = '#fff'
    c.font = 'bold 16px monospace'
    c.textAlign = 'right'
    c.fillText(g.lanes + ' / 32', 751, 510)
    return film
  }
}
