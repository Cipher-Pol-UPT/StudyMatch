import { BoxGeometry, Color, Group, InstancedMesh, LineSegments, Mesh, MeshLambertMaterial, Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import {
  anchorOf, buildWorld, ENTRANCE, FLOOR_MODELS, FLOORS, frameOf, HEIGHT, onCampus, TYPE_COLOURS,
} from '../src/pages/map/atlas/model';

// the Atlas model on plain three.js objects, no WebGL needed (#368)
const ANNEX = 'f94bffde-b6b8-3f4e-a4c8-cb3f652b0507';

function mesh(userData: Record<string, unknown>, color = 0x808080) {
  const object = new Mesh(new BoxGeometry(10, 10, 10), new MeshLambertMaterial({ color }));
  object.userData = userData;
  return object;
}

// a small campus like the GLB: the main building, another building, a terrace and the annex
function campus() {
  const source = new Group();
  source.add(mesh({ role: 'main' }), mesh({ role: 'building' }), mesh({ terrace: true }), mesh({ rhinoId: ANNEX }));
  return source;
}

const first = FLOOR_MODELS[0];
// a room's floor slab on floor 1, and its space
const slab = first.boxes.find(part => ['room', 'office', 'common', 'library'].includes(part[6]) && part[7] !== '')!;
const space = slab[7];

describe('Atlas model', () => {
  it('has six floors sharing the height, and the entrance at floor 4', () => {
    expect(FLOORS).toBe(6);
    expect(ENTRANCE[1]).toBeCloseTo((3 * HEIGHT) / 6 + 0.4);
  });

  it("puts a space's label above its first box, and none for common parts or unknown spaces", () => {
    const [x, y, z, width, depth, height] = first.boxes.find(part => part[7] === space)!;

    expect(anchorOf(1, space)).toEqual([x + width / 2, z + height / 2 + 1.2, -y - depth / 2]);
    expect(anchorOf(1, '')).toBeNull();
    expect(anchorOf(1, 'no-such-space')).toBeNull();
    expect(anchorOf(9, space)).toBeNull();
  });

  it("places a floor's frame on the campus and turns its anchors with it", () => {
    const { position, angle } = frameOf(1);
    expect(position).toEqual([first.origin[0], first.base + 0.16, -first.origin[1]]);
    expect(angle).toBe(first.angle);

    expect(onCampus(1, [0, 0, 0]).toArray()).toEqual(position);
    const ahead = onCampus(1, [1, 0, 0]).sub(onCampus(1, [0, 0, 0]));
    expect(ahead.length()).toBeCloseTo(1);
    expect(Math.atan2(-ahead.z, ahead.x)).toBeCloseTo(Math.atan2(Math.sin(angle), Math.cos(angle)));
  });

  it('copies the campus with its own materials, outlines on the buildings and a line at each floor', () => {
    const source = campus();
    const world = buildWorld(source);

    expect(world.meshes).toHaveLength(4);
    expect(world.meshes.map(item => item.userData.key)).toEqual(['main', 'context', 'context', 'context']);
    // the source keeps its own materials
    expect(world.meshes[0].material).not.toBe((source.children[0] as Mesh).material);
    expect(world.meshes.map(item => item.children.filter(child => child instanceof LineSegments).length)).toEqual([1, 1, 0, 0]);
    expect(world.root.children.filter(child => child instanceof LineSegments)).toHaveLength(FLOORS);
  });

  it('cuts the building at the floor shown, and shows it whole with the surroundings from outside', () => {
    const world = buildWorld(campus());
    const [main, building, terrace, annex] = world.meshes;
    const bands = world.root.children.filter(child => child instanceof LineSegments);

    world.update(0, true);
    expect(main.scale.y).toBe(1);
    expect(world.meshes.every(item => item.visible)).toBe(true);
    expect(bands.every(band => band.visible)).toBe(true);

    world.update(3, false);
    expect(main.scale.y).toBeCloseTo(2 / FLOORS - FLOOR_MODELS[2].cutDrop / HEIGHT);
    expect([main.visible, building.visible, terrace.visible]).toEqual([true, false, false]);
    expect(annex.scale.y).toBeCloseTo((2 * HEIGHT) / 30);
    expect(bands.map(band => band.visible)).toEqual([true, true, false, false, false, false]);

    // the terrace sits on floor 2, so it goes when floor 2 shows
    world.update(2, true);
    expect([building.visible, terrace.visible]).toEqual([true, false]);
    // floor 4's band under it is taken off too, since its west side sits lower
    world.update(4, true);
    expect(bands.map(band => band.visible)).toEqual([true, true, false, false, false, false]);
    expect(annex.scale.y).toBe(1);
  });

  it("lays out a floor's boxes, its rooms in their type's colour, and takes them off for the outside", () => {
    const world = buildWorld(campus());

    world.showFloor(1, { [space]: 'LAB' });
    const parts = world.parts as InstancedMesh;
    expect(parts.count).toBe(first.boxes.length);
    expect(world.floor.children).toContain(parts);
    expect(world.floor.position.toArray()).toEqual(frameOf(1).position);
    const index = first.boxes.indexOf(slab);
    const color = new Color();
    parts.getColorAt(index, color);
    expect(color.getHex()).toBe(new Color(TYPE_COLOURS.LAB).getHex());
    expect(world.bounds(1).isEmpty()).toBe(false);

    world.showFloor(2, {});
    expect(world.parts?.count).toBe(FLOOR_MODELS[1].boxes.length);
    expect(world.floor.children).not.toContain(parts);

    world.showFloor(0, {});
    expect(world.parts).toBeNull();
    expect(world.floor.children).toHaveLength(0);
    expect(world.bounds(0).isEmpty()).toBe(false);
  });

  it('gives the picked space or building the accent, and back its own colour after', () => {
    const world = buildWorld(campus());
    world.showFloor(1, {});
    const parts = world.parts as InstancedMesh;
    const index = first.boxes.indexOf(slab);
    const accent = new Color(0xff0000);
    const color = new Color();

    world.select(space, accent);
    parts.getColorAt(index, color);
    expect(color.getHex()).toBe(accent.getHex());

    world.select('main', accent);
    parts.getColorAt(index, color);
    expect(color.getHex()).not.toBe(accent.getHex());
    const main = world.meshes[0].material as MeshLambertMaterial;
    expect(main.color.getHex()).not.toBe(new Color(0x808080).getHex());

    world.select('', accent);
    expect(main.color.getHex()).toBe(new Color(0x808080).getHex());
    world.dispose();
  });

  it('tells what was picked: a space by its instance, a building through its outline, nothing else', () => {
    const world = buildWorld(campus());
    world.showFloor(1, {});
    const parts = world.parts as InstancedMesh;
    const index = first.boxes.indexOf(slab);

    expect(world.keyOf(parts, index)).toBe(space);
    expect(world.keyOf(parts)).toBe('');
    expect(world.keyOf(world.meshes[0].children[0])).toBe('main');
    expect(world.keyOf(world.meshes[1])).toBe('context');
    expect(world.keyOf(new Object3D())).toBe('');
  });

  it('selects without a floor shown', () => {
    const world = buildWorld(campus());
    expect(() => world.select('main', new Color(0x00ff00))).not.toThrow();
    expect(world.parts).toBeNull();
  });
});
