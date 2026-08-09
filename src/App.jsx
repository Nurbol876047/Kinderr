import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Howl } from 'howler';
import Confetti from 'react-confetti';
import { DndContext, useDraggable, useDroppable, closestCenter } from '@dnd-kit/core';

const clickSoundDataUri = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='; 
const clickSound = new Howl({ src: [clickSoundDataUri], volume: 0.5 });
const successSound = new Howl({ src: [clickSoundDataUri], volume: 0.8, rate: 1.5 });
const timerBgSound = new Howl({ src: ['/happy.mp3'], loop: true, volume: 0.3 });

let currentAudio = null;
const playAudio = (filename) => {
  if (!filename) return;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
  }
  currentAudio = new window.Audio(filename);
  currentAudio.play().catch(e => console.warn('Автовоспроизведение заблокировано браузером:', e));
};

function Draggable({ id, children }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 100 } : undefined;
  return (
    <div ref={setNodeRef} style={{ ...style, cursor: 'grab', display: 'inline-block' }} {...listeners} {...attributes}>
      {children}
    </div>
  );
}

function Droppable({ id, children, color, styleExtra = {} }) {
  const { isOver, setNodeRef } = useDroppable({ id });
  return (
    <div ref={setNodeRef} style={{ border: `6px dashed ${isOver ? '#555' : color}`, borderRadius: '20px', transition: 'all 0.3s', ...styleExtra }}>
      {children}
    </div>
  );
}

function generateMemoryCards() {
  const icons = ['🍎', '🐶', '🎈', '🚗', '🧸', '🌟'];
  const deck = [...icons, ...icons];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.map((icon, index) => ({ id: index, icon, isFlipped: false, isMatched: false }));
}

function hexToRgba(hex) {
  let r = 0, g = 0, b = 0;
  if (hex.length === 4) {
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  } else if (hex.length === 7) {
    r = parseInt(hex.substring(1, 3), 16);
    g = parseInt(hex.substring(3, 5), 16);
    b = parseInt(hex.substring(5, 7), 16);
  }
  return [r, g, b, 255];
}

function colorMatch(a, b, tolerance = 50) {
  return Math.abs(a[0] - b[0]) < tolerance &&
         Math.abs(a[1] - b[1]) < tolerance &&
         Math.abs(a[2] - b[2]) < tolerance &&
         a[3] > 100; 
}

function floodFill(ctx, x, y, fillColorHex) {
  const canvas = ctx.canvas;
  const w = canvas.width;
  const h = canvas.height;
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const targetColor = [
    data[(y * w + x) * 4],
    data[(y * w + x) * 4 + 1],
    data[(y * w + x) * 4 + 2],
    data[(y * w + x) * 4 + 3]
  ];
  const fillColor = hexToRgba(fillColorHex);

  if (colorMatch(targetColor, fillColor, 0)) return;
  if (colorMatch(targetColor, [0, 0, 0, 255], 30)) return; 

  const stack = [[x, y]];
  while (stack.length) {
    let [cx, cy] = stack.pop();
    let idx = (cy * w + cx) * 4;
    while (cy >= 0 && colorMatch([data[idx], data[idx+1], data[idx+2], data[idx+3]], targetColor)) {
      cy--;
      idx -= w * 4;
    }
    cy++;
    idx += w * 4;
    let reachLeft = false;
    let reachRight = false;
    while (cy < h && colorMatch([data[idx], data[idx+1], data[idx+2], data[idx+3]], targetColor)) {
      data[idx] = fillColor[0];
      data[idx+1] = fillColor[1];
      data[idx+2] = fillColor[2];
      data[idx+3] = 255;
      
      if (cx > 0) {
        if (colorMatch([data[idx-4], data[idx-3], data[idx-2], data[idx-1]], targetColor)) {
          if (!reachLeft) { stack.push([cx - 1, cy]); reachLeft = true; }
        } else if (reachLeft) { reachLeft = false; }
      }
      
      if (cx < w - 1) {
        if (colorMatch([data[idx+4], data[idx+5], data[idx+6], data[idx+7]], targetColor)) {
          if (!reachRight) { stack.push([cx + 1, cy]); reachRight = true; }
        } else if (reachRight) { reachRight = false; }
      }
      
      cy++;
      idx += w * 4;
    }
  }
  ctx.putImageData(imageData, 0, 0);
}

const drawColoringPage = (ctx, id, w, h) => {
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'black';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  const cx = w/2, cy = h/2;
  
  if (id === 'sun') {
    ctx.arc(cx, cy, 100, 0, Math.PI*2);
    for(let i=0; i<8; i++) {
      let a = i * Math.PI / 4;
      ctx.moveTo(cx + Math.cos(a)*120, cy + Math.sin(a)*120);
      ctx.lineTo(cx + Math.cos(a)*180, cy + Math.sin(a)*180);
    }
  } else if (id === 'house') {
    ctx.rect(cx - 100, cy - 50, 200, 150);
    ctx.moveTo(cx - 120, cy - 50);
    ctx.lineTo(cx, cy - 150);
    ctx.lineTo(cx + 120, cy - 50);
    ctx.closePath();
    ctx.rect(cx - 30, cy + 30, 60, 70); 
    ctx.rect(cx - 70, cy - 10, 40, 40); 
    ctx.rect(cx + 30, cy - 10, 40, 40); 
  } else if (id === 'car') {
    ctx.rect(cx - 150, cy, 300, 80);
    ctx.rect(cx - 100, cy - 70, 200, 70);
    ctx.moveTo(cx, cy - 70); ctx.lineTo(cx, cy); 
    ctx.moveTo(cx - 80, cy + 80); ctx.arc(cx - 80, cy + 80, 40, 0, Math.PI*2); 
    ctx.moveTo(cx + 80, cy + 80); ctx.arc(cx + 80, cy + 80, 40, 0, Math.PI*2); 
  } else if (id === 'flower') {
    ctx.arc(cx, cy - 50, 50, 0, Math.PI*2);
    for(let i=0; i<5; i++) {
      let a = i * Math.PI*2/5;
      ctx.moveTo(cx + Math.cos(a)*50, cy - 50 + Math.sin(a)*50);
      ctx.arc(cx + Math.cos(a)*100, cy - 50 + Math.sin(a)*100, 50, a+Math.PI, a+Math.PI*2);
    }
    ctx.moveTo(cx, cy + 50); ctx.lineTo(cx, cy + 200); 
    ctx.moveTo(cx, cy + 120); ctx.quadraticCurveTo(cx - 80, cy + 80, cx - 100, cy + 120); ctx.quadraticCurveTo(cx - 80, cy + 150, cx, cy + 120); 
  } else if (id === 'fish') {
    ctx.ellipse(cx, cy, 120, 70, 0, 0, Math.PI*2);
    ctx.moveTo(cx + 120, cy); ctx.lineTo(cx + 200, cy - 60); ctx.lineTo(cx + 200, cy + 60); ctx.closePath();
    ctx.moveTo(cx - 60, cy - 20); ctx.arc(cx - 60, cy - 20, 10, 0, Math.PI*2); 
    ctx.moveTo(cx - 80, cy + 20); ctx.arc(cx - 80, cy + 20, 20, Math.PI*0.2, Math.PI*0.8); 
  } else if (id === 'cat') {
    ctx.arc(cx, cy, 100, 0, Math.PI*2); 
    ctx.moveTo(cx - 70, cy - 70); ctx.lineTo(cx - 100, cy - 150); ctx.lineTo(cx - 20, cy - 98); 
    ctx.moveTo(cx + 70, cy - 70); ctx.lineTo(cx + 100, cy - 150); ctx.lineTo(cx + 20, cy - 98); 
    ctx.moveTo(cx - 30, cy - 20); ctx.arc(cx - 30, cy - 20, 15, 0, Math.PI*2); 
    ctx.moveTo(cx + 30, cy - 20); ctx.arc(cx + 30, cy - 20, 15, 0, Math.PI*2); 
    ctx.moveTo(cx, cy + 10); ctx.arc(cx, cy + 10, 10, 0, Math.PI*2); 
    ctx.moveTo(cx, cy + 20); ctx.quadraticCurveTo(cx - 20, cy + 40, cx - 40, cy + 20);
    ctx.moveTo(cx, cy + 20); ctx.quadraticCurveTo(cx + 20, cy + 40, cx + 40, cy + 20); 
    ctx.moveTo(cx - 40, cy + 10); ctx.lineTo(cx - 120, cy);
    ctx.moveTo(cx - 40, cy + 15); ctx.lineTo(cx - 120, cy + 20);
    ctx.moveTo(cx + 40, cy + 10); ctx.lineTo(cx + 120, cy);
    ctx.moveTo(cx + 40, cy + 15); ctx.lineTo(cx + 120, cy + 20); 
  }
  ctx.stroke();
};

const SvgCloud = ({ color, style, ...props }) => (
  <svg viewBox="0 0 512 512" fill={color} style={{ width: '100%', height: '100%', ...style }} {...props}>
    <path d="M405.3,181.3c0-47.1-38.2-85.3-85.3-85.3c-36,0-66.9,22.3-79.6,53.8C226.7,136.3,210,128,192,128 c-41.2,0-74.7,33.5-74.7,74.7c0,5.6,0.6,11,1.8,16.2C72,230.1,37.3,272.7,37.3,322.7c0,58.9,47.8,106.7,106.7,106.7h261.3 c58.9,0,106.7-47.8,106.7-106.7C512,267.4,466,221.7,405.3,181.3z" />
  </svg>
);
const SvgStar = ({ color, style, ...props }) => (
  <svg viewBox="0 0 512 512" fill={color} style={{ width: '100%', height: '100%', ...style }} {...props}>
    <path d="M256,10.6l73.4,148.7l164.1,23.8L374.7,301.9l28.1,163.5L256,388.1l-146.7,77.2l28.1-163.5L18.5,183.1 l164.1-23.8L256,10.6z" />
  </svg>
);
const SvgFlower = ({ color, style, ...props }) => (
  <svg viewBox="0 0 24 24" fill={color} style={{ width: '100%', height: '100%', ...style }} {...props}>
    <path d="M12,2C14.76,2 17,4.24 17,7C17,8.04 16.68,9.03 16.1,9.83C17.65,10.08 18.82,11.39 18.82,13C18.82,14.77 17.39,16.2 15.62,16.2C15.45,16.2 15.28,16.18 15.11,16.15C14.65,17.8 13.44,19.16 11.83,19.74C11.88,20.44 11.33,21 10.63,21C9.8,21 9.13,20.33 9.13,19.5C9.13,19.23 9.2,18.97 9.32,18.73C7.39,18.3 5.92,16.58 5.92,14.5C5.92,12.7 7.02,11.16 8.65,10.61C8.28,9.75 8.16,8.82 8.35,7.91C8.61,6.67 9.47,5.66 10.65,5.18C10.74,4.25 11.53,3.54 12.5,3.54C12.5,3.54 12,2 12,2M12,7A2,2 0 0,0 10,9A2,2 0 0,0 12,11A2,2 0 0,0 14,9A2,2 0 0,0 12,7Z" />
  </svg>
);
const SvgBalloon = ({ color, style, ...props }) => (
  <svg viewBox="0 0 512 512" fill={color} style={{ width: '100%', height: '100%', ...style }} {...props}>
    <path d="M256,14.7c-74.3,0-134.7,60.3-134.7,134.7c0,86,134.7,330,134.7,330s134.7-244.1,134.7-330C390.7,75.1,330.3,14.7,256,14.7z" />
  </svg>
);
const SvgSun = ({ color, style, ...props }) => (
  <svg viewBox="0 0 24 24" fill={color} style={{ width: '100%', height: '100%', ...style }} {...props}>
    <path d="M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,7.65C7.9,7.08 8.41,6.58 9,6.2L6.15,3.34L3.34,7M2.66,17L5.47,13.34C6.06,12.72 6.78,12.24 7.58,11.9L3.43,11.23L2.66,17M20.66,7L17.85,10.66C17.26,11.28 16.54,11.76 15.74,12.1L19.89,12.77L20.66,7M21.34,17L18.53,20.66C17.94,21.28 17.22,21.76 16.42,22.1L20.57,22.77L21.34,17M12,22L9.61,18.58C10.35,18.85 11.16,19 12,19C12.84,19 13.65,18.85 14.39,18.58L12,22Z" />
  </svg>
);
const SvgDot = ({ color, style, ...props }) => (
  <svg viewBox="0 0 24 24" fill={color} style={{ width: '100%', height: '100%', ...style }} {...props}>
    <circle cx="12" cy="12" r="10" />
  </svg>
);


const GlobalBackButton = ({ onClick }) => {
  return createPortal(
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 20, left: 20, zIndex: 9999 }}>
      <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={onClick} className="back-btn">
        ⬅ Артқа
      </motion.button>
    </motion.div>,
    document.body
  );
};

