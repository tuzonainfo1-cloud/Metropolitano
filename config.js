"use strict";

const GRID = 48;
const CELL = 4;
const HALF = GRID * CELL / 2;
const SAVE_KEY = "metropolis_real_v2";

const COSTS = {
  road: 1500, avenue: 3200, sidewalk: 600,
  res: 1500, house: 1200, skyscraper: 9000,
  com: 2000, ind: 2500, park: 800,
  water: 1200, power: 3200, service: 4200
};

let state = newGame();

function newGame(){
  return {
    money: 80000,
    day: 1,
    happy: 78,
    demand: { res: 60, com: 40, ind: 50 },
    cells: {},
    stats: { houses:0, shops:0, factories:0, roads:0 },
    speed: 1
  };
}

function hash(x, z){
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function noise(x, z){
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a * (1 - ux) * (1 - uz) + b * ux * (1 - uz) + c * (1 - ux) * uz + d * ux * uz;
}

function terrainHeight(x, z){
  let h = 0;
  h += noise(x * 0.018 + 10, z * 0.018 + 10) * 18;
  h += noise(x * 0.05 + 20, z * 0.05 + 20) * 7;
  h += noise(x * 0.13, z * 0.13) * 2.2;
  const dist = Math.sqrt(x * x + z * z);
  const flat = Math.max(0, Math.min(1, (dist - 40) / 38));
  return (h - 10) * flat;
}
