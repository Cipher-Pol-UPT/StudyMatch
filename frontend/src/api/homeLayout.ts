import type { HomeCardData, HomeLayoutData } from '../types/homeLayout';
import { request } from './client';

// the student home's cards in their order (#544), saved on the account so they follow the student
export const getHomeLayout = () => request<HomeLayoutData>('GET', '/users/me/home');
export const saveHomeLayout = (cards: HomeCardData[]) => request<void>('PUT', '/users/me/home', { cards });
