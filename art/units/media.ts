// A dropped request on a static host can recover. Retrying an embedded
// data URL would decode the same bytes twice and stall the offline build.
export async function readMedia<T>(url:string,read:(src:string)=>Promise<T>){
  try{return await read(url)}
  catch(error){
    if(url.startsWith('data:'))throw error
    await new Promise<void>(resolve=>setTimeout(resolve,150))
    return read(url)
  }
}
export function readPicture(url:string,picture=new Image()){
  return readMedia(url,async src=>{
    picture.src=src
    await picture.decode()
    return picture
  })
}
