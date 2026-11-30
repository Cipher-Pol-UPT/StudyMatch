import type { RoomType } from './enums';

// a room on campus (#478): one of the campus model's teaching spaces. space is its key on the model, like p4/s401,
// and null for a room from before the model, which isn't on the map
export interface RoomData {
  id: number;
  code: string;
  building: string;
  floor: number;
  type: RoomType;
  capacity: number;
  space: string | null;
  active: boolean;
}
