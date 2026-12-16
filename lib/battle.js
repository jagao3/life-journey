import { randomUUID } from 'node:crypto';
import { skillText } from './generator.js';

export const BASIC={name:'通常攻撃',type:'damage',target:'enemy',power:100,cooldown:0,description:'敵1体にATKの100%のダメージ'};
const living=a=>a.filter(m=>m.hp>0);
const maxhp=m=>m.maxHp;
const log=(b,t)=>{b.logs.push(t);if(b.logs.length>150)b.logs.shift();};
const byId=(b,id)=>b.sides.flatMap(s=>s.mons).find(m=>m.uid===id);
const allies=(b,m)=>b.sides[m.side].mons;
const foes=(b,m)=>b.sides[1-m.side].mons;
const label=m=>m.name;
function makeCombatant(m,side,slot){
  return {...structuredClone(m),uid:side+'-'+slot,side,maxHp:m.hp,hp:m.hp,baseAtk:m.atk,baseSpd:m.spd,atkBuff:0,spdBuff:0,shield:0,poison:0,poisonTurns:0,stun:0,actions:0,cooldowns:{}};
}
export function attackStat(b,m){
  const p=m.passive;const friends=living(allies(b,m)).filter(x=>x.uid!==m.uid);
  let extra=m.atkBuff;
  if(p.type==='ally_element')extra+=p.power*friends.filter(x=>x.elements.includes(p.value)).length;
  if(p.type==='ally_species')extra+=p.power*friends.filter(x=>x.species===p.value).length;
  if(p.type==='same_name')extra+=p.power*friends.filter(x=>x.name===m.name).length;
  if(p.type==='low_hp'&&m.hp<=m.maxHp/2)extra+=p.power;
  return Math.max(1,m.baseAtk+extra);
}
export const speed=m=>m.baseSpd+m.spdBuff;
export function createBattle({mode,players,teams,names}){
  const b={id:randomUUID(),mode,players,sides:teams.map((team,i)=>({name:names[i],mons:team.map((m,j)=>makeCombatant(m,i,j))})),round:0,order:[],index:0,actor:null,deadline:0,status:'active',winner:null,logs:[],created:Date.now(),lastUpdate:Date.now(),version:0,rewarded:false};
  log(b,mode==='boss'?'ボス戦開始！':'対戦開始！');nextTurn(b);return b;
}
function heal(b,m,n){
  if(m.hp<=0)return 0;const gain=Math.min(m.maxHp-m.hp,Math.max(0,n));m.hp+=gain;if(gain)log(b,label(m)+'：HP +'+gain);return gain;
}
function death(b,m){
  log(b,label(m)+'は戦闘不能！');
  for(const a of living(allies(b,m)))if(a.passive.type==='on_ally_death')heal(b,a,a.passive.power);
}
function hit(b,m,n,allowGuard=true){
  if(m.hp<=0)return 0;
  let dmg=Math.max(0,Math.round(n));
  if(allowGuard){
    const guard=living(allies(b,m)).find(x=>x.uid!==m.uid&&x.passive.type==='guard');
    if(guard){const share=Math.floor(dmg*guard.passive.power/100);if(share){dmg-=share;log(b,label(guard)+'がダメージを肩代わり');hit(b,guard,share,false);}}
  }
  const blocked=Math.min(dmg,m.shield);m.shield-=blocked;dmg-=blocked;
  const loss=Math.min(m.hp,dmg);m.hp-=loss;
  log(b,label(m)+'：'+loss+'ダメージ'+(blocked?'（バリア '+blocked+'吸収）':''));
  if(m.hp===0)death(b,m);
  return loss;
}
function finishIfNeeded(b){
  const a=living(b.sides[0].mons).length,c=living(b.sides[1].mons).length;
  if(a&&c)return false;
  finish(b,a?0:c?1:null);return true;
}
export function finish(b,winner,reason=''){
  if(b.status!=='active')return;
  b.status='finished';b.winner=winner;b.actor=null;b.deadline=0;b.version++;b.lastUpdate=Date.now();
  if(reason)log(b,reason);
  log(b,winner===null?'引き分け！':b.sides[winner].name+'の勝利！');
}
function newRound(b){
  b.round++;if(b.round>100){finish(b,null,'100ラウンドに到達したため引き分け');return;}
  b.order=b.sides.flatMap(s=>living(s.mons)).map(m=>({id:m.uid,speed:speed(m),tie:Math.random()})).sort((a,c)=>c.speed-a.speed||c.tie-a.tie).map(o=>o.id);
  b.index=0;log(b,'— ROUND '+b.round+' —');
}
export function nextTurn(b){
  if(b.status!=='active'||finishIfNeeded(b))return;
  for(let tries=0;tries<1000;tries++){
    if(b.index>=b.order.length)newRound(b);
    if(b.status!=='active')return;
    const m=byId(b,b.order[b.index++]);if(!m||m.hp<=0)continue;
    if(m.poisonTurns>0){m.poisonTurns--;log(b,label(m)+'に毒が作用');hit(b,m,m.poison,false);if(!m.poisonTurns)m.poison=0;}
    if(finishIfNeeded(b))return;
    if(m.hp<=0)continue;
    if(m.passive.type==='heal_turn')heal(b,m,m.passive.power);
    m.actions++;
    if(m.stun>0){m.stun--;log(b,label(m)+'は行動不能');continue;}
    b.actor=m.uid;b.deadline=Date.now()+35000;b.lastUpdate=Date.now();b.version++;return;
  }
  finish(b,null,'行動上限に到達');
}
export function availableSkills(m){return [BASIC,...m.skills].map((s,i)=>({...s,index:i,remaining:Math.max(0,(m.cooldowns[i]||0)-m.actions)}));}
export function targetsFor(b,m,s){
  if(s.target==='self')return m.hp>0?[m]:[];
  const arr=s.target==='enemy'||s.target==='enemies'?foes(b,m):allies(b,m);
  return arr.filter(x=>s.type==='revive'?x.hp<=0:x.hp>0);
}
export function act(b,side,index,target){
  if(b.status!=='active')throw Error('対戦は終了しています');
  const m=byId(b,b.actor);if(!m||m.side!==side)throw Error('現在はあなたの行動ではありません');
  if(!Number.isInteger(index))throw Error('技を選択してください');
  const s=availableSkills(m)[index];
  if(!s||s.remaining>0)throw Error('この技は使用できません');
  const eligible=targetsFor(b,m,s);if(!eligible.length)throw Error('対象がいません');
  const group=['enemies','allies','self'].includes(s.target);
  const list=group?eligible:eligible.filter(x=>x.uid===target);
  if(!list.length)throw Error('対象を選択してください');
  log(b,label(m)+'の「'+s.name+'」！');
  m.cooldowns[index]=m.actions+s.cooldown+1;
  for(const t of list){
    switch(s.type){
      case 'damage':case 'drain':{
        const weak=m.elements.some(e=>t.weaknesses.includes(e));const power=Math.max(1,Math.round(attackStat(b,m)*s.power/100*(weak?1.5:1)));
        if(weak)log(b,label(t)+'の弱点を突いた！');
        const actual=hit(b,t,power);
        if(s.type==='drain')heal(b,m,Math.floor(actual/2));
        break;}
      case 'heal':heal(b,t,s.power);break;
      case 'shield':t.shield+=s.power;log(b,label(t)+'：バリア +'+s.power);break;
      case 'buff_atk':t.atkBuff+=s.power;log(b,label(t)+'：ATK +'+s.power);break;
      case 'buff_spd':t.spdBuff+=s.power;log(b,label(t)+'：SPD +'+s.power+'（次ラウンド反映）');break;
      case 'poison':t.poison=Math.max(t.poison,s.power);t.poisonTurns=3;log(b,label(t)+'は毒状態');break;
      case 'stun':t.stun=1;log(b,label(t)+'は行動不能状態');break;
      case 'revive':t.hp=Math.min(t.maxHp,s.power);t.shield=0;t.poison=0;t.poisonTurns=0;t.stun=0;log(b,label(t)+'が復活！');break;
    }
  }
  b.version++;b.lastUpdate=Date.now();nextTurn(b);
}
export function autoAct(b,side){
  const m=byId(b,b.actor);if(!m||m.side!==side||b.status!=='active')return;
  const options=availableSkills(m).filter(s=>!s.remaining&&targetsFor(b,m,s).length);
  const score=s=>{
    const ts=targetsFor(b,m,s);
    switch(s.type){
      case 'revive':return 180;
      case 'heal':return Math.max(...ts.map(t=>Math.min(t.maxHp-t.hp,s.power)))*(s.target==='allies'?1.8:1);
      case 'damage':case 'drain':return attackStat(b,m)*s.power/100*(s.target==='enemies'?ts.length:1);
      case 'buff_atk':return s.power*(s.target==='allies'?ts.length:1)*1.3;
      case 'shield':return s.power*(s.target==='allies'?ts.length:1)*.7;
      case 'poison':return s.power*2*(s.target==='enemies'?ts.length:1);
      default:return 30;
    }
  };
  const s=options.sort((a,c)=>score(c)-score(a))[0];
  if(!s){nextTurn(b);return;}
  const ts=targetsFor(b,m,s);
  const t=s.type==='heal'?ts.sort((a,c)=>(c.maxHp-c.hp)-(a.maxHp-a.hp))[0]:ts.sort((a,c)=>a.hp-c.hp)[0];
  act(b,side,s.index,t?.uid);
}
export function battleView(b,playerId){
  const self=b.players.indexOf(playerId);if(self===-1)throw Error('対戦に参加していません');
  const actor=byId(b,b.actor);const isTurn=b.status==='active'&&actor?.side===self;
  return {id:b.id,mode:b.mode,self,round:b.round,status:b.status,winner:b.winner,actor:b.actor,deadline:b.deadline,order:b.order,index:b.index,version:b.version,logs:b.logs,sides:b.sides.map(s=>({name:s.name,mons:s.mons.map(m=>({...m,atk:attackStat(b,m),spd:speed(m)}))})),skills:isTurn?availableSkills(actor).map(s=>({...s,description:skillText(s),targets:targetsFor(b,actor,s).map(t=>t.uid)})):[],isTurn,reward:b.status==='finished'&&b.winner===self&&b.mode==='boss'?3:0};
}
