export const NORMAL_LIVES=5;
/** A local, opt-in URL Easter egg. It is not authentication or a server-side secret. */
export function runConfig(search:string) {
  const enabled = new URLSearchParams(search).get('secret') === 'UpUpDownDownLRLRBA';
  return {
    startingLives: enabled ? 99 : NORMAL_LIVES,
    bestScoreKey: enabled ? 'papergirl_houston_interrupted_best_cheat_v1' : 'papergirl_houston_interrupted_best_v1',
  };
}
export function formatLives(lives:number):string {
  return lives>NORMAL_LIVES ? '♥ '+lives : Array.from({length:NORMAL_LIVES},(_,i)=>i<lives?'♥':'♡').join(' ');
}
