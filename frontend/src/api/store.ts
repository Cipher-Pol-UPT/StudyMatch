import type { DailyStore, OwnedItem, StorePurchase, WornItems } from '../types/store';
import { request } from './client';
import { getMyMissions } from './missions';

export const getOwnedStoreItems = () => request<OwnedItem[]>('GET', '/students/me/items');

export async function getStudentStore() {
  const [store, inventory, missions] = await Promise.all([
    request<DailyStore>('GET', '/store/'),
    getOwnedStoreItems(),
    getMyMissions(),
  ]);
  return { ...store, inventory, ...missions };
}

export const purchaseStoreItem = (id: number) => request<StorePurchase>('POST', `/store/${id}/purchase`);

export const setStoreItemWorn = (id: number, worn: boolean) =>
  request<WornItems>(worn ? 'PUT' : 'DELETE', `/students/me/items/${id}/worn`);
