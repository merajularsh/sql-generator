"use client";
import { useState, useRef, useEffect } from "react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const DATABASE_TYPES = [
  "PostgreSQL",
  "MySQL",
  "SQL Server",
  "Oracle",
  "BigQuery",
];

// Function to extract table names and columns from schema
function extractTablesFromSchema(schema: string): {
  tableName: string;
  columns: string[];
}[] {
  const tables: { tableName: string; columns: string[] }[] = [];
  
  // Match all CREATE TABLE statements
  const tableRegex =
    /CREATE\s+TABLE\s+(\w+)\s*\(([\s\S]*?)\);/gi;
  let match;

  while ((match = tableRegex.exec(schema)) !== null) {
    const tableName = match[1];
    const tableContent = match[2];

    // Extract column names (first word before space or parenthesis)
    const columnRegex = /(\w+)\s+(?:INT|VARCHAR|DECIMAL|DATE|TEXT)/gi;
    const columns: string[] = [];
    let colMatch;

    while ((colMatch = columnRegex.exec(tableContent)) !== null) {
      columns.push(colMatch[1]);
    }

    if (columns.length > 0) {
      tables.push({ tableName, columns });
    }
  }

  return tables;
}

// Function to generate smart example questions based on schema
function generateExampleQuestions(schema: string): string[] {
  const tables = extractTablesFromSchema(schema);

  if (tables.length === 0) {
    return [
      "Get all records from the main table",
      "Show top 10 records sorted by ID",
      "Find records matching specific criteria",
      "Calculate summary statistics",
    ];
  }

  const questions: string[] = [];

  // Generate questions based on detected tables
  if (tables.length >= 1) {
    const firstTable = tables[0];
    questions.push(
      `Get all ${firstTable.tableName} records`
    );

    if (firstTable.columns.includes("salary") ||
        firstTable.columns.includes("Salary") ||
        firstTable.columns.includes("amount") ||
        firstTable.columns.includes("Amount")) {
      questions.push(
        `Show top 10 ${firstTable.tableName} by highest salary`
      );
    }

    if (
      firstTable.columns.includes("name") ||
      firstTable.columns.includes("Name")
    ) {
      questions.push(
        `Search ${firstTable.tableName} by name`
      );
    }
  }

  if (tables.length >= 2) {
    const table1 = tables[0].tableName;
    const table2 = tables[1].tableName;
    questions.push(
      `Get ${table1} with their ${table2} details`
    );
  }

  if (tables.length >= 3) {
    questions.push(
      `Join multiple tables and show related records`
    );
  }

  // Ensure we always have 4 suggestions
  while (questions.length < 4) {
    questions.push(
      `Get filtered ${tables[0]?.tableName || "data"} with conditions`
    );
  }

  return questions.slice(0, 4);
}

