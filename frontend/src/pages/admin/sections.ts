import { Inbox, UserCog, UserPlus } from 'lucide-react';
import type { NavigationSection } from '../../types/navigation';

export const ADMIN_SECTIONS: NavigationSection[] = [
  { key: 'createAccount', path: '/accounts/new', icon: UserPlus, ready: true },
  { key: 'accounts', path: '/accounts', icon: UserCog, ready: true },
  { key: 'helpdesk', path: '/helpdesk', icon: Inbox, ready: true },
];
