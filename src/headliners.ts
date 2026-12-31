import * as T from 'three'
import { mirage } from './mirage-guardian.ts'
import type { Level } from './levels.ts'
import { type Performance, armature, finish } from './headliner-art.ts'
import { discord } from './fermi-guardian.ts'
import { riptide } from './maxwell-guardian.ts'
import { overflow } from './pascal-guardian.ts'
import { race } from './turing-guardian.ts'
import { blackout, eventHorizon } from './blackwell-guardian.ts'

const performances = new WeakMap<T.Object3D, Performance>()
export function headliner(level: Level, warden: T.Group): T.Group | undefined {
  const stage = armature(level)
  const optics = new T.Vector4()
  let act: Performance
  switch (level) {
    case 'fermi':
      act = discord(stage)
      break
    case 'maxwell':
      act = riptide(stage)
      break
    case 'pascal':
      act = overflow(stage)
      break
    case 'turing':
      act = race(stage)
      break
    case 'blackwell':
      act = blackout(stage, optics)
      break
    case 'ada':
      performances.set(stage.core, mirage(stage, warden))
      return stage.core
    default:
      return
  }
  const mat = finish(stage.core)
  if (level === 'blackwell') {
    const compile = mat.onBeforeCompile
    mat.onBeforeCompile = (shader, renderer) => {
      compile.call(mat, shader, renderer)
      shader.uniforms.optics = { value: optics }
      shader.fragmentShader =
        'uniform vec4 optics;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', eventHorizon)
    }
  }
  performances.set(stage.core, act)
  return stage.core
}

export function performHeadliner(core: T.Object3D) {
  return performances.get(core)
}
