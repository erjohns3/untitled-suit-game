// Puts the game and the 3D library in _site, ready for any static host such as GitHub Pages.
import { cp, rm } from 'node:fs/promises';

await rm('_site', { recursive: true, force: true });
await cp('public', '_site', { recursive: true });
for (const f of ['three.module.js', 'three.core.js']) await cp('node_modules/three/build/' + f, '_site/' + f);
