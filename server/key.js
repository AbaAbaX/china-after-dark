// Single-operator mode. Only accept a 32-byte, randomly generated base64url key.
export async function checkKey(request,expected){
  const match=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('Authorization')||'');
  if (!match || !/^[0-9a-f]{64}$/.test(expected)) return false;
  const given=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(match[1])));
  const saved=Uint8Array.from(expected.match(/../g),byte=>parseInt(byte,16));
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(given,saved);
  let mismatch=0;
  for(let i=0;i<saved.length;i++) mismatch|=saved[i]^given[i];
  return mismatch===0;
}
