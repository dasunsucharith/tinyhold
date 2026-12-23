// The names people go by, age by age.
const nine = (s) => s.split('|');
// per: one for about this many grown people. from: the town must have this many first. night: half of them work while the rest sleep.
export const CREWS = {
  police: { min: 0, from: 9, per: 26, night: 1, name: nine('Night watch|Night watch|City guard|Watchman|Constable|Constable|Police officer|Police officer|Peacekeeper'), dept: nine('Watch|Watch|City guard|Town watch|Constables|Police|Police|Police|Peacekeepers') },
  health: { min: 0, from: 12, per: 32, night: 1, name: nine('Healer|Healer|Physician|Apothecary|Surgeon|Nurse|Doctor|Paramedic|Medic'), dept: nine('Healers|Healers|Physicians|Apothecaries|Surgeons|Health|Health|Health|Health') },
  fire: { min: 3, from: 14, per: 30, night: 1, name: nine('|||Fire warden|Fire warden|Firefighter|Firefighter|Firefighter|Rescue crew'), dept: nine('|||Fire wardens|Fire wardens|Fire department|Fire department|Fire and rescue|Fire and rescue') },
  works: { min: 2, from: 16, per: 40, night: 1, name: nine('||Street sweeper|Lamplighter|Lamplighter|Lamplighter|Street cleaner|Street cleaner|Grounds keeper'), dept: nine('||Street sweepers|Lamplighters|Lamplighters|Public works|Public works|Public works|Public works') },
  post: { min: 1, from: 18, per: 44, night: 0, name: nine('|Messenger|Messenger|Messenger|Letter carrier|Letter carrier|Letter carrier|Courier|Courier'), dept: nine('|Messengers|Messengers|Messengers|Post|Post office|Post office|Couriers|Couriers') },
};
CREWS.court = { min: 1, from: 9, per: 7, night: 0, name: nine('|Servant|Servant|Servant|Servant|Servant|Servant|Servant|Servant'), dept: nine('|Royal household|Royal household|Royal household|Royal household|Royal household|Palace|Palace|Palace') }; // sim/royal.js says how many
export const TITLES = nine('Elder|Elder|Senator|Noble|Noble|Council member|Council member|Council member|Council member');
export const WORKING = {
  build: nine('Hut builder|Mason|Engineer|Mason|Carpenter|Builder|Builder|Builder|Builder'), wood: nine('Wood gatherer|Woodcutter|Woodcutter|Woodcutter|Woodcutter|Lumberjack|Lumberjack|Forester|Forester'),
  stone: nine('Flint seeker|Quarry worker|Quarry worker|Stonecutter|Stonecutter|Miner|Miner|Miner|Miner'), food: nine('Gatherer|Farmer|Farmer|Peasant|Farmer|Farmer|Farmer|Farmer|Grower'),
  learn: nine('Story keeper|Scribe|Philosopher|Monk|Scholar|Teacher|Scientist|Researcher|Researcher'), guard: nine('Warrior|Warrior|Legionary|Man-at-arms|Musketeer|Soldier|Soldier|Soldier|Guardian'),
};
