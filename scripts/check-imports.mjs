// Verifies that every NAMED import from an installed package really exists in that
// package's exports. This catches errors like
//   "The requested module 'lucide-react' does not provide an export named 'Instagram'"
// at the terminal, before they turn into a white screen in the browser.
//
//   npm run check:imports
//
// Relative imports (./ and ../) are checked by `npm run build`.

import { readdirSync, readFileSync } from 'node:fs'
import { join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const SRC = fileURLToPath(new URL('../src', import.meta.url))

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : ['.js', '.jsx'].includes(extname(e.name)) ? [join(dir, e.name)] : []
  )
}

// package -> Map(name -> Set(files))
const wanted = new Map()
const IMPORT_RE = /import\s+(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s+['"]([^'"]+)['"]/g
for (const file of walk(SRC)) {
  const text = readFileSync(file, 'utf8')
  for (const m of text.matchAll(IMPORT_RE)) {
    const pkg = m[3]
    if (pkg.startsWith('.') || pkg.startsWith('/') || !m[2]) continue
    if (!wanted.has(pkg)) wanted.set(pkg, new Map())
    for (const raw of m[2].split(',')) {
      const name = raw.trim().split(/\s+as\s+/)[0].trim()
      if (!name) continue
      if (!wanted.get(pkg).has(name)) wanted.get(pkg).set(name, new Set())
      wanted.get(pkg).get(name).add(file.replace(SRC, 'src'))
    }
  }
}

const suggest = (name, exports) => {
  const lower = name.toLowerCase()
  return exports
    .filter((e) => e.toLowerCase().includes(lower) || lower.includes(e.toLowerCase()))
    .filter((e) => !/Icon$|^Lucide/.test(e) || e === name)
    .slice(0, 5)
}

let failures = 0
let skipped = 0
for (const [pkg, names] of wanted) {
  let mod
  try {
    mod = await import(pkg)
  } catch (err) {
    skipped++
    console.log(`SKIP  ${pkg} — could not be loaded in Node (${err.code || err.message.split('\n')[0]}). Is it installed? Try: npm install`)
    continue
  }
  const exported = new Set(Object.keys(mod))
  const missing = [...names.keys()].filter((n) => !exported.has(n))
  if (!missing.length) {
    console.log(`OK    ${pkg} (${names.size} named import${names.size > 1 ? 's' : ''})`)
    continue
  }
  failures += missing.length
  console.log(`FAIL  ${pkg}`)
  for (const n of missing) {
    const hint = suggest(n, [...exported])
    console.log(`        "${n}" is not exported  — used in ${[...names.get(n)].join(', ')}`)
    if (hint.length) console.log(`        similar exports: ${hint.join(', ')}`)
  }
}

if (failures) {
  console.log(`\n${failures} missing export${failures > 1 ? 's' : ''}. Fix these before running the app.`)
  process.exit(1)
}
console.log(skipped ? `\nNo missing exports found, but ${skipped} package(s) could not be checked (see SKIP lines).` : '\nAll named package imports resolve.')
