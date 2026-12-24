// Retry a dropped request once. A closed scene must not reload its old panorama.
export async function readMedia<T>(url:string,read:(src:string)=>Promise<T>,signal?:AbortSignal){
  signal?.throwIfAborted()
  try{return await read(url)}
  catch(error){
    signal?.throwIfAborted()
    if(url.startsWith('data:'))throw error
    await new Promise<void>(resolve=>{
      const timer=setTimeout(done,150)
      function done(){
        clearTimeout(timer)
        signal?.removeEventListener('abort',done)
        resolve()
      }
      signal?.addEventListener('abort',done)
    })
    signal?.throwIfAborted()
    return read(url)
  }
}
export function readPicture(url:string,picture=new Image(),signal?:AbortSignal){
  return readMedia(url,async src=>{
    const cancel=()=>picture.removeAttribute('src')
    signal?.addEventListener('abort',cancel)
    try{
      picture.src=src
      await picture.decode()
      signal?.throwIfAborted()
      return picture
    }finally{
      signal?.removeEventListener('abort',cancel)
    }
  },signal)
}
