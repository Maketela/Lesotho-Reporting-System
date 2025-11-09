import express from 'express';
import admin from 'firebase-admin';
import { db } from '../index.js';
import { verifyFirebaseToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * Register or update profile after Firebase Auth signup
 */
router.post('/register-profile', verifyFirebaseToken, async (req, res) => {
  try {
    const { role, profile } = req.body;
    if (!role) {
      return res.status(400).json({ error: 'Role is required' });
    }

    const userRef = db.collection('users').doc(req.user.uid);
    const existingDoc = await userRef.get();

    // Base user data
    let userData = existingDoc.exists
      ? existingDoc.data()
      : {
          uid: req.user.uid,
          email: req.user.email,
          createdAt: new Date(),
        };

    // Only set role once
    if (!userData.role) {
      userData.role = role;
      // Assign role as Firebase custom claim
      await admin.auth().setCustomUserClaims(req.user.uid, { role });
    }

    // Merge profile fields into user (only keep non-results in "users")
    if (profile) {
      const { results, resultsPoints, ...rest } = profile;
      userData = {
        ...userData,
        ...rest,
        updatedAt: new Date(),
      };

      // If results provided, store in separate "results" collection
      if (results) {
        const resultsRef = db.collection('results').doc(req.user.uid);
        await resultsRef.set(
          {
            uid: req.user.uid,
            results,
            resultsPoints: resultsPoints ?? 0,
            updatedAt: new Date(),
          },
          { merge: true }
        );
      }
    }

    // Save/merge into Firestore (users collection)
    await userRef.set(userData, { merge: true });

    console.log('✅ User profile registered/updated:', userData);
    res.json({ ok: true, user: userData });
  } catch (e) {
    console.error('❌ Error in register-profile:', e);
    res.status(500).json({ error: 'Failed to register/update profile' });
  }
});

/**
 * Get logged-in user profile + results
 */
router.get('/me', verifyFirebaseToken, async (req, res) => {
  try {
    const userDoc = await db.collection('users').doc(req.user.uid).get();
    if (!userDoc.exists) {
      return res.status(404).json({ error: 'User profile not found' });
    }

    const userData = userDoc.data();

    // Load results separately
    const resultsDoc = await db.collection('results').doc(req.user.uid).get();
    const resultsData = resultsDoc.exists ? resultsDoc.data() : { results: [], resultsPoints: 0 };

    const merged = {
      uid: req.user.uid,
      email: req.user.email,
      role: userData.role || null,
      name: userData.name || null,
      ...userData,
      results: resultsData.results || [],
      resultsPoints: resultsData.resultsPoints || 0,
    };

    console.log('🔎 Returning user from /me:', merged);

    res.json({ user: merged });
  } catch (e) {
    console.error('❌ Error in /me:', e);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

export default router;
