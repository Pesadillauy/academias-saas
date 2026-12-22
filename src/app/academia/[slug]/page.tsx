import {redirect} from "next/navigation";
export default async function Academia({params}:PageProps<"/academia/[slug]">){
 redirect("/a/"+encodeURIComponent((await params).slug))
}
