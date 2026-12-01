import { useState } from 'react';
import App from './App';
import { seedNewRun } from './utils/seedRun';

/** Baut die App für jede neue Inkarnation frisch auf – ohne die Seite neu zu laden. */
export const Root = () => {
  const [run, setRun] = useState(0);
  const newRun = () => {
    seedNewRun();
    setRun((r) => r + 1);
  };
  return <App key={run} onNewRun={newRun} />;
};
