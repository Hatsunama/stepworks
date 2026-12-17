import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, mkdir, readFile, writeFile, copyFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createServer} from 'node:http'
import {createHash} from 'node:crypto'
import {once} from 'node:events'

test('bind reports to the served build and detect runtime and asset changes', async t => {
  const root = await mkdtemp(join(tmpdir(),'stepworks-evidence-'))
  const dist = join(root,'dist')
  const old = process.env.DIST_DIR
  process.env.DIST_DIR = dist
  t.after(async () => {
    if (old === undefined) delete process.env.DIST_DIR
    else process.env.DIST_DIR = old
    await rm(root,{force:true, recursive:true})
  })
  await mkdir(join(root,'scripts/kinect'),{recursive:true})
  await mkdir(join(dist,'assets'),{recursive:true})
  const runtime = ['scripts/serve-release.mjs','scripts/kinect/bridge.mjs','scripts/kinect/Reader.cs']
  for (const name of runtime) await writeFile(join(root,name), name)
  const helper = 'scripts/release-evidence.mjs'
  await copyFile(helper,join(root,helper))
  const {beginEvidence,reportPath} = await import(pathToFileURL(join(root,helper)).href)
  const bytes = new Map([['/','start'],['/index.html','start'],['/assets/main.js','one']])
  const server = createServer((req,res)=>res.end(bytes.get(req.url!)??'missing')).listen(0,'127.0.0.1')
  t.after(()=>{ server.close() })
  await once(server,'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = 'http://127.0.0.1:'+address.port
  await assert.rejects(beginEvidence(base),/index.html|empty/)
  const asset = join(dist,'assets/main.js')
  await writeFile(asset,'two')
  await assert.rejects(beginEvidence(base),/index.html/)
  await writeFile(join(dist,'index.html'),'start')
  await assert.rejects(beginEvidence(base),/main.js/)
  await writeFile(asset,'one')
  await assert.rejects(beginEvidence('http://example.invalid'),/loopback/)
  const evidence = await beginEvidence(base)
  await evidence.verify()
  const digest = createHash('sha256').update(join('assets','main.js')).update('one').update('index.html').update('start').digest('hex')
  assert.equal(evidence.artifactSha256,digest)
  for (const file of runtime) assert.equal(evidence.runtimeSha256[file],createHash('sha256').update(await readFile(join(root,file))).digest('hex'))
  const report = () => reportPath('out','chromium',evidence)
  assert.notEqual(report(),report())
  assert.ok(report().includes(digest.slice(0,12)) && report().includes('chromium'))
  await writeFile(asset,'other')
  await assert.rejects(evidence.verify(),/build changed/)
  await writeFile(asset,'one')
  bytes.set('/','other')
  await assert.rejects(evidence.verify())
  bytes.set('/','start')
  bytes.set('/assets/main.js','other')
  await assert.rejects(evidence.verify())
  await writeFile(asset,'other')
  await assert.rejects(evidence.verify())
  await writeFile(asset,'one')
  bytes.set('/assets/main.js','one')
  await evidence.verify()
  await writeFile(join(root,runtime[2]),'changed')
  await assert.rejects(evidence.verify(),/Reader.cs/)
})
