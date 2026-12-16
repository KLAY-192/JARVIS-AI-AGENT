import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, ScanEye, Hand, ShieldCheck } from "lucide-react";
import { FilesetResolver, GestureRecognizer, ObjectDetector } from "@mediapipe/tasks-vision";

type Props = { onEvent: (text: string) => void };
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const GESTURE_MODEL = "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";
const OBJECT_MODEL = "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float32/1/efficientdet_lite0.tflite";
const gestureNames: Record<string, string> = {
  Open_Palm: "كف مفتوح — وضع التحكم جاهز",
  Closed_Fist: "قبضة — إيقاف أو تهدئة التفاعل",
  Pointing_Up: "إشارة بالسبابة — تم رصد إشارة التحديد",
  Thumb_Up: "إبهام للأعلى — موافقة",
  Victory: "علامة النصر — تم التعرف على الإشارة",
};

export default function VisionControl({ onEvent }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const gestureRef = useRef<GestureRecognizer | null>(null);
  const detectorRef = useRef<ObjectDetector | null>(null);
  const frameRef = useRef<number>(0);
  const lastVideoTime = useRef(-1);
  const lastGesture = useRef("");
  const lastGestureAt = useRef(0);
  const cursorEnabledRef = useRef(false);
  const lastCursorAt = useRef(0);
  const [cursorEnabled, setCursorEnabled] = useState(false);
  const [active, setActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [gesture, setGesture] = useState("بانتظار الكاميرا");
  const [objects, setObjects] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);

  const stopCamera = () => {
    cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    gestureRef.current?.close();
    detectorRef.current?.close();
    gestureRef.current = null;
    detectorRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
    cursorEnabledRef.current = false;
    setCursorEnabled(false);
    setGesture("الكاميرا متوقفة");
    setObjects([]);
  };

  useEffect(() => () => {
    cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach(track => track.stop());
    gestureRef.current?.close();
    detectorRef.current?.close();
  }, []);

  const startCamera = async () => {
    setLoading(true);
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("الكاميرا غير متاحة. افتح تطبيق Windows واسمح بالوصول للكاميرا.");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }, audio: false });
      streamRef.current = stream;
      if (!videoRef.current) throw new Error("تعذر تهيئة معاينة الكاميرا.");
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      const files = await FilesetResolver.forVisionTasks(WASM_URL);
      const [gestureTask, objectTask] = await Promise.all([
        GestureRecognizer.createFromOptions(files, { baseOptions: { modelAssetPath: GESTURE_MODEL, delegate: "GPU" }, runningMode: "VIDEO", numHands: 2 }),
        ObjectDetector.createFromOptions(files, { baseOptions: { modelAssetPath: OBJECT_MODEL, delegate: "GPU" }, runningMode: "VIDEO", scoreThreshold: 0.45, maxResults: 6 }),
      ]);
      gestureRef.current = gestureTask;
      detectorRef.current = objectTask;
      setActive(true);
      setGesture("تم تشغيل الرؤية — ارفع يدك أمام الكاميرا");
      onEvent("تم تشغيل الكاميرا والرؤية الحاسوبية بإذنك. المعالجة تتم على الجهاز.");
      const loop = () => {
        const video = videoRef.current;
        if (video && video.readyState >= 2 && video.currentTime !== lastVideoTime.current && gestureRef.current) {
          lastVideoTime.current = video.currentTime;
          const result = gestureRef.current.recognizeForVideo(video, performance.now());
          const name = result.gestures?.[0]?.[0]?.categoryName || "";
          const indexTip = result.landmarks?.[0]?.[8];
          const nowForCursor = Date.now();
          if (cursorEnabledRef.current && name === "Pointing_Up" && indexTip && window.jarvis?.moveCursor && nowForCursor - lastCursorAt.current > 85) {
            lastCursorAt.current = nowForCursor;
            void window.jarvis.moveCursor(1 - indexTip.x, indexTip.y);
          }
          if (name) {
            setGesture(gestureNames[name] || name.replaceAll("_", " "));
            const now = Date.now();
            if (name !== lastGesture.current || now - lastGestureAt.current > 2600) {
              lastGesture.current = name;
              lastGestureAt.current = now;
              if (gestureNames[name]) onEvent(gestureNames[name]);
            }
          } else {
            setGesture("لم يتم رصد إشارة يد");
            lastGesture.current = "";
          }
        }
        frameRef.current = requestAnimationFrame(loop);
      };
      frameRef.current = requestAnimationFrame(loop);
    } catch (cause) {
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setError(cause instanceof Error ? cause.message : "تعذر تشغيل الكاميرا.");
    } finally {
      setLoading(false);
    }
  };

  const scanObjects = () => {
    const video = videoRef.current;
    const detector = detectorRef.current;
    if (!video || !detector || video.readyState < 2) return;
    setScanning(true);
    try {
      const result = detector.detectForVideo(video, performance.now());
      const found = (result.detections || []).flatMap(item => item.categories?.slice(0, 1).map(category => category.categoryName) || []);
      const unique = [...new Set(found)];
      setObjects(unique);
      const message = unique.length ? "أتعرف على: " + unique.join("، ") : "لم أتعرف على عناصر واضحة في الصورة الحالية.";
      onEvent(message);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = "#dce9ff";
        ctx.fillStyle = "#dce9ff";
        ctx.lineWidth = 3;
        for (const detection of result.detections || []) {
          const box = detection.boundingBox;
          if (!box) continue;
          ctx.strokeRect(box.originX, box.originY, box.width, box.height);
          const label = detection.categories?.[0]?.categoryName || "عنصر";
          ctx.font = "18px sans-serif";
          ctx.fillText(label, box.originX + 5, Math.max(22, box.originY - 7));
        }
      }
    } catch {
      setError("تعذر تحليل الصورة. أعد تشغيل الكاميرا وحاول مرة أخرى.");
    } finally {
      setScanning(false);
    }
  };

  return <section className="vision-panel" aria-label="JARVIS Vision Control">
    <div className="vision-head">
      <div><span className="vision-kicker">VISION CONTROL</span><strong><ScanEye size={16} /> التحكم البصري</strong></div>
      <span className={active ? "vision-live" : "vision-off"}><i />{active ? "CAMERA LIVE" : "CAMERA OFF"}</span>
    </div>
    <div className="vision-preview">
      <video ref={videoRef} muted playsInline />
      <canvas ref={canvasRef} />
      {!active && <div className="camera-placeholder"><Camera size={27} /><span>الكاميرا متوقفة</span><small>لن تعمل إلا بعد ضغطك على تشغيل الكاميرا</small></div>}
    </div>
    <div className="vision-status"><Hand size={14} /><span>{gesture}</span></div>
    {objects.length > 0 && <div className="vision-tags">{objects.map(item => <span key={item}>{item}</span>)}</div>}
    {error && <p className="vision-error">{error}</p>}
    <div className="vision-actions">
      {!active
        ? <button type="button" onClick={startCamera} disabled={loading}><Camera size={15} />{loading ? "جارٍ تجهيز الرؤية..." : "تشغيل الكاميرا"}</button>
        : <><button type="button" onClick={scanObjects} disabled={scanning}><ScanEye size={15} />{scanning ? "أحلل الصورة..." : "حلّل المشهد"}</button>{window.jarvis?.isDesktop && <button type="button" className={cursorEnabled ? "cursor-active" : "vision-stop"} onClick={() => { const next = !cursorEnabled; cursorEnabledRef.current = next; setCursorEnabled(next); onEvent(next ? "تم تفعيل تحريك مؤشر Windows بالسبابة. أبقِ يدك أمام الكاميرا." : "تم إيقاف تحريك المؤشر."); }}>{cursorEnabled ? "إيقاف تحكم الماوس" : "تحكم الماوس باليد"}</button>}<button type="button" className="vision-stop" onClick={stopCamera}><CameraOff size={15} />إيقاف</button></>}
    </div>
    <div className="vision-privacy"><ShieldCheck size={13} /> لا يتم حفظ أو رفع بث الكاميرا. تحتاج نماذج الرؤية إلى الإنترنت عند أول تشغيل.</div>
  </section>;
}
