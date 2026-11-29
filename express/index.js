import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import MovieController from './controllers/MovieController.js';
import UserController from './controllers/UserController.js';
import PlatformController from './controllers/PlatformController.js';

import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();

app.use(express.json());
app.use(cors())

app.get('/', (req, res) => {
  res.type('text').send('This is backend API');
});

app.use('/movies', MovieController);
app.use('/users', UserController);
app.use('/', PlatformController);

const PORT = process.env.BACKEND_PORT || 3000;

const server = app.listen(PORT, () =>
  console.log(`🚀 Server ready at: http://localhost:${PORT}`),
);

export default app;
