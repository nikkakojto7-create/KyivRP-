import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, X, Check, FileImage, MessageSquare, Loader2, ArrowLeft, AlertCircle, RefreshCw, ServerOff, WifiOff } from 'lucide-react';
import { PaymentMethodType, DonationStatus } from '../types';

interface PaymentConfirmationProps {
  method: PaymentMethodType;
  amount: number;
  steamId: string;
  onBack: () => void;
}

// Use relative path so it works in both Dev (via Vite proxy) and Prod (served by Express)
const API_URL = '/api';

export const PaymentConfirmation: React.FC<PaymentConfirmationProps> = ({
  method,
  amount,
  steamId,
  onBack
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Status Logic
  const [transactionId, setTransactionId] = useState<number | null>(null);
  const [status, setStatus] = useState<DonationStatus | null>(null);
  const [rejectReason, setRejectReason] = useState<string | null>(null);
  
  // Demo Mode State
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currency = method === 'monobank' ? 'UAH' : 'USDT';
  const receivedAmount = Math.floor(amount * 2);

  // Polling Effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;

    if (transactionId && status === 'PENDING') {
      interval = setInterval(async () => {
        if (isDemoMode) {
          // Simulation logic for Demo Mode
          // Randomly approve after ~10 seconds
          if (Math.random() > 0.85) {
             setStatus('APPROVED');
          }
          return;
        }

        try {
          const response = await fetch(`${API_URL}/donate/status/${transactionId}`);
          const data = await response.json();
          
          if (data.success) {
            if (data.status !== 'PENDING') {
              setStatus(data.status);
              if (data.reason) setRejectReason(data.reason);
            }
          }
        } catch (error) {
          console.error("Polling error:", error);
        }
      }, 3000); // Poll every 3 seconds
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [transactionId, status, isDemoMode]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (selectedFile: File) => {
    if (selectedFile.type.startsWith('image/')) {
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(selectedFile);
    } else {
      alert('Пожалуйста, загрузите изображение (JPG или PNG)');
    }
  };

  const removeFile = () => {
    setFile(null);
    setPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async () => {
    if (!file) return;

    setIsSubmitting(true);
    setConnectionError(null);

    const formData = new FormData();
    formData.append('steamId', steamId);
    formData.append('method', method === 'monobank' ? 'Monobank' : 'USDT');
    formData.append('amount', amount.toString());
    formData.append('currency', currency);
    formData.append('comment', comment);
    formData.append('screenshot', file);

    try {
      // Trying to connect to the real backend
      const response = await fetch(`${API_URL}/donate`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
         throw new Error(`Ошибка сервера: ${response.status}`);
      }

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.message || 'Ошибка сервера');
      }

      // Success - Real Mode
      setTransactionId(data.donationId);
      setIsDemoMode(false);
      setStatus('PENDING'); 

    } catch (error: any) {
      console.warn('Backend unavailable:', error);
      
      // Fallback to Demo Mode but showing specific error
      setIsDemoMode(true);
      setConnectionError(error.message === 'Failed to fetch' ? 'Сервер недоступен' : error.message);
      
      // Simulate ID
      setTransactionId(Math.floor(Math.random() * 10000) + 1000);
      setStatus('PENDING');
      
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- RENDER STATES ---

  // 1. APPROVED STATE
  if (status === 'APPROVED') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-2xl mx-auto px-4 pt-32 pb-16 min-h-[60vh] flex items-center justify-center"
      >
        <div className="bg-[#111] border border-green-500/30 rounded-2xl p-8 text-center max-w-md w-full relative overflow-hidden shadow-[0_0_50px_rgba(34,197,94,0.1)]">
           <div className="absolute inset-0 bg-green-500/5 pointer-events-none" />
           <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6 text-green-400 border border-green-500/30">
              <Check size={40} />
           </div>
           <h2 className="text-2xl font-bold text-white mb-2">Оплата принята!</h2>
           <p className="text-gray-400 mb-6">
             Ваш донат успешно обработан.
           </p>
           {isDemoMode && (
             <div className="mb-6 px-4 py-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg text-yellow-200 text-xs text-left flex items-start gap-2">
                <WifiOff size={16} className="mt-0.5 shrink-0 text-yellow-500" />
                <div>
                  <span className="font-bold block text-yellow-500 mb-1">Демо-режим (Тест)</span>
                  Сервер не был доступен, поэтому реальная запись в базу данных не произошла. Это симуляция успеха.
                </div>
             </div>
           )}
           <div className="bg-black/30 rounded-lg p-4 text-sm text-gray-500 mb-6 border border-white/5">
              На аккаунт <span className="text-white font-mono">{steamId}</span> зачислено:<br/>
              <span className="text-gmod-cyan font-bold text-2xl mt-2 block">{receivedAmount} IGC</span>
           </div>
           <button 
             onClick={() => window.location.reload()}
             className="w-full bg-white text-black hover:bg-gray-200 font-bold py-3 rounded-xl transition-colors"
           >
             Вернуться на главную
           </button>
        </div>
      </motion.div>
    );
  }

  // 2. REJECTED STATE
  if (status === 'REJECTED') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-2xl mx-auto px-4 pt-32 pb-16 min-h-[60vh] flex items-center justify-center"
      >
        <div className="bg-[#111] border border-red-500/30 rounded-2xl p-8 text-center max-w-md w-full relative overflow-hidden shadow-[0_0_50px_rgba(239,68,68,0.1)]">
           <div className="absolute inset-0 bg-red-500/5 pointer-events-none" />
           <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6 text-red-400 border border-red-500/30">
              <X size={40} />
           </div>
           <h2 className="text-2xl font-bold text-white mb-2">Отклонено</h2>
           <p className="text-gray-400 mb-6">
             Администратор отклонил вашу заявку.
           </p>
           {rejectReason && (
             <div className="bg-red-900/20 border border-red-500/20 p-4 rounded-lg text-red-200 mb-6 text-sm">
               Причина: {rejectReason}
             </div>
           )}
           <button 
             onClick={() => { setStatus(null); setTransactionId(null); setIsDemoMode(false); setConnectionError(null); }}
             className="w-full bg-white/5 hover:bg-white/10 text-white font-medium py-3 rounded-xl transition-colors"
           >
             Попробовать снова
           </button>
        </div>
      </motion.div>
    );
  }

  // 3. PENDING STATE (POLLING)
  if (status === 'PENDING') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
