const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const QRCode = require('qrcode');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const VOTING_ENABLED = process.env.VOTING_ENABLED === 'true';
let votingEnabled = VOTING_ENABLED;
let duplicateProtection = false;
const PUBLIC_POLL_URL = process.env.PUBLIC_POLL_URL || '';
const PASSWORD = process.env.PRESENTER_PASSWORD || 'devops-demo';
const SESSION_SECRET = process.env.SESSION_SECRET || 'local-development-secret';
const DB_PATH = path.resolve(process.env.VOTES_DB_PATH || path.join(ROOT, 'data', 'local-votes.json'));
const choices = ['To decide what should be built', 'To check whether AI’s work is safe', 'To solve problems AI can’t understand', 'The company may need fewer engineers'];
const sessions = new Map();

function loadVotes() { try { return JSON.parse(fs.readFileSync(DB_PATH, 'utf8')); } catch { return []; } }
function saveVotes(votes) { fs.mkdirSync(path.dirname(DB_PATH), { recursive: true }); fs.writeFileSync(DB_PATH, JSON.stringify(votes, null, 2)); }
function json(res, status, data, headers = {}) { res.writeHead(status, {'content-type':'application/json; charset=utf-8', ...headers}); res.end(JSON.stringify(data)); }
function readJson(req) { return new Promise((resolve, reject) => { let b=''; req.on('data', c => b += c); req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { reject(new Error('Invalid JSON')); } }); }); }
function cookies(req) { return Object.fromEntries((req.headers.cookie || '').split(';').filter(Boolean).map(x => x.trim().split('='))); }
function secureEqual(a,b) { const x=Buffer.from(a), y=Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x,y); }
function authorized(req) { const token = cookies(req).presenter_session; return token && sessions.get(token) && sessions.get(token) > Date.now(); }
function contentType(file) { return file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'application/javascript' : 'text/html'; }
function sendFile(res, file) { const filePath=path.join(ROOT,'public',file); fs.readFile(filePath, (err,data) => { if(err) return json(res,404,{error:'Not found'}); res.writeHead(200,{'content-type':contentType(file)}); res.end(data); }); }
function dashboard(votes) { const current=votes.filter(v=>choices.includes(v.answer)); const counts=choices.map(choice => current.filter(v => v.answer===choice).length); const total=current.length; return { total, choices: choices.map((label,i) => ({label,count:counts[i],percentage:total ? Math.round(counts[i]/total*100) : 0})) }; }

const server = http.createServer(async (req,res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === 'GET' && url.pathname === '/') return sendFile(res,'index.html');
  if (req.method === 'GET' && url.pathname === '/dashboard') return authorized(req) ? sendFile(res,'dashboard.html') : sendFile(res,'login.html');
  if (req.method === 'GET' && ['/app.js','/dashboard.js','/styles.css'].includes(url.pathname)) return sendFile(res,url.pathname.slice(1));
  if (req.method === 'POST' && url.pathname === '/api/vote') {
    try { const {answer,browserId}=await readJson(req);
      if (!choices.includes(answer) || typeof browserId !== 'string' || browserId.length < 12) return json(res,400,{message:'Choose an answer before submitting.'});
      if (!votingEnabled) return json(res,503,{message:'Vote couldn’t be submitted. Please try again.'});
      const votes=loadVotes(); if (duplicateProtection && votes.some(v=>v.browserId===browserId && choices.includes(v.answer))) return json(res,409,{message:'This browser has already voted.'}); votes.push({answer,browserId,createdAt:new Date().toISOString()}); saveVotes(votes);
      return json(res,201,{message:'Your vote was recorded.'});
    } catch { return json(res,400,{message:'Choose an answer before submitting.'}); }
  }
  if (req.method === 'POST' && url.pathname === '/api/login') {
    const {password=''}=await readJson(req).catch(()=>({}));
    if (!secureEqual(password,PASSWORD)) return json(res,401,{message:'Incorrect password.'});
    const token=crypto.randomBytes(32).toString('hex'); sessions.set(token,Date.now()+8*60*60*1000);
    return json(res,200,{ok:true},{'set-cookie':`presenter_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`});
  }
  if (req.method === 'POST' && url.pathname === '/api/logout') { return json(res,200,{ok:true},{'set-cookie':'presenter_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'}); }
  if (req.method === 'POST' && url.pathname === '/api/control') {
    if (!authorized(req)) return json(res,401,{message:'Authentication required.'});
    const body=await readJson(req).catch(()=>({}));
    if (!['enable','disable','protect','allow-duplicates','status'].includes(body.action)) return json(res,400,{message:'Unknown action.'});
    if (body.action==='enable') votingEnabled=true;
    if (body.action==='disable') votingEnabled=false;
    if (body.action==='protect') duplicateProtection=true;
    if (body.action==='allow-duplicates') duplicateProtection=false;
    return json(res,200,{votingEnabled,duplicateProtection});
  }
  if (req.method === 'GET' && url.pathname === '/api/results') { if (!authorized(req)) return json(res,401,{message:'Authentication required.'}); return json(res,200,dashboard(loadVotes())); }
  if (req.method === 'POST' && url.pathname === '/api/reset-votes') {
    if (!authorized(req)) return json(res,401,{message:'Authentication required.'});
    if (req.headers['x-poll-action'] !== 'reset-votes') return json(res,400,{message:'Invalid request.'});
    try { saveVotes([]); return json(res,200,{message:'Vote data cleared.'}); }
    catch { return json(res,500,{message:'Could not clear vote data. Please try again.'}); }
  }
  if (req.method === 'GET' && url.pathname === '/api/qr') {
    if (!authorized(req)) return json(res,401,{message:'Authentication required.'});
    if (!/^https:\/\//.test(PUBLIC_POLL_URL)) return json(res,200,{configured:false});
    const dataUrl=await QRCode.toDataURL(PUBLIC_POLL_URL,{width:720,margin:2,color:{dark:'#0B1020',light:'#FFFFFF'}});
    return json(res,200,{configured:true,url:PUBLIC_POLL_URL,dataUrl});
  }
  json(res,404,{error:'Not found'});
});
server.listen(PORT, () => console.log(`DevOps poll listening at http://localhost:${PORT} | voting ${VOTING_ENABLED ? 'enabled' : 'disabled'}`));
