'use client';

import { useState, useRef, useEffect } from 'react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatSession {
  id: string;
  name: string;
  messages: Message[];
  schema: string;
  databaseType: string;
  createdAt: string;
}

export default function Home() {
  // Schema & Database
  const [schema, setSchema] = useState('');
  const [databaseType, setDatabaseType] = useState('PostgreSQL');
  const [showChat, setShowChat] = useState(false);

  // Chat
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  // Chat History
  const [chatHistory, setChatHistory] = useState<ChatSession[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load chat history from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('chatHistory');
    if (saved) {
      setChatHistory(JSON.parse(saved));
    }
  }, []);

  // Save chat history to localStorage
  useEffect(() => {
    if (chatHistory.length > 0) {
      localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
    }
  }, [chatHistory]);

  // Auto scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Handle Schema Upload
  const handleSchemaSubmit = () => {
    if (!schema.trim()) {
      alert('Please paste your schema');
      return;
    }

    const newChatId = Date.now().toString();
    const newChat: ChatSession = {
      id: newChatId,
      name: `Chat - ${new Date().toLocaleDateString()}`,
      messages: [],
      schema: schema,
      databaseType: databaseType,
      createdAt: new Date().toISOString(),
    };

    setChatHistory([newChat, ...chatHistory]);
    setCurrentChatId(newChatId);
    setMessages([]);
    setShowChat(true);
  };

  // Load old chat
  const loadChat = (chatId: string) => {
    const chat = chatHistory.find(c => c.id === chatId);
    if (chat) {
      setCurrentChatId(chatId);
      setMessages(chat.messages);
      setSchema(chat.schema);
      setDatabaseType(chat.databaseType);
      setShowChat(true);
    }
  };

  // Delete chat
  const deleteChat = (chatId: string) => {
    setChatHistory(chatHistory.filter(c => c.id !== chatId));
    if (currentChatId === chatId) {
      setShowChat(false);
      setMessages([]);
      setSchema('');
      setCurrentChatId(null);
    }
  };

  // New Chat - Same schema, clear messages
  const handleNewChat = () => {
    const newChatId = Date.now().toString();
    const newChat: ChatSession = {
      id: newChatId,
      name: `Chat - ${new Date().toLocaleDateString()}`,
      messages: [],
      schema: schema,
      databaseType: databaseType,
      createdAt: new Date().toISOString(),
    };

    setChatHistory([newChat, ...chatHistory]);
    setCurrentChatId(newChatId);
    setMessages([]);
    // Stays in chat, just clears messages
  };

  // Change Schema - Go back to upload screen
  const handleChangeSchema = () => {
    setShowChat(false);
    setMessages([]);
    setCurrentChatId(null);
  };

  // New Page - Complete fresh start
  const handleNewPage = () => {
    setShowChat(false);
    setMessages([]);
    setSchema('');
    setDatabaseType('PostgreSQL');
    setCurrentChatId(null);
    setInput('');
  };

  // Handle Send Message
  const handleSendMessage = async () => {
    if (!input.trim()) return;

    const userMessage = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setLoading(true);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, { role: 'user', content: userMessage }],
          schema: schema,
          databaseType: databaseType,
        }),
      });

      const data = await response.json();
      const aiMessage = data.reply;

      setMessages(prev => [...prev, { role: 'assistant', content: aiMessage }]);

      // Update chat in history
      setChatHistory(
        chatHistory.map(chat =>
          chat.id === currentChatId
            ? {
                ...chat,
                messages: [
                  ...chat.messages,
                  { role: 'user', content: userMessage },
                  { role: 'assistant', content: aiMessage },
                ],
              }
            : chat
        )
      );
    } catch (error) {
      console.error('Error:', error);
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: 'Error: Could not generate query. Please try again.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {!showChat ? (
        // ==================== UPLOAD SCREEN ====================
        <div className="flex items-center justify-center min-h-screen px-4">
          <div className="bg-white rounded-lg shadow-lg p-8 max-w-2xl w-full">
            <h1 className="text-4xl font-bold text-gray-800 mb-2">SQL Query Generator</h1>
            <p className="text-gray-600 mb-8">Ask questions in plain English, get SQL queries back</p>

            <div className="space-y-6">
              {/* Database Type Selection */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-3">
                  Choose Your Database Type
                </label>
                <div className="flex gap-2 flex-wrap">
                  {['PostgreSQL', 'MySQL', 'SQL Server', 'Oracle', 'BigQuery'].map(db => (
                    <button
                      key={db}
                      onClick={() => setDatabaseType(db)}
                      className={`px-4 py-2 rounded-lg font-medium transition ${
                        databaseType === db
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                      }`}
                    >
                      {db}
                    </button>
                  ))}
                </div>
              </div>

              {/* Schema Input */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Paste Your Database Schema
                </label>
                <textarea
                  value={schema}
                  onChange={(e) => setSchema(e.target.value)}
                  placeholder="CREATE TABLE employees (
  id INT PRIMARY KEY,
  name VARCHAR(100),
  salary DECIMAL(10,2)
);

CREATE TABLE departments (
  id INT PRIMARY KEY,
  name VARCHAR(100)
);"
                  className="w-full h-48 p-3 border-2 border-gray-300 rounded-lg font-mono text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              {/* Submit Button */}
              <button
                onClick={handleSchemaSubmit}
                className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition"
              >
                Load Schema & Start Chatting
              </button>
            </div>
          </div>
        </div>
      ) : (
        // ==================== CHAT SCREEN ====================
        <div className="flex h-screen">
          {/* ========== LEFT PANEL - SCHEMA ========== */}
          <div className="w-1/3 bg-white border-r border-gray-300 p-6 overflow-y-auto flex flex-col">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Schema</h2>

            {/* Database Type Selector */}
            <div className="mb-6">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Database Type
              </label>
              <select
                value={databaseType}
                onChange={(e) => setDatabaseType(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
              >
                {['PostgreSQL', 'MySQL', 'SQL Server', 'Oracle', 'BigQuery'].map(db => (
                  <option key={db} value={db}>
                    {db}
                  </option>
                ))}
              </select>
            </div>

            {/* Schema Display */}
            <div className="bg-gray-50 p-4 rounded-lg mb-6 flex-1 overflow-y-auto border border-gray-200">
              <p className="text-xs font-semibold text-gray-600 mb-2 uppercase">Current Schema:</p>
              <pre className="text-xs text-gray-700 whitespace-pre-wrap break-words font-mono leading-relaxed">
                {schema || '(No schema loaded)'}
              </pre>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2">
              <button
                onClick={handleNewChat}
                className="w-full bg-green-500 text-white py-2 rounded-lg font-semibold hover:bg-green-600 transition"
              >
                New Chat
              </button>
              <button
                onClick={handleChangeSchema}
                className="w-full bg-orange-500 text-white py-2 rounded-lg font-semibold hover:bg-orange-600 transition"
              >
                Change Schema
              </button>
              <button
                onClick={handleNewPage}
                className="w-full bg-purple-500 text-white py-2 rounded-lg font-semibold hover:bg-purple-600 transition"
              >
                New Page
              </button>
            </div>
          </div>

          {/* ========== RIGHT PANEL - CHAT ========== */}
          <div className="w-2/3 flex flex-col bg-gray-50">
            {/* ===== TOP - CHAT HISTORY ===== */}
            <div className="bg-white border-b border-gray-300 p-4 max-h-24 overflow-y-auto">
              <p className="text-xs font-semibold text-gray-600 mb-2 uppercase">Chat History:</p>
              <div className="flex gap-2 overflow-x-auto">
                {chatHistory.length === 0 ? (
                  <p className="text-xs text-gray-500">No chats yet</p>
                ) : (
                  chatHistory.map(chat => (
                    <div
                      key={chat.id}
                      className={`flex items-center gap-2 px-3 py-1 rounded-lg cursor-pointer transition whitespace-nowrap ${
                        currentChatId === chat.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                      }`}
                    >
                      <span
                        onClick={() => loadChat(chat.id)}
                        className="text-xs"
                      >
                        {chat.name}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteChat(chat.id);
                        }}
                        className="text-xs hover:text-red-500 ml-1"
                        title="Delete chat"
                      >
                        ✕
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* ===== MIDDLE - MESSAGES ===== */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {messages.length === 0 ? (
                <div className="text-center text-gray-500 mt-8">
                  <p className="text-lg font-semibold">Start chatting!</p>
                  <p className="text-sm mt-2">Ask questions about your database</p>
                  <p className="text-xs mt-3 text-gray-400">
                    Example: "Get all employees from HR department"
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-md px-4 py-2 rounded-lg ${
                        msg.role === 'user'
                          ? 'bg-blue-600 text-white rounded-br-none'
                          : 'bg-white text-gray-800 border border-gray-300 rounded-bl-none'
                      }`}
                    >
                      <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                    </div>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            {/* ===== BOTTOM - INPUT ===== */}
            <div className="bg-white border-t border-gray-300 p-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && !loading) {
                      handleSendMessage();
                    }
                  }}
                  placeholder="Ask me anything about your database..."
                  className="flex-1 p-3 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  disabled={loading}
                />
                <button
                  onClick={handleSendMessage}
                  disabled={loading}
                  className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition disabled:opacity-50"
                >
                  {loading ? '...' : 'Send'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}