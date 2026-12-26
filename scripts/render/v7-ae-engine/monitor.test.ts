import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'

it.skipIf(process.platform !== 'win32')('validates and quotes monitor arguments before Start-Process', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mf monitor '))
  try {
    const valid = {
      dest: join(dir, 'render'),
      exe: join(dir, 'aerender.exe'),
      project: join(dir, '测试 01.aep'),
      comp: '第 1 章 - 225 & (A)',
      output: join(dir, 'test output.avi'),
    }
    const wrongExe = join(dir, 'other.exe')
    for (const file of [valid.exe, valid.project, wrongExe]) writeFileSync(file, '')
    const invalid = (['project', 'comp', 'output'] as const).flatMap((key) =>
      ['" -output "other', '\\', '\n', '\u007f'].map((suffix) => ({ ...valid, [key]: valid[key] + suffix })),
    )
    invalid.push({ ...valid, comp: ' -project' }, { ...valid, comp: '-s' })
    // Exercise the real PowerShell parser and script, stopping at the launch boundary.
    // All test data travels as JSON outside the command text.
    const monitor = readFileSync(new URL('monitor.ps1', import.meta.url), 'utf8')
    const harness = `
      [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
      function Start-Process {
        param($FilePath, [string[]]$ArgumentList)
        throw (ConvertTo-Json -Compress -InputObject $ArgumentList)
      }
      foreach ($item in (ConvertFrom-Json $env:MF_TEST_CASES)) {
        $params = @{}
        foreach ($p in $item.PSObject.Properties) { $params[$p.Name] = $p.Value }
        try { & {
          ${monitor}
        } @params } catch { $_.Exception.Message }
      }
    `
    const results = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', harness], {
      windowsHide: true,
      encoding: 'utf8',
      timeout: 10000,
      env: { ...process.env, MF_TEST_CASES: JSON.stringify([valid, ...invalid, { ...valid, exe: wrongExe }]) },
    }).trim().split(/\r?\n/)
    expect(JSON.parse(results[0]!)).toEqual([
      '-mem_usage', '15', '32', '-project', '"' + valid.project + '"',
      '-comp', '"' + valid.comp + '"', '-output', '"' + valid.output + '"',
    ])
    expect(results.slice(1)).toEqual([...invalid.map(() => 'Invalid aerender argument'), 'Expected aerender.exe'])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}, 15000)
