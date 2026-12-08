import client from './client';

export const trainingApi = {
  exercises: () => client.get('/training/exercises'),
  programs: () => client.get('/training/programs'),
  getPlan: () => client.get('/training/plan'),
  savePlan: (plan: any) => client.put('/training/plan', plan),
  deletePlan: () => client.delete('/training/plan'),
};
