import { NextResponse } from 'next/server';
import { clearAuthCookies } from '@/lib/auth';

export const POST = () => clearAuthCookies(NextResponse.json({ success: true }));
