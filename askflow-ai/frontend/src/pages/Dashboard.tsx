import { useEffect, useState } from 'react';
import { useAuth } from '../components/AuthProvider';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import { MessageSquarePlus, MessageSquare } from 'lucide-react';

export const Dashboard = () => {
  const { user } = useAuth();
  const [totalConversations, setTotalConversations] = useState(0);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchConversations = async () => {
      if (!user) return;
      const { count, error } = await supabase
        .from('conversations')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);
        
      if (!error && count !== null) {
        setTotalConversations(count);
      }
      setLoading(false);
    };

    fetchConversations();
  }, [user]);

  const handleStartChat = () => {
    navigate('/chat');
  };

  return (
    <div className="p-8 max-w-5xl mx-auto w-full">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Welcome back, {user?.user_metadata?.full_name?.split(' ')[0] || 'User'}! 👋
        </h1>
        <p className="text-gray-500 mt-2 text-lg">What would you like to explore today?</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Total Conversations Card */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between h-48 transition-transform hover:-translate-y-1 duration-300">
          <div>
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mb-4">
              <MessageSquare size={24} />
            </div>
            <h3 className="text-gray-500 font-medium">Total AI Conversations</h3>
          </div>
          <div className="text-4xl font-bold text-gray-900">
            {loading ? <span className="animate-pulse bg-gray-200 h-10 w-16 block rounded"></span> : totalConversations}
          </div>
        </div>

        {/* Start New Chat Card */}
        <div 
          onClick={handleStartChat}
          className="bg-gradient-to-br from-primary to-primary-dark p-6 rounded-2xl shadow-sm border border-transparent flex flex-col justify-between h-48 cursor-pointer transition-transform hover:-translate-y-1 duration-300 group"
        >
          <div>
            <div className="w-12 h-12 bg-white/20 text-white rounded-xl flex items-center justify-center mb-4">
              <MessageSquarePlus size={24} />
            </div>
            <h3 className="text-blue-100 font-medium">Ask something new</h3>
          </div>
          <div className="flex items-center justify-between text-white">
            <span className="text-xl font-bold">Start New Chat</span>
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </div>
        </div>
      </div>
    </div>
  );
};
