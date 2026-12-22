import { describe, expect, it } from "vitest";
import { dentroDeOtraApp, telefonoDe, toca } from "./instalacion";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

describe("instalación", () => {
  it("reconoce el teléfono", () => {
    expect(telefonoDe(IPHONE, 5)).toBe("iphone");
    expect(telefonoDe(MAC, 5)).toBe("iphone");
    expect(telefonoDe(MAC, 0)).toBe("otro");
    expect(telefonoDe(ANDROID, 5)).toBe("android");
  });
  it("reconoce el navegador interno de otras apps", () => {
    expect(dentroDeOtraApp(IPHONE)).toBe(false);
    expect(dentroDeOtraApp(ANDROID)).toBe(false);
    expect(dentroDeOtraApp(`${IPHONE} Instagram 390.0.0`)).toBe(true);
    expect(dentroDeOtraApp(ANDROID.replace("; K)", "; K; wv)"))).toBe(true);
  });
  it("no insiste durante 30 días", () => {
    const dia = 24 * 60 * 60 * 1000, ahora = 100 * dia;
    expect(toca(null, ahora)).toBe(true);
    expect(toca(String(ahora - 29 * dia), ahora)).toBe(false);
    expect(toca(String(ahora - 31 * dia), ahora)).toBe(true);
  });
});
