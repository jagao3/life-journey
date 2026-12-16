import { randomUUID, createHash } from 'node:crypto';

export const ELEMENTS = ['炎','氷','雷','岩','影','光','鋼','水','風','草','毒','無'];
export const SPECIES = ['竜','狼','鳥','巨人','霊','妖精','獣','蛇'];
export const TYPES = ['damage','heal','shield','buff_atk','buff_spd','poison','stun','revive','drain'];
export const TARGETS = ['enemy','enemies','ally','allies','self'];
export const PASSIVES = ['none','ally_element','ally_species','same_name','low_hp','on_ally_death','heal_turn','guard'];
const prefixes=['紅蓮','氷晶','雷鳴','黒曜','月影','白銀','深海','星屑','翠風','黄金','静寂','虚空','砂嵐','幻夢','霧雨','魔導','永劫','夜明け','古代','極光','流星','蒼炎','花霞','鋼鉄','毒霧','深緑','冥界','水晶'];
const suffixes=['ドラゴン','ウルフ','グリフォン','ゴーレム','レイス','フェアリー','ガーディアン','サーペント'];
const rand=(a,b)=>Math.floor(Math.random()*(b-a+1))+a;
const pick=a=>a[rand(0,a.length-1)];
const sample=(a,n)=>[...a].sort(()=>Math.random()-.5).slice(0,n);
export const clean=(v,max=40)=>typeof v==='string'?v.trim().slice(0,max):'';
const clamp=(n,a,b,d)=>Number.isFinite(Number(n))?Math.max(a,Math.min(b,Math.round(Number(n)))):d;
const enumVal=(v,arr,d)=>arr.includes(v)?v:d;
export function baseStats(name){
  const h=createHash('sha256').update(name.normalize('NFKC')).digest();
  return {hp:100+h.readUInt16BE(0)%141,atk:20+h.readUInt16BE(2)%51};
}
export const targetLabel={enemy:'敵1体',enemies:'敵全体',ally:'味方1体',allies:'味方全体',self:'自身'};
export function skillText(s){
  const p=s.power,t=targetLabel[s.target];
  switch(s.type){
    case 'damage':return t+'にATKの'+p+'%のダメージ';
    case 'heal':return t+'のHPを'+p+'回復';
    case 'shield':return t+'にバリア'+p+'付与';
    case 'buff_atk':return t+'のATK +'+p+'（戦闘中）';
    case 'buff_spd':return t+'のSPD +'+p+'（戦闘中）';
    case 'poison':return t+'に毒'+p+'ダメージ×3行動';
    case 'stun':return t+'の次の行動を無効化';
    case 'revive':return t+'をHP'+p+'で復活（戦闘不能時のみ）';
    case 'drain':return t+'にATKの'+p+'%のダメージ、与ダメージの半分を回復';
    default:return '';
  }
}
export function passiveText(p){
  switch(p.type){
    case 'ally_element':return '味方の'+p.value+'属性1体につきATK +'+p.power;
    case 'ally_species':return '味方の'+p.value+'種族1体につきATK +'+p.power;
    case 'same_name':return '同名の味方1体につきATK +'+p.power;
    case 'low_hp':return 'HP半分以下でATK +'+p.power;
    case 'on_ally_death':return '味方が倒れるたびにHP '+p.power+'回復';
    case 'heal_turn':return '行動開始時にHP '+p.power+'回復';
    case 'guard':return '味方へのダメージの'+p.power+'%を肩代わり';
    default:return 'なし';
  }
}
function normalizeSkill(raw){
  if(!raw||typeof raw!=='object')return null;
  const type=enumVal(raw.type,TYPES,'damage');
  const hostile=['damage','poison','stun','drain'].includes(type);
  const valid=hostile?['enemy','enemies']:type==='revive'?['ally','allies']:['self','ally','allies'];
  const target=enumVal(raw.target,valid,valid[0]);
  const power=type==='stun'?1:clamp(raw.power,1,type==='damage'||type==='drain'?350:180,30);
  const s={name:clean(raw.name,22)||'異界の技',type,target,power,cooldown:clamp(raw.cooldown,0,4,1)};
  return {...s,description:skillText(s)};
}
function normalizePassive(raw,element,species){
  const type=enumVal(raw?.type,PASSIVES,'none');
  const power=type==='none'?0:clamp(raw?.power,1,type==='guard'?75:100,18);
  const value=type==='ally_element'?enumVal(raw?.value,ELEMENTS,element||'炎'):type==='ally_species'?enumVal(raw?.value,SPECIES,species):'';
  const p={type,power,value,name: type==='none'?'なし':clean(raw?.name,22)||'異界の加護'};
  return {...p,description:passiveText(p)};
}
export function normalizeMonster(raw,source='local'){
  if(!raw||typeof raw!=='object')throw Error('生成形式が不正');
  const name=clean(raw.name,30).normalize('NFKC')||pick(prefixes)+pick(suffixes);
  const species=enumVal(raw.species,SPECIES,pick(SPECIES));
  const elements=[...new Set(Array.isArray(raw.elements)?raw.elements.filter(x=>ELEMENTS.includes(x)).slice(0,3):[])];
  const weaknesses=[...new Set(Array.isArray(raw.weaknesses)?raw.weaknesses.filter(x=>ELEMENTS.includes(x)).slice(0,3):[])];
  const skills=(Array.isArray(raw.skills)?raw.skills:[]).slice(0,5).map(normalizeSkill).filter(Boolean);
  return {id:randomUUID(),name,words:(Array.isArray(raw.words)?raw.words:[]).filter(x=>typeof x==='string').map(x=>clean(x,12)).filter(Boolean).slice(0,4),species,elements,weaknesses,...baseStats(name),spd:clamp(raw.spd,10,180,rand(25,125)),passive:normalizePassive(raw.passive,elements[0],species),skills,source,art:SPECIES.indexOf(species),lore:clean(raw.lore,120)||'異界より召喚された謎多き存在。',created:Date.now()};
}
export function procedural(){
  const i=rand(0,7),el=pick(ELEMENTS),prefix=pick(prefixes),name=prefix+suffixes[i];
  const effects = [
    {name:'烈破',type:'damage',target:'enemy',power:rand(80,250),cooldown:rand(0,2)},
    {name:'天災',type:'damage',target:'enemies',power:rand(45,140),cooldown:2},
    {name:'生命の息吹',type:'heal',target:pick(['ally','allies','self']),power:rand(25,110),cooldown:1},
    {name:'結晶障壁',type:'shield',target:pick(['ally','allies','self']),power:rand(15,80),cooldown:1},
    {name:'戦意覚醒',type:'buff_atk',target:pick(['self','allies']),power:rand(8,45),cooldown:2},
    {name:'迅風',type:'buff_spd',target:pick(['self','allies']),power:rand(8,45),cooldown:2},
    {name:'侵食',type:'poison',target:pick(['enemy','enemies']),power:rand(8,35),cooldown:2},
    {name:'時の封鎖',type:'stun',target:'enemy',power:1,cooldown:2},
    {name:'魂の帰還',type:'revive',target:'ally',power:rand(25,100),cooldown:3},
    {name:'命脈吸収',type:'drain',target:'enemy',power:rand(70,160),cooldown:1}
  ];
  return normalizeMonster({name,words:[prefix,el,SPECIES[i]],species:SPECIES[i],elements:Math.random()<.1?[]:Math.random()<.2?[el,pick(ELEMENTS)]:[el],weaknesses:Math.random()<.25?[]:[pick(ELEMENTS)],spd:rand(20,150),skills:sample(effects,rand(1,4)).map(s=>({...s,name:prefix+s.name})),passive:{type:pick(PASSIVES),name:prefix+'の契約',power:rand(8,48),value:Math.random()<.5?el:SPECIES[i]},lore:prefix+'の力と'+SPECIES[i]+'の姿を宿す、異界の生命体。'});
}
const format = '{"monsters":[{"name":"日本語の名前","words":["単語","単語"],"species":"竜","elements":["炎"],"weaknesses":["水"],"spd":75,"passive":{"type":"ally_element","value":"炎","power":20,"name":"特性名"},"skills":[{"name":"技名","type":"damage","target":"enemy","power":150,"cooldown":1}],"lore":"短い説明"}]}';
export async function generate(count,allowAI=true){
  if(!process.env.OPENAI_API_KEY||!allowAI)return Array.from({length:count},procedural);
  try{
    const res=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(28000),body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4.1-mini',response_format:{type:'json_object'},max_completion_tokens:4500,messages:[{role:'system',content:'オリジナルの日本語モンスター生成器。必ずJSONオブジェクトのみ。既存の著名ゲームのキャラクターは禁止。独創的な単語を組み合わせ、能力の強さにばらつきを持たせる。技や特性は許可された列挙型だけで効果を構成し、説明とプログラムの効果を一致させる。HPとATKは名前由来で別途決定。species '+SPECIES.join(' / ')+'; elements,weaknesses '+ELEMENTS.join(' / ')+'; skills type '+TYPES.join(' / ')+'; targets '+TARGETS.join(' / ')+'; passive type '+PASSIVES.join(' / ')+'. skill power=1〜350 (damage/drainはATK百分率、その他は固定数値), cooldown=0〜4。スキル0〜5個。属性なし可。SPD10〜180。形式:'+format},{role:'user',content:count+'体をランダムな単語と効果で生成。monstersの長さは必ず'+count+'。乱数シード '+randomUUID()}]})});
    if(!res.ok)throw Error('HTTP '+res.status);
    const result=await res.json();const data=JSON.parse(result.choices[0].message.content);
    if(!Array.isArray(data.monsters)||data.monsters.length!==count)throw Error('生成数が不一致');
    return data.monsters.map(m=>normalizeMonster(m,'ai'));
  }catch(e){console.warn('AI generation fallback:',e.message);return Array.from({length:count},procedural);}
}
