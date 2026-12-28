const json = (data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
export default {async fetch(request) {
  const url = new URL(request.url);
  if (url.pathname==='/matches') {
    const {matches,partial} = await catalog();
    return json({matches,partial});
  }
  const route = /^\/(match|score)\/([1-9]\d{0,8})$/.exec(url.pathname);
  if (route) {
    const n = url.searchParams.get('innings');
    if (n!==null && !/^([0-9]|1[01])$/.test(n)) return json({invalid:true},400);
    try {
      const match = await resolveFixture(route[2],route[1]==='match'||url.searchParams.get('lookup')==='1');
      if (!match) return json({unavailable:true},404);
      if (route[1]==='match') return json(match);
      if (Date.now()<match.start) return json({id:match.id,upcoming:true});
      return json(await score(match,n===null?null:Number(n)));
    } catch { return json({unavailable:true},503); }
  }
  if (url.pathname==='/' || url.pathname==='/index.html') return new Response(page,{headers:{
    'content-type':'text/html;charset=utf-8','cache-control':'private,no-store',
    'referrer-policy':'no-referrer','x-content-type-options':'nosniff'}});
  return new Response('Not found',{status:404});
}};
