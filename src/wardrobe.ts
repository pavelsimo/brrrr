import * as T from 'three'
import { Arms, Sleeve } from './arms.ts'
import { halo } from './geometry.ts'
import { outfits, type Outfit } from './crystals.ts'

const accessory = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.18, roughness: 0.31 })

// Never share the live skeleton with the shop. 07 punches a fist up
// beside the visor and 08 waves from behind the taller pilot.
function portrait(robot: T.Group, escort = false) {
  const copy = robot.clone(false)
  for (const part of robot.children) if (!(part instanceof Sleeve)) copy.add(part.clone())
  const arms = new Arms(escort)
  for (const hand of arms.hands) {
    if (escort) {
      if (hand.side > 0) hand.reach(0.19, 0.68, 0.31, 1)
      else hand.reach(-0.2, -0.29, 0.58, 0.05)
    } else if (hand.side < 0) hand.reach(0.18, 0.23, 0.73, 0)
    else hand.reach(0.15, -0.56, 0.18, 0.12)
    hand.solve()
  }
  copy.add(arms.mesh)
  return copy
}

// Attach to the local head so hats bank and bounce with the robot.
function dresser(robot: T.Group, kit: T.Group, pilot = false) {
  const hat = new T.Mesh(undefined, accessory)
  hat.scale.setScalar(pilot ? 1 : 0.79)
  hat.position.set(0, pilot ? 0.555 : 1.13, 0.14)
  robot.add(hat)
  const cuffs = robot.children.find((part) => part instanceof Sleeve)
  const paint = new Map<T.MeshStandardMaterial, number>()
  robot.traverse((o) => {
    if (o instanceof T.Mesh && ['Porcelain', 'Signal orange'].includes(o.material.name))
      paint.set(o.material, o.material.color.getHex())
  })
  return (look: Outfit) => {
    hat.visible = look !== 'Classic'
    cuffs?.repaint(look === 'Classic' ? undefined : outfits[look].accent)
    if (hat.visible) hat.geometry = (kit.getObjectByName(look) as T.Mesh).geometry
    for (const [material, original] of paint)
      material.color.setHex(
        look === 'Classic'
          ? original
          : material.name === 'Porcelain'
            ? outfits[look].shell
            : outfits[look].accent,
      )
  }
}

export function wardrobe(
  kit: T.Group,
  pilot: T.Group,
  pupil: T.Group,
  extra: T.Group,
  lanes: T.InstancedMesh & { repaint(accent: number): void },
  renderer: T.WebGLRenderer,
  environment: T.Texture | null,
) {
  // The preview has its own poses, independent of the paused race.
  const scene = new T.Scene()
  scene.environment = environment
  scene.environmentIntensity = 0.65
  const key = new T.DirectionalLight(0xffdebf, 1.92)
  key.position.set(-3, 4, 4)
  const rim = new T.DirectionalLight(0x74dfff, 4)
  rim.position.set(2, 2, -3)
  scene.add(key, rim, new T.HemisphereLight(0xfafaff, 0x8970ff, 1.11))
  const camera = new T.OrthographicCamera(-2, 2, 1.4, -1.4, 0.1, 12)
  camera.position.set(0, 0.48, 6)
  camera.lookAt(0, 0, 0)
  const hero = portrait(pilot),
    friend = portrait(pupil, true)
  // Keep the shop's neutral eyes independent of 08's animated LED buffer.
  friend.traverse((part) => {
    if (part instanceof T.Mesh && part.geometry.attributes.position.usage === T.DynamicDrawUsage)
      part.geometry = part.geometry.clone()
  })
  hero.position.set(-0.84, -0.14, 0)
  hero.rotation.set(0, 0.42, 0)
  hero.scale.setScalar(1.05)
  friend.position.set(0.97, -0.29, -0.1)
  friend.rotation.set(0, -0.33, -0.11)
  friend.scale.setScalar(0.91)
  // Shop renders bypass the race bloom pass. Give the LEDs a small,
  // local pool of light without another full-screen pass.
  for (const sign of [-1, 1]) {
    halo(hero, 0xffac20, 0.62, 0.45, sign * 0.181 - 0.054, 0.039, 0.891)
    halo(friend, 0x11e5ff, 0.62, 0.5, sign * 0.204 + 0.03, 0.73, 0.711)
  }
  scene.add(hero, friend)
  const showYou = dresser(hero, kit, true),
    showFriends = dresser(friend, kit)
  const dress = dresser(pilot, kit, true),
    dress08 = dresser(pupil, kit),
    dress09 = dresser(extra, kit)
  const hats = new T.InstancedMesh(undefined, accessory, lanes.instanceMatrix.count)
  hats.instanceMatrix = lanes.instanceMatrix
  hats.frustumCulled = false
  lanes.add(hats)
  const fitted = new Map<Outfit, T.BufferGeometry>()
  function wear(you: Outfit, friends: Outfit) {
    dress(you)
    dress08(friends)
    dress09(friends)
    lanes.repaint(outfits[friends].accent)
    hats.visible = friends !== 'Classic'
    if (hats.visible) {
      if (!fitted.has(friends)) {
        const asset = kit.getObjectByName(friends) as T.Mesh
        fitted.set(friends, asset.geometry.clone().scale(0.56, 0.56, 0.56).translate(0, 0.33, 0.11))
      }
      hats.geometry = fitted.get(friends)!
    }
  }

  // Draw only on selection changes, reusing the game's WebGL context.
  const target = new T.WebGLRenderTarget(600, 420, { samples: 4 })
  target.texture.colorSpace = T.SRGBColorSpace
  const pixels = new Uint8Array(target.width * target.height * 4)
  function preview(canvas: HTMLCanvasElement, you: Outfit, friends: Outfit) {
    showYou(you)
    showFriends(friends)
    const previous = renderer.getRenderTarget()
    const alpha = renderer.getClearAlpha()
    renderer.setRenderTarget(target)
    renderer.setClearAlpha(0)
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels)
    renderer.setRenderTarget(previous)
    renderer.setClearAlpha(alpha)
    const ctx = canvas.getContext('2d')!
    ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), target.width, target.height), 0, 0)
  }
  return { wear, preview, hats }
}
