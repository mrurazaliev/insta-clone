// A backend that never answers: for what the site does when the session cannot be checked.
import { createServer } from 'node:http';

createServer(() => {}).listen(4101);
