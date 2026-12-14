// Avoid an intermediate array of boxed numbers for the inline model/audio.
export function unpack(tag){
 const text=tag.textContent
 tag.textContent='';tag.remove()
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text).buffer
 const raw=atob(text),bytes=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 return bytes.buffer
}
