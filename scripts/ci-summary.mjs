// Erzeugt strukturierte GitHub-Actions-Summaries für Frontend (Vitest JSON) und Backend (.NET TRX).
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { basename, relative } from 'node:path'

function formatOutcome(outcome) {
  switch (outcome) {
    case 'success':
      return '✅ Passed'
    case 'failure':
      return '❌ Failed'
    case 'cancelled':
      return '🚫 Cancelled'
    case 'skipped':
      return '⏭️ Skipped'
    default:
      return outcome ? `ℹ️ ${outcome}` : '—'
  }
}

function formatTestStatus(status) {
  switch (status) {
    case 'passed':
    case 'Passed':
      return '✅ Passed'
    case 'failed':
    case 'Failed':
      return '❌ Failed'
    case 'skipped':
    case 'pending':
    case 'todo':
    case 'NotExecuted':
      return '⏭️ Skipped'
    default:
      return status || '—'
  }
}

function escapeCell(value) {
  return String(value ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim()
}

function decodeXml(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

function parseXmlAttributes(raw) {
  const attrs = {}
  const pattern = /(\w+)="([^"]*)"/g
  let match
  while ((match = pattern.exec(raw)) !== null) {
    attrs[match[1]] = decodeXml(match[2])
  }
  return attrs
}

function formatMs(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—'
  if (ms < 1) return '< 1 ms'
  return `${Math.round(ms)} ms`
}

function formatTrxDuration(duration) {
  if (!duration) return '—'
  const match = /^(\d+):(\d+):(\d+(?:\.\d+)?)$/.exec(duration.trim())
  if (!match) return duration
  const totalMs =
    (Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])) * 1000
  return formatMs(totalMs)
}

function renderStepsTable(steps) {
  const lines = ['| Step | Status |', '|---|---|']
  for (const [label, envName] of steps) {
    lines.push(`| ${label} | ${formatOutcome(process.env[envName])} |`)
  }
  return lines.join('\n')
}

function renderFrontendSummary(reportPath) {
  const lines = [
    '## 🎨 Frontend & CMS CI Summary',
    '',
    renderStepsTable([
      ['ESLint', 'STEP_LINT'],
      ['TypeScript (`vue-tsc`)', 'STEP_TYPECHECK'],
      ['Vitest (Unit & Component)', 'STEP_TEST'],
      ['FirstSpirit XML (`check:xml`)', 'STEP_XML'],
      ['Production Build (`vite build`)', 'STEP_BUILD'],
    ]),
    '',
  ]

  if (!reportPath || !existsSync(reportPath)) {
    lines.push('> ⚠️ Kein Vitest-Report gefunden (vorheriger Schritt fehlgeschlagen oder übersprungen).')
    return `${lines.join('\n')}\n`
  }

  const report = JSON.parse(readFileSync(reportPath, 'utf8'))
  const total = report.numTotalTests ?? 0
  const passed = report.numPassedTests ?? 0
  const failed = report.numFailedTests ?? 0
  const skipped = (report.numPendingTests ?? 0) + (report.numTodoTests ?? 0)
  const files = Array.isArray(report.testResults) ? report.testResults : []

  lines.push(
    `### Vitest Details — **${passed}/${total} passed**` +
      (failed > 0 ? `, **${failed} failed**` : '') +
      (skipped > 0 ? `, ${skipped} skipped` : '') +
      ` across **${files.length} test files**`,
    '',
  )

  for (const suite of files) {
    const filePath = relative(process.cwd(), suite.name ?? '') || basename(suite.name ?? 'unknown')
    const assertions = Array.isArray(suite.assertionResults) ? suite.assertionResults : []
    const suitePassed = assertions.filter((a) => a.status === 'passed').length
    const suiteFailed = assertions.filter((a) => a.status === 'failed').length
    const icon = suiteFailed > 0 ? '❌' : '✅'

    lines.push(
      `<details open>`,
      `<summary>${icon} <code>${escapeCell(filePath)}</code> — ${suitePassed}/${assertions.length} passed</summary>`,
      '',
      '| Status | Component / Suite | Test | Duration |',
      '|---|---|---|---|',
    )

    for (const assertion of assertions) {
      const scope =
        Array.isArray(assertion.ancestorTitles) && assertion.ancestorTitles.length > 0
          ? assertion.ancestorTitles.join(' › ')
          : basename(filePath)
      lines.push(
        `| ${formatTestStatus(assertion.status)} | ${escapeCell(scope)} | ${escapeCell(assertion.title)} | ${formatMs(assertion.duration)} |`,
      )
    }

    const failures = assertions.filter(
      (a) => a.status === 'failed' && Array.isArray(a.failureMessages) && a.failureMessages.length > 0,
    )
    if (failures.length > 0) {
      lines.push('', '**Failures:**')
      for (const failure of failures) {
        lines.push(`- **${escapeCell(failure.title)}**: \`${escapeCell(failure.failureMessages[0])}\``)
      }
    }

    lines.push('', '</details>', '')
  }

  return `${lines.join('\n')}\n`
}

