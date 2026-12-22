import {it,expect} from "vitest";
import {beneficios,unidades} from "./paquete";
it.each(["20.000","20,000","20000","$ 20.000","20000,00"])("interpreta %s como veinte mil",s=>expect(unidades(s)).toBe(20000));
it("admite centavos",()=>expect(unidades("20.000,99")).toBe(20000.99));
it("rechaza negativos y texto",()=>{expect(unidades("-30")).toBeNaN();expect(unidades("20k")).toBeNaN()});
it("conserva extras sin duplicados",()=>expect(beneficios(" Guía \n\nGuía\nTutoría")).toEqual(["Guía","Tutoría"]));
