import {crearClienteServidor} from "@/lib/supabase/servidor";
const ciudades=["Montevideo","Salto","Maldonado","Punta del Este","Canelones","Rivera","Colonia del Sacramento","Durazno","Rocha","Ciudad de la Costa","Paysandú","Buenos Aires","Córdoba","Rosario","Santiago","Bogotá","Lima","Ciudad de México","Madrid","São Paulo"];
export async function GET(req:Request){
 const q=new URL(req.url).searchParams.get("q")?.trim().slice(0,50)??"";
 if(!/^[\p{L}\s\d.-]{2,50}$/u.test(q))return Response.json([]);
 const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const db=await crearClienteServidor();
 const {data}=await db.from("academias").select("nombre").eq("estado","activa").ilike("nombre","%"+q+"%").limit(6);
 return Response.json([...new Set([...(data||[]).map(d=>d.nombre),...ciudades.filter(c=>norm(c).includes(norm(q)))])].slice(0,8),{headers:{"Cache-Control":"private, max-age=120"}})
}
