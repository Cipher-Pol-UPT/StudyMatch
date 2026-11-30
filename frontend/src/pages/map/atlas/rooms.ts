import type { RoomData } from '../../../types/rooms';
import { SPACES, type Space } from './spaces';

// a space's key, the floor and its id, the same one the backend keeps on each room (#478)
const keyOf = (space: Space) => `p${space.floor}/${space.id}`;

// the room a space is: Sala 401 is the room whose space is p4/s401. a deactivated one too, so its card says it's
// unavailable; the colours and the search pass only the active rooms
export const roomOfSpace = (space: Space, rooms: RoomData[]) =>
  rooms.find(room => room.space === keyOf(space));

// the other way round: where a room is on the model, if it's on it
export const spaceOfRoom = (room: RoomData) =>
  SPACES.find(space => room.space === keyOf(space) && space.placed !== false);
