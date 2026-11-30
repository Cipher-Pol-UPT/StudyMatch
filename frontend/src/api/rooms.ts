import type { RoomData } from '../types/rooms';
import { request } from './client';

// every room, inactive ones included, by building, floor and code. they come from the campus model, so Staff only
// turn them on and off (#478)
export const getRooms = () => request<RoomData[]>('GET', '/rooms/');
// what already uses it keeps it
export const deactivateRoom = (id: number) => request<RoomData>('PUT', `/rooms/${id}/deactivate`);
export const activateRoom = (id: number) => request<RoomData>('PUT', `/rooms/${id}/activate`);
