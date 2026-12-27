export default {async fetch(request){
 const path=new URL(request.url).pathname;
 if(path.startsWith('/score/')){
   const k=path.slice(7);
   if(Object.hasOwn(urls,k)){
    const headers={'cache-control':'no-store'};
    try{return Response.json(await feed(k),{headers})}catch{return Response.json({unavailable:true},{status:503,headers})}
   }
 }
 if(path==='/'||path==='/index.html')return new Response(page,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'private,no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'}});
 return new Response('Not found',{status:404})
}}
