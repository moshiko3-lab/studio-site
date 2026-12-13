// The visitor's address is never stored: only SHA-256 of the IP and a secret salt (IP_SALT), enough to count
// requests per visitor. Without the salt an IPv4 hash is reversed in seconds, so there is no fallback.

/** The client's IP: the first value of x-forwarded-for, as Supabase's gateway sets it; '' when absent. */
export function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
}

/** Hex SHA-256 of ip + salt (Web Crypto). Throws when the salt is not set. */
export async function ipHash(ip: string, salt: string | undefined): Promise<string> {
  if (!salt) throw new Error('IP_SALT is not set');
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + salt));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}
