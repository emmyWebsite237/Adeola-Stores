import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { email } = await req.json();

    if (!email || !String(email).includes('@')) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    const brevoApiKey = process.env.BREVO_API_KEY;
    if (!brevoApiKey || brevoApiKey.includes('placeholder')) {
      return NextResponse.json(
        { error: 'Newsletter service is currently unavailable. Please try again later.' },
        { status: 503 }
      );
    }

    const response = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'api-key': brevoApiKey,
      },
      body: JSON.stringify({
        email: String(email).trim().toLowerCase(),
        updateEnabled: true,
        attributes: {
          STORE: 'Ladydee Minimart Stores',
        },
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      if (errorData?.code === 'duplicate_parameter') {
        return NextResponse.json({
          success: true,
          message: 'You are already subscribed to our weekly price updates!',
        });
      }
      return NextResponse.json(
        { error: errorData?.message || 'Could not subscribe right now.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Subscribed to Ladydee weekly grocery price updates!',
    });
  } catch (err: any) {
    console.error('[Brevo Route Exception]:', err);
    return NextResponse.json(
      { error: err.message || 'Internal server error.' },
      { status: 500 }
    );
  }
}
