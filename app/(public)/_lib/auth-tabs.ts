import type { TabItem } from '@/components/ui/tabs';
import { SIGN_IN_PATH, STUDENT_SIGN_IN_PATH } from '@/modules/identity';

/**
 * The auth mode switch of `WIREFRAME-SPEC.md` section 2: `Siswa` and `Guru dan Admin`. Both tabs
 * lead to a route of their own (`SITEMAP.md` section 1), which is why the choice survives a reload
 * and can be linked: `USER-FLOW.md` UF-01 step 1 asks exactly for that.
 */
export const AUTH_TABS: readonly TabItem[] = [
  { id: 'student', label: 'Siswa', href: STUDENT_SIGN_IN_PATH },
  { id: 'staff', label: 'Guru dan Admin', href: SIGN_IN_PATH },
];
