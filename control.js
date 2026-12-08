const readline = require('node:readline');
const action=process.argv[2];
const url=process.env.POLL_URL || 'https://devops-live-poll.onrender.com';
if (!['enable','disable','protect','allow-duplicates','status'].includes(action)) { console.error('Usage: node control.js enable|disable|protect|allow-duplicates|status'); process.exit(1); }
if (!process.stdin.isTTY) { console.error('Run this command in an interactive terminal.'); process.exit(1); }
const rl=readline.createInterface({input:process.stdin,output:process.stdout,terminal:true});
process.stdout.write('Presenter password: ');
const input=process.stdin; input.setRawMode(true); input.resume(); let password='';
input.on('data', async function onData(chunk) { const c=chunk.toString(); if(c==='\u0003'){process.exit(1)} if(c==='\r'||c==='\n'){input.removeListener('data',onData);input.setRawMode(false);rl.close();console.log();try {const login=await fetch(new URL('/api/login',url),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password})});password='';if(!login.ok)throw new Error('Sign-in failed');const cookie=login.headers.get('set-cookie').split(';')[0];const response=await fetch(new URL('/api/control',url),{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify({action})});const result=await response.json();if(!response.ok)throw new Error(result.message);console.log(`Voting: ${result.votingEnabled?'ON':'OFF'} | Duplicate protection: ${result.duplicateProtection?'ON':'OFF'}`);}catch(e){console.error(e.message);process.exitCode=1;}return;} if(c==='\u007f'){password=password.slice(0,-1)} else password+=c;});
