import {incidents} from '../node.mjs'
import {createReadStream} from 'node:fs'
import {once} from 'node:events'
const [file]=process.argv.slice(2)
if(!file)throw Error('Usage: node tools/incidents.mjs INPUT.ndjson')
for await(const batch of incidents(createReadStream(file))){
  for(const row of batch){
    const dest=row.error?process.stderr:process.stdout
    if(!dest.write(JSON.stringify(row)+'\n'))await once(dest,'drain')
  }
}
