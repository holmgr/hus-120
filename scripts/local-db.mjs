import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Isolated local analogue of the small subset of D1 used by the Worker.
// Never imported into the Worker or the walkthrough.
export function previewDatabase(){
  const local=new DatabaseSync(':memory:');
  const migrations=fileURLToPath(new URL('../drizzle/',import.meta.url));
  for(const name of readdirSync(migrations).filter(n=>n.endsWith('.sql')).sort())local.exec(readFileSync(resolve(migrations,name),'utf8'));
  return {
    prepare(sql){
      const stmt=local.prepare(sql);
      return {bind(...args){return {
        first:()=>stmt.get(...args)??null,
        run:()=>({meta:{changes:Number(stmt.run(...args).changes)}}),
        all:()=>({results:stmt.all(...args)}),
        execute:()=>stmt.columns().length?{results:stmt.all(...args)}:{meta:{changes:Number(stmt.run(...args).changes)}}
      }}};
    },
    batch(commands){
      local.exec('BEGIN');
      try{const res=commands.map(c=>c.execute());local.exec('COMMIT');return res}
      catch(e){local.exec('ROLLBACK');throw e}
    },
    close(){local.close()}
  };
}
