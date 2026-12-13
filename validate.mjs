import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const rules=read('DBD Scrim Nights.json');
const catalog=read('catalog.json');
const buckets=[0,0,0,0,0,0];
const names=new Set();
function check(values,lookup,label){
 assert(Array.isArray(values),label);
 assert.equal(new Set(values.map(String)).size,values.length,'Duplicate '+label);
 for(const id of values)assert(Object.hasOwn(lookup,id),label+' unknown ID '+id);
}
function perks(row){
 for(const side of ['Survivor','Killer']){
  for(const key of ['IndvPerkBans','WhitelistedPerks'])check(row[side+key]??[],catalog.perks,row.Name+' '+key);
  for(const key of ['ComboPerkBans','WhitelistedComboPerks'])for(const combo of row[side+key]??[]){
   assert(combo.length>=2);check(combo,catalog.perks,row.Name+' '+key);
  }
 }
}
assert.equal(rules.Tiers[0].Name,'General');
assert(Number.isSafeInteger(rules.Version)&&Number.isInteger(rules.MaxPerkRepetition)&&rules.MaxPerkRepetition>0);
rules.Tiers.forEach(perks);
for(const k of rules.KillerOverride){
 assert(!names.has(k.Name)&&Object.hasOwn(catalog.addons,k.Name),'Duplicate or unknown killer '+k.Name);
 names.add(k.Name);
 if(k.IsDisabled)continue;
 perks(k);
 for(const key of ['BalanceTiers','SurvivorBalanceTiers'])check(k[key],rules.Tiers,k.Name+' '+key);
 const tiers=k.BalanceTiers.map(id=>rules.Tiers[id].Name).filter(n=>n!=='General');
 assert(tiers.length===1&&/^Tier ([1-5]|3\.5)$/.test(tiers[0]),k.Name+' invalid tier');
 buckets[Math.floor(Number(tiers[0].slice(5)))]++;
 assert.equal(k.Map.length,1,k.Name+' needs one map');
 check(k.Map,catalog.maps,k.Name+' map');
 check(k.IndividualAddonBans,catalog.addons[k.Name],k.Name+' add-ons');
 check(k.ItemWhitelist,catalog.items,k.Name+' items');
 for(const [type,rule] of Object.entries(k.AddonWhitelist))check(rule.Addons,catalog.itemAddons[type]??{},k.Name+' '+type);
 for(const side of ['Killer','Survivor'])check(k[side+'Offerings'],catalog.offerings[side],k.Name+' offerings');
}
for(const name of catalog.roster)assert(names.has(name),'Missing killer '+name);
[0,3,3,9,3,3].forEach((min,t)=>assert(buckets[t]>=min,'Not enough killers for three pools in Tier '+t));
console.log('## '+rules.Name+'\n\nActive killers by tier: '+buckets.slice(1).join(' / '));
if(process.argv[2]){
 const old=read(process.argv[2]);
 for(const group of ['Tiers','KillerOverride']){
  const index=list=>new Map(list.map(row=>[row.Name,row]));
  const a=index(old[group]),b=index(rules[group]);
  for(const name of new Set([...a.keys(),...b.keys()])){
   const x=a.get(name),y=b.get(name);
   if(!x||!y)console.log('- '+name+(x?' removed':' added'));
   else if(!isDeepStrictEqual(x,y))console.log('- '+name+' • '+[...new Set([...Object.keys(x),...Object.keys(y)])].filter(k=>!isDeepStrictEqual(x[k],y[k])).join(', '));
  }
 }
 for(const k of ['Name','Version','MaxPerkRepetition','GlobalNotes'])if(!isDeepStrictEqual(old[k],rules[k]))console.log('- '+k+' changed');
}
