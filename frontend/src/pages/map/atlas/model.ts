import { Box3, BoxGeometry, Color, EdgesGeometry, Group, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3,
  BufferGeometry, type Material, type Object3D } from 'three';
import p1 from './floors/p1.json';
import p2 from './floors/p2.json';
import p3 from './floors/p3.json';
import p4 from './floors/p4.json';
import p5 from './floors/p5.json';
import p6 from './floors/p6.json';
import type { RoomType } from '../../../types/enums';

// The Atlas UPT model in three.js (#368): the campus from ArchiMap with the university's main building, and each floor
// as boxes in that building. Metres, y up. Only the Map page's 3D chunk imports this

// one box of a floor: x, y, z, width, depth, height, what it is, the space it belongs to ('' for common parts), its turn
type Part = [number, number, number, number, number, number, string, string, number?];
export interface FloorModel {
  n: number;
  // where the floor's corner is on the campus, its turn and how high it sits
  origin: number[];
  angle: number;
  base: number;
  // floor 4's west side sits a little lower in the model than the documented wing
  cutDrop: number;
  boxes: Part[];
}

export const FLOOR_MODELS = [p1, p2, p3, p4, p5, p6] as unknown as FloorModel[];
// the export's height, shared out between the six floors
export const HEIGHT = 9.7;
export const FLOORS = FLOOR_MODELS.length;
// the east entrance, at floor 4's height
export const ENTRANCE: [number, number, number] = [110.4, (3 * HEIGHT) / FLOORS + 0.4, 18.3];
// the annex east of the main building, cut down with the lower floors
const ANNEX = 'f94bffde-b6b8-3f4e-a4c8-cb3f652b0507';

// the floors' colours, the model's own soft palette
const PALETTE: Record<string, number> = {
  screen: 0x526377, office: 0xc8cedb, wash: 0xb4d8db, room: 0xd5d0ee, common: 0xb9dcee, park: 0xd8dde2, library: 0xbdd8ce,
  bay: 0xafbdc4, partition: 0x9e99b8, desk: 0xc6b4ae, chair: 0xaaa9bd, line: 0xf8f7f9, door: 0xe9bba3, glass: 0xa5c9db,
};
// a room's floor takes the colour of its type, in the same soft palette (#368)
export const TYPE_COLOURS: Record<RoomType, number> = { CLASSROOM: 0xb7acf0, LAB: 0x8fd0c4, AUDITORIUM: 0xf0cf96 };
// the part of a space that's its floor, the rest are walls, doors and furniture
const SLABS = new Set(['room', 'common', 'office', 'library']);
const CUBE = new BoxGeometry(1, 1, 1);
const UP = new Vector3(0, 1, 0);

// where a space's label stands on its floor, in the floor's own frame: above its first box
export function anchorOf(floor: number, id: string): [number, number, number] | null {
  if (!id) return null;
  const box = FLOOR_MODELS[floor - 1]?.boxes.find(part => part[7] === id);
  if (!box) return null;
  const [x, y, z, width, depth, height] = box;
  return [x + width / 2, z + height / 2 + 1.2, -y - depth / 2];
}

// the floor's frame on the campus
export const frameOf = (floor: number) => {
  const data = FLOOR_MODELS[floor - 1];
  return { position: [data.origin[0], data.base + 0.16, -data.origin[1]] as [number, number, number], angle: data.angle };
};

// an anchor in the floor's frame, on the campus
export function onCampus(floor: number, local: [number, number, number]) {
  const { position, angle } = frameOf(floor);
  return new Vector3(...local).applyAxisAngle(UP, angle).add(new Vector3(...position));
}

export interface World {
  root: Group;
  meshes: Mesh[];
  floor: Group;
  parts: InstancedMesh | null;
  update(active: number, surroundings: boolean): void;
  // rooms: the type of each space on the floor that's a room
  showFloor(active: number, rooms: Record<string, RoomType>): void;
  select(id: string, accent: Color): void;
  // what can be picked on this floor, the instance's space or the building
  keyOf(object: Object3D, instance?: number): string;
  bounds(active: number): Box3;
  dispose(): void;
}

