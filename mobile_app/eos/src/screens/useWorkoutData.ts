import { useEffect, useState } from 'react';
import { trainingApi } from '../api/training';
import { onWorkoutData, setWorkoutData } from './workoutData';

let loaded = false;
export function loadWorkoutData(force = false) {
  if (loaded && !force) return Promise.resolve();
  return Promise.all([trainingApi.exercises(), trainingApi.programs()])
    .then(([e, p]) => { loaded = true; setWorkoutData(e.data, p.data); })
    .catch(() => {}); // offline: keep the built-in data
}

// Call once in the Tutorials screen: loads exercises + programs from the server and re-renders when they arrive.
export function useWorkoutData() {
  const [, force] = useState(0);
  useEffect(() => {
    const off = onWorkoutData(() => force((x) => x + 1));
    loadWorkoutData();
    return off;
  }, []);
}
