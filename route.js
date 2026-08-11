const GEO='https://geocode.search.hereapi.com/v1/geocode';
const ROUTE='https://router.hereapi.com/v8/routes';

async function geocode(q,key){
  const u=new URL(GEO);
  u.searchParams.set('q',q);
  u.searchParams.set('limit','1');
  u.searchParams.set('lang','fr-FR');
  u.searchParams.set('apiKey',key);
  const r=await fetch(u);
  if(!r.ok)throw new Error(`Geocoding HERE: ${r.status}`);
  const d=await r.json();
  if(!d.items?.length)throw new Error(`Adresse introuvable: ${q}`);
  return d.items[0].position;
}

function summary(route){
  let duration_s=0,length_m=0,toll_eur=0;
  for(const s of route.sections||[]){
    duration_s+=Number(s.summary?.duration||0);
    length_m+=Number(s.summary?.length||0);
    for(const toll of s.tolls||[]){
      const vals=[];
      for(const fare of toll.fares||[]){
        const p=fare.price||{};
        if((p.currency||'').toUpperCase()==='EUR' && Number.isFinite(p.value)) vals.push(Number(p.value));
        const cp=fare.convertedPrice||{};
        if((cp.currency||'').toUpperCase()==='EUR' && Number.isFinite(cp.value)) vals.push(Number(cp.value));
      }
      if(vals.length)toll_eur+=Math.min(...vals);
    }
  }
  return {duration_s,length_m,toll_eur:Math.round(toll_eur*100)/100};
}

async function getRoutes(o,d,key,avoid){
  const u=new URL(ROUTE);
  u.searchParams.set('origin',`${o.lat},${o.lng}`);
  u.searchParams.set('destination',`${d.lat},${d.lng}`);
  u.searchParams.set('transportMode','car');
  u.searchParams.set('routingMode','fast');
  u.searchParams.set('return','summary,tolls');
  u.searchParams.set('currency','EUR');
  u.searchParams.set('alternative','6');
  u.searchParams.set('apiKey',key);
  if(avoid)u.searchParams.set('avoid[features]','tollRoad');
  const r=await fetch(u);
  if(!r.ok)throw new Error(`Routing HERE: ${r.status}`);
  return (await r.json()).routes||[];
}

function pareto(routes){
  return routes.filter((c,i)=>!routes.some((o,j)=>{
    if(i===j)return false;
    return o.total_cost_eur<=c.total_cost_eur &&
           o.duration_s<=c.duration_s &&
           (o.total_cost_eur<c.total_cost_eur || o.duration_s<c.duration_s);
  })).sort((a,b)=>a.total_cost_eur-b.total_cost_eur);
}

export default async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'POST uniquement'});
  try{
    const key=process.env.HERE_API_KEY;
    if(!key)return res.status(500).json({error:'HERE_API_KEY non configurée'});
    const {origin,destination,consumption=7,fuelPrice=1.8}=req.body||{};
    const [o,d]=await Promise.all([geocode(origin,key),geocode(destination,key)]);
    const groups=await Promise.all([getRoutes(o,d,key,false),getRoutes(o,d,key,true)]);
    const seen=new Set(), routes=[];
    for(const route of groups.flat()){
      const s=summary(route);
      const sig=`${s.duration_s}-${s.length_m}-${s.toll_eur}`;
      if(seen.has(sig))continue;
      seen.add(sig);
      const distance_km=s.length_m/1000;
      const fuel_cost_eur=distance_km*Number(consumption)/100*Number(fuelPrice);
      routes.push({
        duration_s:s.duration_s,
        distance_km,
        toll_eur:s.toll_eur,
        fuel_cost_eur,
        total_cost_eur:s.toll_eur+fuel_cost_eur
      });
    }
    return res.status(200).json({candidates:routes.length,frontier:pareto(routes)});
  }catch(e){
    return res.status(500).json({error:e.message||'Erreur inconnue'});
  }
}
