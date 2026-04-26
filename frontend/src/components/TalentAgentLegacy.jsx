


 import React, { useEffect, useRef, useState } from "react";
import { 
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileText,
  FolderOpen,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";

import AnswerCard from "./AnswerCard";
import Documents from "./Documents";
import Landing from "./Landing";
import Status from "./Status";
import SystemOverview from "./SystemOverview";

const CONVERSATION_STORAGE_KEY = "talent_agent_conversation_id";

export default function TalentAgent({ authToken, authUser, onLogout }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isConversationLoading, setIsConversationLoading] = useState(false);
  const [isDeletingChat, setIsDeletingChat] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [isConversationsLoading, setIsConversationsLoading] = useState(false);
  const [conversationId, setConversationId] = useState(
    () => localStorage.getItem(CONVERSATION_STORAGE_KEY) || "",
  );
  const [documents, setDocuments] = useState({
    loaded: false,
    total_documents: 0,
    total_chunks: 0,
    sources: [],
    vector_backend: "unknown",
    embedding_model: "unknown",
    vector_db_path: "",
  });
  const [activeView, setActiveView] = useState("overview");

  const fileInputRef = useRef(null);
  const chatScrollRef = useRef(null);
  const conversationRequestRef = useRef(0);
  const latestConversationIdRef = useRef(conversationId);
  const baseUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");
  const apiUrl = `${baseUrl}/api`;
  const authHeaders = authToken
    ? {
        Authorization: `Bearer ${authToken}`,
      }
    : {};
  const hasDocuments = documents.total_documents > 0;
  const suggestedQuestions = [
    "Which licenses are mentioned in this document?",
    "Summarize the obligations described in the uploaded file.",
    "What sections seem most relevant to support or compliance review?",
  ];

  const showError = (message) => {
    setNotice("");
    setError(message);
  };

  const showNotice = (message) => {
    setError("");
    setNotice(message);
  };

  const loadDocuments = async () => {
    try {
      const res = await fetch(`${apiUrl}/documents`);
      if (!res.ok) {
        throw new Error("Failed to load document stats.");
      }

      const data = await res.json();
      setDocuments({
        loaded: true,
        total_documents: data.total_documents ?? 0,
        total_chunks: data.total_chunks ?? 0,
        sources: data.sources ?? [],
        vector_backend: data.vector_backend ?? "unknown",
        embedding_model: data.embedding_model ?? "unknown",
        vector_db_path: data.vector_db_path ?? "",
      });
    } catch (err) {
      setDocuments((current) => ({ ...current, loaded: true }));
      showError(err.message || "Unable to reach the backend.");
    }
  };

  const loadConversations = async () => {
    setIsConversationsLoading(true);
    try {
      const response = await fetch(`${apiUrl}/conversations`, {
        headers: authHeaders,
      });
      if (response.status === 401) {
        onLogout();
        return;
      }
      if (!response.ok) {
        throw new Error("Failed to load recent chats.");
      }

      const payload = await response.json();
      setConversations(payload || []);
    } catch (err) {
      showError(err.message || "Failed to load recent chats.");
    } finally {
      setIsConversationsLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
    loadConversations();
  }, []);

  useEffect(() => {
    latestConversationIdRef.current = conversationId;
  }, [conversationId]);

  useEffect(() => {
    if (conversationId) {
      localStorage.setItem(CONVERSATION_STORAGE_KEY, conversationId);
    } else {
      localStorage.removeItem(CONVERSATION_STORAGE_KEY);
    }
  }, [conversationId]);

  useEffect(() => {
    const requestId = ++conversationRequestRef.current;

    if (!conversationId) {
      setIsConversationLoading(false);
      return;
    }

    setIsConversationLoading(true);

    const loadConversation = async () => {
      try {
        const response = await fetch(`${apiUrl}/conversations/${conversationId}`, {
          headers: authHeaders,
        });
        if (requestId !== conversationRequestRef.current) {
          return;
        }
        if (response.status === 401) {
          onLogout();
          return;
        }
        if (response.status === 404) {
          setConversationId("");
          setMessages([]);
          showNotice("That chat is no longer available.");
          return;
        }
        if (!response.ok) {
          throw new Error("Failed to load saved conversation.");
        }

        const payload = await response.json();
        if (requestId !== conversationRequestRef.current) {
          return;
        }

        setMessages(
          (payload.messages || []).map((message) =>
            message.role === "assistant"
              ? {
                  role: "assistant",
                  ...message,
                  answer: message.answer ?? message.content ?? "",
                  content: message.content ?? message.answer ?? "",
                }
              : {
                  role: "user",
                  content: message.content ?? "",
                },
          ),
        );
      } catch (err) {
        if (requestId !== conversationRequestRef.current) {
          return;
        }
        showError(err.message || "Failed to load saved conversation.");
      } finally {
        if (requestId === conversationRequestRef.current) {
          setIsConversationLoading(false);
        }
      }
    };

    loadConversation();
  }, [conversationId, authToken]);

  useEffect(() => {
    const container = chatScrollRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, isSending]);

  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    setError("");
    setNotice("");
    setIsUploading(true);

    try {
      const fd = new FormData();
      fd.append("file", file);

      const response = await fetch(`${apiUrl}/upload`, {
        method: "POST",
        body: fd,
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.detail || "Upload failed.");
      }

      await loadDocuments();
      await loadConversations();
      setActiveView("documents");
      showNotice(`${file.name} uploaded and indexed.`);
    } catch (err) {
      showError(err.message || "Upload failed.");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const resetChatSession = (message = "") => {
    conversationRequestRef.current += 1;
    setMessages([]);
    setInput("");
    setConversationId("");
    if (message) {
      showNotice(message);
    } else {
      setError("");
      setNotice("");
    }
  };

  const switchConversation = (nextConversationId, message = "") => {
    conversationRequestRef.current += 1;
    setError("");
    if (message) {
      setNotice(message);
    }
    setMessages([]);
    setInput("");
    setConversationId(nextConversationId || "");
  };

  const handleNewChat = () => {
    switchConversation("", "Started a new chat.");
  };

  const handleSwitchConversation = (nextConversationId) => {
    if (!nextConversationId || nextConversationId === conversationId) {
      return;
    }
    switchConversation(nextConversationId);
  };

  const handleDeleteChat = async () => {
    if (!conversationId && messages.length === 0) {
      showNotice("There is no chat to delete.");
      return;
    }

    const confirmed = window.confirm(
      conversationId
        ? "Delete this chat and remove its saved history?"
        : "Clear this unsaved chat?",
    );
    if (!confirmed) {
      return;
    }

    if (!conversationId) {
      resetChatSession("Chat cleared.");
      return;
    }

    setIsDeletingChat(true);
    try {
      const currentConversationId = conversationId;
      const response = await fetch(`${apiUrl}/conversations/${currentConversationId}`, {
        method: "DELETE",
        headers: authHeaders,
      });

      if (response.status === 401) {
        onLogout();
        return;
      }
      if (!response.ok && response.status !== 404) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.detail || "Failed to delete chat.");
      }

      await loadConversations();
      if (latestConversationIdRef.current === currentConversationId) {
        resetChatSession("Chat deleted.");
      }
    } catch (err) {
      showError(err.message || "Failed to delete chat.");
    } finally {
      setIsDeletingChat(false);
    }
  };

  const ask = async () => {
    if (!input.trim() || isSending) {
      return;
    }

    const question = input.trim();
    const conversationHistory = messages
      .filter((message) => message.role === "user" || message.role === "assistant")
      .map((message) => ({
        role: message.role,
        content:
          message.role === "assistant"
            ? message.answer ?? message.content ?? ""
            : message.content ?? "",
      }))
      .filter((message) => message.content);

    setInput("");
    setError("");
    setNotice("");
    setIsSending(true);
    setMessages((current) => [...current, { role: "user", content: question }]);

    try {
      const response = await fetch(`${apiUrl}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({
          message: question,
          conversation_id: conversationId || null,
          conversation_history: conversationHistory,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (response.status === 401) {
        onLogout();
        return;
      }
      if (!response.ok) {
        throw new Error(payload.detail || "Question failed.");
      }

      if (payload.conversation_id) {
        setConversationId(payload.conversation_id);
      }

      setMessages((current) => [
        ...current,
        { role: "assistant", question, ...payload },
      ]);
      loadConversations();
    } catch (err) {
      showError(err.message || "Question failed.");
    } finally {
      setIsSending(false);
    }
  };

  const navigation = [
    { id: "overview", label: "Overview", icon: LayoutDashboard, helper: "Project snapshot" },
    { id: "chat", label: "Chat", icon: MessageSquare, helper: "Ask grounded questions" },
    { id: "documents", label: "Documents", icon: FileText, helper: "Indexed sources" },
    { id: "status", label: "Status", icon: Activity, helper: "System health" },
  ];

  const activeTitle =
    navigation.find((item) => item.id === activeView)?.label ?? "Overview";

  const recentConversations = conversations.slice(0, 8);

  return (
    <div className="flex min-h-screen bg-transparent text-zinc-50">
      <aside className="ui-fade-in hidden w-[292px] shrink-0 border-r border-white/10 bg-zinc-950/55 px-5 py-5 xl:flex xl:flex-col">
        <div className="ui-surface rounded-[20px] border border-white/10 bg-zinc-900/70 p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-[16px] bg-zinc-800 p-3 text-zinc-300">
              <Sparkles size={18} />
            </div>
            <div>
              <p className="text-lg font-semibold text-white">Talent Scouting Dashboard</p>
              <p className="text-sm text-zinc-400">Grounded support workspace</p>
            </div>
          </div>
        </div>

        <nav className="mt-6 space-y-2">
          {navigation.map(({ id, label, icon: Icon, helper }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                onClick={() => setActiveView(id)}
                className={`ui-press ui-focus w-full rounded-[18px] border px-4 py-3 text-left ${
                  active
                    ? "border-zinc-500/30 bg-zinc-800 text-white"
                    : "border-transparent bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`rounded-lg p-2 ${active ? "bg-zinc-700 text-zinc-100" : "bg-zinc-800 text-zinc-400"}`}>
                    <Icon size={17} />
                  </div>
                  <div>
                    <p className="font-medium">{label}</p>
                    <p className="text-xs text-zinc-500">{helper}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="ui-surface mt-6 rounded-[20px] border border-white/10 bg-zinc-900/70 p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-white">Recent chats</p>
              <p className="mt-1 text-xs text-zinc-500">
                Browse and reopen saved conversations
              </p>
            </div>
            <button
              onClick={handleNewChat}
              className="ui-press ui-focus inline-flex items-center gap-1 rounded-full border border-white/10 bg-zinc-800 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:border-emerald-400/30 hover:bg-zinc-700"
            >
              <Plus size={12} />
              New
            </button>
          </div>

          <div className="space-y-2">
            {isConversationsLoading && (
              <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-zinc-800 px-3 py-2 text-xs text-zinc-300">
                <Loader2 size={14} className="animate-spin" />
                Loading chats...
              </div>
            )}

            {!isConversationsLoading && recentConversations.length === 0 && (
              <div className="rounded-2xl border border-dashed border-white/10 bg-zinc-900/80 px-3 py-3 text-sm text-zinc-400">
                Your saved chats will appear here.
              </div>
            )}

            {!isConversationsLoading &&
              recentConversations.map((conversation) => {
                const active = conversation.id === conversationId;
                return (
                  <button
                    key={conversation.id}
                    onClick={() => {
                      setActiveView("chat");
                      handleSwitchConversation(conversation.id);
                    }}
                    className={`ui-press ui-focus w-full rounded-[16px] border px-3 py-3 text-left ${
                      active
                        ? "border-emerald-500/30 bg-emerald-500/10"
                        : "border-white/10 bg-zinc-900/80 hover:border-emerald-400/20 hover:bg-zinc-800"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className={`truncate text-sm font-medium ${active ? "text-emerald-100" : "text-zinc-100"}`}>
                          {conversation.title}
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                          {conversation.message_count} message{conversation.message_count === 1 ? "" : "s"}
                        </p>
                      </div>
                      <MessageSquare size={14} className={active ? "text-emerald-200" : "text-zinc-500"} />
                    </div>
                  </button>
                );
              })}
          </div>
        </div>

        <div className="ui-surface mt-6 rounded-[20px] border border-white/10 bg-zinc-900/70 p-4">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-[16px] bg-zinc-800 p-3 text-zinc-300">
              <FolderOpen size={18} />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Document readiness</p>
              <p className="text-xs text-zinc-500">
                {hasDocuments ? `${documents.total_documents} source${documents.total_documents === 1 ? "" : "s"} indexed` : "No documents yet"}
              </p>
            </div>
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="ui-press ui-focus inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isUploading}
          >
            {isUploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
            {isUploading ? "Uploading..." : "Upload document"}
          </button>
        </div>

        <div className="ui-surface mt-auto rounded-[20px] border border-white/10 bg-zinc-900/70 p-4">
          <div className="flex items-center gap-3">
            <Shield className="text-zinc-300" size={18} />
            <p className="text-sm font-semibold text-white">Grounding first</p>
          </div>
          <p className="mt-2 text-sm leading-6 text-zinc-300">
            Answers stay tied to retrieved evidence, confidence, and source snippets users can review quickly.
          </p>
        </div>
      </aside>

      <div className="ui-fade-in flex min-h-screen flex-1 flex-col">
        {error && (
          <div className="border-b border-red-500/20 bg-red-500/10 px-6 py-3 text-sm text-red-100">
            {error}
          </div>
        )}
        {notice && (
          <div className="border-b border-emerald-500/20 bg-emerald-500/10 px-6 py-3 text-sm text-emerald-100">
            {notice}
          </div>
        )}

        <header className="sticky top-0 z-10 border-b border-white/10 bg-zinc-950/70 px-5 py-4 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-zinc-500 xl:hidden">
                <Sparkles size={14} />
                Talent Scouting Dashboard
              </div>
              <h1 className="mt-1 text-2xl font-semibold text-white">{activeTitle}</h1>
              <p className="mt-1 text-sm text-zinc-400">
                {activeView === "overview" && "See what is indexed, what the system can do, and where to start."}
                {activeView === "chat" && "Ask grounded questions and inspect the supporting evidence behind each answer."}
                {activeView === "documents" && "Review the files and retrieval setup currently powering the assistant."}
                {activeView === "status" && "Monitor backend health and retrieval readiness."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl border border-white/10 bg-zinc-900 px-4 py-3 text-sm text-zinc-300">
                {authUser?.email}
              </div>
              <div className="rounded-2xl border border-white/10 bg-zinc-900 px-4 py-3 text-sm text-zinc-300">
                {hasDocuments ? (
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-300" />
                    {documents.total_documents} document{documents.total_documents === 1 ? "" : "s"} ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    <Upload size={16} className="text-emerald-300" />
                    Upload a document to begin
                  </span>
                )}
              </div>

              <button
                onClick={onLogout}
                className="ui-press ui-focus inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-zinc-900 px-4 py-3 text-sm font-medium text-white hover:border-emerald-400/30 hover:bg-zinc-800"
              >
                Logout
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="ui-press ui-focus inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-zinc-900 px-4 py-3 text-sm font-medium text-white hover:border-emerald-400/30 hover:bg-zinc-800"
                disabled={isUploading}
              >
                {isUploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                {isUploading ? "Uploading..." : "Upload"}
              </button>
            </div>
          </div>

          <div className="mx-auto mt-4 flex max-w-7xl gap-2 overflow-x-auto pb-1 xl:hidden">
            {navigation.map(({ id, label, icon: Icon }) => {
              const active = activeView === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveView(id)}
                  className={`ui-press ui-focus inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-sm ${
                    active
                      ? "border-zinc-500/30 bg-zinc-800 text-white"
                      : "border-white/10 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                  }`}
                >
                  <Icon size={15} />
                  {label}
                </button>
              );
            })}
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 py-6">
          {activeView === "overview" && (
            <div className="ui-rise-in space-y-6">
              <Landing
                onUpload={() => fileInputRef.current?.click()}
                documents={documents}
                onStartChat={() => setActiveView("chat")}
              />
              <SystemOverview documents={documents} />
            </div>
          )}

          {activeView === "documents" && (
            <Documents
              apiUrl={apiUrl}
              authHeaders={authHeaders}
              onUpload={() => fileInputRef.current?.click()}
              onDocumentsChanged={loadDocuments}
              onFeedback={showNotice}
              onError={showError}
            />
          )}
          {activeView === "status" && <Status baseUrl={baseUrl} />}

          {activeView === "chat" && (
            <div className="ui-rise-in flex min-h-[70vh] flex-1 flex-col overflow-hidden rounded-[24px] border border-white/10 bg-zinc-900/70">
              <div className="border-b border-white/10 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-white">Chat with your indexed knowledge base</h2>
                    <p className="mt-1 text-sm text-zinc-400">
                      Ask direct questions and inspect exactly which snippets support the answer.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="ui-pulse-soft rounded-2xl border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-zinc-300">
                      {hasDocuments ? `${documents.total_chunks} chunks searchable` : "No searchable chunks yet"}
                    </div>
                    <button
                      onClick={handleNewChat}
                      className="ui-press ui-focus inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-white/20 hover:bg-zinc-800"
                    >
                      <Plus size={14} />
                      New chat
                    </button>
                    <button
                      onClick={handleDeleteChat}
                      className="ui-press ui-focus inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-white/20 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
                      disabled={isDeletingChat}
                    >
                      {isDeletingChat ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                      Delete chat
                    </button>
                  </div>
                </div>
                <div className="mt-4 xl:hidden">
                  <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-zinc-500">
                    <Clock3 size={13} />
                    Recent chats
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                  {isConversationsLoading && (
                    <span className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-zinc-300">
                      <Loader2 size={14} className="animate-spin" />
                      Loading chats...
                    </span>
                  )}
                  {!isConversationsLoading && conversations.length === 0 && (
                    <span className="rounded-2xl border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-zinc-400">
                      No saved chats yet
                    </span>
                  )}
                  {!isConversationsLoading &&
                    conversations.map((conversation) => {
                      const active = conversation.id === conversationId;
                      return (
                        <button
                          key={conversation.id}
                          onClick={() => handleSwitchConversation(conversation.id)}
                          className={`ui-press ui-focus inline-flex max-w-[240px] items-center gap-2 rounded-2xl border px-3 py-2 text-left text-xs ${
                            active
                              ? "border-zinc-500/30 bg-zinc-800 text-white"
                              : "border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/20 hover:bg-zinc-800"
                          }`}
                        >
                          <MessageSquare size={13} className="shrink-0" />
                          <span className="truncate">{conversation.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div ref={chatScrollRef} className="flex-1 space-y-5 overflow-y-auto p-5">
                {messages.length === 0 && (
                  <div className="ui-surface mx-auto max-w-3xl rounded-[22px] border border-dashed border-white/10 bg-zinc-900/80 p-6 text-center">
                    <div className="mx-auto mb-4 inline-flex rounded-2xl bg-zinc-800 p-3 text-zinc-300">
                      {hasDocuments ? <Search size={20} /> : <MessageSquare size={20} />}
                    </div>
                    <h3 className="text-xl font-semibold text-white">
                      {isConversationLoading
                        ? "Restoring your conversation"
                        : !documents.loaded
                          ? "Preparing your workspace"
                          : hasDocuments
                            ? "Ask your first grounded question"
                            : "Upload a document to start chatting"}
                    </h3>
                    <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
                      {isConversationLoading
                        ? "Loading your saved conversation from the backend so you can continue where you left off."
                        : !documents.loaded
                          ? "We're loading document readiness and retrieval details so the workspace can guide you correctly."
                          : hasDocuments
                            ? "Questions work best when they are specific about the information you want to extract, compare, or summarize from the indexed documents."
                            : "Once a document is uploaded and indexed, Talent Scouting Dashboard will answer using retrieved evidence, confidence scoring, and source-backed snippets."}
                    </p>

                    {(isConversationLoading || !documents.loaded) && (
                      <div className="mt-6 flex items-center justify-center gap-3 text-sm text-zinc-300">
                        <Loader2 size={16} className="animate-spin text-emerald-300" />
                        {isConversationLoading ? "Loading saved conversation..." : "Loading document state..."}
                      </div>
                    )}

                    {hasDocuments && (
                      <div className="mt-6 grid gap-3 text-left md:grid-cols-3">
                        {suggestedQuestions.map((prompt) => (
                          <button
                            key={prompt}
                            onClick={() => setInput(prompt)}
                        className="ui-press ui-focus rounded-2xl border border-white/10 bg-zinc-900 px-4 py-4 text-sm leading-6 text-zinc-200 hover:border-white/20 hover:bg-zinc-800"
                          >
                            <span className="flex items-start justify-between gap-3">
                              <span>{prompt}</span>
                              <ArrowRight size={16} className="mt-1 shrink-0 text-zinc-400" />
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {documents.loaded && !hasDocuments && (
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="ui-press ui-focus mt-6 inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-100"
                      >
                        <Upload size={16} />
                        Upload a document
                      </button>
                    )}
                  </div>
                )}

                {messages.map((message, index) =>
                  message.role === "assistant" ? (
                    <AnswerCard key={index} {...message} />
                  ) : (
                    <div key={index} className="ui-rise-in ml-auto max-w-3xl rounded-[20px] border border-white/10 bg-zinc-800 px-4 py-3 text-sm leading-7 text-zinc-100 shadow-[0_10px_24px_rgba(0,0,0,0.16)]">
                      <p className="mb-1 text-[11px] uppercase tracking-[0.2em] text-zinc-400">You asked</p>
                      <p>{message.content}</p>
                    </div>
                  ),
                )}

                {isSending && (
                  <div className="ui-fade-in max-w-3xl rounded-[20px] border border-white/10 bg-zinc-900/80 px-4 py-3 text-sm text-zinc-300">
                    <div className="flex items-center gap-3">
                      <Loader2 size={16} className="animate-spin text-zinc-300" />
                      Retrieving evidence and drafting a grounded answer...
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-white/10 bg-zinc-950/60 p-4">
                <div className="flex flex-col gap-3 md:flex-row">
                  <div className="ui-focus flex-1 rounded-[20px] border border-white/10 bg-zinc-900 p-2">
                    <input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && ask()}
                      className="w-full bg-transparent px-3 py-3 text-sm text-white outline-none placeholder:text-zinc-500"
                      placeholder={
                        hasDocuments
                          ? "Ask a grounded question about your uploaded documents..."
                          : "Upload at least one document to enable chat..."
                      }
                      disabled={!documents.loaded || !hasDocuments || isSending || isConversationLoading}
                    />
                  </div>
                  <button
                    onClick={ask}
                    className="ui-press ui-focus inline-flex items-center justify-center gap-2 rounded-[20px] bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={!documents.loaded || !hasDocuments || isSending || isConversationLoading}
                  >
                    {isSending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                    Ask
                  </button>
                </div>
                <p className="mt-3 text-xs text-zinc-500">
                  Responses are generated from retrieved document context and may recommend escalation when evidence is weak.
                </p>
              </div>
            </div>
          )}
        </main>

        <input
          type="file"
          ref={fileInputRef}
          hidden
          accept=".txt,.md,.rst,.pdf,.docx,.json,.csv,.tsv,.html,.htm"
          onChange={upload}
        />
      </div>
    </div>
  );
}
