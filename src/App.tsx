import { useEffect, useRef, useState } from "react";
import { ArrowUp, AudioLines, Mic, Plus, Sparkles, Volume2, Check, X, Settings } from "lucide-react";
import VisionControl from "./VisionControl";
import { AnimatePresence, motion } from "framer-motion";

type Message = { role: "assistant" | "user"; text: string };
type VoiceState = "idle" | "listening" | "thinking";
type LaunchTarget = "notepad" | "calculator" | "explorer" | "settings" | "browser";
const DEFAULT_API_BASE = import.meta.env.VITE_JARVIS_API_URL || "http://127.0.0.1:8765";

export default function App() {
  const [draft, setDraft] = useState("");
  const [apiBase, setApiBase] = useState(() => localStorage.getItem("jarvis_api_base") || DEFAULT_API_BASE);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", text: "مرحباً. أنا J.A.R.V.I.S. جاهز لتنفيذ أوامرك." }
  ]);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [voiceSupported] = useState(() => typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window));
  const recognition = useRef<any>(null);
  const [pendingLaunch, setPendingLaunch] = useState<LaunchTarget | null>(null);
  const appLabels: Record<LaunchTarget, string> = { notepad: "المفكرة", calculator: "الحاسبة", explorer: "مستكشف الملفات", settings: "إعدادات Windows", browser: "المتصفح" };
  const findLaunchTarget = (text: string): LaunchTarget | null => {
    const normalized = text.toLowerCase();
    if (/افتح|شغل|قم بفتح|open/.test(normalized)) {
      if (/مفكرة|notepad/.test(normalized)) return "notepad";
      if (/حاسبة|الحاسبة|calculator/.test(normalized)) return "calculator";
      if (/الملفات|مستكشف الملفات|explorer/.test(normalized)) return "explorer";
      if (/إعدادات ويندوز|إعدادات النظام|settings/.test(normalized)) return "settings";
      if (/المتصفح|كروم|chrome|browser|edge|قوقل|جوجل/.test(normalized)) return "browser";
    }
    return null;
  };

  useEffect(() => () => recognition.current?.stop(), []);

  const send = async () => {
    const value = draft.trim();
    if (!value || voiceState === "thinking") return;
    const nextMessages = [...messages, { role: "user" as const, text: value }];
    setMessages(nextMessages);
    setDraft("");
    const target = findLaunchTarget(value);
    if (target) {
      setPendingLaunch(target);
      setMessages(current => [...current, { role: "assistant", text: `هل تريد فتح ${appLabels[target]}؟ أكّد العملية من الزر.` }]);
      return;
    }
    setVoiceState("thinking");
    try {
      const response = await fetch(`${apiBase}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map(message => ({
            role: message.role,
            content: message.text
          }))
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "تعذر الحصول على رد من JARVIS.");
      setMessages(current => [...current, { role: "assistant", text: data.reply }]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر الاتصال بخادم JARVIS.";
      setMessages(current => [...current, { role: "assistant", text: `مشكلة اتصال: ${message} تأكد من تشغيل START-JARVIS-BACKEND.bat.` }]);
    } finally {
      setVoiceState("idle");
    }
  };

  const handleVoiceText = (transcript: string) => {
    setDraft(transcript);
    const target = findLaunchTarget(transcript);
    if (target) {
      setPendingLaunch(target);
      setMessages(current => [...current, { role: "assistant", text: `هل تريد فتح ${appLabels[target]}؟ أكّد العملية من الزر.` }]);
    }
  };

  const toggleVoice = () => {
    if (!voiceSupported) {
      setMessages(current => [...current, { role: "assistant", text: "التعرّف الصوتي غير مدعوم في هذا المتصفح. استخدم الإدخال النصي حالياً." }]);
      return;
    }
    if (voiceState === "listening") {
      recognition.current?.stop();
      setVoiceState("idle");
      return;
    }
    const SpeechRecognitionCtor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const engine = new SpeechRecognitionCtor();
    recognition.current = engine;
    engine.lang = "ar-SA";
    engine.interimResults = false;
    engine.onstart = () => setVoiceState("listening");
    engine.onend = () => setVoiceState("idle");
    engine.onerror = () => setVoiceState("idle");
    engine.onresult = (event: any) => handleVoiceText(event.results[0][0].transcript);
    engine.start();
  };

  const status = voiceState === "listening" ? "أستمع إليك" : voiceState === "thinking" ? "أفكر" : "جاهز لمساعدتك";

  return <main className="shell">
    <header className="topbar">
      <a className="wordmark" href="#"><span className="brand-dot" />J.A.R.V.I.S</a>
      <div className="top-actions">
        <button className="server-config" type="button" title="إعداد اتصال اللابتوب" aria-label="إعداد اتصال اللابتوب" onClick={() => {
          const value = window.prompt("عنوان خادم JARVIS (محلي أو Tailscale):", apiBase);
          if (value === null) return;
          let normalized = value.trim();
          while (normalized.endsWith("/")) normalized = normalized.slice(0, -1);
          if (!(normalized.startsWith("https://") || normalized.startsWith("http://"))) {
            setMessages(current => [...current, { role: "assistant", text: "عنوان الخادم يجب أن يبدأ بـ http:// أو https://." }]);
            return;
          }
          setApiBase(normalized);
          localStorage.setItem("jarvis_api_base", normalized);
          setMessages(current => [...current, { role: "assistant", text: "تم حفظ عنوان خادم JARVIS على هذا الجهاز." }]);
        }}><Settings size={14} /></button>
        <div className="system-status"><span className="status-light" /> SYSTEM READY</div>
      </div>
    </header>

    <section className="workspace">
      <div className="hero">
        <div className={`orb-wrap ${voiceState}`} aria-label="JARVIS core">
          <motion.div className="orb-halo halo-one" animate={{ rotate: 360 }} transition={{ duration: 32, repeat: Infinity, ease: "linear" }} />
          <motion.div className="orb-halo halo-two" animate={{ rotate: -360 }} transition={{ duration: 24, repeat: Infinity, ease: "linear" }} />
          <div className="orb-core">
            <div className="orb-glow" />
            <div className="orb-content">
              <span className="orb-overline">PERSONAL AI</span>
              <strong>J.A.R.V.I.S</strong>
              <span className="orb-equalizer"><i /><i /><i /><i /><i /><i /><i /></span>
            </div>
          </div>
        </div>
        <motion.div className="status-copy" key={status} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>{status}</motion.div>
        <div className="micro-caption">YOUR INTELLIGENT ASSISTANT</div>
      </div>

      <VisionControl onEvent={text => setMessages(current => [...current, { role: "assistant", text }])} />

      <section className="chat-panel" aria-label="المحادثة">
        <div className="chat-heading"><span><Sparkles size={14} /> المحادثة</span><span className="secure-label">PRIVATE SESSION</span></div>
        <div className="messages">
          <AnimatePresence initial={false}>
            {messages.map((message, index) => <motion.div key={index} className={`message ${message.role}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              {message.role === "assistant" && <span className="message-mark">J</span>}
              <p>{message.text}</p>
            </motion.div>)}
          </AnimatePresence>
        </div>
        <form className="composer" onSubmit={event => { event.preventDefault(); send(); }}>
          <button className="icon-button add-button" type="button" aria-label="إضافة"><Plus size={18} /></button>
          <input value={draft} onChange={event => setDraft(event.target.value)} placeholder="اكتب أمراً إلى JARVIS..." aria-label="اكتب رسالتك" />
          <button className={`icon-button mic-button ${voiceState === "listening" ? "active" : ""}`} type="button" onClick={toggleVoice} aria-label="التحدث"><Mic size={18} /></button>
          <button className="send-button" type="submit" disabled={!draft.trim() || voiceState === "thinking"} aria-label="إرسال"><ArrowUp size={18} /></button>
        </form>
        {pendingLaunch && <div className="launch-confirm"><span>تأكيد فتح {appLabels[pendingLaunch]}؟</span><button type="button" onClick={async () => { const target = pendingLaunch; setPendingLaunch(null); const result = await window.jarvis?.openApp(target); setMessages(current => [...current, { role: "assistant", text: result?.message || "ميزة فتح البرامج متاحة في نسخة Windows فقط." }]); }}><Check size={14} /> تأكيد</button><button type="button" className="cancel-launch" onClick={() => setPendingLaunch(null)}><X size={14} /> إلغاء</button></div>}
        <div className="composer-foot"><span><Volume2 size={12} /> الصوت متاح حسب دعم المتصفح</span><span><AudioLines size={12} /> J.A.R.V.I.S AI</span></div>
      </section>
    </section>
    <footer>DESIGNED FOR CLARITY <span>•</span> POWERED BY INTELLIGENCE</footer>
  </main>;
}