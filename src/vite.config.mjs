import { execFile } from 'node:child_process';
import { isAbsolute, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { defineConfig } from 'vite';

const run = promisify(execFile);
const repository = fileURLToPath(new URL('../', import.meta.url));
const sourceDirectories = ['src/', 'configuration/', 'content/', 'projects/'].map((directory) => (
  fileURLToPath(new URL(`../${directory}`, import.meta.url))
));

export default defineConfig({
  root: fileURLToPath(new URL('../_site-dev/', import.meta.url)),
  appType: 'mpa',
  plugins: [{
    name: 'portfolio-content',
    configureServer(server) {
      let timer;
      let pending = Promise.resolve();

      async function rebuild() {
        try {
          await run(process.execPath, ['src/build.mjs', '--dev'], { cwd: repository });
          server.environments.client.moduleGraph.invalidateAll();
          server.ws.send({ type: 'full-reload', path: '*' });
        } catch (error) {
          server.config.logger.error(error.stderr?.trim() || error.message);
        }
      }

      server.watcher.add(sourceDirectories);
      server.watcher.on('all', (event, filename) => {
        if (!['add', 'change', 'unlink'].includes(event)) return;
        const isSourceFile = sourceDirectories.some((directory) => {
          const path = relative(directory, filename);
          return path && !path.startsWith('..') && !isAbsolute(path);
        });
        if (!isSourceFile) return;

        clearTimeout(timer);
        timer = setTimeout(() => {
          pending = pending.then(rebuild);
        }, 75);
      });
    },
  }],
  server: {
    watch: { ignored: ['**/_site-dev/**'] },
  },
});
