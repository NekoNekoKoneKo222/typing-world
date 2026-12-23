import {createHash,randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import type {UserProfile,TypingStatsSummary,PlayerWorldProgress} from '../../shared/types/index.js';
export type PlayerSave={profile:UserProfile;stats:TypingStatsSummary;progress:PlayerWorldProgress|null};
type Entry={id:string;userId:string;createdAt:string;fingerprint:string;data:PlayerSave};
export function canonical(v:any):string{
 if(v===null||typeof v!=='object')return JSON.stringify(v)??'null';
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 return '{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
}
function fingerprint(data:PlayerSave){return createHash('sha256').update(canonical(data)).digest('hex');}
export function playerSaves(world:any):Map<string,PlayerSave>{
 const progress=new Map<string,PlayerWorldProgress>(world?.progress??[]);
 return new Map((world?.users??[]).map(([id,u]:any)=>[id,{profile:u.profile,stats:u.stats,progress:progress.get(id)??null}]));
}
function summary(e:Entry){return {id:e.id,createdAt:e.createdAt,level:e.data.profile.level,gear:e.data.progress?.loot?.items.length??0,name:e.data.profile.displayName};}
export class SaveHistory{
 private local:Entry[]=[];
 constructor(private pool:any,private file:string){}
 async init(){
  if(this.pool){await this.pool.query('CREATE TABLE IF NOT EXISTS typing_world_player_backups (id text PRIMARY KEY, user_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), fingerprint text NOT NULL, data jsonb NOT NULL, UNIQUE(user_id,fingerprint))');await this.pool.query('CREATE INDEX IF NOT EXISTS typing_world_player_backup_idx ON typing_world_player_backups(user_id,created_at DESC)');}
  else{try{this.local=JSON.parse(await fs.readFile(this.file,'utf8'));}catch(e:any){if(e.code!=='ENOENT')throw e;}}
 }
 async archive(world:any,previous:any,db?:any){
  const before=playerSaves(previous);const changed:Entry[]=[];
  for(const [userId,data] of playerSaves(world)){const hash=fingerprint(data);const old=before.get(userId);if(old&&fingerprint(old)===hash)continue;changed.push({id:randomUUID(),userId,createdAt:new Date().toISOString(),fingerprint:hash,data});}
  if(!changed.length)return;
  if(db){for(const e of changed){
    await db.query('INSERT INTO typing_world_player_backups(id,user_id,created_at,fingerprint,data) VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id,fingerprint) DO NOTHING',[e.id,e.userId,e.createdAt,e.fingerprint,JSON.stringify(e.data)]);
    await db.query(`DELETE FROM typing_world_player_backups WHERE user_id=$1 AND id NOT IN (SELECT id FROM typing_world_player_backups WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 50) AND id NOT IN (SELECT DISTINCT ON (created_at::date) id FROM typing_world_player_backups WHERE user_id=$1 AND created_at>now()-interval '14 days' ORDER BY created_at::date,created_at DESC,id DESC)`,[e.userId]);
  }}else{
   const next=structuredClone(this.local);
   for(const e of changed)if(!next.some(x=>x.userId===e.userId&&x.fingerprint===e.fingerprint))next.push(e);
   const cutoff=Date.now()-14*86400000;
   for(const uid of new Set(changed.map(e=>e.userId))){
    const rows=next.filter(e=>e.userId===uid).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));const keep=new Set(rows.slice(0,50).map(e=>e.id));const dates=new Set<string>();
    for(const e of rows){const day=e.createdAt.slice(0,10);if(Date.parse(e.createdAt)>cutoff&&!dates.has(day)){dates.add(day);keep.add(e.id);}}
    for(let i=next.length-1;i>=0;i--)if(next[i].userId===uid&&!keep.has(next[i].id))next.splice(i,1);
   }
   await fs.writeFile(this.file+'.tmp',JSON.stringify(next),{mode:0o600});await fs.rename(this.file+'.tmp',this.file);this.local=next;
  }
 }
 async list(uid:string){
  if(this.pool){const r=await this.pool.query('SELECT id,user_id AS "userId",created_at AS "createdAt",fingerprint,data FROM typing_world_player_backups WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 65',[uid]);return r.rows.map(summary);}
  return this.local.filter(e=>e.userId===uid).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(summary);
 }
 async get(uid:string,id:string):Promise<PlayerSave>{
  if(this.pool){const r=await this.pool.query('SELECT data FROM typing_world_player_backups WHERE user_id=$1 AND id=$2',[uid,id]);if(r.rows[0])return r.rows[0].data;}
  else{const e=this.local.find(e=>e.userId===uid&&e.id===id);if(e)return structuredClone(e.data);}
  throw Error('該当するバックアップがありません。');
 }
}
