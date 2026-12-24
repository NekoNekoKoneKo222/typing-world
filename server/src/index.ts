import { gzip, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {SaveHistory,canonical} from './saveHistory.js';
import { GameService } from './gameService.js';
import { verifySessionToken } from './auth/cryptoAuth.js';
const game=new GameService();
const allowed=new Set('snapshot login logout registerWithClass changeDisplayName requestGlobalReload submitTrainingSession submitGameCenterSession claimQuest completeAdventureEncounter startAdventure adventureInfo adventureAction adventureRoom abandonAdventure getActiveAdventure claimAdventureLoot gearAction buildAction completeLifeActivity upgradeTownBuilding buyOrEquipCosmetic giftCosmetic favoritePet bulkGift createCosmetic markGiftsRead setSchoolMode createTypingEvent submitPartyOrEventSession createClass assignStudent findAccounts listPlayerBackups restorePlayerBackup toggleClassActive reissueStudentPassword toggleUserActive updateUserRole updateQuestion addQuestion deleteQuestion postAnnouncement deleteAnnouncement setMaintenance setActiveSeasonalEvent createOnlineRoom joinOnlineRoomByCode addBotToRoom removeBotFromRoom setRoomBotFill setCardDeck setPartyLoadout getPartyRanking submitArcadeWord useArcadeSkill claimArcadeResult addFriendByCode roomInfo leaveRoom startRoom finishRoom updateRoomProgress'.split(' '));
// During maintenance, only login/logout, reads and role-checked administration remain.
const maintenanceAllowed=new Set('snapshot login logout registerWithClass requestGlobalReload leaveRoom createClass assignStudent findAccounts listPlayerBackups restorePlayerBackup toggleClassActive reissueStudentPassword toggleUserActive updateUserRole updateQuestion addQuestion deleteQuestion postAnnouncement deleteAnnouncement setMaintenance setActiveSeasonalEvent setSchoolMode createTypingEvent giftCosmetic bulkGift createCosmetic'.split(' '));
const volatile=new Set(['snapshot','login','listPlayerBackups','findAccounts','startAdventure','adventureInfo','adventureAction','adventureRoom','abandonAdventure','getActiveAdventure','roomInfo','createOnlineRoom','joinOnlineRoomByCode','addBotToRoom','removeBotFromRoom','setRoomBotFill','setCardDeck','setPartyLoadout','getPartyRanking','submitArcadeWord','useArcadeSkill','leaveRoom','startRoom','finishRoom','updateRoomProgress']);
const root=process.cwd();
const production=process.env.NODE_ENV==='production';
const cookieName = production ? '__Host-tw_session' : 'tw_session';
function sessionCookie(token: string, maxAge: number) { return `${cookieName}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${production ? '; Secure' : ''}`; }
function cookieToken(req: http.IncomingMessage) { return (req.headers.cookie || '').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1) || ''; }
if(!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length<32) throw new Error('AUTH_SECRET must be at least 32 characters');
const dbUrl=process.env.DATABASE_URL;
if(production&&!dbUrl)throw new Error('DATABASE_URL is required in production');
const file=path.resolve(process.env.LOCAL_DATA_FILE||'.local-data/world.json');
let pool:any;let persisted:any=null;
if(dbUrl){const pkg='pg'; const pg=await import(pkg);pool=new pg.default.Pool({connectionString:dbUrl});await pool.query('CREATE TABLE IF NOT EXISTS typing_world_state (id integer PRIMARY KEY, data jsonb NOT NULL)');const r=await pool.query('SELECT data FROM typing_world_state WHERE id=1');if(r.rows[0]){persisted=r.rows[0].data;game.restore(structuredClone(persisted));}}
else{try{persisted=JSON.parse(await fs.readFile(file,'utf8'));game.restore(structuredClone(persisted));}catch(e:any){if(e.code!=='ENOENT')throw e;}}
class StateConflict extends Error{constructor(public latest:any){super('データが別サーバーで更新されました。再試行してください。');}}
await fs.mkdir(path.dirname(file),{recursive:true});
const history=new SaveHistory(pool,file+'.backups.json');await history.init();
async function save(seed=false){
 const world=JSON.parse(JSON.stringify(game.dump()));
 if(pool){const db=await pool.connect();try{
  await db.query('BEGIN');
  const r=await db.query('SELECT data FROM typing_world_state WHERE id=1 FOR UPDATE');
  const latest=r.rows[0]?.data??null;
  if(canonical(latest)!==canonical(persisted)){if(seed&&latest){persisted=latest;game.restore(structuredClone(latest));await history.archive(latest,null,db);await db.query('COMMIT');return;}throw new StateConflict(latest);}
  // Preserve existing saves even on the first deployment. Changed snapshots are archived atomically.
  await history.archive(world,seed?null:persisted,db);
  if(!seed||!latest)await db.query('INSERT INTO typing_world_state(id,data) VALUES(1,$1::jsonb) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data',[JSON.stringify(world)]);
  await db.query('COMMIT');if(!seed||!latest)persisted=world;
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}}
 else{await history.archive(world,seed?null:persisted);await fs.writeFile(file+'.tmp',JSON.stringify(world),{mode:0o600});await fs.rename(file+'.tmp',file);persisted=world;}
}
game.bootstrapOwner(process.env.OWNER_PASSWORD||'');await save(true);
let queue=Promise.resolve();
const limits=new Map<string,{n:number;until:number}>();
function rate(key:string,max:number,ms:number){const now=Date.now();let x=limits.get(key);if(!x||x.until<now){x={n:0,until:now+ms};limits.set(key,x);}return ++x.n<=max;}
setInterval(()=>{for(const [k,v] of limits)if(v.until<Date.now())limits.delete(k);},60000).unref();
function json(res:http.ServerResponse,status:number,value:unknown){const body=JSON.stringify(value);const headers:Record<string,string>={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Accept-Encoding'};if(body.length>1024&&String(res.req.headers['accept-encoding']||'').split(',').some(v=>/^\s*gzip(?:\s*;\s*q=(?!0(?:\.0*)?(?:\s|$))[^,]+)?\s*$/i.test(v))){gzip(body,{level:3},(err,compressed)=>{if(!err)headers['Content-Encoding']='gzip';res.writeHead(status,headers);res.end(err?body:compressed);});return;}res.writeHead(status,headers);res.end(body);}
function validate(v:any,depth=0){if(depth>8)throw Error('入力が不正です。');if(typeof v==='number'&&(!Number.isFinite(v)||v<0||v>3600000))throw Error('数値が不正です。');if(typeof v==='string'&&v.length>512)throw Error('文字が長すぎます。');if(v&&typeof v==='object'){for(const [k,x] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))throw Error('入力が不正です。');validate(x,depth+1);}}}
const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wav':'audio/wav','.ttf':'font/ttf','.png':'image/png','.svg':'image/svg+xml'};
const staticCache=new Map<string,{bytes:Buffer;etag:string;zip?:Buffer}>();
let cacheBytes=0;
const server=http.createServer(async(req,res)=>{try{
res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
const url=new URL(req.url||'/','http://localhost');
if(url.pathname==='/api/maintenance'&&req.method==='GET'){await queue;json(res,200,game.getServerControlState());return;}
if(url.pathname==='/api/health'){try{if(pool)await pool.query('SELECT 1');json(res,200,{status:'ok',storage:pool?'postgresql':'local-file'});}catch{json(res,503,{status:'unavailable'});}return;}
if(url.pathname==='/api/game'&&req.method==='POST'){
 if(req.headers['sec-fetch-site']==='cross-site'||!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json')){json(res,403,{error:'不正なリクエストです。'});return;}
 let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>65536){json(res,413,{error:'入力が大きすぎます。'});return;}}
 let body:any;try{body=JSON.parse(raw);validate(body);}catch{json(res,400,{error:'入力が不正です。'});return;}
 const {method,args}=body||{};if(!allowed.has(method)||!Array.isArray(args)){json(res,400,{error:'操作が不正です。'});return;}
 const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',').pop()?.trim()||'';
 const auth=method==='login'||method==='registerWithClass';if(auth&&!rate('auth:'+ip,25,60000)){json(res,429,{error:'しばらくしてから再試行してください。'});return;}
 const task=queue.then(async()=>{
  const previous=volatile.has(method)||method==='logout'?null:JSON.stringify(game.dump());try{
   if(method==='logout'){res.setHeader('Set-Cookie',sessionCookie('',0));json(res,200,{result:null});return;}
   const token=String(req.headers.authorization||'').replace(/^Bearer /,'')||cookieToken(req);const identity=verifySessionToken(token);game.selectUser(auth?null:identity?.userId||null);
   if(!auth&&!game.getActiveUser()?.isActive){res.setHeader('Set-Cookie',sessionCookie('',0));json(res,401,{error:'ログインが必要です。'});return;}
   if(game.getMaintenanceState().enabled&&!maintenanceAllowed.has(method)){json(res,503,{error:'現在メンテナンス中です。プレイは停止されています。',code:'MAINTENANCE'});return;}
   if(!auth&&game.isSchoolMode()&&game.getActiveUser()?.role==='PLAYER'&&['submitGameCenterSession','completeAdventureEncounter','startAdventure','adventureInfo','adventureAction','adventureRoom','getActiveAdventure','claimAdventureLoot','gearAction','buildAction','completeLifeActivity','upgradeTownBuilding','submitPartyOrEventSession','createOnlineRoom','joinOnlineRoomByCode','startRoom','finishRoom','updateRoomProgress','submitArcadeWord','useArcadeSkill','claimArcadeResult','setPartyLoadout','setCardDeck'].includes(method))throw Error('授業モード中は学習機能をご利用ください。');
   if(!auth&&!volatile.has(method)&&!rate('write:'+identity?.userId,50,60000)){json(res,429,{error:'操作が多すぎます。'});return;}
   if(method==='submitTrainingSession'||method==='submitGameCenterSession'){const s=args[0];if(!s||!Number.isFinite(s.durationMs)||s.durationMs<1000||s.durationMs>86400000||![s.correctKeystrokes,s.missKeystrokes,s.totalKeystrokes,s.completedWords,s.maxCombo].every(n=>Number.isSafeInteger(n)&&n>=0)||s.totalKeystrokes!==s.correctKeystrokes+s.missKeystrokes||s.completedWords>s.correctKeystrokes||s.correctKeystrokes/s.durationMs>0.02||s.totalKeystrokes/s.durationMs>0.04||s.maxCombo>s.correctKeystrokes||!Number.isFinite(s.rewardMultiplier??1)||(s.rewardMultiplier??1)<0||(s.rewardMultiplier??1)>3)throw Error('スコアが不正です。');}
   if(method==='submitPartyOrEventSession'&&(!args[0]||![args[0].cpm,args[0].accuracy,args[0].score].every(n=>Number.isFinite(n)&&n>=0)||args[0].cpm>1200||args[0].accuracy>100||args[0].score>50000||typeof args[0].won!=='boolean'))throw Error('スコアが不正です。');
   if(method==='completeLifeActivity'&&(args[1]>200||args[2]>1200))throw Error('スコアが不正です。');
   if(method==='completeAdventureEncounter')throw Error('冒険の新バージョンへ更新してください。');
   if(['startAdventure','adventureAction','adventureRoom'].includes(method)&&!rate('adventure:'+identity?.userId,180,60000)){json(res,429,{error:'操作が多すぎます。'});return;}
   const result=method==='snapshot'?null:method==='listPlayerBackups'?await history.list(game.backupTarget(args[0])):method==='restorePlayerBackup'?await (async()=>{const uid=game.backupTarget(args[0]);const data=await history.get(uid,args[1]);game.restorePlayerProgress(uid,data);return null;})():await (game as any)[method](...args);const compact=body.compact===true&&['roomInfo','updateRoomProgress','submitArcadeWord','useArcadeSkill','startAdventure','adventureInfo','adventureAction','adventureRoom','abandonAdventure','getActiveAdventure'].includes(method);const snapshot=compact?undefined:game.snapshot();if(!volatile.has(method)||method==='startAdventure'&&args[1]==='secret'||method==='leaveRoom'||method==='startRoom')await save();if(auth&&result?.token)res.setHeader('Set-Cookie',sessionCookie(result.token,7*24*60*60));json(res,200,{result,snapshot});
  }catch(e:any){if(e instanceof StateConflict&&e.latest){persisted=e.latest;game.restore(e.latest);}else if(previous!==null)game.restore(JSON.parse(previous));json(res,400,{error:e instanceof Error?e.message:'処理に失敗しました。'});}finally{game.selectUser(null);}
 });queue=task.catch(()=>{});await task;return;
}
if(req.method!=='GET'&&req.method!=='HEAD'){json(res,405,{error:'Method not allowed'});return;}
let rel=url.pathname==='/'||url.pathname==='/admin'?'index.html':decodeURIComponent(url.pathname.slice(1));
if(!(rel==='index.html'||(rel.startsWith('dist/client/')||rel.startsWith('dist/src/')||rel.startsWith('dist/shared/'))||rel.startsWith('assets/')||rel==='client/src/styles/retroRpg.css')){json(res,404,{error:'Not found'});return;}
if(rel.split('/').some(part=>part==='..'||part==='.')||rel.includes('\\')){json(res,404,{error:'Not found'});return;}
const target=path.resolve(root,rel);if(!target.startsWith(root+path.sep)||!mime[path.extname(target)]){json(res,404,{error:'Not found'});return;}
try{let item=staticCache.get(target);const ext=path.extname(target);if(!item){const bytes=await fs.readFile(target);item={bytes,etag:'"'+createHash('sha256').update(bytes).digest('base64url')+'"'};if(['.js','.css','.html','.svg'].includes(ext)&&bytes.length>512)item.zip=gzipSync(bytes,{level:5});const size=bytes.length+(item.zip?.length??0);if(cacheBytes+size<=24*1024*1024){staticCache.set(target,item);cacheBytes+=size;}}const acceptGzip=String(req.headers['accept-encoding']||'').split(',').some(v=>v.trim()==='gzip');const zipped=!!item.zip&&acceptGzip;const etag=zipped?'W/'+item.etag:item.etag;const headers:Record<string,string|number>={'Content-Type':mime[ext],'Cache-Control':rel.startsWith('assets/')?'public, max-age=86400':'public, max-age=0, must-revalidate','ETag':etag,'Vary':'Accept-Encoding'};if(req.headers['if-none-match']===etag){res.writeHead(304,headers);res.end();return;}let bytes=zipped?item.zip!:item.bytes;if(zipped)headers['Content-Encoding']='gzip';if(ext==='.wav'){headers['Accept-Ranges']='bytes';const range=String(req.headers.range||'');const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(m&&(m[1]||m[2])){const start=m[1]?Number(m[1]):Math.max(0,bytes.length-Number(m[2]));const end=m[1]&&m[2]?Math.min(bytes.length-1,Number(m[2])):bytes.length-1;if(start>end||start>=bytes.length){res.writeHead(416,{'Content-Range':'bytes */'+bytes.length});res.end();return;}headers['Content-Range']=`bytes ${start}-${end}/${bytes.length}`;bytes=bytes.subarray(start,end+1);headers['Content-Length']=bytes.length;res.writeHead(206,headers);res.end(req.method==='HEAD'?undefined:bytes);return;}}headers['Content-Length']=bytes.length;res.writeHead(200,headers);res.end(req.method==='HEAD'?undefined:bytes);}catch{json(res,404,{error:'Not found'});}
}catch{if(!res.headersSent)json(res,500,{error:'サーバーエラー'});else res.end();}});
server.listen(Number(process.env.PORT||3001),'0.0.0.0',()=>console.log('Typing World ready'));
