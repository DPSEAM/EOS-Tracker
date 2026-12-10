// Made-up GIS layers for the map: 300 hydrants, 40 mains and 120 manholes scattered by a fixed random seed, so every run draws the same map.
// fixtures() answers the catalog, feature, count and extent calls and keeps a log of what the map asked for.
const F=(n,t)=>({name:n,type:t,alias:n,visible:true});
const CAT=[{layer:"WAT_Hydrants",title:"Hydrants",geometry:"point",features:300,id_field:"Asset_ID",key_field:"GlobalID",is_asset:true,class_key:"water",asset_type:"water_hydrant",
  bbox:[-70.91346,42.53928,-70.79556,42.59223],
  fields:[F("OBJECTID","integer"),F("Asset_ID","text"),F("HYD_NUM","integer"),F("STREET","text"),F("OWNERSHIP","text"),F("INST_YR","integer"),F("MAKE","text"),F("GlobalID","text")]},
 {layer:"WAT_Mains",title:"Mains",geometry:"line",features:40,id_field:"Asset_ID",key_field:"GlobalID",is_asset:true,class_key:"water",asset_type:"water_main",
  bbox:[-70.91346,42.53928,-70.79556,42.59223],
  fields:[F("OBJECTID","integer"),F("Asset_ID","text"),F("DIAMETER","integer"),F("MATERIAL","text"),F("GlobalID","text")]},
 {layer:"SE_Manhole",title:"Manholes",geometry:"point",features:120,id_field:"Asset_ID",key_field:"GlobalID",is_asset:true,class_key:"sewer",asset_type:"sewer_manhole",
  bbox:[-70.91346,42.53928,-70.79556,42.59223],
  fields:[F("OBJECTID","integer"),F("Asset_ID","text"),F("DEPTH","double"),F("GlobalID","text")]}];
function rnd(seed){ let s=seed; return ()=>{ s=(s*16807)%2147483647; return s/2147483647; }; }
const R=rnd(42);
const HYD=Array.from({length:300},(_,i)=>({id:"h"+i,type:"Feature",geometry:{type:"Point",coordinates:[-70.905+R()*0.05,42.540+R()*0.035]},
  properties:{__key:"h"+i,GlobalID:"h"+i,OBJECTID:i+1,Asset_ID:String(i+1),HYD_NUM:5000+i,STREET:["CABOT STREET","RANTOUL STREET","ESSEX STREET"][i%3],OWNERSHIP:"City",INST_YR:1900+(i%120),MAKE:["DARLING","MUELLER"][i%2]}}));
const MH=Array.from({length:120},(_,i)=>({id:"m"+i,type:"Feature",geometry:{type:"Point",coordinates:[-70.905+R()*0.05,42.540+R()*0.035]},
  properties:{__key:"m"+i,GlobalID:"m"+i,OBJECTID:i+1,Asset_ID:"MH"+(i+1),DEPTH:6+i%5}}));
const MAINS=Array.from({length:40},(_,i)=>{ const x=-70.905+R()*0.05,y=42.540+R()*0.035; return {id:"w"+i,type:"Feature",geometry:{type:"LineString",coordinates:[[x,y],[x+0.004*(R()-.5),y+0.004*(R()-.5)],[x+0.006*(R()-.5),y+0.006*(R()-.5)]]},
  properties:{__key:"w"+i,GlobalID:"w"+i,OBJECTID:i+1,Asset_ID:"WM"+(i+1),DIAMETER:[6,8,12][i%3],MATERIAL:["CI","DI"][i%2]}}; });
const SRC={WAT_Hydrants:HYD,WAT_Mains:MAINS,SE_Manhole:MH};
const inBox=(f,b)=>{ if(!b) return true; const c=f.geometry.type==="Point"?f.geometry.coordinates:f.geometry.coordinates[0]; return c[0]>=b[0]&&c[0]<=b[2]&&c[1]>=b[1]&&c[1]<=b[3]; };
async function body(req){ try{ return JSON.parse(req.postData()||"{}"); }catch{ return {}; } }
function fixtures(extra={}){ const log=[]; return { log, fx:{
  "rpc:gis_catalog":CAT,
  "rpc:gis_query":async(u,req)=>{ const p=await body(req); log.push(p); let fs=(SRC[p.p_layer]||[]).filter(f=>inBox(f,p.p_bbox));
     if(p.p_keys) { const ks=new Set((p.p_keys||[]).map(String)); fs=(SRC[p.p_layer]||[]).filter(f=>ks.has(String(f.properties.OBJECTID))||ks.has(f.id)||ks.has(String(f.properties.Asset_ID))); }
     (p.p_filter||[]).forEach(c=>{ if(c && c.op==="in" && Array.isArray(c.v)){ const vs=new Set(c.v.map(String)); fs=fs.filter(f=>vs.has(String(f.properties[c.f]))); } });
     const off=p.p_offset||0, lim=p.p_limit||2000; return {type:"FeatureCollection",features:fs.slice(off,off+lim)}; },
  "rpc:gis_count":async(u,req)=>{ const p=await body(req); return (SRC[p.p_layer]||[]).length; },
  "rpc:gis_distinct":["DARLING","MUELLER"], "rpc:gis_range":{min:1890,max:2024},
  "rpc:gis_extent":{xmin:-70.91346,ymin:42.53928,xmax:-70.79556,ymax:42.59223},
  ...extra }}; }
module.exports={ fixtures, CAT, HYD, MH, MAINS };
