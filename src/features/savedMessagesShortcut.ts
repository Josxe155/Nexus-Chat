/** A portable bookmark to the current signed-in account's own saved messages.
 * The link contains no account ID, private chat ID, or contact details. */
export function savedMessagesShortcut(origin:string){const url=new URL('/',origin);url.searchParams.set('open','saved');return url.toString();}
export function consumeSavedMessagesShortcut(href:string):string|null{const url=new URL(href);if(url.searchParams.get('open')!=='saved')return null;url.searchParams.delete('open');return url.pathname+url.search+url.hash;}
