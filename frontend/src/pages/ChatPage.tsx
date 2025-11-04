import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Loader2, MessageCircle, Sparkles, User as UserIcon } from 'lucide-react';
import { useSocket } from '../hooks/useSocket';
import { chatService } from '../lib/chat';
import { authService } from '../lib/auth';
import { shopService } from '../lib/shop';
import { userService } from '../lib/user';
import type { Conversation, Message, Shop, User } from '../types';
import { toast } from 'sonner';

export function ChatPage() {
  const [searchParams] = useSearchParams();
  const user = authService.getCurrentUser();
  const seller = shopService.getCurrentSeller();
  const currentUser = user || seller; // Support both user and seller
  const socket = useSocket();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [shops, setShops] = useState<{ [key: number]: Shop }>({});
  const [users, setUsers] = useState<{ [key: number]: User }>({});
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);

  useEffect(() => {
    // Load conversations for users or sellers
    if (user) {
      loadUserConversations();
    } else if (seller) {
      loadSellerConversations();
    } else {
      setLoading(false);
      // Check if we have conversationId in URL but no user/seller - might need to redirect
      const conversationId = searchParams.get('conversationId');
      if (conversationId) {
        console.warn('ConversationId in URL but user/seller not logged in');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, seller?.id, searchParams]);

  const loadMessages = useCallback(async () => {
    if (!selectedConversation) return;
    try {
      console.log('Loading messages for conversation:', selectedConversation.id);
      const data = await chatService.getMessages(selectedConversation.id);
      console.log('Loaded messages:', data);
      setMessages(data || []);
    } catch (error: any) {
      console.error('Error loading messages:', error);
      toast.error(error.response?.data?.message || 'Failed to load messages');
      setMessages([]);
    }
  }, [selectedConversation?.id]);

  const handleReceiveMessage = useCallback((message: Message) => {
    if (message.conversationId === selectedConversation?.id) {
      setMessages((prev) => {
        // First, check if message with this ID already exists (real message from server)
        const existingById = prev.find(m => m.id && m.id === message.id);
        if (existingById) {
          // Already have this exact message, don't add duplicate
          return prev;
        }
        
        // Check for optimistic message (no ID, same text and sender, recent timestamp)
        const optimisticIndex = prev.findIndex(m => 
          !m.id && 
          m.text === message.text && 
          m.sender === message.sender &&
          Math.abs(new Date(m.createdAt).getTime() - new Date(message.createdAt).getTime()) < 3000
        );
        
        if (optimisticIndex !== -1) {
          // Replace optimistic message with real one
          const newMessages = [...prev];
          newMessages[optimisticIndex] = message;
          return newMessages;
        }
        
        // New message, add it
        return [...prev, message];
      });
    }
    // Update conversation list with new message
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === message.conversationId
          ? { ...conv, lastMessage: message.text, lastMessageId: message.id }
          : conv
      )
    );
  }, [selectedConversation?.id]);

  useEffect(() => {
    if (!socket || !selectedConversation) return;

    // Load messages and join conversation room
    loadMessages();
    socket.emit('join-conversation', String(selectedConversation.id));
    
    const messageHandler = (message: Message) => {
      handleReceiveMessage(message);
    };
    
    const errorHandler = (error: any) => {
      console.error('Socket error:', error);
      toast.error(error.message || 'Connection error occurred');
    };
    
    socket.on('receive-message', messageHandler);
    socket.on('error', errorHandler);
    
    return () => {
      socket.off('receive-message', messageHandler);
      socket.off('error', errorHandler);
    };
  }, [selectedConversation?.id, socket, handleReceiveMessage, loadMessages]);

  useEffect(() => {
    scrollToBottom();
    
    // Mark conversation as read when messages are loaded
    if (selectedConversation && messages.length > 0) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.id) {
        chatService.markConversationAsRead(selectedConversation.id, lastMessage.id);
      }
    }
  }, [messages, selectedConversation]);

  const loadUserConversations = async () => {
    if (!user) return;
    try {
      setLoading(true);
      setError(null);
      console.log('Loading conversations for user:', user.id);
      
      // Safety timeout for conversation loading
      const timeoutId = setTimeout(() => {
        console.warn('Loading conversations timeout reached');
        setLoading(false);
        setError('Loading conversations took too long. Please refresh the page.');
      }, 15000); // 15 second timeout
      
      const data = await chatService.getUserConversations(user.id);
      clearTimeout(timeoutId); // Clear timeout on success
      console.log('Loaded conversations:', data);
      setConversations(data || []);
      setLoading(false); // Set loading to false when conversations load successfully
      
      // Load shop info for each conversation
      const shopPromises = (data || []).map(async (conv) => {
        try {
          const shop = await shopService.getShopInfo(conv.sellerId);
          return { [conv.sellerId]: shop };
        } catch {
          return {};
        }
      });
      const shopData = await Promise.all(shopPromises);
      setShops(Object.assign({}, ...shopData));

      // Check if we have a conversationId in URL params and select it
      const conversationId = searchParams.get('conversationId');
      console.log('Looking for conversationId in URL:', conversationId);
      if (conversationId) {
        const convIdNum = Number(conversationId);
        const conv = data.find(c => {
          const cId = typeof c.id === 'string' ? Number(c.id) : c.id;
          return cId === convIdNum;
        });
        console.log('Found conversation:', conv);
        if (conv) {
          setSelectedConversation(conv);
        } else {
          // If conversation not found, try to fetch it directly or show error
          console.warn(`Conversation ${conversationId} not found in user's conversations. Retrying...`);
          // Reload conversations one more time in case it was just created
          setTimeout(async () => {
            try {
              console.log('Retrying conversation load...');
              const retryData = await chatService.getUserConversations(user.id);
              console.log('Retry loaded conversations:', retryData);
              setConversations(retryData);
              const retryConv = retryData.find(c => {
                const cId = typeof c.id === 'string' ? Number(c.id) : c.id;
                return cId === convIdNum;
              });
              if (retryConv) {
                console.log('Found conversation on retry:', retryConv);
                setSelectedConversation(retryConv);
              } else {
                console.error('Conversation still not found after retry');
                toast.error('Conversation not found. Please try again.');
                // Still show the conversations list so user can manually select
              }
            } catch (err) {
              console.error('Error retrying conversation load:', err);
              toast.error('Failed to load conversation');
            }
          }, 1000); // Increased delay to 1 second
        }
      }
    } catch (error: any) {
      console.error('Error loading conversations:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to load conversations';
      console.error('Setting error state:', errorMessage);
      toast.error(errorMessage);
      setError(errorMessage);
      setConversations([]);
      setLoading(false);
    }
  };

  const loadSellerConversations = async () => {
    if (!seller) return;
    try {
      setLoading(true);
      setError(null);
      
      // Safety timeout for conversation loading
      const timeoutId = setTimeout(() => {
        console.warn('Loading conversations timeout reached');
        setLoading(false);
        setError('Loading conversations took too long. Please refresh the page.');
      }, 15000); // 15 second timeout
      
      const data = await chatService.getSellerConversations(seller.id);
      clearTimeout(timeoutId); // Clear timeout on success
      setConversations(data || []);
      setLoading(false); // Set loading to false when conversations load successfully
      
      // Load user info for each conversation
      const userPromises = (data || []).map(async (conv) => {
        try {
          const userInfo = await userService.getUserInfo(conv.userId);
          return { [conv.userId]: userInfo };
        } catch {
          return {};
        }
      });
      const userData = await Promise.all(userPromises);
      setUsers(Object.assign({}, ...userData));

      // Check if we have a conversationId in URL params and select it
      const conversationId = searchParams.get('conversationId');
      if (conversationId) {
        const conv = data.find(c => c.id === Number(conversationId));
        if (conv) {
          setSelectedConversation(conv);
        } else {
          // If conversation not found, try to fetch it directly or show error
          console.warn(`Conversation ${conversationId} not found in seller's conversations`);
          // Reload conversations one more time in case it was just created
          setTimeout(async () => {
            try {
              const retryData = await chatService.getSellerConversations(seller.id);
              setConversations(retryData);
              const retryConv = retryData.find(c => c.id === Number(conversationId));
              if (retryConv) {
                setSelectedConversation(retryConv);
              } else {
                toast.error('Conversation not found. Please try again.');
              }
            } catch (err) {
              console.error('Error retrying conversation load:', err);
            }
          }, 500);
        }
      }
    } catch (error: any) {
      console.error('Error loading seller conversations:', error);
      const errorMessage = error.response?.data?.message || 'Failed to load conversations';
      toast.error(errorMessage);
      setError(errorMessage);
      setConversations([]);
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Prevent double submission
    if (sendingRef.current) {
      return;
    }
    
    if (!newMessage.trim()) {
      return;
    }
    
    if (!selectedConversation) {
      toast.error('Please select a conversation');
      return;
    }
    
    if (!socket) {
      toast.error('Connection not available. Please refresh the page.');
      return;
    }
    
    if (!user && !seller) {
      toast.error('Please log in to send messages');
      return;
    }

    const messageText = newMessage.trim();
    setNewMessage(''); // Clear input immediately for better UX
    sendingRef.current = true; // Mark as sending

    try {
      const senderId = user ? user.id : seller!.id;
      const messageData = {
        conversationId: Number(selectedConversation.id),
        sender: Number(senderId),
        text: messageText,
      };

      // Verify socket is connected
      if (!socket.connected) {
        toast.error('Connection lost. Please refresh the page.');
        setNewMessage(messageText);
        sendingRef.current = false;
        return;
      }

      socket.emit('send-message', messageData);
      
      // Optimistically add message to UI (will be confirmed by socket response)
      // Use null as ID so it can be detected as optimistic
      const optimisticMessage = {
        id: null as any, // No ID for optimistic messages
        conversationId: selectedConversation.id,
        sender: senderId,
        text: messageText,
        images: null,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticMessage]);
      
      // Reset sending flag after a short delay to allow the socket response
      setTimeout(() => {
        sendingRef.current = false;
      }, 1000);
      
    } catch (error: any) {
      console.error('Error sending message:', error);
      toast.error('Failed to send message');
      // Restore message text if sending failed
      setNewMessage(messageText);
      sendingRef.current = false;
    }
  };

  const scrollToBottom = () => {
    // Only scroll within the messages container, not the whole page
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    } else if (messagesEndRef.current) {
      // Fallback: try to find parent container
      const container = messagesEndRef.current.closest('.overflow-y-auto');
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    }
  };

  const getShopName = (sellerId: number) => {
    return shops[sellerId]?.name || `Shop ${sellerId}`;
  };

  const getUserName = (userId: number) => {
    return users[userId]?.name || `User ${userId}`;
  };

  // Early return if not authenticated
  if (!user && !seller) {
    return (
      <div className="min-h-screen bg-background-light dark:bg-background-dark flex items-center justify-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="text-center"
        >
          <MessageCircle className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Not logged in</h3>
          <p className="text-gray-600 dark:text-gray-400">Please login to view messages</p>
        </motion.div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background-light dark:bg-background-dark flex items-center justify-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="text-center"
        >
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading conversations...</p>
        </motion.div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background-light dark:bg-background-dark flex items-center justify-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="text-center"
        >
          <MessageCircle className="h-16 w-16 text-red-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Error loading conversations</h3>
          <p className="text-gray-600 dark:text-gray-400">{error}</p>
        </motion.div>
      </div>
    );
  }

  // Debug logging
  console.log('ChatPage render - loading:', loading, 'error:', error, 'conversations:', conversations.length, 'selected:', selectedConversation?.id);

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark">
      <div className="container py-12 px-4">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-5xl font-bold mb-2 gradient-text flex items-center gap-3">
            <MessageCircle className="h-10 w-10 text-primary" />
            Messages
          </h1>
          <p className="text-lg text-muted-foreground">
            {user ? 'Chat with sellers directly' : seller ? 'Chat with your customers' : 'Messages'}
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[700px]">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-1 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-xl"
          >
            <div className="p-6 border-b border-gray-200 dark:border-gray-700 bg-primary/10">
              <h2 className="font-bold text-lg gradient-text flex items-center gap-2">
                <MessageCircle className="h-5 w-5 text-primary" />
                Conversations
              </h2>
            </div>
            <div className="overflow-y-auto h-[calc(100%-80px)]">
              {conversations.length === 0 ? (
                <div className="p-8 text-center">
                  <Sparkles className="h-12 w-12 text-primary/40 mx-auto mb-4" />
                  <p className="text-sm text-muted-foreground">No conversations yet</p>
                </div>
              ) : (
                conversations.map((conv) => (
                  <motion.button
                    key={conv.id}
                    onClick={() => setSelectedConversation(conv)}
                    whileHover={{ x: 5 }}
                    whileTap={{ scale: 0.98 }}
                    className={`w-full p-4 text-left border-b border-gray-200 dark:border-gray-700 hover:bg-primary/10 transition-colors ${
                      selectedConversation?.id === conv.id ? 'bg-primary/20' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-bold text-primary">
                        {user ? getShopName(conv.sellerId) : getUserName(conv.userId)}
                      </p>
                      {conv.order && (
                        <span className="text-xs bg-primary/20 text-primary px-2 py-1 rounded-full font-semibold">
                          Order #{conv.order.id}
                        </span>
                      )}
                    </div>
                    {conv.lastMessage && (
                      <p className="text-sm text-gray-600 dark:text-gray-400 truncate mt-1">{conv.lastMessage}</p>
                    )}
                  </motion.button>
                ))
              )}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 flex flex-col shadow-xl overflow-hidden"
          >
            {selectedConversation ? (
              <>
                <div className="p-6 border-b border-gray-200 dark:border-gray-700 bg-primary/10">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-white dark:bg-gray-800 rounded-full">
                        <UserIcon className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h2 className="font-bold text-xl gradient-text">
                          {user ? getShopName(selectedConversation.sellerId) : getUserName(selectedConversation.userId)}
                        </h2>
                        {selectedConversation.order && (
                          <div className="mt-1 flex items-center gap-2 text-sm">
                            <span className="text-gray-600 dark:text-gray-400">Regarding:</span>
                            <span className="font-semibold text-primary">Order #{selectedConversation.order.id}</span>
                            <span className="text-gray-600 dark:text-gray-400">•</span>
                            <span className="text-gray-600 dark:text-gray-400">${(Number(selectedConversation.order.totalPrice) || 0).toFixed(2)}</span>
                            <span className="px-2 py-0.5 bg-primary/20 text-primary rounded text-xs font-medium">
                              {selectedConversation.order.status}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-6 space-y-4 bg-background-light dark:bg-background-dark">
                  <AnimatePresence>
                    {messages.map((message) => {
                      const isMe = user ? message.sender === user.id : (seller ? message.sender === seller.id : false);
                      return (
                        <motion.div
                          key={message.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[70%] rounded-xl p-4 shadow-lg ${
                              isMe
                                ? 'bg-primary text-white'
                                : 'bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700'
                            }`}
                          >
                            {message.text && <p className="text-sm leading-relaxed">{message.text}</p>}
                            {message.images && (
                              <img
                                src={`http://localhost:3000/uploads/${message.images}`}
                                alt="Message"
                                className="mt-3 rounded-xl max-w-full shadow-md"
                              />
                            )}
                            <p className={`text-xs mt-2 ${isMe ? 'text-white/70' : 'text-muted-foreground'}`}>
                              {new Date(message.createdAt).toLocaleTimeString()}
                            </p>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                  <div ref={messagesEndRef} />
                </div>
                <form 
                  onSubmit={handleSendMessage} 
                  className="p-6 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex gap-3"
                  noValidate
                >
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        e.stopPropagation();
                        // Trigger form submission
                        const form = e.currentTarget.closest('form');
                        if (form && !sendingRef.current) {
                          form.requestSubmit();
                        }
                      }
                    }}
                    placeholder="Type a message..."
                    className="flex-1 px-4 py-4 border-2 border-primary/20 rounded-lg focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                    autoComplete="off"
                  />
                  <motion.button
                    type="submit"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="bg-primary text-background-dark px-8 py-4 rounded-lg hover:bg-opacity-90 transition-all"
                    disabled={!newMessage.trim() || !socket}
                  >
                    <Send className="h-5 w-5" />
                  </motion.button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center"
                >
                  <div className="inline-block p-8 bg-primary/10 rounded-full mb-6">
                    <MessageCircle className="h-16 w-16 text-primary" />
                  </div>
                  <p className="text-xl text-muted-foreground font-semibold">Select a conversation to start chatting</p>
                </motion.div>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}

