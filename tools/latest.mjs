// Écrit latest.json, que les jeux installés lisent pour savoir s'il existe une version plus récente.
//   node tools/latest.mjs 1.2.0 release
import { readFileSync, writeFileSync } from "node:fs"

const [version, folder] = process.argv.slice(2)
const signature = readFileSync(`${folder}/Vasistas.msi.sig`, "utf8").trim()
const url = `https://github.com/Wifsimster/vasistas/releases/download/v${version}/Vasistas.msi`
writeFileSync(
  `${folder}/latest.json`,
  JSON.stringify({ version, pub_date: new Date().toISOString(), platforms: { "windows-x86_64": { signature, url } } }, null, 2),
)
