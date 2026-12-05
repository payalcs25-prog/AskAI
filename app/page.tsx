"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = {
  role: "user" | "assistant";
  content: string;
  timestamp?: number;
};

type Chat = {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
};

const STORAGE_KEY = "askai-chats";
const THEME_KEY = "askai-theme";

const suggestions = [
  { icon: "💡", title: "Explain a concept", text: "Explain artificial intelligence in simple words" },
  { icon: "💻", title: "Programming help", text: "Teach me the basics of Python programming" },
  { icon: "✍️", title: "Writing assistant", text: "Help me write a professional email" },
  { icon: "🌍", title: "General knowledge", text: "Tell me some interesting facts about space" },
];

function formatDate(timestamp: number) {
  return new Date(timestamp).toLocaleDateString();
}

function formatTime(timestamp?: number) {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const [darkMode, setDarkMode] = useState(false);
  const [compactMode, setCompactMode] = useState(false);
  const [assistantName, setAssistantName] = useState("AskAI");
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [renamingChatId, setRenamingChatId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const savedChats = localStorage.getItem(STORAGE_KEY);
      if (savedChats) {
        const parsed = JSON.parse(savedChats);
        if (Array.isArray(parsed)) setChats(parsed);
      }

      setDarkMode(localStorage.getItem(THEME_KEY) === "dark");
      setCompactMode(localStorage.getItem("askai-compact") === "true");
      setAssistantName(localStorage.getItem("askai-name") || "AskAI");
    } catch (err) {
      console.error("Unable to load saved settings:", err);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
    }
  }, [chats, isLoaded]);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem(THEME_KEY, darkMode ? "dark" : "light");
      localStorage.setItem("askai-compact", String(compactMode));
      localStorage.setItem("askai-name", assistantName);
    }
  }, [darkMode, compactMode, assistantName, isLoaded]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    function handleShortcuts(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }

      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "n") {
        event.preventDefault();
        newChat();
      }

      if (event.key === "Escape") {
        setMobileSidebarOpen(false);
        setProfileOpen(false);
        setRenamingChatId(null);
        setEditingIndex(null);
      }
    }

    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  });

  function updateChat(chatId: string, updatedMessages: Message[]) {
    setChats((previous) =>
      previous.map((chat) =>
        chat.id === chatId
          ? { ...chat, messages: updatedMessages, updatedAt: Date.now() }
          : chat
      )
    );
  }

  async function getAIResponse(history: Message[], chatId: string) {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Something went wrong.");
      }

      const finalMessages: Message[] = [
        ...history,
        {
          role: "assistant",
          content: data.message,
          timestamp: Date.now(),
        },
      ];

      setMessages(finalMessages);
      updateChat(chatId, finalMessages);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function sendMessage(text = input) {
    const value = text.trim();
    if (!value || loading || !isLoaded) return;

    const chatId = activeChatId || crypto.randomUUID();
    const existingChat = chats.find((chat) => chat.id === chatId);

    const updatedMessages: Message[] = [
      ...messages,
      { role: "user", content: value, timestamp: Date.now() },
    ];

    const updatedChat: Chat = {
      id: chatId,
      title: existingChat?.title || value.slice(0, 35),
      messages: updatedMessages,
      updatedAt: Date.now(),
    };

    setActiveChatId(chatId);
    setMessages(updatedMessages);
    setChats((previous) => [
      updatedChat,
      ...previous.filter((chat) => chat.id !== chatId),
    ]);

    setInput("");
    await getAIResponse(updatedMessages, chatId);
  }

  function newChat() {
    if (loading) return;

    setActiveChatId(null);
    setMessages([]);
    setInput("");
    setError("");
    setRenamingChatId(null);
    setEditingIndex(null);
    setMobileSidebarOpen(false);
    inputRef.current?.focus();
  }

  function openChat(chat: Chat) {
    if (loading) return;

    setActiveChatId(chat.id);
    setMessages(chat.messages);
    setInput("");
    setError("");
    setRenamingChatId(null);
    setEditingIndex(null);
    setMobileSidebarOpen(false);
  }

  function deleteChat(chatId: string) {
    if (loading && activeChatId === chatId) return;

    if (!window.confirm("Delete this conversation permanently?")) return;

    setChats((previous) => previous.filter((chat) => chat.id !== chatId));

    if (activeChatId === chatId) {
      setActiveChatId(null);
      setMessages([]);
      setInput("");
      setError("");
    }

    if (renamingChatId === chatId) setRenamingChatId(null);
  }

  function clearAllChats() {
    if (loading) return;

    if (!window.confirm("Are you sure you want to delete ALL conversations? This cannot be undone.")) {
      return;
    }

    setChats([]);
    setMessages([]);
    setActiveChatId(null);
    setInput("");
    setError("");
    setProfileOpen(false);
  }

  function startRename(chat: Chat) {
    setRenamingChatId(chat.id);
    setRenameTitle(chat.title);
  }

  function saveRename(chatId: string) {
    const title = renameTitle.trim();

    if (title) {
      setChats((previous) =>
        previous.map((chat) =>
          chat.id === chatId ? { ...chat, title } : chat
        )
      );
    }

    setRenamingChatId(null);
    setRenameTitle("");
  }

  function exportChat(chat: Chat) {
    const content = chat.messages
      .map((message) => {
        const speaker = message.role === "user" ? "You" : assistantName;
        return `${speaker}:\n${message.content}`;
      })
      .join("\n\n--------------------\n\n");

    const blob = new Blob([`${chat.title}\n\n${content}`], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${chat.title.replace(/[^a-z0-9]/gi, "_")}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copyMessage(content: string, index: number) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex(null), 1800);
    } catch {
      setError("Unable to copy. Please select and copy the text manually.");
    }
  }

  async function regenerateResponse() {
    if (loading || !activeChatId) return;

    const lastAssistantIndex = messages.map((m) => m.role).lastIndexOf("assistant");
    if (lastAssistantIndex < 0) return;

    const history = messages.slice(0, lastAssistantIndex);
    setMessages(history);
    updateChat(activeChatId, history);
    await getAIResponse(history, activeChatId);
  }

  async function editAndResend(index: number) {
    const value = editText.trim();
    if (!value || loading || !activeChatId) return;

    const history: Message[] = [
      ...messages.slice(0, index),
      { role: "user", content: value, timestamp: Date.now() },
    ];

    setMessages(history);
    updateChat(activeChatId, history);
    setEditingIndex(null);
    setEditText("");
    await getAIResponse(history, activeChatId);
  }

  const filteredChats = chats.filter((chat) =>
    chat.title.toLowerCase().includes(search.toLowerCase())
  );

  const pageBg = darkMode ? "bg-[#111318] text-gray-100" : "bg-[#f8f9fc] text-gray-900";
  const panelBg = darkMode ? "bg-[#1b1e27]" : "bg-white";
  const borderColor = darkMode ? "border-gray-700" : "border-gray-200";
  const mutedText = darkMode ? "text-gray-400" : "text-gray-500";
  const assistantBubble = darkMode
    ? "border border-gray-700 bg-[#242833] text-gray-100"
    : "border border-gray-200 bg-white text-gray-800";

  function Sidebar() {
    return (
      <aside className="flex h-full w-[270px] shrink-0 flex-col bg-[#171923] p-5 text-white">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-xl font-bold">
            A
          </div>
          <div>
            <h1 className="text-xl font-bold">{assistantName}</h1>
            <p className="text-xs text-gray-400">Your AI assistant</p>
          </div>
        </div>

        <button
          onClick={newChat}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm font-medium transition hover:bg-white/20 disabled:opacity-50"
        >
          <span className="text-lg">＋</span> New Chat
        </button>

        <div className="mt-7">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">
              Recent Chats
            </p>
            <span className="text-xs text-gray-500">{chats.length}</span>
          </div>

          <input
            ref={searchRef}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search chats... (Ctrl+K)"
            className="mb-4 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none placeholder:text-gray-500 focus:border-violet-400"
          />
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
          {filteredChats.length === 0 ? (
            <p className="px-2 text-xs text-gray-500">
              {search ? "No matching conversations." : "Your conversations will appear here."}
            </p>
          ) : (
            filteredChats.map((chat) => (
              <div
                key={chat.id}
                className={`rounded-lg ${
                  activeChatId === chat.id ? "bg-white/15" : "hover:bg-white/10"
                }`}
              >
                {renamingChatId === chat.id ? (
                  <input
                    autoFocus
                    value={renameTitle}
                    onChange={(event) => setRenameTitle(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") saveRename(chat.id);
                      if (event.key === "Escape") setRenamingChatId(null);
                    }}
                    onBlur={() => saveRename(chat.id)}
                    className="w-full rounded-md bg-white px-2 py-2 text-sm text-gray-900 outline-none"
                  />
                ) : (
                  <>
                    <button
                      onClick={() => openChat(chat)}
                      disabled={loading}
                      title={chat.title}
                      className="w-full truncate px-3 pt-3 text-left text-sm disabled:opacity-50"
                    >
                      💬 {chat.title}
                    </button>

                    <div className="flex items-center justify-between px-3 pb-2 pt-1">
                      <span className="text-[10px] text-gray-500">
                        {formatDate(chat.updatedAt)}
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => startRename(chat)}
                          title="Rename"
                          className="text-xs text-gray-400 hover:text-violet-300"
                        >
                          ✎
                        </button>
                        <button
                          onClick={() => exportChat(chat)}
                          title="Export conversation"
                          className="text-xs text-gray-400 hover:text-white"
                        >
                          ↓
                        </button>
                        <button
                          onClick={() => deleteChat(chat.id)}
                          disabled={loading && activeChatId === chat.id}
                          title="Delete"
                          className="text-xs text-gray-400 hover:text-red-400 disabled:opacity-30"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>

        <div className="relative mt-4 border-t border-white/10 pt-4">
          {profileOpen && (
            <div className="mb-3 space-y-3 rounded-xl border border-white/10 bg-[#222633] p-3">
              <label className="block text-xs text-gray-400">
                Assistant name
              </label>
              <input
                value={assistantName}
                maxLength={24}
                onChange={(event) => setAssistantName(event.target.value)}
                className="w-full rounded-lg bg-white px-2 py-2 text-sm text-gray-900 outline-none"
              />

              <label className="flex items-center justify-between text-xs text-gray-300">
                Compact chat bubbles
                <input
                  type="checkbox"
                  checked={compactMode}
                  onChange={(event) => setCompactMode(event.target.checked)}
                />
              </label>

              <button
                onClick={clearAllChats}
                className="w-full rounded-lg bg-red-500/15 px-3 py-2 text-left text-xs text-red-300 hover:bg-red-500/25"
              >
                Clear all chat history
              </button>
            </div>
          )}

          <button
            onClick={() => setProfileOpen((previous) => !previous)}
            className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-white/10"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-600">
              P
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">AskAI User</p>
              <p className="text-xs text-gray-400">Personal workspace</p>
            </div>
            <span className="text-gray-400">⚙</span>
          </button>

          <p className="mt-4 text-center text-xs text-gray-500">
            {assistantName} © 2026
          </p>
        </div>
      </aside>
    );
  }
    return (
    <main className={`flex h-screen overflow-hidden ${pageBg}`}>
      {/* Desktop sidebar */}
      <div className="hidden md:flex">
        <Sidebar />
      </div>

      {/* Mobile sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="h-full shadow-2xl">
            <Sidebar />
          </div>
          <button
            onClick={() => setMobileSidebarOpen(false)}
            className="flex-1 bg-black/50"
            aria-label="Close sidebar"
          />
        </div>
      )}

      <section className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className={`flex h-[72px] shrink-0 items-center justify-between border-b ${borderColor} ${panelBg} px-3 md:px-7`}>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="rounded-lg p-2 hover:bg-gray-500/10 md:hidden"
              aria-label="Open menu"
            >
              ☰
            </button>
            <div>
              <h2 className="font-semibold">{assistantName} Assistant</h2>
              <p className={`text-xs ${mutedText}`}>
                <span className="mr-1 text-green-500">●</span>
                General-purpose AI assistant
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setDarkMode((previous) => !previous)}
              className={`rounded-lg border ${borderColor} px-2 py-2 text-xs transition hover:opacity-75 sm:px-3 sm:text-sm`}
              title="Switch theme"
            >
              {darkMode ? "☀️ Light" : "🌙 Dark"}
            </button>

            <button
              onClick={newChat}
              disabled={loading}
              className={`rounded-lg border ${borderColor} px-2 py-2 text-xs transition hover:opacity-75 disabled:opacity-50 sm:px-3 sm:text-sm`}
            >
              ＋ New chat
            </button>
          </div>
        </header>

        {/* Messages */}
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="relative flex-1 overflow-y-auto px-4 py-8 md:px-10">
            {messages.length === 0 ? (
              <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center">
                <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-3xl shadow-lg shadow-violet-200">
                  ✨
                </div>

                <p className="mb-3 text-sm font-semibold text-violet-600">
                  YOUR INTELLIGENT ASSISTANT
                </p>

                <h1 className="mb-3 text-3xl font-bold tracking-tight md:text-5xl">
                  Hello! How can I
                  <br />
                  <span className="text-violet-600">help you today?</span>
                </h1>

                <p className={`mb-9 max-w-lg text-sm leading-7 md:text-base ${mutedText}`}>
                  Ask me anything. I can help you learn new concepts,
                  solve problems, write content and explore ideas.
                </p>

                <h3 className="mb-4 text-sm font-semibold">
                  Try asking me
                </h3>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {suggestions.map((item) => (
                    <button
                      key={item.title}
                      onClick={() => sendMessage(item.text)}
                      disabled={loading}
                      className={`rounded-2xl border ${borderColor} ${panelBg} p-4 text-left transition hover:border-violet-400 hover:shadow-md disabled:opacity-50`}
                    >
                      <span className="mb-3 block text-2xl">{item.icon}</span>
                      <span className="block text-sm font-semibold">{item.title}</span>
                      <span className={`mt-1 block text-xs leading-5 ${mutedText}`}>
                        {item.text}
                      </span>
                    </button>
                  ))}
                </div>

                <p className={`mt-7 text-xs ${mutedText}`}>
                  Tip: Press Ctrl + Shift + N to start a new chat.
                </p>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl space-y-7">
                {messages.map((message, index) => (
                  <div
                    key={index}
                    className={`flex gap-3 ${
                      message.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {message.role === "assistant" && (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
                        ✨
                      </div>
                    )}

                    <div className="max-w-[88%]">
                      {editingIndex === index ? (
                        <div className={`min-w-[240px] rounded-2xl border ${borderColor} ${panelBg} p-3`}>
                          <textarea
                            value={editText}
                            onChange={(event) => setEditText(event.target.value)}
                            rows={3}
                            className="w-full resize-y bg-transparent text-sm outline-none"
                          />
                          <div className="mt-2 flex justify-end gap-2">
                            <button
                              onClick={() => setEditingIndex(null)}
                              className="rounded-lg px-3 py-2 text-xs hover:bg-gray-500/10"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => editAndResend(index)}
                              disabled={!editText.trim() || loading}
                              className="rounded-lg bg-violet-600 px-3 py-2 text-xs text-white disabled:opacity-50"
                            >
                              Save and resend
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`rounded-2xl ${
                            compactMode ? "px-3 py-2" : "px-4 py-3"
                          } text-sm leading-7 ${
                            message.role === "user"
                              ? "whitespace-pre-wrap bg-violet-600 text-white"
                              : assistantBubble
                          }`}
                        >
                          {message.role === "assistant" ? (
                            <div className={`prose prose-sm max-w-none break-words prose-headings:font-semibold prose-a:text-violet-500 prose-pre:overflow-x-auto ${darkMode ? "prose-invert" : ""}`}>
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {message.content}
                              </ReactMarkdown>
                            </div>
                          ) : (
                            message.content
                          )}
                        </div>
                      )}

                      <div className={`mt-1 flex items-center gap-3 px-1 text-[10px] ${mutedText}`}>
                        <span>
                          {message.role === "user" ? "You" : assistantName}
                          {message.timestamp ? ` · ${formatTime(message.timestamp)}` : ""}
                        </span>

                        {message.role === "assistant" && (
                          <>
                            <button
                              onClick={() => copyMessage(message.content, index)}
                              className="hover:text-violet-500"
                            >
                              {copiedIndex === index ? "Copied!" : "Copy"}
                            </button>

                            {index === messages.map((m) => m.role).lastIndexOf("assistant") && (
                              <button
                                onClick={regenerateResponse}
                                disabled={loading}
                                className="hover:text-violet-500 disabled:opacity-30"
                              >
                                Regenerate
                              </button>
                            )}
                          </>
                        )}

                        {message.role === "user" && (
                          <button
                            onClick={() => {
                              setEditingIndex(index);
                              setEditText(message.content);
                            }}
                            disabled={loading}
                            className="hover:text-violet-500 disabled:opacity-30"
                          >
                            Edit
                          </button>
                        )}
                      </div>
                    </div>

                    {message.role === "user" && (
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${darkMode ? "bg-gray-700 text-white" : "bg-gray-200"}`}>
                        P
                      </div>
                    )}
                  </div>
                ))}

                {loading && (
                  <div className={`flex items-center gap-3 text-sm ${mutedText}`}>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white">
                      ✨
                    </div>
                    <span className="animate-pulse">
                      {assistantName} is thinking...
                    </span>
                    <span className="flex gap-1">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-violet-500" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-violet-500 [animation-delay:150ms]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-violet-500 [animation-delay:300ms]" />
                    </span>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            )}

            {error && (
              <div className="mx-auto mt-4 max-w-3xl rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
                <button
                  onClick={() => setError("")}
                  className="ml-3 font-semibold"
                >
                  Dismiss
                </button>
              </div>
            )}

            {messages.length > 0 && (
              <button
                onClick={() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" })}
                className="sticky bottom-2 left-1/2 mt-4 rounded-full border border-gray-300 bg-white px-4 py-2 text-xs text-gray-700 shadow-md"
              >
                ↓ Scroll to latest
              </button>
            )}
          </div>

          {/* Input */}
          <div className={`shrink-0 px-4 pb-5 pt-3 md:px-10 ${darkMode ? "bg-[#111318]" : "bg-[#f8f9fc]"}`}>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                sendMessage();
              }}
              className={`mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border ${borderColor} ${panelBg} p-3 shadow-lg focus-within:border-violet-400`}
            >
              <textarea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder={`Message ${assistantName}...`}
                rows={1}
                className={`max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-gray-400 ${darkMode ? "text-white" : "text-gray-900"}`}
              />

              {input.length > 0 && (
                <button
                  type="button"
                  onClick={() => setInput("")}
                  title="Clear message"
                  className={`h-10 px-2 text-sm ${mutedText} hover:text-violet-500`}
                >
                  ×
                </button>
              )}

              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-xl text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Send message"
              >
                ↑
              </button>
            </form>

            <div className={`mt-3 flex justify-center gap-4 text-center text-[11px] ${mutedText}`}>
              <span>Enter to send · Shift + Enter for a new line</span>
            </div>
            <p className={`mt-1 text-center text-[11px] ${mutedText}`}>
              {assistantName} can make mistakes. Verify important information.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}