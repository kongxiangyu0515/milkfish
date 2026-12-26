import { ingest } from './gallery'

const result = await ingest(process.argv[2]!, process.argv[3] !== 'false')
console.log(JSON.stringify(result))
