// The same as in Rigged (github.com/kaonis/rigged, web/src/stage/ready.ts).
/** Gets the graphics card's programs ready in the background. Drawing with one that isn't ready stops the whole page. */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

/** `into`: programs are made for where they draw, so say it if that isn't the screen. */
function compile(r: THREE.WebGLRenderer, what: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene, into: THREE.RenderTarget | null = null) {
  const was = r.getRenderTarget()
  r.setRenderTarget(into as THREE.WebGLRenderTarget | null)
  const done = r.compileAsync(what, camera, scene)
  r.setRenderTarget(was)
  return done
}

/** What `PMREMGenerator` keeps to itself. If a newer three.js changes it, the room still comes, only not in the background. */
type Inside = {
  _cubeMapGenerator?: { render(target: unknown, lod: number, material: THREE.Material): void }
  _setSize?(size: number): void
  _allocateTarget?(): THREE.WebGLCubeRenderTarget
  _getSourceTarget?(depth: boolean): THREE.WebGLCubeRenderTarget
  _blur?(target: unknown, sigma: number): void
  _applyPMREM?(target: unknown): void
}

/** The soft light of a room. */
export async function roomLight(r: THREE.WebGLRenderer): Promise<THREE.Texture> {
  const maker = new THREE.PMREMGenerator(r), room = new RoomEnvironment(), inside = maker as unknown as Inside
  const camera = new THREE.PerspectiveCamera(90, 1, 0.1, 100)
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  const jobs = [compile(r, room, camera, room, target)]
  const cube = inside._cubeMapGenerator
  if (cube && inside._setSize && inside._allocateTarget && inside._getSourceTarget && inside._blur && inside._applyPMREM) {
    // Ask it for its own materials, without drawing anything yet.
    const materials = new Set<THREE.Material>(), render = cube.render
    cube.render = (_target, _lod, material) => void materials.add(material)
    try {
      inside._setSize(256)
      const small = inside._allocateTarget()
      inside._getSourceTarget(true)
      inside._blur(small, 0.04)
      inside._applyPMREM(small)
      small.dispose()
    } finally {
      cube.render = render
    }
    const flat = new THREE.PlaneGeometry(), all = new THREE.Scene()
    for (const m of materials) all.add(new THREE.Mesh(flat, m))
    jobs.push(compile(r, all, camera, all, target))
  }
  await Promise.all(jobs)
  target.dispose()
  return maker.fromScene(room, 0.04).texture
}

/** Everything in the scene, `more` that will come into it, and the shadows of blocks. */
export async function programs(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, block: THREE.BufferGeometry, more: THREE.Object3D) {
  const target = new THREE.WebGLRenderTarget(1, 1)
  const back = () => new THREE.MeshDepthMaterial({ side: THREE.BackSide }) // as the shadow map does it
  const many = new THREE.InstancedMesh(block, back(), 1), coloured = new THREE.InstancedMesh(block, back(), 1)
  coloured.setColorAt(0, new THREE.Color())
  const shadow = new THREE.Group().add(many, coloured, new THREE.Mesh(block, back()))
  await Promise.all([compile(r, scene, camera, scene), compile(r, more, camera, scene), compile(r, shadow, camera, scene, target)])
  target.dispose()
}
