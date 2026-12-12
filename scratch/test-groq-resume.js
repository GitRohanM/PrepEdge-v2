require('dotenv').config();
const { ChatGroq } = require('@langchain/groq');

async function test() {
  console.log('Testing Groq connection...');
  console.log('API Key present:', !!process.env.GROQ_API_KEY);
  
  const model = new ChatGroq({
    apiKey: process.env.GROQ_API_KEY,
    model: 'llama-3.3-70b-versatile',
    temperature: 0.3,
  });

  try {
    const res = await model.invoke('Hello! Respond with one word "success".');
    console.log('Response:', res.content);
  } catch (err) {
    console.error('Groq test failed:', err);
  }
}

test();
