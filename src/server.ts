import app from './app.js';
import { env } from './platform/config/env.js';

app.listen(env.port, () => {
  console.log(`Server listening on http://localhost:${env.port}`);
});
