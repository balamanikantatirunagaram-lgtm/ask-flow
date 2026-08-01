import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY || '';
const supabase = createClient(supabaseUrl, supabaseSecretKey);

// Middleware to verify Supabase JWT
const authenticateUser = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }

  const token = authHeader.split(' ')[1];
  
  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) {
    console.error('Auth verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized', details: error?.message });
  }

  // Attach user to request
  (req as any).user = user;
  next();
};

const chatSchema = z.object({
  conversationId: z.string().uuid(),
  message: z.string().min(1),
});

app.post('/api/chat', authenticateUser, async (req: Request, res: Response) => {
  console.log('Received chat request body:', req.body);
  try {
    const { conversationId, message } = chatSchema.parse(req.body);
    const userId = (req as any).user.id;
    console.log('Parsed userId:', userId, 'conversationId:', conversationId);

    // 1. Verify the conversation belongs to the user
    console.log('Verifying conversation...');
    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .select('id')
      .eq('id', conversationId)
      .eq('user_id', userId)
      .single();

    console.log('Conversation verify result:', conversation, convError);

    if (convError || !conversation) {
      return res.status(404).json({ error: 'Conversation not found or access denied' });
    }

    // 2. Save user message to database
    const { error: userMsgError } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversationId,
        user_id: userId,
        role: 'user',
        content: message
      });

    if (userMsgError) {
      console.error('Error saving user message:', userMsgError);
      return res.status(500).json({ error: 'Failed to save message' });
    }

    // 3. Fetch previous messages for context
    const { data: prevMessages, error: fetchError } = await supabase
      .from('messages')
      .select('role, content')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(20);

    if (fetchError) {
      console.error('Error fetching history:', fetchError);
    }

    const contents = (prevMessages || []).map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }]
    }));

    // 4. Call Gemini API
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: contents,
    });

    const aiMessageContent = response.text || "I'm sorry, I couldn't generate a response.";

    // 5. Save AI message to database
    const { data: insertedAiMsg, error: aiMsgError } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversationId,
        user_id: userId,
        role: 'model',
        content: aiMessageContent
      })
      .select()
      .single();

    if (aiMsgError) {
      console.error('Error saving AI message:', aiMsgError);
      return res.status(500).json({ error: 'Failed to save AI response' });
    }

    res.json({ message: insertedAiMsg });
  } catch (error: any) {
    console.error('Chat error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: (error as any).errors });
    }
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

app.listen(port, () => {
  console.log(`Backend server running on http://localhost:${port}`);
});
