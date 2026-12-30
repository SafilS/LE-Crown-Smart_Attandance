import { createApiClient } from '@shared';

const baseUrl = import.meta.env.VITE_API_URL || '';
export const api = createApiClient({ baseUrl, storageKey: 'sa_admin_token' });
