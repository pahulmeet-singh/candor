import { api } from '@/services/api';

export const categoriesApi = {
  list: () => api.get('/categories').then((res) => res.data), // { categories, difficulties }
};
