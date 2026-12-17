import {createHash, randomUUID} from 'node:crypto'
import {readdir, readFile} from 'node:fs/promises'
import path from 'node:path'

const runtime = ['scripts/serve-release.mjs','scripts/kinect/bridge.mjs','scripts/kinect/Reader.cs']

async function manifest(root) {
  const files = []
  async function walk(dir) {
    for (const entry of await readdir(dir,{withFileTypes:true})) {
      const file = path.join(dir,entry.name)
      if (entry.isDirectory()) await walk(file)
      else if (entry.isFile()) files.push(file)
      else throw new Error('Unsupported release file: '+file)
    }
  }
  await walk(root)
  const hash = createHash('sha256')
  const assets = new Map()
  for (const file of files.sort()) {
    const relative = path.relative(root,file)
    const bytes = await readFile(file)
    // Preserve the historical digest, including native path separators.
    hash.update(relative).update(bytes)
    assets.set('/'+relative.split(path.sep).map(encodeURIComponent).join('/'),bytes)
  }
  const index = assets.get('/index.html')
  if (!index?.length) throw new Error('Missing or empty release index.html')
  assets.set('/',index)
  const runtimeSha256 = {}
  for (const file of runtime) {
    const bytes = await readFile(new URL('../'+file,import.meta.url))
    runtimeSha256[file] = createHash('sha256').update(bytes).digest('hex')
  }
  return {assets, artifactSha256:hash.digest('hex'), runtimeSha256}
}

export async function beginEvidence(base) {
  const url = new URL(base)
  if (url.protocol !== 'http:' || !['127.0.0.1','localhost','[::1]'].includes(url.hostname)
      || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error('Expected a loopback HTTP release origin')
  }
  const root = path.resolve(process.env.DIST_DIR || 'dist')
  const initial = await manifest(root)
  async function checkServed() {
    for (const [pathname,bytes] of initial.assets) {
      const response = await fetch(new URL(pathname,url),{
        cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000),
      })
      if (response.status !== 200 || !bytes.equals(Buffer.from(await response.arrayBuffer()))) {
        throw new Error('Served release differs from build: '+pathname)
      }
    }
  }
  await checkServed()
  async function verify() {
    const current = await manifest(root)
    for (const file of runtime) {
      if (current.runtimeSha256[file] !== initial.runtimeSha256[file]) throw new Error('Changed runtime: '+file)
    }
    if (current.artifactSha256 !== initial.artifactSha256 || current.assets.size !== initial.assets.size
        || [...current.assets].some(([key,bytes])=>!initial.assets.get(key)?.equals(bytes))) {
      throw new Error('Release build changed during verification')
    }
    await checkServed()
  }
  return {artifactSha256:initial.artifactSha256,runtimeSha256:initial.runtimeSha256,verify}
}

export function reportPath(dir,name,evidence) {
  const label = [name,process.env.REPORT_LABEL].filter(Boolean).join('-').replace(/[^a-zA-Z0-9_-]/g,'-')
  return path.join(dir,label+'-'+evidence.artifactSha256.slice(0,12)+'-'+randomUUID()+'.json')
}