function renderBackendSummary(trxPath) {
  const lines = [
    '## ⚙️ Backend (.NET 10) CI Summary',
    '',
    renderStepsTable([
      ['`dotnet restore`', 'STEP_RESTORE'],
      ['`dotnet build` (Release)', 'STEP_BUILD'],
      ['`dotnet test` (xUnit)', 'STEP_TEST'],
    ]),
    '',
  ]

  if (!trxPath || !existsSync(trxPath)) {
    lines.push('> ⚠️ Kein TRX-Testreport gefunden (Restore oder Build fehlgeschlagen).')
    return `${lines.join('\n')}\n`
  }

  const xml = readFileSync(trxPath, 'utf8')

  const testClassById = new Map()
  const unitTestPattern = /<UnitTest\b([^>]*)>([\s\S]*?)<\/UnitTest>/g
  let unitMatch
  while ((unitMatch = unitTestPattern.exec(xml)) !== null) {
    const unitAttrs = parseXmlAttributes(unitMatch[1])
    const methodMatch = /<TestMethod\b([^>]*)\/?>/.exec(unitMatch[2])
    const methodAttrs = methodMatch ? parseXmlAttributes(methodMatch[1]) : {}
    if (unitAttrs.id && methodAttrs.className) {
      const shortClass = methodAttrs.className.split(',')[0].split('.').pop()
      testClassById.set(unitAttrs.id, shortClass)
    }
  }

  const results = []
  const resultPattern = /<UnitTestResult\b([^>]*)(?:\/>|>([\s\S]*?)<\/UnitTestResult>)/g
  let resultMatch
  while ((resultMatch = resultPattern.exec(xml)) !== null) {
    const attrs = parseXmlAttributes(resultMatch[1])
    const inner = resultMatch[2] ?? ''
    const errMatch = /<Message>([\s\S]*?)<\/Message>/.exec(inner)
    const className = testClassById.get(attrs.testId) ?? 'Other'
    const fullName = attrs.testName ?? ''
    const classMarker = `.${className}.`
    const idx = fullName.indexOf(classMarker)
    const displayName = idx >= 0 ? fullName.slice(idx + classMarker.length) : fullName

    results.push({
      className,
      testName: displayName,
      outcome: attrs.outcome ?? 'Unknown',
      duration: formatTrxDuration(attrs.duration),
      errorMessage: errMatch ? decodeXml(errMatch[1]) : null,
    })
  }

  const total = results.length
  const passed = results.filter((r) => r.outcome === 'Passed').length
  const failed = results.filter((r) => r.outcome === 'Failed').length
  const skipped = total - passed - failed

  const grouped = new Map()
  for (const r of results) {
    if (!grouped.has(r.className)) grouped.set(r.className, [])
    grouped.get(r.className).push(r)
  }

  lines.push(
    `### xUnit Details — **${passed}/${total} passed**` +
      (failed > 0 ? `, **${failed} failed**` : '') +
      (skipped > 0 ? `, ${skipped} skipped` : '') +
      ` across **${grouped.size} test classes**`,
    '',
  )

  for (const [className, items] of grouped) {
    const classPassed = items.filter((r) => r.outcome === 'Passed').length
    const classFailed = items.filter((r) => r.outcome === 'Failed').length
    const icon = classFailed > 0 ? '❌' : '✅'

    lines.push(
      `<details open>`,
      `<summary>${icon} <code>${escapeCell(className)}</code> — ${classPassed}/${items.length} passed</summary>`,
      '',
      '| Status | Test Case | Duration |',
      '|---|---|---|',
    )

    for (const item of items) {
      lines.push(
        `| ${formatTestStatus(item.outcome)} | <code>${escapeCell(item.testName)}</code> | ${item.duration} |`,
      )
    }

    const failures = items.filter((r) => r.outcome === 'Failed' && r.errorMessage)
    if (failures.length > 0) {
      lines.push('', '**Failures:**')
      for (const failure of failures) {
        lines.push(`- **${escapeCell(failure.testName)}**: \`${escapeCell(failure.errorMessage)}\``)
      }
    }

    lines.push('', '</details>', '')
  }

  return `${lines.join('\n')}\n`
}

const [target, reportPath] = process.argv.slice(2)
if (target !== 'frontend' && target !== 'backend') {
  console.error('Usage: node scripts/ci-summary.mjs <frontend|backend> <report-path>')
  process.exit(1)
}

const markdown =
  target === 'frontend' ? renderFrontendSummary(reportPath) : renderBackendSummary(reportPath)

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown, 'utf8')
} else {
  process.stdout.write(markdown)
}
