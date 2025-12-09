const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
const app = express();
app.use(cors());
app.use(express.json());

const GEMINI_KEY = process.env.GEMINI_API_KEY;

app.post('/api/gemini', async (req, res) => {
  const userPrompt = req.body.prompt;
  const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GEMINI_KEY}`
    },
    body: JSON.stringify({prompt: userPrompt})
  });
  const data = await resp.json();
  res.json(data);
});

if (process.env.PORT) {
  app.listen(process.env.PORT, ()=> console.log('Listening on port', process.env.PORT));
} else {
  app.listen(3000, ()=> console.log('Listening on port 3000'));
}
