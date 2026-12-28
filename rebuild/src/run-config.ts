/** A local, opt-in URL Easter egg. It is not authentication or a server-side secret. */
export function runConfig(search:string) {
  const enabled = new URLSearchParams(search).get('secret') === 'UpUpDownDownLRLRBA';
  return {
    startingLives: enabled ? 99 : 3,
    bestScoreKey: enabled ? 'papergirl_houston_extended_best_cheat_v1' : 'papergirl_houston_extended_best_v1',
  };
}
export function formatLives(lives:number):string {
  return lives>3 ? '♥ '+lives : Array.from({length:3},(_,i)=>i<lives?'♥':'♡').join(' ');
}
