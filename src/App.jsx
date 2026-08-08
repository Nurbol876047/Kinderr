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
    { id: 1, icon: '📚', title: 'Сабақтар', colorClass: 'card-1', action: 'lessons_menu' },
    { id: 2, icon: '🎮', title: 'Ойындар', colorClass: 'card-2', action: 'games_menu' },
    { id: 3, icon: '🚦', title: 'Жол ережесі', colorClass: 'card-3', action: 'rules_start' },
    { id: 4, icon: '🦺', title: 'Қауіпсіздік', colorClass: 'card-4', action: 'safety_start' },
    { id: 5, icon: '🍎', title: 'Әдеттер', colorClass: 'card-5', action: 'habits_menu' },
    { id: 6, icon: '🎨', title: 'Шығармашылық', colorClass: 'card-6', action: 'art_menu' },
    { id: 7, icon: '🧩', title: 'Логика', colorClass: 'card-7', action: 'logic_menu' },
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
      <a href="#" className="parents-corner" onClick={(e) => { e.preventDefault(); clickSound.play(); setModalOpen(true); setAnswerStatus(null); }}><span className="parents-icon">ℹ️</span> Ата-аналарға кеңес</a>

      <div className="main-container">
        
        {/* ...MAIN MENUS... */}
        {view === 'main' && (
          <AnimatePresence>
            <motion.div initial={{ opacity: 0, x: -50 }} animate={{ opacity: 1, x: 0 }} style={{ display: 'flex', width: '100%', flexDirection: window.innerWidth <= 1024 ? 'column' : 'row', gap: '40px', alignItems: 'center' }}>
              <Mascot customText={<>Сәлем, балақай! 👋 <br /> Бүгін не ойнаймыз?</>} />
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
                    else playAudio('/happy.mp3'); 
                  }} whileHover={{ scale: 1.05, rotate: card.id % 2 === 0 ? -3 : 3 }} whileTap={{ scale: 0.95 }}>
                    <div className="card-icon">{card.icon}</div><div className="card-title">{card.title}</div>
                  </motion.a>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* ...LESSONS MENU... */}
        {view === 'lessons_menu' && (
          <AnimatePresence>
            <motion.div initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} style={{ display: 'flex', width: '100%', flexDirection: window.innerWidth <= 1024 ? 'column' : 'row', gap: '40px', alignItems: 'center' }}>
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
            <motion.div initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} style={{ display: 'flex', width: '100%', flexDirection: window.innerWidth <= 1024 ? 'column' : 'row', gap: '40px', alignItems: 'center' }}>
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
            <motion.div key="habits_menu" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }} style={{ display: 'flex', width: '100%', flexDirection: window.innerWidth <= 1024 ? 'column' : 'row', gap: '40px', alignItems: 'center', justifyContent: 'center' }}>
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
            <motion.div key="logic_menu" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }} style={{ display: 'flex', width: '100%', flexDirection: window.innerWidth <= 1024 ? 'column' : 'row', gap: '40px', alignItems: 'center' }}>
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
            <motion.div key="art_menu" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }} style={{ display: 'flex', width: '100%', flexDirection: window.innerWidth <= 1024 ? 'column' : 'row', gap: '40px', alignItems: 'center', justifyContent: 'center' }}>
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
              <div style={{ display: 'grid', gridTemplateColumns: window.innerWidth < 600 ? 'repeat(3, 1fr)' : 'repeat(4, 1fr)', gap: '15px', maxWidth: '500px', width: '100%' }}>
                {memoryCards.map((card, idx) => (
                  <motion.div key={idx} onClick={() => handleMemoryCardClick(idx)} style={{ aspectRatio: '1/1', perspective: '1000px', cursor: 'pointer' }} whileHover={!card.isFlipped && !card.isMatched ? { scale: 1.05 } : {}} whileTap={!card.isFlipped && !card.isMatched ? { scale: 0.95 } : {}}>
                    <motion.div style={{ width: '100%', height: '100%', position: 'relative', transformStyle: 'preserve-3d' }} animate={{ rotateY: card.isFlipped || card.isMatched ? 180 : 0 }} transition={{ duration: 0.4, type: 'spring', stiffness: 200, damping: 20 }}>
                      <div style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', backgroundColor: 'var(--color-2)', borderRadius: '15px', border: '4px solid white', boxShadow: '0 5px 15px rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', color: 'white', fontWeight: 'bold' }}>?</div>
                      <div style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', backgroundColor: card.isMatched ? '#d4edda' : 'white', borderRadius: '15px', border: card.isMatched ? '4px solid #28a745' : '4px solid var(--color-2)', transform: 'rotateY(180deg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: window.innerWidth < 600 ? '3rem' : '4rem', boxShadow: '0 5px 15px rgba(0,0,0,0.1)' }}>{card.icon}</div>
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
                <div style={{ display: 'flex', flexDirection: window.innerWidth < 800 ? 'column' : 'row', gap: '40px', alignItems: 'center' }}>
                  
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
              
              <div style={{ display: 'flex', flexDirection: window.innerWidth < 800 ? 'column' : 'row', gap: '40px', alignItems: 'center' }}>
                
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

      <div className={`modal-overlay ${modalOpen ? 'active' : ''}`} id="parentModal">
        <div className="modal-content">
          <h2>Ересектерге арналған тексеріс</h2>
          <p>Бұл бөлімге кіру үшін мысалды шешіңіз:</p>
          <div className="math-problem">7 + 8 = ?</div>
          <div className="math-options">
            {[12, 15, 18].map(num => (
              <motion.button key={num} className="math-btn" onClick={() => handleMathAnswer(num)} animate={answerStatus === 'wrong' && num !== 15 ? { x: [-5, 5, -5, 5, 0] } : {}} style={{ backgroundColor: answerStatus === 'correct' && num === 15 ? '#2ecc71' : answerStatus === 'wrong' && num !== 15 ? '#e74c3c' : '' }}>{num}</motion.button>
            ))}
          </div>
          <button className="close-modal" onClick={() => { clickSound.play(); setModalOpen(false); }}>Болдырмау</button>
        </div>
      </div>
    </>
  );
}

export default App;
