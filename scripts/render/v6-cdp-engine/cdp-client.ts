import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as pause } from 'node:timers/promises'

function terminateTree(child: ChildProcess) {
  // Only ever target the isolated browser process owned by this invocation.
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return
  if (process.platform === 'win32') {
    const result = spawnSync('taskkill.exe', ['/F', '/T', '/PID', String(child.pid)], {
      timeout: 3500,
      windowsHide: true,
      stdio: 'ignore',
    })
    if (result.status === 0) return
  }
  child.kill('SIGKILL')
}

function removeProfile(profile: string) {
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 })
  } catch (error) {
    // Cleanup diagnostics must not mask the capture or startup error.
    console.warn('Unable to remove isolated browser profile', profile, error)
  }
}

export async function withPage<T>(
  run: (page: {
    evaluate: <V>(expression: string) => Promise<V>
    png: () => Promise<Buffer>
  }) => Promise<T>,
) {
  const exe = [
    process.env.MILKFISH_CHROMIUM,
    process.env.CHROME_PATH,
    ...['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'].flatMap((file) =>
      [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].map((dir) =>
        join(dir || '', file),
      ),
    ),
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].find((p) => p && existsSync(p))
  if (!exe) throw Error('Set MILKFISH_CHROMIUM to a Chromium executable')
  const profile = mkdtempSync(join(tmpdir(), 'milkfish-'))
  // Keep CSS 3D in Chromium, using software rasterization to avoid driver-dependent
  // differences in transparent pixels when seeking backwards across scenes.
  let child: ChildProcess
  try {
    child = spawn(
      exe,
      [
        '--headless=new',
        '--disable-gpu',
        '--mute-audio',
        '--no-first-run',
        '--disable-extensions',
        '--disable-background-networking',
        '--remote-debugging-port=0',
        '--user-data-dir=' + profile,
        'about:blank',
      ],
      { windowsHide: true, stdio: 'ignore' },
    )
  } catch (error) {
    removeProfile(profile)
    throw error
  }
  // ENOENT/EACCES can emit error without exit. Install listeners before
  // waiting for the debugging port or doing any asynchronous work.
  const closed = new Promise<void>((resolve) => child.once('close', () => resolve()))
  let failure: Error | undefined
  child.on('error', (error) => {
    failure = error
  })
  let ws: WebSocket | undefined
  const interrupt = (signal: NodeJS.Signals) => {
    process.exitCode = signal === 'SIGINT' ? 130 : 143
    failure = Error('Browser interrupted by ' + signal)
    terminateTree(child)
    ws?.close()
  }
  process.once('SIGINT', interrupt)
  process.once('SIGTERM', interrupt)
  try {
    await once(child, 'spawn')
    const portFile = join(profile, 'DevToolsActivePort')
    for (let i = 0; i < 200 && !existsSync(portFile); i++) {
      if (failure) throw failure
      if (child.exitCode !== null || child.signalCode !== null)
        throw Error('Browser exited before CDP startup')
      await pause(100)
    }
    if (!existsSync(portFile)) throw Error('CDP startup timeout')
    const port = Number(readFileSync(portFile, 'utf8').split('\n')[0])
    const pages = (await (
      await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(5000) })
    ).json()) as {
      type: string
      webSocketDebuggerUrl: string
    }[]
    const socket = (ws = new WebSocket(pages.find((p) => p.type === 'page')!.webSocketDebuggerUrl))
    await new Promise<void>((ok, fail) => {
      const timer = setTimeout(() => fail(Error('CDP connection timeout')), 5000)
      socket.onopen = () => {
        clearTimeout(timer)
        ok()
      }
      socket.onerror = socket.onclose = () => {
        clearTimeout(timer)
        fail(Error('CDP connection'))
      }
    })
    let id = 0
    const pending = new Map<number, (msg: any) => void>()
    socket.onmessage = ({ data }) => {
      const msg = JSON.parse(data)
      pending.get(msg.id)?.(msg)
    }
    socket.onclose = () => {
      for (const done of pending.values()) done({ error: 'CDP closed' })
    }
    const call = (method: string, params = {}) =>
      new Promise<any>((ok, fail) => {
        if (failure || socket.readyState !== WebSocket.OPEN) return fail(failure ?? Error('CDP closed'))
        const key = ++id
        const timer = setTimeout(() => {
          pending.delete(key)
          fail(Error(method + ' timeout'))
        }, 30000)
        pending.set(key, (msg) => {
          clearTimeout(timer)
          pending.delete(key)
          if (msg.error) fail(Error(JSON.stringify(msg.error)))
          else ok(msg.result)
        })
        socket.send(JSON.stringify({ id: key, method, params }))
      })
    await call('Emulation.setDeviceMetricsOverride', {
      width: 1080,
      height: 1920,
      deviceScaleFactor: 1,
      mobile: false,
    })
    // Raw CDP equivalent of omitBackground:true
    await call('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
    return await run({
      async evaluate(expression) {
        const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
        if (r.exceptionDetails)
          throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
        return r.result.value
      },
      async png() {
        // Edge can briefly lose its compositor surface under concurrent load.
        // The caller does not advance the timeline until this frame succeeds.
        for (let attempt = 0; ; attempt++) {
          try {
            const { data } = await call('Page.captureScreenshot', {
              format: 'png',
              fromSurface: true,
              optimizeForSpeed: true,
            })
            return Buffer.from(data, 'base64')
          } catch (error) {
            if (attempt >= 2 || !String(error).includes('Unable to capture screenshot')) throw error
            await pause(100 * (attempt + 1))
          }
        }
      },
    })
  } finally {
    process.off('SIGINT', interrupt)
    process.off('SIGTERM', interrupt)
    try {
      if (child.pid && child.exitCode === null && child.signalCode === null) {
        if (ws?.readyState === WebSocket.OPEN) {
          try {
            ws.send(JSON.stringify({ id: 0, method: 'Browser.close' }))
            await Promise.race([closed, pause(2000, undefined, { ref: false })])
          } catch {
            /* connection already lost, fall through to tree cleanup */
          }
        }
        terminateTree(child)
        await Promise.race([closed, pause(2000, undefined, { ref: false })])
        if (child.exitCode === null && child.signalCode === null) child.unref()
      }
      ws?.close()
    } finally {
      removeProfile(profile)
    }
  }
}
