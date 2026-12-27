const path = require('path');
const readline = require('readline');
const home = process.env.FRAMEPEG_HOME || path.join(__dirname, '..', '..');
const auth = require('../server/auth')(path.join(home, 'data'));
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.question('New admin password (8 characters or more): ', async p => {
  rl.close();
  if (!auth.good(p)) { console.log('Too short, nothing changed.'); process.exitCode = 1; return; }
  await auth.set(p);
  console.log('Admin password saved. Everyone is signed out.');
});
