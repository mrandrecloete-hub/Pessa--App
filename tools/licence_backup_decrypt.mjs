// Opens the encrypted backup you downloaded from the licence admin page, using your passphrase, on YOUR computer.
// Usage:  node tools/licence_backup_decrypt.mjs backup.json  (it asks for the passphrase; the private key is printed once to the screen)
// Only do this to restore keys (for example into tools/issuer.html as a backup) and keep the output private.
import fs from 'fs'; import readline from 'readline';
import { decryptBackup } from '../supabase/functions/_shared/sign.mjs';
const file = JSON.parse(fs.readFileSync(process.argv[2] || '', 'utf8'));
const rl = readline.createInterface({ input:process.stdin, output:process.stdout });
rl.question('Passphrase: ', async pass => { rl.close(); try { console.log(JSON.stringify(await decryptBackup(file, pass))); } catch (e) { console.error('Wrong passphrase or damaged file.'); process.exit(1); } });
