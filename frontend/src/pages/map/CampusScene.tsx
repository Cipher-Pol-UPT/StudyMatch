import { Html, OrbitControls, useGLTF } from '@react-three/drei';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Color, MathUtils, TOUCH, Vector3, type Group, type OrthographicCamera } from 'three';
import type { RoomType } from '../../types/enums';
import campusUrl from './atlas/campus.glb?url';
import { anchorOf, buildWorld, ENTRANCE, frameOf, onCampus, type World } from './atlas/model';

export type ViewCommand = { kind: 'rotate' | 'zoomIn' | 'zoomOut' | 'reset'; n: number };

export interface CampusSceneProps {
  // 0 is the whole campus, 1 to 6 the main building cut at that floor
  floor: number;
  // the space picked on the floor, or main or context on the campus
  selected: string;
  // goes up to bring the camera to the space picked
  focus: number;
  // seen from straight above
  plan: boolean;
  surroundings: boolean;
  command: ViewCommand | null;
  onPick: (key: string) => void;
  // the spaces on the floor that are rooms, coloured by type with their code over them
  rooms: { id: string; code: string; type: RoomType }[];
  // the label over the space picked and over the east entrance
  pin: string;
  // the pin is Where's my next class's, which stands out more
  highlight?: boolean;
  entrance: string;
  label: string;
  // shown when the browser can't draw 3D
  fallback: ReactNode;
}

const ZOOM_STEP = 1.24;
// the rooms' codes show from this zoom, further out they'd cover each other
const CODES_FROM = 1.6;
// on a phone one finger moves the map and two pinch to zoom or turn to rotate; the mouse keeps its own buttons
export const TOUCHES = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE };
type Orbit = ComponentRef<typeof OrbitControls>;
// tells the controls' listeners the camera moved, as a drag would
const announce = (orbit: Orbit | null) => orbit?.dispatchEvent({ type: 'change', target: orbit } as never);

