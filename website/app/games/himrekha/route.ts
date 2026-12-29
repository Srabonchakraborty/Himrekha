import { redirect } from 'next/navigation';

// Short address to share: /games/himrekha
export function GET() {
  redirect('/games/himrekha/index.html');
}
