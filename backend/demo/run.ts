import { prisma } from '../src/prisma.js';
import { checkPlace } from './checkPlace.js';
import { addDemoData } from './demo.js';

// npm --prefix backend run demo
try {
  checkPlace(process.env);
  await addDemoData();
  console.log('The demo data is ready. The usernames and the password are in backend/demo/people.ts.');
} catch (err) {
  console.error((err as Error).message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
