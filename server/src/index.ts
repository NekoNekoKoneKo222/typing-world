import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GameService } from './gameService.js';
import { verifySessionToken } from './auth/cryptoAuth.js';
const game=new GameService();
const allowed=new Set('snapshot login logout registerWithClass submitTrainingSession submitGameCenterSession claimQuest completeAdventureEncounter completeLifeActivity upgradeTownBuilding buyOrEquipCosmetic submitPartyOrEventSession createClass toggleClassActive reissueStudentPassword toggleUserActive updateUserRole updateQuestion addQuestion deleteQuestion postAnnouncement deleteAnnouncement setMaintenance setActiveSeasonalEvent createOnlineRoom joinOnlineRoomByCode addBotToRoom addFriendByCode roomInfo leaveRoom startRoom finishRoom updateRoomProgress'.split(' '));
const volatile=new Set(['snapshot','login','roomInfo','createOnlineRoom','joinOnlineRoomByCode','addBotToRoom','leaveRoom','startRoom','finishRoom','updateRoomProgress']);
const root=process.cwd();
const production=process.env.NODE_ENV==='production';
const cookieName = production ? '__Host-tw_session' : 'tw_session';
function sessionCookie(token: string, maxAge: number) { return `${cookieName}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${production ? '; Secure' : ''}`; }
function cookieToken(req: http.IncomingMessage) { return (req.headers.cookie || '').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1) || ''; }
if(!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length<32) throw new Error('AUTH_SECRET must be at least 32 characters');
const dbUrl=process.env.DATABASE_URL;
if(production&&!dbUrl)throw new Error('DATABASE_URL is required in production');
const file=path.resolve(process.env.LOCAL_DATA_FILE||'.local-data/world.json');
let pool:any;
if(dbUrl){const pkg='pg'; const pg=await import(pkg);pool=new pg.default.Pool({connectionString:dbUrl});await pool.query('CREATE TABLE IF NOT EXISTS typing_world_state (id integer PRIMARY KEY, data jsonb NOT NULL)');const r=await pool.query('SELECT data FROM typing_world_state WHERE id=1');if(r.rows[0])game.restore(r.rows[0].data);}
else{try{game.restore(JSON.parse(await fs.readFile(file,'utf8')));}catch(e:any){if(e.code!=='ENOENT')throw e;}}
async function save(){const data=JSON.stringify(game.dump());if(pool){await pool.query('INSERT INTO typing_world_state(id,data) VALUES(1,$1::jsonb) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data',[data]);}else{await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file+'.tmp',data,{mode:0o600});await fs.rename(file+'.tmp',file);}}
game.bootstrapOwner(process.env.OWNER_PASSWORD||'');await save();
let queue=Promise.resolve();
const limits=new Map<string,{n:number;until:number}>();
function rate(key:string,max:number,ms:number){const now=Date.now();let x=limits.get(key);if(!x||x.until<now){x={n:0,until:now+ms};limits.set(key,x);}return ++x.n<=max;}
setInterval(()=>{for(const [k,v] of limits)if(v.until<Date.now())limits.delete(k);},60000).unref();
function json(res:http.ServerResponse,status:number,value:unknown){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
function validate(v:any,depth=0){if(depth>8)throw Error('入力が不正です。');if(typeof v==='number'&&(!Number.isFinite(v)||v<0||v>3600000))throw Error('数値が不正です。');if(typeof v==='string'&&v.length>512)throw Error('文字が長すぎます。');if(v&&typeof v==='object'){for(const [k,x] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))throw Error('入力が不正です。');validate(x,depth+1);}}}
const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wav':'audio/wav','.ttf':'font/ttf','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer(async(req,res)=>{try{
res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
const url=new URL(req.url||'/','http://localhost');
if(url.pathname==='/api/health'){try{if(pool)await pool.query('SELECT 1');json(res,200,{status:'ok',storage:pool?'postgresql':'local-file'});}catch{json(res,503,{status:'unavailable'});}return;}
if(url.pathname==='/api/game'&&req.method==='POST'){
 if(req.headers['sec-fetch-site']==='cross-site'||!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json')){json(res,403,{error:'不正なリクエストです。'});return;}
 let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>65536){json(res,413,{error:'入力が大きすぎます。'});return;}}
 let body:any;try{body=JSON.parse(raw);validate(body);}catch{json(res,400,{error:'入力が不正です。'});return;}
 const {method,args}=body||{};if(!allowed.has(method)||!Array.isArray(args)){json(res,400,{error:'操作が不正です。'});return;}
 const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',').pop()?.trim()||'';
 const auth=method==='login'||method==='registerWithClass';if(auth&&!rate('auth:'+ip,25,60000)){json(res,429,{error:'しばらくしてから再試行してください。'});return;}
 const task=queue.then(async()=>{
  const previous=JSON.stringify(game.dump());try{
   if(method==='logout'){res.setHeader('Set-Cookie',sessionCookie('',0));json(res,200,{result:null});return;}
   const token=String(req.headers.authorization||'').replace(/^Bearer /,'')||cookieToken(req);const identity=verifySessionToken(token);game.selectUser(auth?null:identity?.userId||null);
   if(!auth&&!game.getActiveUser()?.isActive){res.setHeader('Set-Cookie',sessionCookie('',0));json(res,401,{error:'ログインが必要です。'});return;}
   if(!auth&&!volatile.has(method)&&!rate('write:'+identity?.userId,50,60000)){json(res,429,{error:'操作が多すぎます。'});return;}
   if(method==='submitTrainingSession'||method==='submitGameCenterSession'){const s=args[0];if(!s||!Number.isFinite(s.durationMs)||s.durationMs<1000||!Number.isInteger(s.correctKeystrokes)||!Number.isInteger(s.missKeystrokes)||!Number.isInteger(s.completedWords)||!Number.isInteger(s.maxCombo)||s.completedWords>s.correctKeystrokes||s.correctKeystrokes/s.durationMs>0.02||s.maxCombo>s.correctKeystrokes||((s.rewardMultiplier??1)>3))throw Error('スコアが不正です。');}
   if(method==='submitPartyOrEventSession'&&(!args[0]||args[0].cpm>1200||args[0].accuracy>100||args[0].score>50000))throw Error('スコアが不正です。');
   if(method==='completeLifeActivity'&&(args[1]>200||args[2]>1200))throw Error('スコアが不正です。');
   if(method==='completeAdventureEncounter'&&(args[2]>1200||args[3]>100))throw Error('スコアが不正です。');
   const result=method==='snapshot'?null:await (game as any)[method](...args);const snapshot=game.snapshot();if(!volatile.has(method))await save();if(auth&&result?.token)res.setHeader('Set-Cookie',sessionCookie(result.token,7*24*60*60));json(res,200,{result,snapshot});
  }catch(e:any){game.restore(JSON.parse(previous));json(res,400,{error:e instanceof Error?e.message:'処理に失敗しました。'});}finally{game.selectUser(null);}
 });queue=task.catch(()=>{});await task;return;
}
if(req.method!=='GET'&&req.method!=='HEAD'){json(res,405,{error:'Method not allowed'});return;}
let rel=url.pathname==='/'||url.pathname==='/admin'?'index.html':decodeURIComponent(url.pathname.slice(1));
if(!(rel==='index.html'||(rel.startsWith('dist/client/')||rel.startsWith('dist/src/')||rel.startsWith('dist/shared/'))||rel.startsWith('assets/')||rel==='client/src/styles/retroRpg.css')){json(res,404,{error:'Not found'});return;}
if(rel.split('/').some(part=>part==='..'||part==='.')||rel.includes('\\')){json(res,404,{error:'Not found'});return;}
const target=path.resolve(root,rel);if(!target.startsWith(root+path.sep)||!mime[path.extname(target)]){json(res,404,{error:'Not found'});return;}
try{const bytes=await fs.readFile(target);res.writeHead(200,{'Content-Type':mime[path.extname(target)],'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:bytes);}catch{json(res,404,{error:'Not found'});}
}catch{if(!res.headersSent)json(res,500,{error:'サーバーエラー'});else res.end();}});
server.listen(Number(process.env.PORT||3001),'0.0.0.0',()=>console.log('Typing World ready'));
