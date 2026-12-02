import { useThree, type RootState } from '@react-three/fiber';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { useEffect, type ReactElement, type ReactNode } from 'react';
import { BoxGeometry, Group, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, OrthographicCamera, TOUCH } from 'three';
import { OrbitControls } from 'three-stdlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Atlas, TOUCHES, type CampusSceneProps } from '../src/pages/map/CampusScene';
import { anchorOf, FLOOR_MODELS, onCampus } from '../src/pages/map/atlas/model';

// The 3D scene of the campus map (#368), drawn by the test renderer without WebGL. The GLB is swapped for a small
// campus and the labels for plain groups that keep their text
const mocks = vi.hoisted(() => ({ gltf: { scene: null as unknown as Group } }));
vi.mock('../src/pages/map/atlas/campus.glb?url', () => ({ default: 'campus.glb' }));
vi.mock('@react-three/drei', () => ({
  useGLTF: () => mocks.gltf,
  Html: ({ position, children }: { position: [number, number, number]; children: ReactElement<{ className: string; children: ReactNode }> }) => (
    <group name="label" position={position} userData={{ text: children.props.children, className: children.props.className }} />
  ),
}));

function mesh(userData: Record<string, unknown>) {
  const object = new Mesh(new BoxGeometry(10, 10, 10), new MeshLambertMaterial({ color: 0x808080 }));
  object.userData = userData;
  return object;
}

// what the scene sets up through the canvas in the app: an orthographic camera and the orbit controls as default
let state: RootState;
function Stage() {
  const get = useThree(current => current.get);
  const set = useThree(current => current.set);
  useEffect(() => {
    const camera = new OrthographicCamera();
    camera.position.set(0, 100, 100);
    const controls = new OrbitControls(camera, document.createElement('div'));
    set({ camera, controls });
    state = get();
  }, [get, set]);
  return null;
}

const space = FLOOR_MODELS[2].boxes.find(part => part[6] === 'room' && part[7] !== '')![7];
const other = FLOOR_MODELS[2].boxes.find(part => part[6] === 'room' && part[7] !== '' && part[7] !== space)![7];
const base: Omit<CampusSceneProps, 'label' | 'fallback'> = {
  floor: 0, selected: '', focus: 0, plan: false, surroundings: true, command: null, onPick: () => {},
  rooms: [], pin: '', entrance: 'Entrance',
};

async function draw(props: Partial<typeof base> = {}) {
  const scene = new Group();
  scene.add(mesh({ role: 'main' }), mesh({ role: 'building' }));
  // the same model on every render, as useGLTF caches it
  mocks.gltf = { scene };
  const renderer = await ReactThreeTestRenderer.create(<><Stage /><Atlas {...base} {...props} /></>, { width: 800, height: 600 });
  // the effects that read the camera ran before Stage set it, so draw once more with it in place
  await renderer.update(<><Stage /><Atlas {...base} {...props} /></>);
  return renderer;
}

const labels = (renderer: Awaited<ReturnType<typeof draw>>) =>
  renderer.scene.findAll(node => node.instance.name === 'label').map(node => node.instance.userData as { text: string; className: string });
const picker = (renderer: Awaited<ReturnType<typeof draw>>) => renderer.scene.find(node => typeof node.props.onClick === 'function');
const world = (renderer: Awaited<ReturnType<typeof draw>>) => picker(renderer).instance as Group;
const camera = () => state.camera as OrthographicCamera;
const controls = () => state.controls as unknown as OrbitControls;

afterEach(() => {
  vi.clearAllMocks();
});

