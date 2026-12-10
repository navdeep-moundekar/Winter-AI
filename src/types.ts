export type Thread = { id:string; title:string; draft:string }
export type Entry = { id:number; role:'user'|'assistant'; content:string; status:string; detail:string }
export type Chat = Thread & { messages: Entry[] }
export type Summary = Pick<Thread, 'id' | 'title'>
export type Info = {
  mock: boolean
  model: string
  active: string | null
  retryUntil: number
  configPath: string
}
declare global {
  interface Window {
    winter: {
      search(q: string): Promise<Summary[]>
      list(): Promise<Summary[]>
      get(id: string): Promise<Chat>
      newChat(): Promise<string>
      info(): Promise<Info>
      draft(id: string, text: string): Promise<void>
      rename(id: string, title: string): Promise<void>
      remove(id: string): Promise<void>
      send(id: string, text: string | null): Promise<void>
      stop(id: string): Promise<void>
      copy(text: string): Promise<void>
      link(url: string): Promise<void>
      exportChat(id: string): Promise<boolean>
      onUpdate(fn: (id: string) => void): () => void
    }
  }
}
