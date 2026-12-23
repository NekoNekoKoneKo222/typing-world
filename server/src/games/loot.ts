import {randomInt,randomUUID} from 'node:crypto';
import {AFFIXES,GEAR_TEMPLATES,RARITIES,emptyLoot,salvageValue,type GearItem,type GearTemplate,type LootProgress,type Rarity,type AdventureState} from '../../../shared/loot/gear.js';
export const INVENTORY_LIMIT=120;
const normal=[4500,3000,1800,500,180,19,1];
const boss=[1800,3000,3000,1700,450,45,5];
export function rollRarity(isBoss:boolean,rng=(n:number)=>randomInt(n)):Rarity{let roll=rng(10000);const weights=isBoss?boss:normal;for(let i=0;i<weights.length;i++){roll-=weights[i];if(roll<0)return RARITIES[i];}return 'SECRET';}
const EXCLUSIVES=['スライムソード','森王の双剣','大地の鎧','砂嵐の弓','永久凍土の大剣','深海の魔導書','紅蓮の魔剣','天界の星杖'];
export function rollGear(tier:number,isBoss:boolean,source:string,rng=(n:number)=>randomInt(n),fixed?:GearTemplate,forced?:Rarity,difficulty=1):GearItem {
 const high=difficulty>=8&&rng(1000)<15?'EXISTENCE':difficulty>=6&&rng(100)<6?'ABYSSAL':difficulty>=4&&rng(100)<10?'DIVINE':undefined;
 const rarity=forced??high??(difficulty>=2&&rng(100)<Math.min(85,difficulty*9)?rollRarity(true,rng):rollRarity(isBoss,rng)),r=RARITIES.indexOf(rarity),level=1+tier*3+r;
 let template=fixed??GEAR_TEMPLATES[rng(GEAR_TEMPLATES.length)];
 if(!fixed&&isBoss&&rng(100)<20)template={id:'boss-'+tier,name:EXCLUSIVES[tier]??'ボスの遺産',slot:tier===2?'body':'weapon',weapon:tier===2?undefined:([ 'sword','dual','sword','bow','greatsword','book','sword','staff'] as const)[tier]};
 const base=2+tier*2+r*2+Math.max(0,difficulty-1)*4;const affixes:GearItem['affixes']=[];const avail=[...AFFIXES];const count=Math.min(4,1+Math.floor(r/2));
 for(let n=0;n<count;n++){const id=avail.splice(rng(avail.length),1)[0];affixes.push({id,value:3+r*2+tier+rng(5)});}
 return {id:randomUUID(),template:template.id,name:template.name,slot:template.slot,rarity,level,upgrade:0,power:template.slot==='weapon'?base*2+rng(5):template.slot==='accessory'||template.slot==='relic'?Math.round(base/2):0,hp:template.slot==='body'?base*2:template.slot==='head'||template.slot==='legs'?base:0,defense:['head','body','legs'].includes(template.slot)?Math.round(base/3):0,weapon:template.weapon,set:template.set,affixes,locked:false,source};
}
export function storeGear(loot:LootProgress,items:GearItem[]){const kept:GearItem[]=[];let overflowShards=0;for(const item of items){if(loot.items.length<INVENTORY_LIMIT){loot.items.push(item);kept.push(item);}else overflowShards+=salvageValue(item);}loot.shards+=overflowShards;return {kept,overflowShards};}
export function secretGear(loot:LootProgress,run:AdventureState,tier:number,allBosses:boolean):GearItem[] {
 const rules:[string,string,boolean][]=[['perfect','無欠の剣',run.isBoss&&run.miss===0&&run.correct>=20],['wood','最弱の木剣',run.isBoss&&tier>=3&&run.stats.power===0&&run.stats.hp===100],['unyielding','不屈の盾',run.minHp<=10],['world','時空の魔導書',allBosses]];
 const out:GearItem[]=[];for(const [id,name,ok] of rules){if(ok&&!loot.secretUnlocked.includes(id)&&loot.items.length+out.length<INVENTORY_LIMIT){loot.secretUnlocked.push(id);out.push(rollGear(tier,true,'隠し実績',undefined,{id:'secret-'+id,name,slot:id==='unyielding'?'body':'weapon',weapon:id==='world'?'book':id==='unyielding'?undefined:'sword'},'SECRET'));}}return out;
}
export {emptyLoot};

export function rerollGearAffix(item:GearItem,index:number,rng=(n:number)=>randomInt(n)){
 if(!Number.isInteger(index)||index<0||index>=item.affixes.length)throw Error('特殊効果が見つかりません。');
 const rank=RARITIES.indexOf(item.rarity),tier=Math.max(0,Math.min(7,Math.floor((item.level-1-rank)/3)));
 const available=AFFIXES.filter(id=>!item.affixes.some(a=>a.id===id));
 item.affixes[index]={id:available[rng(available.length)],value:3+rank*2+tier+rng(5)};
 return item;
}
