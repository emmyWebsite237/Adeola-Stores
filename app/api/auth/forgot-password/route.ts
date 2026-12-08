import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db/supabase';

export async function POST(req: Request) {
  try {
    const { email } = await req.json();

    if (!email || !String(email).includes('@')) {
      return NextResponse.json(
        { error: 'Please provide a valid email address.' },
        { status: 400 }
      );
    }

    if (!supabase) {
      return NextResponse.json(
        { error: 'Authentication service is not configured.' },
        { status: 503 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    // Always use canonical configured site URL instead of untrusted Origin header
    const canonicalOrigin = (
      process.env.NEXT_PUBLIC_SITE_URL || 'https://ladydeeminimartstores.vercel.app'
    ).replace(/\/$/, '');
    const resetUrl = `${canonicalOrigin}/forgot-password/reset`;

    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: resetUrl,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message || 'Could not send password reset email.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'If an account matches this email, a password reset link has been sent.',
    });
  } catch (error: any) {
    console.error('[Forgot Password Error]:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process password reset request.' },
      { status: 500 }
    );
  }
}
