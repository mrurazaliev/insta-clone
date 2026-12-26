import { prisma } from '../src/prisma.js';
import { checkPlace } from './checkPlace.js';
import { addDemoData } from './demo.js';

// npm --prefix backend run demo; the published site runs it with every new version (render.yaml)
try {
  await addDemoData(checkPlace(process.env));
  console.log('The demo data is ready. The usernames are in backend/demo/people.ts, the password is there too or in DEMO_PASSWORD on Render.');
} catch (err) {
  console.error(`Demo data was not added: ${(err as Error).message}`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
