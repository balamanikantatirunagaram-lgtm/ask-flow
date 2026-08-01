"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const genai_1 = require("@google/genai");
const supabase_js_1 = require("@supabase/supabase-js");
const zod_1 = require("zod");
dotenv_1.default.config();
const app = (0, express_1.default)();
const port = process.env.PORT || 3001;
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// Initialize Supabase Admin Client
const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = (0, supabase_js_1.createClient)(supabaseUrl, supabaseServiceRoleKey);
// Initialize Gemini Client
const ai = new genai_1.GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
// Middleware to verify Supabase JWT
const authenticateUser = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing or invalid authorization header' });
    }
    const token = authHeader.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) {
        return res.status(401).json({ error: 'Unauthorized', details: error?.message });
    }
    // Attach user to request
    req.user = user;
    next();
};
const chatSchema = zod_1.z.object({
    conversationId: zod_1.z.string().uuid(),
    message: zod_1.z.string().min(1),
});
app.post('/api/chat', authenticateUser, async (req, res) => {
    try {
        const { conversationId, message } = chatSchema.parse(req.body);
        const userId = req.user.id;
        // 1. Verify the conversation belongs to the user
        const { data: conversation, error: convError } = await supabase
            .from('conversations')
            .select('id')
            .eq('id', conversationId)
            .eq('user_id', userId)
            .single();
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
        // Add current message (already saved but needed for the API call if we don't rely on the fetched ones)
        // Wait, since we just inserted it, it might be in prevMessages if the fetch happened right after.
        // Let's ensure it's correct. Actually, `prevMessages` includes the user message we just inserted.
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
    }
    catch (error) {
        console.error('Chat error:', error);
        if (error instanceof zod_1.z.ZodError) {
            return res.status(400).json({ error: 'Validation error', details: error.errors });
        }
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
});
app.listen(port, () => {
    console.log(`Backend server running on http://localhost:${port}`);
});
