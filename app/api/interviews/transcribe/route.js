/**
 * POST /api/interviews/transcribe
 *
 * Accepts a multipart/form-data request with an audio blob,
 * sends it to Groq Whisper (whisper-large-v3), and returns the transcript.
 *
 * Used by the interview page voice-answer mode — the transcript
 * populates the answer textarea so the user can review before submitting.
 *
 * Rate limit: 20 transcriptions/hour (same Groq key, just a different endpoint).
 * Max audio size: 25MB (Groq's hard limit for Whisper).
 */

import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit } from '@/lib/api';
import { logError, logInfo } from '@/lib/logger';

const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB — Groq Whisper hard limit
const SUPPORTED_TYPES = ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/flac'];

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;
  // Rate limit: 20 transcriptions per hour per user
  const rateLimitResponse = await applyRouteRateLimit(request, 'interviews:transcribe', {
    subject: auth.userId,
    limit:     Number(process.env.WHISPER_RATE_LIMIT_PER_HOUR || 20),
    windowMs:  60 * 60 * 1000,
    message:   'Voice transcription limit reached for this hour. Please type your answer.',
  });
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const formData = await request.formData();
    const audio    = formData.get('audio');

    if (!audio || typeof audio === 'string') {
      return NextResponse.json({ success: false, message: 'Audio file is required' }, { status: 400 });
    }

    // Validate type
    const mimeType = audio.type || 'audio/webm';
    if (!SUPPORTED_TYPES.some(t => mimeType.startsWith(t.split('/')[0]))) {
      return NextResponse.json({ success: false, message: 'Unsupported audio format' }, { status: 400 });
    }

    // Validate size
    if (audio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({
        success: false,
        message: `Audio is too large (max 25 MB). Got ${(audio.size / 1024 / 1024).toFixed(1)} MB`,
      }, { status: 400 });
    }

    // Reject silence (< 1KB = basically empty recording)
    if (audio.size < 1024) {
      return NextResponse.json({ success: false, message: 'Recording too short. Please try again.' }, { status: 400 });
    }

    const GROQ_API_KEY = process.env.GROQ_API_KEY;
    if (!GROQ_API_KEY) {
      return NextResponse.json({ success: false, message: 'Transcription service not configured' }, { status: 503 });
    }

    // Build multipart form for Groq Whisper API
    const cleanSubType = (mimeType.split(';')[0] || '').split('/')[1] || 'webm';
    const groqForm = new FormData();
    groqForm.append('file',             audio,       `recording.${cleanSubType}`);
    groqForm.append('model',            'whisper-large-v3');
    groqForm.append('response_format',  'json');
    groqForm.append('language',         'en');
    // Prompt helps Whisper understand technical interview context
    groqForm.append('prompt',
      'This is a technical interview answer. The speaker may use programming terms, ' +
      'acronyms like API, REST, SQL, NoSQL, React, Node.js, MongoDB, Docker, Kubernetes, ' +
      'AWS, CI/CD, JWT, HTTP, JSON, and similar technical vocabulary.'
    );

    const groqResponse = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method:  'POST',
      headers: { Authorization: `Bearer ${GROQ_API_KEY}` },
      body:    groqForm,
    });

    if (!groqResponse.ok) {
      const errBody = await groqResponse.json().catch(() => ({}));
      logError('transcribe.groq_failed', {
        status:  groqResponse.status,
        message: errBody?.error?.message || 'Groq API error',
        userId:  auth.userId,
      });
      return NextResponse.json({
        success: false,
        message: 'Transcription failed. Please type your answer instead.',
      }, { status: 503 });
    }

    const result = await groqResponse.json();
    const text   = (result.text || '').trim();

    if (!text) {
      return NextResponse.json({
        success: false,
        message: 'No speech detected. Please speak clearly and try again.',
      }, { status: 422 });
    }

    logInfo('transcribe.success', { userId: auth.userId, charCount: text.length });

    return NextResponse.json({
      success: true,
      text,
      duration: result.duration || null,
    });

  } catch (err) {
    logError('transcribe.error', { message: err.message, userId: auth.userId });
    return NextResponse.json({
      success: false,
      message: 'Transcription service unavailable. Please type your answer.',
    }, { status: 500 });
  }
}
