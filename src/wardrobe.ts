import * as T from 'three'
import { halo } from './geometry.ts'
import { outfits, type Crew, type Outfit } from './crystals.ts'

const accessory = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.18, roughness: 0.31 })

// Attach to the local head so hats bank and bounce with the robot.
function dresser(robot: T.Group, kit: T.Group, pilot = false) {
  const hat = new T.Mesh(undefined, accessory)
  hat.name = 'Accessory'
  hat.scale.setScalar(pilot ? 1 : 0.79)
  hat.position.set(0, pilot ? 0.555 : 1.13, 0.14)
  robot.add(hat)
  const paint = new Map<T.MeshStandardMaterial, number>()
  robot.traverse((o) => {
    if (o instanceof T.Mesh && ['Porcelain', 'Signal orange'].includes(o.material.name))
      paint.set(o.material, o.material.color.getHex())
  })
  return (look: Outfit) => {
    hat.visible = look !== 'Classic'
    if (hat.visible) hat.geometry = (kit.getObjectByName(look) as T.Mesh).geometry
    for (const [material, original] of paint)
      material.color.setHex(
        look === 'Classic'
          ? original
          : material.name === 'Porcelain'
            ? outfits[look].shell
            : outfits[look].accent,
      )
    return hat.visible ? hat.position.y + (hat.geometry.boundingBox?.max.y ?? 1.1) * hat.scale.y : 0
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
  // Leave headroom for the tallest crest on either robot while keeping the base in place.
  const camera = new T.OrthographicCamera(-2.2, 2.2, 1.68, -1.4, 0.1, 12)
  camera.position.set(0, 0.48, 6)
  camera.lookAt(0, 0, 0)
  const hero = pilot.clone(),
    friend = pupil.clone()
  // Keep the shop's neutral eyes independent of 08's animated LED buffer.
  friend.traverse((part) => {
    if (part instanceof T.Mesh && part.geometry.attributes.position.usage === T.DynamicDrawUsage)
      part.geometry = part.geometry.clone()
  })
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

  // Draw on demand, reusing the game's WebGL context.
  const width = renderer.domElement.width > 1100 ? 1000 : 600
  const target = new T.WebGLRenderTarget(width, width * 0.7, { samples: 4 })
  target.texture.colorSpace = T.SRGBColorSpace
  const pixels = new Uint8Array(target.width * target.height * 4)
  function preview(canvas: HTMLCanvasElement, you: Outfit, friends: Outfit) {
    hero.visible = friend.visible = true
    hero.position.set(-0.74, -0.14, 0)
    hero.rotation.set(0, 0.42, 0)
    hero.scale.setScalar(1.05)
    friend.position.set(1.13, -0.39, -0.1)
    friend.rotation.y = -0.33
    friend.scale.setScalar(0.97)
    showYou(you)
    showFriends(friends)
    draw(canvas)
  }
  function inspect(canvas: HTMLCanvasElement, who: Crew, look: Outfit, angle: number, flying: boolean) {
    hero.visible = who === 'you'
    friend.visible = !hero.visible
    if (hero.visible) {
      const height = showYou(look)
      hero.position.set(flying ? 0.78 : 0, -0.12, 0)
      hero.rotation.set(0, flying ? 1.07 : angle, flying ? -0.17 : 0)
      // Allow for the tilted camera as the widest crests turn past it.
      hero.scale.setScalar(flying ? 0.94 : Math.min(1.19, 1.75 / (height + 0.1)))
    } else {
      showFriends(look)
      friend.position.set(0, -0.98, 0)
      friend.rotation.y = angle
      friend.scale.setScalar(1.24)
    }
    draw(canvas)
  }
  function draw(canvas: HTMLCanvasElement) {
    if (canvas.width !== target.width || canvas.height !== target.height) {
      canvas.width = target.width
      canvas.height = target.height
    }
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
  return { wear, preview, inspect, hats }
}
