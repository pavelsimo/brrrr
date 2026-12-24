import * as T from 'three'

// All joints use the same baked surface finish. Stream the visible parts
// every frame so rewinding a replay or taking an enemy out leaves no ghosts.
export class ArmourBatch {
  private rig: T.BatchedMesh
  private used = 0
  private active = 0

  constructor(root: T.Group, parts: T.BufferGeometry[], material: T.Material, capacity: number) {
    const rig = new T.BatchedMesh(
      capacity,
      parts.reduce((n, p) => n + p.attributes.position.count, 0),
      parts.reduce((n, p) => n + p.index!.count, 0),
      material,
    )
    for (const p of parts) rig.addGeometry(p)
    for (let i = 0; i < capacity; i++) rig.setVisibleAt(rig.addInstance(0), false)
    // Let the batch cull individual parts. Its combined bounds move every frame.
    rig.frustumCulled = false
    rig.sortObjects = false
    rig.visible = false
    root.add(rig)
    this.rig = rig
  }

  begin() {
    this.used = 0
  }

  place(id: number, matrix: T.Matrix4) {
    const i = this.used++
    if (i >= this.active) this.rig.setVisibleAt(i, true)
    if (this.rig.getGeometryIdAt(i) !== id) this.rig.setGeometryIdAt(i, id)
    this.rig.setMatrixAt(i, matrix)
  }

  finish() {
    for (let i = this.used; i < this.active; i++) this.rig.setVisibleAt(i, false)
    this.active = this.used
    this.rig.visible = this.used > 0
  }
}
