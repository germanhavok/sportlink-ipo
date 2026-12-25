import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export const GET = async () => {
  return NextResponse.json(
    {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
    },
    { status: 200 },
  );
};
