import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({command, mode}) => {
  const env = loadEnv(mode, '.', '');
  const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1];
  const githubBase =
    repoName && !repoName.endsWith('.github.io')
      ? `/${repoName}/`
      : repoName
        ? '/'
        : '/BIMBINGAN-KONSELING-MUDASPA/';

  return {
    base:
      command === 'build' && process.env.GITHUB_ACTIONS === 'true'
        ? githubBase
        : '/',
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY || ''),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
