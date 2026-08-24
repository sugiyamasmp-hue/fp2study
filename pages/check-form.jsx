import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, updateDoc, doc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBDi1ueP7mXRMmy7pS8bHWkQRbwCkbcagw",
  authDomain: "aid-learning.firebaseapp.com",
  projectId: "aid-learning",
  storageBucket: "aid-learning.firebasestorage.app",
  messagingSenderId: "164950010760",
  appId: "1:164950010760:web:bae9feb51fbfe7bd67683d"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export default function CheckForm() {
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [checkFlag, setCheckFlag] = useState(false);
  const [修正案, set修正案] = useState('');

  useEffect(() => {
    loadQuestions();
  }, []);

  const loadQuestions = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'questions_check'));
      const data = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setQuestions(data);
      setLoading(false);
    } catch (error) {
      console.error('Error loading questions:', error);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (questions.length > 0) {
      const current = questions[currentIndex];
      setCheckFlag(current.checkFlag || false);
      set修正案(current.修正案 || '');
    }
  }, [currentIndex, questions]);

  const handleSave = async () => {
    if (questions.length === 0) return;
    
    const current = questions
