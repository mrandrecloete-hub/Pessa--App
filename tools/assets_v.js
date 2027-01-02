// The fingerprint of the pictures, fonts and other files that rarely change. sw.js copies them from the saved version on the phone
// when it is the same, so an update downloads none of them again. Run: node tools/assets_v.js (tests/check.js fails when it is out of date).
const fs=require('fs'),path=require('path'),crypto=require('crypto'),R=path.join(__dirname,'..');
function assetsV(){
  const sw=fs.readFileSync(path.join(R,'sw.js'),'utf8'),list=sw.match(/var SHELL = \[([\s\S]*?)\];/)[1].match(/'\.\/[^']+'/g)||[];
  const h=crypto.createHash('sha256');
  list.map(x=>x.slice(3,-1)).filter(f=>!/^(index\.html|manifest\.json|app\.js|lang_\w+\.js)/.test(f)).forEach(f=>{h.update(f);if(fs.existsSync(path.join(R,f)))h.update(fs.readFileSync(path.join(R,f)));});
  return h.digest('hex').slice(0,12);
}
module.exports=assetsV;
if(require.main===module){const p=path.join(R,'sw.js');fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace(/var ASSETS = '[^']*';/,"var ASSETS = '"+assetsV()+"';"));console.log('ASSETS',assetsV());}