// the selection takes the theme's accent, read again when the theme changes
function useAccent() {
  const read = () => new Color(getComputedStyle(document.documentElement).getPropertyValue('--sm-violet').trim() || '#6d5dfc');
  const [accent, setAccent] = useState(read);
  useEffect(() => {
    const observer = new MutationObserver(() => setAccent(read()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
    return () => observer.disconnect();
  }, []);
  return accent;
}

// the camera's frame for what's shown: a little tilted from the south, or straight down in plan
function frame(camera: OrthographicCamera, span: number, width: number, height: number) {
  if (!width || !height) return;
  const aspect = width / height;
  const half = Math.max(span * 0.34, (span * 0.57) / aspect);
  camera.left = -half * aspect;
  camera.right = half * aspect;
  camera.top = half;
  camera.bottom = -half;
  camera.updateProjectionMatrix();
}

// the scene inside the canvas, apart so it can be tested without WebGL
export function Atlas({ floor, selected, focus, plan, surroundings, command, onPick, pin, highlight, entrance, rooms }: Omit<CampusSceneProps, 'label' | 'fallback'>) {
  const gltf = useGLTF(campusUrl);
  const get = useThree(state => state.get);
  const width = useThree(state => state.size.width);
  const height = useThree(state => state.size.height);
  const root = useRef<Group>(null);
  const world = useRef<World | null>(null);
  const span = useRef(100);
  const accent = useAccent();
  const [codes, setCodes] = useState(false);
  const zoomed = () => setCodes(get().camera.zoom >= CODES_FROM);

  // frames what's shown and puts the camera back where it starts
  const fit = () => {
    const { camera, controls, invalidate, size } = get();
    const cam = camera as OrthographicCamera;
    const current = world.current;
    if (!current) return;
    const bound = current.bounds(floor);
    const center = bound.getCenter(new Vector3());
    const extent = bound.getSize(new Vector3());
    span.current = Math.max(extent.x, extent.y, extent.z, 1);
    const orbit = controls as Orbit | null;
    orbit?.target.copy(center);
    if (plan) cam.position.set(center.x, center.y + 2 * span.current, center.z + 0.00001);
    else cam.position.copy(center).add(new Vector3(0.16, 0.98, 1.52).multiplyScalar(span.current));
    cam.zoom = 1;
    orbit?.update();
    announce(orbit);
    frame(cam, span.current, size.width, size.height);
    invalidate();
  };

  useEffect(() => {
    const built = buildWorld(gltf.scene);
    root.current?.add(built.root);
    world.current = built;
    const group = root.current;
    return () => {
      group?.remove(built.root);
      built.dispose();
      world.current = null;
    };
  }, [gltf]);

  const types = rooms.map(item => `${item.id}:${item.type}`).join(',');
  useEffect(() => {
    world.current?.showFloor(floor, Object.fromEntries(rooms.map(item => [item.id, item.type])));
    world.current?.select(selected, accent);
    get().invalidate();
    // types says when the rooms changed, a new list with the same rooms doesn't rebuild the floor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floor, types, gltf]);

  useEffect(() => {
    world.current?.update(floor, surroundings);
    fit();
    // fit reads the floor and plan it's given
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floor, surroundings, plan, gltf]);

  useEffect(() => {
    world.current?.select(selected, accent);
    get().invalidate();
  }, [selected, floor, accent, get, gltf]);

  // a space picked in the list or by Where's my next class: the camera goes to it and closer
  useEffect(() => {
    const local = floor ? anchorOf(floor, selected) : null;
    if (!focus || !local) return;
    const { camera, controls, invalidate } = get();
    const orbit = controls as Orbit | null;
    if (!orbit) return;
    const destination = onCampus(floor, local);
    camera.position.add(destination.clone().sub(orbit.target));
    orbit.target.copy(destination);
    camera.zoom = 3;
    camera.updateProjectionMatrix();
    orbit.update();
    announce(orbit);
    invalidate();
    // only a new focus moves the camera
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  useEffect(() => {
    if (!command) return;
    const { camera, controls, invalidate } = get();
    const orbit = controls as Orbit | null;
    if (command.kind === 'reset') {
      fit();
      return;
    }
    if (command.kind === 'rotate' && orbit) {
      camera.position.sub(orbit.target).applyAxisAngle(new Vector3(0, 1, 0), Math.PI / 6).add(orbit.target);
      orbit.update();
    } else {
      camera.zoom = MathUtils.clamp(camera.zoom * (command.kind === 'zoomIn' ? ZOOM_STEP : 1 / ZOOM_STEP), 0.6, 8);
      camera.updateProjectionMatrix();
    }
    announce(orbit);
    invalidate();
    // a command runs once, when it's given
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command]);

  // the controls say when the camera changed: a wheel or pinch, and the buttons and a focus above
  const controls = useThree(state => state.controls) as Orbit | null;
  useEffect(() => {
    if (!controls) return;
    controls.addEventListener('change', zoomed);
    return () => controls.removeEventListener('change', zoomed);
    // zoomed only reads the camera
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls]);

  useEffect(() => {
    frame(get().camera as OrthographicCamera, span.current, width, height);
    get().invalidate();
  }, [width, height, get]);

  // a click, not a drag, on something that can be picked here: on a floor its spaces, on the campus the buildings
  const pick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 5 || !world.current) return;
    const object = event.object;
    let shown = true;
    for (let node: typeof object | null = object; node; node = node.parent) shown &&= node.visible;
    const instanced = object.userData.keys !== undefined;
    if (!shown || (floor > 0) !== instanced) return;
    const key = world.current.keyOf(object, event.instanceId);
    if (!key) return;
    event.stopPropagation();
    onPick(key);
  };

  const local = floor ? anchorOf(floor, selected) : null;
  const where = floor ? frameOf(floor) : null;
  return (
    <>
      <group ref={root} onClick={pick} />
      {where && (
        <group position={where.position} rotation={[0, where.angle, 0]}>
          {codes && rooms.filter(item => item.id !== selected).map(item => {
            const at = anchorOf(floor, item.id);
            return at && (
              <Html key={item.id} position={at} zIndexRange={[18, 0]} className="campus-map__pin-anchor">
                <span className="campus-map__pin campus-map__pin--code">{item.code}</span>
              </Html>
            );
          })}
          {local && (
            <Html position={local} zIndexRange={[20, 0]} className="campus-map__pin-anchor">
              <span className={`campus-map__pin campus-map__pin--selected${highlight ? ' campus-map__pin--next' : ''}`}>{pin}</span>
            </Html>
          )}
        </group>
      )}
      {(floor === 0 || floor === 4) && (
        <Html position={ENTRANCE} zIndexRange={[19, 0]} className="campus-map__pin-anchor">
          <span className="campus-map__pin">{entrance}</span>
        </Html>
      )}
    </>
  );
}

// The campus in 3D (#368), the Atlas UPT model: flat colours and soft light, drawn only when something changes. Loaded
// only when the Map page opens, so the rest of the app doesn't carry three.js
export default function CampusScene({ label, fallback, plan, ...props }: CampusSceneProps) {
  return (
    <div className="campus-map__canvas" role="img" aria-label={label}>
      <Canvas orthographic frameloop="demand" dpr={[1, 1.75]} fallback={fallback}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        camera={{ manual: true, near: 0.05, far: 3000, position: [0, 100, 100] }}>
        <hemisphereLight args={['#ffffff', '#bdc0de', 1.6]} />
        <directionalLight position={[-90, 150, 75]} intensity={1.8} />
        <Suspense fallback={null}>
          <Atlas plan={plan} {...props} />
        </Suspense>
        <OrbitControls makeDefault enableDamping={false} enableRotate={!plan} touches={TOUCHES} minZoom={0.6} maxZoom={8} maxPolarAngle={Math.PI * 0.484} />
      </Canvas>
    </div>
  );
}