const DynamicBackground = ({ currentView }) => {
  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', zIndex: -2, overflow: 'hidden', pointerEvents: 'none' }}>
      
      {/* --- BASE DECORATIONS (12 items scattered everywhere) --- */}

      {/* 1. Cloud top-left (moving) */}
      <motion.div animate={{ x: [0, 60, 0], y: [0, -10, 0] }} transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', top: '5%', left: '8%', width: '180px', opacity: 0.55 }}>
        <SvgCloud color="#4ECDC4" />
      </motion.div>

      {/* 2. Cloud top-right (moving) */}
      <motion.div animate={{ x: [0, -70, 0] }} transition={{ duration: 30, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', top: '12%', right: '10%', width: '220px', opacity: 0.45 }}>
        <SvgCloud color="#FF6B6B" />
      </motion.div>

      {/* 3. Star bottom-right (pulsing) */}
      <motion.div animate={{ scale: [1, 1.25, 1], rotate: [0, 15, 0], opacity: [0.45, 0.65, 0.45] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', bottom: '15%', right: '12%', width: '120px' }}>
        <SvgStar color="#FFE66D" />
      </motion.div>

      {/* 4. Flower bottom-left (floating/rotating) */}
      <motion.div animate={{ y: [0, -30, 0], rotate: [0, 20, 0] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', bottom: '20%', left: '12%', width: '130px', opacity: 0.55 }}>
        <SvgFlower color="#FF2D55" />
      </motion.div>

      {/* 5. Sun top-middle (pulsing/spinning) */}
      <motion.div animate={{ rotate: 360 }} transition={{ duration: 40, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', top: '6%', left: '48%', width: '140px', opacity: 0.55 }}>
        <SvgSun color="#FFE66D" />
      </motion.div>

      {/* 6. Balloon middle-right (floating up/down) */}
      <motion.div animate={{ y: [0, -40, 0] }} transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', top: '45%', right: '8%', width: '110px', opacity: 0.5 }}>
        <SvgBalloon color="#4ECDC4" />
      </motion.div>

      {/* 7. Cloud middle-left (moving) */}
      <motion.div animate={{ x: [0, 40, 0] }} transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', top: '40%', left: '-2%', width: '250px', opacity: 0.45 }}>
        <SvgCloud color="#FFE66D" />
      </motion.div>

      {/* 8. Star middle (pulsing) */}
      <motion.div animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.6, 0.4] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', top: '35%', left: '30%', width: '80px' }}>
        <SvgStar color="#FF6B6B" />
      </motion.div>

      {/* 9. Flower center-right (floating) */}
      <motion.div animate={{ y: [0, 20, 0], rotate: [0, -15, 0] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', bottom: '40%', right: '35%', width: '90px', opacity: 0.5 }}>
        <SvgFlower color="#4ECDC4" />
      </motion.div>

      {/* 10. Star bottom-middle (pulsing) */}
      <motion.div animate={{ scale: [1, 1.2, 1], rotate: [0, -20, 0], opacity: [0.45, 0.65, 0.45] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', bottom: '8%', left: '42%', width: '100px' }}>
        <SvgStar color="#FF2D55" />
      </motion.div>

      {/* 11. Balloon center-left (floating) */}
      <motion.div animate={{ y: [0, -50, 0] }} transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', top: '65%', left: '25%', width: '100px', opacity: 0.45 }}>
        <SvgBalloon color="#FFE66D" />
      </motion.div>

      {/* 12. Dot Confetti top-right */}
      <motion.div animate={{ scale: [1, 1.5, 1], opacity: [0.3, 0.6, 0.3] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', top: '25%', right: '30%', width: '40px' }}>
        <SvgDot color="#FF6B6B" />
      </motion.div>

      {/* Contextual Decorations based on current view (extra layer) */}
      <AnimatePresence>
        {(currentView === 'rules' || currentView === 'safety' || currentView === 'safety_start' || currentView === 'safety_quiz') && (
           <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.55 }} exit={{ opacity: 0 }} style={{ position: 'absolute', top: '25%', left: '5%', width: '200px' }}>
             <SvgCloud color="#4ECDC4" />
           </motion.div>
        )}
        
        {currentView.startsWith('art') && (
           <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} exit={{ opacity: 0 }} style={{ position: 'absolute', bottom: '15%', left: '35%', width: '160px' }}>
             <SvgStar color="#FF2D55" />
           </motion.div>
        )}

        {currentView.startsWith('logic') && (
           <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} exit={{ opacity: 0 }} style={{ position: 'absolute', top: '15%', left: '35%', width: '140px' }}>
             <SvgStar color="#4ECDC4" />
           </motion.div>
        )}
        
        {currentView.startsWith('habits') && (
           <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.55 }} exit={{ opacity: 0 }} style={{ position: 'absolute', bottom: '15%', left: '8%', width: '120px' }}>
             <SvgFlower color="#FFE66D" />
           </motion.div>
        )}
        
        {currentView.startsWith('game') && (
           <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.55 }} exit={{ opacity: 0 }} style={{ position: 'absolute', bottom: '15%', left: '45%', width: '150px' }}>
             <SvgStar color="#4ECDC4" />
           </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

function App() {
  const [view, setView] = useState('main'); 
  const [modalOpen, setModalOpen] = useState(false);
  const [answerStatus, setAnswerStatus] = useState(null); 
  const [currentLessonIndex, setCurrentLessonIndex] = useState(0);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [quizWrongAnswer, setQuizWrongAnswer] = useState(null);
  const [quizCorrectAnswer, setQuizCorrectAnswer] = useState(null);
  
  const [showSoon, setShowSoon] = useState(false);
  
  // Ата-аналарға кеңес
  const [showParentsAuth, setShowParentsAuth] = useState(false);
  const [parentsAuthQuestion, setParentsAuthQuestion] = useState({ q: '7 + 8 = ?', options: [14, 15, 16], correct: 15 });
  const [parentsAuthError, setParentsAuthError] = useState(false);
  const [contactSent, setContactSent] = useState(false);

  const generateNewAuthQuestion = () => {
    const a = Math.floor(Math.random() * 10) + 5;
    const b = Math.floor(Math.random() * 10) + 5;
    const correct = a + b;
    const options = [correct, correct - 1, correct + 2].sort(() => Math.random() - 0.5);
    setParentsAuthQuestion({ q: `${a} + ${b} = ?`, options, correct });
  };

  const handleParentsAuth = (ans) => {
    if (ans === parentsAuthQuestion.correct) {
      setShowParentsAuth(false);
      setView('parents_corner');
    } else {
      setParentsAuthError(true);
      generateNewAuthQuestion();
      setTimeout(() => setParentsAuthError(false), 2000);
    }
  };
  
  const [openFaq, setOpenFaq] = useState(null);
  const [openAdvice, setOpenAdvice] = useState({});
  const toggleAdvice = (id) => setOpenAdvice(prev => ({ ...prev, [id]: !prev[id] }));

  // Құрастыру (Construction)
  const [constructShapes, setConstructShapes] = useState([]);
  const [constructQuizIdx, setConstructQuizIdx] = useState(0);
  const [constructQuizFinished, setConstructQuizFinished] = useState(false);
  const [constructQuizFeedback, setConstructQuizFeedback] = useState(null);
  const [showBuildResult, setShowBuildResult] = useState(false);
  const [activeStepModel, setActiveStepModel] = useState(null);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);

  // Ойындар
  const [memoryCards, setMemoryCards] = useState([]);
  const [flippedIndices, setFlippedIndices] = useState([]);
  const [memoryMatches, setMemoryMatches] = useState(0);

  const [puzzlePlaced, setPuzzlePlaced] = useState([]);
  const [puzzleAvailable, setPuzzleAvailable] = useState([]);

  const sortItems = [
    { id: 1, icon: '🍎', color: 'red' }, { id: 2, icon: '👖', color: 'blue' }, { id: 3, icon: '🍏', color: 'green' }, { id: 4, icon: '🍌', color: 'yellow' },
    { id: 5, icon: '🎈', color: 'red' }, { id: 6, icon: '🐳', color: 'blue' }, { id: 7, icon: '🐸', color: 'green' }, { id: 8, icon: '☀️', color: 'yellow' }
  ];
  const sortBaskets = [
    { id: 'red', color: '#FF3B30' }, { id: 'blue', color: '#007AFF' }, { id: 'green', color: '#34C759' }, { id: 'yellow', color: '#FFCC00' }
  ];
  const [sortCurrentItemIdx, setSortCurrentItemIdx] = useState(0);
  const [shuffledSortItems, setShuffledSortItems] = useState([...sortItems]);

  const mazeSize = 5;
  const mazeWalls = ['1,1', '1,2', '1,3', '1,4', '3,0', '3,1', '3,2', '3,3']; 
  const [mazePos, setMazePos] = useState({ x: 0, y: 4 });

  // Жол ережесі
  const [currentRuleScene, setCurrentRuleScene] = useState(0);
  const [ruleLight, setRuleLight] = useState('none');
  const [ruleBunnyX, setRuleBunnyX] = useState(0);
  const [ruleHandJoined, setRuleHandJoined] = useState(false);
  const [ruleBallWrong, setRuleBallWrong] = useState(false);

  // Қауіпсіздік
  const [currentSafetyScene, setCurrentSafetyScene] = useState(0);
  const [safetyWrong, setSafetyWrong] = useState(false);

  // Әдеттер
  const [habitsTracker, setHabitsTracker] = useState({ teeth: false, wash: false, toys: false, food: false, sport: false });
  const [habitTimer, setHabitTimer] = useState(20);
  const [habitTimerActive, setHabitTimerActive] = useState(false);
  const [habitWrong, setHabitWrong] = useState(false);

  // Логика
  const [logicCurrentTask, setLogicCurrentTask] = useState(1);
  const [logicQuestionIndex, setLogicQuestionIndex] = useState(0);
  const [logicWrongAnswer, setLogicWrongAnswer] = useState(null);
  const [logicCorrectAnswer, setLogicCorrectAnswer] = useState(null);
  const [logicFinished, setLogicFinished] = useState(false);

  const logicOddData = [
    { items: ['🍎', '🍌', '🚗', '🍓'], correct: '🚗' },
    { items: ['🐶', '🐱', '🐰', '✈️'], correct: '✈️' },
    { items: ['👕', '👖', '🍎', '👗'], correct: '🍎' },
    { items: ['⚽', '🏀', '🎾', '🧸'], correct: '🧸' },
    { items: ['☀️', '🌙', '⭐', '🎈'], correct: '🎈' }
  ];

  const logicPatternData = [
    { pattern: ['🔴', '🔵', '🔴', '🔵', '?'], options: ['🔴', '🔵', '🟡'], correct: '🔴' },
    { pattern: ['🔺', '🔺', '🟦', '🔺', '🔺', '?'], options: ['🔺', '🟦', '🟡'], correct: '🟦' },
    { pattern: ['⭐', '🌙', '⭐', '🌙', '⭐', '?'], options: ['⭐', '🌙', '☀️'], correct: '🌙' },
    { pattern: ['🚗', '✈️', '🚗', '✈️', '?'], options: ['🚗', '✈️', '⛵'], correct: '🚗' },
    { pattern: ['🍏', '🍎', '🍎', '🍏', '🍎', '?'], options: ['🍏', '🍎', '🍌'], correct: '🍎' }
  ];

  const logicCountData = [
    { icon: '⭐', count: 4, options: [3, 4, 5], correct: 4 },
    { icon: '🍎', count: 7, options: [6, 7, 8], correct: 7 },
    { icon: '🚗', count: 3, options: [2, 3, 4], correct: 3 },
    { icon: '🎈', count: 9, options: [8, 9, 10], correct: 9 },
    { icon: '🦋', count: 5, options: [4, 5, 6], correct: 5 }
  ];

  // Шығармашылық
  const [artColor, setArtColor] = useState('#FF3B30');
  const [artImage, setArtImage] = useState(null);
  const [artSaved, setArtSaved] = useState(false);
  const [artClearShake, setArtClearShake] = useState(false);
  const canvasRef = React.useRef(null);
  const isDrawing = React.useRef(false);

  const artColors = [
    '#FF3B30', '#FF9500', '#FFCC00', '#34C759', 
    '#007AFF', '#AF52DE', '#FF2D55', '#000000'
  ];

  const startDrawing = (e) => {
    isDrawing.current = true;
    draw(e);
  };
  const finishDrawing = () => {
    isDrawing.current = false;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) ctx.beginPath();
  };
  const draw = (e) => {
    if (!isDrawing.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);

    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = artColor;

    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handleCanvasClick = (e) => {
    if (view === 'art_coloring') {
      const canvas = canvasRef.current;
      const rect = canvas.getBoundingClientRect();
      let clientX, clientY;
      if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else {
        clientX = e.clientX;
        clientY = e.clientY;
      }
      const x = Math.floor((clientX - rect.left) * (canvas.width / rect.width));
      const y = Math.floor((clientY - rect.top) * (canvas.height / rect.height));
      
      const ctx = canvas.getContext('2d');
      floodFill(ctx, x, y, artColor);
      clickSound.play();
    }
  };

  const clearCanvas = () => {
    clickSound.play();
    setArtClearShake(true);
    setTimeout(() => setArtClearShake(false), 500);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (view === 'art_coloring' && artImage) {
        drawColoringPage(ctx, artImage, canvas.width, canvas.height);
      }
    }
  };

  const saveCanvas = () => {
    successSound.play();
    playAudio('/art_praise.mp3');
    setArtSaved(true);
    setTimeout(() => setArtSaved(false), 4000);
  };

  const handleLogicChoice = (choice, correct, taskNum) => {
    if (choice === correct) {
      setLogicCorrectAnswer(choice);
      successSound.play();
      if (taskNum === 1) playAudio('/logic_odd_right.mp3');
      else if (taskNum === 2) playAudio('/logic_pattern_right.mp3');
      else if (taskNum === 3) playAudio('/logic_count_right.mp3');

      setTimeout(() => {
        if (logicQuestionIndex < 4) {
          setLogicCorrectAnswer(null);
          setLogicQuestionIndex(prev => prev + 1);
        } else {
          setLogicFinished(true);
          playAudio('/logic_finish.mp3');
        }
      }, 2000);
    } else {
      setLogicWrongAnswer(choice);
      playAudio('/logic_wrong.mp3');
      setTimeout(() => setLogicWrongAnswer(null), 1000);
    }
  };

  const mainCards = [
    { id: 1, icon: '📚', title: 'Ұйымдастырылған іс-әрекет', colorClass: 'card-1', action: 'lessons_menu' },
    { id: 2, icon: '🎮', title: 'Ойындар', colorClass: 'card-2', action: 'games_menu' },
    { id: 3, icon: '🚦', title: 'Жол ережесі', colorClass: 'card-3', action: 'rules_start' },
    { id: 4, icon: '🦺', title: 'Қауіпсіздік', colorClass: 'card-4', action: 'safety_start' },
    { id: 5, icon: '🍎', title: 'Әдеттер', colorClass: 'card-5', action: 'habits_menu' },
    { id: 6, icon: '🎨', title: 'Шығармашылық', colorClass: 'card-6', action: 'art_menu' },
    { id: 7, icon: '🧩', title: 'Логика', colorClass: 'card-7', action: 'logic_menu' },
    { id: 8, icon: '🧱', title: 'Құрастыру', colorClass: 'card-2', action: 'construction_menu' },
    { id: 9, icon: '👨‍👩‍👧‍👦', title: 'Ата-аналарға кеңес', colorClass: 'card-5', action: 'parents_auth' },
  ];

  const lessonMenuCards = [
    { id: 1, icon: '🅰️', title: 'Әріптер', colorClass: 'card-1', action: 'lesson_letters' },
    { id: 2, icon: '1️⃣', title: 'Сандар', colorClass: 'card-2', action: 'lesson_numbers' },
    { id: 3, icon: '🎨', title: 'Түстер', colorClass: 'card-3', action: 'lesson_colors' },
    { id: 4, icon: '🐶', title: 'Жануарлар', colorClass: 'card-4', action: 'lesson_animals' },
    { id: 5, icon: '🔺', title: 'Пішіндер', colorClass: 'card-5', action: 'lesson_shapes' },
  ];

  const gamesMenuCards = [
    { id: 1, icon: '🃏', title: 'Жұпты тап', colorClass: 'card-1', action: 'game_memory' },
    { id: 2, icon: '🧩', title: 'Суретті құрастыр', colorClass: 'card-2', action: 'game_puzzle' },
    { id: 3, icon: '🎨', title: 'Түсіне қарай сұрыпта', colorClass: 'card-3', action: 'game_sort' },
    { id: 4, icon: '🌀', title: 'Лабиринт', colorClass: 'card-4', action: 'game_maze' },
  ];

  // ...Данные уроков...
  const lettersLessonData = [ { text: "А - Алма", icon: "🍎", audio: "/a_alma.mp3?v=2" }, { text: "Б - Балық", icon: "🐟", audio: "/b_balyq.mp3?v=3" }, { text: "Г - Гүл", icon: "🌸", audio: "/g_gul.mp3?v=3" }, { text: "Д - Доп", icon: "⚽", audio: "/d_dop.mp3?v=3" } ];
  const numbersLessonData = [ { num: 1, text: "Бір", icon: "🍎", count: 1, audio: "/num_1.mp3" }, { num: 2, text: "Екі", icon: "⭐", count: 2, audio: "/num_2.mp3" }, { num: 3, text: "Үш", icon: "🎈", count: 3, audio: "/num_3.mp3" }, { num: 4, text: "Төрт", icon: "🌸", count: 4, audio: "/num_4.mp3" }, { num: 5, text: "Бес", icon: "🧸", count: 5, audio: "/num_5.mp3" }, { num: 6, text: "Алты", icon: "🚗", count: 6, audio: "/num_6.mp3" }, { num: 7, text: "Жеті", icon: "⚽", count: 7, audio: "/num_7.mp3" }, { num: 8, text: "Сегіз", icon: "🦋", count: 8, audio: "/num_8.mp3" }, { num: 9, text: "Тоғыз", icon: "🐟", count: 9, audio: "/num_9.mp3" }, { num: 10, text: "Он", icon: "🍃", count: 10, audio: "/num_10.mp3" } ];
  const numbersQuizQuestions = [ { count: 5, icon: '⭐', options: [3, 5, 8], correct: 5 }, { count: 8, icon: '🦋', options: [6, 8, 9], correct: 8 }, { count: 3, icon: '🎈', options: [1, 3, 4], correct: 3 } ];
  const colorsLessonData = [ { text: "Қызыл", color: "#FF3B30", items: ["🍎", "🍅", "🎈"], audio: "/col_red.mp3" }, { text: "Сары", color: "#FFCC00", items: ["🍌", "☀️", "🐥"], audio: "/col_yellow.mp3" }, { text: "Көк", color: "#007AFF", items: ["🚙", "🐳", "👖"], audio: "/col_blue.mp3" }, { text: "Жасыл", color: "#34C759", items: ["🐸", "🍏", "🌲"], audio: "/col_green.mp3" }, { text: "Қызғылт", color: "#FF2D55", items: ["🌸", "🐷", "🎀"], audio: "/col_pink.mp3" }, { text: "Күлгін", color: "#AF52DE", items: ["🍇", "🍆", "☂️"], audio: "/col_purple.mp3" }, { text: "Қызғылт сары", color: "#FF9500", items: ["🍊", "🦊", "🥕"], audio: "/col_orange.mp3" }, { text: "Қоңыр", color: "#A2845E", items: ["🐻", "🌰", "🚪"], audio: "/col_brown.mp3" } ];
  const colorsQuizQuestions = [ { icon: '🍎', options: ["#FF3B30", "#34C759", "#007AFF"], correct: "#FF3B30" }, { icon: '☀️', options: ["#FF9500", "#FFCC00", "#AF52DE"], correct: "#FFCC00" }, { icon: '🐸', options: ["#34C759", "#FF2D55", "#007AFF"], correct: "#34C759" } ];
  const animalsLessonData = [ { text: "Мысық", soundText: "Мияу!", icon: "🐱", audio: "/anim_cat.mp3", soundAudio: "/sound_cat.mp3" }, { text: "Ит", soundText: "Ау-ау!", icon: "🐶", audio: "/anim_dog.mp3", soundAudio: "/sound_dog.mp3" }, { text: "Қоян", soundText: "Сек-сек!", icon: "🐰", audio: "/anim_rabbit.mp3", soundAudio: "/sound_rabbit.mp3" }, { text: "Аю", soundText: "Р-р-р!", icon: "🐻", audio: "/anim_bear.mp3", soundAudio: "/sound_bear.mp3" }, { text: "Түлкі", soundText: "Тяф-тяф!", icon: "🦊", audio: "/anim_fox.mp3", soundAudio: "/sound_fox.mp3" }, { text: "Піл", soundText: "Ту-ту!", icon: "🐘", audio: "/anim_elephant.mp3", soundAudio: "/sound_elephant.mp3" }, { text: "Арыстан", soundText: "Р-р-р!", icon: "🦁", audio: "/anim_lion.mp3", soundAudio: "/sound_lion.mp3" }, { text: "Сиыр", soundText: "Мөө!", icon: "🐮", audio: "/anim_cow.mp3", soundAudio: "/sound_cow.mp3" } ];
  const animalsQuizQuestions = [ { soundText: "Мияу!", options: ["🐰", "🐱", "🐶"], correct: "🐱" }, { soundText: "Ту-ту!", options: ["🐘", "🐻", "🦁"], correct: "🐘" }, { soundText: "Мөө!", options: ["🦊", "🐰", "🐮"], correct: "🐮" } ];
  
  const ShapeSVG = ({ type, color, size = '200px' }) => {
    const commonStyle = { width: size, height: size, fill: color, filter: 'drop-shadow(0 10px 20px rgba(0,0,0,0.2))' };
    switch (type) {
      case 'circle': return <svg viewBox="0 0 100 100" style={commonStyle}><circle cx="50" cy="50" r="45"/></svg>;
      case 'square': return <svg viewBox="0 0 100 100" style={commonStyle}><rect x="10" y="10" width="80" height="80" rx="10"/></svg>;
      case 'triangle': return <svg viewBox="0 0 100 100" style={commonStyle}><polygon points="50,10 90,90 10,90" strokeLinejoin="round" /></svg>;
      case 'rect': return <svg viewBox="0 0 100 100" style={commonStyle}><rect x="5" y="25" width="90" height="50" rx="5"/></svg>;
      case 'star': return <svg viewBox="0 0 100 100" style={commonStyle}><polygon points="50,5 61,35 98,35 68,57 79,91 50,70 21,91 32,57 2,35 39,35"/></svg>;
      case 'heart': return <svg viewBox="0 0 100 100" style={commonStyle}><path d="M50 88.9 C 20.9 59.9 5 44 5 25.6 C 5 12 15.6 1.3 29.2 1.3 C 36.9 1.3 44.2 4.9 49.3 10.5 L 50 11.2 L 50.7 10.5 C 55.8 4.9 63.1 1.3 70.8 1.3 C 84.4 1.3 95 12 95 25.6 C 95 44 79.1 59.9 50 88.9 Z"/></svg>;
      default: return null;
    }
  };

  const shapesLessonData = [ { text: "Дөңгелек", type: "circle", color: "#FF3B30", items: ["⚽", "☀️"], audio: "/shape_circle.mp3" }, { text: "Шаршы", type: "square", color: "#007AFF", items: ["🎁", "🖼️"], audio: "/shape_square.mp3" }, { text: "Үшбұрыш", type: "triangle", color: "#34C759", items: ["🍕", "⛺"], audio: "/shape_triangle.mp3" }, { text: "Тіктөртбұрыш", type: "rect", color: "#FF9500", items: ["🚪", "📱"], audio: "/shape_rect.mp3" }, { text: "Жұлдыз", type: "star", color: "#FFCC00", items: ["🌟", "🌠"], audio: "/shape_star.mp3" }, { text: "Жүрек", type: "heart", color: "#FF2D55", items: ["💖", "🍓"], audio: "/shape_heart.mp3" } ];
  const shapesQuizQuestions = [ { icon: '⚽', options: ["triangle", "square", "circle"], correct: "circle" }, { icon: '🍕', options: ["triangle", "circle", "rect"], correct: "triangle" }, { icon: '📱', options: ["star", "rect", "heart"], correct: "rect" } ];

  const constructionQuizData = [
    { id: 1, image: [ {type: 'square', color: '#FFCC00', x: 50, y: 50}, {type: 'triangle', color: '#FF3B30', x: 50, y: -30} ], options: [{text: 'Үй', icon: '🏠'}, {text: 'Машина', icon: '🚗'}, {text: 'Зымыран', icon: '🚀'}], correct: 'Үй' },
    { id: 2, image: [ {type: 'rect', color: '#007AFF', x: 60, y: 40}, {type: 'circle', color: '#333', x: 20, y: 70, size: '40px'}, {type: 'circle', color: '#333', x: 100, y: 70, size: '40px'} ], options: [{text: 'Үй', icon: '🏠'}, {text: 'Машина', icon: '🚗'}, {text: 'Кеме', icon: '🚢'}], correct: 'Машина' },
    { id: 3, image: [ {type: 'rect', color: '#FF9500', x: 50, y: 40, h: '80px', w: '40px'}, {type: 'triangle', color: '#34C759', x: 50, y: -20}, {type: 'triangle', color: '#FF3B30', x: 50, y: 100, rotate: 180} ], options: [{text: 'Зымыран', icon: '🚀'}, {text: 'Мұнара', icon: '🗼'}, {text: 'Гүл', icon: '🌸'}], correct: 'Зымыран' },
    { id: 4, image: [ {type: 'rect', color: '#34C759', x: 50, y: 80, h: '30px'}, {type: 'rect', color: '#34C759', x: 50, y: 40, h: '30px'}, {type: 'rect', color: '#34C759', x: 50, y: 0, h: '30px'} ], options: [{text: 'Мұнара', icon: '🗼'}, {text: 'Ёлка', icon: '🎄'}, {text: 'Адам', icon: '🧍'}], correct: 'Мұнара' },
    { id: 5, image: [ {type: 'triangle', color: '#34C759', x: 50, y: 60}, {type: 'triangle', color: '#34C759', x: 50, y: 30}, {type: 'triangle', color: '#34C759', x: 50, y: 0} ], options: [{text: 'Мұнара', icon: '🗼'}, {text: 'Ёлка', icon: '🎄'}, {text: 'Гүл', icon: '🌸'}], correct: 'Ёлка' }
  ];

  const constructionStepsData = [
    {
      id: 'tower', title: 'Мұнара', level: 'Жеңіл', color: 'bg-green-100 border-green-400',
      resultImg: [ {type: 'square', color: '#007AFF', x:50, y:80, size: '60px'}, {type: 'square', color: '#FF3B30', x:50, y:30, size: '60px'}, {type: 'triangle', color: '#FFCC00', x:50, y:-20, size: '60px'} ],
      steps: [
        { text: '1-қадам: Көк текшені қой', img: [{type: 'square', color: '#007AFF', x:50, y:80, size: '60px'}] },
        { text: '2-қадам: Үстіне қызыл текшені қой', img: [{type: 'square', color: '#007AFF', x:50, y:80, size: '60px'}, {type: 'square', color: '#FF3B30', x:50, y:30, size: '60px'}] },
        { text: '3-қадам: Ең жоғарыға сары үшбұрыш қой', img: [{type: 'square', color: '#007AFF', x:50, y:80, size: '60px'}, {type: 'square', color: '#FF3B30', x:50, y:30, size: '60px'}, {type: 'triangle', color: '#FFCC00', x:50, y:-20, size: '60px'}] },
      ]
    },
    {
      id: 'house', title: 'Үй', level: 'Орташа', color: 'bg-orange-100 border-orange-400',
      resultImg: [ {type: 'square', color: '#FFCC00', x:50, y:60, size: '80px'}, {type: 'triangle', color: '#FF3B30', x:50, y:10, size: '80px'} ],
      steps: [
        { text: '1-қадам: Сары текшені қой', img: [{type: 'square', color: '#FFCC00', x:50, y:60, size: '80px'}] },
        { text: '2-қадам: Үстіне қызыл шатыр қой', img: [{type: 'square', color: '#FFCC00', x:50, y:60, size: '80px'}, {type: 'triangle', color: '#FF3B30', x:50, y:10, size: '80px'}] },
      ]
    },
    {
      id: 'tree', title: 'Шырша', level: 'Орташа', color: 'bg-green-100 border-green-500',
      resultImg: [ {type: 'square', color: '#A2845E', x:50, y:90, size: '40px'}, {type: 'triangle', color: '#34C759', x:50, y:50, size: '70px'}, {type: 'triangle', color: '#34C759', x:50, y:20, size: '60px'}, {type: 'triangle', color: '#34C759', x:50, y:-10, size: '50px'} ],
      steps: [
        { text: '1-қадам: Қоңыр текшені (діңгек) қой', img: [{type: 'square', color: '#A2845E', x:50, y:90, size: '40px'}] },
        { text: '2-қадам: Үлкен жасыл үшбұрышты қой', img: [{type: 'square', color: '#A2845E', x:50, y:90, size: '40px'}, {type: 'triangle', color: '#34C759', x:50, y:50, size: '70px'}] },
        { text: '3-қадам: Орташа жасыл үшбұрышты үстіне қой', img: [{type: 'square', color: '#A2845E', x:50, y:90, size: '40px'}, {type: 'triangle', color: '#34C759', x:50, y:50, size: '70px'}, {type: 'triangle', color: '#34C759', x:50, y:20, size: '60px'}] },
        { text: '4-қадам: Ең кішкентай үшбұрышты төбесіне қой', img: [{type: 'square', color: '#A2845E', x:50, y:90, size: '40px'}, {type: 'triangle', color: '#34C759', x:50, y:50, size: '70px'}, {type: 'triangle', color: '#34C759', x:50, y:20, size: '60px'}, {type: 'triangle', color: '#34C759', x:50, y:-10, size: '50px'}] },
      ]
    },
    {
      id: 'car', title: 'Машина', level: 'Қиын', color: 'bg-blue-100 border-blue-400',
      resultImg: [ {type: 'rect', color: '#007AFF', x:50, y:50, size: '90px'}, {type: 'circle', color: '#333', x:25, y:70, size: '30px'}, {type: 'circle', color: '#333', x:75, y:70, size: '30px'}, {type: 'square', color: '#FF3B30', x:40, y:15, size: '40px'} ],
      steps: [
        { text: '1-қадам: Көк тіктөртбұрышты қой', img: [{type: 'rect', color: '#007AFF', x:50, y:50, size: '90px'}] },
        { text: '2-қадам: Астына екі дөңгелек қой', img: [{type: 'rect', color: '#007AFF', x:50, y:50, size: '90px'}, {type: 'circle', color: '#333', x:25, y:70, size: '30px'}, {type: 'circle', color: '#333', x:75, y:70, size: '30px'}] },
        { text: '3-қадам: Үстіне қызыл кабина қой', img: [{type: 'rect', color: '#007AFF', x:50, y:50, size: '90px'}, {type: 'circle', color: '#333', x:25, y:70, size: '30px'}, {type: 'circle', color: '#333', x:75, y:70, size: '30px'}, {type: 'square', color: '#FF3B30', x:40, y:15, size: '40px'}] },
      ]
    },
    {
      id: 'rocket', title: 'Зымыран', level: 'Жеңіл', color: 'bg-purple-100 border-purple-400',
      resultImg: [ {type: 'rect', color: '#FFCC00', x: 50, y: 50, size: '80px', rotate: 90}, {type: 'triangle', color: '#FF3B30', x: 50, y: -10, size: '55px'}, {type: 'triangle', color: '#007AFF', x: 25, y: 70, size: '40px', rotate: -45}, {type: 'triangle', color: '#007AFF', x: 75, y: 70, size: '40px', rotate: 45} ],
      steps: [
        { text: '1-қадам: Сары тіктөртбұрышты (денесін) қой', img: [{type: 'rect', color: '#FFCC00', x: 50, y: 50, size: '80px', rotate: 90}] },
        { text: '2-қадам: Төбесіне қызыл үшбұрышты қой', img: [{type: 'rect', color: '#FFCC00', x: 50, y: 50, size: '80px', rotate: 90}, {type: 'triangle', color: '#FF3B30', x: 50, y: -10, size: '55px'}] },
        { text: '3-қадам: Екі жағына көк қанаттарын қой', img: [{type: 'rect', color: '#FFCC00', x: 50, y: 50, size: '80px', rotate: 90}, {type: 'triangle', color: '#FF3B30', x: 50, y: -10, size: '55px'}, {type: 'triangle', color: '#007AFF', x: 25, y: 70, size: '40px', rotate: -45}, {type: 'triangle', color: '#007AFF', x: 75, y: 70, size: '40px', rotate: 45}] }
      ]
    },
    {
      id: 'robot', title: 'Робот', level: 'Орташа', color: 'bg-gray-200 border-gray-400',
      resultImg: [ {type: 'square', color: '#A2845E', x:50, y:15, size:'40px'}, {type: 'square', color: '#007AFF', x:50, y:60, size:'50px'}, {type: 'rect', color: '#FFCC00', x:15, y:60, size:'30px', rotate: 90}, {type: 'rect', color: '#FFCC00', x:85, y:60, size:'30px', rotate: 90}, {type: 'rect', color: '#FFCC00', x:35, y:100, size:'30px', rotate: 90}, {type: 'rect', color: '#FFCC00', x:65, y:100, size:'30px', rotate: 90}, {type: 'triangle', color: '#FF3B30', x:50, y:-10, size:'20px'} ],
      steps: [
        { text: '1-қадам: Көк текшені (денесін) қой', img: [{type: 'square', color: '#007AFF', x:50, y:60, size:'50px'}] },
        { text: '2-қадам: Үстіне қоңыр текшені (басын) қой', img: [{type: 'square', color: '#007AFF', x:50, y:60, size:'50px'}, {type: 'square', color: '#A2845E', x:50, y:15, size:'40px'}] },
        { text: '3-қадам: Басына қызыл үшбұрышты (антенна) қой', img: [{type: 'square', color: '#007AFF', x:50, y:60, size:'50px'}, {type: 'square', color: '#A2845E', x:50, y:15, size:'40px'}, {type: 'triangle', color: '#FF3B30', x:50, y:-10, size:'20px'}] },
        { text: '4-қадам: Екі жағына сары қолдарын қой', img: [{type: 'square', color: '#007AFF', x:50, y:60, size:'50px'}, {type: 'square', color: '#A2845E', x:50, y:15, size:'40px'}, {type: 'triangle', color: '#FF3B30', x:50, y:-10, size:'20px'}, {type: 'rect', color: '#FFCC00', x:15, y:60, size:'30px', rotate: 90}, {type: 'rect', color: '#FFCC00', x:85, y:60, size:'30px', rotate: 90}] },
        { text: '5-қадам: Астына сары аяқтарын қой', img: [{type: 'square', color: '#007AFF', x:50, y:60, size:'50px'}, {type: 'square', color: '#A2845E', x:50, y:15, size:'40px'}, {type: 'triangle', color: '#FF3B30', x:50, y:-10, size:'20px'}, {type: 'rect', color: '#FFCC00', x:15, y:60, size:'30px', rotate: 90}, {type: 'rect', color: '#FFCC00', x:85, y:60, size:'30px', rotate: 90}, {type: 'rect', color: '#FFCC00', x:35, y:100, size:'30px', rotate: 90}, {type: 'rect', color: '#FFCC00', x:65, y:100, size:'30px', rotate: 90}] }
      ]
    },
    {
      id: 'ship', title: 'Кеме', level: 'Орташа', color: 'bg-cyan-100 border-cyan-400',
      resultImg: [ {type: 'rect', color: '#FF3B30', x:50, y:80, size:'100px'}, {type: 'rect', color: '#A2845E', x:50, y:45, size:'50px', rotate: 90}, {type: 'triangle', color: '#007AFF', x:65, y:40, size:'40px', rotate: 90}, {type: 'triangle', color: '#007AFF', x:35, y:50, size:'30px', rotate: -90}, {type: 'triangle', color: '#FFCC00', x:50, y:15, size:'20px', rotate: 90}, {type: 'circle', color: '#FFF', x:50, y:80, size:'20px'} ],
      steps: [
        { text: '1-қадам: Қызыл тіктөртбұрышты (қайықты) қой', img: [{type: 'rect', color: '#FF3B30', x:50, y:80, size:'100px'}] },
        { text: '2-қадам: Ортасына қоңыр мачтаны қой', img: [{type: 'rect', color: '#FF3B30', x:50, y:80, size:'100px'}, {type: 'rect', color: '#A2845E', x:50, y:45, size:'50px', rotate: 90}] },
        { text: '3-қадам: Екі жағына көк желкендерді (үшбұрыштар) қой', img: [{type: 'rect', color: '#FF3B30', x:50, y:80, size:'100px'}, {type: 'rect', color: '#A2845E', x:50, y:45, size:'50px', rotate: 90}, {type: 'triangle', color: '#007AFF', x:65, y:40, size:'40px', rotate: 90}, {type: 'triangle', color: '#007AFF', x:35, y:50, size:'30px', rotate: -90}] },
        { text: '4-қадам: Төбесіне сары жалаушаны қой', img: [{type: 'rect', color: '#FF3B30', x:50, y:80, size:'100px'}, {type: 'rect', color: '#A2845E', x:50, y:45, size:'50px', rotate: 90}, {type: 'triangle', color: '#007AFF', x:65, y:40, size:'40px', rotate: 90}, {type: 'triangle', color: '#007AFF', x:35, y:50, size:'30px', rotate: -90}, {type: 'triangle', color: '#FFCC00', x:50, y:15, size:'20px', rotate: 90}] },
        { text: '5-қадам: Қайыққа ақ терезе (дөңгелек) қой', img: [{type: 'rect', color: '#FF3B30', x:50, y:80, size:'100px'}, {type: 'rect', color: '#A2845E', x:50, y:45, size:'50px', rotate: 90}, {type: 'triangle', color: '#007AFF', x:65, y:40, size:'40px', rotate: 90}, {type: 'triangle', color: '#007AFF', x:35, y:50, size:'30px', rotate: -90}, {type: 'triangle', color: '#FFCC00', x:50, y:15, size:'20px', rotate: 90}, {type: 'circle', color: '#FFF', x:50, y:80, size:'20px'}] }
      ]
    },
    {
      id: 'castle', title: 'Қамал', level: 'Қиын', color: 'bg-stone-200 border-stone-400',
      resultImg: [ {type: 'square', color: '#A2845E', x:20, y:80, size:'50px'}, {type: 'square', color: '#A2845E', x:80, y:80, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:20, y:30, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:80, y:30, size:'50px'}, {type: 'rect', color: '#FFCC00', x:50, y:90, size:'60px'}, {type: 'rect', color: '#333', x:50, y:100, size:'25px', rotate: 90}, {type: 'circle', color: '#007AFF', x:20, y:70, size:'15px'}, {type: 'circle', color: '#007AFF', x:80, y:70, size:'15px'}, {type: 'circle', color: '#FFCC00', x:50, y:0, size:'40px'} ],
      steps: [
        { text: '1-қадам: Екі қоңыр текшені (мұнараларды) қой', img: [{type: 'square', color: '#A2845E', x:20, y:80, size:'50px'}, {type: 'square', color: '#A2845E', x:80, y:80, size:'50px'}] },
        { text: '2-қадам: Үстіне қызыл шатырларын қой', img: [{type: 'square', color: '#A2845E', x:20, y:80, size:'50px'}, {type: 'square', color: '#A2845E', x:80, y:80, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:20, y:30, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:80, y:30, size:'50px'}] },
        { text: '3-қадам: Ортасына сары қабырғаны қой', img: [{type: 'square', color: '#A2845E', x:20, y:80, size:'50px'}, {type: 'square', color: '#A2845E', x:80, y:80, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:20, y:30, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:80, y:30, size:'50px'}, {type: 'rect', color: '#FFCC00', x:50, y:90, size:'60px'}] },
        { text: '4-қадам: Қабырғаға қара есікті қой', img: [{type: 'square', color: '#A2845E', x:20, y:80, size:'50px'}, {type: 'square', color: '#A2845E', x:80, y:80, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:20, y:30, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:80, y:30, size:'50px'}, {type: 'rect', color: '#FFCC00', x:50, y:90, size:'60px'}, {type: 'rect', color: '#333', x:50, y:100, size:'25px', rotate: 90}] },
        { text: '5-қадам: Мұнараларға көк терезелерді қой', img: [{type: 'square', color: '#A2845E', x:20, y:80, size:'50px'}, {type: 'square', color: '#A2845E', x:80, y:80, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:20, y:30, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:80, y:30, size:'50px'}, {type: 'rect', color: '#FFCC00', x:50, y:90, size:'60px'}, {type: 'rect', color: '#333', x:50, y:100, size:'25px', rotate: 90}, {type: 'circle', color: '#007AFF', x:20, y:70, size:'15px'}, {type: 'circle', color: '#007AFF', x:80, y:70, size:'15px'}] },
        { text: '6-қадам: Жоғарыға сары күнді қой', img: [{type: 'square', color: '#A2845E', x:20, y:80, size:'50px'}, {type: 'square', color: '#A2845E', x:80, y:80, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:20, y:30, size:'50px'}, {type: 'triangle', color: '#FF3B30', x:80, y:30, size:'50px'}, {type: 'rect', color: '#FFCC00', x:50, y:90, size:'60px'}, {type: 'rect', color: '#333', x:50, y:100, size:'25px', rotate: 90}, {type: 'circle', color: '#007AFF', x:20, y:70, size:'15px'}, {type: 'circle', color: '#007AFF', x:80, y:70, size:'15px'}, {type: 'circle', color: '#FFCC00', x:50, y:0, size:'40px'}] }
      ]
    },
    {
      id: 'flower', title: 'Гүл', level: 'Жеңіл', color: 'bg-pink-100 border-pink-400',
      resultImg: [ {type: 'rect', color: '#34C759', x:50, y:100, size:'50px', rotate: 90}, {type: 'circle', color: '#FFCC00', x:50, y:40, size:'40px'}, {type: 'circle', color: '#FF2D55', x:50, y:10, size:'30px'}, {type: 'circle', color: '#FF2D55', x:50, y:70, size:'30px'}, {type: 'circle', color: '#FF2D55', x:20, y:40, size:'30px'}, {type: 'circle', color: '#FF2D55', x:80, y:40, size:'30px'} ],
      steps: [
        { text: '1-қадам: Жасыл тіктөртбұрышты (сабағын) қой', img: [{type: 'rect', color: '#34C759', x:50, y:100, size:'50px', rotate: 90}] },
        { text: '2-қадам: Ортасына сары дөңгелек қой', img: [{type: 'rect', color: '#34C759', x:50, y:100, size:'50px', rotate: 90}, {type: 'circle', color: '#FFCC00', x:50, y:40, size:'40px'}] },
        { text: '3-қадам: Жоғары және төмен қызыл жапырақшаларын қой', img: [{type: 'rect', color: '#34C759', x:50, y:100, size:'50px', rotate: 90}, {type: 'circle', color: '#FFCC00', x:50, y:40, size:'40px'}, {type: 'circle', color: '#FF2D55', x:50, y:10, size:'30px'}, {type: 'circle', color: '#FF2D55', x:50, y:70, size:'30px'}] },
        { text: '4-қадам: Оң және сол жағына қызыл жапырақшаларын қой', img: [{type: 'rect', color: '#34C759', x:50, y:100, size:'50px', rotate: 90}, {type: 'circle', color: '#FFCC00', x:50, y:40, size:'40px'}, {type: 'circle', color: '#FF2D55', x:50, y:10, size:'30px'}, {type: 'circle', color: '#FF2D55', x:50, y:70, size:'30px'}, {type: 'circle', color: '#FF2D55', x:20, y:40, size:'30px'}, {type: 'circle', color: '#FF2D55', x:80, y:40, size:'30px'}] }
      ]
    },
  ];

  const rulesQuizQuestions = [
    { text: "Қызыл жарық жанды. Не істейміз?", options: [{ id: 'stop', icon: '🛑' }, { id: 'walk', icon: '🚶' }], correct: 'stop' },
    { text: "Жолдан қай жерде өтеміз?", options: [{ id: 'zebra', icon: '🦓' }, { id: 'car', icon: '🚗' }], correct: 'zebra' },
    { text: "Доп жолға түсіп кетті. Не істейміз?", options: [{ id: 'run', icon: '🏃' }, { id: 'adult', icon: '🧑' }], correct: 'adult' },
  ];

  const safetyQuizQuestions = [
    { text: "Үстелде ыстық шәйнек тұр. Не істейміз?", options: [{ id: 'touch', icon: '🖐️ ♨️' }, { id: 'adult', icon: '🧑' }], correct: 'adult' },
    { text: "Бейтаныс адам есік қағып тұр. Ашамыз ба?", options: [{ id: 'open', icon: '🚪 🖐️' }, { id: 'adult', icon: '🧑' }], correct: 'adult' },
    { text: "Адасып қалсаң, кімге барасың?", options: [{ id: 'stranger', icon: '👤' }, { id: 'guard', icon: '👮' }], correct: 'guard' },
  ];

  useEffect(() => {
    if (view === 'main') playAudio('/greeting.mp3');
  }, []);

  useEffect(() => {
    if (view === 'numbers_quiz') playAudio('/quiz_numbers.mp3');
    else if (view === 'colors_quiz') playAudio('/quiz_colors.mp3');
    else if (view === 'animals_quiz') playAudio('/quiz_animals.mp3');
    else if (view === 'shapes_quiz') playAudio('/quiz_shapes.mp3');
    else if (view === 'rules_quiz') playAudio(`/quiz_rules_${currentQuizIndex}.mp3`);
    else if (view === 'safety_quiz') playAudio(`/quiz_safety_${currentQuizIndex}.mp3`);
    else if (view === 'habits_menu') playAudio('/habits_greet.mp3');
    else if (view === 'habits_teeth') playAudio('/habits_teeth.mp3');
    else if (view === 'habits_wash') playAudio('/habits_wash.mp3');
    else if (view === 'habits_toys') playAudio('/habits_toys.mp3');
    else if (view === 'habits_food') playAudio('/habits_food.mp3');
    else if (view === 'habits_sport') playAudio('/habits_sport.mp3');
    else if (view === 'art_menu') playAudio('/art_greet.mp3');
    else if (view === 'logic_menu') playAudio('/logic_greet.mp3');
    else if (view === 'construction_menu') playAudio('/construction_greet.mp3');
    else if (view === 'construction_build') playAudio('/construction_build.mp3');
    else if (view === 'construction_quiz') playAudio(`/construction_quiz_${currentQuizIndex}.mp3`);
  }, [view, currentQuizIndex]);

  useEffect(() => {
    if ((view === 'art_draw' || view === 'art_coloring') && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (view === 'art_coloring' && artImage) {
        drawColoringPage(ctx, artImage, canvas.width, canvas.height);
      }
    }
  }, [view, artImage]);

  useEffect(() => {
    let interval = null;
    if (habitTimerActive && habitTimer > 0) {
      interval = setInterval(() => setHabitTimer(prev => prev - 1), 1000);
    } else if (habitTimerActive && habitTimer === 0) {
      setHabitTimerActive(false);
      timerBgSound.stop();
      successSound.play();
      playAudio('/habits_praise.mp3');
      if (view === 'habits_teeth') setHabitsTracker(prev => ({...prev, teeth: true}));
      if (view === 'habits_wash') setHabitsTracker(prev => ({...prev, wash: true}));
      setTimeout(() => setView('habits_menu'), 3000);
    }
    return () => clearInterval(interval);
  }, [habitTimerActive, habitTimer, view]);

  const Mascot = ({ customText }) => (
    <div className="mascot-section">
      <div className="speech-bubble">{customText}</div>
      <motion.img 
        src="/mascot.png" alt="Көңілді қоян" className="mascot-img"
        style={{ originX: 0.5, originY: 1 }}
        animate={{ y: [0, -15, -5, -10, 0], rotate: [0, 3, -2, 1, 0], scaleY: [1, 1, 1, 0.9, 0.1, 0.9, 1] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        whileTap={{ scale: 0.95 }} onClick={() => { clickSound.play(); playAudio('/happy.mp3'); }}
      />
    </div>
  );

  const lessonNext = (dataList, quizView, finishAudio) => {
    clickSound.play();
    if (currentLessonIndex < dataList.length - 1) {
      setCurrentLessonIndex(currentLessonIndex + 1); playAudio(dataList[currentLessonIndex + 1].audio);
    } else if (quizView) {
      setView(quizView); setCurrentQuizIndex(0); setQuizWrongAnswer(null); setQuizCorrectAnswer(null);
    } else {
      setView(quizView + '_finish'); playAudio(finishAudio);
    }
  };

  const lessonPrev = (dataList) => {
    clickSound.play();
    if (currentLessonIndex > 0) {
      setCurrentLessonIndex(currentLessonIndex - 1); playAudio(dataList[currentLessonIndex - 1].audio);
    } else setView('lessons_menu');
  };

  const handleQuizChoice = (choice, correctChoice, questionsList, finishView, finishAudio) => {
    if (quizCorrectAnswer !== null) return;
    if (choice === correctChoice) {
      successSound.play();
      setQuizCorrectAnswer(choice);
      setTimeout(() => {
        setQuizCorrectAnswer(null);
        if (currentQuizIndex < questionsList.length - 1) {
          setQuizWrongAnswer(null); setCurrentQuizIndex(currentQuizIndex + 1);
        } else {
          setView(finishView); playAudio(finishAudio);
        }
      }, 1000);
    } else {
      clickSound.play(); setQuizWrongAnswer(choice); playAudio('/num_try_again.mp3'); 
      setTimeout(() => setQuizWrongAnswer(null), 800);
    }
  };

  // --- ИГРЫ ---
  const startGameMemory = () => { setView('game_memory'); setMemoryCards(generateMemoryCards()); setFlippedIndices([]); setMemoryMatches(0); };
  const startGamePuzzle = () => { setView('game_puzzle'); setPuzzlePlaced([]); setPuzzleAvailable([0,1,2,3,4,5].sort(() => Math.random() - 0.5)); };
  const startGameSort = () => { setView('game_sort'); setSortCurrentItemIdx(0); setShuffledSortItems([...sortItems].sort(() => Math.random() - 0.5)); };
  const startGameMaze = () => { setView('game_maze'); setMazePos({ x: 0, y: 4 }); };

  const handleMemoryCardClick = (index) => {
    if (flippedIndices.length === 2 || memoryCards[index].isFlipped || memoryCards[index].isMatched) return;
    clickSound.play();
    const newCards = [...memoryCards]; newCards[index].isFlipped = true; setMemoryCards(newCards);
    const newFlipped = [...flippedIndices, index]; setFlippedIndices(newFlipped);
    if (newFlipped.length === 2) {
      if (newCards[newFlipped[0]].icon === newCards[newFlipped[1]].icon) {
        setTimeout(() => {
          successSound.play(); newCards[newFlipped[0]].isMatched = true; newCards[newFlipped[1]].isMatched = true;
          setMemoryCards([...newCards]); setFlippedIndices([]);
          setMemoryMatches(prev => {
            if (prev + 1 === 6) setTimeout(() => { setView('game_memory_finish'); playAudio('/game_finish.mp3'); }, 500);
            return prev + 1;
          });
        }, 500);
      } else {
        setTimeout(() => {
          clickSound.play(); newCards[newFlipped[0]].isFlipped = false; newCards[newFlipped[1]].isFlipped = false;
          setMemoryCards([...newCards]); setFlippedIndices([]);
        }, 1000);
      }
    }
  };

  const handlePuzzleDragEnd = (event) => {
    const { active, over } = event;
    if (over && active.id === over.id) {
       successSound.play();
       const newPlaced = [...puzzlePlaced, active.id];
       setPuzzlePlaced(newPlaced);
       if (newPlaced.length === 6) {
         setTimeout(() => { setView('game_puzzle_finish'); playAudio('/game_puzzle.mp3'); }, 500);
       }
    } else if (over) clickSound.play();
  };

  const handleSortDragEnd = (event) => {
    const { active, over } = event;
    if (over && shuffledSortItems[sortCurrentItemIdx].color === over.id) {
       successSound.play();
       if (sortCurrentItemIdx + 1 === shuffledSortItems.length) {
         setTimeout(() => { setView('game_sort_finish'); playAudio('/game_sort.mp3'); }, 500);
       } else setSortCurrentItemIdx(sortCurrentItemIdx + 1);
    } else if (over) clickSound.play();
  };

  const moveMaze = (dx, dy) => {
    const nx = mazePos.x + dx; const ny = mazePos.y + dy;
    if (nx >= 0 && nx < mazeSize && ny >= 0 && ny < mazeSize && !mazeWalls.includes(`${nx},${ny}`)) {
       clickSound.play(); setMazePos({ x: nx, y: ny });
       if (nx === 4 && ny === 4) {
         successSound.play();
         setTimeout(() => { setView('game_maze_finish'); playAudio('/game_maze.mp3'); }, 500);
       }
    }
  };

  const renderPuzzlePieceContent = (idx) => {
    const col = idx % 2; const row = Math.floor(idx / 2);
    return (
      <div style={{ width: '150px', height: '150px', overflow: 'hidden', position: 'relative', backgroundColor: 'var(--color-2)', borderRadius: '15px' }}>
        <div style={{ position: 'absolute', fontSize: '300px', lineHeight: '300px', width: '300px', height: '450px', top: -row * 150, left: -col * 150, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          🐼
        </div>
      </div>
    );
  };

  // --- ЖОЛ ЕРЕЖЕСІ ---
  const startRules = () => {
    setView('rules'); setCurrentRuleScene(0); setRuleLight('none'); setRuleBunnyX(0); setRuleHandJoined(false); setRuleBallWrong(false); playAudio('/rules_greet.mp3');
  };

  const rulesNextScene = () => {
    clickSound.play();
    if (currentRuleScene < 3) {
      setCurrentRuleScene(currentRuleScene + 1); setRuleLight('none'); setRuleBunnyX(0); setRuleHandJoined(false); setRuleBallWrong(false);
    } else {
      setView('rules_quiz'); setCurrentQuizIndex(0); setQuizWrongAnswer(null); setQuizCorrectAnswer(null);
    }
  };

  // --- ҚАУІПСІЗДІК ---
  const startSafety = () => {
    setView('safety'); setCurrentSafetyScene(0); setSafetyWrong(false); playAudio('/safety_greet.mp3');
  };

  const safetyNextScene = () => {
    clickSound.play();
    if (currentSafetyScene < 4) {
      setCurrentSafetyScene(currentSafetyScene + 1); setSafetyWrong(false);
    } else {
      setView('safety_quiz'); setCurrentQuizIndex(0); setQuizWrongAnswer(null); setQuizCorrectAnswer(null);
    }
  };

  return (
    <>
      <DynamicBackground currentView={view} />

      <div className="main-container">
        
        {/* ...MAIN MENUS... */}
        {view === 'main' && (
          <>
            <AnimatePresence>
              <motion.div initial={{ opacity: 0, x: -50 }} animate={{ opacity: 1, x: 0 }} className='menu-layout'>
              <Mascot customText={<>Ойнайық және ойлайық! 👋</>} />
              <div className="cards-grid">
                {mainCards.map(card => (
                  <motion.a href="#" key={card.id} className={`card ${card.colorClass}`} onClick={(e) => { 
                    e.preventDefault(); clickSound.play(); 
                    if(card.action === 'lessons_menu') { setView('lessons_menu'); playAudio('/lessons_greet.mp3'); } 
                    else if(card.action === 'games_menu') { setView('games_menu'); playAudio('/games_greet.mp3'); }
                    else if(card.action === 'rules_start') startRules();
                    else if(card.action === 'safety_start') startSafety();
                    else if(card.action === 'habits_menu') setView('habits_menu');
                    else if(card.action === 'art_menu') setView('art_menu');
                    else if(card.action === 'logic_menu') setView('logic_menu');
                    else if(card.action === 'construction_menu') setView('construction_menu');
                    else if(card.action === 'parents_auth') { generateNewAuthQuestion(); setShowParentsAuth(true); }
                    else playAudio('/happy.mp3'); 
                  }} whileHover={{ scale: 1.05, rotate: card.id % 2 === 0 ? -3 : 3 }} whileTap={{ scale: 0.95 }}>
                    <div className="card-icon">{card.icon}</div><div className="card-title">{card.title}</div>
                  </motion.a>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
          </>
        )}

        {/* ...LESSONS MENU... */}
        {view === 'lessons_menu' && (
          <AnimatePresence>
            <motion.div initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} className='menu-layout'>
              <GlobalBackButton onClick={() => { clickSound.play(); setView('main'); }} />
              <Mascot customText="Бүгін не үйренеміз? 🎓" />
              <div className="cards-grid">
                {lessonMenuCards.map(card => (
                  <motion.a href="#" key={card.id} className={`card ${card.colorClass}`} onClick={(e) => { 
                    e.preventDefault(); clickSound.play(); 
                    if (card.action) { setView(card.action); setCurrentLessonIndex(0); }
                  }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <div className="card-icon">{card.icon}</div><div className="card-title">{card.title}</div>
                  </motion.a>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* ...GAMES MENU... */}
        {view === 'games_menu' && (
          <AnimatePresence>
            <motion.div initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} className='menu-layout'>
              <GlobalBackButton onClick={() => { clickSound.play(); setView('main'); }} />
              <Mascot customText="Қандай ойын ойнаймыз? 🎲" />
              <div className="cards-grid">
                {gamesMenuCards.map(card => (
                  <motion.a href="#" key={card.id} className={`card ${card.colorClass}`}
                    onClick={(e) => { 
                      e.preventDefault(); clickSound.play(); 
                      if (card.action === 'game_memory') startGameMemory();
                      else if (card.action === 'game_puzzle') startGamePuzzle();
                      else if (card.action === 'game_sort') startGameSort();
                      else if (card.action === 'game_maze') startGameMaze();
                    }}
                    whileHover={{ scale: 1.05, rotate: card.id % 2 === 0 ? -3 : 3 }} whileTap={{ scale: 0.95 }}>
                    <div className="card-icon">{card.icon}</div><div className="card-title">{card.title}</div>
                  </motion.a>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* ...LESSON VIEWS... */}
        {view === 'lesson_letters' && (
          <AnimatePresence mode="wait">
            <motion.div key={currentLessonIndex} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="lesson-container">
              <GlobalBackButton onClick={() => lessonPrev(lettersLessonData)} />
              <div className="lesson-content"><div className="lesson-icon">{lettersLessonData[currentLessonIndex].icon}</div><div className="lesson-text">{lettersLessonData[currentLessonIndex].text}</div></div>
              <motion.button className="lesson-next-btn" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => lessonNext(lettersLessonData, 'lesson_finish', '/lesson_finish.mp3')}>Келесі ➡</motion.button>
            </motion.div>
          </AnimatePresence>
        )}

        {view === 'lesson_numbers' && (
          <AnimatePresence mode="wait">
            <motion.div key={`num_${currentLessonIndex}`} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="lesson-container">
              <div className="progress-bar">{numbersLessonData.map((_, idx) => <div key={idx} className={`progress-dot ${idx <= currentLessonIndex ? 'active' : ''}`} />)}</div>
              <GlobalBackButton onClick={() => lessonPrev(numbersLessonData)} />
              <div className="lesson-content" style={{ minWidth: '400px' }}>
                <div style={{ fontSize: '8rem', fontWeight: 'bold', color: 'var(--color-1)', lineHeight: '1' }}>{numbersLessonData[currentLessonIndex].num}</div>
                <div style={{ fontSize: '3rem', color: '#555', marginBottom: '20px' }}>{numbersLessonData[currentLessonIndex].text}</div>
                <div className="items-grid">
                  {Array.from({ length: numbersLessonData[currentLessonIndex].count }).map((_, i) => (
                    <motion.div key={i} whileHover={{ y: -10, scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => clickSound.play()} style={{ fontSize: '3.5rem', margin: '5px', display: 'inline-block', cursor: 'pointer' }}>{numbersLessonData[currentLessonIndex].icon}</motion.div>
                  ))}
                </div>
              </div>
              <motion.button className="lesson-next-btn" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => lessonNext(numbersLessonData, 'numbers_quiz', null)}>Келесі ➡</motion.button>
            </motion.div>
          </AnimatePresence>
        )}

        {view === 'lesson_colors' && (
          <AnimatePresence mode="wait">
            <motion.div key={`col_${currentLessonIndex}`} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="lesson-container">
              <div className="progress-bar">{colorsLessonData.map((_, idx) => <div key={idx} className={`progress-dot ${idx <= currentLessonIndex ? 'active' : ''}`} style={{ backgroundColor: idx <= currentLessonIndex ? colorsLessonData[currentLessonIndex].color : '#ddd' }} />)}</div>
              <GlobalBackButton onClick={() => lessonPrev(colorsLessonData)} />
              <div className="lesson-content" style={{ minWidth: '400px', borderColor: colorsLessonData[currentLessonIndex].color }}>
                <motion.div style={{ width: '180px', height: '180px', borderRadius: '50%', backgroundColor: colorsLessonData[currentLessonIndex].color, boxShadow: `0 10px 30px ${colorsLessonData[currentLessonIndex].color}40`, marginBottom: '20px' }} animate={{ scale: [1, 1.05, 1] }} transition={{ repeat: Infinity, duration: 3 }} />
                <div style={{ fontSize: '4rem', fontWeight: 'bold', color: colorsLessonData[currentLessonIndex].color, marginBottom: '20px' }}>{colorsLessonData[currentLessonIndex].text}</div>
                <div className="items-grid" style={{ display: 'flex', gap: '20px' }}>
                  {colorsLessonData[currentLessonIndex].items.map((item, i) => (
                    <motion.div key={i} whileHover={{ y: -10, scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => clickSound.play()} style={{ fontSize: '4.5rem', cursor: 'pointer' }}>{item}</motion.div>
                  ))}
                </div>
              </div>
              <motion.button className="lesson-next-btn" style={{ backgroundColor: colorsLessonData[currentLessonIndex].color }} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => lessonNext(colorsLessonData, 'colors_quiz', null)}>Келесі ➡</motion.button>
            </motion.div>
          </AnimatePresence>
        )}

        {view === 'lesson_animals' && (
          <AnimatePresence mode="wait">
            <motion.div key={`anim_${currentLessonIndex}`} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="lesson-container">
              <div className="progress-bar">{animalsLessonData.map((_, idx) => <div key={idx} className={`progress-dot ${idx <= currentLessonIndex ? 'active' : ''}`} style={{ backgroundColor: idx <= currentLessonIndex ? 'var(--color-4)' : '#ddd' }} />)}</div>
              <GlobalBackButton onClick={() => lessonPrev(animalsLessonData)} />
              <div className="lesson-content" style={{ minWidth: '400px', borderColor: 'var(--color-4)' }}>
                <motion.div style={{ fontSize: '12rem', cursor: 'pointer', marginBottom: '10px' }} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9, rotate: [0, -10, 10, -10, 10, 0] }} onClick={() => playAudio(animalsLessonData[currentLessonIndex].soundAudio)}>{animalsLessonData[currentLessonIndex].icon}</motion.div>
                <div style={{ fontSize: '4rem', fontWeight: 'bold', color: 'var(--color-1)', marginBottom: '10px' }}>{animalsLessonData[currentLessonIndex].text}</div>
                <div style={{ fontSize: '2rem', color: 'var(--color-5)', fontWeight: 'bold' }}>{animalsLessonData[currentLessonIndex].soundText}</div>
              </div>
              <motion.button className="lesson-next-btn" style={{ backgroundColor: 'var(--color-4)', color: '#333' }} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => lessonNext(animalsLessonData, 'animals_quiz', null)}>Келесі ➡</motion.button>
            </motion.div>
          </AnimatePresence>
        )}

        {view === 'lesson_shapes' && (
          <AnimatePresence mode="wait">
            <motion.div key={`shape_${currentLessonIndex}`} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="lesson-container">
              <div className="progress-bar">{shapesLessonData.map((_, idx) => <div key={idx} className={`progress-dot ${idx <= currentLessonIndex ? 'active' : ''}`} style={{ backgroundColor: idx <= currentLessonIndex ? shapesLessonData[currentLessonIndex].color : '#ddd' }} />)}</div>
              <GlobalBackButton onClick={() => lessonPrev(shapesLessonData)} />
              <div className="lesson-content" style={{ minWidth: '400px', borderColor: shapesLessonData[currentLessonIndex].color }}>
                <motion.div style={{ cursor: 'pointer', marginBottom: '20px' }} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9, rotate: 180 }} onClick={() => clickSound.play()}>
                  <ShapeSVG type={shapesLessonData[currentLessonIndex].type} color={shapesLessonData[currentLessonIndex].color} />
                </motion.div>
                <div style={{ fontSize: '4rem', fontWeight: 'bold', color: shapesLessonData[currentLessonIndex].color, marginBottom: '20px' }}>{shapesLessonData[currentLessonIndex].text}</div>
                <div className="items-grid" style={{ display: 'flex', gap: '20px' }}>
                  {shapesLessonData[currentLessonIndex].items.map((item, i) => (
                    <motion.div key={i} whileHover={{ y: -10, scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => clickSound.play()} style={{ fontSize: '4.5rem', cursor: 'pointer' }}>{item}</motion.div>
                  ))}
                </div>
              </div>
              <motion.button className="lesson-next-btn" style={{ backgroundColor: shapesLessonData[currentLessonIndex].color }} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => lessonNext(shapesLessonData, 'shapes_quiz', null)}>Келесі ➡</motion.button>
            </motion.div>
          </AnimatePresence>
        )}


        {/* ...QUIZZES... */}
        {view === 'numbers_quiz' && (
          <AnimatePresence mode="wait">
            <motion.div key={`quiz_num_${currentQuizIndex}`} initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} className="lesson-container">
              <h2 style={{ fontSize: '3rem', color: 'var(--color-1)', marginBottom: '20px', textAlign: 'center', cursor: 'pointer' }} onClick={() => playAudio('/quiz_numbers.mp3')}>Неше зат бар? 🔊</h2>
              <div className="lesson-content" style={{ border: '8px solid var(--color-2)', padding: '30px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '300px', marginBottom: '30px' }}>
                  {Array.from({ length: numbersQuizQuestions[currentQuizIndex].count }).map((_, i) => (
                    <motion.div key={i} animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 2, delay: i * 0.1 }} style={{ fontSize: '4rem', margin: '5px' }}>{numbersQuizQuestions[currentQuizIndex].icon}</motion.div>
                  ))}
                </div>
                <div className="math-options" style={{ width: '100%' }}>
                  {numbersQuizQuestions[currentQuizIndex].options.map(num => (
                    <motion.button key={num} className="math-btn" onClick={() => handleQuizChoice(num, numbersQuizQuestions[currentQuizIndex].correct, numbersQuizQuestions, 'lesson_finish_numbers', '/num_finish.mp3')} animate={quizWrongAnswer === num ? { x: [-10, 10, -10, 10, 0] } : (quizCorrectAnswer === num ? { scale: [1, 1.1, 1] } : {})} style={{ backgroundColor: quizCorrectAnswer === num ? '#2ecc71' : (quizWrongAnswer === num ? '#e74c3c' : 'var(--color-2)'), width: '80px', height: '80px', fontSize: '2.5rem', borderRadius: '25px' }}>{num}</motion.button>
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {view === 'colors_quiz' && (
          <AnimatePresence mode="wait">
            <motion.div key={`quiz_col_${currentQuizIndex}`} initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} className="lesson-container">
              <h2 style={{ fontSize: '3rem', color: 'var(--color-1)', marginBottom: '20px', textAlign: 'center', cursor: 'pointer' }} onClick={() => playAudio('/quiz_colors.mp3')}>Бұл қай түс? 🔊</h2>
              <div className="lesson-content" style={{ padding: '30px' }}>
                <motion.div animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 2 }} style={{ fontSize: '8rem', marginBottom: '40px' }}>{colorsQuizQuestions[currentQuizIndex].icon}</motion.div>
                <div className="math-options" style={{ width: '100%', gap: '30px', display: 'flex', justifyContent: 'center' }}>
                  {colorsQuizQuestions[currentQuizIndex].options.map(colorHex => (
                    <motion.button key={colorHex} className="math-btn" onClick={() => handleQuizChoice(colorHex, colorsQuizQuestions[currentQuizIndex].correct, colorsQuizQuestions, 'lesson_finish_colors', '/col_finish.mp3')} animate={quizWrongAnswer === colorHex ? { x: [-10, 10, -10, 10, 0] } : (quizCorrectAnswer === colorHex ? { scale: [1, 1.1, 1] } : {})} style={{ backgroundColor: colorHex, width: '100px', height: '100px', borderRadius: '50%', border: quizCorrectAnswer === colorHex ? '6px solid #2ecc71' : (quizWrongAnswer === colorHex ? '6px solid #e74c3c' : '6px solid transparent'), boxShadow: '0 5px 15px rgba(0,0,0,0.2)', padding: 0 }} />
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {view === 'animals_quiz' && (
          <AnimatePresence mode="wait">
            <motion.div key={`quiz_anim_${currentQuizIndex}`} initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} className="lesson-container">
              <h2 style={{ fontSize: '3rem', color: 'var(--color-1)', marginBottom: '20px', textAlign: 'center', cursor: 'pointer' }} onClick={() => playAudio('/quiz_animals.mp3')}>Бұл кімнің дауысы? 🔊</h2>
              <div className="lesson-content" style={{ padding: '30px', borderColor: 'var(--color-5)' }}>
                <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ repeat: Infinity, duration: 2 }} style={{ fontSize: '4rem', marginBottom: '40px', color: 'var(--color-5)', fontWeight: 'bold' }}>"{animalsQuizQuestions[currentQuizIndex].soundText}"</motion.div>
                <div className="math-options" style={{ width: '100%', gap: '30px', display: 'flex', justifyContent: 'center' }}>
                  {animalsQuizQuestions[currentQuizIndex].options.map(animIcon => (
                    <motion.button key={animIcon} className="math-btn" onClick={() => handleQuizChoice(animIcon, animalsQuizQuestions[currentQuizIndex].correct, animalsQuizQuestions, 'lesson_finish_animals', '/anim_finish.mp3')} animate={quizWrongAnswer === animIcon ? { x: [-10, 10, -10, 10, 0] } : (quizCorrectAnswer === animIcon ? { scale: [1, 1.1, 1] } : {})} style={{ backgroundColor: quizCorrectAnswer === animIcon ? '#2ecc71' : (quizWrongAnswer === animIcon ? '#e74c3c' : 'white'), width: '120px', height: '120px', borderRadius: '30px', border: '4px solid var(--color-4)', boxShadow: '0 5px 15px rgba(0,0,0,0.1)', fontSize: '5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{animIcon}</motion.button>
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {view === 'shapes_quiz' && (
          <AnimatePresence mode="wait">
            <motion.div key={`quiz_shape_${currentQuizIndex}`} initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} className="lesson-container">
              <h2 style={{ fontSize: '3rem', color: 'var(--color-1)', marginBottom: '20px', textAlign: 'center', cursor: 'pointer' }} onClick={() => playAudio('/quiz_shapes.mp3')}>Осыған ұқсайтын пішінді тап: 🔊</h2>
              <div className="lesson-content" style={{ padding: '30px', borderColor: 'var(--color-3)' }}>
                <motion.div animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 2 }} style={{ fontSize: '8rem', marginBottom: '40px' }}>{shapesQuizQuestions[currentQuizIndex].icon}</motion.div>
                <div className="math-options" style={{ width: '100%', gap: '30px', display: 'flex', justifyContent: 'center' }}>
                  {shapesQuizQuestions[currentQuizIndex].options.map(shapeType => {
                    const matchedShape = shapesLessonData.find(s => s.type === shapeType);
                    return (
                      <motion.button key={shapeType} className="math-btn" onClick={() => handleQuizChoice(shapeType, shapesQuizQuestions[currentQuizIndex].correct, shapesQuizQuestions, 'lesson_finish_shapes', '/shape_finish.mp3')} animate={quizWrongAnswer === shapeType ? { x: [-10, 10, -10, 10, 0] } : (quizCorrectAnswer === shapeType ? { scale: [1, 1.1, 1] } : {})} style={{ backgroundColor: 'white', width: '120px', height: '120px', borderRadius: '30px', border: quizCorrectAnswer === shapeType ? '6px solid #2ecc71' : (quizWrongAnswer === shapeType ? '6px solid #e74c3c' : '6px solid #ccc'), display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
                        <ShapeSVG type={shapeType} color={matchedShape.color} size="80px" />
                      </motion.button>
                    )
                  })}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- ЖОЛ ЕРЕЖЕСІ --- */}
        {view === 'rules' && (
          <AnimatePresence mode="wait">
            <motion.div key={`rule_${currentRuleScene}`} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="lesson-container">
              <GlobalBackButton onClick={() => { clickSound.play(); setView('main'); }} />
              
              <div className="lesson-content" style={{ minWidth: '400px', borderColor: 'var(--color-3)' }}>
                {currentRuleScene === 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '40px' }}>
                    {/* Светофор */}
                    <div style={{ width: '100px', backgroundColor: '#333', padding: '15px', borderRadius: '50px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
                      <motion.div whileTap={{ scale: 0.9 }} onClick={() => { setRuleLight('red'); setRuleBunnyX(0); playAudio('/rules_red.mp3'); }} style={{ width: '70px', height: '70px', borderRadius: '50%', backgroundColor: ruleLight === 'red' ? '#FF3B30' : '#555', cursor: 'pointer', boxShadow: ruleLight === 'red' ? '0 0 30px #FF3B30' : 'none', border: '4px solid #222' }} />
                      <motion.div whileTap={{ scale: 0.9 }} onClick={() => { setRuleLight('yellow'); setRuleBunnyX(0); playAudio('/rules_yellow.mp3'); }} style={{ width: '70px', height: '70px', borderRadius: '50%', backgroundColor: ruleLight === 'yellow' ? '#FFCC00' : '#555', cursor: 'pointer', boxShadow: ruleLight === 'yellow' ? '0 0 30px #FFCC00' : 'none', border: '4px solid #222' }} />
                      <motion.div whileTap={{ scale: 0.9 }} onClick={() => { setRuleLight('green'); setRuleBunnyX(150); playAudio('/rules_green.mp3'); }} style={{ width: '70px', height: '70px', borderRadius: '50%', backgroundColor: ruleLight === 'green' ? '#34C759' : '#555', cursor: 'pointer', boxShadow: ruleLight === 'green' ? '0 0 30px #34C759' : 'none', border: '4px solid #222' }} />
                    </div>
                    {/* Зайчик */}
                    <div style={{ width: '200px', height: '250px', position: 'relative', display: 'flex', alignItems: 'flex-end' }}>
                      <motion.div animate={{ x: ruleBunnyX }} transition={{ duration: 1 }} style={{ fontSize: '8rem' }}>🐰</motion.div>
                    </div>
                  </div>
                )}
                
                {currentRuleScene === 1 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '30px', width: '100%', position: 'relative' }}>
                    <div style={{ width: '100%', height: '200px', backgroundColor: '#95a5a6', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: '15px' }}>
                      <div style={{ width: '60%', height: '100%', position: 'absolute', background: 'repeating-linear-gradient(90deg, transparent, transparent 30px, white 30px, white 60px)' }} />
                      <motion.div animate={{ x: ruleBunnyX > 0 ? 200 : -200 }} transition={{ duration: 2 }} style={{ position: 'absolute', fontSize: '6rem', zIndex: 10 }}>🐰</motion.div>
                    </div>
                    <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => { setRuleBunnyX(1); playAudio('/rules_zebra.mp3'); setTimeout(() => playAudio('/happy.mp3'), 2000); }} style={{ backgroundColor: 'var(--color-4)', fontSize: '3rem', padding: '15px 60px', borderRadius: '30px', color: '#333', border: 'none', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 5px 15px rgba(0,0,0,0.2)' }}>Өту</motion.button>
                  </div>
                )}

                {currentRuleScene === 2 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
                    <h3 style={{ fontSize: '2.5rem', color: 'var(--color-1)', margin: 0, textAlign: 'center' }}>Үлкеннің қолынан ұста! (сүйреңіз)</h3>
                    <DndContext onDragEnd={(e) => { if(e.over && e.over.id === 'adult_hand') { setRuleHandJoined(true); playAudio('/rules_hand.mp3'); successSound.play(); } else clickSound.play(); }} collisionDetection={closestCenter}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '100px', padding: '20px' }}>
                        {!ruleHandJoined && (
                          <Draggable id="kid_hand">
                            <div style={{ fontSize: '6rem', cursor: 'grab', background: 'white', padding: '20px', borderRadius: '50%', boxShadow: '0 5px 15px rgba(0,0,0,0.1)' }}>🧒</div>
                          </Draggable>
                        )}
                        <Droppable id="adult_hand" color="#007AFF" styleExtra={{ padding: '30px', display: 'flex', alignItems: 'center', background: 'white', borderRadius: '50px', boxShadow: '0 5px 15px rgba(0,0,0,0.1)' }}>
                           <div style={{ fontSize: '8rem' }}>🧑 {ruleHandJoined && '🤝 🧒'}</div>
                        </Droppable>
                      </div>
                    </DndContext>
                  </div>
                )}

                {currentRuleScene === 3 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '30px', textAlign: 'center' }}>
                     <h3 style={{ fontSize: '2.5rem', color: 'var(--color-1)', margin: 0 }}>Доп жолға түсіп кетті. Не істейміз?</h3>
                     <div style={{ fontSize: '7rem' }}>⚽ 💨 🛣️</div>
                     <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
                       <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { setRuleBallWrong(true); playAudio('/rules_ball_wrong.mp3'); setTimeout(()=>setRuleBallWrong(false),1000); }} animate={ruleBallWrong ? { x: [-10,10,-10,10,0] } : {}} style={{ backgroundColor: ruleBallWrong ? '#e74c3c' : 'var(--color-2)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>🏃</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Жүгіру</span>
                       </motion.button>
                       <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { successSound.play(); playAudio('/rules_ball_right.mp3'); setTimeout(() => rulesNextScene(), 2000); }} style={{ backgroundColor: 'var(--color-4)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>🧑</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Үлкенді шақыру</span>
                       </motion.button>
                     </div>
                  </div>
                )}

              </div>
              <motion.button className="lesson-next-btn" style={{ backgroundColor: 'var(--color-3)' }} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={rulesNextScene}>Келесі ➡</motion.button>
            </motion.div>
          </AnimatePresence>
        )}

        {view === 'rules_quiz' && (
           <AnimatePresence mode="wait">
            <motion.div key={`quiz_rule_${currentQuizIndex}`} initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} className="lesson-container">
              <h2 style={{ fontSize: '2.5rem', color: 'var(--color-1)', marginBottom: '20px', textAlign: 'center', cursor: 'pointer' }} onClick={() => playAudio(`/quiz_rules_${currentQuizIndex}.mp3`)}>{rulesQuizQuestions[currentQuizIndex].text} 🔊</h2>
              <div className="lesson-content" style={{ padding: '30px', borderColor: 'var(--color-3)' }}>
                <div className="math-options" style={{ width: '100%', gap: '30px', display: 'flex', justifyContent: 'center' }}>
                  {rulesQuizQuestions[currentQuizIndex].options.map(opt => (
                    <motion.button key={opt.id} className="math-btn" onClick={() => handleQuizChoice(opt.id, rulesQuizQuestions[currentQuizIndex].correct, rulesQuizQuestions, 'lesson_finish_rules', '/rules_finish.mp3')} animate={quizWrongAnswer === opt.id ? { x: [-10, 10, -10, 10, 0] } : (quizCorrectAnswer === opt.id ? { scale: [1, 1.1, 1] } : {})} style={{ backgroundColor: quizCorrectAnswer === opt.id ? '#2ecc71' : (quizWrongAnswer === opt.id ? '#e74c3c' : 'white'), width: '150px', height: '150px', borderRadius: '30px', border: '4px solid var(--color-3)', boxShadow: '0 5px 15px rgba(0,0,0,0.1)', fontSize: '6rem', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>{opt.icon}</motion.button>
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- ҚАУІПСІЗДІК --- */}
        {view === 'safety' && (
          <AnimatePresence mode="wait">
            <motion.div key={`safety_${currentSafetyScene}`} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="lesson-container">
              <GlobalBackButton onClick={() => { clickSound.play(); setView('main'); }} />
              
              <div className="lesson-content" style={{ minWidth: '500px', borderColor: 'var(--color-4)', textAlign: 'center', padding: '40px' }}>
                
                {currentSafetyScene === 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '30px' }}>
                    <h3 style={{ fontSize: '2.5rem', color: 'var(--color-1)', margin: 0 }}>Ыстықты ұстама!</h3>
                    <div style={{ fontSize: '7rem', display: 'flex', gap: '20px', alignItems: 'center' }}>🍳 ♨️ <motion.div animate={{ rotate: [-5, 5, -5] }} transition={{ repeat: Infinity, duration: 1 }}>🐰</motion.div></div>
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { setSafetyWrong(true); playAudio('/safety_wrong.mp3'); setTimeout(()=>setSafetyWrong(false),1000); }} animate={safetyWrong ? { x: [-10,10,-10,10,0] } : {}} style={{ backgroundColor: safetyWrong ? '#e74c3c' : 'var(--color-2)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>🖐️ ♨️</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Ұстау</span>
                      </motion.button>
                      <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { successSound.play(); playAudio('/safety_hot_right.mp3'); setTimeout(() => safetyNextScene(), 4000); }} style={{ backgroundColor: 'var(--color-4)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>🧑</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Шақыру</span>
                      </motion.button>
                    </div>
                  </div>
                )}

                {currentSafetyScene === 1 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '30px' }}>
                    <h3 style={{ fontSize: '2.5rem', color: 'var(--color-1)', margin: 0 }}>Өткір заттарды ұстама!</h3>
                    <div style={{ fontSize: '7rem', display: 'flex', gap: '20px', alignItems: 'center' }}>✂️ 🔪 <motion.div animate={{ rotate: [-5, 5, -5] }} transition={{ repeat: Infinity, duration: 1 }}>🐰</motion.div></div>
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { successSound.play(); playAudio('/safety_sharp_right.mp3'); setTimeout(() => safetyNextScene(), 4000); }} style={{ backgroundColor: 'var(--color-4)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>🧑</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Сұрау</span>
                      </motion.button>
                      <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { setSafetyWrong(true); playAudio('/safety_wrong.mp3'); setTimeout(()=>setSafetyWrong(false),1000); }} animate={safetyWrong ? { x: [-10,10,-10,10,0] } : {}} style={{ backgroundColor: safetyWrong ? '#e74c3c' : 'var(--color-2)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>🖐️ ✂️</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Өзім алу</span>
                      </motion.button>
                    </div>
                  </div>
                )}

                {currentSafetyScene === 2 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '30px' }}>
                    <h3 style={{ fontSize: '2.5rem', color: 'var(--color-1)', margin: 0 }}>Бейтаныс адамға есікті ашпа!</h3>
                    <div style={{ fontSize: '7rem', display: 'flex', gap: '20px', alignItems: 'center' }}>🚪 👤 <motion.div animate={{ rotate: [-5, 5, -5] }} transition={{ repeat: Infinity, duration: 1 }}>🐰</motion.div></div>
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { setSafetyWrong(true); playAudio('/safety_wrong.mp3'); setTimeout(()=>setSafetyWrong(false),1000); }} animate={safetyWrong ? { x: [-10,10,-10,10,0] } : {}} style={{ backgroundColor: safetyWrong ? '#e74c3c' : 'var(--color-2)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>🚪 🖐️</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Ашу</span>
                      </motion.button>
                      <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { successSound.play(); playAudio('/safety_door_right.mp3'); setTimeout(() => safetyNextScene(), 4000); }} style={{ backgroundColor: 'var(--color-4)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>🧑</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Шақыру</span>
                      </motion.button>
                    </div>
                  </div>
                )}

                {currentSafetyScene === 3 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '30px' }}>
                    <h3 style={{ fontSize: '2.5rem', color: 'var(--color-1)', margin: 0 }}>Дәрі мен химияны ұстама!</h3>
                    <div style={{ fontSize: '7rem', display: 'flex', gap: '20px', alignItems: 'center' }}>💊 🧴 <motion.div animate={{ rotate: [-5, 5, -5] }} transition={{ repeat: Infinity, duration: 1 }}>🐰</motion.div></div>
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { successSound.play(); playAudio('/safety_chem_right.mp3'); setTimeout(() => safetyNextScene(), 4000); }} style={{ backgroundColor: 'var(--color-4)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>🧑</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Сұрау</span>
                      </motion.button>
                      <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { setSafetyWrong(true); playAudio('/safety_wrong.mp3'); setTimeout(()=>setSafetyWrong(false),1000); }} animate={safetyWrong ? { x: [-10,10,-10,10,0] } : {}} style={{ backgroundColor: safetyWrong ? '#e74c3c' : 'var(--color-2)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>🖐️ 💊</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Ұстау</span>
                      </motion.button>
                    </div>
                  </div>
                )}

                {currentSafetyScene === 4 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '30px' }}>
                    <h3 style={{ fontSize: '2.5rem', color: 'var(--color-1)', margin: 0 }}>Адасып қалсаң, кімнен көмек сұраймыз?</h3>
                    <div style={{ fontSize: '7rem', display: 'flex', gap: '20px', alignItems: 'center' }}>🧒 🏬 <motion.div animate={{ rotate: [-5, 5, -5] }} transition={{ repeat: Infinity, duration: 1 }}>🐰</motion.div></div>
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { successSound.play(); playAudio('/safety_guard_right.mp3'); setTimeout(() => safetyNextScene(), 4000); }} style={{ backgroundColor: 'var(--color-4)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>👮</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Күзетші</span>
                      </motion.button>
                      <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { setSafetyWrong(true); playAudio('/safety_wrong.mp3'); setTimeout(()=>setSafetyWrong(false),1000); }} animate={safetyWrong ? { x: [-10,10,-10,10,0] } : {}} style={{ backgroundColor: safetyWrong ? '#e74c3c' : 'var(--color-2)', padding: '15px 30px', borderRadius: '20px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                         <span style={{ fontSize: '4rem' }}>👤</span>
                         <span style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Бейтаныс</span>
                      </motion.button>
                    </div>
                  </div>
                )}
              </div>
              <motion.button className="lesson-next-btn" style={{ backgroundColor: 'var(--color-4)', color: '#333' }} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={safetyNextScene}>Келесі ➡</motion.button>
            </motion.div>
          </AnimatePresence>
        )}

        {view === 'safety_quiz' && (
           <AnimatePresence mode="wait">
            <motion.div key={`quiz_safety_${currentQuizIndex}`} initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} className="lesson-container">
              <h2 style={{ fontSize: '2.5rem', color: 'var(--color-1)', marginBottom: '20px', textAlign: 'center', cursor: 'pointer' }} onClick={() => playAudio(`/quiz_safety_${currentQuizIndex}.mp3`)}>{safetyQuizQuestions[currentQuizIndex].text} 🔊</h2>
              <div className="lesson-content" style={{ padding: '30px', borderColor: 'var(--color-4)' }}>
                <div className="math-options" style={{ width: '100%', gap: '30px', display: 'flex', justifyContent: 'center' }}>
                  {safetyQuizQuestions[currentQuizIndex].options.map(opt => (
                    <motion.button key={opt.id} className="math-btn" onClick={() => handleQuizChoice(opt.id, safetyQuizQuestions[currentQuizIndex].correct, safetyQuizQuestions, 'lesson_finish_safety', '/safety_finish.mp3')} animate={quizWrongAnswer === opt.id ? { x: [-10, 10, -10, 10, 0] } : (quizCorrectAnswer === opt.id ? { scale: [1, 1.1, 1] } : {})} style={{ backgroundColor: quizCorrectAnswer === opt.id ? '#2ecc71' : (quizWrongAnswer === opt.id ? '#e74c3c' : 'white'), width: '150px', height: '150px', borderRadius: '30px', border: '4px solid var(--color-4)', boxShadow: '0 5px 15px rgba(0,0,0,0.1)', fontSize: '6rem', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>{opt.icon}</motion.button>
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- ӘДЕТТЕР MENU --- */}
        {view === 'habits_menu' && (
          <AnimatePresence mode="wait">
            <motion.div key="habits_menu" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }} className='menu-layout menu-layout-center'>
              <GlobalBackButton onClick={() => { clickSound.play(); setView('main'); }} />
              <Mascot customText="Пайдалы әдеттерді үйренейік!" />
              <div className="cards-grid">
                <motion.a href="#" className="card card-1" onClick={(e) => { e.preventDefault(); clickSound.play(); setView('habits_teeth'); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <div className="card-icon">🦷</div>
                  <div className="card-title">Тісті тазала</div>
                </motion.a>
                <motion.a href="#" className="card card-2" onClick={(e) => { e.preventDefault(); clickSound.play(); setView('habits_wash'); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <div className="card-icon">🧼</div>
                  <div className="card-title">Қолды жу</div>
                </motion.a>
                <motion.a href="#" className="card card-3" onClick={(e) => { e.preventDefault(); clickSound.play(); setView('habits_toys'); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <div className="card-icon">🧸</div>
                  <div className="card-title">Ойыншықтарды жина</div>
                </motion.a>
                <motion.a href="#" className="card card-4" onClick={(e) => { e.preventDefault(); clickSound.play(); setView('habits_food'); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <div className="card-icon">🍎</div>
                  <div className="card-title">Дұрыс тамақтан</div>
                </motion.a>
                <motion.a href="#" className="card card-5" onClick={(e) => { e.preventDefault(); clickSound.play(); setView('habits_sport'); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <div className="card-icon">🏃</div>
                  <div className="card-title">Жаттығу жаса</div>
                </motion.a>
                <motion.a href="#" className="card" style={{ backgroundColor: '#fff', border: '4px solid var(--color-1)' }} onClick={(e) => { e.preventDefault(); clickSound.play(); setView('habits_tracker'); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <div className="card-icon">🏆</div>
                  <div className="card-title">Трекер</div>
                </motion.a>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- ӘДЕТТЕР СЦЕНАЛАР --- */}
        {(view === 'habits_teeth' || view === 'habits_wash') && (
          <AnimatePresence mode="wait">
            <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="lesson-container">
              <GlobalBackButton onClick={() => { 
                clickSound.play(); 
                setHabitTimerActive(false); 
                timerBgSound.stop(); 
                setView('habits_menu'); 
              }} />
              
              <div className="lesson-content" style={{ minWidth: '500px', borderColor: 'var(--color-2)', textAlign: 'center', padding: '40px' }}>
                <h3 style={{ fontSize: '3rem', color: 'var(--color-1)', margin: '0 0 30px 0' }}>
                  {view === 'habits_teeth' ? 'Тісті тазала!' : 'Қолды жу!'}
                </h3>
                
                <div style={{ fontSize: '8rem', marginBottom: '30px' }}>
                  {view === 'habits_teeth' ? (
                    <motion.div animate={habitTimerActive ? { x: [-10,10,-10], rotate: [-10,10,-10] } : {}} transition={{ repeat: Infinity, duration: 0.5 }}>🐰 🪥</motion.div>
                  ) : (
                    <motion.div animate={habitTimerActive ? { y: [-10,10,-10], rotate: [-5,5,-5] } : {}} transition={{ repeat: Infinity, duration: 0.5 }}>🐰 🧼</motion.div>
                  )}
                </div>

                {!habitTimerActive && habitTimer === 20 && (
                  <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} 
                    onClick={() => { clickSound.play(); setHabitTimer(20); setHabitTimerActive(true); timerBgSound.play(); }} 
                    style={{ backgroundColor: 'var(--color-3)', padding: '15px 40px', borderRadius: '30px', border: 'none', fontSize: '2rem', fontWeight: 'bold' }}>
                    Бастау ⏱️
                  </motion.button>
                )}

                {habitTimerActive && (
                  <div>
                    <div style={{ fontSize: '4rem', fontWeight: 'bold', color: 'var(--color-1)' }}>{habitTimer} сек</div>
                    <div style={{ width: '100%', height: '20px', backgroundColor: '#ddd', borderRadius: '10px', overflow: 'hidden', marginTop: '20px' }}>
                      <motion.div initial={{ width: '100%' }} animate={{ width: `${(habitTimer/20)*100}%` }} style={{ height: '100%', backgroundColor: 'var(--color-2)' }} />
                    </div>
                  </div>
                )}

                {!habitTimerActive && habitTimer === 0 && (
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ fontSize: '3rem', color: '#2ecc71', fontWeight: 'bold' }}>
                    🎉 Жарайсың! 🎉
                  </motion.div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {(view === 'habits_toys' || view === 'habits_food' || view === 'habits_sport') && (
          <AnimatePresence mode="wait">
            <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="lesson-container">
              <GlobalBackButton onClick={() => { clickSound.play(); setView('habits_menu'); }} />
              
              <div className="lesson-content" style={{ minWidth: '600px', borderColor: 'var(--color-4)', textAlign: 'center', padding: '40px' }}>
                <h3 style={{ fontSize: '2.5rem', color: 'var(--color-1)', margin: '0 0 30px 0' }}>
                  {view === 'habits_toys' && 'Ойыншықтарды жина!'}
                  {view === 'habits_food' && 'Дұрыс тамақтан!'}
                  {view === 'habits_sport' && 'Жаттығу жаса!'}
                </h3>
                
                <div style={{ fontSize: '6rem', marginBottom: '20px' }}>
                  {view === 'habits_toys' && '🐰 🧸 🧩'}
                  {view === 'habits_food' && '🐰 🥦 🍎'}
                  {view === 'habits_sport' && '🐰 🏃 🤸'}
                </div>
                
                <p style={{ fontSize: '2rem', cursor: 'pointer' }} onClick={() => playAudio('/habits_question.mp3')}>Қайсысы дұрыс? 🔊</p>
                
                <div style={{ display: 'flex', gap: '30px', justifyContent: 'center', marginTop: '30px' }}>
                  <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} 
                    onClick={() => { 
                      successSound.play(); 
                      playAudio('/habits_praise.mp3'); 
                      if (view === 'habits_toys') setHabitsTracker(prev => ({...prev, toys: true}));
                      if (view === 'habits_food') setHabitsTracker(prev => ({...prev, food: true}));
                      if (view === 'habits_sport') setHabitsTracker(prev => ({...prev, sport: true}));
                      setTimeout(() => setView('habits_menu'), 3000);
                    }} 
                    style={{ backgroundColor: 'var(--color-5)', width: '200px', height: '200px', borderRadius: '30px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '5rem' }}>
                    {view === 'habits_toys' && '📦'}
                    {view === 'habits_food' && '🥗'}
                    {view === 'habits_sport' && '⚽'}
                  </motion.button>
                  
                  <motion.button className="math-btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} 
                    onClick={() => { setHabitWrong(true); playAudio('/habits_wrong.mp3'); setTimeout(()=>setHabitWrong(false),1000); }} 
                    animate={habitWrong ? { x: [-10,10,-10,10,0] } : {}}
                    style={{ backgroundColor: habitWrong ? '#e74c3c' : 'var(--color-2)', width: '200px', height: '200px', borderRadius: '30px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '5rem' }}>
                    {view === 'habits_toys' && '🗑️'}
                    {view === 'habits_food' && '🍬'}
                    {view === 'habits_sport' && '🛋️'}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- ӘДЕТТЕР ТРЕКЕР --- */}
        {view === 'habits_tracker' && (
          <AnimatePresence mode="wait">
            <motion.div key="habits_tracker" initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} className="lesson-container">
              <GlobalBackButton onClick={() => { clickSound.play(); setView('habits_menu'); }} />
              <h2 style={{ fontSize: '3rem', color: 'var(--color-1)', marginBottom: '30px', textAlign: 'center' }}>Менің әдеттерім 🏆</h2>
              
              <div className="lesson-content" style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', justifyContent: 'center', padding: '40px', border: '8px solid var(--color-1)' }}>
                
                {[
                  { id: 'teeth', icon: '🦷', text: 'Тісті тазала' },
                  { id: 'wash', icon: '🧼', text: 'Қолды жу' },
                  { id: 'toys', icon: '🧸', text: 'Ойыншықтар' },
                  { id: 'food', icon: '🍎', text: 'Дұрыс тамақтан' },
                  { id: 'sport', icon: '🏃', text: 'Жаттығу жаса' }
                ].map(habit => (
                  <motion.div key={habit.id} whileHover={{ scale: 1.05 }} onClick={() => { 
                      clickSound.play(); 
                      if (!habitsTracker[habit.id]) successSound.play(); 
                      setHabitsTracker(prev => ({...prev, [habit.id]: true})); 
                    }} 
                    style={{ width: '180px', height: '220px', backgroundColor: habitsTracker[habit.id] ? '#2ecc71' : 'var(--color-3)', borderRadius: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 20px rgba(0,0,0,0.1)', cursor: 'pointer', padding: '10px' }}>
                    <div style={{ fontSize: '6rem' }}>{habitsTracker[habit.id] ? '⭐' : habit.icon}</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 'bold', marginTop: '10px', textAlign: 'center', color: habitsTracker[habit.id] ? '#fff' : '#333' }}>{habit.text}</div>
                  </motion.div>
                ))}

              </div>
              <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} 
                onClick={() => { clickSound.play(); setHabitsTracker({ teeth: false, wash: false, toys: false, food: false, sport: false }); setHabitTimer(20); }} 
                style={{ marginTop: '30px', padding: '15px 40px', fontSize: '2rem', backgroundColor: '#e74c3c', color: 'white', border: 'none', borderRadius: '30px', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 5px 15px rgba(0,0,0,0.2)' }}>
                Жаңа күн 🌅
              </motion.button>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- ЛОГИКА MENU --- */}
        {view === 'logic_menu' && (
          <AnimatePresence mode="wait">
            <motion.div key="logic_menu" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }} className='menu-layout'>
              <GlobalBackButton onClick={() => { clickSound.play(); setView('main'); }} />
              <Mascot customText="Ойлануды жаттықтырайық! 🧩" />
              <div className="cards-grid">
                <motion.a href="#" className="card card-7" onClick={(e) => { e.preventDefault(); clickSound.play(); setLogicCurrentTask(1); setLogicQuestionIndex(0); setLogicFinished(false); setView('logic_task'); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <div className="card-icon">🍎</div>
                  <div className="card-title">Артығын тап</div>
                </motion.a>
                <motion.a href="#" className="card card-4" onClick={(e) => { e.preventDefault(); clickSound.play(); setLogicCurrentTask(2); setLogicQuestionIndex(0); setLogicFinished(false); setView('logic_task'); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <div className="card-icon">🔄</div>
                  <div className="card-title">Қатарды жалғастыр</div>
                </motion.a>
                <motion.a href="#" className="card card-5" onClick={(e) => { e.preventDefault(); clickSound.play(); setLogicCurrentTask(3); setLogicQuestionIndex(0); setLogicFinished(false); setView('logic_task'); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <div className="card-icon">🔢</div>
                  <div className="card-title">Санап көр</div>
                </motion.a>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- ЛОГИКА ТАПСЫРМАЛАРЫ --- */}
        {view === 'logic_task' && (
          <AnimatePresence mode="wait">
            <motion.div key={`logic_task_${logicCurrentTask}_${logicQuestionIndex}`} initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} className="lesson-container">
              <GlobalBackButton onClick={() => { clickSound.play(); setView('logic_menu'); }} />
              
              <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginBottom: '20px' }}>
                {[0, 1, 2, 3, 4].map(idx => (
                  <div key={idx} style={{ width: '20px', height: '20px', borderRadius: '10px', backgroundColor: idx < logicQuestionIndex ? '#2ecc71' : (idx === logicQuestionIndex ? 'var(--color-1)' : '#ddd') }} />
                ))}
              </div>

              {!logicFinished ? (
                <div className="lesson-content" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '40px', borderColor: 'var(--color-4)', minWidth: '600px' }}>
                  
                  {logicCurrentTask === 1 && (
                    <>
                      <h2 style={{ fontSize: '3rem', color: 'var(--color-1)', marginBottom: '30px' }}>Қайсысы артық? 🤔</h2>
                      <div style={{ display: 'flex', gap: '30px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        {logicOddData[logicQuestionIndex].items.map((item, idx) => (
                          <motion.button key={idx} className="math-btn" 
                            whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                            animate={logicWrongAnswer === item ? { x: [-10,10,-10,10,0] } : (logicCorrectAnswer === item ? { scale: [1,1.1,1], borderColor: ['#ddd', '#2ecc71', '#2ecc71'] } : {})}
                            onClick={() => handleLogicChoice(item, logicOddData[logicQuestionIndex].correct, 1)}
                            style={{ width: '150px', height: '150px', fontSize: '6rem', backgroundColor: logicCorrectAnswer === item ? '#d4edda' : (logicWrongAnswer === item ? '#f8d7da' : 'white'), borderRadius: '30px', border: logicCorrectAnswer === item ? '8px solid #2ecc71' : '4px solid #ddd', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 5px 15px rgba(0,0,0,0.1)' }}>
                            {item}
                          </motion.button>
                        ))}
                      </div>
                    </>
                  )}

                  {logicCurrentTask === 2 && (
                    <>
                      <h2 style={{ fontSize: '3rem', color: 'var(--color-1)', marginBottom: '30px' }}>Қатарды жалғастыр 🤔</h2>
                      <div style={{ display: 'flex', gap: '15px', marginBottom: '40px', padding: '20px', backgroundColor: '#f0f0f0', borderRadius: '20px' }}>
                        {logicPatternData[logicQuestionIndex].pattern.map((item, idx) => (
                          <div key={idx} style={{ fontSize: '5rem', width: '80px', textAlign: 'center' }}>
                            {item === '?' && logicCorrectAnswer ? logicCorrectAnswer : item}
                          </div>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: '30px' }}>
                        {logicPatternData[logicQuestionIndex].options.map((opt, idx) => (
                          <motion.button key={idx} className="math-btn" 
                            whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                            animate={logicWrongAnswer === opt ? { x: [-10,10,-10,10,0] } : (logicCorrectAnswer === opt ? { y: -20 } : {})}
                            onClick={() => handleLogicChoice(opt, logicPatternData[logicQuestionIndex].correct, 2)}
                            style={{ width: '150px', height: '150px', fontSize: '6rem', backgroundColor: logicCorrectAnswer === opt ? '#d4edda' : (logicWrongAnswer === opt ? '#f8d7da' : 'white'), borderRadius: '30px', border: logicCorrectAnswer === opt ? '8px solid #2ecc71' : '4px solid #ddd', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 5px 15px rgba(0,0,0,0.1)' }}>
                            {opt}
                          </motion.button>
                        ))}
                      </div>
                    </>
                  )}

                  {logicCurrentTask === 3 && (
                    <>
                      <h2 style={{ fontSize: '3rem', color: 'var(--color-1)', marginBottom: '30px' }}>Қанша сурет бар? 🤔</h2>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', maxWidth: '400px', marginBottom: '40px', padding: '20px', backgroundColor: '#fff', borderRadius: '20px', border: '4px dashed var(--color-5)' }}>
                        {Array.from({ length: logicCountData[logicQuestionIndex].count }).map((_, idx) => (
                          <motion.div key={idx} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: idx * 0.1 }} style={{ fontSize: '4rem' }}>
                            {logicCountData[logicQuestionIndex].icon}
                          </motion.div>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: '30px' }}>
                        {logicCountData[logicQuestionIndex].options.map((opt, idx) => (
                          <motion.button key={idx} className="math-btn" 
                            whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                            animate={logicWrongAnswer === opt ? { x: [-10,10,-10,10,0] } : (logicCorrectAnswer === opt ? { scale: 1.2 } : {})}
                            onClick={() => handleLogicChoice(opt, logicCountData[logicQuestionIndex].correct, 3)}
                            style={{ width: '150px', height: '150px', fontSize: '6rem', fontWeight: 'bold', color: 'var(--color-1)', backgroundColor: logicCorrectAnswer === opt ? '#d4edda' : (logicWrongAnswer === opt ? '#f8d7da' : 'white'), borderRadius: '30px', border: logicCorrectAnswer === opt ? '8px solid #2ecc71' : '4px solid #ddd', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 5px 15px rgba(0,0,0,0.1)' }}>
                            {opt}
                          </motion.button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="lesson-finish-container">
                  <Confetti width={window.innerWidth} height={window.innerHeight} recycle={false} numberOfPieces={500} />
                  <div style={{ fontSize: '8rem', marginBottom: '20px' }}>🏆 🐰</div>
                  <h2 style={{ fontSize: '4rem', color: '#2ecc71', marginBottom: '30px', textAlign: 'center' }}>Жарайсың!<br/>Сен ойлы баласың!</h2>
                  <div style={{ display: 'flex', gap: '20px' }}>
                    <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { setView('logic_menu'); setLogicFinished(false); clickSound.play(); }} style={{ padding: '15px 40px', fontSize: '2rem', backgroundColor: 'var(--color-3)', color: '#333', border: 'none', borderRadius: '30px', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 5px 15px rgba(0,0,0,0.1)' }}>Артқа</motion.button>
                    <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { setLogicQuestionIndex(0); setLogicFinished(false); clickSound.play(); }} style={{ padding: '15px 40px', fontSize: '2rem', backgroundColor: 'var(--color-1)', color: 'white', border: 'none', borderRadius: '30px', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 5px 15px rgba(0,0,0,0.2)' }}>Тағы бір рет</motion.button>
                  </div>
                </motion.div>
              )}

            </motion.div>
          </AnimatePresence>
        )}

        {/* --- ШЫҒАРМАШЫЛЫҚ MENU --- */}
        {view === 'art_menu' && (
          <AnimatePresence mode="wait">
            <motion.div key="art_menu" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }} className='menu-layout menu-layout-center'>
              <GlobalBackButton onClick={() => { clickSound.play(); setView('main'); }} />
              <Mascot customText="Сурет саламыз ба? 🎨" />
              <div className="cards-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', maxWidth: '600px', width: '100%' }}>
                <motion.a href="#" className="card card-4" onClick={(e) => { e.preventDefault(); clickSound.play(); setView('art_draw'); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <div className="card-icon">🖍️</div>
                  <div className="card-title">Сурет сал</div>
                </motion.a>
                <motion.a href="#" className="card card-5" onClick={(e) => { e.preventDefault(); clickSound.play(); setView('art_coloring_menu'); }} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <div className="card-icon">🖼️</div>
                  <div className="card-title">Бояу кітабы</div>
                </motion.a>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- БОЯУ КІТАБЫ MENU --- */}
        {view === 'art_coloring_menu' && (
          <AnimatePresence mode="wait">
            <motion.div key="art_coloring_menu" initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} className="lesson-container">
              <GlobalBackButton onClick={() => { clickSound.play(); setView('art_menu'); }} />
              <h2 style={{ fontSize: '3rem', color: 'var(--color-1)', marginBottom: '30px', textAlign: 'center' }}>Суретті таңда</h2>
              
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', justifyContent: 'center', padding: '20px' }}>
                {['cat', 'car', 'flower', 'sun', 'house', 'fish'].map(img => (
                  <motion.div key={img} whileHover={{ scale: 1.05 }} onClick={() => { 
                      clickSound.play(); 
                      setArtImage(img);
                      setView('art_coloring');
                    }} 
                    style={{ width: '250px', height: '250px', backgroundColor: 'white', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 20px rgba(0,0,0,0.1)', cursor: 'pointer', border: '6px solid var(--color-2)' }}>
                    <div style={{ fontSize: '10rem' }}>
                      {img === 'cat' && '🐱'}
                      {img === 'car' && '🚗'}
                      {img === 'flower' && '🌸'}
                      {img === 'sun' && '☀️'}
                      {img === 'house' && '🏠'}
                      {img === 'fish' && '🐟'}
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- СУРЕТ САЛУ ЖӘНЕ БОЯУ КІТАБЫ (CANVAS) --- */}
        {(view === 'art_draw' || view === 'art_coloring') && (
          <AnimatePresence mode="wait">
            <motion.div key="art_canvas" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="lesson-container" style={{ padding: '20px', display: 'flex', flexDirection: 'column' }}>
              <GlobalBackButton onClick={() => { 
                clickSound.play(); 
                setView(view === 'art_draw' ? 'art_menu' : 'art_coloring_menu'); 
              }} />
              
              <div style={{ display: 'flex', flex: 1, gap: '20px', minHeight: '60vh' }}>
                {/* Palette */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', padding: '10px', backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: '20px', boxShadow: '0 5px 15px rgba(0,0,0,0.1)' }}>
                  {artColors.map(color => (
                    <motion.div key={color} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => { clickSound.play(); setArtColor(color); }}
                      style={{ width: '60px', height: '60px', borderRadius: '30px', backgroundColor: color, border: artColor === color ? '6px solid var(--color-1)' : '4px solid white', cursor: 'pointer', boxShadow: '0 2px 5px rgba(0,0,0,0.2)' }} 
                    />
                  ))}
                  <div style={{ flex: 1 }} />
                  {view === 'art_draw' && (
                    <motion.button animate={artClearShake ? { x: [-5,5,-5,5,0] } : {}} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={clearCanvas} style={{ width: '60px', height: '60px', borderRadius: '30px', backgroundColor: '#e74c3c', border: 'none', cursor: 'pointer', boxShadow: '0 2px 5px rgba(0,0,0,0.2)', fontSize: '2rem' }}>
                      🧹
                    </motion.button>
                  )}
                </div>

                {/* Canvas */}
                <div style={{ flex: 1, position: 'relative', borderRadius: '20px', overflow: 'hidden', border: '8px solid var(--color-4)', backgroundColor: 'white' }}>
                  <canvas 
                    ref={canvasRef} 
                    width={800} 
                    height={600}
                    style={{ width: '100%', height: '100%', touchAction: 'none', cursor: view === 'art_draw' ? 'crosshair' : 'pointer' }}
                    onMouseDown={view === 'art_draw' ? startDrawing : handleCanvasClick}
                    onMouseUp={view === 'art_draw' ? finishDrawing : undefined}
                    onMouseMove={view === 'art_draw' ? draw : undefined}
                    onMouseLeave={view === 'art_draw' ? finishDrawing : undefined}
                    onTouchStart={view === 'art_draw' ? startDrawing : handleCanvasClick}
                    onTouchEnd={view === 'art_draw' ? finishDrawing : undefined}
                    onTouchMove={view === 'art_draw' ? draw : undefined}
                  />
                  {artSaved && (
                    <motion.div initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(255,255,255,0.9)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}>
                      <div style={{ fontSize: '8rem' }}>🖼️ 🐰</div>
                      <div style={{ fontSize: '3rem', color: '#2ecc71', fontWeight: 'bold' }}>Тамаша сурет! 🎉</div>
                    </motion.div>
                  )}
                </div>
              </div>

              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={saveCanvas} style={{ alignSelf: 'center', marginTop: '20px', backgroundColor: 'var(--color-3)', padding: '15px 50px', borderRadius: '30px', border: 'none', fontSize: '2.5rem', fontWeight: 'bold', boxShadow: '0 5px 15px rgba(0,0,0,0.2)', color: 'white' }}>
                Сақта 💾
              </motion.button>
            </motion.div>
          </AnimatePresence>
        )}

        {/* ... (ИГРА МЕМОРИ) ... */}
        {view === 'game_memory' && (
          <AnimatePresence mode="wait">
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="lesson-container" style={{ paddingTop: '60px' }}>
              <GlobalBackButton onClick={() => { clickSound.play(); setView('games_menu'); }} />
              <div className='memory-grid'>
                {memoryCards.map((card, idx) => (
                  <motion.div key={idx} onClick={() => handleMemoryCardClick(idx)} style={{ aspectRatio: '1/1', perspective: '1000px', cursor: 'pointer' }} whileHover={!card.isFlipped && !card.isMatched ? { scale: 1.05 } : {}} whileTap={!card.isFlipped && !card.isMatched ? { scale: 0.95 } : {}}>
                    <motion.div style={{ width: '100%', height: '100%', position: 'relative', transformStyle: 'preserve-3d' }} animate={{ rotateY: card.isFlipped || card.isMatched ? 180 : 0 }} transition={{ duration: 0.4, type: 'spring', stiffness: 200, damping: 20 }}>
                      <div style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', backgroundColor: 'var(--color-2)', borderRadius: '15px', border: '4px solid white', boxShadow: '0 5px 15px rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', color: 'white', fontWeight: 'bold' }}>?</div>
                      <div className="memory-card-icon" style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', backgroundColor: card.isMatched ? '#d4edda' : 'white', borderRadius: '15px', border: card.isMatched ? '4px solid #28a745' : '4px solid var(--color-2)', transform: 'rotateY(180deg)', display: 'flex', alignItems: 'center', justifyContent: 'center',  boxShadow: '0 5px 15px rgba(0,0,0,0.1)' }}>{card.icon}</div>
                    </motion.div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- ИГРА ПАЗЛ --- */}
        {view === 'game_puzzle' && (
          <AnimatePresence mode="wait">
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="lesson-container" style={{ paddingTop: '60px' }}>
              <GlobalBackButton onClick={() => { clickSound.play(); setView('games_menu'); }} />
              
              <DndContext onDragEnd={handlePuzzleDragEnd} collisionDetection={closestCenter}>
                <div className='responsive-row'>
                  
                  {/* Панель с доступными деталями */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', padding: '20px', backgroundColor: '#fff', borderRadius: '20px', boxShadow: '0 10px 30px rgba(0,0,0,0.1)', minHeight: '180px' }}>
                    {puzzleAvailable.map(idx => (
                      <div key={`avail-${idx}`} style={{ width: '150px', height: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {!puzzlePlaced.includes(`piece-${idx}`) ? (
                          <Draggable id={`piece-${idx}`}>
                            {renderPuzzlePieceContent(idx)}
                          </Draggable>
                        ) : <div style={{ width: '150px', height: '150px', backgroundColor: '#f0f0f0', borderRadius: '15px' }} />}
                      </div>
                    ))}
                  </div>

                  {/* Доска для сборки */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px', backgroundColor: '#eee', padding: '10px', borderRadius: '20px' }}>
                    {[0, 1, 2, 3, 4, 5].map(idx => (
                      <Droppable key={`drop-${idx}`} id={`piece-${idx}`} color="#ccc" styleExtra={{ width: '150px', height: '150px' }}>
                        {puzzlePlaced.includes(`piece-${idx}`) ? (
                          <motion.div initial={{ scale: 1.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ width: '100%', height: '100%' }}>
                            {renderPuzzlePieceContent(idx)}
                          </motion.div>
                        ) : null}
                      </Droppable>
                    ))}
                  </div>

                </div>
              </DndContext>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- ИГРА СОРТИРОВКА --- */}
        {view === 'game_sort' && (
          <AnimatePresence mode="wait">
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="lesson-container" style={{ paddingTop: '60px' }}>
              <GlobalBackButton onClick={() => { clickSound.play(); setView('games_menu'); }} />
              
              <DndContext onDragEnd={handleSortDragEnd} collisionDetection={closestCenter}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '50px', width: '100%' }}>
                  
                  {/* Предмет для сортировки */}
                  <div style={{ height: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <AnimatePresence mode="wait">
                      {shuffledSortItems.length > 0 && (
                        <motion.div key={sortCurrentItemIdx} initial={{ x: -100, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 100, opacity: 0 }}>
                          <Draggable id={`sortitem-${shuffledSortItems[sortCurrentItemIdx].id}`}>
                            <div style={{ fontSize: '7rem', cursor: 'grab', background: 'white', padding: '20px', borderRadius: '50%', boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }}>
                              {shuffledSortItems[sortCurrentItemIdx].icon}
                            </div>
                          </Draggable>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Корзины */}
                  <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
                    {sortBaskets.map(basket => (
                      <Droppable key={basket.id} id={basket.id} color={basket.color} styleExtra={{ width: '150px', height: '150px', backgroundColor: basket.color, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '6px solid white', boxShadow: '0 10px 20px rgba(0,0,0,0.2)' }}>
                        <div style={{ fontSize: '4rem', color: 'white', fontWeight: 'bold' }}>🛒</div>
                      </Droppable>
                    ))}
                  </div>

                </div>
              </DndContext>
            </motion.div>
          </AnimatePresence>
        )}

        {/* --- ИГРА ЛАБИРИНТ --- */}
        {view === 'game_maze' && (
          <AnimatePresence mode="wait">
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} className="lesson-container" style={{ paddingTop: '60px' }}>
              <GlobalBackButton onClick={() => { clickSound.play(); setView('games_menu'); }} />
              
              <div className='responsive-row'>
                
                {/* Сетка лабиринта */}
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${mazeSize}, 60px)`, gridTemplateRows: `repeat(${mazeSize}, 60px)`, gap: '5px', backgroundColor: 'var(--color-1)', padding: '10px', borderRadius: '15px' }}>
                  {Array.from({ length: mazeSize * mazeSize }).map((_, idx) => {
                    const x = idx % mazeSize;
                    const y = Math.floor(idx / mazeSize);
                    const isWall = mazeWalls.includes(`${x},${y}`);
                    const isBunny = mazePos.x === x && mazePos.y === y;
                    const isCarrot = x === 4 && y === 4;

                    return (
                      <div key={idx} style={{ width: '60px', height: '60px', backgroundColor: isWall ? 'var(--color-3)' : 'white', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.5rem' }}>
                        {isBunny && <motion.div layout>🐰</motion.div>}
                        {isCarrot && !isBunny && <div>🥕</div>}
                      </div>
                    );
                  })}
                </div>

                {/* Управление */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 80px)', gridTemplateRows: 'repeat(3, 80px)', gap: '10px' }}>
                  <div />
                  <motion.button className="math-btn" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => moveMaze(0, -1)} style={{ backgroundColor: 'var(--color-2)', borderRadius: '20px' }}>⬆</motion.button>
                  <div />
                  <motion.button className="math-btn" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => moveMaze(-1, 0)} style={{ backgroundColor: 'var(--color-2)', borderRadius: '20px' }}>⬅</motion.button>
                  <motion.button className="math-btn" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => moveMaze(0, 1)} style={{ backgroundColor: 'var(--color-2)', borderRadius: '20px' }}>⬇</motion.button>
                  <motion.button className="math-btn" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => moveMaze(1, 0)} style={{ backgroundColor: 'var(--color-2)', borderRadius: '20px' }}>➡</motion.button>
                </div>

              </div>
            </motion.div>
          </AnimatePresence>
        )}


        {/* --- ФИНАЛЫ ИГР И УРОКОВ --- */}
        {view.startsWith('lesson_finish') && (
          <motion.div initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} className="lesson-finish-container">
            <Confetti width={window.innerWidth} height={window.innerHeight} recycle={false} numberOfPieces={500} />
            <Mascot customText={
               view === 'lesson_finish_rules' ? "Жарайсың! Сен жол ережесін білесің! 🎉" :
               view === 'lesson_finish_safety' ? "Жарайсың! Сен қауіпсіздік ережелерін білесің! 🎉" :
               "Жарайсың! Сен білесің! 🎉"
            } />
            <div className="finish-buttons">
              <motion.button className="finish-btn btn-secondary" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => { clickSound.play(); setView(view === 'lesson_finish_rules' ? 'main' : 'lessons_menu'); }}>⬅ Артқа</motion.button>
              <motion.button className="finish-btn btn-primary" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => { 
                clickSound.play(); 
                if (view === 'lesson_finish') { setView('lesson_letters'); setCurrentLessonIndex(0); playAudio(lettersLessonData[0].audio); }
                if (view === 'lesson_finish_numbers') { setView('lesson_numbers'); setCurrentLessonIndex(0); playAudio(numbersLessonData[0].audio); }
                if (view === 'lesson_finish_colors') { setView('lesson_colors'); setCurrentLessonIndex(0); playAudio(colorsLessonData[0].audio); }
                if (view === 'lesson_finish_animals') { setView('lesson_animals'); setCurrentLessonIndex(0); playAudio(animalsLessonData[0].audio); }
                if (view === 'lesson_finish_shapes') { setView('lesson_shapes'); setCurrentLessonIndex(0); playAudio(shapesLessonData[0].audio); }
                if (view === 'lesson_finish_rules') startRules();
                if (view === 'lesson_finish_safety') startSafety();
              }}>🔄 Тағы бір рет</motion.button>
            </div>
          </motion.div>
        )}

        {view.startsWith('game_') && view.endsWith('_finish') && (
          <motion.div initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} className="lesson-finish-container">
            <Confetti width={window.innerWidth} height={window.innerHeight} recycle={false} numberOfPieces={500} />
            <Mascot customText={
              view === 'game_memory_finish' ? "Жарайсың! Сен таптың! 🎉" :
              view === 'game_puzzle_finish' ? "Жарайсың! Сен құрастырдың! 🎉" :
              view === 'game_sort_finish' ? "Жарайсың! Сен сұрыптадың! 🎉" :
              "Жарайсың! Сен лабиринттен өттің! 🎉"
            } />
            <div className="finish-buttons">
              <motion.button className="finish-btn btn-secondary" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => { clickSound.play(); setView('games_menu'); }}>⬅ Артқа</motion.button>
              <motion.button className="finish-btn btn-primary" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => { 
                clickSound.play(); 
                if (view === 'game_memory_finish') startGameMemory();
                if (view === 'game_puzzle_finish') startGamePuzzle();
                if (view === 'game_sort_finish') startGameSort();
                if (view === 'game_maze_finish') startGameMaze();
              }}>🔄 Тағы бір рет</motion.button>
            </div>
          </motion.div>
        )}
        {view === 'parents_corner' && (
          <div className="w-full max-w-5xl bg-white shadow-xl rounded-xl p-8 relative font-sans text-gray-800 z-50">
            <button 
              className="absolute top-4 right-6 text-gray-500 hover:text-gray-800 font-medium text-lg bg-transparent border-none cursor-pointer p-2"
              onClick={() => setView('main')}
            >
              &larr; Артқа
            </button>
            <h1 className="text-3xl font-bold text-gray-800 mb-8 border-b pb-4">Ата-аналарға кеңес</h1>
            
            {/* 1. Қауіпсіздік туралы */}
            <div className="mb-10">
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                Қауіпсіздік туралы
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Жол қауіпсіздігі */}
                <div className="bg-red-50 border-l-4 border-red-500 rounded-r-xl shadow-sm hover:shadow-md transition duration-300">
                  <button onClick={() => toggleAdvice('adv1')} className="w-full text-left p-6 flex items-center justify-between cursor-pointer bg-transparent border-none">
                    <div className="flex gap-4 items-center">
                      <div className="text-red-500 shrink-0">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path></svg>
                      </div>
                      <h3 className="font-bold text-gray-800 text-lg">Жол қауіпсіздігі туралы</h3>
                    </div>
                    <svg className={`w-5 h-5 text-red-500 shrink-0 transform transition-transform duration-300 ${openAdvice['adv1'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </button>
                  <AnimatePresence>
                    {openAdvice['adv1'] && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                        <div className="px-6 pb-6 pt-0 ml-[3.25rem]">
                          <p className="text-gray-700 font-medium text-sm mb-1 leading-snug">Сайттағы жол ережелерін көшеге шыққанда бірге қайталаңыздар.</p>
                          <p className="text-gray-500 text-sm leading-relaxed">Бағдаршамнан өтерде баладан қандай түс жанғанын және не істеу керектігін сұрап, білімін бекітіңіз.</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Бейтаныс адамдармен */}
                <div className="bg-red-50 border-l-4 border-red-500 rounded-r-xl shadow-sm hover:shadow-md transition duration-300">
                  <button onClick={() => toggleAdvice('adv2')} className="w-full text-left p-6 flex items-center justify-between cursor-pointer bg-transparent border-none">
                    <div className="flex gap-4 items-center">
                      <div className="text-red-500 shrink-0">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>
                      </div>
                      <h3 className="font-bold text-gray-800 text-lg">Бейтаныс адамдармен қауіпсіздік</h3>
                    </div>
                    <svg className={`w-5 h-5 text-red-500 shrink-0 transform transition-transform duration-300 ${openAdvice['adv2'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </button>
                  <AnimatePresence>
                    {openAdvice['adv2'] && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                        <div className="px-6 pb-6 pt-0 ml-[3.25rem]">
                          <p className="text-gray-700 font-medium text-sm mb-1 leading-snug">Балаға бейтаныс адамдармен сөйлеспеуді және олардан ештеңе алмауды түсіндіріңіз.</p>
                          <p className="text-gray-500 text-sm leading-relaxed">Егер адасып қалса, полиция немесе күзетшіден көмек сұрау керектігін үйретіңіз.</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

              </div>
            </div>

            {/* 2. Даму мен білім */}
            <div className="mb-10">
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <svg className="w-6 h-6 text-teal-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
                Даму мен білім
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Пайдалы әдеттер */}
                <div className="bg-teal-50 border-l-4 border-teal-500 rounded-r-xl shadow-sm hover:shadow-md transition duration-300">
                  <button onClick={() => toggleAdvice('adv3')} className="w-full text-left p-6 flex items-center justify-between cursor-pointer bg-transparent border-none">
                    <div className="flex gap-4 items-center">
                      <div className="text-teal-500 shrink-0">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                      </div>
                      <h3 className="font-bold text-gray-800 text-lg">Пайдалы әдеттерді бекіту</h3>
                    </div>
                    <svg className={`w-5 h-5 text-teal-500 shrink-0 transform transition-transform duration-300 ${openAdvice['adv3'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </button>
                  <AnimatePresence>
                    {openAdvice['adv3'] && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                        <div className="px-6 pb-6 pt-0 ml-[3.25rem]">
                          <p className="text-gray-700 font-medium text-sm mb-1 leading-snug">Балаңыз тісін жуғанда немесе қолын тазалағанда оны міндетті түрде мақтаңыз.</p>
                          <p className="text-gray-500 text-sm leading-relaxed">Күнделікті қайталанатын әрекеттерді ойынға айналдырсаңыз, бала оны қуана орындайды.</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Ойын арқылы үйрету */}
                <div className="bg-teal-50 border-l-4 border-teal-500 rounded-r-xl shadow-sm hover:shadow-md transition duration-300">
                  <button onClick={() => toggleAdvice('adv4')} className="w-full text-left p-6 flex items-center justify-between cursor-pointer bg-transparent border-none">
                    <div className="flex gap-4 items-center">
                      <div className="text-teal-500 shrink-0">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 10l-2 1m0 0l-2-1m2 1v2.5M20 7l-2 1m2-1l-2-1m2 1v2.5M14 4l-2-1-2 1M4 7l2-1M4 7l2 1M4 7v2.5M12 21l-2-1m2 1l2-1m-2 1v-2.5M6 18l-2-1v-2.5M18 18l2-1v-2.5"></path></svg>
                      </div>
                      <h3 className="font-bold text-gray-800 text-lg">Ойын арқылы үйрету</h3>
                    </div>
                    <svg className={`w-5 h-5 text-teal-500 shrink-0 transform transition-transform duration-300 ${openAdvice['adv4'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </button>
                  <AnimatePresence>
                    {openAdvice['adv4'] && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                        <div className="px-6 pb-6 pt-0 ml-[3.25rem]">
                          <p className="text-gray-700 font-medium text-sm mb-1 leading-snug">Жас балалар үшін ең жақсы оқу құралы – ол ойын.</p>
                          <p className="text-gray-500 text-sm leading-relaxed">Күрделі тапсырмаларды қызықты ойынға айналдырсаңыз, баланың есте сақтау және логикалық ойлау қабілеті жылдам дамиды.</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

              </div>
            </div>

            {/* 3. Эмоция мен мінез-құлық */}
            <div>
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <svg className="w-6 h-6 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                Эмоция мен мінез-құлық
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Экран уақыты */}
                <div className="bg-purple-50 border-l-4 border-purple-500 rounded-r-xl shadow-sm hover:shadow-md transition duration-300">
                  <button onClick={() => toggleAdvice('adv5')} className="w-full text-left p-6 flex items-center justify-between cursor-pointer bg-transparent border-none">
                    <div className="flex gap-4 items-center">
                      <div className="text-purple-500 shrink-0">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                      </div>
                      <h3 className="font-bold text-gray-800 text-lg">Экран уақыты туралы</h3>
                    </div>
                    <svg className={`w-5 h-5 text-purple-500 shrink-0 transform transition-transform duration-300 ${openAdvice['adv5'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </button>
                  <AnimatePresence>
                    {openAdvice['adv5'] && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                        <div className="px-6 pb-6 pt-0 ml-[3.25rem]">
                          <p className="text-gray-700 font-medium text-sm mb-1 leading-snug">Мектепке дейінгі балаларға күніне 30-40 минуттан артық гаджет қарау ұсынылмайды.</p>
                          <p className="text-gray-500 text-sm leading-relaxed">Көру қабілетін сақтау үшін әр 15 минут сайын үзіліс жасап, көзге жаттығу жасатыңыз.</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Эмоцияны түсіну */}
                <div className="bg-purple-50 border-l-4 border-purple-500 rounded-r-xl shadow-sm hover:shadow-md transition duration-300">
                  <button onClick={() => toggleAdvice('adv6')} className="w-full text-left p-6 flex items-center justify-between cursor-pointer bg-transparent border-none">
                    <div className="flex gap-4 items-center">
                      <div className="text-purple-500 shrink-0">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"></path></svg>
                      </div>
                      <h3 className="font-bold text-gray-800 text-lg">Баланың эмоциясын түсіну</h3>
                    </div>
                    <svg className={`w-5 h-5 text-purple-500 shrink-0 transform transition-transform duration-300 ${openAdvice['adv6'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </button>
                  <AnimatePresence>
                    {openAdvice['adv6'] && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                        <div className="px-6 pb-6 pt-0 ml-[3.25rem]">
                          <p className="text-gray-700 font-medium text-sm mb-1 leading-snug">Бала ашуланса немесе жыласа, оны ұрыспаңыз.</p>
                          <p className="text-gray-500 text-sm leading-relaxed">Оның сезімін түсінетініңізді айтып, сабырға шақырыңыз және эмоциясын сөзбен жеткізуге көмектесіңіз.</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

              </div>
            </div>

            {/* 4. Жасқа сай даму */}
            <div className="mt-10 mb-10">
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <svg className="w-6 h-6 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"></path></svg>
                Жасқа сай даму
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                
                {/* 3 years */}
                <div className="bg-orange-50 border-t-4 border-orange-400 rounded-b-xl shadow-sm hover:shadow-md transition duration-300">
                  <button onClick={() => toggleAdvice('age3')} className="w-full text-left p-5 flex items-center justify-between cursor-pointer bg-transparent border-none">
                    <span className="bg-orange-200 text-orange-800 text-sm font-bold px-3 py-1 rounded-full">3 жас</span>
                    <svg className={`w-5 h-5 text-orange-500 shrink-0 transform transition-transform duration-300 ${openAdvice['age3'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </button>
                  <AnimatePresence>
                    {openAdvice['age3'] && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                        <div className="px-5 pb-5 pt-0">
                          <ul className="text-gray-600 text-sm space-y-2 list-disc pl-4 marker:text-orange-400">
                            <li>Сөздік қоры 250-300 сөз</li>
                            <li>Өздігінен тамақтанады</li>
                            <li>Қарапайым сұрақтар қояды ("Бұл не?")</li>
                          </ul>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 4 years */}
                <div className="bg-orange-50 border-t-4 border-orange-400 rounded-b-xl shadow-sm hover:shadow-md transition duration-300">
                  <button onClick={() => toggleAdvice('age4')} className="w-full text-left p-5 flex items-center justify-between cursor-pointer bg-transparent border-none">
                    <span className="bg-orange-200 text-orange-800 text-sm font-bold px-3 py-1 rounded-full">4 жас</span>
                    <svg className={`w-5 h-5 text-orange-500 shrink-0 transform transition-transform duration-300 ${openAdvice['age4'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </button>
                  <AnimatePresence>
                    {openAdvice['age4'] && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                        <div className="px-5 pb-5 pt-0">
                          <ul className="text-gray-600 text-sm space-y-2 list-disc pl-4 marker:text-orange-400">
                            <li>Сөйлемдер құрап сөйлейді</li>
                            <li>Түстерді және пішіндерді ажыратады</li>
                            <li>Басқа балалармен ойнайды</li>
                          </ul>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 5 years */}
                <div className="bg-orange-50 border-t-4 border-orange-400 rounded-b-xl shadow-sm hover:shadow-md transition duration-300">
                  <button onClick={() => toggleAdvice('age5')} className="w-full text-left p-5 flex items-center justify-between cursor-pointer bg-transparent border-none">
                    <span className="bg-orange-200 text-orange-800 text-sm font-bold px-3 py-1 rounded-full">5 жас</span>
                    <svg className={`w-5 h-5 text-orange-500 shrink-0 transform transition-transform duration-300 ${openAdvice['age5'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </button>
                  <AnimatePresence>
                    {openAdvice['age5'] && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                        <div className="px-5 pb-5 pt-0">
                          <ul className="text-gray-600 text-sm space-y-2 list-disc pl-4 marker:text-orange-400">
                            <li>Оқиғаларды жүйелі баяндайды</li>
                            <li>Өз бетінше киіне алады</li>
                            <li>Ережелермен ойнайтын ойындарды түсінеді</li>
                          </ul>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 6 years */}
                <div className="bg-orange-50 border-t-4 border-orange-400 rounded-b-xl shadow-sm hover:shadow-md transition duration-300">
                  <button onClick={() => toggleAdvice('age6')} className="w-full text-left p-5 flex items-center justify-between cursor-pointer bg-transparent border-none">
                    <span className="bg-orange-200 text-orange-800 text-sm font-bold px-3 py-1 rounded-full">6 жас</span>
                    <svg className={`w-5 h-5 text-orange-500 shrink-0 transform transition-transform duration-300 ${openAdvice['age6'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </button>
                  <AnimatePresence>
                    {openAdvice['age6'] && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                        <div className="px-5 pb-5 pt-0">
                          <ul className="text-gray-600 text-sm space-y-2 list-disc pl-4 marker:text-orange-400">
                            <li>Қарапайым мысалдар шығарады</li>
                            <li>Күрделі нұсқауларды орындайды</li>
                            <li>Мектепке дайындық белгілері</li>
                          </ul>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

              </div>
            </div>

            {/* 5. Жиі қойылатын сұрақтар */}
            <div>
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                Жиі қойылатын сұрақтар
              </h2>
              <div className="space-y-3">
                
                {[
                  { q: "Балам сайтта қанша уақыт болуы керек?", a: "Күніне 15-20 минуттан асырмауға тырысыңыз. Негізгі мақсат — ойын арқылы кішкене ғана жаңа білім алу." },
                  { q: "Балам тапсырманы орындай алмай жатса не істеу керек?", a: "Оны асықтырмаңыз. Бірге отырып түсіндіріңіз, қатесін түзетуге мүмкіндік беріп, кішкентай жетістігі үшін де мақтаңыз." },
                  { q: "Сайттағы прогресс сақталады ма?", a: "Әзірге бұл демо-нұсқа болғандықтан, прогресс тек ағымдағы сессия үшін сақталады (бетті жаңартқанша)." },
                  { q: "Балама қандай жаста бұл сайт жарайды?", a: "Сайт 3-6 жас аралығындағы мектепке дейінгі балалардың танымдық дағдыларын дамытуға арналған." }
                ].map((faq, i) => (
                  <div key={i} className="bg-blue-50 border border-blue-100 rounded-lg overflow-hidden transition-all duration-300">
                    <button 
                      onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      className="w-full flex items-center justify-between p-4 text-left cursor-pointer hover:bg-blue-100/50 transition-colors border-none bg-transparent"
                    >
                      <span className="font-semibold text-gray-800 text-sm md:text-base">{faq.q}</span>
                      <svg className={`w-5 h-5 text-blue-500 shrink-0 transform transition-transform duration-300 ${openFaq === i ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                    </button>
                    <AnimatePresence>
                      {openFaq === i && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: 'easeInOut' }}
                          className="overflow-hidden"
                        >
                          <div className="p-4 pt-0 text-gray-600 text-sm leading-relaxed border-t border-blue-100">
                            {faq.a}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}

              </div>
            </div>

          </div>
        )}

        {/* --- ҚҰРАСТЫРУ МЕНЮ --- */}
        {view === 'construction_menu' && (
          <div className="menu-layout">
            <GlobalBackButton onClick={() => setView('main')} />
            <Mascot customText={<>Құрылысқа қош келдің! 🧱</>} />
            <div className="cards-grid">
              <motion.a href="#" className="card card-1" onClick={(e) => { e.preventDefault(); clickSound.play(); setView('construction_build'); setConstructShapes([]); }} whileHover={{ scale: 1.05, rotate: 3 }} whileTap={{ scale: 0.95 }}>
                <div className="card-icon">🏗️</div>
                <div className="card-title">Құрастыр</div>
              </motion.a>
              <motion.a href="#" className="card card-3" onClick={(e) => { e.preventDefault(); clickSound.play(); setView('construction_quiz'); setConstructQuizIdx(0); setConstructQuizFinished(false); }} whileHover={{ scale: 1.05, rotate: -3 }} whileTap={{ scale: 0.95 }}>
                <div className="card-icon">🤔</div>
                <div className="card-title">Не болады?</div>
              </motion.a>
              <motion.a href="#" className="card card-5" onClick={(e) => { e.preventDefault(); clickSound.play(); setView('construction_steps_menu'); }} whileHover={{ scale: 1.05, rotate: 3 }} whileTap={{ scale: 0.95 }}>
                <div className="card-icon">📖</div>
                <div className="card-title">Қадамдап құрастыр</div>
              </motion.a>
            </div>
          </div>
        )}

        {/* --- ҚҰРАСТЫРУ: ҚҰРАСТЫР (ЕРКІН ОЙЫН) --- */}
        {view === 'construction_build' && (
          <div className="flex flex-col h-[90vh] w-full max-w-5xl mx-auto bg-white/90 backdrop-blur-md rounded-3xl shadow-xl overflow-hidden relative border-8 border-var(--color-1)">
            <GlobalBackButton onClick={() => setView('construction_menu')} />
            <div className="flex-1 relative bg-blue-50/50 overflow-hidden" id="build-area">
              {constructShapes.map((shape) => (
                <motion.div
                  key={shape.id}
                  drag
                  dragMomentum={false}
                  dragConstraints={{ left: -400, right: 400, top: -300, bottom: 300 }}
                  style={{ position: 'absolute', top: '40%', left: '40%', x: shape.x, y: shape.y, zIndex: shape.id, cursor: 'grab' }}
                  whileDrag={{ scale: 1.1, cursor: 'grabbing', zIndex: 99999 }}
                >
                  <ShapeSVG type={shape.type} color={shape.color} size={shape.type === 'rect' ? '120px' : '80px'} />
                </motion.div>
              ))}
            </div>
            
            <div className="h-40 bg-white border-t-4 border-gray-100 p-4 flex flex-col gap-2">
              <div className="flex justify-between items-center px-4 mb-2">
                <span className="font-bold text-gray-600">Пішінді таңдаңыз:</span>
                <div className="flex gap-4">
                  <button onClick={() => setConstructShapes([])} className="px-4 py-2 bg-red-100 text-red-600 font-bold rounded-xl hover:bg-red-200 transition-colors cursor-pointer border-none shadow-sm">Өшір</button>
                  <button onClick={() => { playAudio('/jaraysyn.mp3'); setShowBuildResult(true); }} className="px-4 py-2 bg-green-500 text-white font-bold rounded-xl hover:bg-green-600 transition-colors cursor-pointer border-none shadow-md">Сақта</button>
                </div>
              </div>
              <div className="flex-1 flex items-center justify-center gap-6 overflow-x-auto pb-2">
                {[
                  {type: 'square', color: '#FF3B30'}, {type: 'square', color: '#007AFF'}, {type: 'square', color: '#34C759'},
                  {type: 'triangle', color: '#FF3B30'}, {type: 'triangle', color: '#FFCC00'}, {type: 'triangle', color: '#AF52DE'},
                  {type: 'circle', color: '#007AFF'}, {type: 'circle', color: '#34C759'}, {type: 'circle', color: '#FF9500'},
                  {type: 'rect', color: '#FF3B30'}, {type: 'rect', color: '#FFCC00'}, {type: 'rect', color: '#007AFF'},
                ].map((item, i) => (
                  <button 
                    key={i} 
                    onClick={() => { clickSound.play(); setConstructShapes([...constructShapes, { id: Date.now(), type: item.type, color: item.color, x: Math.random()*100-50, y: Math.random()*100-50 }]); }}
                    className="w-16 h-16 shrink-0 rounded-xl bg-gray-50 border-2 border-gray-200 flex items-center justify-center hover:bg-gray-100 hover:scale-110 transition-transform cursor-pointer"
                  >
                    <ShapeSVG type={item.type} color={item.color} size={item.type === 'rect' ? '40px' : '30px'} />
                  </button>
                ))}
              </div>
            </div>

            <AnimatePresence>
              {showBuildResult && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-white/95 backdrop-blur-sm z-50 flex flex-col items-center justify-center">
                  <Confetti width={typeof window !== 'undefined' ? window.innerWidth : 800} height={typeof window !== 'undefined' ? window.innerHeight : 600} recycle={false} numberOfPieces={200} />
                  <motion.img src="/mascot.png" alt="Көңілді қоян" className="w-48 h-48 mb-6" animate={{ y: [0, -20, 0] }} transition={{ duration: 1, repeat: Infinity }} />
                  <h2 className="text-4xl font-bold text-green-500 mb-8">Тамаша ғимарат!</h2>
                  <button onClick={() => setShowBuildResult(false)} className="px-8 py-4 bg-blue-500 text-white text-xl font-bold rounded-2xl hover:bg-blue-600 transition-colors cursor-pointer border-none shadow-lg">Артқа</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* --- ҚҰРАСТЫРУ: НЕ БОЛАДЫ? (ВИКТОРИНА) --- */}
        {view === 'construction_quiz' && (
          <div className="quiz-layout">
            <GlobalBackButton onClick={() => setView('construction_menu')} />
            {constructQuizFinished ? (
              <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center bg-white p-10 rounded-3xl shadow-2xl">
                <Confetti width={typeof window !== 'undefined' ? window.innerWidth : 800} height={typeof window !== 'undefined' ? window.innerHeight : 600} recycle={false} numberOfPieces={300} />
                <h1 style={{ color: 'var(--color-3)', fontSize: '3rem', marginBottom: '20px' }}>Жарайсың! 🌟</h1>
                <Mascot customText={<>Сен нағыз шеберсің!</>} />
              </motion.div>
            ) : (
              <motion.div key={constructQuizIdx} initial={{ x: 100, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -100, opacity: 0 }} className="bg-white rounded-3xl shadow-xl p-8 max-w-4xl w-full flex flex-col items-center">
                <h2 className="text-3xl font-bold text-gray-800 mb-10 text-center">Мына пішіндерден не болады?</h2>
                
                <div className="relative w-64 h-64 bg-blue-50 rounded-full border-8 border-blue-100 flex items-center justify-center mb-12 shadow-inner">
                  <div className="relative w-full h-full flex items-center justify-center">
                    {constructionQuizData[constructQuizIdx].image.map((shape, i) => (
                      <div key={i} style={{ position: 'absolute', transform: `translate(${shape.x - 50}px, ${shape.y - 50}px) rotate(${shape.rotate || 0}deg)` }}>
                        <ShapeSVG type={shape.type} color={shape.color} size={shape.h ? shape.h : '60px'} />
                      </div>
                    ))}
                  </div>
                  <AnimatePresence>
                    {constructQuizFeedback === 'correct' && (
                      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute inset-0 flex items-center justify-center bg-green-500/20 rounded-full backdrop-blur-sm z-10">
                        <span className="text-6xl">✅</span>
                      </motion.div>
                    )}
                    {constructQuizFeedback === 'wrong' && (
                      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute inset-0 flex items-center justify-center bg-red-500/20 rounded-full backdrop-blur-sm z-10">
                        <span className="text-6xl">❌</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
                  {constructionQuizData[constructQuizIdx].options.map((opt, i) => (
                    <motion.button
                      key={i}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        if (constructQuizFeedback) return;
                        if (opt.text === constructionQuizData[constructQuizIdx].correct) {
                          setConstructQuizFeedback('correct');
                          successSound.play();
                          playAudio('/jaraysyn.mp3');
                          setTimeout(() => {
                            setConstructQuizFeedback(null);
                            if (constructQuizIdx < constructionQuizData.length - 1) {
                              setConstructQuizIdx(constructQuizIdx + 1);
                            } else {
                              setConstructQuizFinished(true);
                              playAudio('/jaraysyn.mp3');
                            }
                          }, 1500);
                        } else {
                          setConstructQuizFeedback('wrong');
                          playAudio('/logic_wrong.mp3');
                          setTimeout(() => setConstructQuizFeedback(null), 1000);
                        }
                      }}
                      className="bg-gray-50 border-4 border-gray-200 hover:border-blue-400 rounded-2xl p-6 flex flex-col items-center gap-4 cursor-pointer transition-colors shadow-sm"
                    >
                      <span className="text-5xl">{opt.icon}</span>
                      <span className="text-xl font-bold text-gray-700">{opt.text}</span>
                    </motion.button>
                  ))}
                </div>
                
                {constructQuizFeedback === 'wrong' && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-red-500 font-bold text-xl mt-6">Тағы қара!</motion.div>
                )}
              </motion.div>
            )}
          </div>
        )}

        {/* --- ҚҰРАСТЫРУ: ҚАДАМДАП ҚҰРАСТЫР МЕНЮ --- */}
        {view === 'construction_steps_menu' && (
          <div className="menu-layout flex flex-col items-center max-w-7xl w-full mx-auto p-4 pt-10 relative">
            <GlobalBackButton onClick={() => setView('construction_menu')} />
            <Mascot customText={<>Қайсысын құрастырамыз?</>} />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full mt-8">
              {constructionStepsData.map((model) => (
                <motion.div
                  key={model.id}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    clickSound.play();
                    setActiveStepModel(model);
                    setCurrentStepIdx(0);
                    setView('construction_step_build');
                  }}
                  className={`relative p-6 rounded-[30px] cursor-pointer border-8 bg-white shadow-xl flex items-center justify-between overflow-hidden transition hover:shadow-2xl ${model.color}`}
                >
                  <div className="flex flex-col gap-3 z-10">
                    <h3 className="text-3xl font-bold text-gray-800">{model.title}</h3>
                    <span className="text-lg font-bold px-4 py-2 rounded-full bg-white/90 text-gray-800 border-2 border-current w-max shadow-sm">{model.level}</span>
                  </div>
                  <div className="relative w-32 h-32 flex items-center justify-center bg-white/50 rounded-full border-4 border-white/50 shadow-inner">
                    <div style={{ transform: 'scale(0.8)', position: 'relative', width: '100px', height: '100px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {model.resultImg.map((shape, i) => (
                        <div key={i} style={{ position: 'absolute', transform: `translate(${shape.x - 50}px, ${shape.y - 50}px) rotate(${shape.rotate || 0}deg)` }}>
                          <ShapeSVG type={shape.type} color={shape.color} size={shape.size || '40px'} />
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* --- ҚҰРАСТЫРУ: ҚАДАМДАП ҚҰРАСТЫР ПРОЦЕСС --- */}
        {view === 'construction_step_build' && activeStepModel && (
          <div className="flex flex-col h-[90vh] w-full max-w-5xl mx-auto bg-white/90 backdrop-blur-md rounded-3xl shadow-xl overflow-hidden relative border-8 border-blue-200">
            <div className="absolute top-4 left-4 z-50">
              <button onClick={() => { clickSound.play(); if (currentStepIdx > 0) setCurrentStepIdx(currentStepIdx - 1); else setView('construction_steps_menu'); }} className="px-6 py-3 bg-white/80 backdrop-blur-md hover:bg-gray-100 text-gray-800 font-bold rounded-full shadow-md text-xl cursor-pointer flex items-center gap-2 border-2 border-gray-200">
                ⬅ Артқа
              </button>
            </div>
            
            <div className="h-20 bg-white border-b-4 border-blue-100 flex items-center justify-center gap-3 px-8 shadow-sm relative z-40">
              {Array.from({ length: activeStepModel.steps.length }).map((_, i) => (
                <div key={i} className={`h-4 flex-1 rounded-full ${i < currentStepIdx ? 'bg-green-500' : (i === currentStepIdx && currentStepIdx > 0 ? 'bg-yellow-400' : 'bg-gray-200')} transition-colors duration-300 shadow-inner`} />
              ))}
            </div>

            <div className="flex-1 flex flex-col items-center justify-center p-8 bg-blue-50/50 relative overflow-hidden">
              <AnimatePresence mode="wait">
                {currentStepIdx === 0 && (
                  <motion.div key="intro" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} className="flex flex-col items-center justify-center h-full">
                    <h2 className="text-5xl font-bold text-gray-800 mb-8">{activeStepModel.title}</h2>
                    <div className="relative w-64 h-64 bg-white rounded-full shadow-xl border-8 border-blue-100 flex items-center justify-center mb-10">
                      {activeStepModel.resultImg.map((shape, i) => (
                        <div key={i} style={{ position: 'absolute', transform: `translate(${shape.x - 50}px, ${shape.y - 50}px) rotate(${shape.rotate || 0}deg)` }}>
                          <ShapeSVG type={shape.type} color={shape.color} size={shape.size || '60px'} />
                        </div>
                      ))}
                    </div>
                    <Mascot customText={<>Мынаны құрастырайық!</>} />
                    <button onClick={() => { clickSound.play(); setCurrentStepIdx(1); }} className="mt-8 px-12 py-5 bg-green-500 hover:bg-green-600 text-white font-bold text-3xl rounded-3xl shadow-xl transform transition hover:scale-105 cursor-pointer">Бастау 🚀</button>
                  </motion.div>
                )}

                {currentStepIdx > 0 && currentStepIdx <= activeStepModel.steps.length && (
                  <motion.div key={`step-${currentStepIdx}`} initial={{ x: 100, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -100, opacity: 0 }} className="flex flex-col items-center w-full h-full max-w-4xl justify-between pb-4">
                    <h3 className="text-3xl font-bold text-gray-700 bg-white px-8 py-5 rounded-3xl shadow-md border-2 border-gray-100 text-center w-full z-10">{activeStepModel.steps[currentStepIdx-1].text}</h3>
                    
                    <div className="flex-1 flex items-center justify-center w-full my-6">
                      <div className="relative w-[400px] h-[400px] bg-white rounded-[40px] shadow-2xl border-8 border-blue-100 flex items-center justify-center">
                        {activeStepModel.steps[currentStepIdx-1].img.map((shape, i) => (
                          <div key={i} style={{ position: 'absolute', transform: `translate(${shape.x - 50}px, ${shape.y - 50}px) rotate(${shape.rotate || 0}deg)` }}>
                            <ShapeSVG type={shape.type} color={shape.color} size={shape.size || '80px'} />
                          </div>
                        ))}
                      </div>
                    </div>

                    <button 
                      onClick={() => { 
                        clickSound.play();
                        if (currentStepIdx === activeStepModel.steps.length) {
                          playAudio('/jaraysyn.mp3');
                        }
                        setCurrentStepIdx(currentStepIdx + 1);
                      }} 
                      className="px-12 py-5 bg-blue-500 hover:bg-blue-600 text-white font-bold text-3xl rounded-3xl shadow-xl transform transition hover:scale-105 w-full md:w-auto z-10 cursor-pointer"
                    >
                      Дайын! Келесі қадам ✅
                    </button>
                  </motion.div>
                )}

                {currentStepIdx > activeStepModel.steps.length && (
                  <motion.div key="finish" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center justify-center h-full z-50">
                    <Confetti width={window.innerWidth} height={window.innerHeight} recycle={false} numberOfPieces={300} />
                    <div className="relative w-72 h-72 bg-white rounded-full shadow-2xl border-8 border-green-300 flex items-center justify-center mb-10">
                      {activeStepModel.resultImg.map((shape, i) => (
                        <div key={i} style={{ position: 'absolute', transform: `translate(${shape.x - 50}px, ${shape.y - 50}px) rotate(${shape.rotate || 0}deg)` }}>
                          <ShapeSVG type={shape.type} color={shape.color} size={shape.size || '60px'} />
                        </div>
                      ))}
                    </div>
                    <Mascot customText={<>Сенде де осылай шықты ма? Жарайсың!</>} />
                    <button onClick={() => { clickSound.play(); setView('construction_steps_menu'); }} className="mt-10 px-12 py-5 bg-green-500 hover:bg-green-600 text-white font-bold text-2xl rounded-3xl shadow-xl transform transition hover:scale-105 cursor-pointer">Тағы да құрастыру</button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}

      </div>

      {/* Тост "Жақында!" */}
      <AnimatePresence>
        {showSoon && (
          <motion.div 
            initial={{ opacity: 0, y: 50, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: -20, x: '-50%' }}
            style={{ position: 'fixed', bottom: '10%', left: '50%', backgroundColor: 'var(--color-1)', color: 'white', padding: '15px 40px', borderRadius: '30px', fontSize: '2rem', fontWeight: 'bold', boxShadow: '0 10px 20px rgba(0,0,0,0.2)', zIndex: 1000 }}
          >
            Жақында! 🚧
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showParentsAuth && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[1000] font-sans"
          >
            <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full mx-4 relative text-center text-gray-800">
              <button 
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 font-bold text-xl leading-none bg-transparent border-none cursor-pointer"
                onClick={() => setShowParentsAuth(false)}
              >
                &times;
              </button>
              <h2 className="text-2xl font-bold mb-2 text-gray-800">Ересектерге арналған тексеріс</h2>
              <p className="text-gray-600 mb-6 text-base">Бұл бөлімге кіру үшін мысалды шешіңіз:</p>
              
              <div className="text-4xl font-semibold text-gray-700 mb-8 tracking-widest">
                {parentsAuthQuestion.q}
              </div>
              
              <div className="flex justify-center gap-4 mb-4">
                {parentsAuthQuestion.options.map((num, i) => (
                  <button 
                    key={i} 
                    onClick={() => handleParentsAuth(num)}
                    className="w-16 h-16 rounded-lg bg-gray-100 hover:bg-gray-200 border border-gray-300 text-xl font-medium text-gray-700 cursor-pointer transition flex items-center justify-center"
                  >
                    {num}
                  </button>
                ))}
              </div>
              
              {parentsAuthError && (
                <div className="text-red-500 font-medium mt-4">
                  Қайта көріңіз
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default App;
