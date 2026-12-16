import {randomUUID} from 'node:crypto';
import {skillText,pick,rand,ELEMENTS} from './generator.js';

export const BASIC={name:'通常攻撃',type:'damage',target:'enemy',power:100,cooldown:0,description:'敵1体にATKの100%ダメージ'};
const living=a=>a.filter(m=>m.hp>0);
const log=(b,t)=>{b.logs.push(t);while(b.logs.length>150)b.logs.shift();};
const all=b=>b.sides.flatMap(s=>s.mons);
const byId=(b,id)=>all(b).find(m=>m.uid===id);
const allies=(b,m)=>b.sides[m.side].mons;
const foes=(b,m)=>b.sides[1-m.side].mons;
const label=m=>m.name;
const traits=m=>Array.isArray(m.passives)?m.passives:m.passive&&m.passive.type!=='none'?[m.passive]:[];
const trait=(m,type)=>traits(m).filter(p=>p.type===type);
const val=(m,type)=>trait(m,type).reduce((a,p)=>a+p.power,0);
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
function makeCombatant(m,side,slot){
 return {...structuredClone(m),uid:side+'-'+slot,side,maxHp:m.hp,hp:m.hp,baseAtk:m.atk,baseSpd:m.spd,atkBuff:0,spdBuff:0,shield:0,poison:0,poisonTurns:0,stun:0,silence:0,silencedNow:false,reflect:0,reflectHits:0,reborn:false,phase:1,extraRound:0,actions:0,cooldowns:{},rank:m.rank||'通常',passives:traits(m)};
}
export function attackStat(b,m){
 const friends=living(allies(b,m)).filter(x=>x.uid!==m.uid);
 let extra=m.atkBuff;
 for(const p of traits(m)){
 if(p.type==='ally_element')extra+=p.power*friends.filter(x=>x.elements.includes(p.value)).length;
 if(p.type==='ally_species')extra+=p.power*friends.filter(x=>x.species===p.value).length;
 if(p.type==='same_name')extra+=p.power*friends.filter(x=>x.name===m.name).length;
 if(p.type==='low_hp'&&m.hp<=m.maxHp/2)extra+=p.power;
 if(p.type==='enemy_swarm')extra+=p.power*living(foes(b,m)).length;
 if(p.type==='last_stand'&&!friends.length)extra+=p.power;
 }
 return Math.max(1,m.baseAtk+extra);
}
export const speed=m=>Math.max(1,m.baseSpd+m.spdBuff);
const changeAtk=(m,n)=>m.atkBuff=cap(m.atkBuff+n,-1000000,1000000);
const changeSpd=(m,n)=>m.spdBuff=cap(m.spdBuff+n,-1000000,1000000);
function heal(b,m,n){
 if(m.hp<=0)return 0;const gain=Math.min(m.maxHp-m.hp,Math.max(0,Math.round(n)));m.hp+=gain;
 if(gain)log(b,label(m)+'：HP +'+gain);return gain;
}
function revive(b,m,n){
 if(m.hp>0)return false;
 m.hp=Math.max(1,Math.min(m.maxHp,Math.round(n)));m.shield=0;m.poison=0;m.poisonTurns=0;m.stun=0;m.silence=0;m.silencedNow=false;m.reflect=0;m.reflectHits=0;
 log(b,label(m)+'がHP '+m.hp+'で復活！');return true;
}
function death(b,m){
 // Rebirth is checked before death triggers: a true knockout triggers death abilities.
 const rebirth=val(m,'rebirth');
 if(rebirth&&!m.reborn){m.reborn=true;log(b,'【復活特性】'+label(m));revive(b,m,rebirth);return;}
 log(b,label(m)+'は戦闘不能！');
 for(const a of living(allies(b,m))){
 const h=val(a,'on_ally_death');if(h)heal(b,a,h);
 const r=val(a,'death_rage');if(r){changeAtk(a,r);log(b,label(a)+'：味方の死でATK +'+r);}
 }
 const doom=val(m,'doom_link'),enemies=living(foes(b,m));if(doom&&enemies.length){const t=pick(enemies);changeSpd(t,-doom);log(b,'【呪い】'+label(t)+'：SPD -'+doom);}
 const blast=val(m,'death_blast');if(blast){log(b,'【置き土産】'+label(m)+'が爆発！');for(const t of living(foes(b,m)))hit(b,t,blast,{guard:false,direct:false});}
}
function phase(b,m){
 if(m.boss&&m.phase===1&&m.hp>0&&m.hp<=m.maxHp/2){
 m.phase=2;const bonus=Math.max(30,Math.round(m.baseAtk*.8)),shield=Math.round(m.maxHp*.25);
 changeAtk(m,bonus);changeSpd(m,45);m.shield+=shield;
 log(b,'【警告・第二形態】'+label(m)+'が覚醒！ ATK +'+bonus+' / SPD +45 / バリア '+shield);
 }
}
function hit(b,m,n,{guard=true,attacker=null,direct=false,bypass=false}={}){
 if(m.hp<=0)return 0;
 let dmg=Math.max(0,Math.round(n));if(!dmg)return 0;
 if(direct&&!bypass&&val(m,'dodge')&&Math.random()*100<cap(val(m,'dodge'),0,65)){log(b,'【回避】'+label(m)+'が攻撃を回避！');return 0;}
 if(guard&&!bypass){
 const g=living(allies(b,m)).find(x=>x.uid!==m.uid&&val(x,'guard'));
 if(g){const share=Math.floor(dmg*cap(val(g,'guard'),0,75)/100);if(share){dmg-=share;log(b,label(g)+'がダメージを肩代わり');hit(b,g,share,{guard:false});}}
 }
 // Redirected damage can itself cause a death explosion; re-check current target.
 if(m.hp<=0)return 0;
 const blocked=bypass?0:Math.min(dmg,m.shield);m.shield-=blocked;dmg-=blocked;
 const loss=Math.min(m.hp,dmg);m.hp-=loss;
 log(b,label(m)+'：'+loss+'ダメージ'+(blocked?'（バリア '+blocked+'吸収）':''));
 let reflect=0;
 if(loss&&direct&&attacker&&attacker.uid!==m.uid){
 reflect+=val(m,'counter');
 if(m.reflectHits>0){reflect+=m.reflect;m.reflectHits--;if(!m.reflectHits)m.reflect=0;}
 }
 if(m.hp===0)death(b,m);else phase(b,m);
 if(reflect&&attacker.hp>0){const r=Math.round(loss*reflect/100);if(r){log(b,'【反射】'+label(m)+'から'+label(attacker)+'へ '+r);hit(b,attacker,r,{guard:false});}}
 if(loss&&direct&&attacker?.hp>0&&attacker.uid!==m.uid){const n=val(attacker,'lifesteal');if(n)heal(b,attacker,Math.floor(loss*n/100));}
 return loss;
}
function finishIfNeeded(b){
 const a=living(b.sides[0].mons).length,c=living(b.sides[1].mons).length;
 if(a&&c)return false;finish(b,a?0:c?1:null);return true;
}
export function finish(b,winner,reason=''){
 if(b.status!=='active')return;
 b.status='finished';b.winner=winner;b.actor=null;b.deadline=0;b.version++;b.lastUpdate=Date.now();
 if(reason)log(b,reason);log(b,winner===null?'引き分け！':b.sides[winner].name+'の勝利！');
}
// Global phenomena begin from round 2, and change every two rounds.
export const PHENOMENA={
 normal:{name:'平穏な世界',description:'通常のルールで戦闘。第2ラウンドから世界が変異する。'},
 reverse:{name:'逆転世界',description:'SPDが低いモンスターから行動する（2ラウンド）。'},
 shuffle:{name:'時間崩壊',description:'行動順が完全ランダムになる（2ラウンド）。'},
 double:{name:'赤い月',description:'直接攻撃のATK由来ダメージが2倍（2ラウンド）。'},
 random_damage:{name:'狂乱の電子嵐',description:'直接攻撃のATK由来ダメージが25〜300%に変動（2ラウンド）。'},
 meteor:{name:'隕石の宴',description:'発生時、全生存者に最大HPの25%ダメージ（バリア無視）。'},
 rebirth:{name:'死者の祭典',description:'発生時、両陣営の戦闘不能者をランダムに1体ずつHP30%で復活。'},
 swap:{name:'命のバグ',description:'発生時、敵味方のランダム1体ずつの現在HPを交換。'},
 cleanse:{name:'重力崩壊',description:'発生時、全員のバリア・反射が消失。'},
 refresh:{name:'壊れた時計',description:'発生時、全員のクールダウンを解除。'},
 grow:{name:'絶対暴走',description:'発生時、生存者全員のATK +50、SPD +20。'},
 mutate:{name:'属性シャッフル',description:'発生時、全生存者の属性と弱点をランダムに1つずつ変更。'},
 banquet:{name:'謎の食事会',description:'発生時、生存者全員が最大HPの40%回復。'},
};
const chaosKeys=Object.keys(PHENOMENA).filter(k=>k!=='normal');
function exchangeHP(b,m,t){const old=m.hp;m.hp=Math.max(1,Math.min(m.maxHp,t.hp));t.hp=Math.max(1,Math.min(t.maxHp,old));log(b,label(m)+'と'+label(t)+'のHPを交換！');phase(b,m);phase(b,t);}
export function applyPhenomenon(b,key){
 if(!PHENOMENA[key])throw Error('未定義の異変');
 b.phenomenon=key;b.phenomenonRound=b.round;b.eventSerial=(b.eventSerial||0)+1;
 log(b,'【世界異変】'+PHENOMENA[key].name+'：'+PHENOMENA[key].description);
 switch(key){
 case 'meteor':for(const m of living(all(b)))hit(b,m,Math.max(1,Math.round(m.maxHp*.25)),{guard:false,bypass:true});break;
 case 'rebirth':for(const s of b.sides){const dead=s.mons.filter(m=>m.hp===0);if(dead.length){const m=pick(dead);revive(b,m,Math.round(m.maxHp*.3));}}break;
 case 'swap':{const [a,c]=b.sides.map(s=>living(s.mons));if(a.length&&c.length)exchangeHP(b,pick(a),pick(c));break;}
 case 'cleanse':for(const m of all(b)){m.shield=0;m.reflect=0;m.reflectHits=0;}break;
 case 'refresh':for(const m of all(b))m.cooldowns={};break;
 case 'grow':for(const m of living(all(b))){changeAtk(m,50);changeSpd(m,20);}break;
 case 'mutate':for(const m of living(all(b))){m.elements=[pick(ELEMENTS)];m.weaknesses=[pick(ELEMENTS)];}break;
 case 'banquet':for(const m of living(all(b)))heal(b,m,Math.round(m.maxHp*.4));break;
 }
}
function newRound(b){
 b.round++;if(b.round>100){finish(b,null,'100ラウンドに到達したため引き分け');return;}
 log(b,'— ROUND '+b.round+' —');
 if(b.round>=2&&b.round%2===0)applyPhenomenon(b,pick(chaosKeys.filter(k=>k!==b.phenomenon)));
 if(finishIfNeeded(b))return;
 const order=living(all(b)).map(m=>({id:m.uid,speed:speed(m),tie:Math.random()}));
 b.order=order.sort((a,c)=>b.phenomenon==='shuffle'?a.tie-c.tie:b.phenomenon==='reverse'?a.speed-c.speed||a.tie-c.tie:c.speed-a.speed||a.tie-c.tie).map(o=>o.id);
 b.index=0;
}
export function createBattle({mode,players,teams,names}){
 const b={id:randomUUID(),mode,players,sides:teams.map((team,i)=>({name:names[i],mons:team.map((m,j)=>makeCombatant(m,i,j))})),round:0,order:[],index:0,actor:null,deadline:0,status:'active',winner:null,logs:[],created:Date.now(),lastUpdate:Date.now(),version:0,rewarded:false,phenomenon:'normal',phenomenonRound:1,eventSerial:0};
 log(b,mode==='boss'?'ボス戦開始！':'対戦開始！');
 for(const m of all(b)){const p=val(m,'lucky_start');if(p){const a=pick(living(allies(b,m)));a.shield+=p;log(b,label(m)+'の開幕加護：'+label(a)+'にバリア '+p);}}
 nextTurn(b);return b;
}
export function nextTurn(b){
 if(b.status!=='active'||finishIfNeeded(b))return;
 for(let tries=0;tries<1000;tries++){
 if(b.index>=b.order.length)newRound(b);
 if(b.status!=='active')return;
 const m=byId(b,b.order[b.index++]);if(!m||m.hp<=0)continue;
 if(m.poisonTurns>0){m.poisonTurns--;log(b,label(m)+'に毒が作用');hit(b,m,m.poison,{guard:false});if(!m.poisonTurns)m.poison=0;}
 if(finishIfNeeded(b))return;if(m.hp<=0)continue;
 const h=val(m,'heal_turn');if(h)heal(b,m,h);
 const r=val(m,'rage');if(r){changeAtk(m,r);log(b,'【成長】'+label(m)+'：ATK +'+r);}
 const chaos=val(m,'random_turn');if(chaos){const v=rand(0,2);log(b,'【暴走特性】'+label(m));if(v===0)heal(b,m,chaos);else if(v===1)hit(b,m,chaos,{guard:false});else{changeAtk(m,chaos);log(b,label(m)+'：ATK +'+chaos);}}
 if(finishIfNeeded(b))return;if(m.hp<=0)continue;
 m.actions++;m.silencedNow=m.silence>0;if(m.silence>0)m.silence--;
 if(m.stun>0){m.stun--;log(b,label(m)+'は行動不能');continue;}
 b.actor=m.uid;b.deadline=Date.now()+35000;b.lastUpdate=Date.now();b.version++;return;
 }
 finish(b,null,'行動上限に到達');
}
export function availableSkills(m,b){
 return [BASIC,...m.skills].map((s,i)=>({...s,index:i,remaining:Math.max(0,(m.cooldowns[i]||0)-m.actions),blocked:i>0&&(m.silencedNow||s.type==='extra_turn'&&m.extraRound===b?.round)}));
}
export function targetsFor(b,m,s){
 if(s.blocked)return [];
 if(s.target==='self')return m.hp>0?[m]:[];
 const arr=s.target==='enemy'||s.target==='enemies'?foes(b,m):allies(b,m);
 return arr.filter(x=>(s.type==='revive'?x.hp<=0:x.hp>0)&&(!['copy','hp_swap','stat_swap'].includes(s.type)||x.uid!==m.uid));
}
function atkDamage(b,m,t,p){
 const weak=m.elements.some(e=>t.weaknesses.includes(e));if(weak)log(b,label(t)+'の弱点を突いた！');
 const mod=b.phenomenon==='double'?2:b.phenomenon==='random_damage'?rand(25,300)/100:1;
 return hit(b,t,Math.max(1,Math.round(attackStat(b,m)*p/100*(weak?1.5:1)*mod)),{attacker:m,direct:true});
}
export function act(b,side,index,target){
 if(b.status!=='active')throw Error('対戦は終了しています');
 const m=byId(b,b.actor);if(!m||m.side!==side)throw Error('現在はあなたの行動ではありません');
 if(!Number.isInteger(index))throw Error('技を選択してください');
 const s=availableSkills(m,b)[index];if(!s||s.remaining>0||s.blocked)throw Error('この技は使用できません');
 const eligible=targetsFor(b,m,s);if(!eligible.length)throw Error('対象がいません');
 const group=['enemies','allies','self'].includes(s.target);
 const list=group?eligible:eligible.filter(x=>x.uid===target);if(!list.length)throw Error('対象を選択してください');
 log(b,label(m)+'の「'+s.name+'」！');m.cooldowns[index]=m.actions+s.cooldown+1;
 for(const t of list){
 switch(s.type){
 case 'damage':case 'drain':{const actual=atkDamage(b,m,t,s.power);if(s.type==='drain')heal(b,m,Math.floor(actual/2));break;}
 case 'heal':heal(b,t,s.power);break;
 case 'shield':t.shield+=s.power;log(b,label(t)+'：バリア +'+s.power);break;
 case 'buff_atk':changeAtk(t,s.power);log(b,label(t)+'：ATK +'+s.power);break;
 case 'buff_spd':changeSpd(t,s.power);log(b,label(t)+'：SPD +'+s.power+'（次ラウンド反映）');break;
 case 'poison':t.poison=Math.max(t.poison,s.power);t.poisonTurns=3;log(b,label(t)+'は毒状態');break;
 case 'stun':t.stun=1;log(b,label(t)+'は行動不能状態');break;
 case 'revive':revive(b,t,s.power);break;
 case 'chaos_hit':for(let i=0;i<3;i++){const pool=living(all(b));if(pool.length)atkDamage(b,m,pick(pool),rand(1,s.power));}break;
 case 'execute':if(Math.random()*100<s.power){log(b,'【存在抹消】即死成功！');hit(b,t,t.hp,{guard:false,bypass:true});}else log(b,'即死は失敗した！');break;
 case 'hp_swap':exchangeHP(b,m,t);break;
 case 'stat_swap':{[m.baseAtk,t.baseAtk]=[t.baseAtk,m.baseAtk];[m.baseSpd,t.baseSpd]=[t.baseSpd,m.baseSpd];log(b,'【基礎ATK・SPD交換】'+label(m)+' ⇄ '+label(t));break;}
 case 'steal':{const n=Math.min(s.power,Math.max(0,attackStat(b,t)-1));changeAtk(t,-n);changeAtk(m,n);log(b,label(m)+'がATK '+n+'を強奪！');break;}
 case 'blast':hit(b,t,Math.round(m.maxHp*s.power/100),{attacker:m,direct:true});break;
 case 'reflect':t.reflect=s.power;t.reflectHits=2;log(b,label(t)+'に反射 '+s.power+'%（2回）');break;
 case 'copy':m.skills=structuredClone(t.skills);m.cooldowns=Object.fromEntries(m.skills.map((_,i)=>[i+1,m.actions+1]));log(b,label(m)+'が'+label(t)+'の技をコピー！');break;
 case 'reset_cd':t.cooldowns={};if(t.uid===m.uid)t.cooldowns[index]=m.actions+s.cooldown+1;log(b,label(t)+'のクールダウン解除！');break;
 case 'extra_turn':m.extraRound=b.round;b.order.splice(b.index,0,m.uid);log(b,label(m)+'が追加行動を獲得！');break;
 case 'mutate':{const a=rand(-s.power,s.power),v=rand(-s.power,s.power);changeAtk(m,a);changeSpd(m,v);log(b,'突然変異：ATK '+(a>=0?'+':'')+a+' / SPD '+(v>=0?'+':'')+v);break;}
 case 'multi_hit':for(let i=0;i<3&&m.hp>0&&t.hp>0;i++)atkDamage(b,m,t,s.power);break;
 case 'gravity':hit(b,t,Math.round(t.hp*s.power/100),{guard:false,bypass:true});break;
 case 'silence':t.silence=Math.max(t.silence,s.power);log(b,label(t)+'の技を'+s.power+'行動封印');break;
 case 'dispel':t.shield=0;t.reflect=0;t.reflectHits=0;t.atkBuff=0;t.spdBuff=0;t.poison=0;t.poisonTurns=0;t.stun=0;t.silence=0;t.silencedNow=false;log(b,label(t)+'の状態変化が解除！');break;
 case 'roulette':{const pool=living(all(b));if(!pool.length)break;const a=pick(pool),r=rand(0,3);log(b,'ルーレット対象：'+label(a));if(r===0)hit(b,a,s.power,{guard:false});else if(r===1)heal(b,a,s.power);else if(r===2){changeAtk(a,s.power);log(b,label(a)+'のATK +'+s.power);}else{a.poison=s.power;a.poisonTurns=3;log(b,label(a)+'が毒状態');}break;}
 }
 }
 if(s.type==='blast'&&m.hp>0){log(b,label(m)+'が自爆！');hit(b,m,m.hp,{guard:false,bypass:true});}
 b.version++;b.lastUpdate=Date.now();nextTurn(b);
}
export function autoAct(b,side){
 const m=byId(b,b.actor);if(!m||m.side!==side||b.status!=='active')return;
 const options=availableSkills(m,b).filter(s=>!s.remaining&&!s.blocked&&targetsFor(b,m,s).length);
 const score=s=>{
 const ts=targetsFor(b,m,s),n=['enemies','allies'].includes(s.target)?ts.length:1;
 switch(s.type){
 case 'revive':return 300*n;case 'heal':return Math.max(...ts.map(t=>Math.min(t.maxHp-t.hp,s.power)))*n;
 case 'damage':case 'drain':return attackStat(b,m)*s.power/100*n;
 case 'multi_hit':return attackStat(b,m)*s.power*2.4/100;case 'execute':return Math.max(...ts.map(t=>t.hp))*s.power/100;
 case 'buff_atk':return s.power*n*1.4;case 'shield':return s.power*n*.6;case 'poison':return s.power*2*n;
 case 'blast':return living(allies(b,m)).length>1?m.maxHp*s.power/100*n-m.hp:0;
 case 'gravity':return Math.max(...ts.map(t=>t.hp))*s.power/100*n;case 'extra_turn':return 140;
 case 'hp_swap':return Math.max(...ts.map(t=>t.side===m.side?0:t.hp-m.hp))*2;case 'steal':return s.power*2;
 case 'chaos_hit':case 'roulette':return 40+Math.random()*130;case 'reflect':return m.reflectHits?0:s.power*.8;
 case 'silence':return 70*n;default:return 15+Math.random()*45;
 }};
 const s=options.map(skill=>({skill,score:score(skill)})).sort((a,c)=>c.score-a.score)[0]?.skill;if(!s){nextTurn(b);return;}
 const ts=targetsFor(b,m,s);
 const t=['heal','hp_swap'].includes(s.type)?ts.sort((a,c)=>s.type==='heal'?(c.maxHp-c.hp)-(a.maxHp-a.hp):c.hp-a.hp)[0]:['execute','gravity','steal'].includes(s.type)?ts.sort((a,c)=>c.hp-a.hp)[0]:ts.sort((a,c)=>a.hp-c.hp)[0];
 act(b,side,s.index,t?.uid);
}
export function battleView(b,playerId){
 const self=b.players.indexOf(playerId);if(self===-1)throw Error('対戦に参加していません');
 const actor=byId(b,b.actor),isTurn=b.status==='active'&&actor?.side===self;
 return {id:b.id,mode:b.mode,self,round:b.round,status:b.status,winner:b.winner,actor:b.actor,deadline:b.deadline,order:b.order,index:b.index,version:b.version,logs:b.logs,phenomenon:{key:b.phenomenon,...PHENOMENA[b.phenomenon],since:b.phenomenonRound,serial:b.eventSerial},sides:b.sides.map(s=>({name:s.name,mons:s.mons.map(m=>({...m,atk:attackStat(b,m),spd:speed(m)}))})),skills:isTurn?availableSkills(actor,b).map(s=>({...s,description:skillText(s),targets:targetsFor(b,actor,s).map(t=>t.uid)})):[],isTurn,reward:b.status==='finished'&&b.winner===self&&b.mode==='boss'?3:0};
}
