import { Box, Crosshair, Minus, Plus, RotateCcw, RotateCw, Search, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { getCalendar } from '../../api/calendar';
import { isBackendError } from '../../api/errors';
import { getRooms } from '../../api/rooms';
import { getRoomTimetable } from '../../api/timetables';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Card, IconButton, Segmented, Spinner, TextField } from '../../studymatch-ui';
import { RoomType } from '../../types/enums';
import type { RoomData } from '../../types/rooms';
import { roomOfSpace, spaceOfRoom } from './atlas/rooms';
import { SPACES, type Space } from './atlas/spaces';
import preview from './atlas/previa.webp';
import { TYPE_COLOURS } from './atlas/model';
import type { ViewCommand } from './CampusScene';
import './map.css';

// three.js comes with the scene, only when this page opens
const CampusScene = lazy(() => import('./CampusScene'));

const FLOORS = [0, 1, 2, 3, 4, 5, 6];
// on the campus the two things to pick are the university's building and what's around it
const BUILDINGS = ['main', 'context'] as const;
const ROOM = 'room:';
const DAY = 86_400_000;

const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const normal = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
interface NextClass { text: string; tone: 'info' | 'warning' }
// where the next class is on the model, and what its pin says
interface NextPin { floor: number; id: string; label: string }

const CAMPUS = { floor: 0, selected: '' };
// Where a room opens, even if it has no position on the model.
const roomPosition = (room: RoomData, space?: Space) => ({
  floor: space?.floor ?? (FLOORS.includes(room.floor) ? room.floor : 0),
  selected: space?.id ?? `${ROOM}${room.id}`,
});

// Side menu → Map (#368): the campus and the main building of the Atlas UPT model. Pick a floor to see it inside the
// building, then a space on the map or in the list, which is there for keyboard and screen reader users too
export function MapPage({ nextClass = false }: { nextClass?: boolean }) {
  const [params] = useSearchParams();
  const roomCode = params.get('room')?.trim() ?? '';
  return <CampusMap key={roomCode} roomCode={roomCode} nextClass={nextClass} />;
}

