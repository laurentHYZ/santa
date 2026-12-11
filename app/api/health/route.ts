import { NextResponse } from 'next/server';
import { pool, ensureSchema } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureSchema();
    await pool.query('SELECT 1');
    return NextResponse.json({ ok: true, db: 'up' });
  } catch (err) {
    return NextResponse.json({ ok: false, db: 'down' }, { status: 503 });
  }
}
