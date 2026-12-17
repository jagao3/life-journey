import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {ITEMS,REWARD_SLOTS,newDungeon} from '../lib/dungeon.js';
import {procedural} from '../lib/generator.js';

test('ダンジョン・アイテム・実際の報酬ルーレット画面のテンプレートと状態遷移',()=>{
 const nodes={},timers=[];
 const doc={querySelector:s=>nodes[s]??={innerHTML:'',textContent:'',className:'',addEventListener(){},scrollHeight:0},addEventListener(){}};
 const ctx=vm.createContext({document:doc,localStorage:{getItem:()=>null,setItem(){}},setInterval(){},setTimeout(fn){timers.push(fn)},clearTimeout(){},console,window:{scrollTo(){}},Date,Math});
 vm.runInContext(fs.readFileSync('public/app.js','utf8'),ctx);
 const m=procedural(),d=newDungeon();d.phase=5;d.cleared=4;d.lastReward={id:'r1',phase:4,key:'jackpot',kind:'tickets',amount:455};
 ctx.fixture={user:{id:'test',name:'テスト',tickets:455,box:[m],boxCount:1,party:[m.id],pending:[],initial:false,stats:{bossWins:0},dungeon:d,dungeonStats:{bestPhase:4,totalClears:4},inventory:{skill_reroll:2,skill_swap:1}},itemCatalog:ITEMS,rewardSlots:REWARD_SLOTS,backupEnabled:true};
 vm.runInContext('state=fixture;page="dungeon";render()',ctx);
 assert.match(nodes['#app'].innerHTML,/PHASE 5/);assert.match(nodes['#app'].innerHTML,/階層主が出現/);assert.match(nodes['#app'].innerHTML,/455枚のチケット/);assert.match(nodes['#app'].innerHTML,/100〜500枚/);
 vm.runInContext('page="items";render()',ctx);assert.equal((nodes['#app'].innerHTML.match(/inventory-card/g)||[]).length,6);assert.match(nodes['#app'].innerHTML,/技交換装置/);
 vm.runInContext('itemSelection={item:"skill_swap",first:null};page="box";render();showItemTarget(state.user.box[0])',ctx);
 assert.match(nodes['#app'].innerHTML,/対象にする/);assert.match(nodes['#modal-root'].innerHTML,/交換先を選ぶ/);
 vm.runInContext('showDungeonReward(state.user.dungeon.lastReward)',ctx);
 assert.match(nodes['#modal-root'].innerHTML,/roulette-wheel spinning/);assert.match(nodes['#modal-root'].innerHTML,/報酬ルーレット回転中/);
 timers.at(-1)();assert.match(nodes['#modal-root'].innerHTML,/JACKPOT!/);assert.match(nodes['#modal-root'].innerHTML,/455枚のチケット/);assert.match(nodes['#modal-root'].innerHTML,/次のフェーズへ/);
 const prior=nodes['#modal-root'].innerHTML;vm.runInContext('showDungeonReward(state.user.dungeon.lastReward)',ctx);assert.equal(nodes['#modal-root'].innerHTML,prior);
});
