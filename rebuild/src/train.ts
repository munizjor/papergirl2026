/** Train movement uses wall-clock time while the route is safely stopped. */
export const TRAIN_LENGTHS = [0,4,10,15,20] as const;
export const FREIGHT_KINDS = ["boxcar","tanker","hopper","container"] as const;
export type FreightKind = typeof FREIGHT_KINDS[number];
export type TrainKind = "engine" | FreightKind;
export type TrainPose = {kind:TrainKind;x:number;y:number};
export const TRAIN_STOP_LEAD=1.05;
export const TRAIN_SCALE=1.6;
const ENGINE_HALF=60*TRAIN_SCALE, CAR_HALF=47*TRAIN_SCALE, CAR_SPACING=100*TRAIN_SCALE, FIRST_CAR_OFFSET=113*TRAIN_SCALE;
const ENGINE_START=-ENGINE_HALF, SPEED=312; // 40% slower than the original 520 units/s.
const choice=<T>(items:readonly T[],rng:()=>number):T=>items[Math.max(0,Math.min(items.length-1,Math.floor(rng()*items.length)))];
export function trainConsist(rng:()=>number,lengths:readonly number[]=TRAIN_LENGTHS):FreightKind[]{
  return Array.from({length:choice(lengths,rng)},()=>choice(FREIGHT_KINDS,rng));
}
export function trainPoses(cars:readonly FreightKind[],elapsed:number,y:number):TrainPose[]{
  const x=ENGINE_START+Math.max(0,elapsed)*SPEED;
  return [{kind:"engine",x,y},...cars.map((kind,i)=>({kind,x:x-FIRST_CAR_OFFSET-i*CAR_SPACING,y}))];
}
export function trainCleared(cars:readonly FreightKind[],elapsed:number,worldWidth=640){
  const tail=trainPoses(cars,elapsed,0).at(-1)!;
  return tail.x-(tail.kind==="engine"?ENGINE_HALF:CAR_HALF)>worldWidth;
}

/** The two independently authored crossings always have different waits. */
export function distinctTrainConsists(rng:()=>number):FreightKind[][]{
 // Beni reunites with the player at the first crossing. Give them a longer
 // freight train to share, with the later crossing still independently varied.
 const first=trainConsist(rng,[15,20]);let second=trainConsist(rng);
 if(second.length===first.length){
  const count=choice(TRAIN_LENGTHS.filter(n=>n!==first.length),rng);
  second=Array.from({length:count},()=>choice(FREIGHT_KINDS,rng));
 }
 return [first,second];
}
