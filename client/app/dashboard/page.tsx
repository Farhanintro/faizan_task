'use client';
import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';

interface Task { id: number; title: string; status: string; }

export default function Dashboard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const router = useRouter();

  // Fetch tasks from Backend
  const loadTasks = async () => {
    try {
      const { data } = await api.get(`/tasks`, {
        params: { search, status: statusFilter, page, limit: 5 }
      });
      setTasks(data.tasks);
      setTotalPages(data.pages);
    } catch (err) {
      // Error handled by api.ts interceptor
    }
  };

  useEffect(() => { loadTasks(); }, [search, statusFilter, page]);

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle) return;
    await api.post('/tasks', { title: newTaskTitle });
    setNewTaskTitle('');
    toast.success('Task Created');
    loadTasks();
  };

  const toggleTask = async (id: number) => {
    await api.patch(`/tasks/${id}/toggle`);
    toast.success('Status Updated');
    loadTasks();
  };

  const deleteTask = async (id: number) => {
    if(!confirm('Are you sure you want to delete this?')) return;
    await api.delete(`/tasks/${id}`);
    toast.success('Task Deleted');
    loadTasks();
  };

  const logout = () => {
    localStorage.clear();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8 text-black">
      <Toaster />
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">My Tasks</h1>
          <button onClick={logout} className="text-red-500 hover:underline">Logout</button>
        </div>

        {/* Controls */}
        <div className="flex gap-4 mb-6 bg-white p-4 rounded shadow-sm">
          <input 
            placeholder="Search tasks..." 
            className="flex-1 border p-2 rounded text-black"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select 
            className="border p-2 rounded text-black" 
            value={statusFilter} 
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>

        {/* Add Task Form */}
        <form onSubmit={addTask} className="flex gap-4 mb-8">
          <input 
            className="flex-1 border p-3 rounded shadow-sm text-black"
            placeholder="What needs to be done?"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
          />
          <button className="bg-blue-600 text-white px-6 py-3 rounded shadow hover:bg-blue-700">Add</button>
        </form>

        {/* Task List */}
        <div className="space-y-3">
          {tasks.map((task) => (
            <div key={task.id} className="flex items-center justify-between bg-white p-4 rounded shadow hover:shadow-md transition">
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => toggleTask(task.id)}
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors
                    ${task.status === 'COMPLETED' ? 'bg-green-500 border-green-500' : 'border-gray-300'}`}
                >
                  {task.status === 'COMPLETED' && <span className="text-white text-xs">✓</span>}
                </button>
                <span className={task.status === 'COMPLETED' ? 'line-through text-gray-400' : 'text-gray-800'}>
                  {task.title}
                </span>
              </div>
              <button onClick={() => deleteTask(task.id)} className="text-gray-400 hover:text-red-500">
                Delete
              </button>
            </div>
          ))}
        </div>

        {/* Pagination */}
        <div className="flex justify-center gap-4 mt-8">
          <button 
            disabled={page <= 1} 
            onClick={() => setPage(p => p - 1)}
            className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50 text-black hover:bg-gray-300"
          >
            Previous
          </button>
          <span className="self-center text-gray-600">Page {page} of {totalPages || 1}</span>
          <button 
            disabled={page >= totalPages} 
            onClick={() => setPage(p => p + 1)}
            className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50 text-black hover:bg-gray-300"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}