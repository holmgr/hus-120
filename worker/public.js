// Rendered, public reference rooms only. Every path is known at build time.
// This handler has no access to the private library or to a filesystem.
export function publicPage(request,html,comparison,photos){
  const {pathname}=new URL(request.url);
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
  const head=request.method==='HEAD';
  if(Object.hasOwn(photos,pathname)){
    const bytes=head?null:Uint8Array.from(atob(photos[pathname]),c=>c.charCodeAt(0));
    return new Response(bytes,{headers:{
      'content-type':'image/webp','cache-control':'private, max-age=604800, immutable',
      'x-content-type-options':'nosniff'
    }});
  }
  const compare=pathname==='/sofas'||pathname==='/sofas/'||pathname==='/sofas.html';
  if(!compare&&!['/','/index.html'].includes(pathname))return new Response('Not found',{status:404});
  return new Response(head?null:compare?comparison:html,{headers:{
    'content-type':'text/html; charset=utf-8','cache-control':'no-store',
    'referrer-policy':'no-referrer','x-content-type-options':'nosniff',
    'content-security-policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; connect-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'"
  }});
}
