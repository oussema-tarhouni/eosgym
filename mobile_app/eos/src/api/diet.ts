import client from './client';

export const dietApi = {
  me: () => client.get('/diet/me'),
  save: (d: any) => client.put('/diet/me', d),
  plan: (day: string, variant?: number) => client.get('/diet/plan', { params: { day, variant } }),
  checkMeal: (d: { day: string; meal: string; eaten: boolean; variant: number }) => client.post('/diet/meals/check', d),
  progress: (day: string) => client.get('/diet/progress', { params: { day } }),
  logWeight: (day: string, weight_kg: string) => client.post('/diet/weight', { day, weight_kg }),
};