export default function Home() {
  const [schema, setSchema] = useState("");
  const [databaseType, setDatabaseType] = useState("PostgreSQL");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [schemaSubmitted, setSchemaSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exampleQuestions, setExampleQuestions] = useState<string[]>([
    "Get all records",
    "Show top records",
    "Filter by criteria",
    "Calculate summary",
  ]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function handleSchemaSubmit() {
    if (!schema.trim()) {
      alert("Please paste your schema");
      return;
    }
    // Generate dynamic example questions based on schema
    const dynamicQuestions = generateExampleQuestions(schema);
    setExampleQuestions(dynamicQuestions);
    setSchemaSubmitted(true);
  }

  async function sendMessage() {
    if (!input.trim() || loading || !schemaSubmitted) return;

    const userMessage: Message = { role: "user", content: input };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages,
          schema,
          databaseType,
        }),
      });

      const data = await res.json();

      if (data.error) {
        setMessages([
          ...newMessages,
          {
            role: "assistant",
            content: `Error: ${data.error}`,
          },
        ]);
      } else {
        setMessages([
          ...newMessages,
          {
            role: "assistant",
            content: data.reply,
          },
        ]);
      }
    } catch (err) {
      setMessages([
        ...newMessages,
        {
          role: "assistant",
          content: "Connection error. Try again.",
        },
      ]);
    }
    setLoading(false);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  async function copyToClipboard(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (!schemaSubmitted) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 p-4 sm:p-8">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-4xl sm:text-5xl font-bold mb-2 text-gray-900">
              SQL Query Generator
            </h1>
            <p className="text-gray-600 text-lg">
              Ask questions in plain English, get SQL queries back
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8 border border-gray-200">
            <div className="mb-6">
              <label className="block text-sm font-semibold text-gray-900 mb-3">
                Choose Your Database Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {DATABASE_TYPES.map((db) => (
                  <button
                    key={db}
                    onClick={() => setDatabaseType(db)}
                    className={`px-3 py-2 rounded-lg font-medium text-sm transition ${
                      databaseType === db
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    {db}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-semibold text-gray-900 mb-3">
                Paste Your Database Schema
              </label>
              <p className="text-xs text-gray-500 mb-2">
                Paste your CREATE TABLE statements here
              </p>
              <textarea
                value={schema}
                onChange={(e) => setSchema(e.target.value)}
                placeholder={`Example:
CREATE TABLE customers (
  customer_id INT PRIMARY KEY,
  name VARCHAR(100),
  country VARCHAR(50),
  email VARCHAR(100)
);

CREATE TABLE orders (
  order_id INT PRIMARY KEY,
  customer_id INT,
  amount DECIMAL(10,2),
  date DATE
);`}
                className="w-full p-4 border-2 border-gray-300 rounded-lg h-64 font-mono text-sm focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>

            <button
              onClick={handleSchemaSubmit}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3 rounded-lg font-semibold hover:from-blue-700 hover:to-indigo-700 transition"
            >
              Load Schema & Start Chatting
            </button>

            <div className="mt-8 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-xs font-semibold text-blue-900 mb-2">
                💡 EXAMPLE SCHEMA
              </p>
              <code className="text-xs text-blue-800 whitespace-pre-wrap">
{`CREATE TABLE customers (
  id INT PRIMARY KEY,
  name VARCHAR(100),
  country VARCHAR(50),
  total_spent DECIMAL(10,2)
);

CREATE TABLE orders (
  id INT PRIMARY KEY,
  customer_id INT,
  amount DECIMAL(10,2)
);`}
              </code>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-col h-screen bg-gradient-to-br from-blue-50 to-indigo-50">
      {/* Header */}
      <header className="border-b bg-white p-4 flex items-center justify-between shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            SQL Query Generator
          </h1>
          <p className="text-xs text-gray-500">
            Database: {databaseType}
          </p>
        </div>
        <button
          onClick={() => {
            setSchemaSubmitted(false);
            setInput("");
          }}
          className="text-sm bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-lg transition"
        >
          Change Schema
        </button>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-3xl mx-auto space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-12">
              <div className="text-5xl mb-4">📊</div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">
                What SQL queries do you need?
              </h2>
              <p className="text-gray-600 mb-8 max-w-lg mx-auto">
                Ask me anything about your database. I'll generate the exact
                SQL query you need in your chosen dialect.
              </p>
              <div className="grid sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
                {exampleQuestions.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => setInput(q)}
                    className="text-left text-sm p-3 bg-white border-2 border-gray-200 rounded-lg hover:border-blue-400 hover:shadow-sm transition"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-2xl px-4 py-3 rounded-2xl ${
                  msg.role === "user"
                    ? "bg-blue-600 text-white"
                    : "bg-white border-2 border-gray-200 shadow-sm"
                }`}
              >
                <div className="text-sm whitespace-pre-wrap leading-relaxed font-mono">
                  {msg.content}
                </div>
                {msg.role === "assistant" && msg.content.startsWith("SELECT") && (
                  <button
                    onClick={() => copyToClipboard(msg.content)}
                    className="mt-2 text-xs bg-gray-200 hover:bg-gray-300 text-gray-800 px-2 py-1 rounded"
                  >
                    {copied ? "✓ Copied!" : "Copy Query"}
                  </button>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="max-w-2xl px-4 py-3 rounded-2xl bg-white border-2 border-gray-200">
                <div className="flex gap-2">
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></span>
                  <span
                    className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                    style={{ animationDelay: "0.15s" }}
                  ></span>
                  <span
                    className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                    style={{ animationDelay: "0.3s" }}
                  ></span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className="border-t bg-white p-4 sm:p-6 shadow-lg">
        <div className="max-w-3xl mx-auto">
          <div className="flex gap-3 items-end">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything about your database..."
              className="flex-1 p-4 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none text-sm"
              rows={2}
              disabled={loading}
            />
            <button
              onClick={sendMessage}
              disabled={loading || !input.trim()}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-6 py-4 rounded-lg font-semibold transition self-end"
            >
              Send
            </button>
          </div>
          <p className="text-xs text-gray-500 text-center mt-3">
            Powered by Claude AI
          </p>
        </div>
      </div>
    </main>
  );
}