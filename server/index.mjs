import { createApp } from './app.mjs';

const port = Number(process.env.PORT || 4174);
const app = createApp();

app.listen(port, () => {
  console.log(`Pheed is running at http://localhost:${port}`);
});
