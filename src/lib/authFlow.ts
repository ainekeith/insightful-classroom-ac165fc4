export function safeReturnPath(value: string | null | undefined): string {
  if(!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\') || [...value].some(character=>character.charCodeAt(0)<32)) return '/';
  try { const parsed=new URL(value,'https://scased.invalid');return parsed.origin==='https://scased.invalid'?parsed.pathname+parsed.search+parsed.hash:'/'; } catch {return '/';}
}
export function passwordProblem(password:string):string|null {
  return password.length<12?'Use at least 12 characters, preferably a memorable passphrase.':password.length>128?'Use at most 128 characters.':null;
}
export function authCallbackUrl(origin:string,returnTo:string){return `${origin}/auth/callback?next=${encodeURIComponent(safeReturnPath(returnTo))}`;}
