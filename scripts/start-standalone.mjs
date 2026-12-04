import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

const root = resolve('.')
const standalone = resolve(root, '.next/standalone')
if (!existsSync(resolve(standalone, '.next/static'))) {
  mkdirSync(resolve(standalone, '.next'), { recursive: true })
  cpSync(resolve(root, '.next/static'), resolve(standalone, '.next/static'), { recursive: true })
}
if (!existsSync(resolve(standalone, 'public'))) {
  cpSync(resolve(root, 'public'), resolve(standalone, 'public'), { recursive: true })
}
const child = spawn(process.execPath, ['server.js'], {
  cwd: standalone,
  env: process.env,
  stdio: 'inherit',
})
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)))
