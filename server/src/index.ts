import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();
const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 4000;

// IMPROVEMENT 1: Allow all origins (Fixes Vercel/Render connection issues)
app.use(cors()); 
app.use(express.json());

// --- TYPES ---
// IMPROVEMENT 2: Stronger typing for the JWT payload
interface UserPayload {
  userId: number;
  iat?: number;
  exp?: number;
}

// Extend Express Request to include user
declare global {
  namespace Express {
    interface Request {
      user?: UserPayload;
    }
  }
}

// --- MIDDLEWARE ---
const authenticateToken = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    res.sendStatus(401);
    return;
  }

  jwt.verify(token, process.env.ACCESS_SECRET as string, (err, user) => {
    if (err) {
      res.sendStatus(403);
      return;
    }
    req.user = user as UserPayload;
    next();
  });
};

// --- AUTH ROUTES ---

// IMPROVEMENT 3: Basic Input Validation
app.post('/auth/register', async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { email, password: hashedPassword },
    });
    res.status(201).json({ id: user.id, email: user.email });
  } catch (e) {
    res.status(400).json({ error: 'User already exists' });
  }
});

app.post('/auth/login', async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const accessToken = jwt.sign({ userId: user.id }, process.env.ACCESS_SECRET as string, { expiresIn: '15m' });
    const refreshToken = jwt.sign({ userId: user.id }, process.env.REFRESH_SECRET as string, { expiresIn: '7d' });
    
    res.json({ accessToken, refreshToken });
  } catch (error) {
    res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/auth/refresh', (req: Request, res: Response): void => {
  const { token } = req.body;
  if (!token) {
    res.sendStatus(401);
    return;
  }

  jwt.verify(token, process.env.REFRESH_SECRET as string, (err: any, user: any) => {
    if (err) {
      res.sendStatus(403);
      return;
    }
    // Ensure we only sign the userId, not the entire decoded object
    const accessToken = jwt.sign({ userId: user.userId }, process.env.ACCESS_SECRET as string, { expiresIn: '15m' });
    res.json({ accessToken, refreshToken: token });
  });
});

// IMPROVEMENT 4: Add missing Logout endpoint (as per requirements)
app.post('/auth/logout', (req: Request, res: Response) => {
  res.json({ message: 'Logged out successfully' });
});

// --- TASK ROUTES ---
app.get('/tasks', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 5, status, search } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    
    if (!req.user) {
        res.sendStatus(403); 
        return;
    }

    const where: any = { userId: req.user.userId };

    if (status) where.status = String(status);
    if (search) where.title = { contains: String(search) }; // SQLite/Postgres compatible

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({ 
        skip, 
        take: Number(limit), 
        where,
        orderBy: { id: 'desc' } // IMPROVEMENT 5: Show newest tasks first
      }),
      prisma.task.count({ where })
    ]);

    res.json({ 
      tasks, 
      total, 
      page: Number(page), 
      pages: Math.ceil(total / Number(limit)) 
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch tasks' });
  }
});

app.post('/tasks', authenticateToken, async (req: Request, res: Response) => {
  const { title } = req.body;
  if (!title) {
     res.status(400).json({ error: 'Title is required' });
     return;
  }
  
  try {
    const task = await prisma.task.create({
      data: { 
        title, 
        userId: req.user!.userId 
      },
    });
    res.status(201).json(task);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create task' });
  }
});

app.patch('/tasks/:id/toggle', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  try {
    const task = await prisma.task.findFirst({
      where: { id: Number(id), userId: req.user!.userId }
    });

    if (!task) {
      res.sendStatus(404);
      return;
    }

    const updated = await prisma.task.update({
      where: { id: Number(id) },
      data: { status: task.status === 'PENDING' ? 'COMPLETED' : 'PENDING' }
    });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update task' });
  }
});

app.delete('/tasks/:id', authenticateToken, async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const result = await prisma.task.deleteMany({
      where: { id: Number(id), userId: req.user!.userId }
    });
    
    if (result.count === 0) {
       res.sendStatus(404);
       return;
    }
    
    res.json({ success: true });
  } catch (e) {
    res.sendStatus(500);
  }
});

// IMPROVEMENT 6: Health check route (Useful to see if Render is running)
app.get('/', (req, res) => {
  res.send('Task Management API is running');
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