function CampusMap({ roomCode, nextClass }: { roomCode: string; nextClass: boolean }) {
  const { t, i18n } = useTranslation();
  const rooms = useRemoteData('rooms', getRooms);
  const [position, setPosition] = useState<typeof CAMPUS>();
  const [query, setQuery] = useState('');
  const [plan, setPlan] = useState(false);
  const [surroundings, setSurroundings] = useState(true);
  const [command, setCommand] = useState<ViewCommand | null>(null);
  const [cameraFocus, setCameraFocus] = useState<number>();
  const [next, setNext] = useState<NextClass>();
  const [finding, setFinding] = useState(false);
  const [nextPin, setNextPin] = useState<NextPin>();
  const view = useRef<HTMLElement>(null);

  const all = rooms.data ?? [];
  // Use the URL while the viewer hasn't moved away from its room.
  const linkedRoom = roomCode ? all.find(item => item.code === roomCode) : undefined;
  const linkedSpace = linkedRoom && spaceOfRoom(linkedRoom);
  const openLinkedSpace = position === undefined ? linkedSpace : undefined;
  const { floor, selected } = position ?? (linkedRoom ? roomPosition(linkedRoom, linkedSpace) : CAMPUS);
  const focus = cameraFocus ?? Number(!!openLinkedSpace);
  const select = (id: string) => setPosition({ floor, selected: id });
  const active = all.filter(room => room.active);
  const spaceName = (item: Space) => t(`campusMap.spaceNames.p${item.floor}.${item.id}`);
  const term = normal(query);
  const space = floor ? SPACES.find(item => item.floor === floor && item.id === selected) : undefined;
  const selectedName = space && spaceName(space);
  const room = selected.startsWith(ROOM) ? all.find(item => `${ROOM}${item.id}` === selected) : space && roomOfSpace(space, all);
  // the rooms that aren't on the model: on a floor that floor's, on the campus the ones on floors the model doesn't have
  const roomsHere = active.filter(item => (floor ? item.floor === floor : item.floor < 1 || item.floor > 6) && !spaceOfRoom(item)).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  // the floor's spaces that are rooms, for their colour and code on the model
  const onFloor = floor ? SPACES.filter(item => item.floor === floor && item.placed !== false)
    .flatMap(item => {
      const pinned = [nextPin, openLinkedSpace].some(pin => pin?.floor === floor && pin.id === item.id);
      const match = roomOfSpace(item, active) ?? (pinned ? roomOfSpace(item, all) : undefined);
      return match ? [{ id: item.id, code: match.code, type: match.type }] : [];
    }) : [];
  const found = term ? SPACES.filter(item => normal([spaceName(item), t(`campusMap.notes.${item.note}`), roomOfSpace(item, active)?.code ?? ''].join(' ')).includes(term)) : [];

  const goTo = (level: number) => {
    setPosition({ floor: level, selected: '' });
    setPlan(false);
  };
  const choose = (item: Space, move = false) => {
    if (item.floor !== floor) setPlan(false);
    setPosition({ floor: item.floor, selected: item.id });
    if (move) setCameraFocus(focus + 1);
  };
  // once the banner is up, on a phone the map can be partly under it off screen: bring the whole map in
  useEffect(() => {
    const box = (nextPin || openLinkedSpace) && view.current?.getBoundingClientRect();
    if (box && box.bottom > window.innerHeight) view.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [nextPin, openLinkedSpace]);

  const run = (kind: ViewCommand['kind']) => {
    if (kind === 'rotate' || kind === 'reset') setPlan(false);
    setCommand(current => ({ kind, n: (current?.n ?? 0) + 1 }));
  };

  // the next lesson or evaluation session that hasn't ended, and its room on the map
  async function findNextClass() {
    setFinding(true);
    try {
      const now = new Date();
      const events = await getCalendar(isoDay(now), isoDay(new Date(now.getTime() + 41 * DAY)), ['LESSON', 'EVALUATION_SESSION']);
      const clock = `${isoDay(now)}T${now.toTimeString().slice(0, 8)}`;
      // one in progress counts; a lesson made by hand has no end, so it counts until it starts
      const upcoming = events.find(event => event.startsAt && (event.endsAt ?? event.startsAt) > clock);
      if (!upcoming?.startsAt) {
        setNext({ text: t('campusMap.next.none'), tone: 'info' });
        return;
      }
      const when = new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
        .format(new Date(upcoming.startsAt));
      const what = upcoming.subject ?? upcoming.title;
      // the lesson keeps its room even if it was deactivated since (GR12)
      const target = all.find(item => item.code === upcoming.room);
      const onMap = target && spaceOfRoom(target);
      if (onMap) {
        choose(onMap, true);
        const hour = new Intl.DateTimeFormat(i18n.language, { hour: '2-digit', minute: '2-digit' }).format(new Date(upcoming.startsAt));
        setNextPin({ floor: onMap.floor, id: onMap.id, label: t('campusMap.next.pin', { room: upcoming.room, time: hour }) });
        setNext({ text: t('campusMap.next.here', { what, when, room: upcoming.room, floor: onMap.floor }), tone: 'info' });
      } else if (target) {
        setPosition(roomPosition(target));
        setNext({ text: t('campusMap.next.notOnMap', { what, when, room: upcoming.room }), tone: 'warning' });
      } else {
        setNext({ text: t(upcoming.room ? 'campusMap.next.unknownRoom' : 'campusMap.next.noRoom', { what, when, room: upcoming.room }), tone: 'warning' });
      }
    } catch (error) {
      setNext({ text: isBackendError(error) ? t(`errors.${error.code}`, error.params ?? {}) : t('common.unexpectedError'), tone: 'warning' });
    } finally {
      setFinding(false);
    }
  }

  const isNext = !!space && nextPin?.floor === space.floor && nextPin.id === space.id;
  const pin = isNext ? nextPin.label : selectedName ?? '';
  const caption = space ? t(space.placed === false ? 'campusMap.captionUnplaced' : 'campusMap.captionSelected', { name: selectedName }) : t('campusMap.caption');
  const listed: (Space | typeof BUILDINGS[number])[] = term ? found : floor ? SPACES.filter(item => item.floor === floor) : BUILDINGS.filter(key => surroundings || key === 'main');

  return (
    <div className="role-page campus-map">
      <header className="campus-map__header">
        <div>
          <p className="sm-eyebrow campus-map__eyebrow">{t('campusMap.eyebrow')}</p>
          <h1 className="sm-h2">{t('campusMap.title')}</h1>
          <p className="sm-caption">{t('campusMap.intro')}</p>
        </div>
        {nextClass && (
          <Button icon={Crosshair} loading={finding} onClick={() => void findNextClass()}>{t('campusMap.next.button')}</Button>
        )}
      </header>
      {next && <Banner tone={next.tone} onDismiss={() => { setNext(undefined); setNextPin(undefined); }}>{next.text}</Banner>}
      {roomCode && rooms.data && !linkedSpace && position === undefined && <Banner tone="warning">{t('campusMap.linkedRoomNotOnMap', { room: roomCode })}</Banner>}
      {!rooms.loading && rooms.error === undefined && active.length === 0 && <Banner tone="info">{t('campusMap.noRooms')}</Banner>}
      {rooms.error !== undefined && (
        <Banner tone="danger" action={<Button size="sm" variant="secondary" onClick={rooms.retry}>{t('profile.tryAgain')}</Button>}>
          {isBackendError(rooms.error) ? t(`errors.${rooms.error.code}`, rooms.error.params ?? {}) : t('common.unexpectedError')}
        </Banner>
      )}

      <div className="campus-map__layout">
        <Card padding="none" className="campus-map__view" ref={view}>
          <div className="campus-map__title">
            <small className="sm-eyebrow">{t('campusMap.atlas')}</small>
            <h2>{floor ? t('campusMap.floorN', { floor }) : t('campusMap.campusView')}</h2>
            <span>{t(`campusMap.floorNotes.${floor}`)}</span>
          </div>
          <div className="campus-map__floors">
            <Segmented<number> label={t('campusMap.floor')} size="sm" value={floor} onValueChange={goTo}
              options={FLOORS.map(level => ({ value: level, label: level ? t('campusMap.floorShort', { floor: level }) : t('campusMap.all') }))} />
          </div>
          <Suspense fallback={<div className="campus-map__loading"><Spinner label={t('campusMap.loading')} /></div>}>
            <CampusScene floor={floor} selected={selected} focus={focus} plan={plan} surroundings={surroundings} command={command}
              onPick={key => {
                const picked = floor ? SPACES.find(item => item.floor === floor && item.id === key) : undefined;
                if (picked) choose(picked);
                else if (!floor) select(key);
              }}
              rooms={onFloor} pin={pin} highlight={isNext} entrance={t('campusMap.entrance')} label={t('campusMap.view')}
              fallback={(
                <div className="campus-map__fallback">
                  <img src={preview} alt={t('campusMap.previewAlt')} />
                  <p>{t('campusMap.noWebgl')}</p>
                </div>
              )} />
          </Suspense>
          <div className="campus-map__controls" role="toolbar" aria-label={t('campusMap.controls')}>
            <Button size="sm" variant="ghost" icon={Box} onClick={() => setPlan(value => !value)}>{t(plan ? 'campusMap.view3d' : 'campusMap.viewPlan')}</Button>
            <IconButton size="sm" variant="ghost" icon={RotateCw} label={t('campusMap.rotate')} onClick={() => run('rotate')} />
            <IconButton size="sm" variant="ghost" icon={Minus} label={t('campusMap.zoomOut')} onClick={() => run('zoomOut')} />
            <IconButton size="sm" variant="ghost" icon={Plus} label={t('campusMap.zoomIn')} onClick={() => run('zoomIn')} />
            <IconButton size="sm" variant="ghost" icon={RotateCcw} label={t('campusMap.reset')} onClick={() => run('reset')} />
          </div>
          <p className="campus-map__caption" aria-live="polite">{caption}</p>
        </Card>

        <div className="campus-map__side">
          {(space || room || (!floor && selected)) && (
            <Card className="campus-map__card" aria-labelledby="campus-map-picked">
              <div className="campus-map__card-head">
                <h2 id="campus-map-picked" className="sm-h3">
                  {selectedName ?? (room ? room.code : t(`campusMap.buildings.${selected}`))}
                </h2>
                <IconButton size="sm" variant="ghost" icon={X} label={t('campusMap.close')} onClick={() => select('')} />
              </div>
              {space && <p className="sm-caption">{t('campusRooms.floorN', { floor: space.floor })} · {t(`campusMap.notes.${space.note}`)}</p>}
              {!floor && !room && <p className="sm-caption">{t(`campusMap.buildingNotes.${selected}`)}</p>}
              {isNext && <p className="campus-map__next">{nextPin.label}</p>}
              {room && !room.active && <Banner tone="warning">{t('campusMap.unavailable')}</Banner>}
              {room && <RoomDetails room={room} />}
            </Card>
          )}
          <Card className="campus-map__list">
            <TextField label={t('campusMap.search')} type="search" icon={Search} value={query} placeholder={t('campusMap.searchHint')}
              onChange={event => setQuery(event.target.value)} />
            <Button size="sm" variant="secondary" onClick={() => {
              setSurroundings(value => !value);
              if (selected === 'context') select('');
            }}>
              {t(surroundings ? 'campusMap.isolate' : 'campusMap.showSurroundings')}
            </Button>
            <h2 className="campus-map__heading">
              {term ? t('campusMap.results', { count: found.length }) : floor ? t('campusMap.spacesOn', { floor }) : t('campusMap.campusParts')}
            </h2>
            {onFloor.length > 0 && (
              <ul className="campus-map__legend" aria-label={t('campusMap.legend')}>
                {RoomType.map(type => (
                  <li key={type}>
                    <i style={{ background: `#${TYPE_COLOURS[type].toString(16).padStart(6, '0')}` }} aria-hidden="true" />
                    {t(`campusRooms.types.${type}`)}
                  </li>
                ))}
              </ul>
            )}
            {listed.length === 0 ? (
              <p className="sm-caption">{t('campusMap.noMatch')}</p>
            ) : (
              <ul>
                {listed.map(item => typeof item === 'string' ? (
                  <li key={item}>
                    <button type="button" aria-pressed={selected === item} onClick={() => select(item)}>
                      <strong>{t(`campusMap.buildings.${item}`)}</strong>
                      <span>{t('campusMap.onMap')}</span>
                    </button>
                  </li>
                ) : (
                  <li key={`${item.floor}/${item.id}`}>
                    <button type="button" aria-pressed={floor === item.floor && selected === item.id} onClick={() => choose(item, true)}>
                      <strong>{spaceName(item)}</strong>
                      <span>
                        {term && `${t('campusMap.floorN', { floor: item.floor })} · `}
                        {t(item.placed === false ? 'campusMap.unplaced' : 'campusMap.estimated')}
                        {roomOfSpace(item, active) && ` · ${roomOfSpace(item, active)?.code}`}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!term && roomsHere.length > 0 && (
              <>
                <h3 className="campus-map__heading">{t(floor ? 'campusMap.otherRooms' : 'campusMap.offModel')}</h3>
                <ul>
                  {roomsHere.map(item => (
                    <li key={item.id}>
                      <button type="button" aria-pressed={selected === `${ROOM}${item.id}`} onClick={() => select(`${ROOM}${item.id}`)}>
                        <strong>{item.code}</strong>
                        <span>{t(`campusRooms.types.${item.type}`)} · {t('campusMap.notOnModel')}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
          <details className="campus-map__about">
            <summary>{t('campusMap.about.title')}</summary>
            <p>{t('campusMap.about.model')}</p>
            <p>{t('campusMap.about.floors')}</p>
            <p>{t('campusMap.about.accuracy')}</p>
          </details>
        </div>
      </div>
      <p className="campus-map__credit">{t('campusMap.credit')}</p>
    </div>
  );
}

// a room of the rooms list: its code, type and seats, and what's on in it now or next this week
function RoomDetails({ room }: { room: RoomData }) {
  const { t, i18n } = useTranslation();
  const today = isoDay(new Date());
  const load = useCallback(() => getRoomTimetable(room.id, today), [room.id, today]);
  const week = useRemoteData(`room-week|${room.id}|${today}`, load);
  const now = new Date();
  const clock = `${today}T${now.toTimeString().slice(0, 8)}`;
  const items = [
    ...(week.data?.lessons ?? []).map(lesson => ({ title: `${lesson.subjectCode} · ${lesson.subject}`, detail: lesson.classSection, startsAt: lesson.startsAt, endsAt: lesson.endsAt })),
    ...(week.data?.evaluationSessions ?? []).map(session => ({ title: `${session.subjectCode} · ${session.assignment}`, detail: t('campusMap.evaluation'), startsAt: session.startsAt, endsAt: session.endsAt })),
  ].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const current = items.find(item => item.startsAt <= clock && clock < item.endsAt);
  const coming = items.find(item => item.startsAt > clock);
  const time = new Intl.DateTimeFormat(i18n.language, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const until = new Intl.DateTimeFormat(i18n.language, { hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <dl className="campus-map__facts">
        <div><dt>{t('campusRooms.code')}</dt><dd>{room.code}</dd></div>
        <div><dt>{t('campusRooms.type')}</dt><dd>{t(`campusRooms.types.${room.type}`)}</dd></div>
        <div><dt>{t('campusRooms.capacity')}</dt><dd>{t('campusMap.places', { count: room.capacity })}</dd></div>
      </dl>
      {week.loading ? <Spinner size={18} /> : week.error !== undefined ? (
        <Banner tone="danger">{isBackendError(week.error) ? t(`errors.${week.error.code}`, week.error.params ?? {}) : t('common.unexpectedError')}</Banner>
      ) : (
        <dl className="campus-map__facts campus-map__on">
          <div>
            <dt>{t('campusMap.now')}</dt>
            <dd>{current ? `${current.title} (${current.detail}), ${t('campusMap.until', { time: until.format(new Date(current.endsAt)) })}` : t('campusMap.free')}</dd>
          </div>
          <div>
            <dt>{t('campusMap.nextUp')}</dt>
            <dd>{coming ? `${coming.title} (${coming.detail}), ${time.format(new Date(coming.startsAt))}` : t('campusMap.nothingElse')}</dd>
          </div>
        </dl>
      )}
    </>
  );
}
