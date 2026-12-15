import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Reads the toolkit catalog snapshot (which carries Cheaper Inference's feature
// flags per model slug) and writes the compact map bundled with the console.
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '..')
const source = process.argv[2] || path.resolve(repo, '../../catalog/data/public-models.js')
const target = path.resolve(repo, 'src/data/modelCapabilities.json')

const raw = fs.readFileSync(source, 'utf8')
const models = JSON.parse(raw.replace(/^window\.PUBLIC_MODELS\s*=\s*/, '').replace(/;\s*$/, ''))

const map = {}
for (const model of models) {
  const features = Array.isArray(model.features) ? model.features : []
  if (model.slug && features.length) map[model.slug] = features
}

fs.writeFileSync(target, `${JSON.stringify(map, null, 2)}\n`)
console.log(`capabilities: ${Object.keys(map).length} models -> ${target}`)
