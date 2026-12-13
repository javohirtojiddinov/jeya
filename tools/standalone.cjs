/* Build a portable copy from the same scripts used by the local workspace. */
const {readFileSync,writeFileSync}=require('node:fs');
const path=require('node:path');
const at=file=>path.resolve(__dirname,'..',file);
const read=file=>readFileSync(at(file),'utf8');
const icon='data:image/svg+xml;base64,'+Buffer.from(read('mark.svg')).toString('base64');
const html=read('index.html')
  .replaceAll('mark.svg',icon)
  // Add the notice to the page shell before any HTML report templates are inlined.
  .replace('</body>',()=>'<!--\n'+read('LUCIDE-LICENSE.txt').replaceAll('--','—')+'\n-->\n</body>')
  .replace(/<link rel="stylesheet" href="([a-z]+\.css)">/g,(_,file)=>'<style>\n'+read(file)+'\n</style>')
  .replace(/<script src="(src\/[a-z]+\.js)"><\/script>/g,(_,file)=>{
    const code=read(file);
    if(/<\/script/i.test(code))throw Error('Inline template error: '+file);
    return '<script>\n'+code+'\n</script>';
  });
if(/<script src=|<link rel="stylesheet"/.test(html))throw Error('Unexpected external dependency');
writeFileSync(at('JEYA-Project.html'),html);
console.log('JEYA-Project.html',Buffer.byteLength(html),'bytes');
