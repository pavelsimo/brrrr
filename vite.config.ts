import { defineConfig } from 'vite'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { createHash } from 'node:crypto'
export default defineConfig({
  base: '/brrrr/',
  plugins: [
    {
      name: 'offline-game',
      apply: 'build',
      writeBundle({ dir }) {
        if (!dir) return
        const worker = readFileSync(new URL('./src/offline.js', import.meta.url), 'utf8')
        const files = readdirSync(dir, { recursive: true, withFileTypes: true })
          .filter((file) => file.isFile())
          .map((file) =>
            join(file.parentPath, file.name)
              .slice(dir.length + 1)
              .split(sep)
              .join('/'),
          )
          .filter((path) => path !== 'sw.js' && !path.startsWith('licenses/'))
          .sort()
        const shell = files.filter(
          (path) =>
            path !== 'blackout.mp4' &&
            path !== 'hopper.glb' &&
            path !== 'guardians.glb' &&
            !path.startsWith('music/') &&
            !path.startsWith('cluster/'),
        )
        const hash = createHash('sha256').update(worker)
        for (const path of files) hash.update(path).update(readFileSync(join(dir, path)))
        const version = 'brrrr-game-' + hash.digest('hex').slice(0, 20)
        writeFileSync(
          join(dir, 'sw.js'),
          'const {version,shell,files}=' + JSON.stringify({ version, shell, files }) + ';\n' + worker,
        )
      },
    },
  ],
  build: {
    chunkSizeWarningLimit: 850,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            {
              name: 'arena',
              test: /src[\\/](arena-deck|boss-view|mirage-view|reunion)\.ts$/,
            },
          ],
        },
      },
    },
  },
})
