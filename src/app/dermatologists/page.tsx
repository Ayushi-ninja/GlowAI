"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { MessageCircle, Search, Star, CheckCircle, User } from "lucide-react";
import RealtimeChat from "@/components/realtime/RealtimeChat";

interface Dermatologist {
  id: string;
  name: string;
  credentials: string;
  specialization: string[];
  experience_years: number;
  rating: number;
  consultation_fee: number;
  bio: string;
  languages: string[];
  available_today: boolean;
  response_time: string;
}

interface ConsultationRequest {
  id: string;
  dermatologist_id: string;
  dermatologist_name?: string;
  preferred_slot: string;
  concern: string;
  status: string;
  created_at: string;
}

interface QAThread {
  id: string;
  title: string;
  content: string;
  category: string;
  status: 'open' | 'answered' | 'closed';
  created_at: string;
  answered_at?: string;
  dermatologist?: {
    name: string;
    credentials: string;
  };
  answer?: {
    content: string;
    created_at: string;
  };
  upvotes: number;
  user_upvoted: boolean;
}

export default function DermatologistsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'qa' | 'consult'>('qa');
  const [threads, setThreads] = useState<QAThread[]>([]);
  const [dermatologists, setDermatologists] = useState<Dermatologist[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRequest[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showAskForm, setShowAskForm] = useState(false);
  const [newQuestion, setNewQuestion] = useState({ title: '', content: '', category: 'general' });
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState("");
  const [answerSaving, setAnswerSaving] = useState(false);
  const [bookingDerm, setBookingDerm] = useState<Dermatologist | null>(null);
  const [bookingForm, setBookingForm] = useState({
    preferred_slot: "",
    concern: "",
    notes: "",
  });
  const [bookingStatus, setBookingStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [bookingMessage, setBookingMessage] = useState("");

  const submitBooking = async () => {
    if (!bookingDerm) return;
    setBookingStatus("loading");
    setBookingMessage("");
    try {
      const res = await fetch("/api/dermatologists/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dermatologist_id: bookingDerm.id,
          dermatologist_name: bookingDerm.name,
          preferred_slot: bookingForm.preferred_slot,
          concern: bookingForm.concern,
          notes: bookingForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Booking failed");
      setBookingStatus("done");
      setBookingMessage(data.message || "Request submitted.");
      setBookingForm({ preferred_slot: "", concern: "", notes: "" });
      if (data.request?.id) {
        setConsultations((prev) => [data.request, ...prev]);
        setActiveRoomId(`consult-${data.request.id}`);
        setActiveTab("consult");
      }
    } catch (err) {
      setBookingStatus("error");
      setBookingMessage(err instanceof Error ? err.message : "Booking failed");
    }
  };

  const categories = [
    { value: 'all', label: 'All Categories' },
    { value: 'acne', label: 'Acne & Breakouts' },
    { value: 'aging', label: 'Anti-Aging' },
    { value: 'sensitivity', label: 'Sensitive Skin' },
    { value: 'pigmentation', label: 'Pigmentation' },
    { value: 'routine', label: 'Skincare Routine' },
    { value: 'products', label: 'Product Questions' },
    { value: 'general', label: 'General Advice' },
  ];

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/pro');
      return;
    }

    if (user) {
      fetchData();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, router]);

  const fetchData = async () => {
    try {
      // Check if user is Pro
      const profileResponse = await fetch('/api/user/profile');
      const profileData = profileResponse.ok ? await profileResponse.json() : null;
      
      if (!profileData?.profile?.is_pro) {
        router.push('/pro');
        return;
      }

      const [threadsResponse, dermsResponse, consultsResponse] = await Promise.all([
        fetch('/api/dermatologists/qa'),
        fetch('/api/dermatologists'),
        fetch('/api/dermatologists/consultations'),
      ]);

      if (threadsResponse.ok) {
        const threadsData = await threadsResponse.json();
        setThreads(threadsData.threads || []);
      }

      if (dermsResponse.ok) {
        const dermsData = await dermsResponse.json();
        setDermatologists(dermsData.dermatologists || []);
      }

      if (consultsResponse.ok) {
        const consultsData = await consultsResponse.json();
        const requests = consultsData.requests || [];
        setConsultations(requests);
        if (requests[0]?.id && !activeRoomId) {
          setActiveRoomId(`consult-${requests[0].id}`);
        }
      }

    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitQuestion = async () => {
    if (!newQuestion.title.trim() || !newQuestion.content.trim()) return;

    try {
      const response = await fetch('/api/dermatologists/qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newQuestion),
      });

      if (response.ok) {
        setShowAskForm(false);
        setNewQuestion({ title: '', content: '', category: 'general' });
        fetchData(); // Refresh threads
      }
    } catch (error) {
      console.error('Error submitting question:', error);
    }
  };

  const handleUpvote = async (threadId: string) => {
    try {
      const response = await fetch(`/api/dermatologists/qa/${threadId}/upvote`, {
        method: 'POST',
      });

      if (response.ok) {
        setThreads(prev => prev.map(thread => 
          thread.id === threadId 
            ? { 
                ...thread, 
                upvotes: thread.user_upvoted ? thread.upvotes - 1 : thread.upvotes + 1,
                user_upvoted: !thread.user_upvoted
              }
            : thread
        ));
      }
    } catch (error) {
      console.error('Error upvoting question:', error);
    }
  };

  const submitAnswer = async (threadId: string) => {
    if (answerDraft.trim().length < 10) return;
    setAnswerSaving(true);
    try {
      const res = await fetch(`/api/dermatologists/qa/${threadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer: answerDraft.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save answer");
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, ...data.thread } : t))
      );
      setAnsweringId(null);
      setAnswerDraft("");
    } catch (err) {
      console.error(err);
    } finally {
      setAnswerSaving(false);
    }
  };

  const filteredThreads = threads.filter(thread => {
    const matchesSearch = thread.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         thread.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || thread.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4"></div>
          <p className="text-muted">Loading dermatologist services...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-display text-4xl text-charcoal mb-2">
            Dermatologist Q&A
          </h1>
          <p className="text-muted">
            Get expert advice from certified dermatologists. Exclusive for Glow Pro members.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex space-x-1 mb-8 bg-white rounded-card border border-rose-light p-1">
          <button
            type="button"
            onClick={() => setActiveTab('qa')}
            className={`flex-1 py-3 px-6 rounded-xl font-medium transition-colors ${
              activeTab === 'qa'
                ? 'bg-rose text-inverse'
                : 'text-muted hover:text-charcoal'
            }`}
          >
            Q&A Forum
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('consult')}
            className={`flex-1 py-3 px-6 rounded-xl font-medium transition-colors ${
              activeTab === 'consult'
                ? 'bg-rose text-inverse'
                : 'text-muted hover:text-charcoal'
            }`}
          >
            Book Consultation
          </button>
        </div>

        {activeTab === 'qa' ? (
          <div className="space-y-6">
            {/* Search and Filters */}
            <div className="bg-white rounded-card border border-rose-light p-6">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-muted" />
                  <input
                    type="text"
                    placeholder="Search questions..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose"
                  />
                </div>
                
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-4 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose"
                >
                  {categories.map(cat => (
                    <option key={cat.value} value={cat.value}>{cat.label}</option>
                  ))}
                </select>

                <Button
                  onClick={() => setShowAskForm(true)}
                  className="flex items-center space-x-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Ask Question</span>
                </Button>
              </div>
            </div>

            {/* Ask Question Form Modal */}
            {showAskForm && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-card p-8 max-w-2xl w-full mx-6">
                  <h2 className="font-display text-2xl text-charcoal mb-4">Ask a Dermatologist</h2>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-charcoal mb-2">Question Title</label>
                      <input
                        type="text"
                        value={newQuestion.title}
                        onChange={(e) => setNewQuestion(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="Brief summary of your question"
                        className="w-full px-4 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-charcoal mb-2">Category</label>
                      <select
                        value={newQuestion.category}
                        onChange={(e) => setNewQuestion(prev => ({ ...prev, category: e.target.value }))}
                        className="w-full px-4 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose"
                      >
                        {categories.slice(1).map(cat => (
                          <option key={cat.value} value={cat.value}>{cat.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-charcoal mb-2">Detailed Question</label>
                      <textarea
                        value={newQuestion.content}
                        onChange={(e) => setNewQuestion(prev => ({ ...prev, content: e.target.value }))}
                        placeholder="Describe your skin concerns, current routine, products used, and any specific questions..."
                        rows={4}
                        className="w-full px-4 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose resize-none"
                      />
                    </div>
                  </div>

                  <div className="flex space-x-3 mt-6">
                    <Button variant="outline" onClick={() => setShowAskForm(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleSubmitQuestion} disabled={!newQuestion.title.trim() || !newQuestion.content.trim()}>
                      Submit Question
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Q&A Threads */}
            <div className="space-y-4">
              {filteredThreads.length === 0 ? (
                <div className="bg-white rounded-card border border-rose-light p-8 text-center">
                  <MessageCircle className="w-12 h-12 text-rose mx-auto mb-4" />
                  <h3 className="font-display text-xl text-charcoal mb-2">No questions found</h3>
                  <p className="text-muted mb-4">
                    {searchQuery || selectedCategory !== 'all' 
                      ? 'Try adjusting your search or filters' 
                      : 'Be the first to ask a question!'}
                  </p>
                  {!searchQuery && selectedCategory === 'all' && (
                    <Button onClick={() => setShowAskForm(true)}>
                      Ask Your First Question
                    </Button>
                  )}
                </div>
              ) : (
                filteredThreads.map((thread) => (
                  <div key={thread.id} className="bg-white rounded-card border border-rose-light p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="font-medium text-charcoal text-lg mb-2">{thread.title}</h3>
                        <p className="text-muted line-clamp-2">{thread.content}</p>
                      </div>
                      <div className="flex items-center space-x-2 ml-4">
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          thread.status === 'answered' ? 'bg-sage-light text-sage' :
                          thread.status === 'closed' ? 'bg-rose-light text-rose' :
                          'bg-gold text-inverse'
                        }`}>
                          {thread.status}
                        </span>
                      </div>
                    </div>

                    {thread.answer && (
                      <div className="bg-cream rounded-xl p-4 mb-4">
                        <div className="flex items-center space-x-2 mb-2">
                          <User className="w-4 h-4 text-rose" />
                          <span className="font-medium text-charcoal">
                            Dr. {thread.dermatologist?.name || "GlowAI Expert"}
                          </span>
                          <span className="text-sm text-muted">
                            {thread.dermatologist?.credentials}
                          </span>
                        </div>
                        <p className="text-charcoal">{thread.answer.content}</p>
                      </div>
                    )}

                    {!thread.answer && thread.status === "open" && (
                      <div className="mb-4">
                        {answeringId === thread.id ? (
                          <div className="space-y-2 rounded-xl border border-rose-light bg-cream p-4">
                            <textarea
                              rows={4}
                              value={answerDraft}
                              onChange={(e) => setAnswerDraft(e.target.value)}
                              placeholder="Write a helpful expert answer…"
                              className="w-full rounded-xl border border-rose-light px-3 py-2 text-sm"
                            />
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                disabled={answerSaving || answerDraft.trim().length < 10}
                                onClick={() => void submitAnswer(thread.id)}
                              >
                                {answerSaving ? "Saving…" : "Post answer"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setAnsweringId(null);
                                  setAnswerDraft("");
                                }}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setAnsweringId(thread.id);
                              setAnswerDraft("");
                            }}
                          >
                            Answer question
                          </Button>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <button
                          type="button"
                          onClick={() => handleUpvote(thread.id)}
                          className={`flex items-center space-x-1 text-sm transition-colors ${
                            thread.user_upvoted 
                              ? 'text-rose' 
                              : 'text-muted hover:text-rose'
                          }`}
                        >
                          <Star className={`w-4 h-4 ${thread.user_upvoted ? 'fill-current' : ''}`} />
                          <span>{thread.upvotes}</span>
                        </button>
                        
                        <span className="text-sm text-muted">
                          Asked {new Date(thread.created_at).toLocaleDateString()}
                        </span>
                        
                        {thread.answered_at && (
                          <span className="text-sm text-sage">
                            Answered {new Date(thread.answered_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Consultation Booking */}
            <div className="bg-white rounded-card border border-rose-light p-8 text-center">
              <h2 className="font-display text-2xl text-charcoal mb-4">
                Book a Consultation
              </h2>
              <p className="text-muted mb-2">
                Request a video consult with a listed dermatologist. Our team confirms the slot by email.
              </p>
              <p className="text-sm text-gold">
                This submits a booking request — not an instant calendar hold.
              </p>
            </div>

            {consultations.length > 0 && (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-3">
                  <h3 className="font-display text-xl text-charcoal">Your requests</h3>
                  {consultations.map((c) => {
                    const roomId = `consult-${c.id}`;
                    const active = activeRoomId === roomId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setActiveRoomId(roomId)}
                        className={`w-full rounded-card border p-4 text-left transition-colors ${
                          active
                            ? "border-rose bg-rose-light/40"
                            : "border-rose-light bg-white hover:bg-cream"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-medium text-charcoal">
                            Dr. {c.dermatologist_name || "Dermatologist"}
                          </p>
                          <span className="rounded-full bg-sage-light px-2 py-0.5 text-xs text-sage-dark">
                            {c.status}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-muted">{c.concern}</p>
                        <p className="mt-1 text-xs text-muted">{c.preferred_slot}</p>
                      </button>
                    );
                  })}
                </div>
                <div className="h-[480px]">
                  {activeRoomId && user ? (
                    <RealtimeChat
                      roomId={activeRoomId}
                      userId={user.id}
                      userName={
                        user.user_metadata?.full_name ||
                        user.email?.split("@")[0] ||
                        "You"
                      }
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center rounded-card border border-rose-light bg-white text-sm text-muted">
                      Select a request to open chat
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Dermatologists List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {dermatologists.map((derm) => (
                <div key={derm.id} className="bg-white rounded-card border border-rose-light p-6">
                  <div className="flex items-start space-x-4">
                    <div className="w-16 h-16 bg-rose rounded-full flex items-center justify-center">
                      <User className="w-8 h-8 text-inverse" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-charcoal text-lg">Dr. {derm.name}</h3>
                      <p className="text-sm text-muted mb-2">{derm.credentials}</p>
                      <div className="flex items-center space-x-2 mb-2">
                        <div className="flex items-center space-x-1">
                          <Star className="w-4 h-4 text-gold fill-current" />
                          <span className="text-sm text-charcoal">{derm.rating}</span>
                        </div>
                        <span className="text-sm text-muted">•</span>
                        <span className="text-sm text-muted">{derm.experience_years} years exp.</span>
                      </div>
                      <p className="text-sm text-muted mb-3">{derm.bio}</p>
                      <div className="flex flex-wrap gap-1 mb-3">
                        {derm.specialization.map((spec) => (
                          <span key={spec} className="text-xs bg-rose-light text-rose px-2 py-1 rounded-full">
                            {spec}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-charcoal">₹{derm.consultation_fee}</span>
                        <Button
                          size="sm"
                          onClick={() => {
                            setBookingDerm(derm);
                            setBookingStatus("idle");
                            setBookingMessage("");
                          }}
                        >
                          Request booking
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {bookingDerm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4 backdrop-blur-sm"
          onClick={() => setBookingDerm(null)}
          role="presentation"
        >
          <div
            className="w-full max-w-md rounded-3xl border border-rose-light bg-surface p-6"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Book consultation"
          >
            <h3 className="font-display text-2xl text-charcoal">
              Request Dr. {bookingDerm.name}
            </h3>
            <p className="mt-1 text-sm text-muted">₹{bookingDerm.consultation_fee} · {bookingDerm.response_time}</p>

            <div className="mt-5 space-y-3">
              <input
                value={bookingForm.preferred_slot}
                onChange={(e) =>
                  setBookingForm((f) => ({ ...f, preferred_slot: e.target.value }))
                }
                placeholder="Preferred day/time (e.g. Sat 11am IST)"
                className="w-full rounded-2xl border border-rose-light px-4 py-3 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-rose/40"
              />
              <input
                value={bookingForm.concern}
                onChange={(e) => setBookingForm((f) => ({ ...f, concern: e.target.value }))}
                placeholder="Main concern (acne, pigmentation…)"
                className="w-full rounded-2xl border border-rose-light px-4 py-3 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-rose/40"
              />
              <textarea
                value={bookingForm.notes}
                onChange={(e) => setBookingForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Optional notes for the dermatologist"
                rows={3}
                className="w-full resize-none rounded-2xl border border-rose-light px-4 py-3 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-rose/40"
              />
            </div>

            {bookingMessage && (
              <p
                className={`mt-3 text-sm ${
                  bookingStatus === "error" ? "text-rose-dark" : "text-sage-dark"
                }`}
              >
                {bookingMessage}
              </p>
            )}

            <div className="mt-5 flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setBookingDerm(null)}>
                Close
              </Button>
              <Button
                className="flex-1"
                disabled={
                  bookingStatus === "loading" ||
                  !bookingForm.preferred_slot.trim() ||
                  !bookingForm.concern.trim()
                }
                onClick={() => void submitBooking()}
              >
                {bookingStatus === "loading" ? "Submitting…" : "Submit request"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