// the campus scene made ready to cut: its own materials to colour, outlines on the buildings and a line at each floor
export function buildWorld(source: Group): World {
  const root = new Group();
  const campus = source.clone(true);
  const meshes: Mesh[] = [];
  const disposables: { dispose(): void }[] = [];
  campus.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const role = object.userData.role as string | undefined;
    object.userData.key = role === 'main' ? 'main' : 'context';
    const material = (object.material as Material).clone() as MeshLambertMaterial;
    object.material = material;
    object.userData.color = material.color.clone();
    disposables.push(material);
    meshes.push(object);
    if (role === 'main' || role === 'building') {
      const edges = new EdgesGeometry(object.geometry, 24);
      const lines = new LineBasicMaterial({ color: role === 'main' ? 0x685637 : 0x968e7e, transparent: true, opacity: 0.65 });
      object.add(new LineSegments(edges, lines));
      disposables.push(edges, lines);
    }
  });
  const main = meshes.find(mesh => mesh.userData.role === 'main') as Mesh;
  const annex = meshes.find(mesh => mesh.userData.rhinoId === ANNEX);

  // the main building's outline drawn at the top of each floor
  const positions = main.geometry.attributes.position;
  const half = positions.count / 2;
  const outline: Vector3[] = [];
  for (let i = 0; i < half; i++) outline.push(new Vector3().fromBufferAttribute(positions, i), new Vector3().fromBufferAttribute(positions, (i + 1) % half));
  const bandGeometry = new BufferGeometry().setFromPoints(outline);
  const bandMaterial = new LineBasicMaterial({ color: 0x79739a, transparent: true, opacity: 0.65 });
  disposables.push(bandGeometry, bandMaterial);
  const bands = Array.from({ length: FLOORS }, (_, i) => {
    const band = new LineSegments(bandGeometry, bandMaterial);
    band.position.y = ((i + 1) * HEIGHT) / FLOORS + 0.006;
    return band;
  });

  const floor = new Group();
  root.add(campus, floor, ...bands);
  const partMaterial = new MeshLambertMaterial({ color: 0xffffff });
  disposables.push(partMaterial);

  const world: World = {
    root, meshes, floor, parts: null,
    // the building cut at the floor shown, the floors above taken off
    update(active, surroundings) {
      const drop = active ? FLOOR_MODELS[active - 1].cutDrop : 0;
      main.scale.y = active ? Math.max(0.014, (active - 1) / FLOORS - drop / HEIGHT) : 1;
      for (const mesh of meshes) mesh.visible = (mesh === main || surroundings) && !(active === 2 && mesh.userData.terrace);
      if (annex) annex.scale.y = active >= 1 && active <= 3 ? Math.max(0.01, ((active - 1) * HEIGHT) / 30) : 1;
      bands.forEach((band, i) => { band.visible = !active || i < active - 1 - (active === 4 ? 1 : 0); });
    },
    showFloor(active, rooms) {
      if (world.parts) {
        floor.remove(world.parts);
        world.parts.dispose();
        world.parts = null;
      }
      if (!active) return;
      const data = FLOOR_MODELS[active - 1];
      const { position, angle } = frameOf(active);
      floor.position.set(...position);
      floor.rotation.y = angle;
      const parts = new InstancedMesh(CUBE, partMaterial, data.boxes.length);
      const keys: string[] = [];
      const colors: Color[] = [];
      const matrix = new Matrix4();
      const turn = new Quaternion();
      data.boxes.forEach(([x, y, z, width, depth, height, kind, id, yaw = 0], i) => {
        turn.setFromAxisAngle(UP, yaw);
        parts.setMatrixAt(i, matrix.compose(new Vector3(x + width / 2, z + height / 2, -y - depth / 2), turn, new Vector3(width, height, depth)));
        const type = SLABS.has(kind) ? rooms[id] : undefined;
        const color = new Color(type ? TYPE_COLOURS[type] : PALETTE[kind] ?? 0xdddddd);
        parts.setColorAt(i, color);
        keys.push(id);
        colors.push(color);
      });
      parts.userData = { keys, colors };
      parts.computeBoundingBox();
      parts.computeBoundingSphere();
      floor.add(parts);
      world.parts = parts;
    },
    // the space or building picked takes the accent, all its pieces
    select(id, accent) {
      for (const mesh of meshes) {
        const material = mesh.material as MeshLambertMaterial;
        material.color.copy(mesh.userData.color as Color);
        if (id && mesh.userData.key === id) material.color.lerp(accent, 0.55);
      }
      const parts = world.parts;
      if (!parts) return;
      const { keys, colors } = parts.userData as { keys: string[]; colors: Color[] };
      keys.forEach((key, i) => parts.setColorAt(i, key && key === id ? accent : colors[i]));
      if (parts.instanceColor) parts.instanceColor.needsUpdate = true;
    },
    keyOf(object, instance) {
      if (object instanceof InstancedMesh) return instance === undefined ? '' : (object.userData.keys as string[])[instance] ?? '';
      let current: Object3D | null = object;
      while (current && !(current instanceof Mesh && meshes.includes(current))) current = current.parent;
      return (current?.userData.key as string | undefined) ?? '';
    },
    bounds(active) {
      const box = new Box3();
      if (active) box.expandByObject(floor);
      else for (const mesh of meshes) if (mesh.visible) box.expandByObject(mesh);
      return box;
    },
    dispose() {
      world.parts?.dispose();
      disposables.forEach(item => item.dispose());
    },
  };
  return world;
}
