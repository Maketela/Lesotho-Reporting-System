
import express from 'express';
import { db } from '../index.js';
import { verifyFirebaseToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/stats', verifyFirebaseToken, requireRole('admin'), async (_req,res)=>{
  const [u,i,c,a,j] = await Promise.all([
    db.collection('users').get(),
    db.collection('institutions').get(),
    db.collection('courses').get(),
    db.collection('applications').get(),
    db.collection('jobs').get(),
  ]);
  res.json({
    users: u.size,
    institutions: i.size,
    courses: c.size,
    applications: a.size,
    jobs: j.size
  });
});

export default router;
