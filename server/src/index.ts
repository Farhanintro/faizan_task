// server/src/index.ts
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

app.use(cors({ origin: 'http://localhost:3000', credentials: true }));
app.use(express.json());

// --- MIDDLEWARE ---
interface AuthRequest extends Request { user?: { userId: number } }

const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction): any => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.sendStatus(401);

  jwt.verify(token, process.env.ACCESS_SECRET as string, (err: any, user: any) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// --- AUTH ROUTES ---
app.post('/auth/register', async (req: Request, res: Response): Promise<any> => {
  const { email, password } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ data: { email, password: hashedPassword } });
    res.status(201).json({ id: user.id, email: user.email });
  } catch (e) { res.status(400).json({ error: 'User exists' }); }
});

app.post('/auth/login', async (req: Request, res: Response): Promise<any> => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ error: 'Invalid credentials' });

  const accessToken = jwt.sign({ userId: user.id }, process.env.ACCESS_SECRET as string, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ userId: user.id }, process.env.REFRESH_SECRET as string, { expiresIn: '7d' });
  res.json({ accessToken, refreshToken });
});

app.post('/auth/refresh', (req: Request, res: Response): any => {
  const { token } = req.body;
  if (!token) return res.sendStatus(401);
  jwt.verify(token, process.env.REFRESH_SECRET as string, (err: any, user: any) => {
    if (err) return res.sendStatus(403);
    const accessToken = jwt.sign({ userId: user.userId }, process.env.ACCESS_SECRET as string, { expiresIn: '15m' });
    res.json({ accessToken, refreshToken: token });
  });
});

// --- TASK ROUTES ---
app.get('/tasks', authenticateToken, async (req: AuthRequest, res: Response) => {
  const { page = 1, limit = 5, status, search } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { userId: req.user!.userId };

  if (status) where.status = status;
  if (search) where.title = { contains: String(search) };

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({ skip, take: Number(limit), where }),
    prisma.task.count({ where })
  ]);
  res.json({ tasks, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
});

app.post('/tasks', authenticateToken, async (req: AuthRequest, res: Response) => {
  const { title } = req.body;
  const task = await prisma.task.create({ data: { title, userId: req.user!.userId } });
  res.status(201).json(task);
});

app.patch('/tasks/:id/toggle', authenticateToken, async (req: AuthRequest, res: Response): Promise<any> => {
  const { id } = req.params;
  const task = await prisma.task.findFirst({ where: { id: Number(id), userId: req.user!.userId }});
  if(!task) return res.sendStatus(404);
  const updated = await prisma.task.update({ where: { id: Number(id) }, data: { status: task.status === 'PENDING' ? 'COMPLETED' : 'PENDING' } });
  res.json(updated);
});

app.delete('/tasks/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  try {
    await prisma.task.deleteMany({ where: { id: Number(id), userId: req.user!.userId } });
    res.json({ success: true });
  } catch(e) { res.sendStatus(404); }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));