describe('campus scene', () => {
  it('shows the campus with the entrance, framed a little tilted from the south', async () => {
    const renderer = await draw();

    expect(labels(renderer)).toEqual([{ text: 'Entrance', className: 'campus-map__pin' }]);
    let meshes = 0;
    world(renderer).traverse(object => { if (object instanceof Mesh && object.visible) meshes++; });
    expect(meshes).toBe(2);
    expect(camera().zoom).toBe(1);
    expect(camera().top).toBeGreaterThan(0);
    expect(camera().position.y).toBeGreaterThan(controls().target.y);
    expect(camera().position.z).toBeGreaterThan(controls().target.z);
    await renderer.unmount();
  });

  it('seen in plan, the camera looks straight down', async () => {
    const renderer = await draw({ plan: true });

    expect(camera().position.x).toBeCloseTo(controls().target.x);
    expect(camera().position.z).toBeCloseTo(controls().target.z, 3);
    await renderer.unmount();
  });

  it("on a floor, the picked space gets its pin, the next class's stands out, and the entrance only shows on floor 4", async () => {
    const renderer = await draw({ floor: 3, selected: space, pin: 'B.301', highlight: true, rooms: [{ id: space, code: 'B.301', type: 'LAB' }] });

    expect(labels(renderer)).toEqual([{ text: 'B.301', className: 'campus-map__pin campus-map__pin--selected campus-map__pin--next' }]);
    let parts = 0;
    world(renderer).traverse(object => { if (object instanceof InstancedMesh) parts = object.count; });
    expect(parts).toBe(FLOOR_MODELS[2].boxes.length);

    await renderer.update(<><Stage /><Atlas {...base} floor={4} /></>);
    expect(labels(renderer).map(label => label.text)).toEqual(['Entrance']);
    await renderer.unmount();
  });

  it("picks a building on the campus and a space on a floor, with a click and not a drag", async () => {
    const onPick = vi.fn();
    const renderer = await draw({ onPick });
    const [main] = world(renderer).children[0].children[0].children as Mesh[];

    await renderer.fireEvent(picker(renderer), 'onClick', { object: main, delta: 0 });
    expect(onPick).toHaveBeenLastCalledWith('main');
    await renderer.fireEvent(picker(renderer), 'onClick', { object: main, delta: 20 });
    expect(onPick).toHaveBeenCalledTimes(1);
    // something that isn't a building of the model
    await renderer.fireEvent(picker(renderer), 'onClick', { object: new Object3D(), delta: 0 });
    expect(onPick).toHaveBeenCalledTimes(1);

    await renderer.update(<><Stage /><Atlas {...base} onPick={onPick} floor={3} /></>);
    let parts: InstancedMesh | undefined;
    world(renderer).traverse(object => { if (object instanceof InstancedMesh) parts = object; });
    const index = FLOOR_MODELS[2].boxes.findIndex(part => part[7] === space);
    await renderer.fireEvent(picker(renderer), 'onClick', { object: parts, instanceId: index, delta: 0 });
    expect(onPick).toHaveBeenLastCalledWith(space);
    // on a floor the buildings around can't be picked
    await renderer.fireEvent(picker(renderer), 'onClick', { object: main, delta: 0 });
    expect(onPick).toHaveBeenCalledTimes(2);
    // nor what's hidden
    main.visible = false;
    await renderer.fireEvent(picker(renderer), 'onClick', { object: main, delta: 0 });
    expect(onPick).toHaveBeenCalledTimes(2);
    await renderer.unmount();
  });

  it('a new focus brings the camera to the space picked, and closer', async () => {
    const renderer = await draw({ floor: 3, selected: space });

    await renderer.update(<><Stage /><Atlas {...base} floor={3} selected={space} focus={1} /></>);

    expect(controls().target.distanceTo(onCampus(3, anchorOf(3, space)!))).toBeCloseTo(0);
    expect(camera().zoom).toBe(3);
    await renderer.unmount();
  });

  it('zooms, turns and resets with the buttons, and shows the rooms\' codes once close enough', async () => {
    const rooms = [{ id: space, code: 'B.301', type: 'LAB' as const }, { id: other, code: 'B.302', type: 'CLASSROOM' as const }];
    const props = { ...base, floor: 3, selected: space, pin: 'B.301', rooms };
    const renderer = await draw(props);
    const show = (command: CampusSceneProps['command']) => renderer.update(<><Stage /><Atlas {...props} command={command} /></>);

    await show({ kind: 'zoomIn', n: 1 });
    expect(camera().zoom).toBeCloseTo(1.24);
    expect(labels(renderer).map(label => label.text)).toEqual(['B.301']);
    await show({ kind: 'zoomIn', n: 2 });
    await show({ kind: 'zoomIn', n: 3 });
    // the codes of the other rooms come in, the picked one keeps its pin
    expect(labels(renderer).map(label => label.text)).toEqual(['B.302', 'B.301']);
    await show({ kind: 'zoomOut', n: 4 });
    expect(camera().zoom).toBeCloseTo(1.24 * 1.24);
    expect(labels(renderer).map(label => label.text)).toEqual(['B.301']);

    const before = camera().position.clone().sub(controls().target);
    await show({ kind: 'rotate', n: 5 });
    const after = camera().position.clone().sub(controls().target);
    expect(after.angleTo(before)).toBeGreaterThan(0.1);
    expect(after.length()).toBeCloseTo(before.length());

    await show({ kind: 'reset', n: 6 });
    expect(camera().zoom).toBe(1);
    expect(labels(renderer).map(label => label.text)).toEqual(['B.301']);
    await renderer.unmount();
  });

  it("follows the theme's accent when the theme changes", async () => {
    const renderer = await draw({ selected: 'main' });
    const main = world(renderer).children[0].children[0].children[0] as Mesh;
    const before = (main.material as MeshLambertMaterial).color.getHex();

    const style = vi.spyOn(window, 'getComputedStyle').mockReturnValue({ getPropertyValue: () => '#00ff00' } as unknown as CSSStyleDeclaration);
    document.documentElement.style.setProperty('--sm-violet', '#00ff00');
    await ReactThreeTestRenderer.act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });

    expect((main.material as MeshLambertMaterial).color.getHex()).not.toBe(before);
    style.mockRestore();
    document.documentElement.style.removeProperty('--sm-violet');
    await renderer.unmount();
  });

  it('frames the scene again when the canvas changes size', async () => {
    const renderer = await draw();
    const top = camera().top;

    await ReactThreeTestRenderer.act(async () => state.setSize(400, 600));

    expect(camera().right / camera().top).toBeCloseTo(400 / 600);
    // narrower, so the same campus takes more height to fit
    expect(camera().top).toBeGreaterThan(top);
    await renderer.unmount();
  });

  it('on a phone one finger moves the map and two zoom, and the mouse keeps its buttons', () => {
    const controls = new OrbitControls(new OrthographicCamera(), document.createElement('div'));
    const mouse = { ...controls.mouseButtons };

    Object.assign(controls.touches, TOUCHES);

    expect(controls.touches).toEqual({ ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE });
    expect(controls.mouseButtons).toEqual(mouse);
  });
});
