import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../components/AuthProvider';
import { Send, Plus, Loader2, Bot, User as UserIcon, MessageSquare } from 'lucide-react';

type Message = {
  id: string;
  role: 'user' | 'model';
  content: string;
};

type Conversation = {
  id: string;
  title: string;
  created_at: string;
};

export const Chatbot = () => {
  const { user, session } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  useEffect(() => {
    if (user) {
      fetchConversations();
    }
  }, [user]);

  useEffect(() => {
    if (conversationId) {
      fetchMessages(conversationId);
    } else {
      setMessages([]);
    }
  }, [conversationId]);

  const fetchConversations = async () => {
    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .eq('user_id', user?.id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setConversations(data);
      if (data.length > 0 && !conversationId) {
        setConversationId(data[0].id);
      }
    }
  };

  const fetchMessages = async (convId: string) => {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true });

    if (!error && data) {
      setMessages(data as Message[]);
    }
  };

  const handleNewChat = () => {
    setConversationId(null);
    setMessages([]);
    setInput('');
  };

  const createConversation = async () => {
    const { data, error } = await supabase
      .from('conversations')
      .insert({ user_id: user?.id, title: 'New Chat' })
      .select()
      .single();

    if (error) {
      console.error('Error creating conversation:', error);
      return null;
    }
    
    // Add to local state
    setConversations((prev) => [data, ...prev]);
    return data.id;
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !session) return;

    const currentInput = input;
    setInput('');
    
    // Optimistic UI update for user message
    const tempUserMsg: Message = { id: Date.now().toString(), role: 'user', content: currentInput };
    setMessages((prev) => [...prev, tempUserMsg]);
    setLoading(true);

    try {
      let currentConvId = conversationId;
      if (!currentConvId) {
        currentConvId = await createConversation();
        setConversationId(currentConvId);
      }

      if (!currentConvId) throw new Error('Failed to get conversation ID');

      const response = await fetch('http://localhost:3002/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          conversationId: currentConvId,
          message: currentInput
        })
      });

      if (!response.ok) {
        const err = await response.json();
        console.error('Backend error:', err);
        throw new Error('Failed to fetch from backend');
      }

      const data = await response.json();
      setMessages((prev) => [...prev, data.message]);

    } catch (error) {
      console.error('Error sending message:', error);
      // Remove optimistic message if failed (optional, simplified here)
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full bg-white relative">
      {/* History Sidebar */}
      <div className="w-64 border-r border-gray-100 bg-gray-50 flex flex-col hidden lg:flex">
        <div className="p-4 border-b border-gray-100">
          <button
            onClick={handleNewChat}
            className="flex items-center gap-2 w-full justify-center text-sm font-medium text-white bg-primary hover:bg-primary-dark transition-colors px-4 py-2.5 rounded-lg"
          >
            <Plus size={18} />
            New Chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {conversations.map((conv) => (
            <button
              key={conv.id}
              onClick={() => setConversationId(conv.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm flex items-center gap-3 transition-colors truncate ${
                conversationId === conv.id 
                  ? 'bg-primary/10 text-primary-dark font-medium' 
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <MessageSquare size={16} className="shrink-0" />
              <span className="truncate">{conv.title}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col relative h-full">
        {/* Chat Header */}
        <div className="absolute top-0 left-0 right-0 h-16 border-b border-gray-100 bg-white/80 backdrop-blur-md z-10 flex items-center justify-between px-6">
          <h2 className="font-semibold text-gray-800">AskFlow Assistant</h2>
          <button
            onClick={handleNewChat}
            className="lg:hidden flex items-center gap-2 text-sm font-medium text-primary hover:text-primary-dark transition-colors bg-primary/10 px-4 py-2 rounded-lg"
          >
            <Plus size={16} />
            New Chat
          </button>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto pt-24 pb-32 px-4 md:px-12 w-full max-w-4xl mx-auto flex flex-col gap-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-60">
              <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mb-4 text-gray-400">
                <Bot size={32} />
              </div>
              <h3 className="text-xl font-medium text-gray-900 mb-2">How can I help you today?</h3>
              <p className="text-gray-500 max-w-sm">Ask me anything, from code to creative writing, or just have a chat.</p>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`flex gap-4 max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                    msg.role === 'user' ? 'bg-primary text-white' : 'bg-gradient-to-br from-green-400 to-emerald-600 text-white'
                  }`}>
                    {msg.role === 'user' ? <UserIcon size={16} /> : <Bot size={16} />}
                  </div>
                  <div className={`px-5 py-3.5 rounded-2xl ${
                    msg.role === 'user' 
                      ? 'bg-primary text-white rounded-tr-sm' 
                      : 'bg-gray-100 text-gray-800 rounded-tl-sm'
                  }`}>
                    <p className="whitespace-pre-wrap leading-relaxed text-[15px]">{msg.content}</p>
                  </div>
                </div>
              </div>
            ))
          )}
          
          {loading && (
            <div className="flex justify-start">
              <div className="flex gap-4 max-w-[85%]">
                <div className="shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center mt-1 text-white">
                  <Bot size={16} />
                </div>
                <div className="px-5 py-3.5 bg-gray-100 rounded-2xl rounded-tl-sm flex items-center">
                  <Loader2 size={20} className="text-gray-400 animate-spin" />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6 bg-gradient-to-t from-white via-white to-transparent">
          <div className="max-w-3xl mx-auto relative">
            <form onSubmit={sendMessage} className="relative shadow-lg rounded-2xl border border-gray-200 bg-white overflow-hidden flex items-end focus-within:ring-2 focus-within:ring-primary/20 transition-shadow">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage(e as any);
                  }
                }}
                placeholder="Message AskFlow AI..."
                className="w-full max-h-48 py-4 pl-4 pr-14 outline-none resize-none bg-transparent"
                rows={1}
                style={{ minHeight: '60px' }}
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="absolute right-3 bottom-3 p-2 bg-primary text-white rounded-xl hover:bg-primary-dark disabled:opacity-50 disabled:bg-gray-300 disabled:text-gray-500 transition-colors"
              >
                <Send size={18} />
              </button>
            </form>
            <div className="text-center mt-2">
              <p className="text-[11px] text-gray-400">AskFlow AI can make mistakes. Verify important information.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
