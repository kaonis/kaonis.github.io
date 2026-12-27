const LICENCE = '/*! With three.js r188 (threejs.org), MIT licence, copyright 2010-2026 three.js authors. The full text is in /rigged/licences.txt. */\n'

export default {
  build: { lib: { entry: 'blocks.ts', formats: ['es'], fileName: () => 'blocks.js' }, outDir: '../../app', emptyOutDir: false, rolldownOptions: { output: { minify: true } } },
  // Making the file small also removes comments, so this one goes in last.
  plugins: [{ name: 'licence', enforce: 'post', generateBundle(_, files) { for (const f of Object.values(files)) f.code = LICENCE + f.code } }],
}
