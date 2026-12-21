import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import type { Variants } from 'framer-motion';
import {
  ChevronRight, ChevronLeft, SkipForward, CheckCircle,
  Clock, Mic, Send, Loader2, AlertCircle, BrainCircuit, Volume2, VolumeX, MessageSquare
} from 'lucide-react';
import { io } from 'socket.io-client';
import { interviewAPI, sessionAPI } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '@/lib/apiError';

const DIFFICULTY_CLR: Record<string, string> = { easy: 'badge-success', medium: 'badge-warning', hard: 'badge-danger' };
const CATEGORY_CLR: Record<string, string> = { technical: 'badge-brand', behavioral: 'badge-slate', situational: 'badge-warning', hr: 'badge-success', culture_fit: 'badge-danger' };
const EMPTY_STAR_PARTS = { Situation: '', Task: '', Action: '', Result: '' };

interface InterviewQuestion {
  _id: string;
  questionText: string;
  category: string;
  difficulty: string;
  expectedKeywords?: string[];
  isFollowUp?: boolean;
  followUpReason?: string;
}

type StarPart = keyof typeof EMPTY_STAR_PARTS;

interface SpeechRecognitionResultEventLike {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

interface Interview {
  _id: string;
  jobTitle: string;
  experienceLevel: string;
  interviewLanguage?: string;
  interviewMode?: string;
  interviewerPersonality?: string;
  durationMinutes?: number;
  questions: InterviewQuestion[];
}

interface SessionAnswer {
  questionId: string | { _id: string };
  answerText?: string;
  skipped?: boolean;
}

interface InterviewSession {
  _id: string;
  answers?: SessionAnswer[];
  remainingSeconds?: number;
  currentQuestionIndex?: number;
}

interface SavedAnswer {
  answerText: string;
  starParts: typeof EMPTY_STAR_PARTS;
  skipped: boolean;
  isDraft: boolean;
}

const QUESTION_TRANSITION_VARIANTS: Variants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 16, y: 8 }),
  center: { opacity: 1, x: 0, y: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction * -12, y: -4 }),
};

