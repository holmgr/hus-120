import {readFileSync as read, writeFileSync as write, mkdtempSync, rmSync, mkdirSync, existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {examples} from './src/sofa-examples.js';
import path from 'node:path';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const scratch=mkdtempSync(path.join(os.tmpdir(),'hus-build-'));
try{
  const args=['src/main.js','--bundle','--target=safari16,chrome106,firefox109','--charset=utf8','--format=iife','--loader:.png=dataurl','--loader:.jpg=dataurl','--loader:.webp=dataurl','--legal-comments=none','--outfile='+scratch+'/app.js'];
  if(process.argv[3])args.push('--alias:three='+process.argv[3]);
  args.push('--define:STUDIO_DEBUG='+(process.env.STUDIO_DEBUG?'true':'false'));if(!process.env.STUDIO_DEBUG)args.push('--minify');
  execFileSync(process.argv[2]||(existsSync('node_modules/.bin/esbuild')?'node_modules/.bin/esbuild':'../node_modules/.bin/esbuild'),args,{stdio:'inherit'});
  const src=f=>read(f,'utf8');
  const css=(src('src/style.css')+'\n'+src('src/shop.css')).replaceAll('MANROPE_DATA',read('assets/manrope.woff2').toString('base64'));
  const license=['three','manrope','surfaces'].map(l=>src('assets/'+l+'-LICENSE.txt')).join('\n\n');
  const out=src('src/shell.html').replace('/*STYLES*/',()=>css)
    .replace('/*APP*/',()=>src(scratch+'/app.js').replace(/<\/script/gi,'<\\/script'))
    .replace('/*LICENSES*/',()=>license);
  mkdirSync('release',{recursive:true});
  const dest=process.env.STUDIO_DEBUG||'release/index.html';
  write(dest,out);
  console.log('Offline file · '+(Buffer.byteLength(out)/1024/1024).toFixed(2)+' MiB');
  if(!process.env.STUDIO_DEBUG){
    const cards=scratch+'/sofas.js';
    const options=args.filter(s=>!s.startsWith('--outfile='));
    options[0]='src/sofas.js';
    options.push('--outfile='+cards);
    execFileSync(process.argv[2]||(existsSync('node_modules/.bin/esbuild')?'node_modules/.bin/esbuild':'../node_modules/.bin/esbuild'),options,{stdio:'inherit'});
    // Offline has every image. Online only requests the two on screen.
    const photos={},routes={};
    for(const {image} of examples){
      const bytes=read('assets/sofas/'+image+'.webp');
      const hash=createHash('sha256').update(bytes).digest('hex').slice(0,14);
      const key='/sofas/'+image+'.'+hash+'.webp';
      photos[key]=bytes.toString('base64');
      routes[image]=key;
    }
    const out=src('src/sofas.html')
      .replace('/*STYLES*/',()=>src('src/sofas.css').replaceAll('MANROPE_DATA',read('assets/manrope.woff2').toString('base64')))
      .replace('/*APP*/',()=>src(cards).replace(/<\/script/gi,'<\\/script'))
      .replace('/*LICENSES*/',()=>license);
    const page=views=>out.replace('/*VIEWS*/',()=>JSON.stringify(views));
    write('release/compare.html',page(routes));
    write('release/sofas.json',JSON.stringify(photos));
    write('release/sofas.html',page(Object.fromEntries(examples.map(({image})=>[image,'data:image/webp;base64,'+photos[routes[image]]]))));
    console.log(Object.keys(photos).length,'sofa views · '+Math.round(Buffer.byteLength(page(routes))/1024)+' KiB initial page');
  }
}finally{rmSync(scratch,{recursive:true,force:true})}

