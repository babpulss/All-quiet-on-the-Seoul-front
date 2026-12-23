export function node<T extends HTMLElement=HTMLElement>(id:string){return document.getElementById(id) as T}
export const button=(id:string)=>node<HTMLButtonElement>(id)
export const checkbox=(id:string)=>node<HTMLInputElement>(id)
export function sayText(id:string,value:string){
  const elem=node(id)
  if(elem.textContent!==value)elem.textContent=value
}
export function visible(id:string,show:boolean){node(id).hidden=!show}
export function press(id:string,pressed:boolean){
  const el=button(id)
  if(el.getAttribute('aria-pressed')!==String(pressed))el.setAttribute('aria-pressed',String(pressed))
}
export function showPage(page:'front'|'theatre'|'log'){
  for(const p of ['front','theatre','log'])visible(p,p===page)
}
