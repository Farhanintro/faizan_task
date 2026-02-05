'use client';
import { useState } from 'react';
import api from '@/lib/api';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function Register() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const router = useRouter();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/register', { email, password });
      alert('Registration successful! Please login.');
      router.push('/login');
    } catch (err) {
      alert('Registration failed. Email might be taken.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 text-black">
      <form onSubmit={handleRegister} className="p-8 bg-white rounded shadow-md w-96">
        <h1 className="text-2xl mb-4 font-bold text-black">Register</h1>
        <input 
          className="w-full border p-2 mb-4 rounded text-black" 
          type="email" placeholder="Email" 
          value={email} onChange={e => setEmail(e.target.value)} 
        />
        <input 
          className="w-full border p-2 mb-4 rounded text-black" 
          type="password" placeholder="Password" 
          value={password} onChange={e => setPassword(e.target.value)} 
        />
        <button className="w-full bg-green-600 text-white p-2 rounded hover:bg-green-700">
          Sign Up
        </button>
        <p className="mt-4 text-sm text-center text-gray-600">
          Already have an account? <Link href="/login" className="text-blue-500 hover:underline">Login</Link>
        </p>
      </form>
    </div>
  );
}