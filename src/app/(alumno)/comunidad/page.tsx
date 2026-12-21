import { Muro } from "@/componentes/comun/Muro";
export const metadata = { title: "Comunidad" };
export default async function Comunidad({searchParams}:PageProps<"/comunidad">){
 return <Muro sp={await searchParams}/>;
}