export default function InterviewSessionPage() {
  const reducedMotion = useReducedMotion();
  const { id: interviewId } = useParams();
  const navigate = useNavigate();

  const [interview, setInterview] = useState<Interview | null>(null);
  const [session, setSession]     = useState<InterviewSession | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [questionDirection, setQuestionDirection] = useState(1);
  const [answerText, setAnswerText] = useState('');
  const [starParts, setStarParts] = useState(EMPTY_STAR_PARTS);
  const [savedAnswers, setSavedAnswers] = useState<Record<string, SavedAnswer>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [startTime, setStartTime] = useState(Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const remainingSecondsRef = useRef<number | null>(null);
  const timerExpiredRef = useRef(false);
  const timerSyncWarningRef = useRef(false);

  // Live WebSocket AI Flow
  const [socket, setSocket] = useState<ReturnType<typeof io> | null>(null);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [liveFeedback, setLiveFeedback] = useState('');
  const [isReceivingFeedback, setIsReceivingFeedback] = useState(false);

  useEffect(() => {
    const apiBase = import.meta.env.VITE_API_URL || '';
    const socketBase = /^https?:\/\//i.test(apiBase)
      ? apiBase.replace(/\/api\/?$/i, '')
      : (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5000');
    const token = useAuthStore.getState().accessToken;
    const s = io(socketBase, {
      withCredentials: true,
      auth: token ? { token } : undefined,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
    setSocket(s);

    s.on('connect', () => {
      setConnectionStatus('connected');
    });

    s.on('disconnect', () => {
      setConnectionStatus('disconnected');
    });

    s.io?.on?.('reconnect_attempt', () => {
      setConnectionStatus('reconnecting');
    });

    s.io?.on?.('reconnect', () => {
      setConnectionStatus('connected');
      if (session?._id) {
        s.emit('join_session', { sessionId: session._id, isReconnect: true });
      }
    });

    s.on('ai_chunk', (chunk) => {
      setLiveFeedback((prev) => prev + chunk);
    });

    s.on('ai_complete', () => {
      setIsReceivingFeedback(false);
    });

    s.on('ai_error', (msg) => {
      setIsReceivingFeedback(false);
      toast.error(typeof msg === 'string' && msg.trim() ? msg : 'Live AI connection failed.');
    });

    s.on('connect_error', () => {
      setConnectionStatus('disconnected');
      setIsReceivingFeedback(false);
    });

    return () => { s.disconnect(); };
  }, []);

  useEffect(() => {
    if (socket && session?._id && connectionStatus === 'connected') {
      socket.emit('join_session', { sessionId: session._id, isReconnect: false });
    }
  }, [socket, session?._id, connectionStatus]);

  const handleLiveAIFeedback = () => {
    if (!answerText.trim()) return toast.error('Say or type something to ask the AI!');
    if (!session?._id) return toast.error('Interview session is not active yet.');
    setLiveFeedback('');
    setIsReceivingFeedback(true);
    socket?.emit('live_answer', {
      sessionId: session._id,
      questionText: currentQuestion?.questionText,
      expectedKeywords: currentQuestion?.expectedKeywords,
      interviewerPersonality: interview?.interviewerPersonality || 'balanced',
      answerText: answerText.trim(),
    });
  };

  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [recognition, setRecognition] = useState<SpeechRecognitionLike | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const toggleSpeakQuestion = () => {
    if (!window.speechSynthesis) return toast.error('Text-to-speech not supported.');
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      const text = currentQuestion?.questionText;
      if (!text) return;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95; 
      utterance.pitch = 1.0;
      utterance.onend = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
      setIsSpeaking(true);
    }
  };

  // Stop speaking when question changes or unmounts, and optionally auto-play the next question
  useEffect(() => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setIsSpeaking(false);
    
    // Auto-read the new question after a short delay for smooth transition
    const text = interview?.questions?.[currentIdx]?.questionText;
    if (text && window.speechSynthesis) {
      const timer = setTimeout(() => {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 0.95;
        utterance.pitch = 1.0;
        utterance.onend = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
        setIsSpeaking(true);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [currentIdx, interview?.questions]);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (e: SpeechRecognitionResultEventLike) => {
        let finalText = '';
        let interimText = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) {
            finalText += e.results[i][0].transcript;
          } else interimText += e.results[i][0].transcript;
        }
        setLiveTranscript(interimText);
        // Only append text from results that are marked as final
        // Interim results are intentionally ignored to prevent word repetition
        if (finalText) {
          setLiveTranscript('');
          setAnswerText((prev) => {
            const trimmedPrev = prev.trimEnd();
            const separator = trimmedPrev.length > 0 ? ' ' : '';
            return trimmedPrev + separator + finalText.trim();
          });
        }
      };
      rec.onerror = (e: { error: string }) => {
        console.error('Speech recognition error', e.error);
        setIsListening(false);
        toast.error('Microphone access denied or failed.');
      };
      rec.onend = () => { setIsListening(false); setLiveTranscript(''); };
      setRecognition(rec);
    }
  }, []);

  const toggleListening = () => {
    if (!recognition) return toast.error('Voice typing not supported in this browser.');
    if (isListening) {
      recognition.stop();
      setIsListening(false);
    } else {
      recognition.start();
      setIsListening(true);
      toast.success('Listening... Start speaking now.');
    }
  };

  // Stop listening when navigating away from question
  useEffect(() => {
    if (isListening && recognition) {
      recognition.stop();
      setIsListening(false);
    }
  }, [currentIdx, recognition]);

  // Elapsed timer
  useEffect(() => {
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startTime) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [startTime]);

  useEffect(() => {
    remainingSecondsRef.current = remainingSeconds;
  }, [remainingSeconds]);

  useEffect(() => {
    if (!session?._id || remainingSeconds === null || remainingSeconds <= 0) return undefined;
    const timer = setTimeout(() => {
      setRemainingSeconds((value) => value === null ? value : Math.max(0, value - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [remainingSeconds, session?._id]);

  useEffect(() => {
    if (!session?._id || remainingSeconds === null) return undefined;
    const timer = setInterval(() => {
      sessionAPI.syncState?.(session._id, {
        currentQuestionIndex: currentIdx,
        remainingSeconds: remainingSecondsRef.current,
      }).catch(() => {
        if (!timerSyncWarningRef.current) {
          timerSyncWarningRef.current = true;
          toast.error('Could not save your remaining interview time. Keep this page open and retry your next answer.');
        }
      });
    }, 15000);
    return () => clearInterval(timer);
  }, [session?._id, currentIdx, remainingSeconds !== null]);

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  useEffect(() => {
    const init = async () => {
      try {
        const { data: intData }: { data: { interview: Interview } } = await interviewAPI.getById(interviewId);
        setInterview(intData.interview);
        const { data: sessData }: { data: { session: InterviewSession; resumed?: boolean } } = await sessionAPI.start(interviewId);
        setSession(sessData.session);
        setRemainingSeconds(typeof sessData.session.remainingSeconds === 'number' && Number.isFinite(sessData.session.remainingSeconds)
          ? Math.max(0, Math.floor(sessData.session.remainingSeconds))
          : (intData.interview.durationMinutes || 30) * 60);
        const answersByQuestion = (sessData.session.answers || []).reduce<Record<string, SavedAnswer>>((answers, answer) => {
          const questionId = typeof answer.questionId === 'string' ? answer.questionId : answer.questionId._id;
          answers[questionId] = {
            answerText: answer.answerText || '',
            starParts: EMPTY_STAR_PARTS,
            skipped: Boolean(answer.skipped),
            isDraft: false,
          };
          return answers;
        }, {});
        setSavedAnswers(answersByQuestion);
        const questions: InterviewQuestion[] = intData.interview.questions || [];
        const firstUnansweredIndex = questions.findIndex((question) => !answersByQuestion[question._id]);
        const savedQuestionIndex = sessData.session.currentQuestionIndex;
        const persistedIdx = typeof savedQuestionIndex === 'number' && Number.isInteger(savedQuestionIndex) && savedQuestionIndex < questions.length
          ? savedQuestionIndex
          : null;
        const initialIndex = firstUnansweredIndex === -1
          ? (persistedIdx ?? Math.max(0, questions.length - 1))
          : (persistedIdx !== null && !answersByQuestion[questions[persistedIdx]?._id] ? persistedIdx : firstUnansweredIndex);
        const initialQuestionId = questions[initialIndex]?._id;
        const initialAnswer = initialQuestionId ? answersByQuestion[initialQuestionId] : undefined;
        let restoredDraft = '';
        try {
          restoredDraft = localStorage.getItem(`cp-session-draft-${sessData.session._id}-${initialQuestionId}`) || '';
        } catch { /* optional */ }
        setCurrentIdx(initialIndex);
        setAnswerText(initialAnswer?.answerText || restoredDraft || '');
        setStarParts(initialAnswer?.starParts || EMPTY_STAR_PARTS);
        if (sessData.resumed) {
          toast.success('Resumed your previous interview session.');
        }
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Failed to start session'));
        navigate('/interviews');
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [interviewId, navigate]);

  const currentQuestion = interview?.questions?.[currentIdx];
  const totalQuestions = interview?.questions?.length || 0;
  const progress = totalQuestions ? ((currentIdx + 1) / totalQuestions) * 100 : 0;
  const hasCurrentAnswer = Boolean(
    answerText.trim() || Object.values(starParts).some((part) => part.trim())
  );

  useEffect(() => {
    if (!session?._id || !currentQuestion?._id) return;
    try {
      const key = `cp-session-draft-${session._id}-${currentQuestion._id}`;
      if (answerText) localStorage.setItem(key, answerText);
      else localStorage.removeItem(key);
    } catch { /* optional */ }
  }, [session?._id, currentQuestion?._id, answerText]);

  const saveAnswer = useCallback(async (skipped = false, { generateFollowUp = true } = {}) => {
    if (!session || !currentQuestion) return { saved: false };
    const isBehavioral = currentQuestion.category === 'behavioral' || currentQuestion.category === 'hr' || currentQuestion.category === 'situational';
    const starAnswer = Object.entries(starParts).filter(([, value]) => value.trim()).map(([key, value]) => `${key}: ${value}`).join('\n');
    const submittedText = isBehavioral && starAnswer ? starAnswer : answerText;
    if (!submittedText.trim() && !skipped) return { saved: false };

    setSubmitting(true);
    const timeTaken = Math.floor((Date.now() - startTime) / 1000);

    try {
      await sessionAPI.submitAnswer(session._id, {
        questionId: currentQuestion._id,
        answerText: skipped ? '' : submittedText.trim(),
        timeTaken,
        skipped,
        currentQuestionIndex: currentIdx,
        remainingSeconds,
      });
      setSavedAnswers((prev) => ({
        ...prev,
        [currentQuestion._id]: {
          answerText: skipped ? '' : answerText,
          starParts: skipped ? EMPTY_STAR_PARTS : { ...starParts },
          skipped,
          isDraft: false,
        },
      }));
      let adaptiveFollowUp: InterviewQuestion | null = null;
      if (generateFollowUp && !skipped && submittedText.trim()) {
        try {
          const { data }: { data: { followUp: InterviewQuestion | null } } = await sessionAPI.generateFollowUp(session._id, currentQuestion._id);
          const followUpQuestion = data.followUp;
          adaptiveFollowUp = followUpQuestion;
          if (followUpQuestion) setInterview((prev) => prev ? ({ ...prev, questions: [...prev.questions.slice(0, currentIdx + 1), followUpQuestion, ...prev.questions.slice(currentIdx + 1)] }) : prev);
        } catch { /* Follow-up generation is optional; the submitted answer is already persisted. */ }
      }
      return { saved: true, followUp: adaptiveFollowUp };
    } catch {
      toast.error('Failed to save answer');
      return { saved: false };
    } finally {
      setSubmitting(false);
    }
  }, [session, currentQuestion, answerText, starParts, startTime, currentIdx, remainingSeconds]);

  const handleNext = async (skip = false) => {
    const activeSessionId = session?._id;
    const result = await saveAnswer(skip);
    if (!result.saved || !activeSessionId) return;
    const followUp = result.followUp;
    const nextQuestion = followUp || interview?.questions?.[currentIdx + 1];
    if (!nextQuestion) {
      if (skip) await completeSession();
      return;
    }
    const nextAnswer = savedAnswers[nextQuestion._id];
    setAnswerText(nextAnswer?.answerText || '');
    setStarParts(nextAnswer?.starParts || EMPTY_STAR_PARTS);
    setQuestionDirection(1);
    setCurrentIdx((i) => {
      const nextIdx = i + 1;
      sessionAPI.syncState?.(activeSessionId, { currentQuestionIndex: nextIdx, remainingSeconds: remainingSecondsRef.current }).catch(() => {});
      return nextIdx;
    });
    setElapsed(0);
    setStartTime(Date.now());
    setLiveFeedback('');
    setIsReceivingFeedback(false);
  };

  const handlePrev = () => {
    const activeSessionId = session?._id;
    if (!activeSessionId) return;
    const prev = interview?.questions?.[currentIdx - 1];
    if (hasCurrentAnswer) {
      setSavedAnswers((answers) => ({
        ...answers,
        ...(currentQuestion?._id ? { [currentQuestion._id]: { answerText, starParts: { ...starParts }, skipped: false, isDraft: true } } : {}),
      }));
    }
    const previousAnswer = prev ? savedAnswers[prev._id] : undefined;
    setAnswerText(previousAnswer?.answerText || '');
    setStarParts(previousAnswer?.starParts || EMPTY_STAR_PARTS);
    setQuestionDirection(-1);
    setCurrentIdx((i) => {
      const prevIdx = i - 1;
      sessionAPI.syncState?.(activeSessionId, { currentQuestionIndex: prevIdx, remainingSeconds: remainingSecondsRef.current }).catch(() => {});
      return prevIdx;
    });
    setElapsed(0);
    setStartTime(Date.now());
    setLiveFeedback('');
    setIsReceivingFeedback(false);
  };

  const completeSession = async () => {
    if (!session) return;
    setCompleting(true);
    try {
      await sessionAPI.complete(session._id);
      toast.success('Interview completed. Evaluating your answers now...');
      navigate(`/sessions/${session._id}/results`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to complete session'));
    } finally {
      setCompleting(false);
    }
  };

  const handleComplete = async () => {
    const result = await saveAnswer(false);
    if (!result.saved) return;
    const followUp = result.followUp;
    if (followUp) {
      setQuestionDirection(1);
      setCurrentIdx((i) => i + 1);
      setAnswerText('');
      setStarParts(EMPTY_STAR_PARTS);
      setElapsed(0);
      setStartTime(Date.now());
      toast('A short follow-up was added based on your answer.');
      return;
    }
    await completeSession();
  };

  useEffect(() => {
    if (remainingSeconds !== 0 || !session || loading || timerExpiredRef.current) return;
    timerExpiredRef.current = true;
    const finishTimedInterview = async () => {
      toast('Time is up. Your saved answers are being submitted.');
      if (hasCurrentAnswer) {
        const result = await saveAnswer(false, { generateFollowUp: false });
        if (!result.saved) {
          timerExpiredRef.current = false;
          return;
        }
      }
      await completeSession();
    };
    finishTimedInterview();
  }, [remainingSeconds, session, loading, hasCurrentAnswer, saveAnswer]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <BrainCircuit className="w-12 h-12 text-brand-400 mx-auto mb-4 animate-pulse" />
          <p className="text-slate-400">Loading your interview session...</p>
        </div>
      </div>
    );
  }

  if (!interview || !session) return null;
  if (!currentQuestion) return null;

  return (
    <div className="cp-interview-session max-w-3xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="card cp-session-toolbar p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-white">{interview.jobTitle}</h2>
          <p className="text-slate-400 text-sm capitalize">
            {interview.experienceLevel} level • {totalQuestions} questions • {interview.interviewLanguage || 'English'}
            {interview.interviewMode && interview.interviewMode !== 'standard' ? ` • ${interview.interviewMode.replace('_', ' ')}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`text-xs px-2.5 py-1 rounded-full border ${
              connectionStatus === 'connected'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : connectionStatus === 'reconnecting'
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                  : 'border-slate-600 bg-surface text-slate-400'
            }`}
            aria-label={`Live AI status: ${connectionStatus}`}
          >
            {connectionStatus === 'connected' ? 'Live AI Ready' : connectionStatus === 'reconnecting' ? 'Reconnecting...' : 'Offline'}
          </span>
          <div aria-label={`Question time ${formatTime(elapsed)}`} className="cp-session-timer flex items-center gap-1.5 text-sm bg-surface px-3 py-1.5 rounded-lg border border-surface-border">
            <Clock className="w-4 h-4 text-brand-400" />
            <span aria-live="off" className="text-white font-mono">{formatTime(elapsed)}</span>
          </div>
          <div aria-label={`Time remaining ${formatTime(remainingSeconds || 0)}`} className="cp-session-timer flex items-center gap-1.5 text-sm bg-surface px-3 py-1.5 rounded-lg border border-surface-border">
            <Clock className="w-4 h-4 text-amber-400" />
            <span className="text-slate-400">Left</span>
            <span aria-live="off" className="text-white font-mono">{formatTime(remainingSeconds || 0)}</span>
          </div>
          <span className="text-sm text-slate-400" aria-label={`Question ${currentIdx + 1} of ${totalQuestions}`}>{currentIdx + 1} / {totalQuestions}</span>
        </div>
      </div>

      {/* Progress */}
      <div
        className="progress-bar cp-session-progress"
        role="progressbar"
        aria-label="Interview progress"
        aria-valuemin={1}
        aria-valuemax={totalQuestions}
        aria-valuenow={currentIdx + 1}
        aria-valuetext={`Question ${currentIdx + 1} of ${totalQuestions}`}
      >
        <motion.div
          className="progress-fill"
          initial={false}
          animate={{ width: `${progress}%` }}
          transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      {/* Question */}
      <AnimatePresence mode="wait" custom={questionDirection}>
        <motion.div
          key={currentIdx}
          custom={questionDirection}
          variants={QUESTION_TRANSITION_VARIANTS}
          initial={reducedMotion ? false : 'enter'}
          animate="center"
          exit={reducedMotion ? undefined : 'exit'}
          transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="card cp-session-question-card p-7 space-y-5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-brand-400 font-bold text-sm">Q{currentIdx + 1}</span>
            <span className={`badge ${DIFFICULTY_CLR[currentQuestion?.difficulty] || 'badge-slate'}`}>
              {currentQuestion?.difficulty}
            </span>
            <span className={`badge ${CATEGORY_CLR[currentQuestion?.category] || 'badge-slate'}`}>
              {currentQuestion?.category?.replace('_', ' ')}
            </span>
            {savedAnswers[currentQuestion._id]?.isDraft && (
              <span className="badge badge-warning">Draft</span>
            )}
            {savedAnswers[currentQuestion._id] && !savedAnswers[currentQuestion._id].isDraft && (
              <span className="badge badge-success"><CheckCircle className="w-3 h-3" /> Saved</span>
            )}
          </div>

          <div className="flex items-start justify-between gap-4">
            <p className="cp-session-question-text text-white text-lg leading-relaxed font-medium" aria-live="polite">
              {currentQuestion?.questionText}
            </p>
            {currentQuestion?.isFollowUp && <p className="text-xs text-brand-300" role="status">Follow-up question · {currentQuestion.followUpReason}</p>}
            <button
              type="button"
              onClick={toggleSpeakQuestion}
              aria-label={isSpeaking ? 'Stop reading question aloud' : 'Read question aloud'}
              aria-pressed={isSpeaking}
              className={`flex-shrink-0 p-2 rounded-full transition-colors ${
                isSpeaking 
                  ? 'bg-brand-500/20 text-brand-400 animate-pulse' 
                  : 'bg-surface hover:bg-surface-hover text-slate-400 border border-surface-border'
              }`}
              title="Read Question Aloud"
            >
              {isSpeaking ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="candidate-answer" className="form-label !mb-0 flex items-center gap-2">
                Your Answer
              </label>
              <button 
                type="button"
                onClick={toggleListening}
                aria-pressed={isListening}
                aria-label={isListening ? 'Stop voice dictation' : 'Start voice dictation; microphone permission is requested by your browser'}
                className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md transition-colors ${isListening ? 'bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse' : 'bg-surface hover:bg-surface-hover text-slate-400 border border-surface-border'}`}
              >
                <Mic className="w-3.5 h-3.5" />
                {isListening ? 'Listening...' : 'Voice Input'}
              </button>
            </div>
            <textarea
              id="candidate-answer"
              aria-describedby="answer-help"
              className={`cp-session-answer form-textarea h-44 transition-colors ${isListening ? 'border-brand-500 ring-1 ring-brand-500/50 bg-brand-500/5' : ''}`}
              placeholder="Type your answer here, or activate Voice Input to dictate. The editable text below is your speech transcript."
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
            />
            <p id="answer-help" className="text-slate-500 text-xs mt-1.5">{answerText.length} characters. Voice dictation is optional and starts only when you activate it.</p>
            {liveTranscript && <p className="mt-2 rounded-lg border border-brand-500/20 bg-brand-500/5 p-3 text-sm text-brand-200" aria-live="polite"><span className="text-xs uppercase text-brand-400">Live caption · editable transcript will appear in your answer</span><br />{liveTranscript}</p>}
          </div>

          {['behavioral', 'hr', 'situational'].includes(currentQuestion.category) && <div className="cp-session-star-guide p-4 rounded-xl border border-brand-500/20 bg-brand-500/5 space-y-3"><div><p className="text-sm font-semibold text-brand-200">STAR answer guide</p><p className="text-xs text-slate-400">Describe your own experience. Add only details that are true for you.</p></div>{([['Situation', 'What was the context?'], ['Task', 'What responsibility did you have?'], ['Action', 'What did you personally do?'], ['Result', 'What happened? Add measurable results only when you know them.']] as Array<[StarPart, string]>).map(([part, hint]) => <div key={part}><label htmlFor={`star-${part.toLowerCase()}`} className="form-label !mb-1">{part}</label><textarea id={`star-${part.toLowerCase()}`} className="form-textarea min-h-16" placeholder={hint} value={starParts[part]} onChange={(e) => setStarParts((v) => ({ ...v, [part]: e.target.value }))} /></div>)}</div>}

          {/* Keywords hint */}
          {(currentQuestion.expectedKeywords?.length ?? 0) > 0 && (
            <div className="p-3 rounded-lg bg-brand-600/10 border border-brand-500/20">
              <p className="text-xs text-brand-300">
                <strong>Topic hints:</strong> {currentQuestion.expectedKeywords?.join(' • ')}
              </p>
            </div>
          )}

          {/* Real-time AI Insight Box */}
          <div className="pt-2">
            <button 
              type="button" 
              onClick={handleLiveAIFeedback}
              disabled={isReceivingFeedback || !answerText.trim()}
              className="btn-secondary w-full py-2.5 text-sm gap-2"
            >
              {isReceivingFeedback ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquare className="w-4 h-4 text-brand-400" />}
              {isReceivingFeedback ? 'AI is thinking...' : 'Get Live AI Follow-up (Socket.io streamed)'}
            </button>
            
            <AnimatePresence initial={false}>
            {(liveFeedback || isReceivingFeedback) && (
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={reducedMotion ? undefined : { opacity: 0, height: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.18, ease: 'easeOut' }}
                className="cp-session-live-feedback mt-3 p-4 bg-surface rounded-lg border border-brand-500/30 font-mono text-sm text-brand-100"
              >
                <div className="flex items-center gap-2 mb-2 pb-2 border-b border-brand-500/20">
                   <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                   <span className="text-brand-300 font-bold text-xs uppercase tracking-wider">Live Interviewer Stream</span>
                </div>
                <div aria-live="polite">{liveFeedback}</div>
                {isReceivingFeedback && <span className="inline-block w-1.5 h-3 ml-1 bg-brand-400 animate-pulse" />}
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Actions */}
      <div className="cp-session-actions flex items-center justify-between">
        <button onClick={handlePrev} disabled={currentIdx === 0 || submitting || completing}
          className="btn-secondary disabled:opacity-30">
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>

        <div className="flex items-center gap-2">
          <button onClick={() => handleNext(true)} disabled={submitting || completing}
            className="btn-ghost text-slate-400">
            <SkipForward className="w-4 h-4" /> {currentIdx === totalQuestions - 1 ? 'Skip & Finish' : 'Skip'}
          </button>

          {currentIdx < totalQuestions - 1 ? (
            <button onClick={() => handleNext(false)} disabled={submitting || completing || !hasCurrentAnswer}
              className="btn-primary disabled:opacity-50">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Send className="w-4 h-4" /> Save & Next</>}
            </button>
          ) : (
            <button onClick={handleComplete} disabled={completing || submitting || !hasCurrentAnswer}
              className="btn-primary bg-emerald-600 hover:bg-emerald-500">
              {completing
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Evaluating...</>
                : <><CheckCircle className="w-4 h-4" /> Finish & Get Results</>}
            </button>
          )}
        </div>
      </div>

      {/* Session completion warning */}
      {currentIdx === totalQuestions - 1 && (
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.18 }}
          className="card p-4 border-amber-500/30 bg-amber-600/10 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-amber-300 text-sm">
            This is the last question. After saving, clicking <strong>"Finish & Get Results"</strong> will submit your answers and AI will evaluate your performance.
          </p>
        </motion.div>
      )}
    </div>
  );
}
