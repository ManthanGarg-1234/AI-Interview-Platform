import { readdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

async function findSourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nestedFiles = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return findSourceFiles(path);
      if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts') && !entry.name.endsWith('.test.ts')) {
        return [path];
      }
      return [];
    }),
  );
  return nestedFiles.flat();
}

async function buildProject(): Promise<void> {
  const sourceDirectory = resolve('src');
  const outputDirectory = resolve('dist');
  const sourceFiles = await findSourceFiles(sourceDirectory);

  await rm(outputDirectory, { recursive: true, force: true });
  await build({
    entryPoints: sourceFiles,
    outbase: sourceDirectory,
    outdir: outputDirectory,
    bundle: false,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
  });
}

buildProject().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
