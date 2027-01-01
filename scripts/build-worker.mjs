import {build} from 'esbuild';
import {mkdir,readFile,copyFile} from 'node:fs/promises';
const html=await readFile('studio/release/index.html','utf8');
if(!html.includes('<script type="application/json" id="vehicle">""</script>')||!html.includes('<script type="application/json" id="seed">null</script>'))throw Error('Use an unpersonalized release.');
await mkdir('dist/.openai',{recursive:true});
await copyFile('.openai/hosting.json','dist/.openai/hosting.json').catch(error=>{
  if(error.code!=='ENOENT')throw error;
});
await build({entryPoints:['worker/index.js'],format:'esm',platform:'neutral',target:'es2022',charset:'utf8',outfile:'dist/server/index.js',bundle:true,loader:{'.html':'text'},legalComments:'none'});
