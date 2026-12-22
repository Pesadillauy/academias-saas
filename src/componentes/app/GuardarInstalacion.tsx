// El navegador puede ofrecer la instalación antes de que cargue React: se guarda apenas llega.
const GUARDAR = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.plInstalar=e;dispatchEvent(new Event("pl:instalar"))});addEventListener("appinstalled",function(){window.plInstalar=null;dispatchEvent(new Event("pl:instalar"))})`;

export function GuardarInstalacion() {
  return <script dangerouslySetInnerHTML={{ __html: GUARDAR }} />;
}
