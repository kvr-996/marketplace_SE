import api from './api';
import type { Conversation, Message } from '../types';

const LAST_READ_KEY = 'chat_last_read';

export const chatService = {
  // Get last read message ID for a conversation
  getLastReadMessageId(conversationId: number): number | null {
    try {
      const data = JSON.parse(localStorage.getItem(LAST_READ_KEY) || '{}');
      return data[conversationId] || null;
    } catch {
      return null;
    }
  },

  // Mark conversation as read (save last message ID)
  markConversationAsRead(conversationId: number, lastMessageId: number): void {
    try {
      const data = JSON.parse(localStorage.getItem(LAST_READ_KEY) || '{}');
      data[conversationId] = lastMessageId;
      localStorage.setItem(LAST_READ_KEY, JSON.stringify(data));
      window.dispatchEvent(new Event('unreadMessagesChanged'));
    } catch {
      // Ignore errors
    }
  },

  // Count unread messages for a conversation
  countUnreadMessages(conversation: Conversation, messages: Message[], currentUserId: number): number {
    const lastReadId = this.getLastReadMessageId(conversation.id);
    if (!lastReadId) {
      // If never read, count all messages not from current user
      return messages.filter(m => m.sender !== currentUserId).length;
    }
    // Count messages after last read ID that are not from current user
    const lastReadIndex = messages.findIndex(m => m.id === lastReadId);
    if (lastReadIndex === -1) {
      // Last read message not found, count all unread
      return messages.filter(m => m.sender !== currentUserId).length;
    }
    return messages.slice(lastReadIndex + 1).filter(m => m.sender !== currentUserId).length;
  },
  async createConversation(groupTitle: string, userId: number, sellerId: number, orderId?: number): Promise<Conversation> {
    const response = await api.post('/conversation/create-new-conversation', {
      groupTitle,
      userId,
      sellerId,
      orderId,
    });
    return response.data.conversation;
  },

  async getUserConversations(userId: number): Promise<Conversation[]> {
    const response = await api.get(`/conversation/get-all-conversation-user/${userId}`);
    return response.data.conversations || [];
  },

  async getSellerConversations(sellerId: number): Promise<Conversation[]> {
    try {
      const response = await api.get(`/conversation/get-all-conversation-seller/${sellerId}`);
      return response.data.conversations || [];
    } catch (error: any) {
      console.error('getSellerConversations error:', error);
      console.error('Error response:', error.response);
      console.error('Error message:', error.message);
      
      // If it's a network error (no response), throw it with more context
      if (!error.response) {
        throw new Error(`Network error: Unable to reach server. Make sure the backend is running on http://localhost:3000. ${error.message}`);
      }
      
      // Re-throw to let the caller handle it
      throw error;
    }
  },

  async getMessages(conversationId: number): Promise<Message[]> {
    const response = await api.get(`/message/get-all-messages/${conversationId}`);
    return response.data.messages || [];
  },

  async createMessage(conversationId: number, sender: number, text: string, images?: File): Promise<Message> {
    const formData = new FormData();
    formData.append('conversationId', conversationId.toString());
    formData.append('sender', sender.toString());
    formData.append('text', text);
    if (images) {
      formData.append('images', images);
    }

    const response = await api.post('/message/create-new-message', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.message;
  },
};


