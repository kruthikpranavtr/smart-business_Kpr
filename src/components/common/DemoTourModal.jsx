// Hackathon Demo Tour Component for SMARTORA
import React, { useState } from 'react';
import { Sparkles, ArrowRight, ArrowLeft, CheckCircle2, X, Play, RefreshCw } from 'lucide-react';
import Button from './Button';
import confetti from 'canvas-confetti';

const TOUR_STEPS = [
  { step: 1, page: 'dashboard', title: '1. Dashboard', talkingPoint: 'Sales, open invoices, stock and rules of this business. Each figure is counted from its records, and the charts show the last six months.', actionText: 'Dashboard' },
  { step: 2, page: 'sales', title: '2. Make a sale', talkingPoint: 'Press "New sale", choose a product and save. The product leaves the stock and the customer’s total grows.', actionText: 'Sales' },
  { step: 3, page: 'automation', title: '3. Rules at work', talkingPoint: 'Sell a product down to its minimum and look here: the low stock rule has made an alert and a restock task.', actionText: 'Automation' },
  { step: 4, page: 'analytics', title: '4. Analytics', talkingPoint: 'Money, tasks, attendance, stock and people, worked out from the same records.', actionText: 'Analytics' },
  { step: 5, page: 'ai-assistant', title: '5. Ask the assistant', talkingPoint: 'Ask "Which products are low on stock?" or "What were our sales this month?". It answers from the records of this business.', actionText: 'Assistant' },
  { step: 6, page: 'reports', title: '6. Reports', talkingPoint: 'Download any list as a CSV file for Excel, or print it.', actionText: 'Reports' }
];

export default function DemoTourModal({ isOpen, onClose, onNavigate, onResetData }) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  if (!isOpen) return null;

  const currentStep = TOUR_STEPS[currentStepIndex];
  const isLastStep = currentStepIndex === TOUR_STEPS.length - 1;

  const handleNext = () => {
    if (isLastStep) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
      onClose();
    } else {
      const nextIndex = currentStepIndex + 1;
      setCurrentStepIndex(nextIndex);
      onNavigate(TOUR_STEPS[nextIndex].page);
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      const prevIndex = currentStepIndex - 1;
      setCurrentStepIndex(prevIndex);
      onNavigate(TOUR_STEPS[prevIndex].page);
    }
  };

  const jumpToStep = (index) => {
    setCurrentStepIndex(index);
    onNavigate(TOUR_STEPS[index].page);
  };

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-4xl">
      <div className="bg-slate-900/95 text-white border border-blue-500/40 rounded-2xl p-4 sm:p-5 shadow-2xl backdrop-blur-xl animate-in slide-in-from-bottom-4 duration-200">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-blue-500/20 text-blue-400 border border-blue-500/30">
              <Sparkles className="w-4 h-4 animate-pulse" />
            </span>
            <div>
              <h4 className="font-bold text-sm tracking-wide text-white flex items-center gap-2">
                HACKATHON DEMO TOUR
                <span className="text-[10px] bg-blue-500/30 text-blue-300 font-mono px-2 py-0.5 rounded-full border border-blue-500/40">
                  Step {currentStep.step} of {TOUR_STEPS.length}
                </span>
              </h4>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onResetData}
              title="Reset sample data"
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Reset Demo Data</span>
            </button>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              aria-label="Close demo tour"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tour Body */}
        <div className="mt-3.5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1">
            <h5 className="font-semibold text-sm text-blue-300">
              {currentStep.title}
            </h5>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              <span className="text-violet-400 font-medium">Presenter Talking Point:</span> {currentStep.talkingPoint}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
            <Button
              variant="outline"
              size="sm"
              disabled={currentStepIndex === 0}
              onClick={handlePrev}
              className="text-white border-slate-700 hover:bg-slate-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </Button>

            <Button
              variant="gradient"
              size="sm"
              onClick={handleNext}
              className="font-semibold"
            >
              <span>{isLastStep ? 'Finish Demo 🎉' : 'Next Step'}</span>
              {!isLastStep && <ArrowRight className="w-3.5 h-3.5 ml-1" />}
            </Button>
          </div>
        </div>

        {/* Step Progress Dots */}
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 overflow-x-auto">
          {TOUR_STEPS.map((step, idx) => (
            <button
              key={step.step}
              onClick={() => jumpToStep(idx)}
              className={`flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md transition-all whitespace-nowrap ${
                idx === currentStepIndex
                  ? 'bg-blue-600 text-white shadow-sm'
                  : idx < currentStepIndex
                  ? 'text-blue-400 hover:text-blue-300'
                  : 'text-slate-500 hover:text-slate-400'
              }`}
            >
              {idx < currentStepIndex ? (
                <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
              ) : (
                <span className="w-3.5 h-3.5 rounded-full border border-current text-[10px] flex items-center justify-center">
                  {step.step}
                </span>
              )}
              <span>{step.title.split('.')[1]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
