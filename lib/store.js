import fs from 'node:fs';
import path from 'node:path';
import {randomBytes,randomUUID,createHash, createHmac, timingSafeEqual} from 'node:crypto';

export class Store{
  constructor(dir=process.env.DATA_DIR||'data'){
    this.dir=path.resolve(dir);fs.mkdirSync(this.dir,{recursive:true});this.file=path.join(this.dir,'arena.json');
    this.data=fs.existsSync(this.file)?JSON.parse(fs.readFileSync(this.file,'utf8')):{users:{},aiUsage:{date:'',count:0}};
    this.data.users??={};this.data.aiUsage??={date:'',count:0};
  }
  save(){const tmp=this.file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(this.data),{mode:0o600});fs.renameSync(tmp,this.file);}
  byToken(token){if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))return null;const key=createHash('sha256').update(token).digest('hex');return this.data.users[key]||null;}
  create(name){const token=randomBytes(32).toString('hex');const key=createHash('sha256').update(token).digest('hex');const user={id:randomUUID(),name:name||'召喚士',tickets:10,box:[],party:[],pending:[],initial:true,stats:{bossWins:0,pvpWins:0,cpuWins:0,draws:0,summons:0},created:Date.now()};this.data.users[key]=user;this.save();return {token,user};}
  backup(token){
    const secret=process.env.SAVE_SECRET||'';
    const user=this.byToken(token);if(secret.length<32||!user)return null;
    const key=createHash('sha256').update(token).digest('hex');
    const payload=Buffer.from(JSON.stringify({v:1,key,user}),'utf8').toString('base64url');
    const mac=createHmac('sha256',secret).update(payload).digest('hex');
    return payload+'.'+mac;
  }
  restore(token,backup){
    const secret=process.env.SAVE_SECRET||'';
    if(secret.length<32||typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token)||typeof backup!=='string'||backup.length>600000)return null;
    if(this.byToken(token))return this.byToken(token);
    const [payload,mac,extra]=backup.split('.');if(extra||!payload||!/^[0-9a-f]{64}$/.test(mac||''))return null;
    const actual=createHmac('sha256',secret).update(payload).digest();
    if(!timingSafeEqual(actual,Buffer.from(mac,'hex')))return null;
    let data;try{data=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));}catch{return null;}
    const key=createHash('sha256').update(token).digest('hex');
    if(data.v!==1||data.key!==key||!data.user?.id||Object.values(this.data.users).some(u=>u.id===data.user.id))return null;
    this.data.users[key]=data.user;this.save();return data.user;
  }
  canUseAI(){
    if(!process.env.OPENAI_API_KEY)return false;
    const date=new Date().toISOString().slice(0,10);if(this.data.aiUsage.date!==date)this.data.aiUsage={date,count:0};
    const lim=Number(process.env.AI_DAILY_LIMIT??100);if(!Number.isFinite(lim)||this.data.aiUsage.count>=lim)return false;
    this.data.aiUsage.count++;this.save();return true;
  }
}
export function publicUser(u){return {id:u.id,name:u.name,tickets:u.tickets,box:u.box,party:u.party,pending:u.pending,initial:u.initial,stats:u.stats};}
