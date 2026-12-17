import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'

const windows = process.env.SystemRoot
export const compiler = process.platform === 'win32' && windows && ['Framework64', 'Framework']
  .map(dir => join(windows, 'Microsoft.NET', dir, 'v4.0.30319', 'csc.exe')).find(existsSync)

export async function compileFixture(root, model) {
  const assemblies = join(root, 'Assemblies')
  await mkdir(assemblies, { recursive: true })
  await promisify(execFile)(compiler, ['/nologo', '/target:library', '/define:' + model.toUpperCase(),
    '/out:' + join(assemblies, 'Microsoft.Kinect.dll'), join(import.meta.dirname, 'SimulatedKinect.cs')],
  { windowsHide: true, timeout: 15000 })
}
